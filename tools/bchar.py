"""numpy character -> Blender armature + mesh + clips -> GLB, plus preview renders"""
import bpy, numpy as np, math, json, os
from mathutils import Matrix, Vector, Quaternion
import charlib as C
def b3(v): v=np.asarray(v); return np.stack([v[...,0],-v[...,2],v[...,1]],-1)*.1
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)

def armature(V):
    a=bpy.data.armatures.new('rig'); o=bpy.data.objects.new('Rig',a); bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o; bpy.ops.object.mode_set(mode='EDIT'); H={}
    for b,d in C.RIG.items():
        e=a.edit_bones.new(b); h=b3(C.joint(V,d['head'])); t=b3(C.joint(V,d['tail']))
        if np.linalg.norm(t-h)<.004: t=h+np.array([0,0,.03])
        e.head=Vector(h); e.tail=Vector(t); e.roll=d['roll']; H[b]=(h,t)
    for b,d in C.RIG.items():
        if d['parent']: a.edit_bones[b].parent=a.edit_bones[d['parent']]
    bpy.ops.object.mode_set(mode='OBJECT'); return o,H

def mesh(name,parts,rig,mats):
    P=np.concatenate([p.V for p in parts]); me=bpy.data.meshes.new(name); F=[];UV=[];mi=[];o=0
    for p in parts:
        k=mats.index(p.mat) if p.mat in mats else (mats.append(p.mat) or len(mats)-1)
    used=[];
    for p in parts:
        if p.mat not in used: used.append(p.mat)
        for f,t in zip(p.F,p.FT):
            F.append([i+o for i in f]); UV+=[p.UV[i] for i in t]; mi.append(used.index(p.mat))
        o+=len(p.V)
    me.from_pydata(b3(P).tolist(),[],F); u=me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv',np.array(UV,'f').ravel())
    me.polygons.foreach_set('material_index',mi); me.polygons.foreach_set('use_smooth',[True]*len(F))
    for m in used: me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m))
    ob=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(ob)
    W=np.concatenate([p.W for p in parts])
    top=np.argsort(-W,1)[:,:4]
    G=[ob.vertex_groups.new(name=b) for b in C.BONES]
    for i in range(len(W)):
        s=W[i,top[i]].sum() or 1
        for j in top[i]:
            if W[i,j]>.01: G[j].add([i],W[i,j]/s,'REPLACE')
    if any(p.morph for p in parts):
        ob.shape_key_add(name='Basis')
        for m in C.MORPHS:
            D=np.concatenate([p.morph.get(m,np.zeros_like(p.V)) for p in parts]); k=ob.shape_key_add(name=m,from_mix=False)
            k.data.foreach_set('co',(b3(P)+b3(D)).astype('f').ravel()); 
    ob.parent=rig; md=ob.modifiers.new('a','ARMATURE'); md.object=rig; me.validate(); return ob

def minrot(a,b):
    return Vector(a).normalized().rotation_difference(Vector(b).normalized())
FING=['thumb','index','middle','ring','pinky']
class Poser:
    def __init__(s,rig,H):
        s.rig,s.H=rig,H; s.rest={b:rig.data.bones[b].matrix_local.to_quaternion() for b in C.BONES}; s.par={b:C.RIG[b]['parent'] for b in C.BONES}
        s.order=[]; 
        while len(s.order)<len(C.BONES):
            for b in C.BONES:
                if b not in s.order and (not s.par[b] or s.par[b] in s.order): s.order.append(b)
        s.dir={b:Vector(H[b][1]-H[b][0]).normalized() for b in C.BONES}
        # use joint-to-joint directions for limbs
        for sd in 'lr':
            for a,b in(('upperarm','lowerarm'),('lowerarm','hand'),('thigh','calf'),('calf','foot')): s.dir[f'{a}_{sd}']=Vector(H[f'{b}_{sd}'][0]-H[f'{a}_{sd}'][0]).normalized()
        s.palm={sd:Vector(np.cross(H[f'index_01_{sd}'][0]-H[f'hand_{sd}'][0],H[f'pinky_01_{sd}'][0]-H[f'hand_{sd}'][0])).normalized()*(-1 if sd=='l' else 1) for sd in 'lr'}
    def key(s,frame,palm=None,**k):
        if palm:
            tw={}
            for it in range(2):
                Q=s.solve(None,**dict(k,twist=tw))
                for sd in 'lr':
                    h='hand_'+sd; ax=Q[h]@s.dir[h]; p=Q[h]@s.palm[sd]; t=Vector(palm[sd]); p=(p-ax*p.dot(ax)); t=(t-ax*t.dot(ax))
                    if p.length<1e-3 or t.length<1e-3: continue
                    A=math.atan2(ax.dot(p.cross(t)),p.dot(t)); 
                    if it==0: tw['lowerarm_'+sd]=A*.55
                    else: tw[h]=A
            k['twist']=tw
        s.solve(frame,**k)
    def solve(s,frame,aim={},rot={},curl={'l':.35,'r':.35},twist={}):
        Q={}
        for b in s.order:
            p=Q[s.par[b]] if s.par[b] else Quaternion(); q=p.copy()
            if b in aim: d=p@s.dir[b]; q=minrot(d,aim[b])@p
            if b in twist: ax=q@s.dir[b]; q=Quaternion(ax,twist[b])@q
            if b in rot: q=Matrix.Rotation(0,3,'X').to_quaternion()@__import__('mathutils').Euler(rot[b]).to_quaternion()@q
            f=b.split('_')[0]
            if f in FING:
                sd=b[-1]; n=int(b.split('_')[1]); cu=curl[sd]*(.45 if f=='thumb' else 1+.12*FING.index(f))
                ax=(p@s.dir[b]).cross(p@s.palm[sd]); 
                if ax.length>1e-4: q=Quaternion(ax,cu*(1 if n>1 else .8))@p
            Q[b]=q
            pq=Q[s.par[b]] if s.par[b] else Quaternion(); R=s.rest[b]; l=R.inverted()@pq.inverted()@q@R
            pb=s.rig.pose.bones[b]; pb.rotation_mode='QUATERNION'
            if frame is None: continue
            if getattr(s,'last',{}).get(b) is not None and s.last[b].dot(l)<0: l=-l
            pb.rotation_quaternion=l; pb.keyframe_insert('rotation_quaternion',frame=frame); s.__dict__.setdefault('last',{})[b]=l
        return Q
S=math.sin; TAU=2*math.pi
def arms(l,r,fl,fr,hl=None,hr=None):
    d={'upperarm_l':l,'upperarm_r':r,'lowerarm_l':fl,'lowerarm_r':fr}
    if hl: d['hand_l']=hl
    if hr: d['hand_r']=hr
    return d
# character faces -Y in blender; +X is character's left
def clip_idle(t,w=1):
    br=S(TAU*t*2)*.012; sw=S(TAU*t)*.02
    return dict(aim=arms((.20,.05,-1),(-.20,.05,-1),(.10,-.16+br,-1),(-.10,-.16+br,-1),(.02,-.18,-1),(-.02,-.18,-1)),rot={'spine_01':(sw*.3,sw,0),'spine_02':(-br*1.5,0,0),'neck_01':(br,-sw*.5,sw*1.2),'head':(br*1.5,-sw*.6,sw*2)},palm={'l':(-1,.3,0),'r':(1,.3,0)})
def clip_cold(t):
    sh=S(TAU*t*22)*.012; br=S(TAU*t*3)*.02
    return dict(aim=arms((.10,-.52+sh,-.85),(-.10,-.40-sh,-.92),(-1,-.42+br,.42),(1,-.62+br,.22),(-1,.30,.25),(1,.25,.10)),rot={'spine_01':(.06,sh,0),'spine_02':(.07+br,sh,0),'spine_03':(.05,0,0),'clavicle_l':(0,-.10,0),'clavicle_r':(0,.10,0),'neck_01':(.10,0,sh),'head':(-.06+br,0,sh*2)},curl={'l':.42,'r':.42},palm={'l':(0,1,0),'r':(0,1,0)})
def clip_talk(t):
    a=S(TAU*t); b=S(TAU*t*2+.7); c=S(TAU*t*3+2)
    return dict(aim=arms((.20,.05,-1),(-.30,-.10+.05*a,-1),(.12,-.35+.05*b,-1),(.15*a,-1,.15+.35*b),(.05,-.3,-1),(.1+.2*b,-1,.4+.3*c)),rot={'spine_02':(.02*b,0,.03*a),'neck_01':(.03*b,0,0),'head':(.05*c,.04*a,.09*b)},curl={'l':.35,'r':.25+.12*c},palm={'l':(-1,0,0),'r':(.5,.2,.8)})
def clip_hands(t):
    tr=S(TAU*t*9)*.008; b=S(TAU*t)*.015
    return dict(aim=arms((.32,-.55,-.9),(-.32,-.55,-.9),(-.06,-.72,.86+b),(.06,-.72,.86+b),(0,-.22+tr,1),(0,-.22-tr,1)),rot={'head':(.10,0,b)},curl={'l':.10,'r':.10},palm={'l':(0,-1,0),'r':(0,-1,0)})
def clip_sit(t):
    b=S(TAU*t*2)*.014; sw=S(TAU*t)*.02
    d=arms((.20,-.22,-1),(-.20,-.22,-1),(-.14,-.80,-.58),(.14,-.80,-.58),(-.10,-1,-.35),(.10,-1,-.35)); d.update({'thigh_l':(.16,-1,-.06),'thigh_r':(-.16,-1,-.06),'calf_l':(.03,.06,-1),'calf_r':(-.03,.02,-1),'foot_l':(.12,-1,-.35),'foot_r':(-.12,-1,-.35)})
    return dict(aim=d,rot={'spine_01':(.05,sw*.5,0),'spine_02':(.10+b,0,0),'spine_03':(.05,0,0),'neck_01':(.02,0,sw),'head':(-.05+b,sw,sw*2)},curl={'l':.45,'r':.45},palm={'l':(0,0,-1),'r':(0,0,-1)})
def clip_off(t):  # borrowed body: nobody has told it how to stand
    a=S(TAU*t); k=max(0,S(TAU*t*1-1.2))**6
    return dict(aim=arms((.10,.02,-1),(-.10,.02,-1),(.06,.03,-1),(-.06,.03,-1),(.0,.06,-1),(.0,.06,-1)),rot={'spine_02':(-.03,0,0),'neck_01':(.04,.12+.02*a,0),'head':(.10,.20+.03*a+.25*k,.03*a)},curl={'l':.02,'r':.02},palm={'l':(0,1,0),'r':(0,1,0)})
def clip_dead(t):
    d=arms((.95,.2,-.35),(-.85,-.1,.4),(.7,-.5,-.6),(-.3,-.35,1),(.5,-.2,-.8),(-.2,-.5,.8)); d.update({'thigh_l':(.35,-.25,-1),'thigh_r':(-.18,.05,-1),'calf_l':(-.15,.45,-1),'calf_r':(-.10,.02,-1)})
    return dict(aim=d,rot={'neck_01':(-.1,.35,.2),'head':(-.2,.3,.3)},curl={'l':.5,'r':.3})
CLIPS={'idle':(clip_idle,5,10),'cold':(clip_cold,3,48),'talk':(clip_talk,4,16),'hands':(clip_hands,3,24),'sit':(clip_sit,5,10),'off':(clip_off,7,14),'dead':(clip_dead,.2,1)}
def animate(rig,H,clips=None):
    fps=24; bpy.context.scene.render.fps=fps; rig.animation_data_create()
    for n,(fn,dur,keys) in CLIPS.items():
        if clips and n not in clips: continue
        ac=bpy.data.actions.new(n); ac.use_fake_user=True; rig.animation_data.action=ac; po=Poser(rig,H)
        for k in range(keys+1): po.key(k/keys*dur*fps,**fn(k/keys))
        tr=rig.animation_data.nla_tracks.new(); tr.name=n; st=tr.strips.new(n,0,ac); tr.mute=True
        try:
            if ac.slots and not st.action_slot: st.action_slot=ac.slots[0]
        except Exception as e: print(e)
    rig.animation_data.action=None
def tex_mat(name,img,color=(1,1,1),rough=.6,alpha=False,nrm=None,scale=None):
    m=bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
    o=nt.nodes.new('ShaderNodeOutputMaterial'); b=nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0],o.inputs[0]); b.inputs['Roughness'].default_value=rough
    if img:
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(img,check_existing=True); x=nt.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; x.inputs[7].default_value=(*color,1)
        nt.links.new(t.outputs[0],x.inputs[6]); nt.links.new(x.outputs[2],b.inputs['Base Color'])
        if alpha: nt.links.new(t.outputs[1],b.inputs['Alpha'])
    else: b.inputs['Base Color'].default_value=(*color,1)
    return m
