import numpy as np, math, os
# Lambert conformal conic on a sphere: identical maths lives in src/world/proj.js
R=6371000.0; P1,P2,P0=map(math.radians,(37.5,40.5,39.0)); L0=math.radians(35.5)
_N=math.log(math.cos(P1)/math.cos(P2))/math.log(math.tan(math.pi/4+P2/2)/math.tan(math.pi/4+P1/2))
_F=math.cos(P1)*math.tan(math.pi/4+P1/2)**_N/_N
_R0=R*_F/math.tan(math.pi/4+P0/2)**_N
OX,OZ=909312.0,450560.0          # offsets so that every world coordinate is positive
T=8192                          # tile edge (m)
PK=16                           # tiles per pack edge
NX,NZ=222,110                   # tile counts
def fwd(lon,lat):
    lon=np.radians(lon);lat=np.radians(lat)
    rho=R*_F/np.tan(np.pi/4+lat/2)**_N; th=_N*(lon-L0)
    return rho*np.sin(th)+OX, -(_R0-rho*np.cos(th))+OZ   # x east, z south
def inv(x,z):
    x=np.asarray(x,float)-OX; y=-(np.asarray(z,float)-OZ)
    rho=np.hypot(x,_R0-y); th=np.arctan2(x,_R0-y)
    return np.degrees(th/_N+L0), np.degrees(2*np.arctan((R*_F/rho)**(1/_N))-np.pi/2)
W=os.environ.get('GEO_WORK','/tmp/claude-0/s/287082039198/scratchpad')
OUT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../../public/data'))
