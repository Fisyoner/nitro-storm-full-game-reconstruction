import json
from pack import *
d=np.load(f'{W}/roads.npz'); nl=json.load(open(f'{W}/names.json')); Q=5; TQ=T*Q
qx,qz,y,n=d['qx'].astype(np.int64),d['qz'].astype(np.int64),d['y'],d['n']; seg=np.repeat(np.arange(len(n),dtype=np.int32),n)
cls,link,onew,spd,names,flag,lev=[d[k] for k in ('cls','link','onew','spd','names','flag','lev')]
N=len(qx); same=np.r_[np.diff(seg)==0,False]
ins=[]
for c in (qx,qz):
    a=c[:-1]//TQ; b=c[1:]//TQ; lo=np.minimum(c[:-1],c[1:]); hi=np.maximum(c[:-1],c[1:]); ln=((hi)//TQ)*TQ
    m=same[:-1]&(a!=b)&(lo<ln)&(hi>ln); i=np.nonzero(m)[0]; t=(ln[i]-c[i])/(c[i+1]-c[i]); ins.append((i,t,ln[i]))
i=np.r_[ins[0][0],ins[1][0]]; t=np.r_[ins[0][1],ins[1][1]]
ix=np.rint(qx[i]+(qx[i+1]-qx[i])*t).astype(np.int64); iz=np.rint(qz[i]+(qz[i+1]-qz[i])*t).astype(np.int64); ix[:len(ins[0][0])]=ins[0][2]; iz[len(ins[0][0]):]=ins[1][2]
iy=y[i]+(y[i+1]-y[i])*t
ordr=np.argsort(np.r_[np.arange(N,dtype=np.float64),i+t],kind='stable')
qx=np.r_[qx,ix][ordr]; qz=np.r_[qz,iz][ordr]; y=np.r_[y,iy][ordr]; seg=np.r_[seg,seg[i]][ordr]; print('inserted',len(i),flush=True)
e=np.nonzero(np.diff(seg)==0)[0]; tx=(qx[e]+qx[e+1])//2//TQ; tz=(qz[e]+qz[e+1])//2//TQ
st=np.r_[True,(np.diff(e)!=1)|(np.diff(tx)!=0)|(np.diff(tz)!=0)|(np.diff(seg[e])!=0)]
s0=np.nonzero(st)[0]; s1=np.r_[s0[1:],len(e)]; va=e[s0]; vn=(s1-s0)+1; stx,stz,ss=tx[s0],tz[s0],seg[va]
ky=stz*1000+stx; o=np.lexsort((cls[ss],ky)); ky=ky[o];va=va[o];vn=vn[o];ss=ss[o]
# 65535-vertex guard not needed (<=100 m edges inside 8 km tile)
yy=np.rint(y*10).astype(np.int64); u,f=np.unique(ky,return_index=True); f=np.r_[f,len(ky)]; T_={}
fl=(onew>0)*1|((flag&1)>0)*2|((flag&2)>0)*4|link*8|((lev.astype(int)+8).clip(0,15)<<4)
for q,k in enumerate(u):
    a,b=f[q],f[q+1]; s=ss[a:b]; c=vn[a:b]; r=np.repeat(va[a:b]-np.r_[0,np.cumsum(c)[:-1]],c)+np.arange(c.sum())
    X=qx[r]-(k%1000)*TQ; Z=qz[r]-(k//1000)*TQ; Y=yy[r]
    un,inv_=np.unique(names[s],return_inverse=True); nb='\n'.join(nl[v] for v in un).encode()
    dx=np.diff(X,prepend=0);dz=np.diff(Z,prepend=0);dy=np.diff(Y,prepend=0)
    B=struct.pack('<IIII',b-a,len(r),len(nb),0)+nb+cls[s].tobytes()+fl[s].astype(np.uint8).tobytes()+spd[s].astype(np.uint8).tobytes()
    B+=planes(inv_)+planes(c)+planes(zig16(dx))+planes(zig16(dz))+planes(zig16(dy))
    T_[(int(k%1000),int(k//1000))]=B
write_packs('r',T_)
