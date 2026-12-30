"""UV-space painting: beards, soot, scars, make-up, and the shared impostor-sign mask"""
import numpy as np, charlib as C
from PIL import Image, ImageFilter
N=2048
def posmap(n=N):
    P=np.full((n,n,3),np.nan,'f'); V=C.BV
    for f,t in C.BODY:
        for tri in((0,1,2),(0,2,3)):
            if max(tri)>=len(f): continue
            uv=C.BVT[[t[i] for i in tri]]*[n,-n]+[0,n]; p=V[[f[i] for i in tri]]
            x0,y0=np.floor(uv.min(0)).astype(int)-1; x1,y1=np.ceil(uv.max(0)).astype(int)+1
            x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,n-1),min(y1,n-1)
            if x1<x0 or y1<y0: continue
            X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); a,b,c=uv
            d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
            if abs(d)<1e-9: continue
            w0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d; w1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d; w2=1-w0-w1
            m=(w0>-.05)&(w1>-.05)&(w2>-.05); q=w0[...,None]*p[0]+w1[...,None]*p[1]+w2[...,None]*p[2]
            P[y0:y1+1,x0:x1+1][m]=q[m]
    return P
import os
_c=C.SCR+'/posmap.npy'
if not os.path.exists(_c): np.save(_c,posmap())
P=np.load(_c); OK=~np.isnan(P[...,0]); P=np.nan_to_num(P,nan=-99)
R=np.random.default_rng(5)
def noise(s): 
    a=Image.fromarray(R.random((max(2,N//s),)*2).astype('f')).resize((N,N),Image.BICUBIC); return np.asarray(a)
def fbm(s): return (noise(s)+noise(s//2)*.5+noise(max(1,s//4))*.25)/1.75
def blur(m,r): return np.asarray(Image.fromarray((np.clip(m,0,1)*255).astype('u1')).filter(ImageFilter.GaussianBlur(r)))/255.
eye=C.BV[C.JVI('joint-l-eye')].mean(0); mouth=C.BV[C.JVI('joint-mouth')].mean(0) if 'joint-mouth' in C.JV else eye+np.array([-eye[0],-.62,.25])
jaw=C.BV[C.JVI('joint-jaw')].mean(0) if 'joint-jaw' in C.JV else mouth
lips=np.asarray(Image.open(C.MP+'/textures/mpfb_lips.jpg').convert('L').resize((N,N)))/255.
head=P[...,1]>14.2 if C.BV[C.HEADV,1].max()>14 else P[...,1]>C.BV[C.JVI('joint-neck'),1].mean()+.1
X,Y,Z=np.abs(P[...,0]),P[...,1],P[...,2]
ss=lambda a,b,x: np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
lipy=(P[...,1][(lips>.5)&head].mean()) if ((lips>.5)&head).any() else eye[1]-.65
lipz=(P[...,2][(lips>.5)&head].mean()) if ((lips>.5)&head).any() else eye[2]+.2
F=lambda *a: None
chin=lipy-.38
# beard field
back=eye[2]-.95
line=lipy+.02+ss(.35,.75,X)*.42                 # upper cheek line rises toward sideburns
beard=ss(.0,.16,line-Y)*ss(back-.05,back+.25,Z)*ss(chin-.75,chin-.35,Y)*head
stache=ss(.02,.07,Y-lipy+ss(.18,.45,X)*.16)*(1-ss(.18,.27,Y-lipy+ss(.18,.45,X)*.16))*(1-ss(.36,.50,X))*(Z>eye[2]-.25)*head
goat=(1-ss(.2,.3,X))*(1-ss(-.06,-.02,Y-lipy))*(Y>chin-.2)*(Z>eye[2]-.2)*head
lipm=blur(lips,3)
scalp=head*ss(.35,.7,Y-eye[1]-ss(.0,1.6,eye[2]-Z)*-.8)
def paint(c,im):
    A=np.asarray(im.convert('RGB').resize((N,N),Image.LANCZOS))/255.; A=A.copy(); g=c.get('grey',0); hair=np.array(c['tex']['hair'])*.45
    A[int(N*.735):,int(N*.955):]=A[10,10]   # watermark strip lies outside UV islands
    f=fbm(4); st=noise(1); pores=noise(2)
    def blend(m,col,k=1): 
        nonlocal A; m=np.clip(m*k,0,1)[...,None]; A=A*(1-m)+np.asarray(col)*m
    A*=(1+(pores-.5)*.05*OK)[...,None]
    b=c.get('beard',0)
    if b:
        m=np.maximum(np.maximum(beard,stache),goat)*(1-lipm); dens=np.clip(b*.62,0,.96); strand=ss(.42-.35*dens,.75,f*.55+st*.6)
        blend(blur(m,3),hair*1.25+.05,.45*min(1,b)); blend(m*strand,hair,dens)
        if g: blend(m*(st>.6),(.62,.6,.57),.7)
    if c.get('stache'): m=stache*(1-lipm); blend(m*ss(.1,.6,st*.6+f*.6),hair,.95*c['stache'])
    if c.get('shave'): m=np.maximum(beard,stache)*(1-lipm)+scalp; blend(m*ss(.3,.8,st),(.22,.2,.2),.38*c['shave'])
    if c.get('soot'): blend(ss(.40,.80,fbm(90))*ss(.2,.7,f)*head*(1-lipm),(.13,.11,.10),.42)
    if c.get('scar'):
        t=(P[...,0]-.28)*.9+(Y-(lipy+.42))*.35; L=ss(.035,.0,np.abs(t+.02*np.sin(Y*30)))*(np.abs(Y-(lipy+.30))<.20)*(P[...,0]>0)*(Z>eye[2]-.4)*head; blend(blur(L,2),(.60,.34,.30),.7)
    if c.get('makeup'):
        k=c['makeup']; blend(lipm*head,(.42,.03,.06),.75*k)
        e=ss(.26,.10,np.hypot(X-abs(eye[0]),(Y-eye[1]-.05)*1.5))*(Z>eye[2]-.4)*head; blend(e,(.13,.09,.12),.5*k); blend(ss(.3,.05,np.hypot(X-.55,Y-eye[1]+.38))*head*(Z>eye[2]-.8),(.75,.3,.3),.18*k)
    if c.get('frost'): blend(np.maximum(beard,stache)*(1-lipm)*ss(.55,.8,f),(.85,.9,.95),.75)
    if c.get('pale'): L=A.mean(2,keepdims=True); A=A*.35+(L*np.array([.95,.98,1.03]))*.62
    if c.get('creature'):
        L=A.mean(2,keepdims=True); cr=ss(.03,.0,np.abs(fbm(48)-.5)); A=L**1.6*np.array([.42,.44,.47]); blend(cr*OK,(.03,.03,.04),.8); blend(lipm*head,(.02,.02,.02),.9)
    # cold: nose, cheeks, ears
    if not c.get('pale') and not c.get('creature'):
        cold=(ss(.35,.05,np.hypot(P[...,0],(Y-(lipy+.33))))*(Z>eye[2]))+ss(.35,.05,np.hypot(X-.45,Y-eye[1]+.35))*(Z>eye[2]-.7)*.6
        blend(np.clip(cold,0,1)*head*(1-lipm),(.72,.28,.24),.20)
    return Image.fromarray((np.clip(A,0,1)*255).astype('u1'))
def signmask():
    """R: frost-black fingertips  G: neck seam  B: dead veins around eyes/temples"""
    tips=np.zeros((N,N))
    for sd in 'lr':
        for f in('thumb','index','middle','ring','pinky'):
            ks=[k for k in C.RIG if k.startswith(f+'_0') and k.endswith('_'+sd)]; k=sorted(ks)[-1]
            h=C.joint(C.BV,C.RIG[k]['head']); t=C.joint(C.BV,C.RIG[k]['tail']); d=np.linalg.norm(P-t,axis=2); L=np.linalg.norm(t-h)
            tips=np.maximum(tips,1-ss(L*.75,L*1.9,d))
    tips*=.75+.25*fbm(16)*1.4
    ny=C.BV[C.JVI('joint-neck'),1].mean()+.42; nz=C.BV[C.JVI('joint-neck'),2].mean(); lineY=ny+(Z-nz)*.18+.018*np.sin(np.arctan2(P[...,0],Z-nz)*9)
    d=np.abs(Y-lineY); ang=np.arctan2(P[...,0],Z-nz); near=(np.hypot(P[...,0],Z-nz)<1.1)&(Y>ny-.6)&(Y<ny+.8)&(np.abs(P[...,0])<1.0)
    seam=np.maximum(ss(.045,.012,d),ss(.12,.09,d)*(np.abs((ang*11/np.pi*2)%1-.5)<.16))*near; seam=np.maximum(seam,ss(.22,.0,d)*near*.35)
    v=ss(.030,.0,np.abs(fbm(40)-.5))*.9+ss(.02,.0,np.abs(fbm(22)-.47))*.6
    r=ss(.75,.12,np.hypot(X-abs(eye[0])-.1,(Y-eye[1])*1.2))*(Z>eye[2]-.8)*head
    veins=np.clip(v*r+ss(.33,.12,np.hypot(X-abs(eye[0]),(Y-eye[1])*1.3))*head*(Z>eye[2]-.4)*.5,0,1)
    return Image.fromarray((np.clip(np.stack([tips,seam,veins],2),0,1)*255).astype('u1')).filter(ImageFilter.GaussianBlur(1)).resize((1024,1024),Image.LANCZOS)
if __name__=='__main__':
    from cast import CAST; import sys
    o=C.SCR+'/skintest'; os.makedirs(o,exist_ok=True); signmask().save(o+'/signs.png')
    W=[]
    for k in('riza','bekir','suleyman','nazli','cevat','sayan'):
        W.append(paint(CAST[k],Image.open(f"{C.AR}/textures/skin_{CAST[k]['skin']}{'_bare' if CAST[k].get('hat') or 0 else ''}.jpg")).crop((1280,340,2048,1780)).resize((384,720)))
    W.append(Image.open(o+'/signs.png').resize((720,720))); S=Image.new('RGB',(sum(i.width for i in W),720)); x=0
    for i in W: S.paste(i,(x,0)); x+=i.width
    S.save(C.SCR+'/s3.jpg')
