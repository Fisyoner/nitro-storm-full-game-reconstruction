"""The body surface: a quad cage of feature rows x stations, fitted to real dimensions and a style description."""
import numpy as np
from surf import *

lerp = lambda a, b, t: a + (b - a) * t
def sm(a, b, x): x = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)

# Proportions per body type. Heights are shares of the overall height, lengths are metres (scaled by wheelbase/2.7 where marked *).
#  fo front overhang share | cw* cowl behind front axle | ws* windscreen run | re* roof end ahead of rear axle | bl* rear screen run
#  hf/hc hood front/cowl | bf/bm/br belt front/middle/rear | dk/de deck start/end | tum roof rail half width share | fw glass base half width share
BASE = dict(fo=.47, cw=.50, ws=.88, re=.28, bl=.80, hf=.525, hc=.665, bf=.635, bm=.655, br=.69, dk=.735, de=.715, yre=.945, tum=.64, fw=.885, crown=.052, hcr=.045, cv=.20, cr=.15, cp=3.0,
            nose=(-.10, -.025, 0, -.008, -.03, -.075), tail=(.16, .045, .012, 0, .02, .045), rows=(.0, .12, .36, .64, .86), rx=(.885, .968, .955, .976, 1.0, .945), crease=.82, belt_c=.45, hood_c=.72, edge_c=.78, tedge=.8, bump=.45, drop=.05, hx1=.66, hx2=.92, flare=.022, ra=1.10, gc=.145, taf=.055, tar=.06, peak=.50, bulge=.018, swc=.16, sww=.10, swr=-.07, swd=-.10, hump=0.)
BODY = {
    'sedan': {}, 'wagon': dict(tailg=1, tail=(.10, .012, 0, .022, .045, .065), bl=.34, yre=.945, dk=.71, de=.68, br=.705),
    'hatch': dict(tailg=1, fo=.52, cw=.42, ws=.90, bl=.30, tail=(.10, .012, 0, .022, .045, .065), hf=.55, hc=.675, bm=.66, br=.70, yre=.945, dk=.70, de=.67, tum=.655, cv=.22, cr=.13),
    'suv': dict(tailg=1, fo=.50, cw=.50, ws=.78, bl=.26, tail=(.11, .015, 0, .02, .04, .055), hf=.615, hc=.685, bf=.64, bm=.65, br=.68, yre=.945, dk=.68, de=.655, tum=.66, gc=.215, ra=1.13, flare=.03, cv=.18, cr=.12, nose=(-.12, -.03, 0, -.004, -.02, -.07), crown=.045),
    'coupe': dict(fo=.45, cw=.66, ws=.90, re=.22, bl=1.0, hf=.51, hc=.685, bf=.655, bm=.675, br=.72, dk=.755, de=.74, tum=.60, fw=.87, flare=.034, doors=2, gc=.125),
    'super': dict(fo=.53, cw=.12, ws=1.20, re=1.02, bl=1.45, hf=.465, hc=.665, bf=.635, bm=.69, br=.80, dk=.80, de=.775, tum=.53, fw=.84, yre=.95, flare=.045, doors=2, mid=1, gc=.10, cv=.27, cr=.14, nose=(-.06, -.01, 0, -.02, -.055, -.115), swc=.26, sww=.14, hcr=-.03, crease=.7, edge_c=.5, hood_c=.5, rows=(.0, .14, .34, .60, .84), rx=(.90, .97, .955, .975, 1.0, .945)),
    'hyper': dict(fo=.53, cw=.02, ws=1.22, re=1.10, bl=1.60, hf=.45, hc=.665, bf=.63, bm=.70, br=.81, dk=.80, de=.80, tum=.50, fw=.82, yre=.95, flare=.055, doors=2, mid=1, gc=.09, cv=.29, cr=.12, nose=(-.05, .0, -.005, -.03, -.07, -.14), swc=.30, sww=.16, hcr=-.045, rows=(.0, .14, .34, .60, .84), rx=(.91, .975, .945, .965, 1.0, .945)),
    'classic': dict(fo=.42, cw=.55, ws=.58, re=.14, bl=.52, hf=.555, hc=.655, bf=.64, bm=.64, br=.64, dk=.66, de=.63, tum=.74, fw=.93, cv=.10, cr=.08, cp=4, nose=(-.07, -.03, -.01, 0, 0, -.03), tail=(.10, .03, .01, 0, .01, .04), flare=.012, gc=.17, crease=.6, belt_c=.5, rx=(.89, .96, .985, .998, 1.0, .965), swc=.10, sww=.06, hcr=.03),
    'pickup': dict(cab=1, fo=.43, cw=.46, ws=.60, cabl=.80, hf=.615, hc=.665, bf=.625, bm=.63, br=.64, dk=.615, de=.61, yre=.972, peak=.9, tum=.70, fw=.91, gc=.25, ra=1.15, flare=.035, cv=.16, cr=.05, cp=3, nose=(-.12, -.03, 0, 0, -.01, -.05), tail=(.06, .02, 0, 0, 0, .01), crown=.045),
    'van': dict(tailg=1, fo=.50, cw=.10, ws=.74, bl=.12, gb=.05, hf=.49, hc=.61, bf=.575, bm=.585, br=.59, yre=.97, dk=.59, de=.575, tum=.82, fw=.945, gc=.19, cv=.22, cr=.06, cp=3.4, crown=.04, flare=.015, tail=(.08, .02, 0, 0, .01, .02)),
    'convertible': dict(fo=.45, cw=.64, ws=.72, re=.42, bl=.50, hf=.48, hc=.70, bf=.675, bm=.685, br=.70, dk=.72, de=.70, tum=.62, fw=.87, flare=.032, doors=2, gc=.125),
}
ERA = {
    'box': dict(cv=.07, cr=.05, cp=4.5, tum=.745, fw=.925, hf=.585, hc=.65, bf=.635, bm=.64, br=.65, dk=.68, de=.665, crease=.75, belt_c=.6, hood_c=.75, edge_c=.8, tedge=.8, drop=.035, flare=.010, rx=(.90, .965, .985, .997, 1.0, .965), nose=(-.06, -.015, 0, 0, -.01, -.035), tail=(.08, .02, 0, 0, .005, .02), crown=.035, hcr=.022, taf=.03, tar=.035, swc=.07, sww=.04, swr=-.03, swd=-.04, bulge=.012),
    'round': dict(cv=.27, cr=.20, crease=.25, belt_c=.15, hood_c=.35, edge_c=.3, tedge=.35, bump=.2, drop=.07, hx1=.58, hx2=.86, rx=(.88, .955, .98, 1.0, .995, .945), tum=.665, flare=.018, taf=.075, tar=.08),
    'mod': {}, 'wedge': dict(cv=.20, crease=.7, belt_c=.4, hood_c=.6, edge_c=.5),
}
ERAB = {('box', 'hatch'): dict(dk=.66, de=.63, br=.64, bl=.26), ('box', 'suv'): dict(hf=.60, hc=.66, tum=.76, bl=.10, gb=.05, ws=.52, cw=.62), ('box', 'wagon'): dict(dk=.65, de=.63, br=.64, bl=.18), ('wedge', 'super'): dict(cv=.24), ('round', 'classic'): dict(cv=.20, cr=.20, cp=2.6, crease=.2, belt_c=.2), ('round', 'super'): dict(cv=.36, rx=(.90, .965, .97, 1.0, .995, .93)), ('box', 'coupe'): dict(tum=.72, fw=.915, ws=.72, bl=.72, hc=.665, dk=.69, de=.675)}
SEQ = ('cw', 'ws', 're', 'bl')


def params(s):
    p = dict(BASE); b = BODY[s['body']]
    if s['style'] in ('box', 'round', 'wedge') and s['body'] in ('sedan', 'hatch', 'wagon', 'coupe', 'suv', 'convertible'): p.update(b); p.update(ERA[s['style']]); p.update({k: b[k] for k in ('gc', 'doors', 'tailg') if k in b})
    else: p.update(ERA['mod'] if s['style'] == 'mod' else {k: v for k, v in ERA[s['style']].items() if k in ('crease', 'hood_c', 'edge_c')}); p.update(b)
    if s['style'] == 'box' and 'ws' not in s and s['body'] in ('sedan', 'hatch', 'wagon'): p['ws'] *= .76; p['cw'] = .56; p['bl'] *= .78 if not p.get('tailg') else .7
    if s['style'] == 'box' and s['y0'] < 1994 and s['body'] != 'suv' or s['body'] == 'classic': p['bumper'] = 'chrome' if s['y0'] < 1978 else 'black'; p['bar'] = (.30, .50, .05) if s['y0'] >= 1978 else (.26, .44, .05)
    h = sum(ord(ch) * (i % 7 + 1) for i, ch in enumerate(s['key'])); modn = s['style'] == 'mod'
    if modn and s['body'] in ('suv', 'pickup') and not s.get('lux'): p['clad'] = 1
    if modn and s['body'] in ('sedan', 'hatch', 'suv', 'coupe', 'wagon'): p['bm'] += (h % 5 - 2) * .004; p['br'] += (h // 5 % 5 - 2) * .006; p['tum'] += (h // 25 % 5 - 2) * .006; p['ws'] += (h // 7 % 5 - 2) * .02; p['hf'] += (h // 11 % 5 - 2) * .006; p['sculpt_y'] = .36 + (h // 3 % 5) * .03; p['sculpt_s'] = (h // 13 % 5) * .02
    p.update(ERAB.get((s['style'], s['body']), {})); p.update(s.get('o', {})); return p


class Body:
    def __init__(b, s):
        p = b.p = params(s); b.s = s; L, W, H, WB = s['L'], s['W'], s['H'], s['WB']; k = WB / 2.7; h2, hw = L / 2, W / 2; b.h2, b.hw, b.H = h2, hw, H
        zf = b.zf = h2 - (L - WB) * p['fo']; zr = b.zr = zf - WB; b.wr = s['wr']; b.Ra = s['wr'] * p['ra'] + .008; gc = b.gc = p['gc']
        zc = b.zc = zf - p['cw'] * k; zw = b.zw = zc - p['ws'] * k * np.clip(H / 1.45, .8, 1.15)
        if p.get('cab'): zre = zf - WB * p.get('cabl', .635); zd = zre - .10
        elif p.get('tailg'): zd = -h2 + p.get('gb', .09); zre = zd + p['bl']
        else: zre = zr + p['re'] * k; zd = max(zre - p['bl'] * k, -h2 + .16)
        b.zre, b.zd = zre, zd; yw = .962 * H; zp = lerp(zw, zre, p['peak'] * .7)
        hood = spl([(h2 - .05, p['hf'] * H), (lerp(h2, zc, .35), lerp(p['hf'], p['hc'], p['hx1']) * H + p['hump']), (lerp(h2, zc, .7), lerp(p['hf'], p['hc'], p['hx2']) * H + p['hump'] * .7), (zc, p['hc'] * H)]); fmin = b.wr + b.Ra + .07; fz_ = np.linspace(h2 - .05, zc, 30); fy = np.maximum(hood(fz_), fmin - .5 * ((fz_ - zf) / .42) ** 2 * .42); fy = np.minimum(fy, np.maximum(p['hc'] * H + .01, fmin)); hood = lambda z, a_=-fz_, b_=fy: np.interp(-np.asarray(z, float), a_, b_)
        roof = spl([(zw, yw), (lerp(zw, zp, .5), H * .991), (zp, H), (lerp(zp, zre, .55), lerp(H, p['yre'] * H, .36)), (zre, p['yre'] * H)]); deck = spl([(zd, p['dk'] * H), (lerp(zd, -h2, .6), lerp(p['dk'], p['de'], .45) * H), (-h2 + .03, p['de'] * H)]); bu = p['bulge']
        def yc(z):
            z = np.asarray(z, float); t = np.clip((zc - z) / (zc - zw), 0, 1); r = np.where(z > zc, hood(z), lerp(p['hc'] * H, yw, t) + bu * np.sin(np.pi * t)); r = np.where(z < zw, roof(z), r); t = np.clip((zre - z) / (zre - zd), 0, 1); r = np.where(z < zre, lerp(p['yre'] * H, p['dk'] * H, t) + bu * p.get('blb', 1) * np.sin(np.pi * t), r); return np.where(z < zd, deck(z), r)
        b.yc = yc; zcs = zc - p['swc'] * .8; b.zcs = zcs; drop = p.get('drop', .075)
        b.belt = spl([(h2 - .1, p['hf'] * H - drop), (zf, max(float(hood(zf)) - drop * .9, b.wr + b.Ra + .035)), (zcs + .06, p['bf'] * H), (lerp(zcs, zd, .5), p['bm'] * H), (zd + .06, p['br'] * H), (-h2 + .05, p['de'] * H - p.get('ddrop', .05))])
        st = [h2, h2 - p['cv'] - .15, lerp(h2 - p['cv'] - .15, zc, .45), lerp(h2 - p['cv'] - .15, zc, .78), zc, lerp(zc, zw, .33), lerp(zc, zw, .68), zw, lerp(zw, zre, .25), lerp(zw, zre, .52), lerp(zw, zre, .78), zre, lerp(zre, zd, .5), zd]
        e = -h2 + p['cr'] + .13; n = len(st)
        if zd - e > .25: st += [lerp(zd, e, .5)]
        st += [e, -h2] if zd - e > .06 else [-h2]
        st = np.array(st); b.st = st; iC, iW, iR, iD = 4, 7, 11, 13; b.idx = (iC, iW, iR, iD); ns = len(st); R = 11
        sw = np.interp(-st, [-h2, -lerp(h2, zc, .5), -zc, -zw, -lerp(zw, zre, .5), -zre, -zd, h2 - .1], [0, p['swc'] * .5, p['swc'], p['sww'], 0, p['swr'], p['swd'], 0]); b.sw = lambda z: np.interp(-np.asarray(z, float), -st, sw)
        xr = spl([(h2, p.get('hx', .70)), (zf, p.get('hx', .70) + .06), (zc, p['fw'] - .035), (zw, p['tum'] + .012), (lerp(zw, zre, .4), p['tum'] + .004), (zre, p['tum'] - p.get('rtap', .05)), (zd, p.get('dx', .74)), (-h2, p.get('dx', .74) - .03)]); b.xr = lambda z: xr(z) * hw
        cr = np.interp(-st, [-h2, -zf, -zc - .02, -zc + .05, -zw, -zre, -zre + .1, -zd, h2], [p['hcr'] * .55, p['hcr'], p['hcr'], .03, p['crown'], p['crown'], .03, .02, .018]); b.rail = lambda z: yc(z) - np.interp(-np.asarray(z, float), -st, cr)
        plan = lambda z: 1 - p['taf'] * sm(zf - .3, h2, z) ** 1.3 - p['tar'] * sm(zr + .4, -h2, z) ** 1.3; b.plan = plan; rx = np.array(p['rx']); fr = np.array(list(p['rows']) + [1.])
        V = {}; par = {}
        def rowy(z, r, top): g = gc + .05 * sm(zf + .2, h2, z) + .08 * sm(zr - .2, -h2, z); return g + (top - g) * fr[r]
        xc = .925  # fascia corner
        for i, z in enumerate(st):
            end = 1 if i == 0 else -1 if i == ns - 1 else 0; X = b.xr(z)
            for r in range(R):
                if end: continue
                bz = b.belt(z); q = 0.
                if r < 5: x, y = hw * plan(z) * rx[r], rowy(z, r, bz)
                elif r == 5: f = lerp(rx[5], p['fw'] + .02, sm(zc + .5, zc, z) * sm(zd - .15, zd + .2, z)); x, y = hw * plan(z) * f, bz
                elif r == 6: x0, x1, y0, y1 = hw * plan(z) * lerp(rx[5], p['fw'] + .02, sm(zc + .5, zc, z) * sm(zd - .15, zd + .2, z)), X, float(bz), float(b.rail(z)); x, y = lerp(x0, x1, .46) + .02 * sm(.1, .3, y1 - y0), lerp(y0, y1, .5 if y1 - y0 > .12 else .68)
                else: q = [1, .68, .34, 0][r - 7]; x = X * q; y = float(yc(z)) - cr[i] * q * q
                lim = [.0, .15, .35, .6, .8, .9, .95][r] if r < 7 else q * q; zz = z - sw[i] * lim; V[i, r] = (x, y, zz)
        n_, t_ = p['nose'], p['tail']
        for end, i, off, cv, cp in ((1, 0, n_, p['cv'], p['cp']), (-1, ns - 1, t_, p['cr'], 3)):
            z = st[i]; yt = float(yc(z)); X = b.xr(z); yb = float(b.belt(z))
            for c in range(5, R):
                x5 = hw * plan(z) * xc; xt = x5 if c == 5 else lerp(x5, X, .5) if c == 6 else X * [1, .68, .34, 0][c - 7]; top = yt - (yt - yb) * (xt / x5) ** 2.2
                for r in range(0, 6): x = xt * lerp(1, rx[r] / rx[4], (xt / x5) ** 2); y = rowy(z, r, top); zz = (h2 + off[r] if end > 0 else -h2 + off[r]) - end * cv * (x / hw) ** cp * (1 if end > 0 else 1); V[i, r, c] = (x, y, zz)
            for r in range(R): V[i, r] = V[(i, r, 5) if r <= 5 else (i, 5, r)]
        ids = {}; P = []; Q = []
        def vid(k, sg):
            if len(k) == 3 and (k[2] == 5 or k[1] == 5): k = (k[0], k[1] if k[2] == 5 else k[2])
            x, y, z = V[k]
            if x < 1e-9: sg = 1
            if (k, sg) not in ids: ids[k, sg] = len(P); P.append((x * sg, y, z)); Q.append((k[1], k[0]) if len(k) == 2 else (k[1] + .001, k[0]))
            return ids[k, sg]
        F = []; C = {}
        for sg in (1, -1):
            f = lambda *k: F.append([vid(q, sg) for q in (k if sg > 0 else k[::-1])])
            for i in range(ns - 1):
                for r in range(R - 1): f((i, r), (i + 1, r), (i + 1, r + 1), (i, r + 1))
            for i, fl in ((0, 0), (ns - 1, 1)):
                for c in range(5, R - 1):
                    for r in range(5): q = ((i, r, c), (i, r, c + 1), (i, r + 1, c + 1), (i, r + 1, c)); f(*(q[::-1] if not fl else q)[::-1] if 0 else (((i, r + 1, c), (i, r + 1, c + 1), (i, r, c + 1), (i, r, c)) if not fl else q))
            cr_ = lambda a, b_, w: C.__setitem__((vid(a, sg), vid(b_, sg)), max(w, C.get((vid(a, sg), vid(b_, sg)), 0)))
            for i in range(ns - 1):
                fade = float(sm(h2, h2 - .5, (st[i] + st[i + 1]) / 2)); cr_((i, 4), (i + 1, 4), p['crease'] * fade); cr_((i, 2), (i + 1, 2), p['crease'] * .5 * fade)
                g = iC <= i < iD; cr_((i, 5), (i + 1, 5), p['belt_c'] if g else p['belt_c'] * .6); cr_((i, 7), (i + 1, 7), .55 if iC <= i < iW else .45 if iR <= i < iD else .30 if g else p['hood_c'] if i < iC else .2)
            for r in range(7, R - 1): cr_((iC, r), (iC, r + 1), .75); cr_((iW, r), (iW, r + 1), .30); cr_((iR, r), (iR, r + 1), .45 if p.get('tailg') or p.get('cab') else .2); cr_((iD, r), (iD, r + 1), .6)
            for c in range(5, R - 1):
                cr_((0, 5, c), (0, 5, c + 1), p['edge_c']); cr_((ns - 1, 5, c), (ns - 1, 5, c + 1), p.get('tedge', .45))
                for r in (1, 2): cr_((0, r, c), (0, r, c + 1), p.get('bump', .2))
        b.m = subdivide(P, F, C, 3, np.array(Q, float), p.get('fit', 3)); m = b.m
        if p['flare']:  # swollen arches
            d = np.zeros(len(m.V)); ax = np.abs(m.V[:, 0])
            for a, kf in ((zf, 1), (zr, p.get('rflare', 1.25))): r = np.hypot(m.V[:, 2] - a, (m.V[:, 1] - b.wr) * np.where(m.V[:, 1] > b.wr, .92, 1)); d = np.maximum(d, kf * (sm(b.Ra + p.get('fw_', .20), b.Ra + .01, r)))
            m.V[:, 0] += np.sign(m.V[:, 0]) * d * p['flare'] * sm(.72 * hw, .9 * hw, ax) * sm(6.5, 4.6, m.P[:, 0])
        # exact overall size, then half of it
        V = m.V; V[:, 0] *= hw / np.abs(V[:, 0]).max(); V[:, 1] = np.where(V[:, 1] > .5 * H, .5 * H + (V[:, 1] - .5 * H) * (.5 * H) / (V[:, 1].max() - .5 * H), V[:, 1]); z0, z1 = V[:, 2].min(), V[:, 2].max(); f = V[:, 2] > zf; V[f, 2] = zf + (V[f, 2] - zf) * (h2 - zf) / (z1 - zf); g = V[:, 2] < zr; V[g, 2] = zr + (V[g, 2] - zr) * (-h2 - zr) / (z0 - zr)
        b.m = Mesh(V, renormal(V, m.T), m.P, m.T); b.half()

    def half(b):
        m = b.m; V = m.V.copy(); V[np.abs(V[:, 0]) < 1e-5, 0] = 0; T = m.T[(V[m.T][:, :, 0] >= 0).all(1) & (V[m.T][:, :, 0] > 0).any(1)]; N = m.N.copy(); N[V[:, 0] == 0, 0] = 0; b.m = Mesh(V, N, m.P, T).compact()


def renormal(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, T[:, k], n)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
