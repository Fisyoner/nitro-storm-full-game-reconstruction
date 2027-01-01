"""Turns a body surface into a finished car: glass, lamps, grilles, shut lines, trim, mirrors and anchors for the game."""
import bpy, numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from shape import *
from face import face

# style = r,g,b, roughness, metal, clearcoat, lamp id (20 = glass mesh), surface kind. Same meaning as GB.sty in src/render/carbody.js.
PAINT = (1, 1, 1, .30, 0, 1, 0, 0); BODYC = (1, 1, 1, .30, 0, 1, 0, 15); BLACK = (.018, .018, .02, .55, 0, 0, 0, 0); PLAST = (.028, .028, .03, .72, 0, 0, 0, 0); GLOSS = (.010, .010, .012, .10, 0, .7, 0, 0); CHROME = (.78, .79, .80, .10, 1, 0, 0, 0); SATIN = (.46, .47, .48, .30, 1, 0, 0, 0); DARK = (.05, .05, .055, .35, .6, 0, 0, 0); GAP = (.004, .004, .004, .95, 0, 0, 0, 0); VOID = (.006, .006, .007, .9, 0, 0, 0, 0)
WIN = (.02, .024, .026, .03, 0, .9, 20, 2); CLEAR = (.3, .32, .34, .03, 0, 1, 20, 1); HOUSE = (.030, .030, .034, .22, .2, .5, 0, 0); REFL = (.72, .73, .75, .10, 1, 0, 0, 0); LENS = (.55, .62, .70, .05, .3, 1, 1, 0); HIGH = (.55, .62, .70, .05, .3, 1, 9, 0); DRL = (.82, .86, .92, .2, 0, .9, 2, 0); AMB = (.85, .36, .05, .22, 0, .9, 5, 0); RED0 = (.16, .006, .008, .10, 0, .9, 0, 0); SMOKE = (.05, .004, .006, .08, 0, .9, 0, 0); RTAIL = (.55, .02, .02, .18, 0, .9, 3, 0); RSTOP = (.42, .015, .015, .18, 0, .9, 4, 0); AMBR = (.55, .22, .04, .2, 0, .9, 5, 0); WHITE = (.62, .62, .64, .15, 0, .9, 7, 0); FOG = (.7, .72, .74, .1, .4, 1, 9, 0); FABRIC = (.022, .021, .022, .95, 0, 0, 0, 0); HEX = (.02, .02, .022, .5, .1, 0, 0, 5); DIA = (.02, .02, .022, .5, .1, 0, 0, 6); TIN = (.20, .20, .21, .4, .8, 0, 0, 0)
LIN = lambda a, n: np.linspace(0, a, n)


class Car:
    def __init__(c, s):
        c.s = s; b = c.b = Body(s); p = c.p = b.p; c.out = []; c.hw, c.h2, c.H = b.hw, b.h2, b.H; c.era = s['y0']; c.k = s['H'] / 1.45; c.sculpt(); m = b.m
        c.bvh = BVHTree.FromPolygons([tuple(v) for v in m.V], [tuple(t) for t in m.T.tolist()]); V, P = m.V, m.P
        i = np.where((V[:, 0] == 0) & (P[:, 0] > 9.4))[0]; i = i[np.argsort(P[i, 1])]; c.ts = P[i, 1]; c.ta = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(V[i], axis=0), axis=1))]); c.tz = V[i, 2]; c.ty = V[i, 1]
        i = np.where(np.abs(P[:, 0] - 7) < 1e-3)[0]; i = i[np.argsort(P[i, 1])]; c.rs, c.rX = P[i, 1], V[i]; c.A = lambda st: np.interp(st, c.ts, c.ta); c.X = lambda st: np.interp(st, c.rs, c.rX[:, 0]); c.ns = len(b.st) - 1
        e0 = V[(P[:, 1] < 1e-3) & (P[:, 0] >= 5)]; e1 = V[(P[:, 1] > c.ns - 1e-3) & (P[:, 0] >= 5)]
        def edge(E, lo):
            E = E[E[:, 1] > lo]; k = (E[:, 0] * 50).astype(int); q = np.array([E[k == i][E[k == i][:, 1].argmax()] for i in np.unique(k)]); q = q[q[:, 0] < .93 * c.hw]; A = np.stack([q[:, 0] ** i for i in (0, 2, 4)], 1); f = np.linalg.lstsq(A, q[:, 1], rcond=None)[0]; return lambda x: f[0] + f[1] * np.minimum(np.abs(x), .94 * c.hw) ** 2 + f[2] * np.minimum(np.abs(x), .94 * c.hw) ** 4
        c.ef, c.er = edge(e0, .5 * p['hf'] * c.H), edge(e1, .5 * p['de'] * c.H); f = V[(P[:, 1] < .5) & (P[:, 0] < 4)]; c.gF = float(V[(V[:, 2] > c.h2 - .4) & (V[:, 0] < .3), 1].min()); c.gR = float(V[(V[:, 2] < -c.h2 + .4) & (V[:, 0] < .3), 1].min())
        c.m = m; c.P = []; c.solo = []; c.anch = {}; c.F = face(s, p); c.seed = np.random.RandomState(abs(hash_(s['key'])) % 2 ** 31)

    # ---- helpers
    def add(c, m, st):
        if m.n: c.out.append((m, tuple(float(v) for v in st)))
    def hit(c, o, d):
        r = c.bvh.ray_cast(Vector(o), Vector(d)); return (np.array(r[0]), np.array(r[1]) * (1 if r[1].dot(Vector(d)) < 0 else -1)) if r[0] else (None, None)
    def front(c, x, y): return c.hit((max(x, 1e-4), y, c.h2 + 1), (0, 0, -1))
    def back(c, x, y): return c.hit((max(x, 1e-4), y, -c.h2 - 1), (0, 0, 1))
    def side(c, z, y): return c.hit((c.hw + 1, y, z), (-1, 0, 0))
    def top(c, x, z): return c.hit((max(x, 1e-4), 4, z), (0, -1, 0))
    def yv(c, x, v, f=True): g = c.gF if f else c.gR; return g + np.asarray(v) * ((c.ef if f else c.er)(np.asarray(x)) - g)
    def sculpt(c):
        b, p, m = c.b, c.p, c.b.m; V, P = m.V, m.P; iC = b.idx[0]; mod = c.s['style'] in ('mod', 'wedge'); hx = p.get('ridge', .008 if mod else 0)
        if hx:
            s = P[:, 1]; w = sm(iC - .15, iC - .7, s) * sm(.15, 1.1, s) * sm(6.9, 7.1, P[:, 0]); xl = np.interp(V[:, 2], [b.zc, b.h2], [p.get('rx1', .80), p.get('rx0', .46)]) * b.hw; V[:, 1] += hx * w * sm(xl + .035, xl - .015, V[:, 0])
        d = p.get('sill', .016 if mod else .004 if c.s['style'] == 'box' else .006)
        if d:
            ym = lerp(b.gc, b.belt(V[:, 2]), p.get('sculpt_y', .40)) + p.get('sculpt_s', .03) * (b.zf - V[:, 2]) / 2.7; w = sm(b.zr + b.Ra + .02, b.zr + b.Ra + .45, V[:, 2]) * sm(b.zf - b.Ra - .0, b.zf - b.Ra - .40, V[:, 2]) * (V[:, 0] > .5 * b.hw); t = V[:, 1] - ym; V[:, 0] -= d * w * np.exp(-(np.where(t > 0, t / .05, t / .12)) ** 2)
        m.N = renormal(V, m.T); z = V[:, 0] == 0; m.N[z, 0] = 0; m.N /= np.linalg.norm(m.N, axis=1, keepdims=True)

    def shift(c, m, d): return Mesh(m.V + np.asarray(d, float), m.N, m.P, m.T)
    def take(c, *fs):
        """Cut the region where every f < 0 out of the outer pieces; returns it as one mesh. Narrow bands need one f per edge."""
        got, new = [], []
        for m, st in c.P:
            for f in fs:
                if not m.n: break
                m, o = m.clip(f(m)); new.append((o, st))
            got.append(m)
        c.P = [q for q in new if q[0].n]; return weld(join(got))
    def whole(c, q, share=.2):
        """Keep the main patch of a cut region; crumbs cut off by a seam go back to the paint."""
        if not q.n: return q
        lab = np.arange(len(q.V)); T = q.T
        while True:
            lo = lab[T].min(1); new = lab.copy()
            for k in range(3): np.minimum.at(new, T[:, k], lo)
            new = new[new]
            if (new == lab).all(): break
            lab = new
        A = np.linalg.norm(np.cross(q.V[T[:, 1]] - q.V[T[:, 0]], q.V[T[:, 2]] - q.V[T[:, 0]]), axis=1); S = np.bincount(lab[T[:, 0]], A, len(q.V)); ok = S[lab[T[:, 0]]] >= share * S.max()
        if ok.all(): return q
        c.P.append((Mesh(q.V, q.N, q.P, T[~ok]).compact(), PAINT)); return Mesh(q.V, q.N, q.P, T[ok]).compact()
    def sub(c, q, *fs):
        for f in fs:
            if q.n: q = q.clip(f(q))[0]
        return q
    def paint(c, f, st):
        new = []
        for m, s0 in c.P:
            if s0 is not PAINT: new.append((m, s0)); continue
            a, o = m.clip(f(m)); new += [(o, s0), (a, st)]
        c.P = [q for q in new if q[0].n]
    def gap(c, f, w=.0068):
        """A shut line: a narrow groove with walls."""
        g = c.take(lambda m: f(m) - w / 2, lambda m: -f(m) - w / 2)
        if g.n: lo = g.offset(-.007); c.add(lo, GAP); c.add(wall(g, g.V, lo.V), GAP)
    def fv(c, F, zmin, rear=False):
        """Front / rear view region."""
        if rear: return lambda m: np.maximum(F(m.V[:, :2]), np.maximum(m.V[:, 2] - zmin, (m.N[:, 2] - .35) * .3))
        return lambda m: np.maximum(F(m.V[:, :2]), np.maximum(zmin - m.V[:, 2], (-m.N[:, 2] + .02) * .3))
    def sv(c, F, u=7.05): return lambda m: np.where((m.P[:, 0] < u) & (m.V[:, 0] > .3 * c.hw), F(m.V[:, [2, 1]]), 9.)
    def db(c, a0, a1, inset, r, u=6.75):
        """Rounded box on the deck: arc length along the centre line and distance from the rail."""
        def f(m):
            s = m.P[:, 1]; A = c.A(s); v1 = np.maximum(a0 - A, A - a1); v2 = m.V[:, 0] - (c.X(s) - inset); q = np.stack([v1, v2], 1) + r; d = np.hypot(*np.maximum(q, 0).T) + np.minimum(q.max(1), 0) - r; return np.where(m.P[:, 0] > u, d, 9.)
        return f

    # ---- everything
    def build(c):
        b, p, H, hw, h2, k = c.b, c.p, c.H, c.hw, c.h2, c.k; iC, iW, iR, iD = b.idx; c.P = [(c.m, PAINT)]; mod = c.s['style'] in ('mod', 'wedge'); box = c.s['style'] == 'box'; classic = c.s['body'] == 'classic'; cab = p.get('cab'); tg = p.get('tailg')
        arch = lambda m: np.where(m.V[:, 0] > .45 * hw, np.minimum(np.hypot(m.V[:, 2] - b.zf, m.V[:, 1] - b.wr), np.hypot(m.V[:, 2] - b.zr, (m.V[:, 1] - b.wr) * p.get('rcut', 1))) - b.Ra, 9.); c.take(arch)
        m0 = join([m for m, _ in c.P]); r = np.minimum(np.hypot(m0.V[:, 2] - b.zf, m0.V[:, 1] - b.wr), np.hypot(m0.V[:, 2] - b.zr, m0.V[:, 1] - b.wr)); B = m0.V.copy(); B[:, 0] -= .03; c.add(wall(m0, m0.V, B, lambda q: np.abs(np.minimum(np.hypot(q[:, 2] - b.zf, q[:, 1] - b.wr), np.hypot(q[:, 2] - b.zr, (q[:, 1] - b.wr) * p.get('rcut', 1))) - b.Ra) < .012), PLAST)
        if cab: c.bed()
        c.glass(); c.noses(); c.tails(); c.trim(); c.shuts()
        for m, s in c.P: c.add(m, s)
        c.parts(); c.under(); c.lift(); return c
    def lift(c):
        """Nothing (bumper bars, strips) may cover a number plate: bring it in front of whatever sits there."""
        for sg, i in c.pi.items():
            a = c.anch['plateF' if sg > 0 else 'plateR']; z = a[2] * sg
            for k, (m, _) in enumerate(c.out):
                if k == i: continue
                f = (np.abs(m.V[:, 0]) < .27) & (np.abs(m.V[:, 1] - a[1]) < .066)
                if f.any(): z = max(z, float((m.V[f, 2] * sg).max()) + .010)
            d = min(z - a[2] * sg, .16)
            if d > .004: a[2] += d * sg; c.out[i] = (c.shift(c.out[i][0], (0, 0, d * sg)), c.out[i][1])

    def glass(c):
        b, p, H, hw = c.b, c.p, c.H, c.hw; iC, iW, iR, iD = b.idx; tg, cab = p.get('tailg'), p.get('cab'); box = c.s['style'] == 'box'; mid = p.get('mid'); fr = p.get('frame', .050 if not box else .040); R3 = c.rX
        up = lambda z: np.interp(-z, -R3[:, 2], R3[:, 1]) - fr * .78; lo = lambda z: b.belt(z) + p.get('sillw', .016); c.up, c.lo = up, lo
        zs = np.linspace(b.zc, b.zd, 160); ok = up(zs) - lo(zs) > .028; z0 = zs[ok][0] - p.get('dlof', .02 if not mid else .10)
        ze = b.zre + .03 - b.sw(b.zre) if tg or cab else lerp(b.zre, b.zd, p.get('dlor', .42)); ze += p.get('dloz', .03 if cab else 0.); kink = p.get('kink', .05 if not (tg or cab) else -.05 if tg else .0)
        if mid: ze = b.zw - p.get('dlom', .52)
        zt = np.linspace(z0, ze, 26); lower = [(z, float(lo(z))) for z in np.linspace(z0 - .004, ze + kink, 22)]; upper = [(z, float(up(z))) for z in zt[::-1] if up(z) - lo(z) > .02]; D = poly(lower + upper, p.get('dloR', .022)); fs = c.sv(D); g = c.take(fs); d = fs(g); c.z0, c.ze = z0, ze
        rub, pane = g.clip(-.011 - d); wallto = rub.offset(-.004); c.add(wallto, BLACK); ch = p.get('dlo_chrome', c.s.get('lux', 0))
        for m, st in [(pane, None)]:
            d2 = fs(m); four = p.get('doors', 4) == 4; zb = c.zB = p.get('zB', lerp(z0, ze, .50 if not cab else .54)) if four else ze; pl = .032; sl = .10; yb = float(lo(zb)); bars = []
            if four: bars.append((zb, pl))
            if four and tg and c.s['body'] in ('suv', 'wagon', 'van') and not p.get('no_c'): bars.append((lerp(ze, zb, .36), .028))
            elif four and not tg and not cab and p.get('qlight', 1): bars.append((lerp(ze, zb, p.get('ql', .20)) + .04, .008))
            c.bars = bars; gl = m
            for i, (z, w) in enumerate(bars):
                e = lambda q: q.V[:, 2] - z + (q.V[:, 1] - yb) * sl * (1 if i == 0 else 1.6); t, o1 = gl.clip(e(gl) - w); t, o2 = t.clip(-e(t) - w); gl = join([o1, o2]); c.add(t.offset(-.003), GLOSS if c.era > 1990 else BLACK)
            c.add(gl.offset(-.006), WIN)
        if ch: t = c.take(lambda m: fs(m) - .010); up_ = t.offset(.0025); c.add(up_, CHROME); c.add(wall(t, up_.V, t.V), CHROME)
        # windscreen and rear screen
        wi = p.get('wsi', .052); a0, a1 = c.A(iC) + .035, c.A(iW) - .035; f = c.db(a0, a1, wi, .05); q = c.take(f); d = f(q); fb, gl = q.clip(-.028 - d); c.add(fb.offset(-.003), GLOSS); c.add(gl.offset(-.003), WIN); c.ws = (a0, a1, wi)
        cow = c.take(c.db(c.A(iC) - .055, a0 - .002, .0, .01)); c.add(cow.offset(-.010), PLAST); c.add(wall(cow, cow.V, cow.offset(-.010).V), GAP)
        if p.get('louvre'): f = c.db(c.A(iR) + .05, c.A(iD) - .05, .10, .06); q = c.take(f); c.recess(q, (0, -.03, 0), VOID, BLACK); s = np.sin(c.A(q.P[:, 1]) * 2 * np.pi / .11); bar, _ = q.clip(-s - .2); c.add(bar.offset(.002), GLOSS); c.add(wall(bar, bar.offset(.002).V, bar.offset(-.02).V), BLACK); c.rg = None
        else:
            t0, t1 = c.A(iR) + (.05 if not (tg or cab) else .055), c.A(iD) - (.03 if not (tg or cab) else .05); t1 = lerp(t0, t1, p.get('rgl', 1)); f = c.db(t0, t1, p.get('rsi', .06 if not tg else .075), .05 if not box else .03); q = c.take(f); d = f(q); fb, gl = q.clip(-.026 - d); c.add(fb.offset(-.003), GLOSS if c.era > 1985 else BLACK); c.add(gl.offset(-.003), WIN); c.rg = (t0, t1)
        if c.s['body'] == 'convertible': c.paint(lambda m: np.where((m.P[:, 0] > 6.2) & (m.P[:, 1] > iW - .25) & (m.P[:, 1] < iD - .02), -1., 1.), FABRIC)
        elif p.get('pano'): f = c.db(c.A(iW) + .07, c.A(iR) - .07, .06, .06); q = c.take(f); c.add(q, GLOSS)
        elif p.get('blackroof'): c.paint(lambda m: np.where((m.P[:, 1] > iW - .3) & (m.P[:, 1] < iR + .2), 6.93 - m.P[:, 0], 9.), GLOSS)

    def recess(c, q, d, back, side, keep=None):
        lo = c.shift(q, d); c.add(lo, back); c.add(wall(q, q.V, lo.V, keep), side); return lo
    def band(c, q, f, a, b_, off, st, deep=.006, st2=None):
        """Raised or sunk strip that follows the outline of a region: a < f < b_."""
        t = c.sub(q, lambda m: f(m) - b_, lambda m: a - f(m))
        if not t.n: return
        t2 = t.offset(off); c.add(t2, st); c.add(wall(t, t2.V, t.offset(off - deep).V), st2 or st)

    def noses(c):
        b, p, F, hw, h2, H, k = c.b, c.p, c.F, c.hw, c.h2, c.H, c.k; zl = h2 - p['cv'] - p.get('lampz', .26); c.lamp = None
        pts = lambda Q: [(x * hw, float(c.yv(x * hw, v))) for x, v in Q]; wrap = lambda Q: [((x if x < .955 * hw else 1.25 * hw), y) for x, y in Q]; sym = lambda Q: Q + [(-x, y) for x, y in Q[::-1]]
        # lamps first: grilles may butt against them
        for L in F['lamps']:
            if L['k'] == 'round':
                x, y, r = L['x'] * hw, float(c.yv(L['x'] * hw, L['y'])), L['r']; f = c.fv(disc(x, y, r), zl); q = c.take(f)
                if not q.n: continue
                P0, N = c.front(x, y); zc = float(q.V[:, 2].mean()); c.band(q, f, -.014, .0, .007, CHROME if L.get('chrome', 1) else BLACK, .012); _, inn = q.clip(-.013 - f(q)); inn = q.clip(f(q) + .013)[0]; rr = r - .013; zb = float(q.V[:, 2].min()); c.recess(inn, (0, 0, -.02), VOID, DARK); pr = np.linspace(0, rr, 9); zf0 = zc + .004; c.add(move(lathe([(-.05 + .05 * (t / rr) ** 2, t) for t in pr], 28), t=(x, y, zf0 - .004)), REFL if not L.get('led') else HOUSE)
                c.add(move(lathe([(0, .030), (.012, .026), (.018, .014), (.020, 0)], 20), t=(x, y, zf0 - .045)), LENS); t = np.linspace(rr, 0, 7); c.add(move(lathe([(.016 * (1 - (v / rr) ** 2), v) for v in t][::-1], 28), t=(x, y, zf0)), CLEAR)
                if L.get('led'): c.add(move(lathe([(.006, rr * .80), (.010, rr * .86), (.006, rr * .92)], 32), t=(x, y, zf0 - .006)), DRL)
                if c.lamp is None: c.lamp = (x, y, zf0)
                continue
            Q = wrap(pts(L['p'])) if c.era > 1995 else pts(L['p']); f = c.fv(poly(Q, L.get('r', .012)), zl - L.get('dz', 0)); q = c.take(f)
            if not q.n: continue
            cx = np.array(Q); old = L['k'] == 'glass'; dep = .055; d = f(q); house = REFL if old else HOUSE; lo = c.shift(q, (-.01, 0, -dep)); c.add(lo, house); c.add(wall(q, q.offset(-.003).V, lo.V), HOUSE if not old else TIN); c.add(q.offset(.0), CLEAR)
            y0, y1 = cx[:, 1].min(), cx[:, 1].max(); x0, x1 = cx[:, 0].min(), min(cx[:, 0].max(), float(q.V[:, 0].max()))
            inside = [(x, y) for x in np.linspace(x0, x1, 40) for y in [None]]
            def mid(x):  # vertical centre and half height of the lamp at x
                ys = np.linspace(y0 - .01, y1 + .01, 60); dd = poly(Q, .004)(np.c_[np.full(60, x), ys]); i = np.where(dd < 0)[0]; return (ys[i[0]] + ys[i[-1]]) / 2, (ys[i[-1]] - ys[i[0]]) / 2, True if len(i) else False
            for j, t in enumerate(L.get('proj', (.36, .62) if not old else (.45,))):
                try: y, hh, _ = mid(lerp(x0, x1, t))
                except IndexError: continue
                x = lerp(x0, x1, t); P0, N = c.front(x, y)
                if P0 is None: continue
                r = min(L.get('pr', .034 if not old else .062), hh * .80); zz = P0[2] - .016; st = LENS if j == 0 else HIGH
                if old: c.add(move(lathe([(-.035, 0), (-.03, r * .5), (0, r)], 20), t=(x, y, zz)), REFL); c.add(move(lathe([(0, .020), (.014, .014), (.018, 0)], 14), t=(x, y, zz - .030)), st)
                elif L.get('sq'): c.add(rbox(r * 2.1, r * 1.35, .03, x, y, zz - .012, .005), st); c.add(rbox(r * 2.5, r * 1.75, .028, x, y, zz - .018, .006), DARK)
                else: c.add(move(lathe([(-.02, r * 1.22), (0, r * 1.20), (.002, r * 1.06), (-.006, r)], 24), t=(x, y, zz)), SATIN); c.add(move(lathe([(-.006, r), (.006, r * .72), (.011, r * .38), (.012, 0)], 20), t=(x, y, zz)), st)
                if c.lamp is None: c.lamp = (x, y, P0[2])
            g = L.get('drl', 'top'); w = L.get('dw', .011); ins = .007; lm = {}
            for x in np.linspace(x0 + .004, x1 - .004, 24):
                try: lm[x] = mid(x)[0]
                except IndexError: pass
            if not lm: lm = {x0: (y0 + y1) / 2}
            up = lambda m: m.V[:, 1] - np.interp(m.V[:, 0], list(lm), list(lm.values())); U = lambda m: (m.V[:, 0] - x0) / (x1 - x0); ring = [lambda m: f(m) + ins, lambda m: -f(m) - ins - w]
            sel = {'top': [ring + [lambda m: -up(m)]], 'bottom': [ring + [up]], 'ring': [ring], 'in': [ring + [lambda m: U(m) - .25]], 'out': [ring + [lambda m: .72 - U(m)]], 'L': [ring + [up], ring + [lambda m: -up(m), lambda m: U(m) - .16]], 'C': [ring + [lambda m: -up(m)], ring + [up, lambda m: U(m) - .14]],
                   'U': [ring + [up], ring + [lambda m: -up(m), lambda m: U(m) - .12], ring + [lambda m: -up(m), lambda m: .88 - U(m)]], 'mid': [[lambda m: f(m) + .010, lambda m: up(m) - w * .6, lambda m: -up(m) - w * .6]], 'two': [[lambda m: f(m) + .010, lambda m, j=j: up(m) - j - .004, lambda m, j=j: j - .004 - up(m)] for j in (-.015, .015)]}.get(g)
            for fs in sel or []:
                if old: break
                t = c.sub(q, *fs)
                if t.n: t2 = t.offset(-.008); c.add(t2, DRL); c.add(wall(t, t2.V, t.offset(-.02).V), DRL)
            if L.get('ind', 1):
                t = c.sub(q, lambda m: f(m) + (.004 if old else ins + w + .004), lambda m: ((.90 if c.era > 1992 else .80) if old else .74) - U(m), *([] if old else [lambda m: up(m) - .008, lambda m: -up(m) - .008]))
                if t.n: c.add(c.shift(t, (-.004, 0, -.016 if not old else -.006)), AMB)
        for G in F.get('inds', []): f = c.fv(poly(pts(G['p']), .005), zl - .1); q = c.take(f); c.add(q, AMB); c.add(wall(q, q.V, q.offset(-.01).V), GAP)
        for G in F['grilles']:
            Q = pts(G['p']); Q = Q if G.get('pair') else sym(Q); f = c.fv(poly(Q, G.get('r', .018)), zl); q = c.take(f)
            if not q.n: continue
            fw = G.get('fw', .012); fr = {'chrome': CHROME, 'satin': SATIN, 'black': GLOSS, 'body': BODYC}.get(G.get('frame'))
            if fr: c.band(q, f, -fw, .0, G.get('fo', .005), fr, .02); q = q.clip(f(q) + fw)[0]
            if not q.n: continue
            pat = G.get('pat', 'h'); dep = G.get('dep', .05)
            if pat == 'panel': c.recess(q, (0, 0, -.006), {'body': PAINT, 'gloss': GLOSS, 'black': BLACK}[G.get('fill', 'gloss')], GAP); continue
            if pat in ('hex', 'dia'): c.recess(q, (0, 0, -.016), HEX if pat == 'hex' else DIA, BLACK); continue
            c.recess(q, (0, 0, -dep), VOID, BLACK); n = G.get('n', 7); V = q.V; y0, y1 = V[:, 1].min(), V[:, 1].max(); ax = V[:, 0]; wf = G.get('bw', .38)
            bars = c.slats(q, pat, n, wf, y0, y1, G.get('pitch', .045)); st = {'chrome': CHROME, 'satin': SATIN, 'gloss': GLOSS, 'body': BODYC}.get(G.get('bars', 'gloss'), GLOSS)
            for t in bars: t2 = c.shift(t, (0, 0, -.006)); c.add(t2, st); c.add(wall(t, t2.V, c.shift(t, (0, 0, -.026)).V), st)
            if G.get('mid'): yy = lerp(y0, y1, G['mid']); w = G.get('mw', .014); t = c.sub(q, lambda m: m.V[:, 1] - yy - w, lambda m: yy - m.V[:, 1] - w); t2 = c.shift(t, (0, 0, .004)); c.add(t2, SATIN if G.get('ms') else CHROME); c.add(wall(t, t2.V, c.shift(t, (0, 0, -.02)).V), SATIN)
        for x, v in F.get('fogs', []):
            y = float(c.yv(x * hw, v)); P0, N = c.front(x * hw, y)
            if P0 is not None: c.add(move(lathe([(-.03, .044), (.002, .042), (.004, .034), (-.008, .031)], 22), t=(x * hw, y, P0[2])), BLACK); c.add(move(lathe([(-.008, .031), (.002, .018), (.004, 0)], 18), t=(x * hw, y, P0[2])), FOG)
        # number plate
        y = float(c.yv(0, F.get('plate', .36))); c.plate(1, y)
    def take_from(c, q, d): return q.clip(d)[0]
    def slats(c, q, pat, n, wf, y0, y1, pitch):
        r = []
        if pat == 'h':
            w = (y1 - y0) / n
            for i in range(n): r.append(c.sub(q, lambda m: m.V[:, 1] - (y0 + (i + .5) * w) - w * wf / 2, lambda m: (y0 + (i + .5) * w) - m.V[:, 1] - w * wf / 2))
        else:
            for i in range(int(q.V[:, 0].max() / pitch) + 1): r.append(c.sub(q, lambda m: m.V[:, 0] - (i + .5) * pitch - pitch * wf / 2, lambda m: (i + .5) * pitch - m.V[:, 0] - pitch * wf / 2))
        return [t for t in r if t.n]
    def plate(c, sg, y):
        P0, N = (c.front if sg > 0 else c.back)(.0, y); xs = [(c.front if sg > 0 else c.back)(x, y + dy)[0] for x in (.0, .12, .25) for dy in (-.05, .05)]; z = max(v[2] * sg for v in xs if v is not None) * sg; a = float(np.arcsin(np.clip(N[1], -.45, .45))); z += sg * .004; c.add(rbox(.535, .125, .014, 0, y, z, .004, rot('x', -a * sg)) if 1 else None, BLACK); c.__dict__.setdefault('pi', {})[sg] = len(c.out) - 1; c.anch['plateF' if sg > 0 else 'plateR'] = [0, y, z + sg * .0088, -a]

    def tails(c):
        b, p, F, hw, h2, H = c.b, c.p, c.F, c.hw, c.h2, c.H; zl = -h2 + p['cr'] + p.get('tailz', .17); pts = lambda Q: [(x * hw, float(c.yv(x * hw, v, False))) for x, v in Q]; sym = lambda Q: Q + [(-x, y) for x, y in Q[::-1]]
        k0 = len(c.out)
        for L in F['tails']:
            if L['k'] == 'round':
                x, y, r = L['x'] * hw, float(c.yv(L['x'] * hw, L['y'], False)), L['r']; f = c.fv(disc(x, y, r), zl, True); q = c.take(f); v = f(q); c.band(q, f, -.009, 0, .005, CHROME if L.get('chrome', 1) else BLACK, .01); q = q.clip(f(q) + .009)[0]; c.add(wall(q, q.V, q.offset(-.01).V), BLACK); q = q.offset(-.006); rr = np.hypot(q.V[:, 0] - x, q.V[:, 1] - y); i, o = q.clip(rr - r * .36); c.add(i, {'a': AMBR, 'w': WHITE, 's': RSTOP}[L.get('c', 's')]); o1, o2 = o.clip(rr_(o, x, y) - r * .74); c.add(o1, RSTOP if L.get('c') != 's' else RED0); c.add(o2, RTAIL); continue
            Q = pts(L['p']); wide = L.get('wide'); Q = [((x if x < .955 * hw else 1.25 * hw), y) for x, y in Q] if L['k'] != 'glass' or c.era > 1995 else Q; f = c.fv(poly(sym(Q) if wide else Q, L.get('r', .012)), zl + L.get('dz', 0), True); q = c.whole(c.take(f))
            if not q.n: continue
            x0, x1 = min(v[0] for v in Q), min(max(v[0] for v in Q), float(q.V[:, 0].max())); y0, y1 = q.V[:, 1].min(), q.V[:, 1].max(); c.add(wall(q, q.V, q.offset(-.014).V), BLACK); old = L['k'] == 'glass'; base = SMOKE if L.get('smoke') else RED0
            if old:  # coloured lens blocks
                r, q2 = q.clip(-.004 - f(q)); c.add(r, BLACK)
                for a, b_, st in L.get('blocks', [(0, .30, 'w'), (.30, .66, 't'), (.66, 1, 'a')]):
                    hz = L.get('v'); t = (q2.V[:, 0] - x0) / (x1 - x0) if not hz else (q2.V[:, 1] - y0) / (y1 - y0); s = (x1 - x0) if not hz else (y1 - y0); g = q2.clip(np.maximum(a - t, t - b_) * s + .0015)[0]
                    if st == 't': h_, lo = g.clip(lerp(y0, y1, .5) - g.V[:, 1]) if not hz else g.clip(lerp(x0, x1, .5) - g.V[:, 0]); c.add(h_, RTAIL); c.add(lo, RSTOP)
                    else: c.add(g, {'w': WHITE, 'a': AMBR, 's': RSTOP, 'r': RTAIL}[st])
                continue
            lo = q.offset(-.012); c.add(lo, base); c.add(q, CLEAR); w = L.get('dw', .012); ins = .007; n = L.get('n', 6); W_ = x1 - x0; U = lambda m: (m.V[:, 0] - x0) / (W_ + 1e-6); M = sorted(midline(L['p'], hw)); up = lambda m: m.V[:, 1] - c.yv(m.V[:, 0], np.interp(m.V[:, 0], *zip(*M)), False); core = lambda m: f(m) + ins; ring = [core, lambda m: -f(m) - ins - w]
            S_ = {'ring': [ring], 'bar': [[core, lambda m: up(m) - w * .6, lambda m: -up(m) - w * .6]], 'top': [ring + [lambda m: -up(m)]], 'L': [ring + [up], ring + [lambda m: -up(m), lambda m: .86 - U(m)]], 'C': [ring + [lambda m: .42 - U(m)]], 'bars': [[core, lambda m, j=j: up(m) - j - .006, lambda m, j=j: j - .006 - up(m)] for j in (-.018, .018)],
                  'blocks': [[core, lambda m, j=j: U(m) - (j + .80) / n, lambda m, j=j: (j + .2) / n - U(m)] for j in range(n)], 'claws': [[core, lambda m, j=j: (m.V[:, 0] - x0 - W_ * (.16 + j / n * .95)) - up(m) * .9 - .011, lambda m, j=j: -(m.V[:, 0] - x0 - W_ * (.16 + j / n * .95)) + up(m) * .9 - .011] for j in range(3)]}[L.get('sig', 'ring')]
            for fs in S_:
                t = c.sub(q, *fs)
                if t.n: t2 = t.offset(-.004); c.add(t2, RTAIL); c.add(wall(t, t2.V, t.offset(-.011).V), RTAIL)
            inner = lambda m: f(m) + ins + w + .005
            for u0, u1, h, st in ((.52, 1.1, 9, RSTOP), (.30, .48, 9, AMBR), (.10, .26, 9, WHITE)):
                if st is not RSTOP and wide: u0, u1 = (.62, .70) if st is AMBR else (.52, .60)
                elif wide: u0 = .74
                t = c.sub(q, inner, lambda m: u0 - U(m), lambda m: U(m) - u1)
                if t.n: c.add(t.offset(-.009), st)
        # light bars and plain round lamps leave no room for these: a slim strip of its own right below
        have = {q for m, q in c.out[k0:] if m.n}; need = [q for q in (RSTOP, AMBR) if q not in have]; red = [m for m, q in c.out[k0:] if m.n and q in (RTAIL, RSTOP)]
        if need:
            y1 = min((float(m.V[m.V[:, 0] > .5 * hw, 1].min()) for m in red if (m.V[:, 0] > .5 * hw).any()), default=.5 * H) - .014; y0 = y1 - .026; xa, xb = (.60 if len(need) > 1 else .70) * hw, .90 * hw
            q = c.whole(c.take(c.fv(poly([(xa, y0), (xb, y0), (xb, y1), (xa, y1)], .006), -h2 + .45, True)))
            if q.n:
                c.add(wall(q, q.V, q.offset(-.008).V), BLACK); w = (xb - xa) / len(need)
                for j, st in enumerate(need): g = c.sub(q, lambda m: xa + j * w + .003 - m.V[:, 0], lambda m: m.V[:, 0] - xa - (j + 1) * w + .003); c.add(g.offset(-.003), st)
        for G in F.get('rear', []):  # dark panels, diffusers, chrome strips
            Q = sym(pts(G['p'])) if not G.get('pair') else pts(G['p']); f = c.fv(poly(Q, G.get('r', .01)), zl, True); q = c.take(f); st = {'gloss': GLOSS, 'black': PLAST, 'chrome': CHROME, 'satin': SATIN, 'hex': HEX, 'body': BODYC}[G.get('st', 'black')]; dp = G.get('dep', .004)
            if dp >= 0: c.recess(q, (0, 0, dp), st, GAP)
            else: q2 = q.offset(-dp); c.add(q2, st); c.add(wall(q, q2.V, q.V), st)
        v = F.get('rplate', .62); y = float(c.yv(0, v, False))
        if F.get('pocket', 1) and c.era > 1985 and not p.get('cab'): f = c.fv(poly([(-.30, y - .085), (.30, y - .085), (.28, y + .085), (-.28, y + .085)], .02), zl, True); q = c.take(f); dz = .022; lo = c.recess(q, (0, 0, dz), BODYC, BODYC); c.bz = dz
        else: dz = 0
        c.plate(-1, y); a = c.anch['plateR']; lastbox = c.out[-1]
        if dz: a[2] += dz; c.out[-1] = (c.shift(lastbox[0], (0, 0, dz)), lastbox[1])

    def trim(c):
        b, p, hw, h2, H = c.b, c.p, c.hw, c.h2, c.H; cl = p.get('clad', 0); zf, zr = b.zf, b.zr; R = b.Ra
        arc = lambda m: np.minimum(np.hypot(m.V[:, 2] - zf, m.V[:, 1] - b.wr), np.hypot(m.V[:, 2] - zr, m.V[:, 1] - b.wr)) - R
        if cl: c.paint(lambda m: np.where(m.V[:, 0] > .6 * hw, np.minimum(arc(m) - .048, m.V[:, 1] - (b.gc + .15 * c.k)), m.V[:, 1] - (b.gc + .15 * c.k)), PLAST)
        else: lo = p.get('valance', .05); c.paint(lambda m: m.V[:, 1] - (b.gc + lo + .03 * sm(.6, .2, np.abs(m.V[:, 2]) / h2) * 0 + (.12 if c.era > 2008 and c.s['body'] not in ('super', 'hyper') else .035) * (m.V[:, 2] < zr - R) + p.get('fval', .01) * (m.V[:, 2] > zf)), PLAST if c.era > 1985 else BLACK)
        if p.get('strip'): y = p['strip']; c.paint(c.sv(lambda q: np.abs(q[:, 1] - (b.belt(q[:, 0]) * y)) - .022, 5), PLAST)
        if p.get('bumper'):  # separate bumper bars of older cars
            st = CHROME if p['bumper'] == 'chrome' else PLAST; y0, y1, o = p.get('bar', (.40, .58, .035))
            for sg, yv in ((1, True), (-1, False)):
                f = lambda m, sg=sg, yv=yv: np.maximum(np.maximum(c.yv(m.V[:, 0], y0, yv) - m.V[:, 1], m.V[:, 1] - c.yv(m.V[:, 0], y1, yv)), ((zf + R + .04) - m.V[:, 2]) if sg > 0 else m.V[:, 2] - (zr - R - .04)); q = c.take(f); q.N; n2 = q.N.copy(); n2[:, 1] = 0; n2 /= np.linalg.norm(n2, axis=1, keepdims=True) + 1e-9; yy = (q.V[:, 1] - c.yv(q.V[:, 0], (y0 + y1) / 2, yv)) / (.5 * (y1 - y0) * .6 * H); rn = np.clip(1 - np.abs(yy) ** 3, 0, 1) * .35 + .65; t = Mesh(q.V + n2 * (o * rn)[:, None], q.N, q.P, q.T); t = Mesh(t.V, renormal_flip(t, q.N), q.P, q.T); c.add(t, st); c.add(wall(q, t.V, q.V), st); c.add(q, BLACK)

    def shuts(c):
        b, p, hw, h2, H = c.b, c.p, c.hw, c.h2, c.H; iC, iW, iR, iD = b.idx; zf, zr, R, gc = b.zf, b.zr, b.Ra, b.gc; tg, cab, mid = p.get('tailg'), p.get('cab'), p.get('mid'); ys = gc + p.get('doory', .135); R3 = c.rX; rl = lambda z: np.interp(-np.asarray(z), -R3[:, 2], R3[:, 1]) - .010; blt = lambda z: float(b.belt(z)); four = p.get('doors', 4) == 4; frameless = p.get('frameless', not four)
        zA = min(zf - R - .07, c.z0 + .02); zB = c.zB if four else max(c.ze + .05, zr + R * .72) if not mid else c.ze + .02; topl = (lambda z: lo_(z)) if frameless else rl; lo_ = lambda z: blt(z) + .004
        def door(za, zb, rear=False):
            n = 14; fr = []; 
            for y in np.linspace(ys, blt(za) - .01, n): fr.append((za + .05 * ((y - ys) / (blt(za) - ys) - .5) * (0 if rear else -1) + .02 * np.sin(np.pi * (y - ys) / (blt(za) - ys)) * (0 if rear else 1), y))
            tp = [(z, float(topl(z))) for z in np.linspace(za, zb, 24)]; tp = [(z, max(y, blt(z) - .004)) for z, y in tp]; re = []
            for y in np.linspace(tp[-1][1], ys, 30):
                z = zb
                if y > blt(zb): z = zb - (y - blt(zb)) * .10
                dy = y - b.wr
                if abs(dy) < R + .07: z = max(z, zr + np.sqrt((R + .07) ** 2 - dy * dy))
                re.append((z, y))
            return poly(fr + tp + re, .014)
        d1 = door(zA, zB - .004); c.gap(c.sv(d1))
        if four: zc_ = p.get('zC', (c.ze + .05) if not tg else lerp(c.ze, c.zB, .36) if len(c.bars) > 1 else c.ze + .04); zc_ = max(zc_, zr - .05); c.gap(c.sv(door(zB + .002, zc_, True))); c.doors = (zA, zB, zc_)
        else: c.doors = (zA, zB, zB)
        # bonnet, boot
        hin = p.get('hoodi', .012); a0 = p.get('hooda', .035); c.gap(c.db(c.A(0) + a0, c.A(iC) - .060, hin, .03))
        zr0 = -h2 + p['cr'] + .25
        if not tg and not cab:
            a1 = c.A(iD) + .035; xe = float(c.X(c.ns)) - .02; yt = float(c.yv(0, p.get('booty', .50), False)); db = c.db(a1, 99, .02, .02)
            def boot(m): v = m.V; fas = (m.P[:, 1] > c.ns - .02) | ((m.P[:, 0] < 5.2) & (v[:, 2] < zr0)) | ((v[:, 2] < zr0) & (v[:, 1] < c.er(v[:, 0]) - .006)); d = db(m); e = np.maximum(v[:, 0] - xe * lerp(.92, 1, np.clip((v[:, 1] - yt) / .25, 0, 1)), yt - v[:, 1]); return np.where(fas & (v[:, 2] < zr0), e, d)
            if not mid: c.gap(boot)
        elif tg:
            yt = float(c.yv(0, p.get('booty', .34), False)); xw = p.get('gatex', .80) * hw; c.gap(c.fv(lambda q: np.maximum(np.abs(q[:, 0]) - xw * np.interp(q[:, 1], [yt, b.belt(-h2 + .1), H], [.93, 1, .80]), np.maximum(yt - q[:, 1], q[:, 1] - p['yre'] * H + .005)), zr0 + .25, True))
        else: yt = float(c.yv(0, .46, False)); c.gap(c.fv(lambda q: np.maximum(np.abs(q[:, 0]) - .80 * hw, yt - q[:, 1]), zr0, True))
        # bumper joints
        if not p.get('bumper'):
            for sg, a in ((1, zf), (-1, zr)):
                ye = c.lamp[1] - .03 if sg > 0 and c.lamp else float(c.yv(.9 * hw, c.F.get('bj', .66), False)); an = p.get('bja', .62); z0 = a + sg * (R - .005) * np.cos(an); y0 = b.wr + R * np.sin(an); z1 = (h2 - p['cv'] * .55) if sg > 0 else (-h2 + p['cr'] * .6 + .05); Q = [(z0, y0), (lerp(z0, z1, .35), lerp(y0, ye, .55)), (z1, ye)]; g = line(Q, 0); c.gap(lambda m, g=g, sg=sg, a=a: np.where((m.V[:, 0] > .55 * hw) & ((m.V[:, 2] - a) * sg > 0) & (m.P[:, 0] < 5), g(m.V[:, [2, 1]]), 9.), .005)
        if c.s['fuel'] != 'E' and not mid: y = blt(zr) - .135 * c.k; zq = zr - .13; g = poly([(zq - .07, y - .062), (zq + .07, y - .062), (zq + .07, y + .062), (zq - .07, y + .062)], .03); c.gap(c.sv(g, 5), .004)

    def bed(c):
        b, p = c.b, c.p; iD = b.idx[3]; f = c.db(c.A(iD) + .02, c.A(c.ns) - .05, .055, .03); q = c.take(f); lo = c.shift(q, (0, -.50, 0)); lo = Mesh(np.c_[lo.V[:, 0], np.full(len(lo.V), lo.V[:, 1].mean()), lo.V[:, 2]], np.tile([0, 1., 0], (len(lo.V), 1)), lo.P, lo.T); c.add(lo, PLAST); c.add(wall(q, q.V, np.c_[q.V[:, 0], lo.V[:, 1], q.V[:, 2]]), PLAST)
        for m in [c.take(c.db(c.A(iD) + .02, c.A(c.ns) - .01, .012, .03))]: c.add(m.offset(.008), PLAST); c.add(wall(m, m.offset(.008).V, m.V), PLAST)
        X = float(c.X(iD + .5)); y = c.p['dk'] * c.H
        if p.get('bar', 1): z = b.zd - .22; c.add(tube([(X - .02, y - .02, z - .10), (X - .05, y + .22, z - .03), (X - .12, y + .36, z), (X - .22, y + .41, z), (0, y + .42, z)], .03, 12), SATIN if c.s['hp'] > 180 else BLACK)

    def parts(c):
        b, p, hw, h2, H, s, F = c.b, c.p, c.hw, c.h2, c.H, c.s, c.F; iC, iW, iR, iD = b.idx; mod = s['style'] in ('mod', 'wedge'); old = c.era < 1992; tg = p.get('tailg')
        # mirrors: subdivided shell with a recessed glass
        zm = c.z0 - p.get('mz', .12 if not p.get('mid') else .02); ym = float(c.lo(zm)) + .035; P0, _ = c.side(zm, ym - .05); xm = P0[0]; big = s['body'] in ('suv', 'pickup', 'van'); w, h = (.185, .122) if not big else (.185, .155)
        if old: w, h = .15, .095
        cx = xm + w / 2 + p.get('mx', .030); cy = ym + h * .5 - .005
        def shell(bm):
            import bmesh; bmesh.ops.create_cube(bm, size=1); bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=1, use_grid_fill=True)
            for v in bm.verts:
                x, y, z = v.co.x * 2, v.co.y * 2, v.co.z * 2; t = (z + 1) / 2; f = 1 - .34 * t ** 1.5; v.co = (x * w / 2 * f * (1 if x < 0 else 1 - .05 * abs(y)) - .012 * t, y * h / 2 * f * (1 - .16 * (x + 1) / 2) - .004 * t, z * (.058 if not old else .035) - .028 * (x + 1) / 2)
            cr = bm.edges.layers.float.get('crease_edge') or bm.edges.layers.float.new('crease_edge')
            for e in bm.edges:
                if all(v.co.z < -.02 for v in e.verts) and abs(e.verts[0].co.x - e.verts[1].co.x) + abs(e.verts[0].co.y - e.verts[1].co.y) > .01 and not any(abs(v.co.x + .0) < w * .2 and abs(v.co.y) < h * .2 for v in e.verts): e[cr] = .75
            return [('SUBSURF', {'levels': 3 if not old else 2})]
        mm = part(shell); mm = move(mm, rot('y', -.14), (cx, cy, zm)); f = mm.N[:, 2]; gl, sh = mm.clip((f + .93) * .1); c.add(gl, GLOSS); lowb = cy - h * .34; lo, sh = sh.clip(sh.V[:, 1] - lowb); c.add(sh, BODYC if not (old and s['hp'] < 140) else BLACK); c.add(lo, BLACK)
        if c.era > 2006: t = sh.clip(np.maximum(np.abs(sh.V[:, 1] - cy - .002) - .0055, np.maximum(-.2 - sh.N[:, 2], cx - .05 - sh.V[:, 0])))[0]; c.add(t.offset(.0022), AMB)
        c.add(rbox(max(.05, cx - w * .30 - xm + .04), .030, .045, (xm - .02 + cx - w * .30) / 2, cy - h * .36, zm + .012, .010, rot('z', .22)), BLACK); g = gl.V; c.anch['mirror'] = [float(g[:, 0].mean()), float(g[:, 1].mean()), float(g[:, 2].mean()) - .002, w * .84, h * .80]
        # door handles
        y_ = p.get('handy', .105) * c.k
        for z, on in ((c.doors[1] + .13, 1), (c.doors[2] + .15, p.get('doors', 4) == 4)):
            if not on or p.get('nohandle'): continue
            z = max(z, b.zr + .28) if on and z < c.doors[1] - .3 else z; y = float(b.belt(z)) - y_; P0, N = c.side(z, y)
            if P0 is None: continue
            T = np.array([0, 0, 1.]); M = np.stack([N, np.cross(T, N) * -1 if 0 else np.array([0, 1, 0]), T], 1)
            if p.get('flush'): c.add(rbox(.006, .026, .20, P0[0] + .0005, y, z, .003), BODYC if s['fuel'] == 'E' else BODYC); continue
            if old: c.add(rbox(.018, .030, .13, P0[0] + .010, y, z, .006), CHROME if c.era < 1982 else BLACK); c.add(rbox(.006, .042, .15, P0[0] + .001, y, z, .003), BLACK); continue
            cup = move(lathe([(-.003, .050), (.0005, .047), (-.0015, .030), (-.002, 0)], 24, 'x'), np.diag([1, .62, 1.5]), (P0[0], y, z)); c.add(cup, BODYC); c.add(tube([(P0[0] + .002, y + .004, z - .088), (P0[0] + .026, y + .004, z - .07), (P0[0] + .031, y + .004, z), (P0[0] + .026, y + .004, z + .07), (P0[0] + .002, y + .004, z + .088)], .007, 8, .012), CHROME if s.get('lux') and not p.get('mid') and c.seed.rand() < .3 else BODYC)
        # roof: aerial, rails, rear spoiler
        if c.era > 2004 and s['body'] not in ('convertible', 'pickup') and not p.get('mid'):
            P0, N = c.top(0, b.zre + .22)
            def fin(bm):
                import bmesh; bmesh.ops.create_cube(bm, size=1)
                for v in bm.verts: t = v.co.y + .5; v.co = (v.co.x * .05 * (1 - .72 * t), t * .058, v.co.z * .17 * (1 - .62 * t) - .045 * t)
                return [('BEVEL', {'width': .006, 'segments': 2, 'limit_method': 'NONE'})]
            c.add(move(part(fin), rot('x', -.06), (0, P0[1] - .006, P0[2])), BODYC)
        elif c.era < 2005 and s['body'] not in ('super', 'hyper'): P0, _ = c.side(b.zf - .28, float(b.belt(b.zf - .28)) - .02); a = (min(P0[0], hw * .84), float(b.belt(b.zf - .28)) - .01, b.zf - .28); c.solo.append((tube([a, (a[0], a[1] + .42, a[2] - .16), (a[0], a[1] + .80, a[2] - .34)], .0022, 5), SATIN))
        if p.get('rails'):
            pts = []; z0, z1 = b.zw - .10, b.zre + .10
            for t in np.linspace(0, 1, 15): z = lerp(z0, z1, t); P0, _ = c.top(float(np.interp(-z, -c.rX[:, 2], c.rX[:, 0])) - .035, z); pts.append((P0[0], P0[1] + .034 * min(1, 7 * t * (1 - t)) ** .6 + .004, P0[2]))
            st = SATIN if p['rails'] == 'satin' else BLACK; c.add(tube(pts, .014, 10, .011), st)
            for t in (1, 7, 13): c.add(rbox(.022, .03, .07, pts[t][0], pts[t][1] - .018, pts[t][2], .006), st)
        if tg and p.get('spoiler', s['body'] != 'van' and c.era > 1995):
            z = b.zre - .02; X = float(c.X(iR)) - .03; L = p.get('splen', .15); V, N, T = [], [], []; n = 14
            secs = [(0.03, .004), (-.3 * L, .001), (-L * .95, -.014), (-L, -.022), (-L * .93, -.034), (-.2 * L, -.036), (.02, -.05)]
            for i in range(n + 1):
                x = X * i / n; P0, _ = c.top(x, b.zre + .035 - .03 * (x / X) ** 2); tp = 1 - .35 * (x / X) ** 4
                for dz, dy in secs: V.append((x, P0[1] + dy * (1 if dz > -.2 * L else 1) + dz * .10 - .002, P0[2] + dz * tp + .02))
            V = np.array(V); k = len(secs); T = [t for i in range(n) for j in range(k - 1) for t in ((i * k + j, (i + 1) * k + j, i * k + j + 1), (i * k + j + 1, (i + 1) * k + j, (i + 1) * k + j + 1))]; T = np.array(T); sp = Mesh(V, renormal(V, T), np.zeros((len(V), 2)), T); 
            if sp.N[1, 1] < 0: sp = Mesh(V, -sp.N, sp.P, T[:, ::-1])
            c.add(orient(facet(sp)), GLOSS if p.get('blackroof') or c.seed.rand() < .3 else BODYC)
            y = V[:k, 1].min(); c.add(rbox(.30, .010, .012, 0, float(V[3, 1]) - .004, float(V[:k, 2].min()) + .002, .003), (.35, .01, .01, .25, 0, .6, 4, 0))
        elif c.era > 1994 and c.rg and not p.get('mid') and not p.get('cab') and s['body'] != 'convertible':
            i = np.interp(c.rg[1] - .05, c.ta, c.ts); c.add(rbox(.24, .010, .012, 0, float(np.interp(i, c.ts, c.ty)) - .016, float(np.interp(i, c.ts, c.tz)) + .01, .003), (.35, .01, .01, .25, 0, .6, 4, 0))
        elif p.get('mid') and c.era > 1994: y = float(c.er(0)) - .03; P0, _ = c.back(0, y); c.add(rbox(.26, .010, .012, 0, y, P0[2] + .001, .003), (.35, .01, .01, .25, 0, .6, 4, 0))
        wing = p.get('wing', 0); c.wingpos = None
        # exhausts
        ex = p.get('exh', None if s['fuel'] == 'E' else 'v8' if s['hp'] > 420 else 'twin' if s['hp'] > 240 else 'one' if c.era < 2012 else None); c.anch['exh'] = None
        if ex:
            y = c.gR + p.get('exy', .085 if not p.get('clad') else .07); xs = {'one': [.60], 'twin': [.62], 'v8': [.56, .70], 'mid': [.0], 'mid2': [.07], 'mid3': [0, .085], 'high': [.34], 'mid4': [.12, .22]}[ex]; r = .036 if s['hp'] < 420 else .044
            for x in xs:
                P0, _ = c.back(x * hw, y + .05); z = P0[2] + .0
                t = move(lathe([(.16, r * .9), (-.012, r), (-.018, r - .004), (-.010, r - .008), (.14, r - .008), (.14, 0)], 24), t=(x * hw, y, z)); st = CHROME if c.era > 1990 else TIN
                if ex == 'one': c.solo.append((t, st))
                else: c.add(t, st)
            c.anch['exh'] = [xs[0] * hw, y, z]
        if s['body'] in ('suv', 'pickup', 'van') or True: pass
        # front splitter and side skirts for fast cars
        if p.get('skirt', s['hp'] / s['kg'] > .2 and c.era > 1995 and s['fuel'] != 'E'):
            zz = np.linspace(b.zf - b.Ra - .01, b.zr + b.Ra + .01, 16); pts = [(c.side(z, b.gc + .07)[0][0], z) for z in zz]; V = np.array([(x + dx, b.gc + .025 + dy, z) for x, z in pts for dx, dy in ((-.03, .028), (.022, .022), (.026, .012), (-.03, .0))]); c.add(strip(V, 4), GLOSS)
            a = [(x, c.front(x, c.gF + .05)) for x in np.linspace(0, hw * .88, 16)]; V = np.array([(P0[0], c.gF + .012 + dy, P0[2] + dz) for x, (P0, _) in a if P0 is not None for dz, dy in ((-.03, .022), (.035, .012), (.038, .004), (-.03, -.002))]); c.add(strip(V, 4), GLOSS)
        if p.get('scoop'): P0, N = c.top(0, lerp(b.zc, b.zf, .55)); c.add(rbox(.46, .05, .36, 0, P0[1] + .012, P0[2], .02, rot('x', float(np.arctan2(N[2], N[1])) * 1)), BODYC); c.add(rbox(.40, .026, .02, 0, P0[1] + .018 - .0, P0[2] + .178, .006), VOID)
        if p.get('spare'): y = float(c.yv(0, .62, False)) + .03; P0, _ = c.back(0, y); R = b.wr; c.add(move(lathe([(.0, 0), (.0, R * .5), (.02, R * .55), (.02, R * .62), (.0, R * .66), (-.03, R * .95), (.03, R), (.17, R * .98), (.19, R * .6)], 36), np.diag([1, 1, 1]), (.0, y, P0[2] - .19)), BLACK)
        # wipers sit at the base of the windscreen
        a = np.interp(c.ws[0] + .012, c.ta, c.ts); c.anch['wip'] = []
        for x, l in ((hw * .52, .60), (-.07, .54)):
            z = float(np.interp(a, c.ts, c.tz)) - float(b.sw(b.zc)) * (x / float(c.X(a))) ** 2; P0, N = c.top(abs(x), z); c.anch['wip'].append([x, float(P0[1]), float(P0[2]), float(N[0] * np.sign(x)), float(N[1]), float(N[2]), l * min(1, hw / .9)])
        v = F.get('badge', .84); y = float(c.yv(.3 * hw, v, False)); P0, N = c.back(.42 * hw, y); c.anch['badge'] = [.42 * hw, y, float(P0[2]) - .0012, *[float(t) for t in N]]; c.anch['head'] = [float(t) for t in c.lamp] if c.lamp else [hw * .7, .65, h2 - .1]

    def lip(c, h):
        y0 = c.er; xs = np.linspace(0, float(c.X(c.ns)) * 1.02, 15); V = []
        for x in xs:
            P0, _ = c.top(x, -c.h2 + .10 + c.p['cr'] * (x / c.hw) ** 3); f = 1 - .5 * (x / xs[-1]) ** 4
            for dz, dy in ((.05, -.002), (-.02, h * .6 * f), (-.055, h * f), (-.062, h * f - .006), (-.05, -.012)): V.append((x, P0[1] + dy, P0[2] + dz))
        c.add(strip(np.array(V), 5), GLOSS if c.seed.rand() < .5 else BODYC)
    def wing(c, k):
        h2, hw = c.h2, c.hw; z = -h2 + (.16 if k != 'top' else .05); y0 = c.p['de'] * c.H if not c.p.get('tailg') else c.H * .93; y = y0 + {'high': .27, 'low': .13, 'top': .06}.get(k, .2); w = hw * (.90 if k != 'low' else .80); n = 10; prof = [(-.13, .010), (-.07, .026), (.03, .020), (.12, .0), (.03, -.006), (-.07, .004)]; V = []
        for i in range(n + 1): x = w * i / n; V += [(x, y + dy + .012 * (1 - (x / w) ** 2) - dz * .10, z + dz - .03 * (x / w) ** 2) for dz, dy in prof + prof[:1]]
        c.add(strip(np.array(V), 7), BLACK if k == 'high' else BODYC); c.add(rbox(.010, .13, .30, w, y + .0, z - .03, .004), BLACK if k == 'high' else BODYC)
        P0, _ = c.top(w * .55, z + .04); hh = y - P0[1]; c.add(rbox(.014, hh + .03, .13, w * .55, P0[1] + hh / 2, z + .03, .005, rot('x', -.2)), BLACK); c.anch['wing'] = [y, z]

    def under(c):
        b, hw, h2 = c.b, c.hw, c.h2; tw = c.s['tw']; xi = hw - tw - .13; y = b.gc + .035; m = c.m; zz = np.linspace(-h2 + .10, h2 - .10, 60); V = []
        for z in zz:
            P0, _ = c.side(z, y + .03); x = (P0[0] if P0 is not None else hw * .8) - .012
            V += [(0, y, z), (min(x, xi), y, z), (max(x, xi), y, z)]
        g = strip(np.array(V), 3); ar = np.minimum(np.abs(g.V[:, 2] - b.zf), np.abs(g.V[:, 2] - b.zr)) - b.Ra; g = g.clip(np.where(g.V[:, 0] > xi + 1e-4, -ar, -np.maximum(ar, xi - g.V[:, 0] + .001)))[0]; g = Mesh(g.V, np.tile([0, -1., 0], (len(g.V), 1)), g.P, g.T); c.add(orient(g), VOID)
        for a in (b.zf, b.zr):  # wheel housings
            t = np.linspace(-.35, np.pi + .35, 22); R = b.Ra + .004; V = np.array([(x, b.wr + R * np.sin(q), a + R * np.cos(q)) for q in t for x in (xi, hw - .03)]); g = strip(V, 2); n = np.c_[np.zeros(len(g.V)), b.wr - g.V[:, 1], a - g.V[:, 2]] / R; c.add(orient(Mesh(g.V, n, g.P, g.T)), VOID); V = np.array([(xi, b.wr + R * s * np.sin(q), a + R * s * np.cos(q)) for q in t for s in (0, 1)]); g = strip(V, 2); c.add(orient(Mesh(g.V, np.tile([1., 0, 0], (len(g.V), 1)), g.P, g.T)), VOID)


def rr_(m, x, y): return np.hypot(m.V[:, 0] - x, m.V[:, 1] - y)
def midline(Q, hw):
    xs = np.linspace(min(q[0] for q in Q), max(q[0] for q in Q), 14); r = []; q = Q + Q[:1]
    for x in xs:
        v = [a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) for a, b in zip(q, q[1:]) if min(a[0], b[0]) <= x <= max(a[0], b[0]) and a[0] != b[0]]
        if v: r.append((x * hw, (min(v) + max(v)) / 2))
    return r
def hash_(s):
    h = 2166136261
    for ch in s: h = ((h ^ ord(ch)) * 16777619) & 0xffffffff
    return h
def strip(V, k):
    n = len(V) // k; T = np.array([t for i in range(n - 1) for j in range(k - 1) for t in ((i * k + j, (i + 1) * k + j, i * k + j + 1), (i * k + j + 1, (i + 1) * k + j, (i + 1) * k + j + 1))]); m = Mesh(V, renormal(V, T), np.zeros((len(V), 2)), T); c = V.reshape(n, k, 3).mean(1, keepdims=True); s = ((V.reshape(n, k, 3) - c) * m.N.reshape(n, k, 3)).sum()
    if s < 0: m = Mesh(V, -m.N, m.P, T[:, ::-1])
    return orient(facet(m))
def facet(m, a=40):
    """Hard edges above the angle."""
    F = m.V[m.T]; n = np.cross(F[:, 1] - F[:, 0], F[:, 2] - F[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; s = np.sign((n * m.N[m.T].sum(1)).sum(1))[:, None]; n = n * np.where(s == 0, 1, s); acc = {}
    for i, t in enumerate(m.T):
        for v in t: acc.setdefault(tuple(m.V[v].round(5)), []).append(i)
    V, N = [], []; ca = np.cos(np.radians(a))
    for i, t in enumerate(m.T):
        for v in t: j = np.array(acc[tuple(m.V[v].round(5))]); j = j[n[j] @ n[i] > ca]; q = n[j].sum(0); V.append(m.V[v]); N.append(q / (np.linalg.norm(q) + 1e-12))
    return Mesh(np.array(V), np.array(N), np.zeros((len(V), 2)), np.arange(len(V)).reshape(-1, 3))
def weld(m):
    if not m.n: return m
    u, i, inv = np.unique(np.c_[m.V, m.P].round(6), axis=0, return_index=True, return_inverse=True); return Mesh(m.V[i], m.N[i], m.P[i], inv.reshape(-1)[m.T])
def renormal_flip(m, ref): n = renormal(m.V, m.T); s = np.sign((n * ref).sum(1))[:, None]; return n * np.where(s == 0, 1, s)
