import sys,os,math; sys.path.insert(0,os.path.dirname(__file__))
import bpy, numpy as np, charlib as C, bchar as B
from cast import CAST
from mathutils import Vector
def build(cid,clips=None):
    c=CAST[cid]; V,parts=C.make(c); B.reset(); rig,H=B.armature(V); mats=[]
    face=[p for p in parts if getattr(p,'face',0)]; body=[p for p in parts if not getattr(p,'face',0)]
    fo=B.mesh('Face',face,rig,mats); bo=B.mesh('Body',body,rig,mats) if body else None
    B.animate(rig,H,clips); return c,V,rig,fo,bo,H
def materials(c):
    A=C.AR+'/textures/'; P=C.SCR+'/ph/tex/'; t=c['tex']; w=(1,1,1)
    B.tex_mat('skin',A+f"skin_{c['skin']}.jpg",rough=.5); B.tex_mat('eye',A+f"eyes_{t['eye']}.png",rough=.05); B.tex_mat('teeth',A+c.get('teeth','teeth_teeth_base')+'.png',color=(.75,.72,.62),rough=.3); B.tex_mat('tongue',A+'tongue_tongue01.jpg')
    B.tex_mat('brow',A+'eyebrows_eyebrow%03d.png'%(c.get('brow') or 1),color=t['hair'],alpha=True); B.tex_mat('lash',A+'eyelashes_eyelashes%02d.png'%c.get('lash',1),color=(.1,.1,.1),alpha=True)
    if c.get('outfit'):
        import glob; f=glob.glob(A+f"outfit_{c['outfit']}.*")[0]
        if 'outfit' in t: f=(glob.glob(A+f"outfit_{c['outfit']}_dye.*")+[f])[0]
        B.tex_mat('outfit',f,color=t.get('outfit',w),rough=.85)
    if c.get('shoes'): B.tex_mat('shoes',A+f"outfit_{c['shoes']}.jpg")
    if c.get('hair'): B.tex_mat('hair',A+f"hair_{c['hair']}_dye.png",color=[x*1.6 for x in t['hair']],alpha=True)
    B.tex_mat('metal',None,color=(.12,.11,.10),rough=.35)
    for k in('coat','hat','scarf','skirt'):
        if k in t:
            v=t[k]
            if isinstance(v[0],str): B.tex_mat(k,P+v[0]+'_diff.jpg',color=[min(1,x*1.7) for x in v[1]],rough=.9)
            else: B.tex_mat(k,A+f"outfit_{c['hat']}.jpg",color=v,rough=.8)
def shot(rig,clip,frame,cam,tgt,out,res=(420,640),lens=50,morph={},spp=24):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=spp; sc.cycles.use_denoising=True; sc.render.resolution_x,sc.render.resolution_y=res; sc.render.threads_mode='FIXED'; sc.render.threads=int(os.environ.get('TH','1'))
    for tr in rig.animation_data.nla_tracks: tr.mute=tr.name!=clip
    sc.frame_set(frame)
    fk=bpy.data.objects['Face'].data.shape_keys
    for k in fk.key_blocks[1:]: k.value=morph.get(k.name,0)
    if not sc.camera:
        cd=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cd); sc.collection.objects.link(co); sc.camera=co
        for loc,e,s,col in(((-1.5,-2.2,2.6),70,.6,(1,.82,.6)),((2,-1,1.8),25,1,(.55,.7,1)),((1,2,2.4),50,.5,(.6,.75,1))):
            l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=s; l.color=col; lo=bpy.data.objects.new('l',l); lo.location=loc; lo.rotation_euler=(Vector((0,0,1.3))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(lo)
        w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.05,.06,.08,1)
    co=sc.camera; co.data.lens=lens; co.location=cam; co.rotation_euler=(Vector(tgt)-Vector(cam)).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=out; bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    out=C.SCR+'/prev'; os.makedirs(out,exist_ok=True)
    for cid in sys.argv[1:]:
        c,V,rig,fo,bo,H=build(cid,['idle','hands','sit','cold']); materials(c); h=V[:,1].max()*.1; ey=C.headinfo(V)[1]*.1
        shot(rig,'cold',30,(-.5,-3.6,1.35),(0,0,h*.52),f'{out}/{cid}_a.png')
        shot(rig,'idle',1,(-.18,-.95,ey[1]+.02),(0,-.08,ey[1]-.05),f'{out}/{cid}_b.png',(420,420),60)
        shot(rig,'hands',1,(0,-1.7,ey[1]-.1),(0,0,ey[1]-.22),f'{out}/{cid}_c.png',(420,420),50,{'teeth':1})
        shot(rig,'sit',1,(1.5,-2.6,1.3),(0,-.2,.85),f'{out}/{cid}_d.png',(420,420),50)
        print(cid,'verts',len(fo.data.vertices),len(bo.data.vertices),'polys',len(fo.data.polygons),len(bo.data.polygons))
