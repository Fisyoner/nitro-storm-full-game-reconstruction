"""Moon albedo + normal, 4096x2048 (and 2048 low tier) + tiling crater detail.  usage: make_moon.py <moon_1024.jpg> <out_dir>"""
import sys, numpy as np
from PIL import Image, ImageFilter
SRC, OUT = sys.argv[1:3]; rng = np.random.default_rng(11); W, H = 4096, 2048
def noise(w, h, f, wrapy=False):
    g = rng.normal(size=(max(2, f//2), f)).astype(np.float32); g = np.concatenate([g[:, -2:], g, g[:, :2]], 1)
    if wrapy: g = np.concatenate([g[-2:], g, g[:2]], 0)
    p = w/f; im = Image.fromarray(g).resize((int(w+4*p), int(h*(g.shape[0]/max(2, f//2)))), Image.BICUBIC); a = np.asarray(im)
    oy = (a.shape[0]-h)//2; ox = int(2*p); return a[oy:oy+h, ox:ox+w]
def fbm(w, h, f, o, wrapy=False): return sum(noise(w, h, f*2**i, wrapy)*.5**i for i in range(o))
src = Image.open(SRC).convert('L'); a = np.asarray(src, np.float32)/255
pad = Image.fromarray(np.concatenate([a[:, -64:], a, a[:, :64]], 1)); 
def bl(r): return np.asarray(pad.filter(ImageFilter.GaussianBlur(r)))[:, 64:-64] if False else np.asarray(Image.fromarray((np.asarray(pad)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32)[:, 64:-64]/255
up = lambda m: np.asarray(Image.fromarray(m.astype(np.float32)).resize((W, H), Image.BICUBIC))
low, mid = up(bl(7)), up(bl(1.0)); lat = (0.5-(np.arange(H)+.5)/H)*np.pi
pole = np.clip((np.abs(lat)-1.15)/.3, 0, 1)[:, None]; low = low*(1-pole)+np.median(low)*pole; mid = mid*(1-pole)+low*pole
mare = np.clip((np.median(low)-low)/.10, 0, 1)
hgt = fbm(W, H, 24, 7)*.0016; alb = np.clip(.5+(low-np.median(low))*2.1, .14, .9)+(mid-low)*.42
def craters(hgt, alb, N, rmin, rmax, wrap_lat=True, tile=False):
    h_, w_ = hgt.shape
    for r in sorted(rmin*(rng.random(N)*(1-(rmin/rmax)**1.9)+(rmin/rmax)**1.9)**(-1/1.9), reverse=True):
        r = min(r, rmax); u = rng.random()
        if tile: cy, cx, sx = rng.random()*h_, u*w_, 1.; rp = r
        else:
            z = rng.uniform(-.985, .985); la = np.arcsin(z); cy = (.5-la/np.pi)*h_; cx = u*w_; sx = 1/max(.12, np.cos(la)); rp = r/np.pi*h_
            if rng.random() < mare[int(cy) % h_, int(cx) % w_]*.8: continue
        age = rng.random()**.6; e = 5.0 if age < .045 and not tile else 2.4; Y = np.arange(int(cy-rp*e), int(cy+rp*e)+2); X = np.arange(int(cx-rp*e*sx), int(cx+rp*e*sx)+2)
        if not tile: Y = Y[(Y >= 0) & (Y < h_)]
        if len(X) >= w_ or len(Y) == 0: continue
        dx = (X-cx)[None]/sx; dy = (Y-cy)[:, None]; th = np.arctan2(dy, dx); ph = rng.uniform(0, 6.28, 4)
        d = np.hypot(dx, dy)/rp*(1+.035*np.sin(2*th+ph[0])+.022*np.sin(3*th+ph[1])+.012*np.sin(5*th+ph[2])+.006*np.sin(11*th+ph[3]))
        bowl = np.where(d < 1, (np.minimum(d, 1)**2.6-1)*.9+.32, .32*np.exp(-(np.maximum(d, 1)-1)*3.6)); bowl = np.maximum(bowl, -.5)
        if rp > 22: bowl += .22*np.exp(-(d*5)**2)
        ix = np.ix_(Y % h_, X % w_); s = r if not tile else r/w_*3
        hgt[ix] += bowl*np.clip((e-d)/.8, 0, 1)*s*.17*(1.15-age*.75)
        fresh = max(0, .2-age)*2.6; ray = np.clip(.40+.22*np.sin(th*5+ph[3])+.26*np.sin(th*13+ph[0]+d*.8)+.30*np.sin(th*29+ph[1]-d*.5)+.22*np.sin(th*53+ph[2]), 0, 1)**1.6
        if rp > 9: ray = ray*0+.18
        alb[ix] += np.clip((e-d)/(e-.9), 0, 1)**1.5*fresh*(.10+.34*ray*(d > 1)) + np.where(d < 1, -.02, .02)*np.clip((1.5-d)*2, 0, 1)
craters(hgt, alb, 26000, .0030, .085); alb += fbm(W, H, 48, 6)*.022
def normal(h, k, eq=True):
    n_ = h.shape[1]; d = 2*np.pi/n_ if eq else 1/n_; c = np.maximum(.08, np.cos(lat))[:, None] if eq else 1
    gx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))/(2*d*c); gy = (np.roll(h, 1, 0)-np.roll(h, -1, 0))/(2*d)
    N = np.stack([-gx*k, -gy*k, np.ones_like(h)], 2); return N/np.linalg.norm(N, axis=2, keepdims=True)*.5+.5
A = np.clip(alb, .05, 1)[..., None]*np.array([1., .985, .955]); im = Image.fromarray((np.clip(A, 0, 1)*255).astype(np.uint8)); nm = Image.fromarray((normal(hgt, 1.7)*255+.5).astype(np.uint8))
im.save(f'{OUT}/moon_col.webp', quality=84, method=5); nm.save(f'{OUT}/moon_nor.webp', quality=86, method=5)
im.resize((2048, 1024), Image.LANCZOS).save(f'{OUT}/moon_col_lo.webp', quality=82); nm.resize((2048, 1024), Image.LANCZOS).save(f'{OUT}/moon_nor_lo.webp', quality=84)
D = 1024; hh = fbm(D, D, 8, 7, True)*.004; al = np.full((D, D), .5, np.float32); craters(hh, al, 900, 5, 90, tile=True); al += fbm(D, D, 16, 6, True)*.03
dn = normal(hh, 1.0, False); Image.fromarray((np.dstack([dn[..., :2], np.clip(al, 0, 1)])*255).astype(np.uint8)).save(f'{OUT}/moon_detail.webp', quality=90)
