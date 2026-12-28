"""Denoise + encode the baked irradiance.  usage: make_lightmap.py <lightmap.npy> <out_dir>  (sRGB webp, value*SCALE = irradiance)"""
import sys, json, numpy as np
from PIL import Image
a = np.load(sys.argv[1]).astype(np.float32); valid = a.sum(2) > 0
# small-kernel bilateral (log space) keeps contact shadows but removes path-tracing noise
L = np.log1p(a*8); num = np.zeros_like(L); den = np.zeros(L.shape[:2]+(1,), np.float32); g = L.mean(2)
med = np.median(np.stack([np.roll(g, (i, j), (0, 1)) for i in (-1,0,1) for j in (-1,0,1)]), 0)
for i in range(-3, 4):
    for j in range(-3, 4):
        s = np.roll(L, (i, j), (0, 1)); w = np.exp(-(i*i+j*j)/8 - ((np.roll(med, (i, j), (0, 1))-med)/.22)**2)[..., None]*np.roll(valid, (i, j), (0, 1))[..., None]; num += s*w; den += w
o = np.expm1(num/np.maximum(den, 1e-5))/8; scale = float(np.percentile(o[valid], 99.3)); print('p50', np.percentile(o[valid], 50), 'scale', scale)
v = np.clip(o/scale, 0, 1); s = np.where(v <= .0031308, v*12.92, 1.055*v**(1/2.4)-.055)
im = Image.fromarray((s*255+.5).astype(np.uint8)); im.save(f'{sys.argv[2]}/cabin_lm.webp', quality=90, method=5); im.resize((1024, 1024), Image.LANCZOS).save(f'{sys.argv[2]}/cabin_lm_lo.webp', quality=88); print(json.dumps(dict(scale=round(scale, 4))))
