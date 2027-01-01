"""What sets single models apart from the defaults of their body type: proportions (SHAPES) and graphics (FACES)."""
from face import L, T, g, hexg, LOW, SIDE, DIFF, LED, TAIL
SHAPES, FACES = {}, {}


def shape(keys, **o):
    for k in keys.split(): SHAPES.setdefault(k, {}).update(o)
def look(keys, **o):
    for k in keys.split(): FACES.setdefault(k, {}).update(o)


# upright off-roaders
shape('mercedes-benz-g-serisi-w463 land-rover-defender-l663 jeep-wrangler-jl suzuki-jimny-jb74 lada-niva-2121 mahindra-thar-ii ford-bronco-vi toyota-land-cruiser-j70 land-rover-defender-90-td5', cw=.52, ws=.36, bl=.07, gb=.05, hf=.655, hc=.685, hx1=.5, hx2=.8, bf=.665, bm=.668, br=.67, dk=.67, de=.66, yre=.975, tum=.785, fw=.90, cv=.05, cr=.04, cp=5, taf=.03, tar=.02, flare=.05, crown=.03, hcr=.02, clad=1, kink=.0, spoiler=0, swc=.06, sww=.04, swr=-.02, swd=-.02, nose=(-.08, -.01, 0, -.01, -.02, -.03), tail=(.06, .01, 0, 0, .0, .005), tailz=.06, bulge=.006, edge_c=.9, crease=.9, hood_c=.9, rows=(.0, .12, .36, .66, .92))
shape('jeep-wrangler-jl suzuki-jimny-jb74 lada-niva-2121 mahindra-thar-ii', ws=.30)
shape('suzuki-jimny-jb74 lada-niva-2121 mahindra-thar-ii', doors=2)
shape('mercedes-benz-g-serisi-w463 jeep-wrangler-jl suzuki-jimny-jb74 land-rover-defender-l663', spare=1)
shape('jeep-renegade-bu dacia-duster-ii dacia-duster-iii toyota-land-cruiser-j300 ssangyong-torres-i kia-ev9-mv hyundai-santa-fe-mx5 ford-explorer-u625 cadillac-escalade-v nissan-patrol-y62 toyota-land-cruiser-prado-j250', ws=.66, hf=.635, tum=.70, cv=.13, cr=.08, bl=.17, rails='black')
shape('land-rover-range-rover-l460 volvo-xc90-ii bmw-x5-g05 mercedes-benz-gle-v167 audi-q7-4m mercedes-benz-glb-x247', ws=.74, bl=.20, tum=.68, cr=.09, hf=.63, rails='satin')
shape('land-rover-range-rover-l460 land-rover-range-rover-evoque-l551 mini-cooper-f56 mini-cooper-r50 mini-classic-mk1 citroen-c3-iii nissan-juke-f16', blackroof=1)
shape('land-rover-range-rover-evoque-l551 toyota-c-hr-ii cupra-formentor-km lamborghini-urus-i bmw-x6-g06 renault-arkana-i porsche-cayenne-coupe-e3 mercedes-benz-gle-coupe-c167', bl=.62, br=.72, dk=.72, de=.70, yre=.915, ws=.90)
shape('tesla-model-y-i porsche-macan-95b hyundai-ioniq-5-ne kia-ev6-cv ford-mustang-mach-e-i', bl=.48, yre=.925, ws=.94)
# hatchbacks with their own stance
shape('mini-classic-mk1', tailg=1, doors=2, cw=.30, ws=.40, bl=.20, hf=.60, hc=.66, bf=.66, bm=.66, br=.66, dk=.66, de=.64, tum=.72, cv=.10, cr=.07, fo=.50, yre=.95)
shape('mini-cooper-r50 mini-cooper-f56', doors=2, ws=.52, bl=.16, hf=.60, hc=.68, tum=.72, yre=.96, swc=.24, sww=.16)
shape('fiat-500-312 fiat-500e-332 abarth-595-312', doors=2, ws=.62, bl=.26, hf=.56, hc=.665, tum=.665, cw=.22, cv=.24, yre=.93)
shape('toyota-gr-yaris-xp210 renault-megane-r-s-iv honda-civic-ek', doors=2)
shape('toyota-prius-xw60 honda-civic-type-r-fl5 tesla-model-s-palladium audi-a5-sportback-f5 volkswagen-arteon-i kia-stinger-ck', bl=.95, re=.10)
shape('volkswagen-beetle-type-1', doors=2, tailg=1, cw=.24, ws=.26, bl=.95, gb=.06, yre=.96, hf=.50, hc=.66, hump=.03, bf=.63, bm=.62, br=.58, dk=.52, de=.47, tum=.66, fw=.80, cv=.36, cr=.34, cp=2, taf=.16, tar=.10, flare=.09, crown=.07, spoiler=0, booty=.10, rgl=.40, nose=(-.12, -.05, -.02, 0, -.05, -.12), tail=(.03, .0, 0, .02, .05, .09))
shape('citroen-2cv-az', cw=.20, ws=.28, bl=.55, gb=.10, tailg=1, hf=.52, hc=.62, bf=.60, bm=.60, br=.56, dk=.50, de=.44, yre=.90, tum=.72, cv=.22, cr=.20, taf=.20, tar=.12, flare=.06, spoiler=0)
shape('citroen-ds-id-ds', cw=.30, ws=.62, re=.20, bl=.70, hf=.42, hc=.62, dk=.60, de=.48, cv=.30, cr=.18, tar=.14, tum=.68)
# rear-engined coupes
shape('porsche-911-964 porsche-911-993 porsche-911-997 porsche-911-992 porsche-930-turbo-g porsche-911-991 porsche-911-996 porsche-911-gt3-rs-992', fo=.50, cw=.28, ws=.66, re=.18, bl=1.02, hf=.50, hc=.665, bf=.645, bm=.66, br=.69, dk=.69, de=.60, hx1=.60, hx2=.88, tum=.60, fw=.84, yre=.945, cv=.26, cr=.20, cp=2.6, doors=2, flare=.045, rflare=1.6, taf=.09, tar=.10, drop=.02, hcr=-.03, ddrop=.06, tail=(.16, .05, .01, 0, .03, .07), qlight=1, mid=0)
shape('porsche-718-cayman-982 porsche-718-boxster-982', cw=.22, ws=.72, re=.62, bl=1.15, hf=.50, hc=.665, dk=.72, de=.66, cv=.26, hcr=-.03)
# front-engined GTs in the "super" group
shape('mercedes-benz-sls-amg-c197 ferrari-812-superfast-f152m dodge-viper-vx-i lexus-lfa-lf10', mid=0, cw=1.00, ws=.78, re=.14, bl=.86, hf=.48, hc=.70, bf=.66, bm=.69, br=.74, dk=.77, de=.74, fo=.42, cv=.26, cr=.18, hcr=.03, nose=(-.08, -.02, 0, -.02, -.06, -.12), tum=.58)
# two-seat roadsters and long bonnets
shape('bmw-z4-g29 honda-s2000-ap2 mazda-mx-5-na mazda-mx-5-nd', cw=.70, ws=.60, re=.34, bl=.42, mid=0)
shape('mercedes-amg-gt-c190 jaguar-f-type-x152 toyota-supra-a80 toyota-gr-supra-a90 aston-martin-vantage-vh2 aston-martin-db11-i nissan-370z-z34 nissan-z-rz34 mercedes-amg-gt-c192 aston-martin-dbs-superleggera-i ferrari-roma-f169 bmw-z4-e89', cw=.84, ws=.78, re=.16, bl=.94, fo=.42, flare=.045)
shape('mazda-rx-7-fd3s lotus-elise-s3 mclaren-720s-p14', hcr=-.02)
shape('ford-mustang-s550 chevrolet-camaro-vi dodge-challenger-lc ford-mustang-s650 dodge-challenger-iii', cw=.74, ws=.78, hf=.56, hc=.695, cv=.15, bf=.69, bm=.70, br=.735, dk=.77, de=.765, cr=.12, edge_c=.85)
# classics
shape('ford-mustang-i-fastback dodge-charger-b-body chevrolet-camaro-i chevrolet-corvette-c2-sting-ray ford-taunus-tc3 ford-capri-i', doors=2, cw=.78, ws=.56, re=.18, bl=.92, hf=.57, hc=.665, dk=.68, de=.66, tum=.68, nose=(-.10, -.05, -.02, 0, .03, .04), tail=(.10, .03, .01, 0, .01, .02), cv=.06)
shape('ferrari-250-gto-i jaguar-e-type-series-1 aston-martin-db5-i mercedes-benz-300-sl-gullwing-w198 alfa-romeo-giulia-sprint-gta-105 anadol-stc-16-i volvo-p1800-i', doors=2, cw=.84, ws=.46, re=.08, bl=.84, hf=.53, hc=.67, dk=.68, de=.58, tum=.64, cv=.22, cr=.18, cp=2.6, hcr=-.02, tar=.10)
shape('jaguar-e-type-series-1 ferrari-250-gto-i', cw=1.10, hf=.44, cv=.34, hcr=-.05)
shape('ford-gt40-mk-i lamborghini-miura-p400 lancia-stratos-hf delorean-dmc-12-i', doors=2, mid=1, cw=.12, ws=.92, re=.86, bl=1.05, hf=.42, hc=.66, bf=.64, bm=.67, br=.74, dk=.76, de=.73, tum=.58, cv=.24, cr=.12, cp=3, fo=.52, nose=(-.03, 0, -.02, -.05, -.08, -.14), hcr=-.03, bumper=None)
shape('ferrari-250-gto-i jaguar-e-type-series-1 chevrolet-corvette-c2-sting-ray', bumper=None)
shape('anadol-a1-i', doors=2)
shape('trabant-601-i', doors=2); shape('saab-900-turbo-i', doors=2, tailg=1, ws=.50, bl=.95, gb=.14, yre=.94, hf=.58)
# wedges
shape('lamborghini-countach-lp400-5000 lamborghini-diablo-l147 ferrari-testarossa-f110 ferrari-f40-tipo-f120 bmw-m1-e26 lamborghini-aventador-lb834 lamborghini-revuelto-lb744 lamborghini-murcielago-l140', cw=-.05, ws=1.32, hf=.44, cv=.18, cp=3.5, crease=.9, edge_c=.8, hood_c=.8, hcr=.01)
shape('ferrari-f40-tipo-f120 ferrari-f50-tipo-f130', wing='high')
shape('mercedes-benz-w123-i mercedes-benz-w115-i peugeot-504-i', cv=.06, hf=.60)
shape('opel-kadett-c ford-cortina-mk2 bmw-2002-i', doors=2); shape('datsun-240z-s30 toyota-2000gt-i', doors=2, tailg=1, cw=.88, ws=.50, bl=1.15, gb=.16, yre=.94, hf=.50, hc=.66, cv=.20, cr=.14, cp=2.8, bumper='chrome', spoiler=0, tum=.64, rgl=.8)
shape('cadillac-eldorado-1959', doors=2, cw=.95, ws=.55, re=-.05, bl=.62, hf=.60, hc=.66, dk=.66, de=.64, tar=.03, br=.68)
shape('smart-fortwo-c453', doors=2, cw=.10, ws=.48, bl=.12, hf=.62, hc=.68, yre=.95, tum=.72, cv=.18)
shape('renault-4-l', tailg=1, cw=.38, ws=.30, bl=.24, gb=.05, hf=.60, hc=.63, tum=.76, yre=.95, spoiler=0)
shape('volkswagen-golf-mk1 peugeot-205-i peugeot-106-i citroen-saxo-i volkswagen-scirocco-iii', doors=2)
# one-offs
shape('tesla-cybertruck-i', cw=.10, ws=.98, cabl=.80, yre=.90, hf=.60, hc=.66, bf=.68, bm=.69, br=.70, dk=.72, de=.68, crease=1, edge_c=1, hood_c=1, tedge=1, belt_c=1, tum=.66, cv=.08, cr=.03, flare=.05, peak=.05, bulge=.0, bar=0, crown=.02, nohandle=1, rows=(.0, .12, .36, .60, .80))
shape('bmw-i8-i12', cw=.25, ws=1.1, re=.60, bl=1.3)
shape('rolls-royce-phantom-viii rolls-royce-spectre-i bentley-mulsanne-i rolls-royce-ghost-ii rolls-royce-cullinan-i', hf=.645, hc=.695, cv=.10, cr=.10, cp=4, edge_c=.85, clad=0, ws=.72, bf=.68, bm=.69, br=.70)
shape('volkswagen-transporter-t6 mercedes-benz-vito-w447 volkswagen-id-buzz-i mercedes-benz-sprinter-w907 volkswagen-crafter-ii ford-transit-v363 fiat-ducato-250', hf=.50, ws=.66)
shape('togg-t10x-i', hf=.635, bl=.34, br=.70, blackroof=0, cv=.14, flush=1)
shape('togg-t10f-i', hf=.57, re=.02, bl=1.02, cv=.16, flush=1); shape('tesla-model-3-i tesla-model-y-i tesla-model-s-palladium hyundai-ioniq-5-ne xiaomi-su7-i nio-et7-i zeekr-001-i lucid-air-i mercedes-benz-eqs-v297 land-rover-range-rover-l460 ferrari-sf90-stradale-f173 porsche-911-992', flush=1, pano=1)
shape('mercedes-benz-eqs-v297 lucid-air-i porsche-panamera-971 audi-a7-c8 mercedes-benz-cls-c257', ws=1.04, re=.12, bl=1.00)

OR = lambda y=.80, r=.088, x=.74, led=1: [dict(k='round', x=x, y=y, r=r, led=led, chrome=0)]
look('mercedes-benz-g-serisi-w463', lamps=OR(.78, .100), grilles=[g(.44, .44, .64, .92, pat='h', n=4, frame='satin', bars='satin', bw=.2), LOW], tails=[T('block', v=1, sig='ring')], rplate=.13, pocket=0)
look('land-rover-defender-l663', lamps=OR(.84, .078, .78), grilles=[g(.50, .50, .78, .90, pat='hex', frame='body'), LOW], tails=[T('vert', sig='bars')])
look('jeep-wrangler-jl jeep-renegade-bu', lamps=OR(.80, .088, .70)); look('suzuki-jimny-jb74 mahindra-thar-ii lada-niva-2121', lamps=OR(.82, .084, .72, 0), grilles=[g(.50, .50, .68, .92, pat='v', pitch=.085, bw=.4, bars='gloss', r=.01), LOW], tails=[T('vert')])
look('volkswagen-beetle-type-1 citroen-2cv-az', lamps=[dict(k='round', x=.66, y=.84, r=.086)], grilles=[], tails=[dict(k='round', x=.74, y=.66, r=.062, c='s')])
look('mini-classic-mk1 fiat-500-312 fiat-500e-332 abarth-595-312', lamps=[dict(k='round', x=.72, y=.80, r=.086)]); look('fiat-500-312 fiat-500e-332 abarth-595-312', grilles=[g(.56, .58, .10, .30, pat='h', n=4, r=.03)], tails=[T('tall', sig='ring')], plate=.40)
look('porsche-911-964 porsche-911-993 porsche-930-turbo-g', lamps=[dict(k='round', x=.76, y=.92, r=.098, chrome=0)], tails=[dict(k='glass', p=[(0, .76), (.97, .74), (.97, .90), (0, .90)], wide=1, blocks=[(0, .5, 'r'), (.5, .72, 't'), (.72, 1, 'a')])])
look('dodge-challenger-lc dodge-charger-b-body', lamps=[dict(k='round', x=.62, y=.80, r=.072), dict(k='round', x=.84, y=.80, r=.072)], grilles=[g(.94, .94, .66, .94, pat='h', n=6, frame='black', dep=.05)])
look('ford-mustang-i-fastback chevrolet-camaro-i', grilles=[g(.60, .58, .64, .94, pat='hex', frame='chrome', r=.02)], tails=[dict(k='glass', p=[(.52, .60), (.90, .60), (.90, .92), (.52, .92)], blocks=[(0, .3, 's'), (.34, .64, 't'), (.68, 1, 's')])])
look('tesla-cybertruck-i', lamps=[dict(k='led', p=[(0, .94), (1, .94), (1, .985), (0, .985)], drl='mid', proj=(.9,), ind=0)], grilles=[], tails=[dict(k='led', p=[(0, .93), (1, .93), (1, .975), (0, .975)], wide=1, sig='bar')])
look('hyundai-ioniq-5-ne', lamps=[L('square', drl='two', sq=1, pr=.024)], tails=[T('boxw', sig='blocks', n=9)])
look('kia-ev6-cv', lamps=[L('blade', drl='L', sq=1)], tails=[T('wide', wide=1, sig='ring')])
look('bmw-m3-g80 bmw-m4-g82', grilles=[dict(p=[(.03, .22), (.24, .22), (.30, .52), (.29, .92), (.05, .93), (.03, .60)], pair=1, pat='h', n=9, frame='black', r=.03), SIDE], plate=.30)
look('bmw-3-serisi-e30 bmw-m3-e30 bmw-3-serisi-e36 bmw-3-serisi-e46 bmw-5-serisi-e39 bmw-m5-e39 bmw-m3-e46', grilles=[dict(p=[(.03, .66), (.15, .66), (.16, .94), (.035, .94)], pair=1, pat='v', pitch=.02, frame='chrome', fw=.008, r=.012), g(.62, .62, .10, .32, pat='h', n=4)])
look('bmw-3-serisi-e30 bmw-m3-e30', lamps=[dict(k='round', x=.46, y=.80, r=.070, chrome=0), dict(k='round', x=.72, y=.80, r=.070, chrome=0)], grilles=[g(.90, .90, .66, .93, pat='h', n=7, frame='black'), dict(p=[(.03, .66), (.14, .66), (.14, .94), (.03, .94)], pair=1, pat='v', pitch=.02, frame='chrome', fw=.009, r=.012)], inds=[])
look('ford-gt40-mk-i lamborghini-miura-p400 delorean-dmc-12-i lancia-stratos-hf', grilles=[g(.50, .50, .20, .44, pat='hex', r=.03)], rear=[dict(p=[(0, .52), (.88, .52), (.88, .88), (0, .88)], st='hex', dep=.02)])
look('nissan-gt-r-r35 nissan-skyline-gt-r-r34 nissan-skyline-gt-r-r32 chevrolet-corvette-c8 chevrolet-corvette-c2-sting-ray ferrari-testarossa-f110 ferrari-f40-tipo-f120', tails=[dict(k='round', x=.58, y=.76, r=.062, chrome=0), dict(k='round', x=.82, y=.76, r=.062, chrome=0)])
look('tofas-murat-124-124 lada-1200-2101 renault-12-toros-i', lamps=[dict(k='round', x=.76, y=.78, r=.084)])
