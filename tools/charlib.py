"""Builds rigged, clothed, morphable people from CC0 MakeHuman data (numpy + bpy)."""
import json, gzip, struct, os, functools
import numpy as np
SCR=os.environ.get('ESIK_SRC','/tmp/claude-0/s/204499687793/scratchpad')
MH='/home/user/makehumancommunity/makehuman/makehuman/data'
MP='/home/user/makehumancommunity/mpfb2/src/mpfb/data'
AR=SCR+'/npm/ara3d-data/package/assets'

def load_base():
    V=[];VT=[];F=[];FT=[];G=[];g='';
    for l in open(MH+'/3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': V.append([float(x) for x in p[1:4]])
        elif p[0]=='vt': VT.append([float(x) for x in p[1:3]])
        elif p[0]=='g': g=p[1]
        elif p[0]=='f':
            a=[q.split('/') for q in p[1:]]
            F.append([int(q[0])-1 for q in a]); FT.append([int(q[1])-1 if len(q)>1 and q[1] else 0 for q in a]); G.append(g)
    return np.array(V),np.array(VT),F,FT,G
BV,BVT,BF,BFT,BG=load_base()
NV=len(BV)

@functools.lru_cache(None)
def target(name):
    p=f'{MH}/targets/{name}.target'
    d=np.zeros((NV,3))
    for l in open(p):
        if l[0]=='#': continue
        q=l.split()
        if len(q)==4:
            i=int(q[0])
            if i<NV: d[i]=[float(x) for x in q[1:]]
    return d

def pack(path):
    b=gzip.decompress(open(path,'rb').read()); n=struct.unpack('<I',b[4:8])[0]
    h=json.loads(b[8:8+n]); o=8+n
    if o%4: o+=4-o%4
    r={}
    for a in h['arrays']:
        t={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2'}[a['type']]
        r[a['name']]=np.frombuffer(b,t,a['length'],o+a['offset']).copy()
    return h['meta'],r

class Proxy:
    def __init__(s,name):
        s.meta,r=pack(f'{AR}/proxies/{name}.pack')
        s.refs=r['refs'].reshape(-1,3).astype(int); s.w=r['weights'].reshape(-1,3); s.off=r['offsets'].reshape(-1,3)
        s.uv=r['uvs'].reshape(-1,2); s.delete=r['deleteVerts'].astype(int)
        s.F=[];s.FT=[];k=0
        for n in map(int,r["faceSizes"]):
            f=[int(x) for x in r['faceVerts'][k:k+n]]; t=[int(x) for x in r['faceUVs'][k:k+n]]
            if n==4 and f[3]==f[0]: f=f[:3];t=t[:3]
            s.F.append(f); s.FT.append(t); k+=n
    def fit(s,V):
        sc=[abs(V[int(a)][i]-V[int(b)][i])/d for i,(a,b,d) in enumerate(s.meta['scale'])]
        return np.einsum('ij,ijk->ik',s.w,V[s.refs])+s.off*np.array(sc)
    def weights(s,W):
        r=np.einsum('ij,ijk->ik',np.clip(s.w,0,None),W[s.refs]); t=r.sum(1,keepdims=True); t[t==0]=1; return r/t

RIG=json.load(open(MP+'/rigs/standard/rig.game_engine.json'))
_w=json.load(open(MP+'/rigs/standard/weights.game_engine.json'))['weights']
BONES=list(RIG)
W0=np.zeros((NV,len(BONES)))
for i,b in enumerate(BONES):
    if b=='Root': continue
    for v,w in _w.get(b,[]):
        if v<NV: W0[v,i]=w
s=W0.sum(1,keepdims=True); s[s==0]=1; W0/=s
JV={}
for f,g in zip(BF,BG):
    if g.startswith('joint'): JV.setdefault(g,set()).update(f)

def joint(V,st):
    if st['strategy']=='CUBE': return V[list(JV[st['cube_name']])].mean(0)
    if st['strategy']=='VERTEX': return V[st['vertex_index']]
    if st['strategy']=='MEAN': return V[st['vertex_indices']].mean(0)
    raise Exception(st)

def body_shape(c):
    """c: gender 0f..1m, age 0 young..1 old, race dict, muscle/weight -1..1, height -1..1, mods {target:w}"""
    V=BV.copy(); g='male' if c['male'] else 'female'
    for race,rw in c.get('race',{'caucasian':1}).items():
        for a,aw in(('young',1-c['age']),('old',c['age'])):
            if rw*aw: V+=target(f'macrodetails/{race}-{g}-{a}')*rw*aw
    mu,we=c.get('muscle',0),c.get('weight',0)
    M=[('minmuscle',max(-mu,0)),('averagemuscle',1-abs(mu)),('maxmuscle',max(mu,0))]
    Wt=[('minweight',max(-we,0)),('averageweight',1-abs(we)),('maxweight',max(we,0))]
    h=c.get('height',0)
    for a,aw in(('young',1-c['age']),('old',c['age'])):
        for m,mw in M:
            for w,ww in Wt:
                k=aw*mw*ww
                if k<=0: continue
                V+=target(f'macrodetails/universal-{g}-{a}-{m}-{w}')*k
                if h: V+=target(f'macrodetails/height/{g}-{a}-{m}-{w}-{"max" if h>0 else "min"}height')*k*abs(h)
    for t,w in c.get('mods',{}).items():
        if t.startswith('*'):
            for sd in 'lr':
                a,b=t[1:].split('/'); V+=target(f'{a}/{sd}-{b}')*w
        else: V+=target(t)*w
    V[:,1]-=V[[i for f,g in zip(BF,BG) if g=='body' for i in f],1].min()
    return V

U='expression/units/caucasian/'
MORPHS={
 'blink':{U+'eye-left-closure':1,U+'eye-right-closure':1},
 'open':{U+'mouth-open':.9},
 'teeth':{U+'mouth-open':.28,U+'mouth-retraction':.55,U+'mouth-parling':.7,U+'mouth-upward-retraction':.75,U+'mouth-depression':.35},
 'smile':{U+'mouth-corner-puller':1.0,U+'mouth-retraction':.35,U+'eye-left-slit':.12,U+'eye-right-slit':.12},
 'angry':{U+'eyebrows-left-down':1,U+'eyebrows-right-down':1,U+'mouth-compression':.4,U+'nose-left-elevation':.3,U+'nose-right-elevation':.3},
 'fear':{U+'eyebrows-left-inner-up':1,U+'eyebrows-right-inner-up':1,U+'eye-left-opened-up':.7,U+'eye-right-opened-up':.7,U+'mouth-depression':.3},
 'wide':{U+'eye-left-opened-up':1.3,U+'eye-right-opened-up':1.3},
}
def morph_delta(n): return sum(target(t)*w for t,w in MORPHS[n].items())

def normals(V,F):
    N=np.zeros_like(V)
    for f in F:
        n=np.cross(V[f[1]]-V[f[0]],V[f[2]]-V[f[0]])
        if len(f)==4: n=n+np.cross(V[f[2]]-V[f[0]],V[f[3]]-V[f[0]])
        for i in f: N[i]+=n
    l=np.linalg.norm(N,axis=1,keepdims=True); l[l==0]=1; return N/l

def smooth(V,F,it,keep=None,lam=.5):
    n=len(V); E=set()
    for f in F:
        for i in range(len(f)): a,b=f[i],f[(i+1)%len(f)]; E.add((min(a,b),max(a,b)))
    E=np.array(sorted(E)); deg=np.bincount(E.ravel(),minlength=n).astype(float); deg[deg==0]=1
    for _ in range(it):
        S=np.zeros_like(V); np.add.at(S,E[:,0],V[E[:,1]]); np.add.at(S,E[:,1],V[E[:,0]])
        D=(S/deg[:,None]-V)*lam
        if keep is not None: D*=1-keep[:,None]
        V=V+D
    return V

class Part:
    def __init__(s,mat,V,F,UV,FT,W,morph=None): s.mat,s.V,s.F,s.UV,s.FT,s.W=mat,V,F,UV,FT,W; s.morph=morph or {}

def submesh(F,FT):
    m={};R=[]
    for f in F: R.append([m.setdefault(i,len(m)) for i in f])
    t={};RT=[]
    for f in FT: RT.append([t.setdefault(i,len(t)) for i in f])
    return list(m),R,list(t),RT

BI={b:i for i,b in enumerate(BONES)}
def bw(names): return W0[:,[BI[b] for b in names]].sum(1)
TIGHTS=[f for f,g in zip(BF,BG) if g=='helper-tights']
SKIRT=[f for f,g in zip(BF,BG) if g=='helper-skirt']
BODY=[(f,t) for f,t,g in zip(BF,BFT,BG) if g=='body']

def cyl_uv(P,F,W,tile):
    """metric cylindrical unwrap, arms around their own axis"""
    UV=[];FT=[]
    arm={sd:W[:,[BI[f'{b}_{sd}'] for b in('upperarm','lowerarm','hand')]].sum(1) for sd in 'lr'}
    ax={}
    for sd in 'lr':
        m=arm[sd]>.6
        if m.sum()>8:
            c=P[m].mean(0); u,_,vt=np.linalg.svd(P[m]-c,full_matrices=False); d=vt[0]; d=d*(-1 if d[1]>0 else 1)
            a=np.cross(d,[0,0,1.]); a/=np.linalg.norm(a); ax[sd]=(c,d,a,np.cross(d,a))
    c0=P.mean(0)
    for f in F:
        q=P[f]; done=False
        for sd in ax:
            if arm[sd][f].mean()>.55:
                c,d,a,b=ax[sd]; r=q-c; th=np.unwrap(np.arctan2(r@b,r@a)); u=th*.6; v=-(r@d); done=True; break
        if not done:
            r=q-c0; th=np.unwrap(np.arctan2(r[:,0],r[:,2]-0)); u=th*1.55; v=r[:,1]
        k=len(UV); UV+=[[u[i]/tile,v[i]/tile] for i in range(len(f))]; FT.append(list(range(k,k+len(f))))
    return np.array(UV),FT

def coat(V,thick=.22,length=0.0,mat='coat',tile=3.0,collar=.9,sleeve=.97,flare=.35,puff=0):
    """winter coat from the smooth 'tights' helper. length: 0 hip, 1 knee. units decimetres"""
    pel=V[:,1][JVI('joint-pelvis')].mean(); knee=V[:,1][JVI('joint-l-knee')].mean(); neck=V[:,1][JVI('joint-neck')].mean()
    hem=pel-.9+ (knee-pel+.5)*length
    hand=bw(['hand_l','hand_r'])+sum(bw([f'{f}_0{k}_{sd}' for k in(1,2,3) if f'{f}_0{k}_{sd}' in BI]) for f in('thumb','index','middle','ring','pinky') for sd in 'lr')
    head=bw(['head'])
    leg=bw(['thigh_l','thigh_r','calf_l','calf_r'])
    use=[]
    for f in TIGHTS:
        c=V[f].mean(0)
        if hand[f].mean()>.5 or c[1]>neck+.25 or c[1]<pel-.25: continue
        use.append(f)
    ids,F,_,_=submesh(use,use); P=V[ids]; W=W0[ids].copy()
    P=smooth(P,F,6); N=normals(P,F); P=P+N*thick
    if puff: # quilted puffer rings
        t=P[:,1]; armw=W[:,[BI[b] for b in('upperarm_l','lowerarm_l','upperarm_r','lowerarm_r')]].sum(1)
        P=P+N*(puff*np.abs(np.sin(t*np.pi/.62))*(armw<.5))[:,None]
    # boundary loops
    loops=boundary(F)
    UVm=None
    P=list(map(np.array,P)); W=list(W)
    for L in loops:
        q=np.array([P[i] for i in L]); cy=q[:,1].mean(); ctr=q.mean(0)
        if len(L)>=24 and cy<pel+.6 and abs(ctr[0])<.6:   # hem → extend down
            nb=set(L); 
            for i in L: P[i]=np.array([P[i][0],cy,P[i][2]])
            q[:,1]=cy; ctr=q.mean(0); ctr[2]=(q[:,2].max()+q[:,2].min())/2; steps=max(3,int((cy-hem)/.45)); prev=L; r0=q-ctr
            # legs may make this a figure-8; use convex-ish ellipse
            ang=np.arctan2(r0[:,0],r0[:,2]); rad=np.hypot(r0[:,0],r0[:,2]); rx=np.abs(r0[:,0]).max(); rz=np.abs(r0[:,2]).max()
            for s in range(1,steps+1):
                k=s/steps; y=cy+(hem-cy)*k; fl=1+flare*.35*k; new=[]
                for j,i in enumerate(L):
                    e=np.array([np.sin(ang[j]),0,np.cos(ang[j])])/np.hypot(np.sin(ang[j])/rx,np.cos(ang[j])/rz)*fl
                    fold=1+.035*k*np.sin(ang[j]*7+1.3)
                    b=np.array([ctr[0],y,ctr[2]])+(e*min(1,k*2.0)+np.array([r0[j,0],0,r0[j,2]])*(1-min(1,k*2.0)))*fold
                    P.append(b); w=np.zeros(len(BONES)); t=min(1,max(0,(pel+.1-y)/1.5))*.94; lr=1/(1+np.exp(-b[0]*2.4)); kn=min(1,max(0,(knee+.5-y)/1.0))
                    w[BI['pelvis']]=1-t; w[BI['thigh_l']]=t*lr*(1-kn); w[BI['thigh_r']]=t*(1-lr)*(1-kn); w[BI['calf_l']]=t*lr*kn; w[BI['calf_r']]=t*(1-lr)*kn; W.append(w); new.append(len(P)-1)
                F+=[[new[j],new[(j+1)%len(L)],prev[(j+1)%len(L)],prev[j]] for j in range(len(L))]; prev=new
            fold_in(P,W,F,prev,.14,[0,.03,0])
        elif cy>neck-1.2 and abs(ctr[0])<.6 and collar:   # collar: up, out, down
            prev=L
            for up,out in((.35,.10),(.75,.16),(.80,.30),(.30,.46),(.02,.52)):
                new=[]
                for j,i in enumerate(L):
                    d=q[j]-ctr; d[1]=0; d/=np.linalg.norm(d)+1e-9; front=max(0,d[2])**3
                    P.append(q[j]+d*out*collar+np.array([0,(up*collar)*(1-.55*front),0])); W.append(W[i]); new.append(len(P)-1)
                F+=[[prev[j],prev[(j+1)%len(L)],new[(j+1)%len(L)],new[j]] for j in range(len(L))]; prev=new
        else: fold_in(P,W,F,L,.12,[0,0,0])
    P=np.array(P); W=np.array(W); F=fix(P,F)
    UV,FT=cyl_uv(P,F,W,tile)
    hide=set()
    tor=(1-hand-head-W0[:,[BI[b] for b in('calf_l','calf_r','foot_l','foot_r','ball_l','ball_r')]].sum(1))
    y=V[:,1]; hidden=(hand<.35)&(y<neck-.25)&(y>max(hem+.35,pel-1.0 if length<.2 else hem+.35))
    # wrist/forearm cutoff keep last bit of sleeve under coat hidden
    p=Part(mat,P,F,UV,FT,W); p.hide=np.where(hidden)[0]; p.neck=neck; p.hem=hem; p.sel=np.array([a for a in range(len(P))]); return p

def trim(p,style='zip'):
    """front placket, buttons/zip and pocket flaps laid on the coat surface"""
    P,W=p.V,p.W; arm=W[:,[BI[b+sd] for b in('upperarm_','lowerarm_','hand_') for sd in 'lr']].sum(1); body=np.where(arm<.3)[0]
    def surf(x,y):
        d=(P[body,0]-x)**2+((P[body,1]-y)*.8)**2; fr=P[body,2]>P[body,2].mean()-.1; d=np.where(fr,d,1e9); k=np.argsort(d)[:5]; w=1/(d[k]+.004); w/=w.sum()
        return (P[body[k],2]*w).sum(),(W[body[k]]*w[:,None]).sum(0)
    ys=np.linspace(p.neck-.28,p.hem+.02,26); z=np.array([surf(.0,y)[0] for y in ys]); z=np.convolve(np.pad(z,2,'edge'),np.ones(5)/5,'valid'); WW=[surf(.0,y)[1] for y in ys]
    out=[]; PP=[];UV=[];Wt=[];F=[]; hw=.055 if style=='zip' else .24; off=.03 if style=='zip' else 0
    for i,y in enumerate(ys):
        for x,dz in((-hw+off,-.03),(-hw+off,.05),(hw+off,.05),(hw+off,-.03)): PP.append([x,y,z[i]+dz]); UV.append([x*1.3,y*.4]); Wt.append(WW[i])
    for i in range(len(ys)-1):
        for j in range(3): a=i*4+j; F.append([a,a+4,a+5,a+1])
    out.append(Part('metal' if style=='zip' else p.mat,np.array(PP),F,np.array(UV),F,np.array(Wt)))
    def disc(c,r,w,n=10):
        P_=[[c[0]+np.cos(t)*r,c[1]+np.sin(t)*r,c[2]] for t in np.linspace(0,TAU,n,endpoint=False)]+[[c[0]+np.cos(t)*r*.7,c[1]+np.sin(t)*r*.7,c[2]+.035] for t in np.linspace(0,TAU,n,endpoint=False)]+[[c[0],c[1],c[2]+.025]]
        F_=[[i,(i+1)%n,n+(i+1)%n,n+i] for i in range(n)]+[[n+i,n+(i+1)%n,2*n] for i in range(n)]
        return Part('metal',np.array(P_),F_,np.array(P_)[:,:2],F_,np.repeat(w[None],len(P_),0))
    TAU=2*np.pi
    if style!='zip':
        for k in np.arange(1,len(ys)-4,4 if style=='button' else 5): out.append(disc([.12,ys[k],z[k]+.055],.065,WW[k]))
    py=ys[0]+(p.hem-ys[0])*(.72 if p.hem>7.4 else .52)
    for sx in(-1,1):
        x0,x1=.42*sx,1.02*sx; Q=[];U_=[];w_=[]
        for y,o in((py+.10,.0),(py+.09,.07),(py-.17,.08),(py-.19,.0)):
            for t in np.linspace(0,1,5): x=x0+(x1-x0)*t; zz,ww=surf(x,y); Q.append([x,y,zz+o]);U_.append([x*.35,y*.35]);w_.append(ww)
        FF=[]
        for i in range(3):
            for j in range(4): a=i*5+j; FF.append([a,a+5,a+6,a+1] if sx>0 else [a,a+1,a+6,a+5])
        out.append(Part(p.mat,np.array(Q),FF,np.array(U_),FF,np.array(w_)))
    return out

def JVI(n): return list(JV[n])
def fix(P,F): return F
def boundary(F):
    E={}
    for f in F:
        for i in range(len(f)): E[(f[i],f[(i+1)%len(f)])]=1
    nx={b:a for (a,b) in E if (b,a) not in E}
    out=[];seen=set()
    for s in list(nx):
        if s in seen: continue
        L=[];c=s
        while c in nx and c not in seen: L.append(c);seen.add(c);c=nx[c]
        if len(L)>5: out.append(L[::-1])
    return out
def fold_in(P,W,F,L,d,up):
    q=np.array([P[i] for i in L]); c=q.mean(0); new=[]
    for j,i in enumerate(L):
        v=c-q[j]; v/=np.linalg.norm(v)+1e-9; P.append(q[j]+v*d+np.array(up)); W.append(W[i]); new.append(len(P)-1)
    F+=[[L[j],L[(j+1)%len(L)],new[(j+1)%len(L)],new[j]] for j in range(len(L))]

def ring(center_fn,n,m,mat,W,tile,twist=0):
    P=[];UV=[];F=[]
    for i in range(n+1):
        for j in range(m+1): P.append(center_fn(i/n,j/m)); UV.append([i/n*tile[0],j/m*tile[1]])
    for i in range(n):
        for j in range(m): a=i*(m+1)+j; F.append([a+m+1,a+m+2,a+1,a])
    P=np.array(P); return Part(mat,P,F,np.array(UV),F,np.repeat(W[None],len(P),0))
def onehot(d):
    w=np.zeros(len(BONES))
    for k,v in d.items(): w[BI[k]]=v
    return w

HEADV=np.array(sorted({i for f,_ in BODY for i in f}))
def neck_frame(V):
    y=V[JVI('joint-neck'),1].mean()+.32; m=HEADV[(np.abs(V[HEADV,1]-y)<.16)&(W0[HEADV][:,[BI['neck_01'],BI['head'],BI['spine_03']]].sum(1)>.8)]
    q=V[m]; c=np.array([0,y,(q[:,2].max()+q[:,2].min())/2]); return c,np.abs(q[:,0]).max(),(q[:,2].max()-q[:,2].min())/2
def scarf(V,mat='scarf',size=1.0,seed=0):
    c,rx,rz=neck_frame(V); out=[]
    r=np.random.default_rng(seed); W=onehot({'neck_01':.65,'spine_03':.35})
    def f(u,v,k,dy,rad):
        a=u*2*np.pi; b=v*2*np.pi; wob=.05*np.sin(a*5+k)+.03*np.sin(b*4+a*3+k)
        R=rad*(1+wob); ex=.10+R*.8
        o=np.array([np.sin(a)*(rx+ex),0,np.cos(a)*(rz+ex)]); d=np.array([np.sin(a),0,np.cos(a)])
        return c+o+d*np.cos(b)*R*.75+np.array([0,dy+np.sin(b)*R*1.25-.22*max(0,np.cos(a))-.10+.05*np.sin(a*2+k),0])
    out.append(ring(lambda u,v:f(u,v,0,-.12,.30*size),28,10,mat,W,(5,1)))
    out.append(ring(lambda u,v:f(u,v,2,.24,.25*size),28,10,mat,W,(5,1)))
    # hanging tail
    x0=.35; z0=c[2]+rz+.34; W2=onehot({'spine_03':1})
    chest=[]
    def tail(u,v):
        y=c[1]-.35-u*2.3; near=HEADV[(np.abs(V[HEADV,1]-y)<.35)&(np.abs(V[HEADV,0]-x0)<.5)]
        z=V[near,2].max() if len(near) else z0; b=v*2*np.pi
        return np.array([x0+.05*np.sin(u*5)+np.cos(b)*.36*size,y,max(z+.42,z0-.05)+np.sin(b)*.07+.03*np.sin(b*3+u*9)])
    out.append(ring(tail,10,10,mat,W2,(2.2,1))); return out

def head_shell(V,sel,thick,it,mat,tile=1.6,W=None,push=None):
    use=[f for f,_ in BODY if all(sel[i] for i in f)]
    ids,F,_,_=submesh(use,use); P0=V[ids]; P=smooth(P0,F,it); N=normals(P,F); d=((P0-P)*N).sum(1)
    d=smooth(np.stack([np.maximum(d,0)]*3,1),F,3)[:,:1]; P=P+N*(d+thick)
    if push is not None: P=push(P,N)
    P=list(P);WW=[W0[i] for i in ids]
    for L in boundary(F): fold_in(P,WW,F,L,.10,[0,0,0])
    P=np.array(P);WW=np.array(WW); c=P.mean(0); UV=[];FT=[]
    for f in F:
        r=P[f]-c; th=np.unwrap(np.arctan2(r[:,0],r[:,2])); k=len(UV); UV+=[[th[i]*1.0/tile,r[i,1]/tile] for i in range(len(f))]; FT.append(list(range(k,k+len(f))))
    return Part(mat,P,F,np.array(UV),FT,WW)
def headinfo(V):
    h=HEADV[W0[HEADV,BI['head']]>.5]; eye=V[JVI('joint-l-eye')].mean(0); top=V[h,1].max(); return h,eye,top
def beanie(V,mat='hat',cuff=True):
    h,eye,top=headinfo(V); sel=np.zeros(NV,bool)
    zc=V[h,2].mean(); line=lambda p: eye[1]+.52-(eye[2]-p[...,2])*.20
    sel[h]=V[h,1]>line(V[h])
    ear=(np.abs(V[:,0])>np.abs(V[h,0]).max()*.93)&(V[:,1]<eye[1]+.35); sel&=~ear
    def push(P,N):
        k=np.clip((P[:,1]-(top-.7))/.7,0,1); return P+np.stack([0*k,k**1.6*.32,-k*.10],1)
    p=head_shell(V,sel,.13,14,mat,push=push); out=[p]
    if cuff:
        c=np.array([0,0,(V[h,2].max()+V[h,2].min())/2]); hv=V[h]; q=hv[(np.abs(hv[:,1]-line(hv)-.08)<.13)&(np.abs(hv[:,0])<np.abs(hv[:,0]).max()*.93)]
        rx=np.abs(q[:,0]).max(); rz=(q[:,2].max()-q[:,2].min())/2; cz=(q[:,2].max()+q[:,2].min())/2
        def f(u,v):
            a=u*2*np.pi;b=v*2*np.pi; x=np.sin(a)*(rx+.16+.055*np.cos(b)); z=cz+np.cos(a)*(rz+.16+.055*np.cos(b)); y=eye[1]+.60-(eye[2]-z)*.20+.24*np.sin(b)
            return np.array([x,y,z])
        out.append(ring(f,32,8,mat,onehot({'head':1}),(4.4,.5)))
    return out
def under_hat(V):
    h,eye,top=headinfo(V); return lambda p: p[1]<eye[1]+.40-(eye[2]-p[2])*.22 and p[2]<eye[2]-.55
def headscarf(V,mat='scarf'):
    h=HEADV[(W0[HEADV][:,[BI['head'],BI['neck_01']]].sum(1)>.55)]; _,eye,top=headinfo(V); sel=np.zeros(NV,bool); sel[h]=True
    dy=V[:,1]-(eye[1]-.25); face=((np.abs(V[:,0])/.60)**2+(dy/np.where(dy>0,.66,.92))**2<1)&(V[:,2]>eye[2]-1.0); sel&=~face
    # no ears poking through: heavy smoothing then offset
    def push(P,N):
        k=np.clip((eye[1]-.9-P[:,1])/.9,0,1); back=np.clip(-(P[:,2]-eye[2]+.7),0,1)
        d=P-np.array([0,0,eye[2]-.75]); d[:,1]=0; return P+d*(k*.33)[:,None]+N*(.02*np.sin(P[:,0]*9+P[:,1]*6))[:,None]
    p=head_shell(V,sel,.13,26,mat,tile=2.2,push=push); return [p]

def make(c):
    V=body_shape(c); parts=[]; hide=set(); D={m:morph_delta(m) for m in MORPHS}
    def proxy(name,mat,face=False,push=0,delete=True,keep=None):
        p=Proxy(name); P=p.fit(V); F=p.F
        if push: P=P+normals(P,F)*push
        mo={}
        if face:
            for m in MORPHS:
                d=p.fit(V+D[m])-p.fit(V)
                if np.abs(d).max()>1e-3: mo[m]=d
        parts.append(Part(mat,P,F,p.uv,p.FT,p.weights(W0),mo)); parts[-1].face=face
        if keep:
            q=parts[-1]; k=[i for i,f in enumerate(F) if keep(P[f].mean(0))]; q.F=[F[i] for i in k]; q.FT=[p.FT[i] for i in k]
        if delete: hide.update(p.delete.tolist())
        return parts[-1]
    if c.get('outfit'): proxy('outfit_'+c['outfit'],'outfit',keep=c.get('outfit_keep'))
    if c.get('shoes'): proxy('shoes_'+c['shoes'],'shoes')
    if c.get('coat') is not None:
        k=dict(c['coat']); st=k.pop('trim','zip'); p=coat(V,**k); parts.append(p); hide.update(p.hide.tolist())
        if st: parts+=trim(p,st)
    if c.get('skirt'):
        p=coat(V,mat='skirt',thick=.09,length=c['skirt'],collar=0,flare=.55); parts.append(p); hide.update(p.hide.tolist())
    if c.get('hair'): proxy('hair_'+c['hair'],'hair',push=c.get('hairpush',0),keep=under_hat(V) if c.get('hat') in('beanie','fedora01') else None)
    if c.get('hat')=='beanie': parts+=beanie(V)
    elif c.get('hat')=='headscarf': parts+=headscarf(V,'hat')+scarf(V,'hat',size=.62,seed=3)[:2]
    elif c.get('hat'): proxy('hat_'+c['hat'],'hat',push=.04)
    if c.get('scarf'): parts+=scarf(V)
    # strip under-layers that the coat or skirt covers
    outer=[p for p in parts if hasattr(p,'hem')]
    if outer:
        nk=outer[0].neck; hem=min(p.hem for p in outer); hd=bw(['hand_l','hand_r'])
        wr={sd:V[JVI('joint-%s-hand'%sd)].mean(0) for sd in 'lr'}
        for p in parts:
            if p.mat!='outfit': continue
            keep=[]
            for f in p.F:
                c_=p.V[f].mean(0); arm_=p.W[f][:,[BI[b+q] for b in('lowerarm_','hand_') for q in 'lr']].sum(1).mean()>.5
                if arm_: ok=min(np.linalg.norm(c_-wr[q]) for q in wr)<.35
                else: ok=c_[1]<hem+.35 or c_[1]>nk-.15
                keep.append(ok)
            p.F=[f for f,k in zip(p.F,keep) if k]; p.FT=[f for f,k in zip(p.FT,keep) if k]
    # skin
    use=[(f,t) for f,t in BODY if not all(i in hide for i in f)]
    ids,F,tids,FT=submesh([f for f,_ in use],[t for _,t in use])
    sk=Part('skin',V[ids],F,BVT[tids],FT,W0[ids],{m:D[m][ids] for m in MORPHS}); sk.face=True; parts.append(sk)
    e=proxy('eyes_low-poly','eye',True); 
    for m in list(e.morph): del e.morph[m]
    proxy(c.get('teeth','teeth_teeth_base'),'teeth',True); proxy('tongue_tongue01','tongue',True)
    if c.get('brow',1): proxy('eyebrows_eyebrow%03d'%c.get('brow',1),'brow',True)
    proxy('eyelashes_eyelashes%02d'%c.get('lash',1),'lash',True)
    return V,parts
