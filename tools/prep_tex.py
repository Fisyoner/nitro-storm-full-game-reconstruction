"""architecture textures: albedo with baked cavity/relief shading, colour graded"""
import os,sys,numpy as np; from PIL import Image
S='/tmp/claude-0/s/204499687793/scratchpad/ph/tex/'; O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../game/house/tex/'); os.makedirs(O,exist_ok=True)
G=dict(dark_wood=(.35,(.95,.85,.75),1.0),peeling_painted_wall=(.75,(1.25,1.25,1.15),1.5),dirty_tiles=(.6,(1.2,1.25,1.2),1.9),blue_plaster_weathered=(.7,(.9,.95,.95),1),old_wooden_floor_02=(.65,(.95,.9,.9),1),raw_plank_wall=(.6,(.8,.78,.78),.9),decrepit_wallpaper=(.9,(1.15,1.05,.9),1.15),damaged_plaster=(.7,(1,1,.95),1),snow_02=(.5,(1,1.02,1.08),1.05),white_plaster_rough_02=(.8,(1,.97,.9),1))
def go(n):
    a=np.asarray(Image.open(S+n+'_diff.jpg').convert('RGB').resize((1024,1024)))/255.; b=np.asarray(Image.open(S+n+'_nor.jpg').convert('RGB').resize((1024,1024)))/127.5-1
    sat,t,g=G.get(n,(.85,(1,1,1),1)); L=a.mean(2,keepdims=True); a=(L+(a-L)*sat)*np.array(t)*g
    rel=1+.55*(b[...,1]*.8-b[...,0]*.35)+.35*(b[...,2]-b[...,2].mean()); Image.fromarray((np.clip(a*rel[...,None],0,1)*255).astype('u1')).save(O+'a_'+n+'.jpg',quality=88)
if __name__=='__main__':
    import re; src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'house.py')).read(); T=re.search(r'TILE=dict\((.*?)\)',src).group(1)
    for n in re.findall(r'(\w+)=',T): go(n)
    go('hessian_230')
