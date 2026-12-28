"""Cabin PBR sets (from Poly Haven CC0 sources) + quilt padding + noise.  usage: make_textures.py <polyhaven_dir> <out_dir>"""
import sys, numpy as np
from PIL import Image, ImageFilter
PH, OUT = sys.argv[1:3]; rng = np.random.default_rng(7)
load = lambda p, m='RGB', s=1024: np.asarray(Image.open(p).convert(m).resize((s, s), Image.LANCZOS), np.float32)/255
def save(a, n, q=86): Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(f'{OUT}/{n}.webp', quality=q, method=6)
def grade(name, src, tint, contrast, lo=.0, rough=None):
    d = load(f'{PH}/{src}/Diffuse.jpg'); L = d.mean(2); bl = np.asarray(Image.fromarray((L*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(90)), np.float32)/255
    L = 1+(L-bl)/max(L.mean(), .02)*contrast
    save(np.clip(L, lo, 1.6)[..., None]*np.array(tint), name+'_col'); save(load(f'{PH}/{src}/nor_gl.jpg'), name+'_nor', 90)
    r = load(f'{PH}/{src}/Rough.jpg', 'L'); r = (r-r.mean())*1.4+rough if rough else r
    save(np.stack([np.ones_like(r), r, np.zeros_like(r)], 2), name+'_orm')
grade('paint', 'blue_metal_plate', (.60,.585,.54), .55, rough=.58)
grade('metal', 'blue_metal_plate', (.27,.275,.285), .8, rough=.46)
grade('floor', 'dashed_anti_skid_tiles', (.21,.212,.22), 1.2, rough=.62)
# quilted acoustic padding: 8x8 stitched pillows
n = 1024; c = 8; y, x = np.mgrid[0:n, 0:n]/n*c; fx, fy = x%1-.5, y%1-.5; ix, iy = x.astype(int), y.astype(int)
var = rng.uniform(.8, 1.15, (c, c))[iy, ix]
h = (np.clip(1-(2*np.abs(fx))**3.2, 0, 1)*np.clip(1-(2*np.abs(fy))**3.2, 0, 1))**.55*var
wr = np.zeros((n, n))
for k in range(30):
    kx, ky = rng.integers(-14, 15), rng.integers(-14, 15); wr += np.sin(2*np.pi*(kx*x/c+ky*y/c)+rng.uniform(0, 6.28))/(4+np.hypot(kx, ky))
h = h+wr*.05*np.clip(1-h+.25, 0, 1); leather = load(f'{PH}/brown_leather/nor_gl.jpg')*2-1
gx = (np.roll(h,-1,1)-np.roll(h,1,1))*n/c*.16; gy = (np.roll(h,-1,0)-np.roll(h,1,0))*n/c*.16
N = np.stack([-gx+leather[...,0]*.35, gy+leather[...,1]*.35, np.ones_like(h)], 2); N /= np.linalg.norm(N, axis=2, keepdims=True); save(N*.5+.5, 'quilt_nor', 90)
ao = np.clip(h, 0, 1)**.5; save(np.array([.225,.23,.235])*(.35+.65*ao[..., None])*(1+wr[..., None]*.10), 'quilt_col')
save(np.stack([.4+.6*ao, .72+.1*(1-ao), np.zeros_like(ao)], 2), 'quilt_orm')
