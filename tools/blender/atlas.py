from PIL import Image, ImageFilter
import numpy as np
from scipy import ndimage as ndi
L=['fir_tree_01','pine_tree_01','island_tree_01','island_tree_02','tree_small_02','fir_sapling_medium','jacaranda_tree','shrub_03']
A=np.zeros((4096,2048,4),np.uint8)
for r,l in enumerate(L):
    for v in range(4):
        im=Image.open(f'imp/{l}_{v}.png').convert('RGBA'); a=np.asarray(im).astype(float)
        if l=='jacaranda_tree': # purple blossom -> green plane tree
            R,G,B=a[...,0],a[...,1],a[...,2]; m=(B>G); lum=a[...,:3].mean(-1); 
            for c,k in enumerate((.72,1.0,.38)): a[...,c]=np.where(m,lum*k,a[...,c])
        # bleed colour into transparent texels
        al=a[...,3:]/255; c=a[...,:3]*al; w=al.copy()
        for s in (2,6,16,48):
            f=lambda x:ndi.uniform_filter(x,2*s+1)
            cb=np.stack([f(c[...,k]) for k in range(3)],-1); wb=f(w[...,0])[...,None]; fill=cb/np.maximum(wb,1e-4); m=(al<.02)&(wb>1e-3)&(w<.02); c=np.where(m,fill,c); w=np.where(m,1,w)
        rgb=np.where(al>.02,a[...,:3],c/np.maximum(w,1e-3)); o=np.dstack([rgb.clip(0,255),a[...,3]]).astype(np.uint8)
        A[r*512:r*512+512,v*512:v*512+512]=o
Image.fromarray(A).save('/home/user/nitro-storm-full-game-reconstruction/public/assets/tex/trees.webp',quality=84,alpha_quality=90,exact=True)
bg=Image.new('RGBA',(2048,4096),(150,180,210,255)); bg.alpha_composite(Image.fromarray(A)); bg.resize((700,1400)).convert('RGB').save('atlas.png')
