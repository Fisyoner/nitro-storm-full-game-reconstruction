import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import house as X, bpy, numpy as np, json, bmesh
from PIL import Image, ImageFilter
G=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../game/house'); SP=int(os.environ.get('SP','40')); SZ=2048; TH=int(os.environ.get('TH','3'))
if os.environ.get('REUSE'):   # only re-encode an earlier bake
    bpy.ops.wm.open_mainfile(filepath=X.S+'/baked.blend'); X.quads.clear(); X.architecture(); X.pack(); z=np.load(X.S+'/bake.npz'); LM=z['lm']; VC={k[2:]:z[k] for k in z.files if k!='lm'}
    PR={r:bpy.data.objects['props_'+r] for r in VC}; A={o.name[5:]:o for o in bpy.data.objects if o.name.startswith('arch_')}; tex=json.load(open(G+'/house.json'))['tex']
else:
    P=X.setup(); sc=bpy.context.scene
    for m in {q.mat for q in X.quads}: pass
    rooms=sorted({q.room for q in X.quads}); A={r:X.arch_mesh('arch_'+r,[r]) for r in rooms}
    for m in bpy.data.materials:
        if m.name.startswith('A_'): X.mat_tex(m.name,f'{G}/tex/a_{m.name[2:]}.jpg')
    # props: collect textures, subdivide coarse ones, join per room
    def split(o,L):
        bm=bmesh.new(); bm.from_mesh(o.data)
        for _ in range(3):
            e=[e for e in bm.edges if e.calc_length()>L]
            if not e: break
            bmesh.ops.subdivide_edges(bm,edges=e,cuts=1,use_grid_fill=True)
        bmesh.ops.triangulate(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free()
    big={}
    for o in P:
        if len(o.data.polygons)<3500: split(o,.17)
        for s in o.material_slots: big[s.material.name]=max(big.get(s.material.name,0),max(o.dimensions))
    tex={}
    for n,sz in big.items():
        m=bpy.data.materials[n]
        if not m.use_nodes: continue
        nt=m.node_tree; b=[x for x in nt.nodes if x.type=='BSDF_PRINCIPLED']; 
        if not b: tex[n]=None; continue
        def img(sock):
            st=[l.from_node for l in sock.links]
            while st:
                x=st.pop()
                if x.type=='TEX_IMAGE': return x.image
                for i in x.inputs: st+=[l.from_node for l in i.links]
        c=img(b[0].inputs['Base Color']); r=img(b[0].inputs['Roughness'])
        if not c: tex[n]=list(b[0].inputs['Base Color'].default_value)[:3]; continue
        def arr(i,s): a=Image.open(bpy.path.abspath(i.filepath)).convert('RGB').resize((s,s),Image.LANCZOS); return np.asarray(a)/255.
        s=1024 if sz>.75 else 512; a=arr(c,s); 
        if r: a=a*(.35+.65*arr(r,s)[...,:1])
        f='p_'+n.replace(' ','_').replace('.','_')+'.jpg'; Image.fromarray((a.clip(0,1)*255).astype('u1')).save(f'{G}/tex/{f}',quality=87); tex[n]=f
    PR={}; BY={r:[o for o in P if o['room']==r] for r in rooms}
    for r in rooms:
        L=BY[r]
        if not L: continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in L:
            while len(o.data.uv_layers)>1: o.data.uv_layers.remove(o.data.uv_layers[-1])
            if o.data.uv_layers: o.data.uv_layers[0].name='UVMap'
            for c in list(o.data.color_attributes): o.data.color_attributes.remove(c)
            o.select_set(True)
        bpy.context.view_layer.objects.active=L[0]; bpy.ops.object.join(); o=bpy.context.view_layer.objects.active; o.name='props_'+r; PR[r]=o
        c=o.data.color_attributes.new('LMV','FLOAT_COLOR','POINT'); o.data.color_attributes.active_color=c
    print('props verts',{r:len(o.data.vertices) for r,o in PR.items()},flush=True)
    sc.render.engine='CYCLES'; sc.cycles.max_bounces=5; sc.cycles.diffuse_bounces=5; sc.cycles.use_denoising=False; sc.render.threads_mode='FIXED'; sc.render.threads=TH; sc.cycles.sample_clamp_indirect=4
    im=bpy.data.images.new('LM',SZ,SZ,float_buffer=True,alpha=False)
    for m in bpy.data.materials:
        if m.name.startswith('A_'):
            nt=m.node_tree; t=nt.nodes.new('ShaderNodeTexImage'); t.image=im; u=nt.nodes.new('ShaderNodeUVMap'); u.uv_map='LM'; nt.links.new(u.outputs[0],t.inputs[0]); nt.nodes.active=t
    LM=[];VC={r:[] for r in PR}
    for g in 'EFD':
        for o in [o for o in bpy.data.objects if o.type=='LIGHT']: bpy.data.objects.remove(o)
        X.lights(g); im.pixels.foreach_set(np.zeros(SZ*SZ*4,'f'))
        for tgt,objs,n in(('VERTEX_COLORS',PR.values(),SP*5),('IMAGE_TEXTURES',A.values(),SP)):
            bpy.ops.object.select_all(action='DESELECT')
            for o in objs: o.select_set(True); bpy.context.view_layer.objects.active=o
            if tgt=='IMAGE_TEXTURES':
                for o in objs: o.data.uv_layers.active=o.data.uv_layers['LM']
            sc.cycles.samples=n; bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},target=tgt,margin=0,use_clear=(tgt!='IMAGE_TEXTURES'))
        b=np.empty(SZ*SZ*4,'f'); im.pixels.foreach_get(b); LM.append(b.reshape(SZ,SZ,4)[...,:3].mean(2).copy())
        for r,o in PR.items():
            c=o.data.color_attributes['LMV']; v=np.empty(len(o.data.vertices)*4,'f'); c.data.foreach_get('color',v); VC[r].append(v.reshape(-1,4)[:,:3].mean(1).copy())
        print('baked',g,flush=True)
    np.savez(X.S+'/bake.npz',lm=np.array(LM),**{'v_'+r:np.array(v) for r,v in VC.items()})
# filter each chart separately so nothing bleeds across seams
from scipy.ndimage import gaussian_filter, median_filter
LM=np.array(LM); out=np.zeros_like(LM)
for q in X.quads:
    u=np.array(q.lm)*SZ; x0,y0=np.round(u.min(0)).astype(int); x1,y1=np.round(u.max(0)).astype(int)
    for k in range(3):
        a=LM[k,y0:y1,x0:x1]
        if a.size==0: continue
        if min(a.shape)>24: a=median_filter(a,5,mode='nearest'); s=gaussian_filter(a,5,mode='nearest'); f=gaussian_filter(a,1.1,mode='nearest'); w=np.clip(abs(f-s)/(s+.004)*2.2-.55,0,1); w=gaussian_filter(w,2); a=s*(1-w)+f*w   # flat areas smooth, shadow edges kept
        else: a=median_filter(a,(min(3,a.shape[0]),min(21,a.shape[1])) if a.shape[1]>a.shape[0] else (min(21,a.shape[0]),min(3,a.shape[1])),mode='nearest'); a=gaussian_filter(a,(0,3) if a.shape[1]>a.shape[0] else (3,0),mode='nearest')
        out[k,max(0,y0-2):y1+2,max(0,x0-2):x1+2]=np.pad(a,((min(2,y0),2),(min(2,x0),2)),'edge')[:SZ,:SZ][:out[k,max(0,y0-2):y1+2,max(0,x0-2):x1+2].shape[0],:out[k,max(0,y0-2):y1+2,max(0,x0-2):x1+2].shape[1]]
sc_=[1.1,.7,1.2]   # brighter spots clip; keeps 8 bits for the dark half
enc=lambda L,s: np.clip(L/s,0,1)**(1/2.2)
Image.fromarray((np.stack([enc(out[k],sc_[k]) for k in range(3)],2)[::-1]*255+.5).astype('u1')).save(G+'/lightmap.png')
for r,o in PR.items():
    c=o.data.color_attributes['LMV']; v=np.ones((len(o.data.vertices),4),'f')
    for k in range(3): v[:,k]=enc(VC[r][k],sc_[k])
    c.data.foreach_set('color',v.ravel()); o.data.color_attributes.active_color=c; o.data.color_attributes.render_color_index=list(o.data.color_attributes).index(c)
json.dump(dict(scale=sc_,tex=tex,lights=[(g,p,e) for g,p,e,_ in X.LIGHTS],rooms=X.ROOMS,doors=X.DOORS),open(G+'/house.json','w'))
for o in [o for o in bpy.data.objects if o.type=='LIGHT']: bpy.data.objects.remove(o)
for o in A.values(): o.data.uv_layers.active=o.data.uv_layers['UVMap']
bpy.ops.wm.save_as_mainfile(filepath=X.S+'/baked.blend')
bpy.ops.export_scene.gltf(filepath=G+'/house.glb',export_format='GLB',export_image_format='NONE',export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_animations=False,export_yup=True)
print('DONE',sc_,os.path.getsize(G+'/house.glb')//1024,'KB')
