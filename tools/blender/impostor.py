"""Render a Poly Haven (CC0) plant into 4 azimuth views (512x512 RGBA). usage: impostor.py model.gltf out_prefix"""
import bpy,sys,math,numpy as np
from mathutils import Vector
src,out=sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
M=[o for o in bpy.data.objects if o.type=='MESH']
def bb(os):
    p=[o.matrix_world@Vector(c) for o in os for c in o.bound_box]; return Vector(map(min,zip(*p))),Vector(map(max,zip(*p)))
# keep the tallest stand-alone root (many assets ship several variations side by side)
roots={}
for o in M:
    r=o
    while r.parent: r=r.parent
    roots.setdefault(r.name,[]).append(o)
best=max(roots.values(),key=lambda l:(bb(l)[1]-bb(l)[0]).z)
print('ROOTS',{k:[round(v,2) for v in (bb(l)[1]-bb(l)[0])] for k,l in roots.items()})
for o in M:
    if o not in best: bpy.data.objects.remove(o,do_unlink=True)
a,b=bb(best); c=(a+b)/2; h=b.z-a.z; w=max(b.x-a.x,b.y-a.y)*1.02
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.use_denoising=False; sc.cycles.transparent_max_bounces=24; sc.render.film_transparent=True
sc.view_settings.view_transform='Standard'
W=bpy.data.worlds.new('w'); sc.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); W.node_tree.nodes['Background'].inputs[1].default_value=1.15
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; cam.data.clip_end=1000
sc.render.resolution_x,sc.render.resolution_y=512,512; cam.data.ortho_scale=max(h,w); cam.data.sensor_fit='VERTICAL'
# non-uniform fit: stretch the content to the tile, real size is stored in the log
sc.render.pixel_aspect_x=1; 
S=max(h,w)
for i in range(4):
    t=i*math.pi/2; cam.location=c+Vector((math.sin(t),-math.cos(t),0))*max(60,3*w); cam.location.z=a.z+S/2; cam.rotation_euler=(math.pi/2,0,t)
    sc.render.filepath=f'{out}_{i}.png'; bpy.ops.render.render(write_still=True)
print('SIZE',out.split('/')[-1],round(S,2),round(h,2),round(w,2))
