"""Stage 2: smooth, continuous elevation for every road node; lifts bridges, lowers underpasses."""
import numpy as np, shapely, time, heapq
from scipy import sparse
from scipy.sparse.linalg import cg
from common import *
t0=time.time()
def log(*a): print(round(time.time()-t0),*a,flush=True)
H=np.load(f'{W}/H.npy'); Q=5
d_=np.load(f'{W}/r1.npz'); qx,qz,seg=[d_[k].astype(np.int64) for k in ('qx','qz','seg')]
n,cls,link,onew,spd,names,flag,lev=[d_[k] for k in ('n','cls','link','onew','spd','names','flag','lev')]
CL=['motorway','trunk','primary','secondary','tertiary','unclassified','residential','living_street','service','track','pedestrian']
# --- elevation solve
key=qx*(1<<24)+qz; u,node=np.unique(key,return_inverse=True); M=len(u); ux=(u>>24)/Q; uz=(u&((1<<24)-1))/Q
def dem(a,b):
    a=a/128;b=b/128; i=np.clip(a.astype(int),0,H.shape[1]-2); k=np.clip(b.astype(int),0,H.shape[0]-2); a=a-i;b=b-k
    return (H[k,i]*(1-a)+H[k,i+1]*a)*(1-b)+(H[k+1,i]*(1-a)+H[k+1,i+1]*a)*b
h0=np.maximum(dem(ux,uz),0.5)
N=len(qx); e=np.nonzero(np.diff(seg)==0)[0]; A=node[e];B=node[e+1]; es=seg[e]
EL=np.maximum(np.hypot(qx[e+1]-qx[e],qz[e+1]-qz[e])/Q,.5)
Ls=np.array([220,160,110,80,55,45,35,35,35,30,30.])[cls[es]]; lam=np.where(flag[es]>0,1e-9,1/Ls**2)*EL/2
D=np.bincount(A,lam,M)+np.bincount(B,lam,M); wt=1/EL
# linear initial guess across structures
z0=h0.copy(); off=np.r_[0,np.cumsum(n)]
for i in np.nonzero((flag>0)&(n>2))[0]:
    s=slice(off[i],off[i+1]); q=np.r_[0,np.cumsum(np.hypot(np.diff(qx[s]),np.diff(qz[s])))]; nn=node[s]
    z0[nn[1:-1]]=np.interp(q[1:-1],[0,q[-1]],[h0[nn[0]],h0[nn[-1]]])
S=sparse.coo_matrix((np.r_[-wt,-wt],(np.r_[A,B],np.r_[B,A])),(M,M)).tocsr()
dg=-np.asarray(S.sum(1)).ravel()+D; S=S+sparse.diags(dg); S=S.tocsr(); log('cg',M)
J=1/np.maximum(dg,1e-12)
zz,info=cg(S,D*h0,x0=z0,rtol=1e-6,maxiter=130,M=sparse.diags(J)); log('solved',info,np.abs(zz-h0).mean()); del S
# --- grade separation
cell=lambda a,b:(a//64).astype(np.int64)*100000+(b//64).astype(np.int64)
ex0,ez0=qx[e]/Q,qz[e]/Q; ex1,ez1=qx[e+1]/Q,qz[e+1]/Q
lvE=lev[es]; sp=np.nonzero(lvE!=0)[0]
cs=np.concatenate([cell(ex0[sp]+(ex1[sp]-ex0[sp])*t,ez0[sp]+(ez1[sp]-ez0[sp])*t) for t in (0,.33,.66,1)])
cs=np.unique(np.concatenate([cs+d for d in (0,1,-1,100000,-100000,100001,99999,-99999,-100001)]))
near=np.isin(cell(ex0,ez0),cs)|np.isin(cell(ex1,ez1),cs)|np.isin(cell((ex0+ex1)/2,(ez0+ez1)/2),cs)
ni=np.nonzero(near)[0]; ls=lambda q:shapely.linestrings(np.stack([np.stack([ex0[q],ez0[q]],1),np.stack([ex1[q],ez1[q]],1)],1))
tree=shapely.STRtree(ls(ni)); ia,ib=tree.query(ls(sp),predicate='intersects'); ea=sp[ia]; eb=ni[ib]
ok=(lvE[ea]!=lvE[eb])&(A[ea]!=A[eb])&(A[ea]!=B[eb])&(B[ea]!=A[eb])&(B[ea]!=B[eb]); ea=ea[ok];eb=eb[ok]; log('crossings',len(ea))
up=np.where(lvE[ea]>lvE[eb],ea,eb); lo=np.where(lvE[ea]>lvE[eb],eb,ea)
d1x,d1z=ex1[up]-ex0[up],ez1[up]-ez0[up]; d2x,d2z=ex1[lo]-ex0[lo],ez1[lo]-ez0[lo]; den=d1x*d2z-d1z*d2x; den=np.where(abs(den)<1e-6,1e-6,den)
tu=np.clip(((ex0[lo]-ex0[up])*d2z-(ez0[lo]-ez0[up])*d2x)/den,0,1); tl=np.clip(((ex0[lo]-ex0[up])*d1z-(ez0[lo]-ez0[up])*d1x)/den,0,1)
need=6.8-((zz[A[up]]*(1-tu)+zz[B[up]]*tu)-(zz[A[lo]]*(1-tl)+zz[B[lo]]*tl))
adj=sparse.coo_matrix((np.r_[EL,EL],(np.r_[A,B],np.r_[B,A])),(M,M)).tocsr()
def spread(nodes,vals,block,slope=.055):
    R={}; hp=[]
    for a,v in zip(nodes,vals):
        if v>R.get(a,0): R[a]=v; hp.append((-v,a))
    heapq.heapify(hp); ip,ix,dt=adj.indptr,adj.indices,adj.data
    while hp:
        v,a=heapq.heappop(hp); v=-v
        if v<R[a]-1e-9: continue
        for k in range(ip[a],ip[a+1]):
            b=ix[k]; w=v-dt[k]*slope
            if w>.15 and b not in block and w>R.get(b,0): R[b]=w; heapq.heappush(hp,(-w,b))
    return R
pos=need>0; raiseit=pos&(lvE[up]>0); low=pos&~raiseit
blk=set(np.r_[A[lo[raiseit]],B[lo[raiseit]]].tolist())-set(np.r_[A[up[raiseit]],B[up[raiseit]]].tolist())
Rz=spread(np.r_[A[up[raiseit]],B[up[raiseit]]].tolist(),np.r_[need[raiseit],need[raiseit]].tolist(),blk)
blk=set(np.r_[A[up[low]],B[up[low]]].tolist())
Lz=spread(np.r_[A[lo[low]],B[lo[low]]].tolist(),np.r_[need[low],need[low]].tolist(),blk)
for a,v in Rz.items(): zz[a]+=v
for a,v in Lz.items(): zz[a]-=v
log('raised',len(Rz),'lowered',len(Lz),'max',max(Rz.values()))
np.savez(f'{W}/roads.npz',qx=qx,qz=qz,y=zz[node].astype(np.float32),n=n,cls=cls,link=link,onew=onew,spd=spd,names=names,flag=flag,lev=lev)
log('km by class',dict(zip(CL,np.round(np.bincount(cls[es],EL,11)/1000).astype(int))))
