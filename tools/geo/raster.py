"""DEM resample to 128 m LCC grid + 64 m landcover raster + Türkiye mask."""
import numpy as np, math, glob
from common import *
from PIL import Image, ImageDraw
import pyarrow.parquet as pq, shapely
from scipy import ndimage as nd
Z=10
def dem():
    X0,X1,Y0,Y1=583,640,378,403
    M=np.zeros(((Y1-Y0+1)*256,(X1-X0+1)*256),np.float32)
    for x in range(X0,X1+1):
        for y in range(Y0,Y1+1):
            a=np.asarray(Image.open(f'{W}/dem/{x}_{y}.png').convert('RGB')).astype(np.float32)
            M[(y-Y0)*256:(y-Y0+1)*256,(x-X0)*256:(x-X0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    M=nd.median_filter(M,3)
    M=np.maximum(M,-60)
    gx,gz=np.meshgrid(np.arange(NX*64+1)*128.0,np.arange(NZ*64+1)*128.0)
    lon,lat=inv(gx,gz); n=2**Z*256
    px=(lon+180)/360*n-X0*256-.5; r=np.radians(lat); py=(1-np.arcsinh(np.tan(r))/np.pi)/2*n-Y0*256-.5
    H=nd.map_coordinates(M,[py,px],order=1,mode='nearest')
    np.save(f'{W}/H.npy',H.astype(np.float32)); print('dem',H.shape,H.min(),H.max())
def polys(tab,sel=None):
    g=shapely.from_wkb(np.asarray(tab['geometry'].cast('binary') if False else tab['geometry'].to_pylist(),dtype=object))
    return g
def raster():
    S=64.0; w,h=NX*128,NZ*128
    im=Image.new('L',(w,h),5); d=ImageDraw.Draw(im)
    def draw(geoms,val,dr=None):
        dr=dr or d
        parts=shapely.get_parts(geoms); parts=parts[shapely.get_type_id(parts)==3]
        for p in parts:
            c=shapely.get_coordinates(p.exterior); x,z=fwd(c[:,0],c[:,1])
            if p.interiors:
                x0,z0,x1,z1=int(x.min()/S)-1,int(z.min()/S)-1,int(x.max()/S)+2,int(z.max()/S)+2
                x0=max(0,x0);z0=max(0,z0);x1=min(w,x1);z1=min(h,z1)
                if x1<=x0 or z1<=z0: continue
                m=Image.new('1',(x1-x0,z1-z0),0); md=ImageDraw.Draw(m)
                md.polygon(list(zip(x/S-x0-.5,z/S-z0-.5)),fill=1)
                for r in p.interiors:
                    c=shapely.get_coordinates(r); a,b=fwd(c[:,0],c[:,1])
                    if len(a)>2: md.polygon(list(zip(a/S-x0-.5,b/S-z0-.5)),fill=0)
                dr._image.paste(val,(x0,z0,x1,z1),m)
            else: dr.polygon(list(zip(x/S-.5,z/S-.5)),fill=val)
    # classes: 0 water 1 forest 2 crop 3 urban 4 barren 5 grass 6 shrub 7 snow 8 wetland 9 orchard 10 park 11 industrial
    lc=pq.read_table(f'{W}/ov/land_cover.parquet'); cz=np.array([c['min_zoom'] for c in lc['cartography'].to_pylist()])
    st=np.array(lc['subtype'].to_pylist()); print(np.unique(cz,return_counts=True))
    m=cz==cz.max() if (cz==cz.max()).sum()>5e5 else cz>=8
    for n,v in [('grass',5),('shrub',6),('barren',4),('crop',2),('forest',1),('wetland',8),('snow',7),('moss',5),('urban',3)]:
        draw(polys(lc.filter(m&(st==n))),v); print(n,flush=True)
    lu=pq.read_table(f'{W}/ov/land_use.parquet'); cl=np.array([c or '' for c in lu['class'].to_pylist()])
    for n,v in [('farmland',2),('orchard',9),('vineyard',9),('residential',3),('commercial',3),('retail',3),('industrial',11),('military',11),('park',10),('quarry',4)]:
        draw(polys(lu.filter(cl==n)),v)
    print('landuse')
    wt=pq.read_table(f'{W}/ov/water.parquet'); st=np.array(wt['subtype'].to_pylist()); cl=np.array([c or '' for c in wt['class'].to_pylist()])
    draw(polys(wt.filter((cl!='swimming_pool')&(st!='spring'))),0)
    L=np.asarray(im).copy(); np.save(f'{W}/L.npy',L); print('lc',np.bincount(L.ravel()))
    dv=pq.read_table(f'{W}/ov/division_area.parquet',filters=[('country','=','TR'),('subtype','=','region')])
    mi=Image.new('L',(w,h),0); md=ImageDraw.Draw(mi)
    nm=[n['primary'] for n in dv['names'].to_pylist()]; g=polys(dv); ids=dv['region'].to_pylist(); land=dv['is_land'].to_pylist()
    for i in range(len(g)): 
        draw([g[i]],int(ids[i].split('-')[1]),md)
    P=np.asarray(mi).copy(); np.save(f'{W}/P.npy',P); print('prov',len(np.unique(P))-1)
import sys
globals()[sys.argv[1]]()
