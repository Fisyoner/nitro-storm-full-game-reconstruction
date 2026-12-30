"""Poly Haven (CC0) downloader: phget.tex(names,res) / phget.model(names,res)"""
import json,os,sys,urllib.request,concurrent.futures as cf
S=os.environ.get('ESIK_SRC','/tmp/claude-0/s/204499687793/scratchpad')+'/ph'
def get(u,p):
    if os.path.exists(p) and os.path.getsize(p): return p
    os.makedirs(os.path.dirname(p),exist_ok=True)
    r=urllib.request.Request(u,headers={'User-Agent':'asset-fetch/1.0'}); d=urllib.request.urlopen(r,timeout=60).read(); open(p,'wb').write(d); return p
def info(n): return json.load(open(get('https://api.polyhaven.com/files/'+n,f'{S}/info/{n}.json')))
def _tex(n,res):
    i=info(n); 
    for k,s in(('Diffuse','diff'),('nor_gl','nor'),('Rough','rough')):
        if k in i: get(i[k][res]['jpg']['url'],f'{S}/tex/{n}_{s}.jpg')
        else: print('missing',n,k,list(i))
def _model(n,res):
    g=info(n)['gltf']; r=res if res in g else sorted(g)[0]; g=g[r]['gltf']; d=f'{S}/models/{n}/'
    get(g['url'],d+n+'.gltf')
    for k,v in g['include'].items(): get(v['url'],d+k)
def run(f,names,res):
    with cf.ThreadPoolExecutor(12) as ex:
        for n,r in [(n,ex.submit(f,n,res)) for n in names]:
            try: r.result()
            except Exception as e: print('ERR',n,repr(e))
def tex(names,res='1k'): run(_tex,names,res)
def model(names,res='1k'): run(_model,names,res)
if __name__=='__main__': {'tex':tex,'model':model}[sys.argv[1]](sys.argv[3:],sys.argv[2])
