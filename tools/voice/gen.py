# Offline voice generation for the chapters with Kokoro-82M (Apache-2.0). gen.py <lines.json> <outdir> <shard> <shards>
import json,sys,os,subprocess,zlib,numpy as np
from say import say,save
L=json.load(open(sys.argv[1])); out=sys.argv[2]; sh,n=int(sys.argv[3]),int(sys.argv[4])
C={ # voice mix, speed, pitch factor, ffmpeg colour
 'maya':({'af_kore':.6,'af_sarah':.4},.95,.97,''), 'noah':({'bm_lewis':.7,'bm_george':.3},.93,.93,''), 'alex':({'am_michael':.6,'am_puck':.4},1.03,1.0,''),
 'lena':({'af_sky':.6,'af_nicole':.4},.90,1.13,''), 'jiri':({'am_onyx':.75,'bm_lewis':.25},.84,.92,''), 'me':({'af_river':.6,'af_sarah':.4},.96,1.0,''),
 'signal':({'af_river':.6,'af_sarah':.4},.90,1.0,'highpass=f=320,lowpass=f=2900,acrusher=bits=9:mode=log:mix=.25,aecho=.8:.5:60:.18'), 'other':({'af_river':.6,'af_sarah':.4},.86,.985,'aecho=.8:.6:45|90:.22|.12'),
 'halvorsen':({'bm_george':.8,'bm_daniel':.2},.86,.95,'aecho=.8:.55:70|130:.2|.12'), 'turned':({'af_nicole':.5,'am_onyx':.5},.72,.84,'aecho=.8:.75:35|80|170:.4|.3|.2,tremolo=f=5:d=.25'),
 'moon':({'am_onyx':.5,'bf_emma':.5},.66,.62,'aecho=.8:.8:110|260|480:.5|.4|.3,bass=g=6:f=110')}
for i,(k,(who,t)) in enumerate(sorted(L.items())):
    if i%n!=sh: continue
    p=f'{out}/{k}.mp3'
    if os.path.exists(p) and os.path.getsize(p)>2000: continue
    mix,sp,pi,fx=C[who]; a=say(t.replace('...',', ').replace('PACK UP','Pack up').replace('KESH','Kesh'),mix,sp/pi if abs(pi-1)>.001 else sp); w=f'_{sh}.wav'; save(w,a)
    f=(f'asetrate={int(24000*pi)},aresample=24000,' if pi!=1 else '')+(fx+',' if fx else '')+f"silenceremove=start_periods=1:start_threshold=-48dB,loudnorm=I=-18:TP=-2:LRA=9,aresample=24000{',apad=pad_dur=0.9' if who in('moon','turned','other','halvorsen') else ''}"
    if who in('moon','turned','other','halvorsen'): f='apad=pad_dur=0.8,'+f.replace(',apad=pad_dur=0.9','')
    subprocess.run(['ffmpeg','-v','error','-y','-i',w,'-af',f,'-ac','1','-c:a','libmp3lame','-b:a','48k',p],check=True)
