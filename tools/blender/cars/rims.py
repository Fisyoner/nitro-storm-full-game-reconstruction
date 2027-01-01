"""Wheel rims. Unit rim radius, axis x, outer lip plane at x = 0. Every design is one closed set of spokes, hub, bolts and lip."""
from surf import *
import numpy as np
AL = 0; DARK = 1; BOLT = 2; GLOSS = 3
NAMES = ['5 Kollu', '10 Kollu', 'Çift Kollu', 'Ağ Örgü', 'Türbin', 'Klasik Çelik', 'Y Kollu', 'İnce Çok Kollu', 'Yıldız', 'Aero', 'Off-road', 'Bıçak']


def spoke(path, w, th, top=.55, n=12):
    """Loft a bevelled bar. path(t) -> (radius, angle offset, x); w(t) width, th(t) depth."""
    V = []
    for t in np.linspace(0, 1, n):
        r, a, x = path(t); r2, a2, _ = path(min(1, t + .01)); r1, a1, _ = path(max(0, t - .01)); P = np.array([np.cos(a) * r, np.sin(a) * r]); D = np.array([np.cos(a2) * r2 - np.cos(a1) * r1, np.sin(a2) * r2 - np.sin(a1) * r1]); D /= np.linalg.norm(D); S = np.array([-D[1], D[0]]); W, h = w(t) / 2, th(t)
        for s, d in ((-1, -h), (-1, -.014 - h * .16), (-top, 0), (-top * .5, .002), (top * .5, .002), (top, 0), (1, -.014 - h * .16), (1, -h)): q = P + S * s * W; V.append((x + d, q[0], q[1]))
    V = np.array(V); k = 8; T = np.array([t for i in range(n - 1) for j in range(k - 1) for t in ((i * k + j, (i + 1) * k + j, i * k + j + 1), (i * k + j + 1, (i + 1) * k + j, (i + 1) * k + j + 1))]); N = np.zeros_like(V)
    F = V[T]; fn = np.cross(F[:, 1] - F[:, 0], F[:, 2] - F[:, 0]); mid = V.reshape(n, k, 3).mean(1)[T[:, 0] // k] - [.05, 0, 0]; bad = ((F.mean(1) - mid) * fn).sum(1) < 0; T[bad] = T[bad][:, ::-1]; fn[bad] *= -1; fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12; VV, NN = [], []; acc = {}
    for i, t in enumerate(T):
        for v in t: acc.setdefault(v, []).append(i)
    for i, t in enumerate(T):
        for v in t: j = np.array(acc[v]); j = j[fn[j] @ fn[i] > .80]; q = fn[j].sum(0); VV.append(V[v]); NN.append(q / np.linalg.norm(q))
    return Mesh(np.array(VV), np.array(NN), np.zeros((len(VV), 2)), np.arange(len(VV)).reshape(-1, 3))


def spin(m, a): c, s = np.cos(a), np.sin(a); return move(m, np.array([[1, 0, 0], [0, c, -s], [0, s, c]]))


def rim(k):
    out = []; L = lambda a, b: (lambda t: a + (b - a) * t); add = lambda m, s: out.append((orient(m), s)); lx = lambda pts, n=64: lathe([(x, r) for x, r in pts], n, 'x')
    dish = lambda d0, b=.0: (lambda t: -d0 * (1 - t) ** 1.6 - .035 + b * np.sin(np.pi * t))
    def ring(n, path, w, th, top=.55, st=AL, seg=12, ph=0):
        m = spoke(path, w, th, top, seg)
        for i in range(n): add(spin(m, 2 * np.pi * (i + ph) / n), st)
    x = dish(.10); R0, R1 = .17, .955; rr = L(R0, R1)
    if k == 0: ring(5, lambda t: (rr(t), 0, x(t)), lambda t: .40 - .15 * np.sin(np.pi * min(1, t * 1.1)) + .04 * t, L(.17, .09), .66)
    if k == 1: ring(10, lambda t: (rr(t), 0, x(t)), lambda t: .125 - .03 * np.sin(np.pi * t) + .02 * t, L(.15, .08), .5)
    if k == 2:
        for s in (-1, 1): ring(5, lambda t: (rr(t), s * (.20 - .015 * t), x(t)), lambda t: .135 - .03 * np.sin(np.pi * t), L(.16, .08), .5)
    if k == 3:
        for s in (-1, 1): ring(14, lambda t: (L(.24, R1)(t), s * .225 * t, x(t) - (.012 if s > 0 else 0)), lambda t: .052, L(.10, .06), .5, seg=8)
    if k == 4: ring(9, lambda t: (rr(t), .42 * t ** 1.2, x(t)), lambda t: .20 - .05 * np.sin(np.pi * t), L(.15, .08), .62)
    if k == 6:
        ring(5, lambda t: (L(R0, .60)(t), 0, x(t * .55)), L(.24, .15), L(.16, .12), .6, seg=8)
        for s in (-1, 1): ring(5, lambda t: (L(.52, R1)(t), s * .25 * t ** .8, x(.45 + .55 * t)), L(.12, .085), L(.13, .08), .5, seg=8)
    if k == 7: ring(20, lambda t: (rr(t), 0, x(t)), L(.062, .070), L(.13, .07), .45, seg=8)
    if k == 8: ring(5, lambda t: (rr(t), 0, x(t) + .015 * np.sin(np.pi * t)), lambda t: .50 - .34 * t ** .7, L(.19, .09), .5); ring(5, lambda t: (rr(t), 0, x(t) + .003), lambda t: .24 - .16 * t, L(.02, .01), .5, DARK)
    if k == 9:
        ring(5, lambda t: (L(.40, R1)(t), 0, -.045), lambda t: .24 + .34 * t, L(.10, .07), .86); add(lx([(-.05, 0), (-.042, .30), (-.045, .46), (-.07, .47)]), AL); ring(5, lambda t: (L(.44, .93)(t), 0, -.040), lambda t: .05 + .02 * t, L(.01, .01), .6, GLOSS, 6, .5)
    if k == 10: ring(6, lambda t: (rr(t), 0, x(t)), lambda t: .36 - .10 * np.sin(np.pi * t), L(.24, .14), .7)
    if k == 11: ring(7, lambda t: (rr(t), .16 * t, x(t)), L(.10, .27), L(.16, .08), .45)
    if k == 5:
        add(lx([(-.06, 0), (-.05, .24), (.01, .34), (.015, .50), (-.05, .70), (-.07, .90), (-.03, .955)]), AL)
        for i in range(12): a = i / 12 * 2 * np.pi; add(move(lx([(-.0605, 0), (-.0605, .052)], 12), t=(.0015, np.cos(a) * .80, np.sin(a) * .80)), DARK)
        add(lx([(.045, 0), (.04, .12), (.012, .20), (-.01, .215)], 32), BOLT)
    else:
        hx = -.135; add(lx([(hx + .02, 0), (hx + .022, .10), (hx + .012, .13)], 32), GLOSS); add(lx([(hx + .012, .125), (hx + .02, .135), (hx + .02, .23), (hx, .265), (hx - .09, .275)], 40), AL); nb = 6 if k == 10 else 5
        for i in range(nb): a = (i + .5) / nb * 2 * np.pi; add(move(lx([(.0, 0), (.006, .016), (.0, .026), (-.02, .027)], 6), t=(hx + .024, np.cos(a) * .185, np.sin(a) * .185)), BOLT); add(move(lx([(hx + .0215, 0), (hx + .0215, .036)], 12), t=(0, np.cos(a) * .185, np.sin(a) * .185)), DARK)
    add(lx([(-.16, .895), (-.06, .915), (-.035, .935), (-.010, .950), (.0, .965), (.004, .985), (.002, 1.0), (-.012, 1.022)], 72), AL if k != 5 else AL)  # lip
    add(lx([(-1.2, .985), (-1.0, .90), (-.3, .87), (-.16, .895)], 48), DARK)
    return out
