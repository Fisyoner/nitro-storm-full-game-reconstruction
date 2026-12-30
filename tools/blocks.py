"""Furniture footprints for walking: plan boxes of everything that stands between ankle and chest height."""
import bpy, json, sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import house as X
bpy.ops.wm.open_mainfile(filepath=X.S + '/house.blend'); out = []
for o in bpy.data.objects:
    if o.type != 'MESH' or 'room' not in o or o['room'] == 'porch': continue
    v = np.empty(len(o.data.vertices) * 3, 'f'); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3) @ np.array(o.matrix_world)[:3, :3].T + np.array(o.matrix_world)[:3, 3]
    v = v[(v[:, 2] > .08) & (v[:, 2] < 1.3)]
    if len(v) < 5: continue
    a, b = np.percentile(v, 1, 0), np.percentile(v, 99, 0)
    if max(b[0] - a[0], b[1] - a[1]) < .2 or v[:, 2].min() > .95: continue
    out.append([round(float(q), 3) for q in (a[0], a[1], b[0], b[1])])
json.dump(out, open(os.path.dirname(os.path.abspath(__file__)) + '/../game/house/blocks.json', 'w')); print(len(out), out[:3])
