"""EŞİK house: architecture quads with packed lightmap UVs + furnished props. Blender space: x right, y north, z up. Front door on y=0."""
import bpy, sys, os, math, json, numpy as np
from mathutils import Matrix, Vector
S=os.environ.get('ESIK_SRC','/tmp/claude-0/s/204499687793/scratchpad'); PH=S+'/ph'
H=2.6; T=.16
class Q: 
    def __init__(s,p,mat,room,uv,d=1): s.p=[np.array(q,float) for q in p]; s.mat=mat; s.room=room; s.uv=uv; s.d=d
quads=[]
TILE=dict(old_wood_floor=2.2,old_wooden_floor_02=2.4,decrepit_wallpaper=2.0,dark_wood=1.2,worn_cracked_plaster=2.6,blue_plaster_weathered=2.6,peeling_painted_wall=2.4,dirty_tiles=1.4,old_linoleum_flooring_01=1.6,raw_plank_wall=2.2,rock_wall_08=2.2,concrete_floor_worn_001=2.5,white_plaster_rough_02=2.5,weathered_planks=1.6,rough_pine_door=1.1,snow_02=3,dirty_carpet=2.0,green_rough_planks=1.5,damaged_plaster=2.6,rusty_metal_02=1,corrugated_iron_02=2,wood_floor_worn=2.0)
def quad(a,b,c,d,mat,room,dens=1,flip=False):
    a,b,c,d=[np.array(v,float) for v in(a,b,c,d)]; u=np.linalg.norm(b-a); v=np.linalg.norm(d-a); t=TILE.get(mat,1.5)
    n=np.cross(b-a,d-a); ax=np.argmax(np.abs(n))
    def uv(p): # world metric mapping
        return (p[0]/t,p[1]/t) if ax==2 else ((p[0]/t,p[2]/t) if ax==1 else (p[1]/t,p[2]/t))
    P=[a,b,c,d]; quads.append(Q(P,mat,room,[uv(p) for p in P],dens))
def box(c,s,mat,room,dens=1,rot=0,skip='',uvrot=False):
    c=np.array(c,float); h=np.array(s,float)/2; R=np.array(Matrix.Rotation(rot,3,'Z')) if not isinstance(rot,Matrix) else np.array(rot)
    f={'+x':[(1,-1,-1),(1,1,-1),(1,1,1),(1,-1,1)],'-x':[(-1,1,-1),(-1,-1,-1),(-1,-1,1),(-1,1,1)],'+y':[(1,1,-1),(-1,1,-1),(-1,1,1),(1,1,1)],'-y':[(-1,-1,-1),(1,-1,-1),(1,-1,1),(-1,-1,1)],'+z':[(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)],'-z':[(-1,1,-1),(1,1,-1),(1,-1,-1),(-1,-1,-1)]}
    t=TILE.get(mat,1.5)
    for k,v in f.items():
        if k in skip.split(): continue
        L=[np.array(q)*h for q in v]; P=[c+R@q for q in L]; ax='xyz'.index(k[1]); o=[i for i in range(3) if i!=ax]
        if h[o[0]]>h[o[1]]: o=o[::-1]
        uv=[(q[o[0]]/t+c[0]*.37+c[2]*.71,q[o[1]]/t+c[1]*.53) for q in L]; quads.append(Q(P,mat,room,uv,dens))
def wall(axis,at,a,b,face,mat,room,holes=(),low=None,z1=H):
    """axis 'x': wall in plane x=at spanning y a..b. face=+1/-1 normal direction. holes: (u0,u1,z0,z1)"""
    us=sorted({a,b,*[h[0] for h in holes],*[h[1] for h in holes]}); 
    for u0,u1 in zip(us,us[1:]):
        zs=sorted({0,z1,*([low[1]] if low else []),*[z for h in holes if h[0]<=u0 and h[1]>=u1 for z in h[2:]]})
        for z0,zz in zip(zs,zs[1:]):
            if any(h[0]<=u0 and h[1]>=u1 and h[2]<=z0 and h[3]>=zz for h in holes): continue
            m=low[0] if low and zz<=low[1]+1e-6 else mat
            P=[(at,u0,z0),(at,u1,z0),(at,u1,zz),(at,u0,zz)] if axis=='x' else [(u1,at,z0),(u0,at,z0),(u0,at,zz),(u1,at,zz)]
            if face<0: P=[P[1],P[0],P[3],P[2]]
            quad(*P,m,room)
ROOMS=dict(hall=(0,3,0,8.6),living=(3.16,9.2,0,5),kitchen=(3.16,7,5.16,8.6),storage=(7.16,9.2,5.16,8.6),bedroom=(-4.2,-.16,0,4),guest=(-4.2,-.16,4.16,8.6))
SK=dict(hall=('decrepit_wallpaper',('dark_wood',.95),'old_wood_floor'),living=('blue_plaster_weathered',('dark_wood',.8),'old_wooden_floor_02'),kitchen=('peeling_painted_wall',('dirty_tiles',1.25),'old_linoleum_flooring_01'),storage=('rock_wall_08',None,'concrete_floor_worn_001'),bedroom=('raw_plank_wall',None,'old_wood_floor'),guest=('damaged_plaster',('green_rough_planks',.9),'old_wooden_floor_02'))
# doorways: axis, wall positions (two faces), span, rooms
DOORS=[('x',(3,3.16),(2.2,3.2),('hall','living')),('x',(3,3.16),(6.2,7.1),('hall','kitchen')),('x',(-.16,0),(1.5,2.4),('bedroom','hall')),('x',(-.16,0),(5.5,6.4),('guest','hall')),('x',(7,7.16),(6.3,7.2),('kitchen','storage'))]
FD=(1.0,2.0)
WIN=[('y',0,(6.3,7.6),'living'),('y',0,(-2.7,-1.6),'bedroom'),('y',8.6,(4.6,5.8),'kitchen'),('x',-4.2,(5.9,7.1),'guest'),('x',9.2,(2.6,3.6),'living')]
WZ=(1.0,1.95); DZ=2.05
def architecture():
    for r,(x0,x1,y0,y1) in ROOMS.items():
        w,low,fl=SK[r]; ho={k:[] for k in('x0','x1','y0','y1')}
        for ax,at,sp,(ra,rb) in DOORS:
            if r==ra: ho['x1'].append((*sp,0,DZ))
            if r==rb: ho['x0'].append((*sp,0,DZ))
        if r=='hall': ho['y0'].append((*FD,0,DZ))
        for ax,at,sp,rr in WIN:
            if rr==r: k={('y',y0):'y0',('y',y1):'y1',('x',x0):'x0',('x',x1):'x1'}[(ax,at)]; ho[k].append((*sp,*WZ))
        wall('x',x0,y0,y1,1,w,r,ho['x0'],low); wall('x',x1,y0,y1,-1,w,r,ho['x1'],low); wall('y',y0,x0,x1,1,w,r,ho['y0'],low); wall('y',y1,x0,x1,-1,w,r,ho['y1'],low)
        quad((x0,y0,0),(x1,y0,0),(x1,y1,0),(x0,y1,0),fl,r,1.1); quad((x0,y1,H),(x1,y1,H),(x1,y0,H),(x0,y0,H),'weathered_planks' if r in('storage','bedroom') else 'white_plaster_rough_02',r,.8)
        # skirting, cornice beams
        for (a,b,ax,at,sg,key) in((y0,y1,'x',x0,1,'x0'),(y0,y1,'x',x1,-1,'x1'),(x0,x1,'y',y0,1,'y0'),(x0,x1,'y',y1,-1,'y1')):
            cuts=[a]; 
            for h in sorted(h for h in ho[key] if h[2]==0): cuts+=[h[0]-.09,h[1]+.09]
            cuts.append(b)
            for u,v in zip(cuts[::2],cuts[1::2]):
                if v-u<.05: continue
                c=((u+v)/2,at+sg*.012,.06); s=(v-u,.024,.12)
                if ax=='x': c=(c[1],c[0],c[2]); s=(s[1],s[0],s[2])
                box(c,s,'dark_wood',r,.7,skip='-z')
                if low: 
                    c2=(c[0],c[1],low[1]); box(c2,(s[0],s[1],.045),'dark_wood',r,.7)
        n=int((y1-y0)/1.45)
        if r!='kitchen':
            for i in range(n): y=y0+(i+.5)*(y1-y0)/n; box(((x0+x1)/2,y,H-.075),(x1-x0,.14,.15),'dark_wood',r,.8,skip='+z -x +x')
    for ax,(p0,p1),(a,b),(ra,rb) in DOORS:   # jambs and casings
        m=(p0+p1)/2; w=p1-p0
        quad((p0,a,0),(p1,a,0),(p1,b,0),(p0,b,0),'dark_wood',ra)
        for y,s in((a,1),(b,-1)): box((m,y+s*.015,DZ/2),(w+.05,.03,DZ),'dark_wood',ra,.8,skip='+z -z')
        box((m,(a+b)/2,DZ-.015),(w+.05,b-a,.03),'dark_wood',ra,.8)
        for px,sd,rm in((p0,-1,ra),(p1,1,rb)):
            for y in(a-.04,b+.04): box((px+sd*.012,y,DZ/2+.02),(.026,.09,DZ+.04),'dark_wood',rm,.8,skip='-z')
            box((px+sd*.012,(a+b)/2,DZ+.05),(.026,b-a+.17,.10),'dark_wood',rm,.8)
    # front door
    for x in(FD[0]-.045,FD[1]+.045): box((x,.02,DZ/2+.02),(.09,.07,DZ+.06),'dark_wood','hall',1)
    box((1.5,.02,DZ+.05),(1.18,.07,.10),'dark_wood','hall',1)
    for i in range(5): box((FD[0]+.1+i*.2,-.03,DZ/2),(.192,.055,DZ),'rough_pine_door','hall',1.6)
    for z in(.35,1.0,1.75): box((1.5,.004,z),(.98,.018,.085),'rusty_metal_02','hall',1.3)
    box((1.88,.03,1.02),(.05,.05,.16),'rusty_metal_02','hall',1.5); box((1.86,.075,1.02),(.16,.022,.026),'rusty_metal_02','hall',1.5)
    box((1.5,.012,1.52),(.07,.02,.07),'rusty_metal_02','hall',2); box((1.5,.05,1.28),(.94,.05,.09),'weathered_planks','hall',1.3)
    # windows: recess, boards nailed over
    R=np.random.default_rng(3)
    for ax,at,(a,b),r in WIN:
        x0,x1,y0,y1=ROOMS[r]; inn=1 if at in(x0,y0) else -1; dp=.18
        def pt(u,d,z): return (at-inn*d,u,z) if ax=='x' else (u,at-inn*d,z)
        for (u0,z0,u1,z1) in((a,WZ[0],a,WZ[1]),(b,WZ[0],b,WZ[1]),(a,WZ[0],b,WZ[0]),(a,WZ[1],b,WZ[1])):
            P=[pt(u0,0,z0),pt(u1,0,z1),pt(u1,dp,z1),pt(u0,dp,z0)]; c=np.array(pt((a+b)/2,dp/2,sum(WZ)/2)); n=np.cross(np.array(P[1])-P[0],np.array(P[3])-P[0])
            if np.dot(n,c-np.array(P[0]))<0: P=P[::-1]
            quad(*P,'dark_wood',r)
        for u,z,w,h in((a-.04,1.475,.08,1.1),(b+.04,1.475,.08,1.1),((a+b)/2,WZ[0]-.04,b-a+.2,.08),((a+b)/2,WZ[1]+.04,b-a+.2,.08)):
            c=pt(u,-.015,z); s=(.03,w,h) if ax=='x' else (w,.03,h); box(c,s,'dark_wood',r,.9)
        c=pt((a+b)/2,.12,1.475); box(c,(.03,.035,.95) if ax=='x' else (.035,.03,.95),'dark_wood',r,.9)
        for i,z in enumerate((1.10,1.36,1.62,1.85)):
            ang=R.uniform(-.07,.07); L=b-a+R.uniform(.12,.3); rm=Matrix.Rotation(ang,3,'X' if ax=='x' else 'Y'); c=pt((a+b)/2+R.uniform(-.03,.03),-.045-.004*i,z); s=(.022,L,.165) if ax=='x' else (L,.022,.165); box(c,s,'weathered_planks',r,1.1,rm)
    # living rug, stove hearth + pipe
    box((6.0,2.5,.006),(2.7,1.9,.012),'dirty_carpet','living',1,skip='-z'); box((8.35,4.25,.02),(1.3,1.2,.04),'concrete_floor_worn_001','living',1)
    box((1.5,1.0,.006),(1.0,.7,.012),'dirty_carpet','hall',1,skip='-z')
    for i in range(8):
        a0,a1=[math.tau*k/8 for k in(i,i+1)]; r=.075; f=lambda a,z:(8.35+math.cos(a)*r,4.45+math.sin(a)*r,z); quad(f(a0,.86),f(a1,.86),f(a1,H),f(a0,H),'rusty_metal_02','living',.8)
    # kitchen worktop
    box((4.75,8.28,.44),(1.5,.58,.88),'green_rough_planks','kitchen',.9,skip='-z +y'); box((4.75,8.26,.90),(1.56,.64,.04),'weathered_planks','kitchen',1)
    # ceiling flex + bulbs
    for x,y,z in((1.5,2.0,2.38),(1.5,6.3,2.38),(-2.2,1.6,2.33)): box((x,y,(z+H)/2+.03),(.012,.012,H-z-.02),'rusty_metal_02','hall' if x>0 else 'bedroom',.6); box((x,y,z+.035),(.035,.035,.05),'rusty_metal_02','hall' if x>0 else 'bedroom',.6)
    quad((-9,-16,-.42),(12,-16,-.42),(12,-2.9,-.42),(-9,-2.9,-.42),'snow_02','porch',.30)
    quad((-9,-2.9,-.42),(-.62,-2.9,-.42),(-.62,-.16,-.30),(-9,-.16,-.30),'snow_02','porch',.3); quad((3.62,-2.9,-.42),(12,-2.9,-.42),(12,-.16,-.30),(3.62,-.16,-.30),'snow_02','porch',.3)
    # porch
    for i in range(12): box((1.5,-.35-.2*i,-.03),(4.2,.188,.05),'weathered_planks','porch',1)
    for x in(-.45,3.45):
        box((x,-2.5,1.15),(.13,.13,2.4),'weathered_planks','porch',1); box((x,-1.4,.92),(.07,2.2,.07),'weathered_planks','porch',.8); box((x,-1.4,.45),(.05,2.2,.05),'weathered_planks','porch',.8)
    for x0_,x1_ in((-.4,.75),(2.25,3.4)): box(((x0_+x1_)/2,-2.5,.92),(x1_-x0_,.07,.07),'weathered_planks','porch',.8); box(((x0_+x1_)/2,-2.5,.45),(x1_-x0_,.05,.05),'weathered_planks','porch',.8)
    box((1.5,-1.3,2.42),(4.6,2.9,.06),'corrugated_iron_02','porch',.7); box((1.5,-2.5,2.32),(4.2,.12,.14),'weathered_planks','porch',.8)
    wall('y',-.16,-.6,3.6,-1,'weathered_planks','porch',[(*FD,0,DZ)])
    for i in range(3): box((1.5,-2.75-.3*i,-.12-.12*i),(1.5,.3,.05),'weathered_planks','porch',.8)
# model, x,y,z, rotZ deg, scale, room, tri budget
D=math.radians
PROPS=[
 ('korean_public_payphone_01',2.98,1.35,1.05,90,1.0,'hall',5000),('ornate_mirror_01',.02,3.1,1.18,-90,1.0,'hall',2500),('painted_wooden_shelves',2.78,4.3,0,90,.9,'hall',600),('vintage_grandfather_clock_01',1.5,8.36,0,0,.95,'hall',4000),
 ('power_box_01',.05,4.5,1.35,-90,1,'hall',3000),('painted_wooden_chair_01',.32,3.75,0,-70,1,'hall',800),('hanging_picture_frame_01',.02,7.2,1.25,-90,.9,'hall',900),('hanging_picture_frame_02',2.98,5.2,1.35,90,.9,'hall',900),('old_gas_mask',2.75,4.2,.86,60,.8,'hall',2500),('wicker_basket_01',2.78,4.4,.50,90,.9,'hall',2000),('wooden_barrels_01',.5,8.1,0,20,.8,'hall',3500),('bolt_action_rifle_7_62',.10,1.05,1.55,90,1,'hall',5000),('vintage_suitcase',.35,.42,0,-60,1,'hall',2000),('rusted_spade_01',2.86,.35,0,80,1,'hall',1500),
 ('barrel_stove',8.35,4.35,.04,-25,1,'living',5000),('Sofa_01',5.1,.42,0,180,1.12,'living',4200),('sofa_02',8.7,1.55,0,-90,1,'living',2800),('ArmChair_01',3.85,4.2,0,35,1,'living',4000),('CoffeeTable_01',6.0,2.4,.012,90,.62,'living',2500),
 ('painted_wooden_nightstand',6.3,4.68,0,0,1.05,'living',500),('Television_01',6.3,4.62,.69,0,1,'living',2000),('wooden_bookshelf_worn',4.95,4.72,0,0,.95,'living',4500),('WoodenTable_01',3.55,1.3,0,90,.62,'living',1000),('vintage_radio_transceiver',3.52,1.3,.345,90,1.0,'living',9000),('mantel_clock_01',6.0,2.7,.335,40,.7,'living',2500),
 ('modern_ceiling_lamp_01',6.0,2.4,1.72,0,.9,'living',2500),('fancy_picture_frame_01',5.1,.02,1.45,180,1.1,'living',900),('hanging_picture_frame_03',4.0,.02,1.35,180,1,'living',2000),('tea_set_01',6.05,2.15,.335,0,1,'living',4500),('wooden_crate_01',7.35,4.6,0,5,.85,'living',2000),('wooden_axe',7.45,4.45,.30,70,1,'living',1500),('book_encyclopedia_set_01',3.45,1.75,.345,0,.8,'living',3000),('vintage_telephone_wall_clock',9.1,4.0,1.4,-90,.0001,'living',10),
 ('book_encyclopedia_set_01',4.75,4.72,1.02,0,1,'living',3000),('book_encyclopedia_set_01',5.2,4.72,.62,0,1,'living',3000),('boombox',5.05,4.70,1.42,0,.62,'living',2500),('medical_box',4.7,4.68,.20,0,.8,'living',1500),('throw_pillows_01',8.62,1.95,.42,-90,.8,'living',1500),
 ('electric_stove',3.62,8.22,0,0,1,'kitchen',5000),('painted_wooden_cabinet',6.32,8.22,0,0,.95,'kitchen',2200),('painted_wooden_table',4.9,6.55,0,90,.62,'kitchen',600),('painted_wooden_chair_01',4.15,6.35,0,-80,1,'kitchen',724),('painted_wooden_chair_01',5.62,6.85,0,95,1,'kitchen',724),('pot_enamel_01',3.5,8.1,.89,30,1,'kitchen',2500),('brass_pot_01',4.4,8.25,.92,0,.9,'kitchen',1800),('vintage_electric_kettle',5.05,8.3,.92,20,.8,'kitchen',2500),('russian_food_cans_01',4.85,6.3,.595,0,1.3,'kitchen',1300),('wooden_bowl_01',4.9,6.75,.595,0,.9,'kitchen',1200),('modern_ceiling_lamp_01',4.95,6.7,1.72,0,.9,'kitchen',2500),('wall_clock',6.97,5.7,1.7,-90,1,'kitchen',1200),('wooden_bucket_01',3.45,5.5,0,0,1,'kitchen',1500),('propane_tank',5.45,5.42,0,0,1,'kitchen',1500),('long_life_food',6.55,5.5,0,30,1,'kitchen',1500),('cardboard_box_01',6.5,5.45,.0,20,1,'kitchen',1500),
 ('portable_generator',8.3,8.1,0,180,1.15,'storage',7000),('metal_jerrycan',8.95,7.3,0,80,1,'storage',2500),('metal_jerrycan_green',8.92,7.05,0,95,1,'storage',2200),('plastic_jerrycan',8.9,6.75,0,70,1,'storage',1500),('worn_metal_rack',8.9,5.75,0,-90,.95,'storage',3500),('wooden_crate_02',7.5,8.0,0,90,.8,'storage',1500),('wooden_crate_01',7.65,5.5,0,0,1,'storage',1500),('metal_toolbox',7.65,5.5,.35,10,1,'storage',2500),('can_rusted',8.85,5.5,.95,0,1,'storage',600),('russian_food_cans_01',8.9,5.8,.95,0,1.3,'storage',1300),('wooden_ladder',7.35,7.35,0,90,1.1,'storage',2000),('pull_chain_light_socket',8.1,6.8,2.43,0,1,'storage',2000),
 ('vintage_day_bed',-3.1,3.45,0,0,1.02,'bedroom',2600),('painted_wooden_nightstand',-1.8,3.65,0,0,.9,'bedroom',470),('alarm_clock_01',-1.7,3.6,.60,-15,1,'bedroom',2500),('vintage_oil_lamp',-1.95,3.68,.60,0,.55,'bedroom',3000),('WoodenTable_01',-3.2,.42,0,0,.75,'bedroom',950),('hanging_picture_frame_03',-1.25,3.98,1.35,0,1,'bedroom',2000),('painted_wooden_chair_01',-3.1,1.05,0,175,1,'bedroom',724),('vintage_suitcase',-.55,3.6,0,20,1,'bedroom',2000),('book_encyclopedia_set_01',-3.6,.4,.415,0,.8,'bedroom',3000),('painted_wooden_cabinet',-.62,.55,0,-90,.9,'bedroom',2200),
 ('old_bed_frame',-3.55,5.35,0,180,1,'guest',6000),('old_bed_frame',-1.6,7.5,0,0,1,'guest',6000),('painted_wooden_nightstand',-2.55,8.3,0,0,.9,'guest',470),('vintage_oil_lamp',-2.55,8.25,.60,0,.55,'guest',3000),('painted_wooden_chair_01',-.6,4.6,0,-120,1,'guest',724),('vintage_suitcase',-3.8,7.6,0,60,1,'guest',2000),('hanging_picture_frame_02',-2.6,4.18,1.45,180,.9,'guest',900),('wooden_bucket_01',-.5,8.2,0,0,1,'guest',1500),
 ('industrial_wall_lamp',2.35,-.19,1.75,0,.9,'porch',2500),('wooden_barrels_01',3.0,-.75,0,0,.75,'porch',3000),('wooden_crate_02',-.1,-.7,0,90,.8,'porch',1500),
]
MATT=[('mattress',-3.55,5.35,'guest',.84,1.9),('mattress',-1.6,7.5,'guest',.84,1.9)]
# lights: group, type, pos, energy, color irrelevant (luminance bake), radius
LIGHTS=[('E',(1.5,2.0,2.35),26,.07),('E',(1.5,6.3,2.35),20,.07),('E',(6.0,2.4,1.80),52,.10),('E',(4.95,6.7,1.80),42,.10),('E',(8.1,6.8,2.33),26,.05),('E',(-2.2,1.6,2.3),14,.07),('E',(2.35,-.48,1.98),30,.06),
 ('F',(8.12,3.80,.38),30,.16),('F',(-1.95,3.68,.98),9,.04),('F',(-2.55,8.25,.98),10,.04),('F',(.32,3.75,1.0),0,.04)]
def load_props(rooms=None):
    out=[]; cache={}
    for m,x,y,z,r,s,room,bud in PROPS:
        if s<.001 or (rooms and room not in rooms): continue
        if m not in cache:
            before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}/models/{m}/{m}.gltf'); new=[o for o in bpy.data.objects if o not in before]
            bpy.context.view_layer.update(); ms=[o for o in new if o.type=='MESH']
            for o in ms: o.data=o.data.copy(); o.data.transform(o.matrix_world); o.parent=None; o.matrix_world=Matrix()
            for o in new:
                if o.type!='MESH': bpy.data.objects.remove(o)
            bpy.ops.object.select_all(action='DESELECT')
            for o in ms: o.select_set(True)
            bpy.context.view_layer.objects.active=ms[0]
            if len(ms)>1: bpy.ops.object.join()
            o=bpy.context.view_layer.objects.active
            tri=sum(len(p.vertices)-2 for p in o.data.polygons)
            if tri>bud*1.15:
                d=o.modifiers.new('d','DECIMATE'); d.ratio=bud/tri; bpy.ops.object.modifier_apply(modifier='d')
            import bmesh; bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS'); bm.to_mesh(o.data); bm.free()
            co=np.array([v.co for v in o.data.vertices]); mn,mx=co.min(0),co.max(0)
            wallm=m.startswith(('hanging','fancy','ornate_mirror','wall_clock','power_box','industrial_wall','korean','vintage_telephone'))
            off=Vector((-(mn[0]+mx[0])/2,-mx[1] if wallm else -(mn[1]+mx[1])/2,-mn[2])); o.data.transform(Matrix.Translation(off))
            if m=='wooden_crate_02': o.data.transform(Matrix.Rotation(math.pi/2,4,'Z')) if mx[1]-mn[1]>mx[0]-mn[0] else None
            cache[m]=o.data; bpy.data.objects.remove(o)
        me=cache[m].copy(); o=bpy.data.objects.new(f'{room}_{m}',me); bpy.context.scene.collection.objects.link(o)
        me.transform(Matrix.Translation((x,y,z))@Matrix.Rotation(D(r),4,'Z')@Matrix.Scale(s,4)); o['room']=room; out.append(o)
    return out
def pack(size=2048,dens=None):
    d=dens or 120
    while True:
        items=[]
        for i,q in enumerate(quads):
            w=np.linalg.norm(q.p[1]-q.p[0])*d*q.d; h=np.linalg.norm(q.p[3]-q.p[0])*d*q.d; items.append([i,max(2,int(math.ceil(w))),max(2,int(math.ceil(h)))])
        for it in items: it.append(it[2]>it[1]); 
        rects=[(i,max(w,h)+4,min(w,h)+4,rot) for i,w,h,rot in items]; rects.sort(key=lambda r:(-r[2],-r[1])); x=y=row=0; pos={}; ok=True
        for i,w,h,rot in rects:
            if x+w>size: x=0; y+=row; row=0
            if row==0: row=h
            if y+h>size or w>size: ok=False;break
            pos[i]=(x,y,w,h,rot); x+=w
        if ok: break
        d*=.97
    for i,(x,y,w,h,rot) in pos.items():
        a,b,c,e=x+2,y+2,x+w-2,y+h-2; uv=[(a,b),(c,b),(c,e),(a,e)]
        if rot: uv=[(a,b),(a,e),(c,e),(c,b)]
        quads[i].lm=[(u/size,v/size) for u,v in uv]
    print('lightmap density px/m',round(d,1),'quads',len(quads)); return d
def arch_mesh(name,rooms=None,mats=None):
    me=bpy.data.meshes.new(name); V=[];F=[];U=[];L=[];MI=[];ms=[]
    for q in quads:
        if rooms and q.room not in rooms: continue
        k=len(V); V+=[p.tolist() for p in q.p]; F.append([k,k+1,k+2,k+3]); U+=q.uv; L+=q.lm
        if q.mat not in ms: ms.append(q.mat)
        MI.append(ms.index(q.mat))
    me.from_pydata(V,[],F); a=me.uv_layers.new(name='UVMap'); a.data.foreach_set('uv',np.array(U,'f').ravel()); b=me.uv_layers.new(name='LM'); b.data.foreach_set('uv',np.array(L,'f').ravel()); me.polygons.foreach_set('material_index',MI)
    for m in ms: me.materials.append(bpy.data.materials.get('A_'+m) or bpy.data.materials.new('A_'+m))
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); return o
def lights(group,scale=1):
    for g,p,e,r in LIGHTS:
        if g not in group or not e: continue
        l=bpy.data.lights.new('L','POINT'); l.energy=e*scale; l.shadow_soft_size=r; o=bpy.data.objects.new('L_'+g,l); o.location=p; bpy.context.scene.collection.objects.link(o)
    if 'D' in group:
        for ax,at,(a,b),r in WIN:
            x0,x1,y0,y1=ROOMS[r]; inn=1 if at in(x0,y0) else -1; l=bpy.data.lights.new('L','AREA'); l.shape='RECTANGLE'; l.size=b-a; l.size_y=.95; l.energy=95; o=bpy.data.objects.new('L_D',l); c=(a+b)/2
            o.location=(at-inn*.17,c,1.475) if ax=='x' else (c,at-inn*.17,1.475); d=Vector((inn,0,-.25)) if ax=='x' else Vector((0,inn,-.25)); o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o)
        l=bpy.data.lights.new('L','AREA'); l.size=8; l.energy=420; o=bpy.data.objects.new('L_D',l); o.location=(1.5,-7,5); o.rotation_euler=(Vector((0,.8,-.6))).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o)
def mat_tex(name,f,tint=(1,1,1)):
    m=bpy.data.materials.get(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); b=nt.nodes.new('ShaderNodeBsdfDiffuse'); t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f,check_existing=True); u=nt.nodes.new('ShaderNodeUVMap'); u.uv_map='UVMap'
    nt.links.new(u.outputs[0],t.inputs[0]); nt.links.new(t.outputs[0],b.inputs[0]); nt.links.new(b.outputs[0],o.inputs[0]); return m
def setup(props=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1)
    quads.clear(); architecture(); pack(); P=load_props() if props else []
    for n,x,y,r,wd,ln in MATT:
        me=bpy.data.meshes.new(n); 
        import bmesh; bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(wd,ln,.16),verts=bm.verts); bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.05,segments=3,affect='EDGES'); bmesh.ops.subdivide_edges(bm,edges=[e for e in bm.edges if e.calc_length()>.3],cuts=6,use_grid_fill=True); 
        for v in bm.verts: v.co.z+=.012*math.sin(v.co.x*9+v.co.y*5)*(v.co.z>0)
        bm.to_mesh(me); bm.free(); me.transform(Matrix.Translation((x,y,.44))); me.uv_layers.new(name='UVMap'); UV=me.uv_layers[0].data
        for l in me.loops: c=me.vertices[l.vertex_index].co; UV[l.index].uv=(c.x*.9,c.y*.9+c.z)
        me.materials.append(bpy.data.materials.get('mattress') or bpy.data.materials.new('mattress')); o=bpy.data.objects.new(f'{r}_mattress',me); o['room']=r; bpy.context.scene.collection.objects.link(o); P.append(o)
    mat_tex('mattress',PH+'/tex/hessian_230_diff.jpg'); return P
if __name__=='__main__':
    mode=sys.argv[1]; BL=S+'/house.blend'
    if mode=='make' or not os.path.exists(BL):
        P=setup(); A=arch_mesh('arch')
        for m in A.data.materials: mat_tex(m.name,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../game/house/tex/a_'+m.name[2:]+'.jpg'))
        print('prop tris',sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in P)); bpy.ops.wm.save_as_mainfile(filepath=BL)
    if mode=='make': sys.exit()
    bpy.ops.wm.open_mainfile(filepath=BL)
    lights('EF' if mode=='night' else 'D'); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=10; sc.cycles.use_denoising=True; sc.render.resolution_x,sc.render.resolution_y=800,360; sc.view_settings.exposure=1.2 if mode=='night' else 1.0; sc.cycles.max_bounces=4; sc.render.threads_mode='FIXED'; sc.render.threads=4
    CAM=dict(hall=((1.5,6.5,1.6),(1.5,0,1.1)),hall2=((1.4,.4,1.6),(1.6,8,1.1)),living=((3.5,4.6,1.6),(7.2,1.4,.8)),living2=((8.9,.4,1.7),(5,4.6,.7)),kitchen=((6.7,5.5,1.65),(4,8.4,.8)),guest=((-.5,4.5,1.65),(-3,7.6,.6)),bedroom=((-.5,.5,1.65),(-3,3.6,.7)),storage=((7.3,6.8,1.6),(9.2,7.0,.8)),porch=((1.5,-.2,1.52),(1.5,-4,1.2)))
    cd=bpy.data.cameras.new('c'); cd.lens_unit='FOV'; cd.angle=math.radians(88); co=bpy.data.objects.new('c',cd); sc.collection.objects.link(co); sc.camera=co
    for n in sys.argv[2:]:
        a,b=CAM[n]; co.location=a; co.rotation_euler=(Vector(b)-Vector(a)).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=f'{S}/prev/h_{mode}_{n}.png'; bpy.ops.render.render(write_still=True)
