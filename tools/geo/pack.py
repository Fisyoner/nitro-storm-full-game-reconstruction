import zlib, struct, os, numpy as np
from common import *
def deflate(b):
    c=zlib.compressobj(9,zlib.DEFLATED,-15); return c.compress(b)+c.flush()
def write_packs(name,tiles):
    """tiles: {(tx,tz):bytes(raw)} -> public/data/<name>/<px>_<pz>.pak : 256x(u32 off,u32 len) + raw-deflate blobs"""
    d=f'{OUT}/{name}'; os.makedirs(d,exist_ok=True)
    for f in os.listdir(d): os.remove(f'{d}/{f}')
    P={}
    for (tx,tz),b in tiles.items(): P.setdefault((tx//PK,tz//PK),{})[(tx%PK)+(tz%PK)*PK]=b
    tot=0
    for (px,pz),m in P.items():
        tab=np.zeros((256,2),'<u4'); o=2048; bl=[]
        for k in sorted(m):
            c=deflate(m[k]); tab[k]=(o,len(c)); o+=len(c); bl.append(c)
        with open(f'{d}/{px}_{pz}.pak','wb') as f: f.write(tab.tobytes()); f.write(b''.join(bl))
        tot+=o
    print(name,len(tiles),'tiles',len(P),'packs',round(tot/1e6,1),'MB',flush=True)
def zig(a): a=a.astype(np.int64); return ((a<<1)^(a>>63))
def zig16(a): a=((a.astype(np.int64)+32768)&0xffff)-32768; return ((a<<1)^(a>>63))&0xffff   # wrapped delta
def planes(a):  # u16 -> low bytes then high bytes
    a=a.astype('<u2'); b=a.view(np.uint8).reshape(-1,2); return b[:,0].tobytes()+b[:,1].tobytes()
