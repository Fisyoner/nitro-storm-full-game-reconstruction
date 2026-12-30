"""All of EŞİK's sound, synthesised from scratch."""
import numpy as np, os, subprocess, sys
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
SR=32000; O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../game/snd'); os.makedirs(O,exist_ok=True); R=np.random.default_rng(11); TAU=2*np.pi
n_=lambda s:int(s*SR); t_=lambda s:np.arange(n_(s))/SR; noise=lambda s:R.standard_normal(n_(s))
def bp(x,a,b,o=2): return sosfilt(butter(o,[max(a,10),min(b,SR/2-100)],'band',fs=SR,output='sos'),x)
def lp(x,f,o=2): return sosfilt(butter(o,f,'low',fs=SR,output='sos'),x)
def hp(x,f,o=2): return sosfilt(butter(o,f,'high',fs=SR,output='sos'),x)
def brown(s): x=np.cumsum(noise(s)); x=hp(x,18); return x/np.abs(x).max()
def slow(s,f,lo=0,hi=1): # smooth random curve
    k=max(4,int(s*f)+3); p=R.random(k); return lo+(hi-lo)*np.interp(np.linspace(0,k-1,n_(s)),np.arange(k),np.convolve(np.pad(p,1,'edge'),[.25,.5,.25],'valid'))
def env(s,a,d,p=1): t=t_(s); return np.minimum(t/max(a,1e-4),1)*np.exp(-np.maximum(t-a,0)/d)**p
def reverb(x,s=1.2,mix=.3,dark=3500,pre=.012):
    ir=lp(noise(s)*np.exp(-t_(s)*6.9/s),dark); ir=np.concatenate([np.zeros(n_(pre)),ir]); ir/=np.sqrt((ir**2).sum()); w=fftconvolve(x,ir); y=np.zeros(len(w)); y[:len(x)]=x*(1-mix); return y+w*mix
def add(a,b,at,g=1): 
    i=n_(at); L=i+len(b); 
    if L>len(a): a=np.concatenate([a,np.zeros(L-len(a))])
    a[i:L]+=b*g; return a
def loop(x,f=1.5): k=n_(f); w=np.linspace(0,1,k); y=x[:-k].copy(); y[:k]=x[:k]*np.sqrt(w)+x[-k:]*np.sqrt(1-w); return y
def out(name,x,pk=.85,q=4):
    x=np.asarray(x,float); x=x-x.mean(); x=x/(np.abs(x).max()+1e-9); x=np.tanh(x*1.15)/np.tanh(1.15)*pk
    p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-c:a','libvorbis','-q:a',str(q),f'{O}/{name}.ogg'],stdin=subprocess.PIPE); p.communicate((x*32767).astype('<i2').tobytes())
def modal(fs,ds,gs,s,hit=.002):
    t=t_(s); return sum(g*np.sin(TAU*f*t+R.random()*6)*np.exp(-t/d) for f,d,g in zip(fs,ds,gs))*np.minimum(t/hit,1)
def woodhit(f0=110,hard=1,s=.5):
    r=R.uniform(.96,1.04,7); x=modal(f0*r*np.array([1,1.62,2.41,3.3,4.7,6.9,9.4]),np.array([.09,.07,.05,.035,.022,.014,.01]),np.array([1,.8,.6,.45,.35*hard,.25*hard,.2*hard]),s); return x+bp(noise(s),300,3800)*env(s,.0005,.010)*1.2*hard+lp(noise(s),160)*env(s,.002,.05)*1.6
def knock(times,f0,hard): 
    x=np.zeros(n_(times[-1]+.8))
    for T in times: x=add(x,woodhit(f0*R.uniform(.97,1.03),hard),T,R.uniform(.8,1))
    return reverb(x,.7,.22)
def step(i): x=np.zeros(n_(.5)); x=add(x,woodhit(R.uniform(62,80),.25,.35),0,1); x=add(x,woodhit(R.uniform(80,100),.3,.3),.075,.45); x+=0; x=add(x,bp(noise(.3),900,3500)*env(.3,.02,.05),.02,.12); return reverb(x,.4,.12)
def creak(s,f0,f1):
    t=t_(s); f=np.interp(t,[0,s*.4,s],[f0,f1,f0*.8])*(1+.12*slow(s,14,-1,1)); ph=np.cumsum(f)/SR; saw=(ph%1<.06).astype(float); x=sum(bp(saw,c*.93,c*1.07)*g for c,g in((420,1),(760,.9),(1240,.7),(2100,.4))); return reverb(x*slow(s,6,.15,1)*np.sin(np.pi*t/s)**.6,.9,.3)
def wind(s,inside):
    x=brown(s)*.5; g=slow(s,.35,.15,1); 
    for c,w,a in((230,.5,1),(420,.3,.8),(760,.18,.5),(1350,.12,.35)):
        m=slow(s,.5,.7,1.4); y=np.zeros(n_(s)); N=noise(s); B=64; k=n_(s)//B*0+2048
        # time-varying resonance via crossfaded filter bank
        lo,hi=bp(N,c*.7*(1-w*.3),c*.7*(1+w*.3)),bp(N,c*1.3*(1-w*.3),c*1.3*(1+w*.3)); u=(m-.7)/.7; y=lo*(1-u)+hi*u; x+=y/np.std(y)*.10*a*g*slow(s,.8,.3,1)
    if inside: x=lp(x,520)+bp(x,380,460)*.5
    else: x=x+hp(noise(s),2500)*.05*g*slow(s,3,.4,1)
    return x
def fire(s):
    x=lp(brown(s),220)*.5+bp(noise(s),200,900)*.03*slow(s,4,.4,1)
    for _ in range(int(s*7)): d=R.uniform(.004,.03); x=add(x,bp(noise(.08),R.uniform(500,2500),R.uniform(3000,9000))*env(.08,.0005,d),R.uniform(0,s-.1),R.uniform(.05,.5)**2*2)
    return x[:n_(s)]
def drone(s,notes,rough=.3,air=.1,slowm=.08):
    t=t_(s); x=np.zeros(len(t))
    for f,g in notes:
        for k in range(1,7):
            det=1+R.uniform(-.004,.004); x+=g/k**1.5*np.sin(TAU*f*k*det*t+R.random()*6+rough*np.sin(TAU*R.uniform(.05,.4)*t))*slow(s,slowm*3,.2,1)
    x+=bp(noise(s),300,1400)*air*slow(s,.3,0,1); return x
def bowed(s,f,vib=.006): t=t_(s); ph=np.cumsum(f*(1+vib*np.sin(TAU*5.1*t+R.random()*6)+.003*slow(s,8,-1,1)))/SR; x=2*(ph%1)-1; return (lp(x,1500)+bp(noise(s),800,3000)*.04)
def piano(f,s=3.5,g=1): t=t_(s); x=sum(np.sin(TAU*f*k*np.sqrt(1+.0006*k*k)*t+k)*np.exp(-t*(1.0+k*.55)*max(.6,f/260))/k**1.25 for k in range(1,9)); return (x+lp(noise(s),700)*env(s,.001,.015)*.6)*np.minimum(t/.003,1)*g
def mumble(f0,seed,s,rate=5.2,form=1.0,jit=.02,sub=0):
    r=np.random.default_rng(seed); t=t_(s); f=f0*(1+.10*np.interp(t,np.linspace(0,s,int(s*4)+2),r.uniform(-1,1,int(s*4)+2))+jit*np.interp(t,np.linspace(0,s,int(s*60)),r.uniform(-1,1,int(s*60)))); ph=np.cumsum(f)/SR; src=np.maximum(0,np.sin(TAU*ph))**3+.05*r.standard_normal(len(t)); 
    if sub: src+=sub*np.maximum(0,np.sin(TAU*ph/2))**4
    V=[(700,1150),(420,1900),(320,2300),(520,900),(340,750),(450,1500)]; x=np.zeros(len(t)); T=0
    while T<s-.12:
        d=r.uniform(.7,1.4)/rate; a,b=n_(T),min(n_(T+d),len(t)); v=V[r.integers(6)]; seg=src[a:b]; 
        if b-a>400:
            y=sum(bp(seg,c*form*.88,c*form*1.12)*g for c,g in((v[0],1),(v[1],.55),(2700,.18))); y+=lp(seg,300)*.35; w=np.sin(np.pi*np.linspace(0,1,b-a))**.55; x[a:b]+=y*w
            if r.random()<.35: c=bp(r.standard_normal(700),2500,6500)*np.hanning(700)*.12; x[a:min(a+700,len(x))]+=c[:min(700,len(x)-a)]
        T+=d*(1 if r.random()<.85 else 1.8)
    return x
def main(sel=None):
    J={}
    J['wind_in']=lambda:(loop(wind(26,1),3),.6); J['wind_out']=lambda:(loop(wind(26,0),3),.8); J['fire']=lambda:(loop(fire(14),1),.6)
    def gen(): t=t_(8); x=sum(np.sin(TAU*28*k*t+k*k)*g for k,g in((1,1),(2,.8),(3,.5),(4,.45),(6,.3),(9,.15))); return loop(lp(x*(1+.1*slow(8,9,-1,1)),420)+lp(noise(8),900)*.15,1),.5
    J['generator']=gen
    J['static']=lambda:(loop((bp(noise(8),700,5200)*slow(8,6,.4,1)+bp(noise(8),1700,1900)*slow(8,2,0,1)*.5+(R.random(n_(8))>.9996)*3),.6),.5)
    J['heart']=lambda:((lambda x:add(add(x,lp(noise(.4),75,4)*env(.4,.012,.07)*20+modal([52],[.09],[1],.4),0),modal([44],[.11],[.7],.4),.28))(np.zeros(n_(.95))),.9)
    J['knock1']=lambda:(knock([0,.24,.47],118,.8),.8); J['knock2']=lambda:(knock([0,.17,.33,.5,.66,.84],108,1.3),.95); J['knock3']=lambda:(knock([0,1.5,3.0],62,.7),.95); J['knock4']=lambda:(knock([0,.62],135,.35),.45)
    for i in range(4): J[f'step{i}']=lambda i=i:(step(i),.4)
    J['creak1']=lambda:(creak(1.6,38,75),.4); J['creak2']=lambda:(creak(2.6,22,48),.4); J['creak3']=lambda:(creak(.9,60,42),.35)
    def dopen(): x=np.zeros(n_(3.2)); x=add(x,modal([1900,2700,4100],[.03,.02,.02],[1,.7,.5],.2),0,.5); x=add(x,woodhit(150,1.2),.12,.7); x=add(x,creak(1.7,30,68),.35,2.2/1); w=wind(3.2,0); x[:len(w)]+=w/np.std(w)*.12*np.minimum(np.maximum(t_(3.2)-.4,0),1)*np.exp(-np.maximum(t_(3.2)-2.2,0)*3); return x,.8
    J['door_open']=dopen
    def dclose(): x=np.zeros(n_(1.6)); x=add(x,creak(.6,52,30),0,1.2); x=add(x,woodhit(58,1.4,.8),.55,2.2); x=add(x,modal([1500,2300,3900],[.05,.03,.02],[1,.7,.5],.3),.95,.5); x=add(x,modal([1100,2100],[.05,.03],[1,.7],.3),1.12,.6); return reverb(x,.8,.25),.95
    J['door_close']=dclose
    J['lock']=lambda:(reverb(add(modal([1300,2500,4200],[.04,.03,.02],[1,.8,.6],.5),modal([900,1900,3600],[.06,.04,.02],[1,.8,.5],.4),.16),.4,.2),.6)
    def shot(): s=2.6; x=noise(s)*env(s,.0004,.018)*3+lp(noise(s),900)*env(s,.001,.09)*4+lp(noise(s),130)*env(s,.002,.22)*9; return reverb(np.tanh(x*1.4),2.4,.42,2600),1.
    J['shot']=shot
    J['reload']=lambda:(add(add(modal([1700,2900,5200],[.03,.02,.01],[1,.8,.5],.8)+0,bp(noise(.2),1500,6000)*env(.2,.05,.03),.12,.3),modal([1200,2600,4700],[.05,.03,.02],[1,.8,.6],.4),.34,1.2),.6)
    J['dry']=lambda:(modal([2100,3900],[.02,.012],[1,.6],.2),.5); J['click']=lambda:(modal([900,1700],[.012,.008],[1,.4],.08),.25); J['page']=lambda:(bp(noise(.45),1500,7500)*np.sin(np.pi*t_(.45)/.45)**2*slow(.45,30,.1,1),.3)
    def ring(): x=np.zeros(n_(2.6)); 
    def ring():
        s=1.7; t=t_(s); h=((t*22)%1<.5)*1.; e=lfilter([1],[1,-.9985],np.abs(np.diff(h,prepend=0))); x=sum(np.sin(TAU*f*t)*g for f,g in((1180,1),(1475,.8),(2360,.4),(3620,.25)))*e; return reverb(np.concatenate([x,np.zeros(n_(.6))]),.9,.25),.7
    J['ring']=ring
    J['pickup']=lambda:(add(modal([800,1500,2600],[.04,.03,.02],[1,.8,.5],.5),modal([600,1800],[.04,.02],[1,.5],.3),.12),.5)
    def tone(): t=t_(4); return (np.sin(TAU*425*t))*((t%.5)<.25),.2
    J['busy']=tone
    J['thud']=lambda:(reverb(add(woodhit(42,.5,.8)*2,lp(noise(.5),240)*env(.5,.003,.09)*6,.05),.8,.25),.9)
    def kill():
        s=3.4; x=np.zeros(n_(s)); x=add(x,mumble(230,5,.9,3,1.15,.1)*np.linspace(1.4,.2,n_(.9)),.1,2.2); x=add(x,lp(noise(.6),300)*env(.6,.003,.1)*5,.75); 
        for k in range(9): x=add(x,bp(noise(.12),300,2600)*env(.12,.002,.02)*(1+k%3),1.05+k*.13+R.uniform(0,.05),.5)
        x=add(x,woodhit(45,.5,.7),2.4,2); return lp(reverb(x,1.4,.4,1800),1900),.9
    J['kill']=kill
    def sting(s=3.5,b=55): t=t_(s); x=sum(bowed(s,b*r)*g for r,g in((1,1),(2.12,.7),(2.97,.6),(4.24,.5),(6.3,.35),(8.9,.28)))*np.exp(-t*1.1)*np.minimum(t/.008,1); x+=lp(noise(s),110)*env(s,.002,.3)*8; return reverb(x,2.6,.4),.95
    J['sting1']=sting
    def sting2(): s=4.2; t=t_(s); x=sum(bowed(s,f)*g for f,g in((932,.5),(988,.5),(1047,.45),(1397,.3)))*np.minimum(t/2.6,1)**2.4*(t<3.0); x+=lp(brown(s),200)*(np.minimum(t/2.8,1)**3)*(t<3.0)*3; return reverb(x,2.2,.45),.8
    J['sting2']=sting2
    J['groan']=lambda:(reverb(lp(bowed(4,46,.03)*slow(4,2,.1,1)+creak(4,9,17)[:n_(4)]*3,700)*np.sin(np.pi*t_(4)/4),3,.5,1500),.6)
    J['pdown']=lambda:((lambda t:reverb(lp(np.sin(TAU*np.cumsum(120*np.exp(-t*1.3))/SR)+.6*np.sin(TAU*np.cumsum(240*np.exp(-t*1.3))/SR),900)*np.exp(-t*.9),1,.2)+0)(t_(2.6)),.7); J['switch']=lambda:(modal([700,1600,3000],[.03,.02,.01],[1,.8,.5],.2),.5)
    J['wood']=lambda:(add(add(woodhit(140,.8),woodhit(170,.7),.14,.8),creak(.7,40,25),.3,.8),.6); J['eat']=lambda:(sum(add(np.zeros(n_(1.4)),bp(noise(.18),350,3000)*env(.18,.04,.03),k*.26)[:n_(1.4)] for k in range(5)),.3)
    J['tick']=lambda:(modal([2400,3700],[.012,.008],[1,.6],.09),.22)
    def chime(): x=np.zeros(n_(6)); 
    def chime(): 
        x=np.zeros(n_(5)); 
        for k in range(3): x=add(x,modal([196,392.5,589,823,1180],[1.8,1.2,.8,.5,.3],[1,.7,.55,.35,.25],4),k*1.35)
        return reverb(x,2,.3),.5
    J['chime']=chime
    def whisper():
        s=4; r=np.zeros(n_(s)); T=.1
        while T<3.6: d=R.uniform(.09,.24); c=R.uniform(900,3200); r=add(r,bp(noise(d),c*.75,c*1.3)*np.hanning(n_(d)),T,R.uniform(.3,1)); T+=d*R.uniform(.7,1.5)
        return reverb(r[:n_(s)],2.4,.55,5000),.45
    J['whisper']=whisper
    J['breath']=lambda:(np.concatenate([bp(noise(1.1),500,2600)*np.sin(np.pi*t_(1.1)/1.1)**1.5*.7,np.zeros(n_(.25)),bp(noise(1.5),300,1700)*np.sin(np.pi*t_(1.5)/1.5)**1.2]),.3)
    J['sayan']=lambda:(reverb(lp(mumble(41,9,3.6,1.7,.72,.05,1.2)+mumble(43,9,3.6,1.7,.66,.04,1),1500),3,.5,1400),.95)
    J['step_snow']=lambda:(bp(noise(.38),500,4200)*np.sin(np.pi*t_(.38)/.38)**1.4*slow(.38,60,.05,1),.35)
    J['snowsteps']=lambda:(sum(add(np.zeros(n_(3.6)),bp(noise(.36),450,3800)*np.sin(np.pi*t_(.36)/.36)**1.4*slow(.36,60,.05,1),k*.62)[:n_(3.6)]*(1-k*.1) for k in range(5)),.4)
    def tension(): s=48; x=drone(s,[(36.7,1),(38.9,.5),(55,.4),(77.8,.25)],.5,.05); x=x/np.std(x)
    def tension():
        s=50; x=drone(s,[(36.7,1),(38.9,.55),(55,.4),(73.4,.3)],.6,.06); x/=np.std(x)*3
        for k in range(9): x=add(x,reverb(bowed(3.5,R.choice([293.7,311.1,440,466.2,622]))*np.sin(np.pi*t_(3.5)/3.5)**2,3,.6),2+k*5+R.uniform(0,2),.05)[:n_(s)]
        for k in range(12): x=add(x,lp(noise(.7),70,4)*env(.7,.01,.12)*30,k*4.0,.10)[:n_(s)]
        return loop(x,4),.6
    J['m_night']=tension
    def day():
        s=56; x=drone(s,[(55,.8),(82.4,.45),(110,.25),(164.8,.12)],.3,.03,.05); x/=np.std(x)*4.5; N=[220,261.6,329.6,246.9,293.7,196,164.8,207.7]
        for k in range(19): x=add(x,reverb(piano(R.choice(N)*(1 if R.random()<.7 else .5),4),3.2,.5,2600),1+k*2.75+R.uniform(0,.5),.13)[:n_(s)]
        return loop(x,4),.55
    J['m_day']=day
    def menu():
        s=64; x=drone(s,[(43.65,1),(65.4,.5),(87.3,.3)],.4,.04,.05); x/=np.std(x)*4; M=[349.2,415.3,392,311.1,349.2,261.6,277.2,233.1,261.6,207.7,220.0,174.6]
        for k,f in enumerate(M): x=add(x,reverb(piano(f/1,5)+piano(f/2,5)*.4,3.8,.55,2400),2+k*4.8,.17)[:n_(s)]
        for k in range(5): x=add(x,reverb(bowed(6,[174.6,207.7,155.6,130.8,174.6][k])*np.sin(np.pi*t_(6)/6)**2,3,.6),6+k*11,.045)[:n_(s)]
        return loop(x,4),.6
    J['m_menu']=menu
    def end(): 
        s=60; x=drone(s,[(55,.6),(82.4,.5),(130.8,.3)],.2,.03,.05); x/=np.std(x)*5
        for k,f in enumerate([329.6,293.7,261.6,220,246.9,261.6,196,220,329.6,392,349.2,293.7,261.6,246.9,220]): x=add(x,reverb(piano(f,5)+piano(f*.75,5)*.3,4,.55,3000),1+k*3.7,.18)[:n_(s)]
        return loop(x,4),.6
    J['m_end']=end
    for nm,f,fo,sub in(('m0',118,1.0,0),('m1',96,.94,.15),('m2',142,1.05,0),('f0',205,1.17,0),('f1',178,1.13,0),('f2',235,1.2,0),('o0',128,.98,.35),('e0',88,.85,.9)):
        for v in range(2): J[f'v_{nm}_{v}']=lambda f=f,fo=fo,sub=sub,v=v,nm=nm:(lp(mumble(f,hash((nm,v))%9999 if False else ord(nm[0])*7+ord(nm[1])*3+v,2.4,5.4,fo,.02 if sub<.3 else .05,sub),3800),.42)
    names=[k for k in J if not sel or k in sel]
    from concurrent.futures import ProcessPoolExecutor
    for k in names:
        global R; R=np.random.default_rng(sum(map(ord,k))); r=J[k](); out(k,r[0],r[1])
    print(len(names),'sounds')
if __name__=='__main__': main(set(sys.argv[1:]))
