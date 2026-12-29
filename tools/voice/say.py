import json,sys,numpy as np,onnxruntime as ort,wave,re
import espeakng_loader
from phonemizer.backend.espeak.wrapper import EspeakWrapper
EspeakWrapper.set_library(espeakng_loader.get_library_path()); EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
from phonemizer import phonemize
V=json.load(open('tokenizer.json'))['model']['vocab']
so=ort.SessionOptions(); so.intra_op_num_threads=2
S=ort.InferenceSession('model.onnx',so)
def ph(t,lang):
    parts=re.split(r'([.,!?;:…—]+\s*)',t); out=''
    for p in parts:
        if re.match(r'^[.,!?;:…—]+\s*$',p): out+=p
        elif p.strip(): out+=phonemize(p.strip(),language=lang,backend='espeak',with_stress=True,strip=True)
    r=out.replace('ʲ','j').replace('r','ɹ').replace('x','k').replace('ɬ','l').replace('ɚ','əɹ').replace('ː','ː')
    return r
def voice(n): return np.fromfile(f'b/package/voices/{n}.bin',dtype=np.float32).reshape(-1,1,256)
def say(t,mix,speed=1.0):
    lang='en-gb' if list(mix)[0][0]=='b' else 'en-us'
    ids=[V[c] for c in ph(t,lang) if c in V][:505]
    st=sum(voice(k)[len(ids)]*w for k,w in mix.items())
    return S.run(None,{'input_ids':np.array([[0,*ids,0]],dtype=np.int64),'style':st.astype(np.float32),'speed':np.array([speed],dtype=np.float32)})[0].reshape(-1)
def save(p,a):
    w=wave.open(p,'wb'); w.setparams((1,2,24000,0,'NONE','')); w.writeframes((np.clip(a,-1,1)*32000).astype(np.int16).tobytes()); w.close()
if __name__=='__main__':
    import time; t=time.time(); a=say("Hold on. Something's wrong with the sky. Get inside, now!",{'bm_george':1}); save('t.wav',a); print(len(a)/24000,time.time()-t,np.abs(a).max())
