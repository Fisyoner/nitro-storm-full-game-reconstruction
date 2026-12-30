"""Splatter, pool, print and frost decals plus the sounds of the violent scenes."""
import os, sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
here = os.path.dirname(os.path.abspath(__file__)); F = here + '/../game/fx/'
N = 512; yy, xx = np.mgrid[0:N, 0:N] / N - .5
def fbm(r, o=5, b=4):
    s = np.zeros((N, N))
    for k in range(o):
        g = r.random((b * 2 ** k + 2,) * 2); s += np.asarray(Image.fromarray((g * 255).astype('u1')).resize((N, N), Image.BICUBIC)) / 255 * .5 ** k
    return (s - s.min()) / (s.max() - s.min())
def save(h, name, r):
    """h is thickness. RGB holds wet highlight + thickness, A is coverage."""
    a = np.clip((h - .18) / .10, 0, 1); gy, gx = np.gradient(gaussian_filter(h, 2)); hl = np.clip((-gx - gy) * 26, 0, 1) * a
    edge = np.clip(1 - np.abs(h - .3) / .12, 0, 1); fade = np.clip((.5 - np.maximum(abs(xx), abs(yy))) / .03, 0, 1)
    Image.fromarray((np.stack([hl, np.clip(h, 0, 1), edge, a * fade], 2) * 255).astype('u1'), 'RGBA').save(F + name)
def blob(h, x, y, rad, st=1., ang=0., g=1.):
    c, s = np.cos(ang), np.sin(ang); u = (xx - x) * c + (yy - y) * s; v = -(xx - x) * s + (yy - y) * c
    return np.maximum(h, g * np.exp(-((u / (rad * st)) ** 2 + (v / rad) ** 2) * 1.2))
for i in range(3):   # wall hit: burst, rays, runs
    r = np.random.default_rng(40 + i); n = fbm(r); h = .95 * np.exp(-((np.hypot(xx, yy + .08) / (.13 + .10 * n)) ** 2))
    for _ in range(170):
        a = r.uniform(0, 2 * np.pi); d = .10 + abs(r.normal()) * .16; s = r.uniform(.003, .013) * (1.4 - d * 1.6)
        if d < .47: h = blob(h, np.cos(a) * d, np.sin(a) * d - .08, max(s, .0025), r.uniform(1, 5), a, .9)
    for _ in range(9):   # runs
        x = r.normal() * .10; L = r.uniform(.08, .40); w = r.uniform(.004, .009); wob = .006 * np.sin(yy * 30 + r.random() * 6); y0 = -.05
        run = np.exp(-((xx - x - wob) / w) ** 2) * (yy > y0) * np.clip((y0 + L - yy) / .02, 0, 1); h = np.maximum(h, run * .75); h = blob(h, x, y0 + L - .01, w * 1.5, g=.9)
    save(h, f'splat{i}.png', r)
for i in range(2):   # floor pool
    r = np.random.default_rng(60 + i); n = fbm(r, 4, 3); h = np.clip((.36 + .16 * (n - .5) * 2 - np.hypot(xx, yy * 1.15)) * 5, 0, 1) * (.7 + .3 * n)
    for _ in range(45): a = r.uniform(0, 6.28); d = r.uniform(.30, .46); h = blob(h, np.cos(a) * d, np.sin(a) * d, r.uniform(.003, .011), r.uniform(1, 2.5), a, .8)
    save(h, f'pool{i}.png', r)
h = np.zeros((N, N)); r = np.random.default_rng(5)   # shoe print
h = np.maximum(((xx / .13) ** 2 + ((yy + .16) / .24) ** 2 < 1) * 1., ((xx / .10) ** 2 + ((yy - .30) / .12) ** 2 < 1) * 1.) * (np.sin(yy * 130) > -.35); save(gaussian_filter(h, 2) * (.35 + .8 * fbm(r)), 'print.png', r)
r = np.random.default_rng(9); h = np.zeros((N, N))   # on the glass of the eye
for _ in range(60):
    x, y = r.uniform(-.48, .48, 2); e = max(abs(x), abs(y)); 
    if e > .2: h = blob(h, x, y, r.uniform(.004, .03) * e * 1.7, r.uniform(1, 1.6), 1.57, .95)
save(h, 'lens.png', r); q = np.asarray(Image.open(F + 'lens.png')).astype(float); g = np.clip(150 + q[..., 0] * .9 - q[..., 2] * .35, 0, 255); Image.fromarray(np.stack([g, g, g, gaussian_filter(q[..., 3], 1.2) * .9], 2).astype('u1'), 'RGBA').save(F + 'lens.png')
import synth as Y
from synth import *
def splat(s, wet): 
    x = np.zeros(n_(s))
    for _ in range(wet): x = add(x, bp(noise(.09), R.uniform(250, 700), R.uniform(900, 2600)) * env(.09, .002, R.uniform(.008, .03)), abs(R.normal()) * s * .28, R.uniform(.2, 1))
    return add(x, lp(noise(.2), 240) * env(.2, .001, .05), 0, 5)
out('splat', reverb(splat(.9, 46), .5, .15), .95); out('drip', reverb(sum(add(np.zeros(n_(2.6)), np.sin(TAU * np.cumsum(np.linspace(f, f * 1.9, n_(.06))) / SR) * env(.06, .002, .015), T) for f, T in ((620, .1), (540, .9), (700, 1.35), (580, 2.2))), .9, .4), .5)
x = np.zeros(n_(1.6))
for _ in range(70): T = abs(R.normal()) * .35; f = R.uniform(1800, 7000); x = add(x, np.sin(TAU * f * t_(.25)) * np.exp(-t_(.25) / R.uniform(.01, .06)), T, R.uniform(.1, 1))
out('shatter', reverb(add(x, bp(noise(.5), 900, 9000) * env(.5, .001, .07), 0, 2.2), 1.3, .3), .95)
def scream(f0, s, seed):
    q = np.random.default_rng(seed); t = t_(s); f = f0 * (1 + .55 * np.minimum(t / .12, 1) * np.exp(-t / (s * 1.6))) * (1 + .03 * np.sin(TAU * 7 * t) + .035 * slow(s, 40, -1, 1)); ph = np.cumsum(f) / SR; g = 2 * (ph % 1) - 1; g = g * (1 + .5 * np.sin(np.pi * ph)) + .5 * noise(s)
    y = sum(bp(g, c * .88, c * 1.12) * a for c, a in ((950, 1), (1450, .9), (2700, .7), (3600, .5))); return reverb(np.tanh(y / y.std() * 1.3) * np.minimum(t / .03, 1) * np.clip((s - t) / .35, 0, 1), 1.2, .3)
out('scream_f', scream(520, 1.5, 1), .8); out('scream_m', scream(270, 1.3, 2), .8)
sub = np.sin(TAU * np.cumsum(np.linspace(95, 28, n_(.8))) / SR) * env(.8, .002, .22); out('boom', reverb(np.tanh(add(sub * 2.2, bp(noise(.8), 60, 5200) * env(.8, .0005, .06), 0, 3)), 1.8, .28), 1.0)
