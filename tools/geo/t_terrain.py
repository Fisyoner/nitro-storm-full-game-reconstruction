from pack import *
from PIL import Image
from scipy import ndimage as nd
H=np.load(f'{W}/H.npy'); L=np.load(f'{W}/L.npy'); P=np.load(f'{W}/P.npy')
Pd=nd.grey_dilation(P,(5,5))
T_={}
# sea floor / lakes sit under the water plane
for tz in range(NZ):
    for tx in range(NX):
        p=P[tz*128:tz*128+128,tx*128:tx*128+128]
        if not p.any(): continue
        l=L[tz*128:tz*128+128,tx*128:tx*128+128]
        h=np.rint(H[tz*64:tz*64+65,tx*64:tx*64+65]*2).astype(np.int32)
        if (l==0).all() and h.max()<=0: continue
        pr=h.copy(); pr[:,1:]-=h[:,:-1]; pr[1:,1:]-=h[:-1,1:]-h[:-1,:-1]; pr[1:,0]-=h[:-1,0]
        b=struct.pack('<hh',0,0)+planes(zig(pr)&0xffff)+l.astype(np.uint8).tobytes()
        pp=p[::16,::16]; b+=pp.tobytes()      # 8x8 province ids
        T_[(tx,tz)]=b
write_packs('t',T_)
# national overview: 1024 m heights + 512 m landcover + province raster
h=nd.zoom(H[:-1,:-1],1/8,order=1) if 0 else H[:NZ*64,:NX*64].reshape(NZ*8,8,NX*8,8).mean((1,3))
hh=np.rint(np.maximum(h,-20)).astype(np.int32); pr=hh.copy(); pr[:,1:]-=hh[:,:-1]
b=struct.pack('<HH',NX*8,NZ*8)+planes(zig(pr)&0xffff)+L[4::8,4::8].tobytes()+Pd[4::8,4::8].tobytes()
open(f'{OUT}/overview.bin','wb').write(deflate(b)); print('overview',os.path.getsize(f'{OUT}/overview.bin')/1e6)
