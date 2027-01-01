"""All Türkiye roads -> projected, split at bridge/tunnel ranges, elevation-solved network (roads.npz)."""
import numpy as np, shapely, time, heapq, json
import pyarrow.parquet as pq, pyarrow.compute as pc, pyarrow as pa
from scipy import sparse
from scipy.sparse.linalg import cg
from common import *
t0=time.time()
def log(*a): print(round(time.time()-t0),*a,flush=True)
CL=['motorway','trunk','primary','secondary','tertiary','unclassified','residential','living_street','service','track','pedestrian']
SP=[130,110,82,70,50,50,50,20,20,30,10]
H=np.load(f'{W}/H.npy'); P=np.load(f'{W}/P.npy')
tab=pq.read_table(f'{W}/ov/segment.parquet',columns=['class','subclass','names','road_flags','level_rules','access_restrictions','speed_limits','routes','road_surface','geometry'],filters=[('subtype','=','road'),('class','in',CL[:9])])
sub=tab['subclass']; drop=pc.fill_null(pc.is_in(sub,pa.array(['parking_aisle','driveway','alley','drive_through','emergency_access'])),False)
tab=tab.filter(pc.invert(drop)); log('rows',len(tab))
g=shapely.from_wkb(np.array(tab['geometry'].to_pylist(),dtype=object))
n=shapely.get_num_points(g); ll=shapely.get_coordinates(g); del g
x,z=fwd(ll[:,0],ll[:,1]); off=np.r_[0,np.cumsum(n)]
mid=(off[:-1]+off[1:])//2
def inTR(a,b): return P[np.clip((b/64).astype(int),0,P.shape[0]-1),np.clip((a/64).astype(int),0,P.shape[1]-1)]>0
keep=inTR(x[mid],z[mid])|inTR(x[off[:-1]],z[off[:-1]])
idx=np.nonzero(keep)[0]; tab=tab.take(pa.array(idx)); log('TR rows',len(tab))
vk=np.repeat(keep,n); x=x[vk];z=z[vk]; n=n[keep]; off=np.r_[0,np.cumsum(n)]
cls=np.array([CL.index(c) for c in tab['class'].to_pylist()],np.uint8)
link=np.array([s=='link' for s in tab['subclass'].to_pylist()])
def ow(r):
    if not r: return 0
    for a in r:
        if a['access_type']=='denied' and a['when'] and a['between'] is None and not a['when']['mode'] and not a['when']['using']:
            if a['when']['heading']=='backward': return 1
            if a['when']['heading']=='forward': return 2
    return 0
onew=np.array([ow(r) for r in tab['access_restrictions'].to_pylist()],np.uint8); log('oneway',np.bincount(onew))
onew[(cls==0)&(onew==0)]=1
spd=np.array([SP[c] for c in cls],np.uint8)
spd[link&(cls<3)]=50
for i,r in enumerate(tab['speed_limits'].to_pylist()):
    if r and r[0]['max_speed']: spd[i]=min(140,r[0]['max_speed']['value'])
names=[]; nid={'':0}; nl=['']
for a,r in zip(tab['names'].to_pylist(),tab['routes'].to_pylist()):
    s=(a or {}).get('primary') or ''
    ref=''
    if r:
        rs=[q['ref'] for q in r if q['ref']]
        rs=sorted(set(rs),key=lambda q:(0 if q[0]=='O' else 1 if q[0]=='D' else 2 if q[0]=='E' else 3,len(q)))
        ref=rs[0] if rs else ''
    k=(ref+'|'+s) if ref or s else ''
    if k not in nid: nid[k]=len(nl); nl.append(k)
    names.append(nid[k])
names=np.array(names,np.int32); log('names',len(nl))
# --- split at partial bridge / tunnel / level ranges
segs_x=[];segs_z=[]; meta=[]
rf=tab['road_flags'].to_pylist(); lr=tab['level_rules'].to_pylist()
plain=np.ones(len(cls),bool); flag=np.zeros(len(cls),np.uint8); lev=np.zeros(len(cls),np.int8)
ex=[]
for i in range(len(cls)):
    f=rf[i]; l=lr[i]
    if not f and not l: continue
    cuts=set(); R=[]
    for q in f or []:
        v=(1 if 'is_bridge' in q['values'] else 0)|(2 if 'is_tunnel' in q['values'] or 'is_covered' in q['values'] and False else 0)
        if not v: continue
        b=q['between']
        if b is None: flag[i]|=v
        else: R.append((b[0],b[1],v,0)); cuts|=set(b)
    for q in l or []:
        b=q['between']
        if b is None: lev[i]=q['value']
        else: R.append((b[0],b[1],0,q['value'])); cuts|=set(b)
    cuts-={0.0,1.0}
    if not cuts:
        for a,b,v,le in R: flag[i]|=v; lev[i]=le or lev[i]
        continue
    plain[i]=False
    X=x[off[i]:off[i+1]];Zz=z[off[i]:off[i+1]]
    s=np.r_[0,np.cumsum(np.hypot(np.diff(X),np.diff(Zz)))]; L=s[-1]
    if L<1: continue
    c=[0]+sorted(cuts)+[1]
    for a,b in zip(c[:-1],c[1:]):
        if (b-a)*L<.3: continue
        m=(s>a*L+.05)&(s<b*L-.05); q=np.r_[a*L,s[m],b*L]
        h=(a+b)/2; v=flag[i]; le=lev[i]
        for A,B,vv,ll_ in R:
            if A<=h<=B: v|=vv; le=ll_ or le
        ex.append((i,np.interp(q,s,X),np.interp(q,s,Zz),v,le))
log('split segs',(~plain).sum(),len(ex))
vp=np.repeat(plain,n); src=np.r_[np.nonzero(plain)[0],np.array([e[0] for e in ex],int)]
x=np.r_[x[vp]]+0; z=z[vp]
x=np.concatenate([x]+[e[1] for e in ex]); z=np.concatenate([z]+[e[2] for e in ex])
n=np.r_[n[plain],np.array([len(e[1]) for e in ex],int)]
flag=np.r_[flag[plain],np.array([e[3] for e in ex],np.uint8)]; lev=np.r_[lev[plain],np.array([e[4] for e in ex],np.int8)]
cls,link,onew,spd,names=[a[src] for a in (cls,link,onew,spd,names)]
del tab,rf,lr,ex
# --- quantise 0.2 m, drop duplicates & nearly-collinear unshared vertices
Q=5
qx=np.rint(x*Q).astype(np.int64); qz=np.rint(z*Q).astype(np.int64); seg=np.repeat(np.arange(len(n)),n)
def rebuild(k):
    global qx,qz,seg
    qx=qx[k];qz=qz[k];seg=seg[k]
k=np.r_[True,~((np.diff(qx)==0)&(np.diff(qz)==0)&(np.diff(seg)==0))]; rebuild(k)
tol=np.where(cls>=5,.55,.3)
for it in range(9):
    key=qx*(1<<24)+qz; u,iv,ct=np.unique(key,return_inverse=True,return_counts=True)
    N=len(qx); e=np.r_[True,np.diff(seg)!=0]|np.r_[np.diff(seg)!=0,True]
    a=np.r_[0,np.arange(N-1)]; b=np.r_[np.arange(1,N),N-1]
    dx=qx[b]-qx[a]; dz=qz[b]-qz[a]; L=np.hypot(dx,dz)+1e-9
    d=np.abs((qx-qx[a])*dz-(qz-qz[a])*dx)/L/Q
    rm=(~e)&(ct[iv]==1)&(d<tol[seg])&(L/Q<200)
    rm&=~np.r_[False,rm[:-1]]|(np.arange(N)%2==0); rm&=~np.r_[False,rm[:-1]]
    rebuild(~rm)
# drop segs with <2 verts
c=np.bincount(seg,minlength=len(n)); rebuild(c[seg]>1); log('verts',len(qx))
# densify to <=100 m
N=len(qx); same=np.r_[np.diff(seg)==0,False]; L=np.zeros(N); L[:-1]=np.hypot(np.diff(qx),np.diff(qz))/Q; L[~same]=0
m=np.maximum(1,np.ceil(L/100)).astype(int); rep=np.repeat(np.arange(N),m); fr=(np.arange(len(rep))-np.repeat(np.r_[0,np.cumsum(m)[:-1]],m))/np.repeat(m,m)
nx=np.r_[rep[1:],0]; j=np.minimum(rep+1,N-1)
qx,qz,seg=np.rint(qx[rep]+(qx[j]-qx[rep])*fr).astype(np.int64),np.rint(qz[rep]+(qz[j]-qz[rep])*fr).astype(np.int64),seg[rep]
us,seg=np.unique(seg,return_inverse=True); cls,link,onew,spd,names,flag,lev=[a[us] for a in (cls,link,onew,spd,names,flag,lev)]
n=np.bincount(seg); log('dense verts',len(qx),'segs',len(n))
# reverse "forward denied"
r=onew==2
if r.any():
    off=np.r_[0,np.cumsum(n)]
    for i in np.nonzero(r)[0]: qx[off[i]:off[i+1]]=qx[off[i]:off[i+1]][::-1].copy(); qz[off[i]:off[i+1]]=qz[off[i]:off[i+1]][::-1].copy()
    onew[r]=1
lev=np.where((flag&1)&(lev==0),1,np.where((flag&2)&(lev==0),-1,lev)).astype(np.int8)
log('shared',(np.unique(qx*(1<<24)+qz,return_counts=True)[1]>1).sum())
np.savez(f'{W}/r1.npz',qx=qx.astype(np.int32),qz=qz.astype(np.int32),n=n.astype(np.int32),seg=seg.astype(np.int32),cls=cls,link=link,onew=onew,spd=spd,names=names,flag=flag,lev=lev)
json.dump(nl,open(f'{W}/names.json','w'),ensure_ascii=False)
