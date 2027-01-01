"""Surface tools for the car builder: Blender subdivision cages, triangle clipping by signed distance, layered parts.
Axes are the game's: x right, y up, z forward, ground at y = 0. Only the right half (x >= 0) is kept."""
import bpy, numpy as np


class Mesh:
    """Triangles with per-vertex position, normal and parameters (u = cage row, s = cage station)."""
    __slots__ = ('V', 'N', 'P', 'T')

    def __init__(s, V, N, P, T): s.V, s.N, s.P, s.T = V, N, P, T
    def copy(s): return Mesh(s.V.copy(), s.N.copy(), s.P.copy(), s.T.copy())
    @property
    def n(s): return len(s.T)

    def compact(s):
        u, i = np.unique(s.T, return_inverse=True)
        return Mesh(s.V[u], s.N[u], s.P[u], i.reshape(-1, 3))

    def offset(s, d):  # along the normal; d scalar or per vertex
        return Mesh(s.V + s.N * np.reshape(d, (-1, 1)), s.N, s.P, s.T)

    def clip(s, d):
        """Split where d changes sign: returns (d < 0, d > 0). Both share the cut vertices and keep the smooth normals."""
        d = np.where(np.abs(d) < 1e-6, 1e-6, d); T = s.T; neg = d[T] < 0; k = neg.sum(1)
        mix = T[(k > 0) & (k < 3)]
        if not len(mix): return Mesh(s.V, s.N, s.P, T[k == 3]).compact(), Mesh(s.V, s.N, s.P, T[k == 0]).compact()
        q = neg[(k > 0) & (k < 3)]; lone = np.where((q.sum(1) == 1)[:, None], q, ~q).argmax(1); r = np.arange(len(mix))
        a, b, c = mix[r, lone], mix[r, (lone + 1) % 3], mix[r, (lone + 2) % 3]
        E = np.concatenate([np.stack([a, b], 1), np.stack([a, c], 1)]); key = np.sort(E, 1); uq, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1)
        t = (d[uq[:, 0]] / (d[uq[:, 0]] - d[uq[:, 1]]))[:, None]; n0 = len(s.V); L = lambda A: np.concatenate([A, A[uq[:, 0]] * (1 - t) + A[uq[:, 1]] * t])
        V, N, P = L(s.V), L(s.N), L(s.P); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; ab, ac = n0 + inv[:len(a)], n0 + inv[len(a):]
        tip = np.stack([a, ab, ac], 1); q1 = np.stack([ab, b, c], 1); q2 = np.stack([ab, c, ac], 1); tn = q[r, lone] & (q.sum(1) == 1)
        inn = np.concatenate([T[k == 3], tip[tn], q1[~tn], q2[~tn]]); out = np.concatenate([T[k == 0], tip[~tn], q1[tn], q2[tn]])
        return Mesh(V, N, P, inn).compact(), Mesh(V, N, P, out).compact()

    def rim(s):
        """Directed boundary edges."""
        E = np.concatenate([s.T[:, [0, 1]], s.T[:, [1, 2]], s.T[:, [2, 0]]]); k = np.sort(E, 1); _, i, c = np.unique(k, axis=0, return_index=True, return_counts=True)
        return E[i[c == 1]]


def join(ms):
    ms = [m for m in ms if m.n]; o = np.cumsum([0] + [len(m.V) for m in ms])
    if not ms: return Mesh(np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 2)), np.zeros((0, 3), int))
    return Mesh(np.concatenate([m.V for m in ms]), np.concatenate([m.N for m in ms]), np.concatenate([m.P for m in ms]), np.concatenate([m.T + k for m, k in zip(ms, o)]))


def wall(m, A, B, keep=None):
    """Ribbon along the rim of m from positions A to positions B (arrays per vertex of m), flat shaded across."""
    E = m.rim()
    if keep is not None: E = E[keep(m.V[E].mean(1))]
    E = E[(m.V[E][:, :, 0] > 1e-5).any(1)]  # never along the mirror plane
    if not len(E): return join([])
    a, b = E[:, 0], E[:, 1]; V = np.stack([A[a], A[b], B[b], B[a]], 1); n = np.cross(V[:, 1] - V[:, 0], V[:, 3] - V[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    vn = np.zeros_like(m.V); np.add.at(vn, a, n); np.add.at(vn, b, n); vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
    N = np.stack([vn[a], vn[b], vn[b], vn[a]], 1); bad = (N * n[:, None]).sum(2) < .6; N[bad] = np.repeat(n[:, None], 4, 1)[bad]; k = np.arange(len(E))[:, None] * 4
    return Mesh(V.reshape(-1, 3), N.reshape(-1, 3), m.P[np.stack([a, b, b, a], 1)].reshape(-1, 2), np.concatenate([k + [0, 1, 2], k + [0, 2, 3]]))


# ---------------------------------------------------------------- 2D signed distances (negative inside)
def poly(pts, r=0.0):
    """Polygon with corners rounded by r."""
    Q = np.asarray(pts, float); A = (Q[:, 0] * np.roll(Q[:, 1], -1) - np.roll(Q[:, 0], -1) * Q[:, 1]).sum()
    if A < 0: Q = Q[::-1]
    def raw(p, Q=Q):
        a, b = Q, np.roll(Q, -1, 0); e = b - a; w = p[:, None] - a[None]; t = np.clip((w * e).sum(2) / ((e * e).sum(1) + 1e-12), 0, 1); q = w - e * t[..., None]; d = np.sqrt((q * q).sum(2).min(1))
        y0, y1 = a[:, 1] <= p[:, 1, None], b[:, 1] <= p[:, 1, None]; cr = e[:, 0] * w[..., 1] - e[:, 1] * w[..., 0]; wn = ((y0 & ~y1 & (cr > 0)).astype(int) - (~y0 & y1 & (cr < 0)).astype(int)).sum(1)
        return np.where(wn != 0, -d, d)
    if r <= 0: return raw
    e0 = Q - np.roll(Q, 1, 0); e1 = np.roll(Q, -1, 0) - Q; e0 /= np.linalg.norm(e0, axis=1, keepdims=True) + 1e-9; e1 /= np.linalg.norm(e1, axis=1, keepdims=True) + 1e-9
    n = np.stack([-(e0 + e1)[:, 1], (e0 + e1)[:, 0]], 1); l = np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; n /= l; c = np.clip((n * np.stack([-e0[:, 1], e0[:, 0]], 1)).sum(1), .45, 1)[:, None]; I = Q + n * r / c
    return lambda p: raw(p, I) - r


def disc(cx, cy, r): return lambda p: np.hypot(p[:, 0] - cx, p[:, 1] - cy) - r
def both(*f): return lambda p: np.max([g(p) for g in f], 0)
def line(pts, w):
    """Distance to an open polyline minus half the width."""
    Q = np.asarray(pts, float)
    def f(p):
        a, e = Q[:-1], Q[1:] - Q[:-1]; q = p[:, None] - a[None]; t = np.clip((q * e).sum(2) / ((e * e).sum(1) + 1e-12), 0, 1); q = q - e * t[..., None]; return np.sqrt((q * q).sum(2).min(1)) - w / 2
    return f


def spl(K):
    """Monotone cubic through knots [(z, v)...]; clamps outside."""
    K = sorted(K); x = np.array([k[0] for k in K], float); y = np.array([k[1] for k in K], float); h = np.diff(x); h[h < 1e-5] = 1e-5; d = np.diff(y) / h; m = np.zeros(len(x))
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0: w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    m[0], m[-1] = d[0], d[-1]
    def f(z):
        z = np.clip(np.asarray(z, float), x[0], x[-1]); i = np.clip(np.searchsorted(x, z, 'right') - 1, 0, len(h) - 1); t = (z - x[i]) / h[i]; t2, t3 = t * t, t ** 3
        return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * h[i] * m[i + 1]
    return f


# ---------------------------------------------------------------- Blender
def evaluate(V, F, crease, lv, smooth_boundary=True):
    me = bpy.data.meshes.new('cage'); me.from_pydata([tuple(v) for v in V], [], F); ob = bpy.data.objects.new('cage', me); bpy.context.scene.collection.objects.link(ob)
    if crease:
        at = me.attributes.new('crease_edge', 'FLOAT', 'EDGE'); ek = {tuple(sorted(e.vertices)): e.index for e in me.edges}
        for k, w in crease.items():
            i = ek.get(tuple(sorted(k)))
            if i is not None: at.data[i].value = w
    md = ob.modifiers.new('sub', 'SUBSURF'); md.levels = lv; md.quality = 3; return ob, me


def read(ob, tris=False):
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); e = ob.evaluated_get(dg); m = e.to_mesh(); n = len(m.vertices); V = np.empty(n * 3); m.vertices.foreach_get('co', V); r = [V.reshape(-1, 3)]
    if tris:
        m.calc_loop_triangles(); T = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('vertices', T); N = np.empty(n * 3); m.vertices.foreach_get('normal', N); r += [T.reshape(-1, 3), N.reshape(-1, 3)]
    e.to_mesh_clear(); return r


def subdivide(V, F, crease, lv, par, fit=4):
    """Catmull-Clark surface that passes through the given cage points. par: per-point parameters carried along."""
    goal = np.array(V, float); cage = goal.copy(); ob, me = evaluate(cage, F, crease, lv); n = len(goal)
    for _ in range(fit): R = read(ob)[0][:n]; cage += (goal - R) * .92; me.vertices.foreach_set('co', cage.ravel()); me.update()
    V2, T, N = read(ob, True); me.vertices.foreach_set('co', np.c_[par, np.zeros(n)].ravel()); me.update(); P = read(ob)[0][:, :2]; bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); return Mesh(V2, N, P, T.astype(np.int64))


def part(build):
    """Model a detail with Blender modifiers. build(bm) fills a bmesh and returns [(modifier, settings)...]. Smooth shading below 35 degrees."""
    import bmesh
    bm = bmesh.new(); mods = build(bm) or []; me = bpy.data.meshes.new('p'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = True
    for k, o in mods:
        md = ob.modifiers.new(k, k)
        for a, v in o.items(): setattr(md, a, v)
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); m = ob.evaluated_get(dg).to_mesh(); m.calc_loop_triangles(); V = np.array([v.co for v in m.vertices]).reshape(-1, 3); T = np.array([t.vertices for t in m.loop_triangles]).reshape(-1, 3); fn = np.array([t.normal for t in m.loop_triangles]).reshape(-1, 3); ar = np.array([t.area for t in m.loop_triangles])
    # corner normals: average of neighbouring faces within 35 degrees
    by = {}
    for i, t in enumerate(T):
        for v in t: by.setdefault(v, []).append(i)
    CN = np.zeros((len(T), 3, 3)); c35 = np.cos(np.radians(35))
    for i, t in enumerate(T):
        for k, v in enumerate(t): j = np.array(by[v]); j = j[fn[j] @ fn[i] > c35]; q = (fn[j] * ar[j, None]).sum(0); CN[i, k] = q / (np.linalg.norm(q) + 1e-12)
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); flat = np.c_[V[T].reshape(-1, 3), CN.reshape(-1, 3)].round(6); uq, inv = np.unique(flat, axis=0, return_inverse=True); return Mesh(uq[:, :3], uq[:, 3:], np.zeros((len(uq), 2)), inv.reshape(-1, 3))


def move(m, M=None, t=(0, 0, 0)):
    V, N = m.V, m.N
    if M is not None: M = np.asarray(M, float); V = V @ M.T; N = N @ np.linalg.inv(M); N = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
    T = m.T[:, ::-1] if M is not None and np.linalg.det(M) < 0 else m.T
    return Mesh(V + np.asarray(t, float), N, m.P, T)


def rot(ax, a):
    c, s = np.cos(a), np.sin(a); return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax])


_box = {}
def rbox(w, h, d, x=0, y=0, z=0, r=.01, M=None, seg=2):
    """Box with bevelled edges (Blender bevel modifier)."""
    import bmesh; r = min(r, w / 2.05, h / 2.05, d / 2.05); k = tuple(np.round((w, h, d, r, seg), 4))
    if k not in _box:
        def b(bm):
            bmesh.ops.create_cube(bm, size=1)
            for v in bm.verts: v.co = (v.co.x * w, v.co.y * h, v.co.z * d)
            return [('BEVEL', {'width': r, 'segments': seg, 'limit_method': 'NONE'})]
        _box[k] = part(b)
    return move(_box[k], M, (x, y, z))


def lathe(pts, n=32, axis='z'):
    """Revolve [(along, radius)...] around an axis; sharp profile corners above 35 degrees stay sharp."""
    P = np.array(pts, float); a = np.linspace(0, 2 * np.pi, n + 1); d = np.diff(P, axis=0); L = np.linalg.norm(d, axis=1, keepdims=True) + 1e-9; sn = np.c_[-d[:, 1], d[:, 0]] / L; ms = []
    for i in range(len(d)):
        n0 = sn[i] + sn[i - 1] if i and sn[i] @ sn[i - 1] > .8 else sn[i]; n1 = sn[i] + sn[i + 1] if i < len(d) - 1 and sn[i] @ sn[i + 1] > .8 else sn[i]; V, N = [], []
        for p, q in ((P[i], n0), (P[i + 1], n1)): q = q / np.linalg.norm(q); V.append(np.c_[np.cos(a) * p[1], np.sin(a) * p[1], np.full(n + 1, p[0])]); N.append(np.c_[np.cos(a) * q[1], np.sin(a) * q[1], np.full(n + 1, q[0])])
        j = np.arange(n)[:, None]; ms.append(Mesh(np.concatenate(V), np.concatenate(N), np.zeros((2 * n + 2, 2)), np.concatenate([j + [0, 1, n + 2], j + [0, n + 2, n + 1]])))
    m = join(ms)
    if axis == 'x': m = move(m, np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]]))
    if axis == 'y': m = move(m, np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]]))
    return m


def tube(pts, r, n=8, ry=None):
    P = np.array(pts, float); m = len(P); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; up = np.array([0, 1, 0.]) if abs(t[:, 1]).max() < .9 else np.array([1., 0, 0]); a = np.linspace(0, 2 * np.pi, n + 1); V, N = [], []
    for i in range(m): s = np.cross(t[i], up); s /= np.linalg.norm(s); w = np.cross(s, t[i]); q = np.cos(a)[:, None] * s + np.sin(a)[:, None] * w; V.append(P[i] + np.cos(a)[:, None] * s * r + np.sin(a)[:, None] * w * (ry or r)); N.append(q)
    T = [];
    for i in range(m - 1): j = np.arange(n)[:, None] + i * (n + 1); T += [j + [0, n + 1, 1], j + [1, n + 1, n + 2]]
    return Mesh(np.concatenate(V), np.concatenate(N), np.zeros((m * (n + 1), 2)), np.concatenate(T))


def orient(m):
    """Make the winding agree with the normals."""
    V = m.V[m.T]; g = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); bad = (g * m.N[m.T].sum(1)).sum(1) < 0; T = m.T.copy(); T[bad] = T[bad][:, ::-1]; return Mesh(m.V, m.N, m.P, T)
