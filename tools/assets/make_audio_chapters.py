"""Synthesises the ambiences and effects of chapters 1-8.  usage: make_audio_chapters.py <out_dir>"""
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make_audio.py')).read().split('# --- loops')[0])
sin = np.sin; pi2 = 2*np.pi
slow = lambda t, lo, hi: .5+.5*sin(pi2*rng.uniform(lo, hi)*t+rng.uniform(0, 6))
def wind():
    t = T(19.5); x = filt(nz(19.5), 80, 500)*(.35+.65*slow(t, .06, .12))*1.6
    for f in (420, 610, 880): x += filt(nz(19.5), f*.93, f*1.07, 4)*slow(t, .05, .16)**2*1.6
    return loop(x)
save('wind', st(wind), .5)
def fire():
    x = filt(nz(9.5), 60, 400)*.7; t = T(9.5)
    for _ in range(170):
        i = rng.integers(0, len(x)-3000); n = rng.integers(200, 2600); x[i:i+n] += filt(rng.normal(size=n), 900, 6000)*np.exp(-np.arange(n)/(n/6))*rng.uniform(.2, 1.6)
    return loop(x)
save('fire', loop(fire(), .5), .55)
t = T(6.5); ph = pi2*23*t+.3*sin(pi2*1.1*t); save('genset', loop(sat(sum(sin(ph*k+k)/k**.8 for k in (1,2,3,4,6,9,13)), 1.6)+filt(nz(6.5), 200, 2200)*(.5+.5*sin(ph))**3*.9, .5), .55)
t = T(9); f = 210+230*np.clip(np.minimum(t/2.6, (9-t)/3.4), 0, 1)**.7; save('siren', verb(sat(sum(sin(pi2*np.cumsum(f)/SR*k)/k for k in (1,2,3,5)), 1.8)*np.clip(np.minimum(t/.8, (9-t)/2.2), 0, 1), 4, .6, 2200), .6)
for i in range(4):
    t = T(.36); g = (rng.random(len(t)) < .02)*rng.normal(size=len(t))*7; save(f'snow{i}', filt(nz(.36)*.6+g, 500, 5200)*np.sin(np.pi*np.clip(t/.3, 0, 1))**1.3*(1+.6*sin(pi2*rng.uniform(16, 26)*t))+filt(nz(.36), 60, 300)*np.exp(-t/.05)*.6, .5)
    t = T(.4); save(f'wet{i}', filt(nz(.4), 300, 3000+i*400)*np.exp(-t/.09)+filt(nz(.4), 1500, 6000)*sin(np.pi*np.clip(t/.34, 0, 1))**2*.35, .5)
    t = T(.34); f = rng.uniform(170, 260); save(f'metal{i}', sum(sin(pi2*f*k*t)*np.exp(-t/(.10/k**.4))*a for k, a in ((1,1),(2.76,.5),(5.4,.3),(8.9,.12)))*.6+filt(nz(.34), 100, 1500)*np.exp(-t/.025), .5)
t = T(.3); save('crank', sum(np.where(t > s, filt(nz(.3), 700, 5000)*np.exp(-np.maximum(t-s, 0)/.008)+sin(pi2*410*(t-s))*np.exp(-np.maximum(t-s, 0)/.02)*.5, 0) for s in (0, .11, .2)), .6)
t = T(2.8); save('pour', filt(nz(2.8), 200, 1800)*(.6+.4*sin(pi2*(5+2*t)*t))*np.clip(np.minimum(t*6, (2.8-t)*3), 0, 1)+sum(sin(pi2*(260+90*t)*k*t)*.05/k for k in (1, 2)), .4)
def drip():
    t = T(16.5); x = filt(nz(16.5), 40, 180)*1.4+sum(sin(pi2*f*t)*a for f, a in ((60, .10), (120, .06), (180, .02)))
    for _ in range(9): i = int(rng.uniform(0, 14)*SR); tt = T(.25); f = rng.uniform(900, 1700); x[i:i+len(tt)] += sin(pi2*(f+500*tt)*tt)*np.exp(-tt/.04)*rng.uniform(.2, .6)
    return loop(verb(x, 3, .5, 4000)[:int(16.5*SR)])
save('hospital', st(drip), .5)
def whisper():
    t = T(12.5); x = np.zeros_like(t)
    for _ in range(46):
        i = int(rng.uniform(0, 11.4)*SR); d = rng.uniform(.12, .5); n = int(d*SR); f = rng.uniform(500, 2600); x[i:i+n] += (filt(rng.normal(size=n), f*.8, f*1.25, 3)+.4*filt(rng.normal(size=n), 3000, 7000))*sin(np.pi*np.arange(n)/n)**1.5*rng.uniform(.3, 1)
    return loop(x)
save('whisper', st(whisper), .4)
def sea():
    t = T(20.5); x = filt(nz(20.5), 30, 260)*1.5*(.5+.5*slow(t, .07, .13))+filt(nz(20.5), 700, 6000)*.55*slow(t, .08, .15)**2+filt(nz(20.5), 2500, 9000)*.18; return loop(x)
save('sea', st(sea), .55)
t = T(7); save('pull', np.stack([verb(sat(sum(sin(pi2*np.cumsum(24*(1+k*.5)*(1+1.4*(t/7)**1.6))/SR*h+ph)/h for h in (1,2,3,4)), 1.8)*np.clip(np.minimum(t/2.2, (7-t)/1.8), 0, 1)+filt(nz(7), 300, 2500)*(t/7)**2*np.clip((7-t)/1.2, 0, 1)*.7, 2, .4) for k, ph in ((0, 0), (.02, 1))], 1), .9)
t = T(3.4); save('horn', verb(sat(sum(sin(pi2*f*k*t)/k for f in (146, 185) for k in (1,2,3)), 1.5)*np.clip(np.minimum(t*8, (3.4-t)*2.5), 0, 1), 3, .5, 1800), .6)
def crt():
    t = T(9.5); return loop(sum(sin(pi2*f*t+1.2*sin(pi2*.2*t))*a for f, a in ((50,.5),(100,.5),(150,.2),(300,.1),(1210,.02),(7800,.012)))+filt(nz(9.5), 100, 900)*.35)
save('station', crt(), .4)
def night():
    t = T(18.5); return loop(filt(nz(18.5), 30, 140)*1.6+sum(sin(pi2*f*t+2*sin(pi2*.05*t))*.12*slow(t, .04, .1) for f in (55, 82.4, 87.3))+filt(nz(18.5), 1800, 4000)*.05)
save('night', st(night), .45)
t = T(1); save('tick', filt(nz(1), 1500, 6000)*np.exp(-t/.004)+sin(pi2*2300*t)*np.exp(-t/.012)*.4+sin(pi2*190*t)*np.exp(-t/.03)*.3, .4)
t = T(4.5); ph = np.cumsum(38+10*np.minimum(t, 1))/SR; save('motor', loop(sat(sum(sin(pi2*ph*k)/k for k in (1,2,4,7)), 1.4)+filt(nz(4.5), 200, 1500)*(.5+.5*sin(pi2*9*t))*.7, .4), .5)
def choir():
    t = T(24.5); x = np.zeros_like(t)
    for f in (98, 146.8, 196, 220, 293.7, 349.2): x += sum(sin(pi2*(f*(1+d))*t+3*sin(pi2*rng.uniform(.1,.3)*t)+rng.uniform(0,6)) for d in (-.004, 0, .005))*slow(t, .03, .08)**1.5*(120/f)**.5
    return loop(x+filt(nz(24.5), 400, 1400)*.35*slow(t, .04, .09), 1.5)
save('choir', st(choir), .5)
def giant(f0, seed):
    r = np.random.default_rng(seed); t = T(13); k = t/13; f = f0*(1+.5*sin(np.pi*k)**2+.03*sin(pi2*.5*t)); p = pi2*np.cumsum(f)/SR; x = sum(sin(p*h+h*h)/h**.9*(1+.4*sin(pi2*.21*h*t)) for h in range(1, 12)); return verb(sat(nm(x, 1), 1.6)*sin(np.pi*k)**.8, 5, .9, 1100)
g, g2 = giant(31, 1), giant(31.2, 2); save('giant', np.stack([g, g2], 1), .95, '112k')
def crowd():
    t = T(15.5); x = np.zeros_like(t)
    for i in range(26): f = rng.choice([98, 110, 116.5, 130.8])*(1+rng.normal()*.012); p = pi2*f*t+2*sin(pi2*rng.uniform(3, 5)*t)*.3; x += filt(sum(sin(p*h)/h for h in range(1, 8)), 200, 700)*slow(t, .05, .15)
    return loop(verb(x, 2.5, .6)[:int(15.5*SR)])
save('crowd', st(crowd), .45)
def cavern():
    t = T(22.5); b = (np.maximum(0, sin(pi2*t/5.375))**6)*sin(pi2*41*t)*1.6; return loop(filt(nz(22.5), 25, 120)*1.8*(.6+.4*slow(t, .1, .2))+b+sum(sin(pi2*f*t+3*sin(pi2*.07*t))*.12*slow(t, .03, .07) for f in (61.7, 65.4, 92.5, 123.5)), 1.5)
save('cavern', st(cavern), .6)
t = T(5); save('dark_hit', verb(sum(sin(pi2*f*np.exp(-t*.12)*t)*np.exp(-t/a) for f, a in ((41, 1.6), (43.5, 1.3), (87, .8), (174, .4)))+filt(nz(5), 60, 700)*np.exp(-t/.12)*1.4, 3, .5, 1200), .9)
