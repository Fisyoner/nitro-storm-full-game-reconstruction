import pyarrow.parquet as pq, shapely, sys, multiprocessing as mp
from scipy.spatial import cKDTree
from pack import *
P=np.load(f'{W}/P.npy'); Q=5
def centres():
    d=pq.read_table(f'{W}/ov/division.parquet',filters=[('country','=','TR')]).to_pylist()
    reg={}; 
    out=[]
    for r in d:
        if r['subtype'] in('region','county'): 
            p=shapely.from_wkb(r['geometry']); out.append((p.x,p.y,3300 if r['subtype']=='region' else 1100))
        if r['class']=='city':
            p=shapely.from_wkb(r['geometry']); out.append((p.x,p.y,3300))
    a=np.array(out); x,z=fwd(a[:,0],a[:,1]); return np.stack([x,z],1),a[:,2]
C,Rr=centres(); big=cKDTree(C[Rr>2000]); sm=cKDTree(C)
def work(rgs):
    f=pq.ParquetFile(f'{W}/ov/building.parquet'); out=[]
    for rg in rgs.tolist():
        t=f.read_row_group(rg); g=shapely.from_wkb(np.array(t['geometry'].to_pylist(),dtype=object))
        b=shapely.bounds(g); x,z=fwd((b[:,0]+b[:,2])/2,(b[:,1]+b[:,3])/2)
        tr=P[np.clip((z/64).astype(int),0,P.shape[0]-1),np.clip((x/64).astype(int),0,P.shape[1]-1)]>0
        cl=np.array([c or '' for c in t['class'].to_pylist()]); mos=cl=='mosque'
        D1=big.query(np.stack([x,z],1))[0]; D2=sm.query(np.stack([x,z],1))[0]
        k=np.nonzero(tr&((D1<7000)|(D2<2600)|mos))[0]
        if not len(k): continue
        g=g[k]; c=shapely.get_coordinates(g); n=shapely.get_num_coordinates(g); a,bz=fwd(c[:,0],c[:,1])
        g=shapely.set_coordinates(g,np.stack([a,bz],1)); g=shapely.make_valid(g) if 0 else g
        ar=shapely.area(g); o=shapely.oriented_envelope(g); oa=shapely.area(o)
        h=np.array([v or 0 for v in t['height'].to_pylist()])[k]; fl=np.array([v or 0 for v in t['num_floors'].to_pylist()])[k]; h=np.where(h>0,h,fl*3.1)
        for i in range(len(g)):
            if ar[i]<22: continue
            H8=int(min(255,round(h[i]*2))); m=bool(mos[k[i]])
            if ar[i]/max(oa[i],1)>.86 and oa[i]<15000 and shapely.get_type_id(o[i])==3:
                q=shapely.get_coordinates(o[i]); e1=q[1]-q[0];e2=q[2]-q[1]; w=np.hypot(*e1);l=np.hypot(*e2); an=np.arctan2(e1[1],e1[0])%np.pi; cc=(q[0]+q[2])/2
                if w>120 or l>120: continue
                out.append((cc[0],cc[1],H8,1 if m else 0,(w,l,an)))
            else:
                p=g[i]
                if shapely.get_type_id(p)!=3: p=max(shapely.get_parts(p),key=lambda s:s.area)
                q=shapely.get_coordinates(shapely.simplify(p.exterior,.6))[:-1]
                if len(q)<3 or len(q)>60: continue
                cc=q.mean(0); 
                if np.abs(q-cc).max()>400: continue
                if shapely.signed_area(p.exterior) if hasattr(shapely,'signed_area') else 0: pass
                s=np.sum(q[:,0]*np.roll(q[:,1],-1)-np.roll(q[:,0],-1)*q[:,1])
                if s<0: q=q[::-1]
                out.append((cc[0],cc[1],H8,3 if m else 2,q-cc))
    return out
if __name__=='__main__':
    nrg=pq.ParquetFile(f'{W}/ov/building.parquet').num_row_groups; print('rg',nrg,flush=True)
    with mp.Pool(2) as p: R=[b for r in p.imap_unordered(work,np.array_split(np.random.permutation(nrg),80)) for b in r]
    print('buildings',len(R),'rect',sum(r[3]<2 for r in R),'mosque',sum(r[3]&1 for r in R),flush=True)
    G={}
    for r in R: G.setdefault((int(r[0]//T),int(r[1]//T)),[]).append(r)
    # points
    pts=[]; 
    inf=pq.read_table(f'{W}/ov/infrastructure.parquet'); K={'traffic_signals':1,'minaret':2,'power_tower':3,'toll_booth':4,'bus_stop':5}
    inf=inf.filter(np.isin(np.array([c or '' for c in inf['class'].to_pylist()]),list(K)))
    ge=shapely.centroid(shapely.from_wkb(np.array(inf['geometry'].to_pylist(),dtype=object))); x,z=fwd(shapely.get_x(ge),shapely.get_y(ge)); cl=inf['class'].to_pylist()
    pts+=[(a,b,K[c]) for a,b,c in zip(x,z,cl)]
    pl=pq.read_table(f'{W}/ov/place.parquet',columns=['basic_category','confidence','geometry'],filters=[('basic_category','in',['gas_station','fueling_station'])])
    ge=shapely.from_wkb(np.array(pl['geometry'].to_pylist(),dtype=object)); x,z=fwd(shapely.get_x(ge),shapely.get_y(ge)); pts+=[(a,b,6) for a,b,c in zip(x,z,pl['confidence'].to_pylist()) if c>.5]
    GP={}
    for a,b,c in pts:
        if 0<a<NX*T and 0<b<NZ*T and P[int(b/64),int(a/64)]: GP.setdefault((int(a//T),int(b//T)),[]).append((a,b,c))
    print('points',sum(map(len,GP.values())))
    T_={}
    for k in set(G)|set(GP):
        ox,oz=k[0]*T,k[1]*T; L=sorted(G.get(k,[]),key=lambda r:(r[3]>1,r[1]//200,r[0])); re=[r for r in L if r[3]<2]; po=[r for r in L if r[3]>1]; pp=GP.get(k,[])
        u=lambda v,o:np.clip(np.rint((np.array(v,float)-o)*Q),0,65535)
        dl=lambda a:planes(zig16(np.diff(a,prepend=0))) if len(a) else b''
        B=struct.pack('<IIII',len(re),len(po),sum(len(r[4]) for r in po),len(pp))
        for S in (re,po):
            if S: B+=dl(u([r[0] for r in S],ox))+dl(u([r[1] for r in S],oz))+bytes(r[2] for r in S)+bytes(r[3]&1 for r in S)
        if re: B+=b''.join(np.clip(np.rint(np.array([r[4][j] for r in re])*s),0,255).astype(np.uint8).tobytes() for j,s in ((0,2),(1,2),(2,255/np.pi)))
        if po:
            B+=bytes(len(r[4]) for r in po); q=np.rint(np.concatenate([r[4] for r in po])*Q).astype(int); B+=planes(zig(q[:,0])&0xffff)+planes(zig(q[:,1])&0xffff)
        if pp: B+=bytes(p[2] for p in pp)+planes(u([p[0] for p in pp],ox))+planes(u([p[1] for p in pp],oz))
        T_[k]=B
    write_packs('b',T_)
