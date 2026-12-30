import bpy,math,sys; from mathutils import Vector
S='/tmp/claude-0/s/204499687793/scratchpad'; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=S+'/ph/models/fir_sapling_medium/fir_sapling_medium.gltf'); sc=bpy.context.scene
ob=[o for o in bpy.data.objects if o.type=='MESH']; print([ (o.name,[round(x,1) for x in o.dimensions],[round(x,1) for x in o.location]) for o in ob])
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.5,.6,.75,1); w.node_tree.nodes['Background'].inputs[1].default_value=.9
l=bpy.data.lights.new('s','SUN'); l.energy=1.6; o=bpy.data.objects.new('s',l); o.rotation_euler=(.6,.2,.4); sc.collection.objects.link(o)
cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; co=bpy.data.objects.new('c',cd); sc.collection.objects.link(co); sc.camera=co
sc.render.engine='CYCLES'; sc.cycles.samples=12; sc.cycles.use_denoising=False; sc.render.film_transparent=True; sc.render.threads_mode='FIXED'; sc.render.threads=2; sc.render.resolution_x,sc.render.resolution_y=512,1024
for i,m in enumerate(ob):
    for q in ob: q.hide_render=q is not m
    bb=[m.matrix_world@Vector(c) for c in m.bound_box]; mn=Vector([min(b[k] for b in bb) for k in range(3)]); mx=Vector([max(b[k] for b in bb) for k in range(3)]); h=max(mx.z-mn.z,2*(mx.x-mn.x)); cd.ortho_scale=h*1.02; c=(mn+mx)/2
    co.location=(c.x,c.y-30,mn.z+h/2); co.rotation_euler=(math.pi/2,0,0); sc.render.filepath=f'{S}/prev/fir{i}.png'; bpy.ops.render.render(write_still=True)
