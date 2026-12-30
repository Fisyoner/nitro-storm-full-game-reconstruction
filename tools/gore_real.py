"""Realistic blood: thickness maps (R thickness, G when the flow reaches that point 0..1). fx/real_*.png"""
import os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
F = os.path.dirname(os.path.abspath(__file__)) + '/../game/fx/'; N = 1024; yy, xx = np.mgrid[0:N, 0:N] / N - .5
def fbm(r, o=6, b=3):
    s = np.zeros((N, N))
    for k in range(o): s += np.asarray(Image.fromarray((r.random((b * 2 ** k + 2,) * 2) * 255).astype('u1')).resize((N, N), Image.BICUBIC)) / 255 * .5 ** k
    return (s - s.min()) / (s.max() - s.min())
def drop(h, x, y, w, L, a, g):
    """teardrop: round head, tail pointing back at the wound"""
    R = int((w + L) * N) + 4; cx, cy = int((x + .5) * N), int((y + .5) * N); y0, y1, x0, x1 = max(cy - R, 0), min(cy + R, N), max(cx - R, 0), min(cx + R, N)
    if y0 >= y1 or x0 >= x1: return
    X, Y = xx[y0:y1, x0:x1] - x, yy[y0:y1, x0:x1] - y; u = X * np.cos(a) + Y * np.sin(a); v = -X * np.sin(a) + Y * np.cos(a)
    ww = w * np.where(u > 0, 1, np.clip(1 + u / max(L, 1e-4), 0, 1) ** .8); d = np.hypot(np.where(u > 0, u, 0), v) / np.maximum(ww, 1e-5); q = np.clip(1.25 - d, 0, 1) * (u > -L)
    h[y0:y1, x0:x1] = np.maximum(h[y0:y1, x0:x1], np.minimum(q * 3, 1) * g * (.75 + .25 * q))
def warp(h, r, k): return map_coordinates(h, [(yy + .5) * N + (fbm(r) - .5) * k, (xx + .5) * N + (fbm(r) - .5) * k], order=1)
def scan(k):
    a = np.asarray(Image.open(os.path.dirname(os.path.abspath(__file__)) + f'/liquid/brush{k}.png').convert('RGBA')).astype(float) / 255; m = a[..., 3]; return m / max(np.percentile(m[m > .05], 97), .01) if (m > .05).any() else m
def stamp(h, k, x, y, size, ang, g):
    """lay a scanned splash into the map, longest side = size"""
    a = Image.fromarray((np.clip(scan(k), 0, 1) * 255).astype('u1')); s = size * N / max(a.size); a = a.resize((max(int(a.width * s), 2), max(int(a.height * s), 2)), Image.LANCZOS).rotate(ang, expand=True, resample=Image.BICUBIC)
    c = Image.new('L', (N, N)); c.paste(a, (int((x + .5) * N - a.width / 2), int((y + .5) * N - a.height / 2))); np.maximum(h, np.asarray(c) / 255. * g, out=h)
def save(h, t, name): 
    f = np.clip((.5 - np.maximum(abs(xx), abs(yy))) / .04, 0, 1); Image.fromarray((np.stack([np.clip(h * f, 0, 1), np.clip(t, 0, 1), np.zeros_like(h)], 2) * 255).astype('u1')).save(F + name)
for i in range(3):
    r = np.random.default_rng(200 + i); oy = -.17; h = np.zeros((N, N)); lean = r.uniform(-.5, .5)
    for _ in range(5200):   # mist to heavy drops, denser towards the middle and up/sideways
        a = r.uniform(0, 2 * np.pi); a += .35 * np.sin(a * 2 + lean * 3); d = r.gamma(1.7, .075); w = .0009 + .0011 * r.pareto(2.1)
        w = min(w, .012); 
        if d < .62: drop(h, np.cos(a) * d, oy + np.sin(a) * d * .8, w, w * r.uniform(.6, 2 + d * 14), a, r.uniform(.25, .75))
    big = ['054', '059', '051', '049', '060', '048']; stamp(h, big[i], .0, oy, r.uniform(.40, .48), r.uniform(0, 360), .95); stamp(h, big[i + 3], r.uniform(-.06, .06), oy + .02, .34, r.uniform(0, 360), .8)
    for _ in range(9): q = r.uniform(.17, .38); b = r.uniform(0, 6.28); stamp(h, r.choice(['079', '081', '085', '086', '092', '098']), np.cos(b) * q, oy + np.sin(b) * q * .75, r.uniform(.04, .11), r.uniform(0, 360), r.uniform(.6, .9))
    h *= .72 + .28 * fbm(r, 5, 6); t = np.zeros((N, N))
    for _ in range(15):   # runs: thin film, bead at the tip, wander
        x = r.normal() * .085; s = oy + r.uniform(-.02, .07); L = min(r.gamma(3, .11), .60); w = r.uniform(.0022, .006); wob = np.interp(yy[:, 0], np.linspace(-.5, .5, 14), np.cumsum(r.normal(0, .0035, 14)))[:, None]; k = (yy - s) / L
        m = np.clip(1.4 - np.abs(xx - x - wob) / (w * (1.15 - .35 * np.clip(k, 0, 1))), 0, 1) * (k > 0) * (k < 1); g = np.minimum(m * 2, 1) * (.38 + .22 * k); ex = s + L; b = np.clip(1.3 - np.hypot(xx - x - wob, (yy - ex) * .62) / (w * 1.45), 0, 1); g = np.maximum(g, np.minimum(b * 2, 1) * .95)
        z = g > h; t = np.where(z, np.clip((yy - s) / .60, 0, 1), t); h = np.maximum(h, g)
    save(gaussian_filter(h, .7), t, f'real_w{i}.png')
for i in range(2):
    r = np.random.default_rng(300 + i); d = np.hypot(xx, yy * 1.12); a = np.arctan2(yy, xx); f = fbm(r, 5, 3); lobes = sum(r.uniform(.01, .03) * np.sin(a * k + r.random() * 6) for k in range(2, 7)); e = .37 + lobes + (f - .5) * .13; h = np.clip((e - d) / .02, 0, 1) * (.55 + .45 * np.clip((e - d) / .22, 0, 1)); t = np.clip(d / .46 + (gaussian_filter(f, 14) - .5) * .5, 0, 1)
    clot = np.clip((fbm(r, 5, 9) - .62) * 6, 0, 1); h = np.minimum(h * (1 + clot * .35), 1)
    stamp(h, ['082', '093'][i], r.uniform(-.04, .04), r.uniform(-.04, .04), .84, r.uniform(0, 360), .9)
    for _ in range(12): b = r.uniform(0, 6.28); q = r.uniform(.36, .44); stamp(h, r.choice(['079', '081', '086', '092']), np.cos(b) * q, np.sin(b) * q, r.uniform(.03, .08), r.uniform(0, 360), .7)
    for _ in range(260): b = r.uniform(0, 6.28); q = r.uniform(.33, .48); w = min(.0012 + .0015 * r.pareto(2), .01); z = np.zeros((N, N)) if False else h; drop(z, np.cos(b) * q, np.sin(b) * q, w, w * r.uniform(.3, 1.5), b, .55)
    save(gaussian_filter(h, .7), t, f'real_p{i}.png')

r = np.random.default_rng(9); h = np.zeros((N, N))   # on the lens: fine spray from one side, a few heavy drops that ran
for _ in range(900):
    x, y = .5 - r.gamma(1.6, .13), r.normal(.05, .24); w = min(.0011 + .0011 * r.pareto(1.9), .013); drop(h, x, y, w, w * r.uniform(.5, 2.5), np.arctan2(y + .1, x + .1), r.uniform(.4, .8))
h = gaussian_filter(h, 1.3); gy, gx = np.gradient(h); hl = np.clip((gx + gy) * 6, 0, 1); a = np.clip(h * 1.7, 0, .93); g = np.clip(.62 - h * .35 + hl * .9, 0, 1)
Image.fromarray((np.stack([g, g, g, a], 2) * 255).astype('u1'), 'RGBA').save(F + 'real_lens.png')
