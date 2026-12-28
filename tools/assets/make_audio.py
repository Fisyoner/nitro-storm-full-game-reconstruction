"""Synthesises every non-voice sound in the intro.  usage: make_audio.py <out_dir>"""
import sys, subprocess, numpy as np
OUT = sys.argv[1]; SR = 44100; rng = np.random.default_rng(3); T = lambda d: np.arange(int(d*SR))/SR
def filt(x, lo=0, hi=1e9, o=2):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1/SR)+1e-6
    return np.fft.irfft(X/np.sqrt(1+(f/hi)**(2*o))*(1/np.sqrt(1+(lo/f)**(2*o)) if lo else 1), len(x))
nz = lambda d: rng.normal(size=int(d*SR)); nm = lambda x, p=.9: x/np.abs(x).max()*p
env = lambda t, a, d: np.minimum(t/a, 1)*np.exp(-np.maximum(t-a, 0)/d)
def loop(x, f=1.5):
    n = int(f*SR); r = np.sqrt(np.linspace(0, 1, n)); y = x[:-n].copy(); y[:n] = y[:n]*r+x[-n:]*np.sqrt(1-r**2); return y
def verb(x, d=2.5, mix=.4, hi=3500):
    t = T(d); ir = filt(nz(d)*np.exp(-t/(d/5)), 60, hi); n = len(x)+len(ir); w = np.fft.irfft(np.fft.rfft(x, n)*np.fft.rfft(ir, n), n)
    dry = np.zeros(n); dry[:len(x)] = x; return dry+nm(w, np.abs(x).max())*mix
def sat(x, k=2): return np.tanh(x*k)/np.tanh(k)
def save(n, x, p=.85, br='80k'):
    a = np.stack([x, x], 1) if x.ndim == 1 else x; m = x.ndim == 1; b = (nm(a, p)*32767).astype('<i2')
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac','2','-i','-','-ac','1' if m else '2','-c:a','libmp3lame','-b:a',br,f'{OUT}/{n}.mp3'], input=b.tobytes(), check=True)
st = lambda f, *a: np.stack([f(*a), f(*a)], 1)
# --- loops
def amb():
    t = T(21.5); x = filt(nz(21.5), 40, 260)*2.2+filt(nz(21.5), 500, 1800)*.22
    for f, a in ((50,.05),(100,.07),(150,.03),(233,.012),(400,.01)): x += np.sin(2*np.pi*f*t+rng.uniform(0,6))*a*(1+.15*np.sin(2*np.pi*.13*t+f))*8
    return loop(x)
save('amb_cabin', st(amb), .5)
def dread():
    t = T(25.5); x = np.zeros_like(t)
    for f in (36.7, 38.9, 55, 58.3, 73.4, 77.8, 110.4): x += np.sin(2*np.pi*f*t+1.6*np.sin(2*np.pi*rng.uniform(.03,.1)*t+rng.uniform(0,6)))*(.5+.5*np.sin(2*np.pi*rng.uniform(.04,.12)*t+rng.uniform(0,6)))*(40/f)**.4
    v = filt(nz(25.5), 300, 700, 3)*(.5+.5*np.sin(2*np.pi*.08*t))*2.2; return loop(sat(x*.4, 1.4)+v*.25, 1.5)
save('dread', st(dread), .75)
def title():
    t = T(33.5); x = np.zeros_like(t)
    for f, a in ((55,1),(82.5,.55),(110,.4),(130.8,.35),(164.8,.22),(233.1,.12)):
        for dt in (-.12,.1): x += a*np.sin(2*np.pi*(f+dt)*t+rng.uniform(0,6))*(.55+.45*np.sin(2*np.pi*t/ rng.uniform(9,17)+rng.uniform(0,6)))
    x += filt(nz(33.5), 200, 900)*.3*(.5+.5*np.sin(2*np.pi*t/16)); return loop(x)
save('title', st(title), .7)
t = T(8.5); cr = (rng.random(len(t)) < .0006)*rng.normal(size=len(t))*14
save('static', loop(filt(nz(8.5)+cr, 500, 3800)*(1+.5*filt(nz(8.5), 0, 4)/.01*.004), .5), .5)
t = T(6); bre = np.zeros_like(t)
for s0, d, lo, hi, a in ((.2,1.5,700,2600,.7),(2.4,2.0,350,1500,1.),): 
    m = (t > s0) & (t < s0+d); k = (t[m]-s0)/d; bre[m] += filt(nz(6), lo, hi)[m]*np.sin(np.pi*k)**1.4*a
save('breath', bre, .5)
t = T(2.0); save('alarm', (np.sign(np.sin(2*np.pi*620*t))*.3+np.sin(2*np.pi*620*t))*(t % 1.0 < .42)*np.minimum(1, (t % 1.0)*80), .4)
# --- one shots
def click(f, d, lo=800): 
    t = T(.12); return filt(nz(.12), lo, 7000)*np.exp(-t/d)+np.sin(2*np.pi*f*t)*np.exp(-t/(d*1.6))*.6
save('click', click(1900, .004), .6); save('switch', np.concatenate([click(900,.006)*.6, click(320,.012,300)]), .75)
t = T(.6); save('thunk', filt(nz(.6), 50, 900)*np.exp(-t/.05)*1.5+np.sin(2*np.pi*(70+60*np.exp(-t/.03))*t)*np.exp(-t/.12), .85)
t = T(.14); save('beep', np.sin(2*np.pi*1240*t)*np.minimum(1, np.minimum(t, .14-t)*300), .35)
t = T(.5); save('confirm', np.sin(2*np.pi*np.where(t < .1, 880, 1318)*t)*np.minimum(1, t*300)*np.exp(-t/.16), .4)
t = T(.3); save('deny', np.sin(2*np.pi*190*t)*(t % .15 < .1)+np.sin(2*np.pi*203*t)*(t % .15 < .1), .45)
for i in range(4):
    t = T(.28); f = rng.uniform(85, 120); save(f'step{i}', filt(nz(.28), 120, rng.uniform(900,1500))*np.exp(-t/.03)+np.sin(2*np.pi*f*t)*np.exp(-t/.045)*.8+sum(np.sin(2*np.pi*g*t)*np.exp(-t/.06)*.05 for g in rng.uniform(400,1600,4)), .6)
t = T(2.6); ph = np.cumsum(30+110*(1-np.exp(-t/.7)))/SR; save('power_up', verb(sat(sum(np.sin(2*np.pi*ph*k)/k for k in (1,2,3,5)), 1.5)*np.minimum(1, t*2)*np.clip((2.6-t)/1.2, 0, 1)+np.pad(filt(nz(.3),80,1500)*np.exp(-T(.3)/.05),(0,len(t)-int(.3*SR)))*2, 1.5, .25), .75)
t = T(3.2); ph = np.cumsum(20+150*np.exp(-t/.8))/SR; save('power_down', verb(sat(sum(np.sin(2*np.pi*ph*k)/k for k in (1,2,3,4,6)), 2)*np.clip((3.2-t)/2.2, 0, 1), 2, .35), .85)
t = T(.35); save('squelch', filt(nz(.35), 900, 3400)*np.exp(-t/.06), .5)
# the Moon's voice: sub growl gliding under formant-filtered turbulence
def groan(d, f0, f1, seed):
    r = np.random.default_rng(seed); t = T(d); k = t/d; f = f0+(f1-f0)*k+3*np.sin(2*np.pi*.37*t)+2*filt(r.normal(size=len(t)), 0, 3)/.012*.3; p = 2*np.pi*np.cumsum(f)/SR
    x = sum(np.sin(p*h+h)/h**.7 for h in range(1, 14)); x *= 1+.7*np.sin(p/7)*np.sin(p/3.1)
    y = filt(x, 25, 160)*1.2+filt(x, 260, 420, 4)*(.4+.6*np.sin(np.pi*k)**2)*1.4+filt(r.normal(size=len(t)), 60, 300)*1.0
    return verb(sat(nm(y, 1), 2.4)*np.sin(np.pi*np.clip(k*1.02, 0, 1))**.6, 4, .7, 1400)
g = groan(9, 46, 29, 5); g2 = groan(9, 46.6, 28.4, 6); save('moon_groan', np.stack([g, g2[:len(g)]], 1), .95, '112k')
g = groan(14, 27, 61, 8); g2 = groan(14, 26.6, 62.5, 9); save('moon_call', np.stack([g, g2[:len(g)]], 1), .97, '112k')
t = T(4); cr = np.zeros_like(t)
for _ in range(60):
    s0 = rng.beta(1.3, 2.2)*3.4; i = int(s0*SR); d = rng.uniform(.05, .5); tt = T(d); f = rng.uniform(140, 2200); cr[i:i+len(tt)] += (np.sin(2*np.pi*(f*tt-f*.25*tt**2/d)+3*np.sin(2*np.pi*f*1.41*tt))*np.exp(-tt/(d/4))*rng.uniform(.2, 1)*(300/f)**.3)[:len(cr)-i]
save('crush', verb(cr+filt(nz(4), 40, 500)*np.exp(-((t-1.4)/.9)**2)*1.5, 2.5, .5), .8)
t = T(5); s = sum(np.sin(2*np.pi*f*(1+.004*np.sin(2*np.pi*5*t))*t+rng.uniform(0, 6)) for f in (233, 247, 262, 277, 466, 493, 932, 989))*np.minimum(1, (t/.9)**3)*np.exp(-np.maximum(t-.9, 0)/.9)
save('stinger', verb(s+np.sin(2*np.pi*38*t)*np.minimum(1,(t/.9)**3)*np.exp(-np.maximum(t-.9, 0)/1.2)*9, 3, .5), .9)
t = T(3.5); save('boom', verb(np.sin(2*np.pi*(28+45*np.exp(-t/.12))*t)*np.exp(-t/.8)*2+filt(nz(3.5), 30, 300)*np.exp(-t/.3)*2, 3, .4, 900), .97)
t = T(1.1); save('heart', sum(np.where(t > s, np.sin(2*np.pi*52*(t-s))*np.exp(-np.maximum(t-s, 0)/.07), 0)*a for s, a in ((.05, 1), (.33, .7))), .8)
