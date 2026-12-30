import json,os
S='/tmp/claude-0/s/204499687793/scratchpad/ph/models/'
for d in sorted(os.listdir(S)):
    g=json.load(open(f'{S}{d}/{d}.gltf')); tri=sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes'] for p in m['primitives'])
    mn=[9]*3;mx=[-9]*3
    for m in g['meshes']:
        for p in m['primitives']:
            a=g['accessors'][p['attributes']['POSITION']]
            for i in range(3): mn[i]=min(mn[i],a['min'][i]);mx[i]=max(mx[i],a['max'][i])
    print(d,tri,[round(mx[i]-mn[i],2) for i in range(3)],len(g['nodes']),end=' | ')
