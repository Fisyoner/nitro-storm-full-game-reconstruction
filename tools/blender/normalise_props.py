"""Merge, normalise (height 1, base/centre pivot) and export each prop.  usage: normalise_props.py <raw_dir> <out_dir>"""
import bpy, sys, json, os
from mathutils import Vector, Matrix
RAW, OUT = sys.argv[1:3]; L = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'layout.json')))['props']
L += [dict(src='sat.glb', anchor='center'), dict(src='tendril.glb')]; done = set()
for it in L:
    if it['src'] in done: continue
    done.add(it['src']); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f"{RAW}/{it['src']}")
    ms = [o for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith('Icosphere')]
    for o in ms: o.data = o.data.copy(); o.data.transform(o.matrix_world)
    for o in ms: o.parent = None; o.matrix_world = Matrix()
    p = [v.co for o in ms for v in o.data.vertices]; mn = Vector([min(q[i] for q in p) for i in range(3)]); mx = Vector([max(q[i] for q in p) for i in range(3)]); c = (mn+mx)/2
    piv = Vector((c.x, c.y, c.z if it.get('anchor') == 'center' else mn.z)); T = Matrix.Scale(1/(mx.z-mn.z), 4) @ Matrix.Translation(-piv)
    for o in ms: o.data.transform(T)
    bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    n = it['src'].split('/')[-1].split('.')[0]; bpy.ops.export_scene.gltf(filepath=f'{OUT}/{n}.glb', use_selection=True, export_format='GLB', export_animations=False)
