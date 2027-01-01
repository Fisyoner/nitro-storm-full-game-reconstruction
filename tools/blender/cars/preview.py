"""Quick Cycles look at built parts: show([(Mesh, style)], file, views)."""
import bpy, numpy as np, math
from surf import *
def show(parts, out, res=(760, 400), yaw=(.65, 3.75), fov=32, dist=8.2, col=(.35, .012, .016), spp=24, tgt=.62, hgt=1.35, st=None):
    sc = bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeSeparateXYZ'); cr = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[2], cr.inputs[0]); nt.links.new(cr.outputs[0], bg.inputs[0]); e = cr.color_ramp.elements; e[0].position = 0; e[0].color = (.16, .15, .14, 1); e[1].position = .5; e[1].color = (.35, .5, .8, 1); q = e.new(.03); q.color = (.95, .95, 1, 1); q = e.new(.0); q.color = (.2, .19, .18, 1)
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 3; l.angle = .03; o = bpy.data.objects.new('s', l); o.rotation_euler = (.75, .3, .5); sc.collection.objects.link(o)
    bpy.ops.mesh.primitive_plane_add(size=60); g = bpy.context.object; gm = bpy.data.materials.new('g'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.25, .25, .24, 1); g.data.materials.append(gm); mats = {}
    for m, s in parts:
        if not m.n: continue
        k = tuple(s)
        if k not in mats:
            a = bpy.data.materials.new('m'); a.use_nodes = True; b = a.node_tree.nodes['Principled BSDF']; paint = s[5] > .9 and s[7] in (0, 15); c = col if paint else s[:3]; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = s[3]; b.inputs['Metallic'].default_value = s[4]; b.inputs['Coat Weight'].default_value = s[5]
            if s[6] and s[6] < 20: b.inputs['Emission Color'].default_value = (*s[:3], 1); b.inputs['Emission Strength'].default_value = .6
            if s[7] in (1, 2) and s[6] == 20: b.inputs['Alpha'].default_value = .15 if s[7] == 1 else .55; 
            mats[k] = a
        for sg in (1, -1):
            V = m.V * [sg, 1, 1]; V = np.c_[V[:, 0], -V[:, 2], V[:, 1]]; N = m.N * [sg, 1, 1]; N = np.c_[N[:, 0], -N[:, 2], N[:, 1]]; T = m.T if sg > 0 else m.T[:, ::-1]; me = bpy.data.meshes.new('x'); me.from_pydata(V, [], T.tolist()); me.polygons.foreach_set('use_smooth', [True] * len(T)); me.normals_split_custom_set_from_vertices(N.tolist()); o = bpy.data.objects.new('x', me); me.materials.append(mats[k]); sc.collection.objects.link(o)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; sc.render.resolution_x, sc.render.resolution_y = res; sc.view_settings.view_transform = 'AgX'; cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.angle = math.radians(fov); from mathutils import Vector
    fs = []
    for i, y in enumerate(yaw):
        y, h = y if isinstance(y, tuple) else (y, hgt); p = Vector((math.sin(y) * dist, -math.cos(y) * dist, h)); co.location = p; co.rotation_euler = (Vector((0, 0, tgt)) - p).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{out}_{i}.png'; fs.append(sc.render.filepath); bpy.ops.render.render(write_still=True)
    return fs
