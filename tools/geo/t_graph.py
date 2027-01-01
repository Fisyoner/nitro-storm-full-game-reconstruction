"""Nationwide routing graph (motorway..tertiary), contracted; + searchable place index."""
import json, shapely, pyarrow.parquet as pq, time
from pack import *
t0=time.time(); Q=5
d=np.load(f'{W}/r1.npz'); nl=json.load(open(f'{W}/names.json'))
seg=d['seg']; cls=d['cls']; k=cls[seg]<=4; qx=d['qx'][k].astype(np.int64); qz=d['qz'][k].astype(np.int64); seg=seg[k]
on,spd,nam,link=d['onew'],d['spd'],d['names'],d['link']
key=qx*(1<<24)+qz; N=len(key); sb=np.r_[True,np.diff(seg)!=0]; se=np.r_[np.diff(seg)!=0,True]
u,iv,ct=np.unique(key,return_inverse=True,return_counts=True); node=(ct[iv]>1)|sb|se
pi=np.nonzero(node)[0]; m=(seg[pi[1:]]==seg[pi[:-1]]); ea=pi[:-1][m]; eb=pi[1:][m]
L=np.r_[0,np.hypot(np.diff(qx),np.diff(qz))/Q]; L[sb]=0; cs=np.cumsum(L)
E=[[int(iv[a]),int(iv[b]),float(cs[b]-cs[a]),int(seg[a]),[(int(a),int(b))]] for a,b in zip(ea,eb)]
print('edges',len(E),round(time.time()-t0),flush=True)
inc={}
for i,e in enumerate(E): inc.setdefault(e[0],[]).append(i); inc.setdefault(e[1],[]).append(i)
dead=bytearray(len(E))
at=lambda s:(int(cls[s]),int(on[s]),int(spd[s]),int(nam[s]),bool(link[s]))
for v,l in list(inc.items()):
    if len(l)!=2 or l[0]==l[1]: continue
    i,j=l; a,b=E[i],E[j]
    if dead[i] or dead[j] or at(a[3])!=at(b[3]): continue
    o=on[a[3]]
    def orient(e,end): # parts so that e ends/starts in v
        if (e[1]==v)==end: return e[0] if end else e[1],e[4]
        return e[1] if end else e[0],[(q,p) for p,q in reversed(e[4])]
    if o:
        if a[1]==v and b[0]==v: pass
        elif b[1]==v and a[0]==v: a,b,i,j=b,a,j,i
        else: continue
    s,pa_=orient(a,True); t,pb=orient(b,False)
    if s==t: continue
    E[i]=[s,t,a[2]+b[2],a[3],pa_+pb]; dead[j]=1
    inc[t]=[i if q==j else q for q in inc[t]]; inc[v]=[]
E=[e for i,e in enumerate(E) if not dead[i]]; print('contracted',len(E),round(time.time()-t0),flush=True)
# geometry, simplified 8 m
ls=[]
for e in E:
    r=[]
    for a,b in e[4]: r.append(np.arange(a,b+1) if a<b else np.arange(a,b-1,-1))
    ls.append(np.concatenate(r))
ln=np.array([len(r) for r in ls]); al=np.concatenate(ls); g=shapely.linestrings(np.stack([qx[al]/Q,qz[al]/Q],1),indices=np.repeat(np.arange(len(ls)),ln))
g=shapely.simplify(g,8.0); gn=shapely.get_num_points(g); gc=shapely.get_coordinates(g)
nodes=np.unique(np.array([[e[0],e[1]] for e in E])); rm=np.full(len(u),-1); 
nx=(u[nodes]>>24); nz=u[nodes]&((1<<24)-1)
o=np.lexsort((nx,nz//(4096*Q))); nodes=nodes[o];nx=nx[o];nz=nz[o]; rm[nodes]=np.arange(len(nodes))
A=rm[[e[0] for e in E]];B=rm[[e[1] for e in E]]
o=np.argsort(A,kind='stable'); S=np.array([e[3] for e in E])[o]; A=A[o];B=B[o]; LN=np.array([e[2] for e in E])[o]
go=np.r_[0,np.cumsum(gn)]; idx=np.concatenate([np.arange(go[i]+1,go[i+1]-1) for i in o]); inn=(gn-2)[o]
# interior points as deltas (1 m) from previous point, first from node A
P=np.rint(gc).astype(np.int64); Dx=[];Dz=[]
first=np.r_[0,np.cumsum(inn)]; ix=P[idx]; prv=np.r_[[[0,0]],ix[:-1]] if len(ix) else ix
st=first[:-1][inn>0]; ids=np.nonzero(inn>0)[0]; prv[st]=np.stack([np.rint(nx[A[ids]]/Q),np.rint(nz[A[ids]]/Q)],1)
dd=ix-prv; assert np.abs(dd).max()<32767
un,ni=np.unique(nam[S],return_inverse=True); nb='\n'.join(nl[v] for v in un).encode()
p32=lambda a:b''.join(((a.astype(np.uint32)>>s)&255).astype(np.uint8).tobytes() for s in (0,8,16,24))
B_=struct.pack('<IIII',len(nodes),len(E),len(idx),len(nb))+nb
B_+=p32(zig(np.diff(nx,prepend=0)))+p32(zig(np.diff(nz,prepend=0)))+p32(np.diff(A,prepend=0))+p32(zig(B-A))+p32(np.rint(LN).astype(int))
B_+=cls[S].tobytes()+((on[S]>0)*1|link[S]*2).astype(np.uint8).tobytes()+spd[S].astype(np.uint8).tobytes()+p32(ni)+planes(inn)+planes(zig(dd[:,0])&0xffff)+planes(zig(dd[:,1])&0xffff)
open(f'{OUT}/graph.bin','wb').write(deflate(B_)); print('graph nodes',len(nodes),'edges',len(E),'pts',len(idx),os.path.getsize(f'{OUT}/graph.bin')/1e6,'MB',round(time.time()-t0))
# ---- places
Pm=np.load(f'{W}/P.npy'); rows=[]; prov={}
for r in pq.read_table(f'{W}/ov/division.parquet',filters=[('country','=','TR')]).to_pylist():
    s=r['subtype']; c=r['class']; p=shapely.from_wkb(r['geometry']); x,z=fwd(p.x,p.y); x=float(x);z=float(z)
    nm=(r['names'] or {}).get('primary'); 
    if not nm or s=='country': continue
    h=r['hierarchies'][0] if r['hierarchies'] else []; il=next((q['name'] for q in h if q['subtype']=='region'),''); ic=next((q['name'] for q in h if q['subtype']=='county'),'')
    pl=int(r['region'].split('-')[1]) if r['region'] else 0
    ty={'region':0,'county':1,'macrohood':4,'neighborhood':4,'microhood':4}.get(s) if s!='locality' else {'city':2,'town':2,'village':3,'hamlet':5}.get(c,3)
    if s=='region': prov[pl]=nm
    rows.append((ty,nm,pl,ic if ty>1 else '',round(x),round(z),r['population'] or 0))
# province marker -> its capital city rather than the polygon label point
cap={'Hatay':'Antakya','Kocaeli':'İzmit','Sakarya':'Adapazarı','Afyon':'Afyonkarahisar'}
def capital(r):
    c=[q for q in rows if q[2]==r[2] and q[0] in(1,2) and (q[1]==cap.get(r[1],r[1]) or q[1]=='Merkez')]
    c.sort(key=lambda q:(q[0]!=2,-q[6])); print('cap',r[1],c[0][1:3] if c else None); return r[:4]+((c[0][4],c[0][5]) if c else r[4:6])+r[6:]
rows=[capital(r) if r[0]==0 else r for r in rows]
rows.sort(key=lambda r:(r[0],-r[6],r[1])); seen=set(); out=[]
for r in rows:
    kk=(r[1],r[2],r[3],r[0]) 
    if kk in seen: continue
    seen.add(kk); out.append(r)
from collections import Counter; print(Counter(r[0] for r in out),len(prov))
json.dump(prov,open(f'{OUT}/provinces.json','w'),ensure_ascii=False)
open(f'{OUT}/places.bin','wb').write(deflate('\n'.join('\t'.join(map(str,r)) for r in out).encode())); print('places',os.path.getsize(f'{OUT}/places.bin')/1e6)
