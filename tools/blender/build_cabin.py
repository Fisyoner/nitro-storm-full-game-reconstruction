"""Builds the PERIGEE-4 cabin shell, bakes its lightmap and exports GLB + layout.
usage: python build_cabin.py <raw_dir> <out_dir> <lightmap_px> <samples> [--preview]
Blender axes: X right, Y forward, Z up  ->  three.js: X right, Y up, -Z forward.
"""
import bpy, bmesh, sys, math, json, random, os
from mathutils import Vector, Matrix, Euler
RAW, OUT, LM, SPP = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
PREVIEW = '--preview' in sys.argv
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
shell = []

# ---------- materials (colours only: the game swaps in PBR sets by name) ----------
COL = dict(paint=(.52,.51,.47), quilt=(.16,.165,.17), floor=(.17,.17,.175), metal=(.24,.245,.25),
           dark=(.055,.057,.06), rubber=(.03,.03,.03), accent=(.55,.27,.05), lightstrip=(1,1,1), glass=(.6,.7,.8))
M = {}
def mat(n):
    if n in M: return M[n]
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    c = COL.get(n, (.02,.03,.04)); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .75
    if n == 'lightstrip':
        b.inputs['Emission Color'].default_value = (1,.93,.82,1); b.inputs['Emission Strength'].default_value = 16
    if n.startswith('screen_'):
        b.inputs['Emission Color'].default_value = (.25,.7,.85,1); b.inputs['Emission Strength'].default_value = 1.6
    M[n] = m; return m

def add(me, name, m, uvscale=1.0, keepuv=False):
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    me.materials.clear(); me.materials.append(mat(m))
    if not keepuv:
        uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            n = p.normal; ax = max(range(3), key=lambda i: abs(n[i]))
            for li in p.loop_indices:
                c = me.vertices[me.loops[li].vertex_index].co
                uv.data[li].uv = ((c.y, c.z) if ax == 0 else (c.x, c.z) if ax == 1 else (c.x, c.y))
                uv.data[li].uv *= uvscale
    shell.append(o); return o

def smooth(me, ang=35):
    me.shade_smooth()
    try: me.set_sharp_from_angle(angle=math.radians(ang))
    except Exception: pass

def rrect(cx, cy, w, h, r, seg=5):
    r = min(r, w/2-1e-4, h/2-1e-4); P = []
    for sx, sy, a0 in ((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
        for i in range(seg+1):
            a = math.radians(a0 + 90*i/seg)
            P.append((cx+sx*(w/2-r)+r*math.cos(a), cy+sy*(h/2-r)+r*math.sin(a)))
    return P

def curve_mesh(loops, depth, bevel, bseg=2):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = max(depth/2-bevel, .0005); cu.bevel_depth = bevel; cu.bevel_resolution = bseg
    for L in loops:
        s = cu.splines.new('POLY'); s.points.add(len(L)-1); s.use_cyclic_u = True
        for p, q in zip(s.points, L): p.co = (q[0], q[1], 0, 1)
    o = bpy.data.objects.new('c', cu); sc.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o); bpy.data.curves.remove(cu)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free()
    return me

def bilinear(q, u, v):
    a, b, c, d = q; return (a*(1-u)+b*u)*(1-v) + (d*(1-u)+c*u)*v

INSIDE = Vector((0, -.4, 1.2))
def warp(me, q, W, H, off):
    cn = (q[1]-q[0]).cross(q[3]-q[0]).normalized()
    flip = cn.dot(INSIDE - bilinear(q, .5, .5)) < 0
    for v in me.vertices:
        u, w = v.co.x/W, v.co.y/H; p = bilinear(q, u, w)
        du = bilinear(q, u+.01, w)-bilinear(q, u-.01, w); dv = bilinear(q, u, w+.01)-bilinear(q, u, w-.01)
        n = du.cross(dv).normalized(); n = -n if flip else n
        v.co = p + n*(v.co.z+off)
    if flip: me.flip_normals()
    me.update()

def plate(q, m='paint', holes=(), th=.07, name='plate', uvs=1.0, glass=True, bezel=.05):
    """q: 4 corners. holes: (u,v,w,h,r) with u,v centre 0..1 and w,h metres."""
    q = [Vector(p) for p in q]
    W = ((q[1]-q[0]).length+(q[2]-q[3]).length)/2; H = ((q[3]-q[0]).length+(q[2]-q[1]).length)/2
    e = .004
    # subdivide the outline so warped quads stay smooth
    out = []
    for (x0,y0),(x1,y1) in (((e,e),(W-e,e)),((W-e,e),(W-e,H-e)),((W-e,H-e),(e,H-e)),((e,H-e),(e,e))):
        for i in range(6): out.append((x0+(x1-x0)*i/6, y0+(y1-y0)*i/6))
    hl = [rrect(u*W, v*H, w, h, r, 6) for u, v, w, h, r in holes]
    me = curve_mesh([out]+hl, th, .006); warp(me, q, W, H, -th/2); smooth(me); add(me, name, m, uvs)
    for u, v, w, h, r in holes:
        me = curve_mesh([rrect(u*W, v*H, w+2*bezel, h+2*bezel, r+bezel, 7), rrect(u*W, v*H, w, h, r, 7)], .075, .014, 3)
        warp(me, q, W, H, .012); smooth(me); add(me, name+'_bezel', 'metal', 1)
        me = curve_mesh([rrect(u*W, v*H, w+.004, h+.004, r, 7), rrect(u*W, v*H, w-.03, h-.03, max(r-.015,.01), 7)], .05, .008, 2)
        warp(me, q, W, H, -.03); smooth(me); add(me, name+'_seal', 'rubber', 1)
        if glass:
            me = curve_mesh([rrect(u*W, v*H, w, h, r, 7)], .004, .0008, 0); warp(me, q, W, H, -.045); add(me, 'glass', 'glass')

def beam(a, b, w, h, m='metal', up=(0,0,1), bev=.008, name='beam', uvs=1.0):
    a, b = Vector(a), Vector(b); d = b-a; L = d.length; z = d.normalized(); u = Vector(up)
    if abs(z.dot(u)) > .95: u = Vector((0,1,0))
    x = u.cross(z).normalized(); y = z.cross(x)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, h, L), verts=bm.verts)
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, affect='EDGES', profile=.6)
    R = Matrix((x, y, z)).transposed().to_4x4(); bm.transform(Matrix.Translation((a+b)/2) @ R)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); smooth(me); return add(me, name, m, uvs)

def box(c, s, m='metal', rot=(0,0,0), bev=.01, name='box', uvs=1.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, min(s)*.45), segments=2, affect='EDGES', profile=.6)
    bm.transform(Matrix.Translation(c) @ Euler([math.radians(r) for r in rot]).to_matrix().to_4x4())
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); smooth(me); return add(me, name, m, uvs)

def tube(pts, r, m='rubber', seg=6, name='tube'):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = max(1, seg//2-1); cu.use_fill_caps = True; cu.resolution_u = 4
    s = cu.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u = True; s.order_u = 3
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    o = bpy.data.objects.new('t', cu); sc.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    me.shade_smooth(); return add(me, name, m, 2)

def screen(name, c, w, h, rot, bez=.022, depth=.05):
    """Framed display. rot = euler deg; local +Z faces the viewer, local +Y is up."""
    T = Matrix.Translation(c) @ Euler([math.radians(r) for r in rot]).to_matrix().to_4x4()
    me = curve_mesh([rrect(0,0,w+2*bez,h+2*bez,.018,4), rrect(0,0,w,h,.008,4)], .028, .005, 2); me.transform(T @ Matrix.Translation((0,0,.004))); smooth(me); add(me, name+'_frame', 'dark')
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w+2*bez-.006, h+2*bez-.006, depth), verts=bm.verts)
    bm.transform(T @ Matrix.Translation((0,0,-depth/2-.008))); me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); add(me, name+'_back', 'dark')
    me = bpy.data.meshes.new(name); me.from_pydata([(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)], [], [(0,1,2,3)])
    uv = me.uv_layers.new(name='UVMap')
    for l, t in zip(uv.data, ((0,0),(1,0),(1,1),(0,1))): l.uv = t
    me.transform(T); add(me, 'screen_'+name, 'screen_'+name, keepuv=True)

# ---------- hull ----------
A, B, C, D = (1.5,0), (2.3,.9), (2.12,1.78), (1.12,2.42)
An, Bn, Cn, Dn = (1.0,.40), (1.42,.92), (1.24,1.72), (.80,2.16)
Yb, Ym, Yn = -3.6, 1.5, 3.1
def P(s, pt, y): return (s*pt[0], y, pt[1])
def seg(y0, y1, p, q, s): return [P(s,p,y0), P(s,p,y1), P(s,q,y1), P(s,q,y0)]
YS = [Yb, -2.3, -.35, .55, Ym]
for s in (-1, 1):
    for i in range(4):
        y0, y1 = YS[i], YS[i+1]
        plate(seg(y0,y1,A,B,s), 'quilt', uvs=2.2, name='lower')
        hm = []
        if i == 1 and s < 0: hm = [(.5,.52,1.35,.62,.2)]            # observation window (port)
        if i == 2: hm = [(.5,.55,.5,.44,.14)]
        if i == 3: hm = [(.52,.55,.62,.46,.14)]
        plate(seg(y0,y1,B,C,s), 'paint', hm, name='mid')
        hu = [(.5,.5,.62,.6,.1)] if i == 3 else [(.5,.5,.56,.5,.1)] if i == 2 else []
        plate(seg(y0,y1,C,D,s), 'paint' if hu else 'quilt', hu, uvs=1 if hu else 2.2, name='upper')
    # nose
    N = lambda p, q, pn, qn: [P(s,p,Ym), P(s,pn,Yn), P(s,qn,Yn), P(s,q,Ym)]
    plate(N(A,B,An,Bn), 'quilt', uvs=2.2, name='n_low')
    plate(N(B,C,Bn,Cn), 'paint', [(.5,.52,1.15,.56,.16)], name='n_mid')
    plate(N(C,D,Cn,Dn), 'paint', [(.5,.5,1.1,.42,.12)], name='n_up')
for i in range(4): plate([(-A[0],YS[i],0),(A[0],YS[i],0),(A[0],YS[i+1],0),(-A[0],YS[i+1],0)], 'floor', name='floor', uvs=1.4)
plate([(-A[0],Ym,0),(A[0],Ym,0),(An[0],Yn,An[1]),(-An[0],Yn,An[1])], 'floor', name='floor_n', uvs=1.4)
for i in range(4): plate([(-D[0],YS[i],D[1]),(D[0],YS[i],D[1]),(D[0],YS[i+1],D[1]),(-D[0],YS[i+1],D[1])], 'paint', name='ceil')
plate([(-D[0],Ym,D[1]),(D[0],Ym,D[1]),(Dn[0],Yn,Dn[1]),(-Dn[0],Yn,Dn[1])], 'paint', [(.27,.5,.72,.9,.1),(.73,.5,.72,.9,.1)], name='ceil_n')
# windshield
plate([P(-1,Bn,Yn),P(1,Bn,Yn),P(1,Cn,Yn),P(-1,Cn,Yn)], 'paint', [(.255,.52,1.16,.62,.13),(.745,.52,1.16,.62,.13)], name='wind')
plate([P(-1,Cn,Yn),P(1,Cn,Yn),P(1,Dn,Yn),P(-1,Dn,Yn)], 'paint', [(.5,.48,1.3,.27,.08)], name='wind_up')
plate([P(-1,An,Yn),P(1,An,Yn),P(1,Bn,Yn),P(-1,Bn,Yn)], 'quilt', name='wind_lo', uvs=2.2)
# aft bulkhead: lower, mid, upper
plate([P(-1,A,Yb),P(1,A,Yb),P(1,B,Yb),P(-1,B,Yb)], 'paint', name='bulk')
plate([P(-1,B,Yb),P(1,B,Yb),P(1,C,Yb),P(-1,C,Yb)], 'paint', name='bulk')
plate([P(-1,C,Yb),P(1,C,Yb),P(1,D,Yb),P(-1,D,Yb)], 'quilt', name='bulk', uvs=2.2)
# frames + longerons hide the seams
ring = [A,B,C,D]
for y, w in ((Yb+.03,.1),(-2.3,.09),(-.35,.09),(.55,.08),(Ym,.11)):
    for s in (-1,1):
        for p, q in zip(ring, ring[1:]):
            beam(P(s,p,y), P(s,q,y), .1, w, 'metal', (0,1,0))
    beam((-D[0],y,D[1]),(D[0],y,D[1]),.1,w,'metal',(0,1,0)); beam((-A[0],y,.0),(A[0],y,.0),.03,w*.8,'metal',(0,1,0))
for s in (-1,1):
    for p, w in ((A,.09),(B,.07),(C,.07),(D,.08)): beam(P(s,p,Yb),P(s,p,Ym),w,w,'metal')
    for p, pn in ((A,An),(B,Bn),(C,Cn),(D,Dn)): beam(P(s,p,Ym),P(s,pn,Yn),.08,.08,'metal')
    for p, q in ((An,Bn),(Bn,Cn),(Cn,Dn)): beam(P(s,p,Yn),P(s,q,Yn),.08,.08,'metal',(0,1,0))
for p in (An,Bn,Cn,Dn): beam(P(-1,p,Yn),P(1,p,Yn),.075,.075,'metal',(0,1,0))

# ---------- light strips ----------
strips = []
for s in (-1,1):
    for y0, y1 in ((-3.35,-2.5),(-2.1,-.55)):
        c = (Vector(P(s,C,0))+Vector(P(s,D,0)))/2; n = Vector((-s*.54,0,-.84))
        a = Vector((c.x,y0,c.z))+n*.07; b = Vector((c.x,y1,c.z))+n*.07
        beam(a-n*.035,b-n*.035,.13,.05,'dark',n,.012); beam(a+(b-a)*.03,b-(b-a)*.03,.05,.045,'lightstrip',n,.02,name='lightstrip')
        for t in (0,.5,1): p=a+(b-a)*t; box(p+n*.004,(.15,.05,.07),'metal',(0,s*57,0),.01)
for x in (-.55,.55): box((x,.2,2.36),(.09,.6,.05),'dark',bev=.012); box((x,.2,2.335),(.045,.52,.03),'lightstrip',bev=.012,name='lightstrip')

# ---------- cockpit desks ----------
def ry(x, y, z): return (x, y, z)
for s, nm in ((-1,'l'),(1,'r')):
    x = s*.92
    box((x,1.78,.38),(1.12,.42,.72),'dark',bev=.02)                       # pedestal
    box((x,1.60,.78),(1.22,.34,.07),'metal',bev=.02)                       # wrist shelf
    box((x,1.88,.98),(1.24,.10,.46),'dark',(-22,0,0),.02)                  # raked panel
    box((x,2.12,1.19),(1.34,.62,.05),'quilt',(-3,0,0),.02,uvs=2.2)         # glareshield
    beam((x-.67,1.80,1.19),(x+.67,1.80,1.19),.05,.05,'rubber')
    screen(nm+'1',(x-.36,1.805,.985),.30,.27,(68,0,0)); screen(nm+'2',(x+.00,1.805,.985),.30,.27,(68,0,0))
    for i in range(6): box((x-.5+i*.2,1.45,.775),(.12,.012,.03),'accent' if i in (1,4) else 'dark',bev=.003)
    tube([(x-.4,1.98,.6),(x-.45,2.2,.3),(x-.2,2.4,.35),(x-.1,2.7,.5)],.018); tube([(x+.4,1.98,.6),(x+.45,2.2,.3),(x+.1,2.5,.35)],.022)
# overhead console
box((0,1.35,2.23),(1.0,.62,.24),'dark',(8,0,0),.03); box((0,1.08,2.09),(1.06,.10,.36),'metal',(28,0,0),.03)
screen('oh',(0,1.022,2.055),.32,.21,(118,0,0))
for s in (-1,1): beam((s*.46,1.3,2.40),(s*.46,1.12,2.0),.03,.03,'metal'); tube([(s*.3,1.5,2.3),(s*.7,1.55,2.33),(s*1.0,1.5,2.3)],.02)

# ---------- comms station (starboard) ----------
box((1.72,-1.32,.40),(.62,1.5,.74),'dark',bev=.02); box((1.62,-1.32,.80),(.80,1.62,.06),'metal',bev=.02)
box((1.95,-1.32,1.16),(.12,1.62,.70),'dark',(0,-14,0),.02)
screen('comms',(1.868,-1.66,1.17),.56,.40,(76,0,-90)); screen('telem',(1.868,-1.02,1.17),.40,.40,(76,0,-90))
for y in (-2.08,-.56): beam((1.35,y,.8),(1.9,y,1.45),.03,.03,'metal')
tube([(1.7,-2.05,.9),(1.9,-2.2,1.3),(1.95,-2.2,1.9),(1.6,-2.15,2.1)],.022); tube([(1.7,-1.95,.9),(1.93,-2.12,1.3),(1.98,-2.15,1.9),(1.6,-2.05,2.12)],.015,'accent')
# ---------- breaker station (port aft) ----------
box((-2.0,-2.92,1.12),(.14,.98,.92),'dark',(0,12,0),.02); screen('brk',(-1.895,-2.62,1.32),.26,.2,(80,0,90))
# lockers (starboard aft lower) and port shelf
for i in range(2): 
    box((1.80,-2.75-.0+i*0,.42+i*0),(.5,1.1,.78),'paint',bev=.02) if i==0 else None
for y in (-3.02,-2.48): box((1.545,y,.42),(.02,.50,.70),'metal',bev=.008); box((1.525,y+.17,.45),(.03,.03,.14),'accent',bev=.006)
box((-1.55,-1.32,.16),(.7,1.3,.26),'metal',bev=.02)                       # scope plinth
# grab rails, conduits, access panels
for s in (-1,1):
    for y0,y1 in ((-2.15,-.5),(-.2,.45)):
        p=Vector((s*2.02,0,1.86)); a=(p.x-s*.08,y0,p.z); b=(p.x-s*.08,y1,p.z); tube([a,a,((a[0]),(y0+y1)/2,a[2]),b,b],.014,'accent')
        for y in (y0+.02,y1-.02): beam((p.x+s*.05,y,p.z),(p.x-s*.08,y,p.z),.025,.025,'metal')
    for k in range(3): tube([(s*(1.0-k*.05),Yb+.1,2.36+.0*k),(s*(1.0-k*.05),-2,2.35),(s*(.98-k*.05),-.5,2.36),(s*(.95-k*.05),1.0,2.34)],.012+.004*k,'rubber' if k!=1 else 'metal')
for y in (-3.1,-2.7,-1.9,-1.35,-.8,-.05): 
    w=random.uniform(.35,.6); box((random.uniform(-.25,.25),y,2.405),(w,.3,.03),'metal' if random.random()<.5 else 'dark',bev=.008)
    for k in range(random.randint(1,3)): box((random.uniform(-.4,.4),y+random.uniform(-.1,.1),2.385),(random.uniform(.05,.14),random.uniform(.05,.12),.05),'dark',bev=.008)
for s in (-1,1):
    for y in (-.95,.1): 
        a=Vector(P(s,A,y));b=Vector(P(s,B,y));c=a+(b-a)*.45; ang=math.degrees(math.atan2(B[1]-A[1],B[0]-A[0]))
        if s<0 or y>0: box(c+Vector((-s*.03,0,.03)),(.5,.45,.03),'metal',(0,-s*ang,0),.01); box(c+Vector((-s*.06,0,.05)),(.05,.18,.03),'accent',(0,-s*ang,0),.006)
box((0,-1.3,.012),(.95,4.1,.02),'floor',bev=.006,uvs=1.4)                  # walkway
for x in (-.5,.5): beam((x,-3.35,.02),(x,.75,.02),.025,.02,'accent',bev=.004)

# ---------- generated props: placed, used as bake occluders, exported as layout ----------
def three(p): return [round(p[0],4), round(p[2],4), round(-p[1],4)]
LAY = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'layout.json')))
occ = []; LOUT = []
if RAW != '-':
    for it in LAY['props']:
        f = f"{RAW}/{it['src']}"
        if not os.path.exists(f): print('missing', f); continue
        before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f)
        new = [o for o in bpy.data.objects if o not in before]
        ms = [o for o in new if o.type == 'MESH' and not o.name.startswith('Icosphere')]
        pts = [o.matrix_world @ Vector(c) for o in ms for c in o.bound_box]
        mn = Vector([min(p[i] for p in pts) for i in range(3)]); mx = Vector([max(p[i] for p in pts) for i in range(3)])
        k = it['height']/(mx.z-mn.z); ctr = (mn+mx)/2
        piv = Vector((ctr.x, ctr.y, mn.z if it.get('anchor','base') == 'base' else ctr.z))
        R = Euler([math.radians(a) for a in it['rot']]).to_matrix().to_4x4()
        T = Matrix.Translation(it['pos']) @ R @ Matrix.Scale(k, 4) @ Matrix.Translation(-piv)
        for o in ms: o.matrix_world = T @ o.matrix_world; occ.append(o)
        q = Euler([math.radians(a) for a in it['rot']]).to_quaternion()
        LOUT.append(dict(id=it['id'], model=it['src'].split('/')[-1].split('.')[0], size=it['height'], pos=three(it['pos']), quat=[round(v,5) for v in (q.x, q.z, -q.y, q.w)]))
        print('PROP', it['id'], 'dims', [round((mx[i]-mn[i])*k,2) for i in range(3)])

if RAW != '-': json.dump(LOUT, open(f'{OUT}/layout.json','w'), indent=1)
# ---------- join shell, lightmap uv, bake ----------
glass = [o for o in shell if o.name.startswith('glass')]; solid = [o for o in shell if o not in glass]
for o in occ + glass: o.select_set(False)
def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; return o
cab = join(solid, 'cabin'); gl = join(glass, 'glass'); gl.hide_render = True
print('CABIN tris', sum(len(p.vertices)-2 for p in cab.data.polygons))
bpy.ops.object.select_all(action='DESELECT'); cab.select_set(True); bpy.context.view_layer.objects.active = cab
lm = cab.data.uv_layers.new(name='Lightmap'); cab.data.uv_layers.active = lm
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=2.0/LM, area_weight=0, correct_aspect=False, scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT')
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35,.42,.55,1); w.node_tree.nodes['Background'].inputs[1].default_value = .35
sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; sc.render.threads_mode = 'AUTO'
if PREVIEW:
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 16
    l = bpy.data.objects.new('sun', bpy.data.lights.new('sun','SUN')); l.data.energy = 5; l.data.angle=.01; l.rotation_euler = Vector((-.45,-.75,-.5)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(l)
    sc.render.resolution_x, sc.render.resolution_y = 960, 540; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = .8
    for n, p, t in (('fwd',(0,-1.6,1.65),(0,3,1.3)),('aft',(.2,.9,1.65),(0,-3.4,1.1)),('port',(1.0,-.6,1.6),(-2,-1.7,1.0)),('stbd',(-1.0,-.4,1.6),(2,-1.6,1.0))):
        cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler(); sc.render.filepath = f'{OUT}/prev_{n}.png'; bpy.ops.render.render(write_still=True)
    sys.exit()
img = bpy.data.images.new('lm', LM, LM, float_buffer=True)
for m in cab.data.materials:
    n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
sc.render.bake.use_pass_direct = True; sc.render.bake.use_pass_indirect = True; sc.render.bake.use_pass_color = False; sc.render.bake.margin = 6
bpy.ops.object.bake(type='DIFFUSE', uv_layer='Lightmap')
img.filepath_raw = f'{OUT}/lightmap.exr'; img.file_format = 'OPEN_EXR'; img.save()
import numpy as np
px = np.array(img.pixels[:], dtype=np.float32).reshape(LM, LM, 4)[::-1, :, :3]; np.save(f'{OUT}/lightmap.npy', px)
for m in cab.data.materials: m.node_tree.nodes.remove(m.node_tree.nodes.active)
cab.data.uv_layers.active = cab.data.uv_layers['UVMap']; cab.data.uv_layers['UVMap'].active_render = True
bpy.ops.object.select_all(action='DESELECT'); cab.select_set(True); gl.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'{OUT}/cabin_raw.glb', use_selection=True, export_format='GLB', export_yup=True, export_normals=True, export_texcoords=True, export_materials='EXPORT')
