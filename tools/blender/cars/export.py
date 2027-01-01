"""Builds car bodies and writes raw meshes for pack.mjs. python export.py list.json outdir [part/parts] [only,keys]"""
import sys, os, json, struct, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import *; import models, rims
rng = np.random.RandomState(7); k = np.arange(26) + .5; ph = np.arccos(1 - k / 26); th = np.pi * (1 + 5 ** .5) * k; HEMI = np.c_[np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)]


def occlusion(parts, c, far=.55):
    """Share of the hemisphere closed off within `far` metres (cosine-free, ground and wheels included)."""
    ms = [m for m, s in parts if s[6] != 20]; A = join(ms); n = len(A.V); V = np.concatenate([A.V, A.V * [-1, 1, 1]]); T = np.concatenate([A.T, A.T[:, ::-1] + n]); b = c.b; W = []
    for z in (b.zf, b.zr):
        for s in (1, -1): W.append(move(lathe([(-.1, 0), (-.1, b.wr), (.1, b.wr), (.1, 0)], 20, 'x'), t=(s * (c.hw - .13), b.wr, z)))
    w = join(W); T = np.concatenate([T, w.T + len(V)]); V = np.concatenate([V, w.V]); g = len(V); V = np.concatenate([V, [[-4, 0, -5], [4, 0, -5], [4, 0, 5], [-4, 0, 5]]]); T = np.concatenate([T, [[g, g + 1, g + 2], [g, g + 2, g + 3]]]); bv = BVHTree.FromPolygons(V.tolist(), T.tolist()); cast = bv.ray_cast; memo = {}; out = []
    for m, s in parts:
        if s[6] == 20: out.append(np.zeros(len(m.V))); continue
        r = np.zeros(len(m.V)); N = m.N; up = np.where(np.abs(N[:, [1]]) < .9, [[0, 1., 0]], [[1., 0, 0]]); X = np.cross(up, N); X /= np.linalg.norm(X, axis=1, keepdims=True) + 1e-9; Y = np.cross(N, X); D = HEMI[None, :, 0, None] * X[:, None] + HEMI[None, :, 1, None] * Y[:, None] + HEMI[None, :, 2, None] * N[:, None]; O = (m.V + N * .003); ky = np.c_[m.V.round(3), N.round(1)]
        for i in range(len(m.V)):
            key = tuple(ky[i])
            if key in memo: r[i] = memo[key]; continue
            h = 0.; o = O[i].tolist()
            for d in D[i].tolist():
                q = cast(o, d, far)[3]
                if q is not None: h += 1 - (q / far) ** 2 * .6
            r[i] = memo[key] = h / len(HEMI)
        out.append(r)
    return out


def tables(c):
    """Lookup tables with which the game places the cabin, badges and wipers."""
    b = c.b; z = np.linspace(-c.h2, c.h2, 44); hit = lambda f, d, *a: (lambda r: d if r[0] is None else f(r[0]))(a[0](*a[1:])); T = lambda v: [round(float(q), 3) for q in np.ravel(v)]
    y = np.linspace(b.gc + .04, c.H * .98, 16); x = np.linspace(0, .96, 12) * c.hw
    top = [[hit(lambda p: p[1], .0, c.top, xx, zz) for zz in z] for xx in x]
    for r in top:
        for i in range(1, 44): r[i] = r[i] or r[i - 1]
        for i in range(42, -1, -1): r[i] = r[i] or r[i + 1]
    side = [[hit(lambda p: p[0], .05, c.side, zz, yy) for zz in z] for yy in y]; back = [[hit(lambda p: p[2], 9., c.back, xx, yy) for xx in x] for yy in y]
    for j in range(1, 16):
        for i in range(44): side[j][i] = side[j][i] if side[j][i] > .06 else side[j - 1][i]
    for j in range(16):
        for i in range(1, 12): back[j][i] = back[j][i] if back[j][i] < 0 else back[j][i - 1]
        if back[j][0] > 0: back[j] = back[j - 1]
    return dict(belt=T(b.belt(z)), top=T(top), side=T(side), back=T(back), ys=[float(y[0]), float(y[-1])], xm=float(x[-1]), edge=T(np.interp(-z, -c.rX[:, 2], c.rX[:, 0])))


def write(path, groups, head):
    st = []; blob = b''; G = {}
    for name, parts, ao in groups:
        V, N, S, A, T, o = [], [], [], [], [], 0
        for (m, s), a in zip(parts, ao):
            if s not in st: st.append(s)
            V.append(m.V); N.append(m.N); S.append(np.full(len(m.V), st.index(s))); A.append(a); T.append(m.T + o); o += len(m.V)
        if not V: continue
        V, N, S, A, T = map(np.concatenate, (V, N, S, A, T)); n = len(V); d = np.c_[V, N, S, A].astype('<f4').tobytes(); G[name] = [len(blob), n, len(T)]; blob += d + T.astype('<u4').tobytes()
    head = json.dumps(dict(head, styles=[[round(v, 4) for v in s] for s in st], groups=G)).encode(); open(path, 'wb').write(struct.pack('<I', len(head)) + head + blob)


def spec(s): s = dict(s); s['o'] = models.SHAPES.get(s['key'], {}); return s
def one(s, out):
    c = Car(spec(s)).build(); b = c.b; body = [(orient(m), q) for m, q in c.out if q[6] != 20]; glass = [(orient(m), q) for m, q in c.out if q[6] == 20]; solo = [(orient(m), q) for m, q in c.solo]; oc = occlusion(body, c); p = c.p
    head = dict(key=s['key'], zf=b.zf, zr=b.zr, zc=b.zc, zw=b.zw, zre=b.zre, zd=b.zd, gc=b.gc, Ra=b.Ra, z0=c.z0, zB=c.zB if p.get('doors', 4) == 4 else c.ze, d=p.get('doors', 4), mid=int(bool(p.get('mid'))), rear='cab' if p.get('cab') else 'hatch' if p.get('tailg') else 'deck', dims=[s['L'], s['W'], s['H'], s['WB'], s['wr'], s['tw']], A=c.anch, tab=tables(c)); write(os.path.join(out, s['key'] + '.raw'), [('body', body, oc), ('glass', glass, [np.zeros(len(m.V)) for m, _ in glass]), ('solo', solo, [np.zeros(len(m.V)) + .2 for m, _ in solo])], head); return sum(m.n for m, _ in body)


if __name__ == '__main__':
    L = json.load(open(sys.argv[1])); out = sys.argv[2]; os.makedirs(out, exist_ok=True); i, n = map(int, (sys.argv[3] if len(sys.argv) > 3 else '0/1').split('/')); only = set(sys.argv[4].split(',')) if len(sys.argv) > 4 else None; bad = 0
    if i == 0 and not only or only and 'rims' in only:
        for k in range(len(rims.NAMES)):
            P = rims.rim(k); write(os.path.join(out, f'_rim{k}.rim'), [('rim', [(m, (float(s),)) for m, s in P], [np.zeros(len(m.V)) for m, _ in P])], dict(name=rims.NAMES[k]))
    for s in [q for q in L if not only or q['key'] in only][i::n]:
        t = time.time()
        try: q = one(s, out); print(s['key'], q, round(time.time() - t, 1), flush=True)
        except Exception as e: bad += 1; import traceback; print('HATA', s['key'], repr(e), traceback.format_exc().strip().split('\n')[-3].strip(), flush=True)
    sys.exit(bad > 0)
