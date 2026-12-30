import sys,os,glob,json; sys.path.insert(0,os.path.dirname(__file__))
import numpy as np
from PIL import Image
import warnings; warnings.filterwarnings('ignore')
G=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../game/chars')
def save(src,dst,n,alpha=False,q=88):
    if os.path.exists(dst): return
    im=Image.open(src); im=im.convert('RGBA' if alpha else 'RGB')
    if alpha:   # bleed colour under transparent texels
        a=np.asarray(im).astype('f'); m=a[...,3:]>128; mean=(a[...,:3]*m).sum((0,1))/max(1,m.sum()); a[...,:3]=np.where(m,a[...,:3],mean); im=Image.fromarray(a.astype('u1'))
    im=im.resize((n,n),Image.LANCZOS); im.save(dst,**({} if dst.endswith('png') else dict(quality=q)))
def build(cid):
    import bpy, charlib as C, skinpaint as K
    from cast import CAST; from preview import build as mk
    c,V,rig,fo,bo,H=mk(cid); A=C.AR+'/textures/'; P=C.SCR+'/ph/tex/'; T=G+'/tex/'; t=c['tex']; M={}
    bpy.ops.export_scene.gltf(filepath=f'{G}/{cid}.glb',export_format='GLB',export_materials='EXPORT',export_image_format='NONE',export_animation_mode='NLA_TRACKS',export_morph_normal=False,export_yup=True,export_def_bones=False,export_optimize_animation_size=True,export_apply=False)
    bare='_bare' if (c.get('hat') and c['hat']!='headscarf') or c.get('shave') else ''
    K.paint(c,Image.open(f"{A}skin_{c['skin']}{bare}.jpg")).save(f'{T}{cid}_skin.jpg',quality=90)
    one=[1,1,1]
    M['skin']=dict(t=f'{cid}_skin.jpg',c=one); eye=t['eye']; save(f'{A}eyes_{eye}.png',f'{T}eye_{eye}.jpg',512); M['eye']=dict(t=f'eye_{eye}.jpg',c=one)
    th=c.get('teeth','teeth_teeth_base'); save(A+th+'.png',f'{T}{th}.jpg',512); M['teeth']=dict(t=th+'.jpg',c=[.8,.76,.64]); save(A+'tongue_tongue01.jpg',T+'tongue.jpg',256); M['tongue']=dict(t='tongue.jpg',c=one)
    if c.get('brow'): n='eyebrow%03d'%c['brow']; save(f'{A}eyebrows_{n}.png',f'{T}{n}.png',512,True); M['brow']=dict(t=n+'.png',c=[x*.9 for x in t['hair']],a=1)
    n='eyelashes%02d'%c.get('lash',1); save(f'{A}eyelashes_{n}.png',f'{T}{n}.png',512,True); M['lash']=dict(t=n+'.png',c=[.08,.07,.07],a=1)
    if c.get('outfit'):
        o=c['outfit']; d='_dye' if 'outfit' in t else ''; f=glob.glob(f'{A}outfit_{o}{d}.*')[0]; save(f,f'{T}{o}{d}.jpg',1024); M['outfit']=dict(t=f'{o}{d}.jpg',c=t.get('outfit',one))
        if os.path.exists(f'{A}outfit_{o}_normal.jpg'): save(f'{A}outfit_{o}_normal.jpg',f'{T}{o}_n.jpg',1024); M['outfit']['n']=o+'_n.jpg'
    if c.get('shoes'): save(f"{A}outfit_{c['shoes']}.jpg",f"{T}{c['shoes']}.jpg",512); M['shoes']=dict(t=c['shoes']+'.jpg',c=[.55,.5,.48])
    if c.get('hair'): h=c['hair']; save(f'{A}hair_{h}_dye.png',f'{T}hair_{h}.png',1024,True); M['hair']=dict(t=f'hair_{h}.png',c=t['hair'],a=1)
    for k in('coat','hat','scarf','skirt'):
        if k not in t: continue
        v=t[k]
        if isinstance(v[0],str): save(f'{P}{v[0]}_diff.jpg',f'{T}f_{v[0]}.jpg',512); save(f'{P}{v[0]}_nor.jpg',f'{T}f_{v[0]}_n.jpg',512); M[k]=dict(t=f'f_{v[0]}.jpg',n=f'f_{v[0]}_n.jpg',c=list(v[1]),tile=1)
        else: save(f"{A}outfit_{c['hat']}.jpg",f"{T}{c['hat']}.jpg",512); M[k]=dict(t=c['hat']+'.jpg',c=list(v))
    M['metal']=dict(c=[.16,.15,.14],m=1)
    _,ey,top=C.headinfo(V); J=lambda b:[float(x)*.1 for x in C.joint(V,C.RIG[b]['head'])]
    return dict(mats=M,eye=[float(ey[1])*.1,float(ey[2])*.1],top=float(top)*.1,neck=J('neck_01'),pelvis=J('pelvis'))
if __name__=='__main__':
    for cid in sys.argv[1:]:
        r=build(cid); json.dump(r,open(f'{G}/{cid}.json','w')); print('OK',cid,os.path.getsize(f'{G}/{cid}.glb')//1024,'KB')
