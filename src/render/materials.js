// PBR world materials: terrain, roads, buildings, structures, vegetation, water.
import * as THREE from 'three';
import { U, extend, GL_NORM } from './common.js';
const load = (u) => new Promise((ok, no) => new THREE.TextureLoader().load(u, ok, undefined, no));
const tex = async (u, srgb, rep = true) => { const t = await load(u); t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = TEX.aniso; return t; };
export const TEX = { aniso: 8 };
async function strip(u, n, srgb) { // vertical strip -> texture array + mean colour per layer
  const img = (await load(u)).image, s = img.width, c = new OffscreenCanvas(s, s), x = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(s * s * 4 * n), mean = [];
  for (let i = 0; i < n; i++) { x.drawImage(img, 0, i * s, s, s, 0, 0, s, s); const p = x.getImageData(0, 0, s, s).data; d.set(p, i * s * s * 4); let r = 0, g = 0, b = 0; for (let k = 0; k < p.length; k += 64) { r += (p[k] / 255) ** 2.2; g += (p[k + 1] / 255) ** 2.2; b += (p[k + 2] / 255) ** 2.2; } const m = p.length / 64; mean.push(new THREE.Vector3(r / m, g / m, b / m)); }
  const t = new THREE.DataArrayTexture(d, s, s, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = TEX.aniso; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return { t, mean };
}
function shopAtlas() { // Turkish shop fronts
  const N = ['MARKET', 'ECZANE', 'KEBAP SALONU', 'BERBER', 'FIRIN', 'KAHVEHANE', 'LOKANTA', 'KUAFÖR', 'KUYUMCU', 'KIRTASİYE', 'EMLAK', 'TEKEL', 'PASTANE', 'ÇİÇEKÇİ', 'NALBUR', 'TERZİ', 'MANAV', 'KASAP', 'DÖNERCİ', 'OTO YEDEK PARÇA', 'GÖZLÜK', 'AYAKKABI', 'BÜFE', 'KURU TEMİZLEME', 'ÇAY EVİ', 'PİDE • LAHMACUN', 'ELEKTRİK', 'MOBİLYA', 'SİGORTA', 'KURUYEMİŞ', 'BİJUTERİ', 'TELEFONCU'], c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d');
  const P = [['#c8102e', '#fff'], ['#0b5fa5', '#fff'], ['#f2b705', '#1b1b1b'], ['#1d7a46', '#fff'], ['#1c1c1e', '#f0d9a8'], ['#f4f1ea', '#a3182b'], ['#5b2333', '#f6e7c1'], ['#e8601c', '#fff']];
  N.forEach((t, i) => { const a = (i % 2) * 512, b = (i >> 1) * 64, [bg, fg] = P[(i * 5 + (i >> 3)) % 8]; x.fillStyle = bg; x.fillRect(a, b, 512, 64); x.fillStyle = fg; x.font = `700 ${t.length > 12 ? 34 : 44}px "Barlow Semi Condensed",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, a + 256, b + 34, 480); });
  const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = 4; return q;
}
// ground colour shared by near and far terrain -------------------------------------------------
const GROUND = /* glsl */`
uniform vec3 uMean[9]; uniform highp sampler2DArray tDA,tNA;
struct Gnd{vec3 tint;float crop;float row;};
// agricultural parcels: rotated, hashed field patchwork with seasonal crops
Gnd field(vec2 p,float fw){ Gnd g; vec2 big=floor(p/1100.);float a=h21(big)*3.1416;float cs=cos(a),sn=sin(a);vec2 q=vec2(cs*p.x-sn*p.y,sn*p.x+cs*p.y);q+=(texture(uNoise,p/5200.).rg-.5)*60.;
  float row=floor(q.y/170.);vec2 c=vec2(floor((q.x+h11(row)*90.)/(70.+h11(row+7.)*110.)),row);float r=h21(c+big*13.),r2=h21(c*1.7+big);
  vec3 wheat=mix(vec3(.10,.17,.05),vec3(.40,.325,.185),uDry),soil=vec3(.21,.145,.095),stub=vec3(.36,.305,.20),green=vec3(.085,.17,.045),sun=mix(green,vec3(.36,.29,.07),step(.3,uDry)*step(uDry,.85));
  vec3 t=r<.38?wheat:r<.58?soil:r<.74?stub:r<.9?green:sun; t=mix(t,soil*1.1,uWinter*.55); g.tint=t*(.82+.36*r2); g.crop=r<.38?1.:r<.58?0.:.6;
  float s=q.x*6.2832/ (r<.58&&r>.38?.9:.55); g.row=mix(.5+.5*sin(s),.5,smoothstep(.12,.5,fw));
  float bx=abs(fract(q.y/170.)-.5)*170.; g.tint=mix(g.tint,vec3(.20,.18,.095),smoothstep(2.4,1.2,85.-bx)); return g; }
vec3 season(vec3 c,float k){ return mix(c,mix(c*vec3(1.16,1.02,.78),c*vec3(.70,1.0,.55),uSpring),k*(.6)); }
`;
const SNOWF = /* glsl */`
float snowAt(vec3 w,vec3 n,float ns){ float s=max(uSnow,smoothstep(uSnowLine-120.,uSnowLine+260.,w.y+ns*260.-130.)); return s*smoothstep(.52,.82,n.y+ns*.18)*smoothstep(-.05,.35,s*1.25-ns*.35); }
`;
export async function buildMaterials(q) {
  const A = 'assets/tex/', M = {}; TEX.aniso = q.aniso;
  const [td, tn, ad, an, aa, a2d, a2n, pd, pn, rf, rn, cd, cn, trees] = await Promise.all([strip(A + 'terrain_d.webp', 9, true), strip(A + 'terrain_n.webp', 9, false), tex(A + 'asphalt_d.webp', 1), tex(A + 'asphalt_n.webp'), tex(A + 'asphalt_a.webp'), tex(A + 'asphalt2_d.webp', 1), tex(A + 'asphalt2_n.webp'), tex(A + 'plaster_d.webp', 1), tex(A + 'plaster_n.webp'), tex(A + 'roof_d.webp', 1), tex(A + 'roof_n.webp'), tex(A + 'concrete_d.webp', 1), tex(A + 'concrete_n.webp'), tex(A + 'trees.webp', 1, false)]);
  trees.anisotropy = 2; const g = { tDA: { value: td.t }, tNA: { value: tn.t }, uMean: { value: td.mean } };
  M.tex = { ad, an, pd, pn, rf, cd, cn, trees };
  // ------------------------------------------------------------------ terrain
  const terr = (far) => extend(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), 'terr' + far + q.terrain, {
    vpars: far === 2 ? 'varying vec2 vU;uniform vec4 uHole;' : 'attribute vec4 w0,w1;varying vec4 vA,vB;', vert: far === 2 ? 'vU=uv;' : 'vA=w0;vB=w1;',
    fpars: (far === 2 ? 'varying vec2 vU;uniform sampler2D tLC;uniform vec4 uHole;' : 'varying vec4 vA,vB;') + GROUND + SNOWF + GL_NORM + 'float gSnow,gR;vec3 gN;',
    color: /* glsl */`
      ${far === 2 ? `if(vW.x>uHole.x&&vW.z>uHole.y&&vW.x<uHole.z&&vW.z<uHole.w)discard;
      vec4 vA=vec4(0.),vB=vec4(0.); { vec2 st=vU*vec2(textureSize(tLC,0))-.5+(texture(uNoise,(vW.xz+uOrg)/1900.).rg-.5)*2.2; vec2 f=fract(st),b=floor(st); for(int i=0;i<4;i++){vec2 o=vec2(float(i&1),float(i>>1));float w=mix(1.-f.x,f.x,o.x)*mix(1.-f.y,f.y,o.y);int c=int(texelFetch(tLC,clamp(ivec2(b+o),ivec2(0),textureSize(tLC,0)-1),0).r*255.+.5);
        if(c==0)vB.z+=w;else if(c==1)vA.w+=w;else if(c==2||c==9)vA.z+=w;else if(c==3||c==11)vB.y+=w;else if(c==4)vB.x+=w;else if(c==6)vA.y+=w;else if(c==7)vB.x+=w;else vA.x+=w;} }` : ''}
      vec2 P=vW.xz+uOrg; float dist=length(vW-uEye); vec3 wn=normalize(vWN); vec4 nz=texture(uNoise,P/820.),nz2=texture(uNoise,P/97.);
      float slope=1.-wn.y, fw=length(fwidth(vW.xz));
      float W[9]; for(int i=0;i<9;i++)W[i]=0.;
      W[0]=vA.x; W[1]=vA.x*.5*nz.g+vA.y*.35; W[2]=vA.y*.8; W[3]=vA.z*.9; W[4]=vA.w; W[5]=vB.x*.75+smoothstep(.13,.3,slope+nz.r*.06)*2.6; W[6]=vB.z+vB.x*.35+vB.w*.5*nz.g; float ur=vB.y*smoothstep(.62,.40,nz2.r*.5+nz.g*.5); W[7]=0.; W[1]+=vB.y*.35*nz2.r+vB.w*.3; W[0]+=vB.y*.25*nz.r;
      vec3 far_=vec3(0.);float tot=1e-4; for(int i=0;i<9;i++){W[i]*=.55+.9*nz2[i&1]*(i>3?nz.g:nz2.g)*1.6;tot+=W[i];far_+=uMean[i]*W[i];} far_/=tot;
      Gnd F=field(P,fw); float ck=vA.z*smoothstep(.16,.06,slope); vec3 canopy=mix(vec3(.030,.052,.020),vec3(.075,.085,.028),nz.g*.7+uAutumn*.35);
      float crk=ck/(ck+.25); far_=mix(far_,F.tint*(.72+.4*nz2.g),crk*.92);
      vec3 col=far_; gR=.96; gN=wn;
      ${far ? '' : `float near=smoothstep(${q.terrain > 1 ? '190.,60.' : '90.,30.'},dist);
      if(near>0.){ int a=0,b=0;float wa=-1.,wb=-1.,wc=0.; for(int i=0;i<9;i++){float w=W[i];if(w>wa){wc=wb;wb=wa;b=a;wa=w;a=i;}else if(w>wb){wc=wb;wb=w;b=i;}else if(w>wc)wc=w;} wa-=wc;wb=max(0.,wb-wc);
        vec2 uv=P/4.; vec3 ca=texture(tDA,vec3(uv,float(a))).rgb,cb=texture(tDA,vec3(uv,float(b))).rgb; vec3 c2=texture(tDA,vec3(uv*.1719+.37,float(a))).rgb; float la=dot(ca,vec3(.33)),lb=dot(cb,vec3(.33)); float k=wb/(wa+wb+1e-4); k=smoothstep(.0,1.,clamp(k+(lb-la)*1.2*k*(1.-k)*4.,0.,1.));
        ca*=mix(vec3(1.),c2/(uMean[a]+.01),.55); vec3 d=mix(ca,cb,k); d=mix(d,F.tint*(.35+d/(far_+.04)*.5)*(.72+.5*F.row),crk); 
        vec3 na=texture(tNA,vec3(uv,float(a))).xyz*2.-1.,nb=texture(tNA,vec3(uv,float(b))).xyz*2.-1.;vec3 nn=mix(na,nb,k); nn.xy*=1.1*near; if(crk>.3)nn.x+=(F.row-.5)*.5*crk*near; gN=normalize(vec3(wn.x+nn.x,wn.y,wn.z-nn.y)); d=mix(vec3(dot(d,vec3(.3,.5,.2))),d,.72); col=mix(col,d,near); }`}
      col=mix(col,canopy*(.7+nz2.r*.7),vA.w*${far ? '.92' : 'smoothstep(700.,1500.,dist)*.9'});
      { vec3 pv=mix(vec3(.215,.205,.19),vec3(.13,.128,.125),smoothstep(.4,.6,nz.r))*(.8+.45*nz2.g); ${far ? '' : 'pv*=.72+.56*texture(tDA,vec3(P/4.,6.)).g/(uMean[6].g+.02)*.5+.05;'} col=mix(col,pv,clamp(ur+vB.y*.35,0.,1.)*.9); gN=normalize(mix(gN,wn,ur*.6)); }
      col=season(col,(vA.x+vA.y*.6)*(1.-smoothstep(.15,.3,slope))); 
      ${far ? `float ub=vB.y; if(ub>.02){vec2 c=floor(P/18.),f=fract(P/18.);float r=h21(c);vec3 rc=r<.45?vec3(.36,.14,.075):r<.7?vec3(.36,.34,.31):vec3(.44,.40,.34);rc=mix(vec3(.17,.17,.16),rc,step(.2,f.x)*step(.2,f.y));col=mix(col,mix(rc,vec3(.30,.235,.19),smoothstep(6.,24.,fw)),ub*.85);}` : ''}
      float sand=vB.z; ${far===2?'if(sand>.5){ col=vec3(.012,.040,.055); gR=.12; gN=normalize(vec3((nz2.g-.5)*.08,1.,(nz2.r-.5)*.08)); sand=0.; }':''} col=mix(col,col*.55,sand*smoothstep(2.,0.,vW.y)*.6); col*=1.-.42*uWet*(1.-crk*.3);
      gSnow=snowAt(vW,wn,nz.r*.5+nz2.g*.5); ${far===2?'if(gR<.2)gSnow=0.;':''} col=mix(col,vec3(.80,.84,.90)*(.93+.07*nz2.r),gSnow);
      diffuseColor.rgb=col; gR=mix(gR,min(gR,.62),uWet*.6);gR=mix(gR,.75,gSnow);`,
    rough: 'roughnessFactor=gR;', normal: 'normal=wToV(normalize(mix(gN,vWN,gSnow*.6)));',
    end: far === 2 ? '' : '',
  }, { ...g, ...(far === 2 ? { tLC: { value: null } } : {}) });
  M.terrain = [terr(0), terr(1), terr(1)]; M.makeFar = () => { const m = terr(2); return m; };
  // ------------------------------------------------------------------ road
  M.road = extend(new THREE.MeshStandardMaterial({ roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), 'road' + q.refl, {
    vpars: 'attribute vec4 a0;attribute vec2 a1;varying vec4 v0;varying vec2 v1,vR;', vert: 'v0=a0;v1=a1;vR=uv;', fpars: 'varying vec4 v0;varying vec2 v1,vR;uniform sampler2D tAd,tAn,tA2,tA2n;float gR,gWet,gSnow;vec3 gN;' + SNOWF + GL_NORM,
    color: /* glsl */`
      vec2 P=vW.xz+uOrg,D=vW.xz; float u=vR.x,v=vR.y,hw=v0.x,au=abs(u); float ck=v0.y; bool link=ck>15.5; float cls=floor(mod(ck+.5,16.)); float lanes=abs(v0.z); bool ow=v0.z<0.; float fl=v0.w+.5; bool lamp=mod(floor(fl),2.)>.5,tun=fl>1.9; float dj=min(v1.x,v1.y); float dist=length(vW-uEye);
      vec4 nz=texture(uNoise,P/61.),nb=texture(uNoise,P/411.); vec3 wn=normalize(vWN);
      vec3 c1=texture(tAd,D/3.2).rgb,c2=texture(tA2,D/5.12+.21).rgb; { vec3 mA=textureLod(tA2,D/5.12,8.).rgb; c2=max(mix(c2,mA,.35),mA*.74); mA=textureLod(tAd,D/3.2,8.).rgb; c1=max(c1,mA*.66); } float mixk=smoothstep(.42,.6,nb.r+nz.g*.15); vec3 base=mix(c1*1.02,c2*.95,mixk);
      float l=dot(base,vec3(.33)); base=mix(base,vec3(l),.55); float age=cls<1.5?.15:cls<4.5?.5:.95; base*=mix(.80,1.24,age*.6+.4*nb.g)*mix(.9,1.12,nz.r); base=mix(vec3(.088),base,smoothstep(420.,120.,dist)*.85+.15);
      // wheel-path polish and oil lines
      float sh=cls<.5?1.9:cls<1.5?1.5:cls<2.5?1.:cls<3.5?.6:.25; if(link)sh=.8; float use=hw-sh; float lw=(2.*use)/max(1.,lanes); float lf=abs(fract((u+use)/lw)-.5)*lw; float inl=step(au,use); float tr=inl*(smoothstep(.55,.15,abs(lf-.78))); base*=1.-.14*tr*(.6+.6*nz.g); base*=1.-.10*inl*smoothstep(.5,.1,lf);
      // repair patches + cracks
      float pr=h21(floor(vec2(v/23.,u/3.1))+floor(hw*7.)); if(pr>1.-.10*age){vec2 f=fract(vec2(v/23.,u/3.1));float m=step(.08,f.x)*step(f.x,.2+pr*.5)*step(.06,f.y)*step(f.y,.9);base*=mix(1.,.68,m);}
      float cr=texture(uNoise,P/13.).b*.6+texture(uNoise,P/5.).b*.4; float crk=smoothstep(.135,.085,cr)*age*smoothstep(.55,.8,nb.g+nz.r*.25)*smoothstep(70.,20.,dist); base*=1.-.38*crk;
      // edge grime
      base=mix(base,vec3(.20,.165,.12)*(.6+nz.g*.7),smoothstep(hw-.55*age-.12,hw+.05,au+nz.g*.35-.17)*.75*(1.-.5*step(cls,1.5)));
      // ---- markings (Turkish standard: white, dashed 6/12 rural, 3/6 urban)
      float mk=0.; float on=smoothstep(.0,1.2,dj-.6)*step(cls,5.5)*(tun?.9:1.); float urb=lamp?1.:0.;
      float eL=cls<4.5?band(au,use+.06,cls<.5?.1:.075):0.; float per=urb>.5?9.:18.,dsh=aastep(.0,min(fract(v/per)*per,per/3.-fract(v/per)*per)); 
      float ln=0.; if(lanes>1.5){ float x=(u+use)/lw; float k=floor(x+.5); if(k>.5&&k<lanes-.5){ bool mid=!ow&&abs(k-lanes*.5)<.25; float o=(x-k)*lw; if(mid){ if(lanes>3.5) ln=max(band(o,.13,.06),band(o,-.13,.06)); else if(cls<5.5){ float nj=smoothstep(34.,30.,dj); ln=band(o,0.,.065)*max(dsh,nj);} } else if(lanes>2.5||ow) ln=band(o,0.,.065)*dsh; } }
      if(cls>4.5) ln*=.0; mk=max(eL,ln)*on;
      // stop line + zebra at town junctions
      if(lamp&&cls>.5&&cls<6.5&&!link){ float d2=v1.y,d1=v1.x; float side=ow?1.:step(0.,u); if(d2>0.&&d2<14.&&cls<5.5){ mk=max(mk,step(abs(d2-5.6),.22)*side*step(au,use)); mk=max(mk,step(abs(d2-3.1),1.4)*aastep(.5,abs(fract(u/1.05)-.5)*2.)*step(au,hw-.25)*step(h21(floor(vec2(hw*31.,cls))+.5),2.)); } if(d1>0.&&d1<14.&&cls<5.5){ mk=max(mk,step(abs(d1-5.6),.22)*(ow?0.:1.-side)*step(au,use)); mk=max(mk,step(abs(d1-3.1),1.4)*aastep(.5,abs(fract(u/1.05)-.5)*2.)*step(au,hw-.25)); } }
      float wear=smoothstep(.72,.35,nz.g*.55+nz.r*.35+tr*.25*age+age*.12); mk*=mix(.35,1.,wear); vec3 mcol=vec3(.66,.66,.63);
      base=mix(base,mcol*(.75+.3*nz.r),mk*.88);
      // weather
      float rut=tr*.35; float ph=nb.r*.55+nz.r*.45-rut*.16-(au>hw-.7?.07:0.); float pud=tun?0.:smoothstep(.52-.10*uPud,.44-.10*uPud,ph)*smoothstep(.25,.8,uPud); gWet=tun?uWet*.12:uWet; gSnow=tun?0.:snowAt(vW,vec3(0.,1.,0.),nz.r*.5+nb.g*.5); float cleared=inl*smoothstep(.95,.3,lf)*(cls<5.5?.94:.55); gSnow*=1.-cleared*(1.-.45*smoothstep(.75,1.,uSnow)*step(2.5,cls));
      base*=1.-.52*gWet; base=mix(base,base*.55+vec3(.008,.009,.01),pud); base=mix(base,vec3(.72,.76,.82)*(.8+.2*nz.r),gSnow);
      diffuseColor.rgb=base; gR=mix(.86-.12*tr,.55,mk*.5); gR=mix(gR,.30+.12*nz.g,gWet); gR=mix(gR,.035,pud); gR=mix(gR,.7,gSnow); gWet=max(gWet*.42*(1.-mk*.3),pud)*(1.-gSnow);
      vec3 n1=mix(texture(tAn,D/3.2).xyz,texture(tA2n,D/5.12+.21).xyz,mixk)*2.-1.; n1.xy*=smoothstep(60.,8.,dist)*(1.-pud)*(1.-.55*gWet)*.9; 
      if(uWet>.3&&pud>.1&&!tun){ vec2 q=P*2.3; vec2 rp=vec2(0.); for(int i=0;i<2;i++){vec2 c=floor(q),f=fract(q)-.5;float r=h21(c+float(i)*17.);float t=fract(uTime*(1.1+r)+r*7.);vec2 o=(h22(c+3.)-.5)*.5;float d=length(f-o);float w=sin(d*46.-t*26.)*smoothstep(t*.55,t*.55-.12,d)*(1.-t);rp+=normalize(f-o+1e-4)*w;q=q*1.37+4.1;} n1.xy+=rp*.10*pud*uPud*smoothstep(40.,6.,dist); }
      gN=normalize(vec3(wn.x+n1.x,wn.y,wn.z-n1.y));`,
    rough: 'roughnessFactor=gR;', normal: 'normal=wToV(gN);',
    spec: /* glsl */`if(uReflOn>.5&&gWet>.02){ vec2 s=gl_FragCoord.xy/uRes; vec3 vd=normalize(uEye-vW); float fr=.03+.97*pow(1.-max(0.,dot(vd,gN)),5.); vec2 o=vec2(gN.x-vWN.x,gN.z-vWN.z)*.14; float rr=gR; float lod=rr*7.; vec3 r=textureLod(uRefl,vec2(1.-s.x-o.x*.35,s.y+o.y),lod).rgb*.5+textureLod(uRefl,vec2(1.-s.x-o.x*.35,s.y+o.y-rr*.05),lod+.7).rgb*.5; float m=clamp(gWet*1.5,0.,1.)*smoothstep(3.5,1.2,abs(vW.y-uReflY-dot(vW.xz-uEye.xz,vec2(0.)))*.5); reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,r*fr*mix(.55,1.,1.-rr*2.),m);}`,
  }, { tAd: { value: ad }, tAn: { value: an }, tA2: { value: a2d }, tA2n: { value: a2n } });
  // ------------------------------------------------------------------ buildings
  M.build = extend(new THREE.MeshStandardMaterial({ roughness: .9 }), 'build' + q.interior, {
    vpars: 'attribute vec4 bd;flat varying vec4 vB;varying vec2 vF;', vert: 'vB=bd;vF=uv;', fpars: 'flat varying vec4 vB;varying vec2 vF;uniform sampler2D tPd,tPn,tRf,tRn,tSh,tCd;float gR,gM,gS;vec3 gN,gE;' + SNOWF + GL_NORM,
    color: /* glsl */`
      float sd=vB.x,fl=vB.y,kind=vB.z,ty=mod(vB.w+.01,8.); float len=floor((vB.w+.01)/8.)/10.; vec3 wn=normalize(vWN); vec3 T=normalize(vec3(-wn.z,0.,wn.x)+vec3(1e-5,0.,0.)); gN=wn;gE=vec3(0.);gM=0.;gR=.9;gS=0.; float dist=length(vW-uEye); vec2 P=vW.xz+uOrg;
      float s1=h11(sd*91.7),s2=h11(sd*37.3+1.),s3=h11(sd*53.9+2.),s4=h11(sd*17.1+3.);
      vec3 pal; { float k=s1*9.; pal=k<1.5?vec3(.74,.67,.53):k<2.6?vec3(.77,.74,.68):k<3.5?vec3(.66,.47,.33):k<4.4?vec3(.72,.60,.36):k<5.2?vec3(.60,.63,.60):k<6.1?vec3(.55,.35,.28):k<6.8?vec3(.52,.57,.63):k<7.7?vec3(.80,.78,.74):vec3(.64,.54,.42);} if(kind<.5&&s2<.3)pal=vec3(.62,.56,.47);
      vec3 col=pal; vec2 wuv=abs(wn.y)>.5?P/3.:vec2(dot(P,T.xz),vW.y)/3.; 
      if(ty<.5){ // ---- facade
        float y=vF.y,u=vF.x; vec3 pt=texture(tPd,wuv*.9).rgb; col*=.55+pt*.72; vec4 nz=texture(uNoise,wuv*.11+sd*7.); col*=.86+.26*nz.r; 
        float nb=max(1.,floor((len-.5)/(kind>1.5?4.2:2.9+s3*1.1))),bw=len/max(nb,1.); float bi=floor(u/bw),fu=(fract(u/bw)-.5)*bw; float fh=3.05,fi=floor(y/fh),fy=y-fi*fh; bool gf=fi<.5; bool shop=kind>.5&&kind<1.5&&s4>.35&&gf; if(kind>1.5&&s2>.5)shop=false; float wid=h21(vec2(bi+sd*311.,fi*7.+floor(wn.x*9.)+floor(wn.z*5.)*3.));
        bool real=len>2.6&&y>0.&&fi<fl; if(kind<1.5&&nb<1.5&&len<4.)real=real&&s2>.4; if(kind>.5&&kind<1.5){ float bnd=band(fract(y/fh)*fh,.06,.10)*(s3>.45?1.:0.); col=mix(col,vec3(.72,.70,.66)*(.7+.4*pt.r),bnd*.7); if(s2>.55&&mod(bi+1.,2.)<.5)col*=s1>.5?vec3(.80,.72,.66):vec3(1.14,1.12,1.06); }
        // rain streaks below sills and grime near the ground
        col*=1.-.30*smoothstep(1.3,-.2,y)*(.5+nz.g); col*=1.-.16*smoothstep(.55,.9,texture(uNoise,vec2(u*.35+sd*9.,y*.025)).g);
        vec2 hs=vec2(bw*.5-.55,.68); float cy=1.62; if(kind>1.5){hs=vec2(bw*.5-.12,.85);cy=1.6;} else if(wid<.16){hs.x=min(hs.x,.42);hs.y=.42;cy=1.9;} else hs.x=min(hs.x,.72+s3*.5); if(kind>.5&&kind<1.5&&s4<.35&&gf){hs*=.85;} if(shop){hs=vec2(bw*.5-.16,1.12);cy=1.24;} if(kind<.5&&gf&&bi<.5&&nb>1.5){hs=vec2(.48,1.05);cy=1.05;}
        bool door=kind<.5&&gf&&bi<.5&&nb>1.5; vec2 w=vec2(fu,fy-cy),a=abs(w)-hs; float sdw=max(a.x,a.y); float fw=max(length(fwidth(vF)),1e-4); float vis=smoothstep(1.4,.5,fw);
        if(real){ float in_=1.-smoothstep(-fw*.6,fw*.6,sdw); float fr=(1.-smoothstep(.07-fw*.5,.07+fw*.5,abs(sdw+.03)))*(shop?.6:1.); float sill=step(abs(fu),hs.x+.1)*band(fy,cy-hs.y-.06,.05); 
          col=mix(col,vec3(.70,.69,.66),sill*.8*vis*(shop?0.:1.)); col*=1.-.35*smoothstep(.16,.0,sdw)*step(0.,sdw)*vis*.7;
          vec3 V=normalize(vW-uEye); vec3 glass=vec3(.02,.025,.03); float lit=0.; vec3 E=vec3(0.); float hr=uHour; float onp=hr>17.?smoothstep(17.,19.5,hr)*(1.-.72*smoothstep(21.5,24.5,hr)):(hr<7.5?.14+.32*smoothstep(5.2,6.6,hr)*(1.-smoothstep(6.6,7.5,hr)):0.); if(shop)onp=(hr<23.&&hr>8.)?.9:.12; if(kind>1.5)onp*=.7; lit=step(h11(wid*71.3+sd),onp*(shop?1.:.62)); vec3 warm=mix(vec3(1.,.66,.34),vec3(.86,.92,1.),step(.72,h11(wid*13.))*.9);if(shop)warm=mix(vec3(1.,.86,.66),vec3(.9,.97,1.),step(.5,h11(wid*5.)));
          #if INTERIOR
          if(dist<140.&&!door){ vec3 vt=vec3(dot(V,T),V.y,-dot(V,wn)); vt.z=max(vt.z,.04); vec2 rs=vec2(bw*.5,shop?1.35:1.38); float dp=shop?4.2:3.4; vec3 ro=vec3(clamp(fu,-rs.x*.97,rs.x*.97),clamp(fy-1.5,-rs.y*.97,rs.y*.97),0.); vec3 t3; t3.x=((vt.x>0.?rs.x:-rs.x)-ro.x)/(abs(vt.x)<1e-4?(vt.x>0.?1e-4:-1e-4):vt.x); t3.y=((vt.y>0.?rs.y:-rs.y)-ro.y)/(abs(vt.y)<1e-4?(vt.y>0.?1e-4:-1e-4):vt.y); t3.z=dp/vt.z; float t=min(t3.x,min(t3.y,t3.z)); vec3 hp=ro+vt*t; vec3 rc; float rr=h11(wid*29.); vec3 wallc=rr<.4?vec3(.55,.50,.42):rr<.7?vec3(.48,.52,.50):vec3(.58,.46,.38); if(t==t3.y)rc=vt.y>0.?vec3(.62):vec3(.24,.15,.09);else rc=wallc; if(t==t3.z){ vec2 q=hp.xy; if(shop){ float sh=step(.12,fract(q.y*1.7));vec2 it=floor(vec2(q.x*5.,q.y*1.7));rc=mix(vec3(.3,.22,.15),vec3(h21(it+wid),h21(it+wid+3.),h21(it+wid+7.))*.7,sh*step(.1,fract(q.x*5.)));} else { float pic=step(abs(q.x-.3),.45)*step(abs(q.y-.25),.3);rc=mix(rc,vec3(rr,.35,h11(rr*9.))*.5,pic); float sofa=step(q.y,-.55)*step(abs(q.x),1.1);rc=mix(rc,vec3(.22,.14,.12)+.12*rr,sofa);} } float ao=.45+.55*smoothstep(0.,.5,min(rs.x-abs(hp.x),rs.y-abs(hp.y))); rc*=ao; 
            float cur=shop?0.:step(h11(wid*3.7),.62)*smoothstep(hs.x*(.25+.6*h11(wid*8.)),hs.x*(.25+.6*h11(wid*8.))+.06,abs(fu)); if(!shop&&h11(wid*19.)<.28)cur=max(cur,.85); vec3 cc=vec3(.66,.63,.57)*(.75+.25*sin(fu*42.)); float dl=exp(-hp.z*.5); glass=mix(rc*(.05+.10*dl),cc*.22,cur); E=warm*mix(rc*(1.5-.25*length(hp.xy-vec2(0.,1.))*.5),cc*.75,cur)*lit; } else
          #endif
          E=warm*lit*(.28+.5*h11(wid*41.)); 
          if(door){glass=s3>.5?vec3(.20,.10,.05):vec3(.10,.11,.12);E*=0.;} 
          float gl=in_*(1.-fr); gR=mix(gR,door?.5:.06,gl); col=mix(col,glass,gl); float mull=shop?0.:band(fu,0.,.035)*step(.6,hs.x)*in_; vec3 fcol=s3>.3?vec3(.80):vec3(.16,.13,.11); if(kind>1.5||shop)fcol=vec3(.12,.125,.13); col=mix(col,fcol,max(fr,mull)*step(sdw,.06)); gR=mix(gR,.4,max(fr,mull)*in_); gE+=E*gl*(1.-mull)*uNight*.55*(shop?.62:1.); gE+=E*gl*(shop?.08:.02)*(1.-uNight)*vis;
          float dpn=smoothstep(.10,.0,abs(sdw))*vis*step(dist,90.); gN=normalize(gN+(abs(a.x)>abs(a.y)?T*sign(w.x):vec3(0.,sign(w.y),0.))*-.0*dpn);
          if(shop&&fy>2.42){ float bid=floor(h11(wid*7.7)*32.); vec2 q=vec2(.5-fu/bw,(fy-2.42)/(fh-2.42)); vec3 sg=texture(tSh,vec2((mod(bid,2.)+clamp(q.x,.01,.99))*.5,1.-(floor(bid*.5)+1.-clamp(q.y,.03,.97))/16.)).rgb; col=mix(col,sg*.8,step(.02,q.x)*step(q.x,.98)); gR=.4; gE+=sg*uNight*step(h11(wid*3.1),.8)*(hr<23.||hr>23.9?1.:.3)*.9; }
        }
        vec3 n=texture(tPn,wuv*.9).xyz*2.-1.; float sm=step(.5,gR)*smoothstep(50.,10.,dist)*.55; gN=normalize(gN+T*n.x*sm+vec3(0.,1.,0.)*n.y*sm);
      } else if(ty<1.5){ vec2 q=vF*vec2(.42,.40); vec3 r=texture(tRf,q).rgb; col=r*mix(vec3(.80,.74,.70),vec3(.78,.62,.54),s2)*(.72+.5*texture(uNoise,P/90.).r)*(.75+.5*s3); col=mix(col,col*vec3(.75,.8,.65),smoothstep(.6,.8,texture(uNoise,P/31.).g)*.4); vec3 n=texture(tRn,q).xyz*2.-1.; vec3 sl=normalize(vec3(0.,1.,0.)-wn*wn.y+vec3(1e-4)); gN=normalize(wn+(cross(sl,wn)*n.x+sl*n.y)*.9*smoothstep(120.,20.,dist)); gR=.8; }
      else if(ty<2.5){ vec3 c=texture(tCd,P/4.).rgb; col=c*(s2<.45?vec3(.62,.60,.57):s2<.7?vec3(.50,.27,.21):vec3(.34,.35,.36))*(.75+.5*texture(uNoise,P/37.).r); gR=.92; }
      else if(ty<3.5){ col=pal*(s3>.5?1.05:.85)*(.75+.35*texture(tPd,wuv).r); if(s2>.6&&abs(wn.y)<.3&&kind>.5)col=mix(col,s1>.5?vec3(.42,.20,.13):vec3(.46,.5,.52),.55); }
      else { col=vec3(.02,.03,.06); gR=.12; gM=.3; }
      gS=snowAt(vW,wn,texture(uNoise,P/40.).r)*step(1.,ty); col=mix(col,vec3(.8,.84,.9),gS); col*=1.-.28*uWet*step(.2,gR); gR=mix(gR,gR*.6,uWet*step(.3,wn.y)); diffuseColor.rgb=col;`,
    rough: 'roughnessFactor=gR;', metal: 'metalnessFactor=gM;', normal: 'normal=wToV(gN);', emis: 'totalEmissiveRadiance+=gE;',
  }, { tPd: { value: pd }, tPn: { value: pn }, tRf: { value: rf }, tRn: { value: rn }, tSh: { value: shopAtlas() }, tCd: { value: cd } }); M.build.defines = { ...(M.build.defines || {}), INTERIOR: q.interior ? 1 : 0 };
  // ------------------------------------------------------------------ structures (bridges, kerbs, barriers, pavements)
  M.struct = extend(new THREE.MeshStandardMaterial({ roughness: .9 }), 'struct', {
    vpars: 'attribute vec4 col;varying vec4 vC;varying vec2 vS;', vert: 'vC=col;vS=uv;', fpars: 'varying vec4 vC;varying vec2 vS;uniform sampler2D tCd,tCn;float gR,gM,gS;vec3 gN;' + SNOWF + GL_NORM,
    color: /* glsl */`vec2 P=vW.xz+uOrg;vec3 wn=normalize(vWN);float mt=step(vC.a,.3);vec2 q=abs(wn.y)>.5?P:vec2(dot(P,normalize(vec2(wn.z,-wn.x)+1e-4)),vW.y);vec3 c=texture(tCd,q/3.).rgb;float nz=texture(uNoise,q/37.).r; vec3 b=pow(vC.rgb,vec3(2.2)); vec3 col=b*(mt>.5?1.:(.45+c.r*1.25))*(.78+.44*nz); gM=mt*.85; gR=mix(.9,.38+.2*nz,mt); gN=wn; float dist=length(vW-uEye);
      if(mt<.5&&wn.y>.9&&vC.g<.64){ vec2 t=q*vec2(3.3,3.3);t.x+=.5*mod(floor(t.y),2.);vec2 f=abs(fract(t)-.5);float g=smoothstep(.5-.04-fwidth(t.x),.5-.03,max(f.x,f.y));col*=mix(1.,.62,g*smoothstep(40.,12.,dist));col*=.85+.3*h21(floor(t)); }
      vec3 n=texture(tCn,q/3.).xyz*2.-1.;if(mt<.5)gN=normalize(wn+(abs(wn.y)>.5?vec3(n.x,0.,-n.y):vec3(wn.z*n.x,n.y,-wn.x*n.x))*.5*smoothstep(40.,8.,dist)); float tun=step(abs(vC.a-.7843),.006); if(tun>.5)gN=normalize(gN-uSunDir*max(0.,dot(gN,uSunDir)+.02)); gS=snowAt(vW,wn,nz)*(1.-mt)*(1.-tun); col*=1.-.4*uWet*(1.-mt); col=mix(col,vec3(.8,.84,.9),gS); gR=mix(gR,.35,uWet*.6*(1.-mt)); diffuseColor.rgb=col;`,
    rough: 'roughnessFactor=gR;', metal: 'metalnessFactor=gM;', normal: 'normal=wToV(gN);',
  }, { tCd: { value: cd }, tCn: { value: cn } });
  // ------------------------------------------------------------------ trees: camera-facing 4-view impostors with volumetric normals
  const TV = /* glsl */`attribute vec4 tP;attribute vec2 tS;varying vec2 vT;varying vec3 vTw;varying vec3 vQ;`;
  const TB = (sh) => /* glsl */`float sc=tP.w,sp=tS.x,rn=tS.y; vec3 ce=tP.xyz; vec3 wc=(modelMatrix*vec4(ce,1.)).xyz; vec3 dir=${sh ? 'uSunDir' : 'uEye-wc'}; dir.y=0.;dir=normalize(dir+vec3(1e-4,0.,0.)); vec3 rt=vec3(dir.z,0.,-dir.x); float an=atan(dir.z,dir.x)+rn*6.283; float vw=floor(mod(an/1.5708+.5,4.)); float sway=(sin(uTime*1.3+rn*40.+wc.x*.05)*.5+sin(uTime*2.9+rn*17.)*.25)*length(uWind)*.011*sc*uv.y*uv.y; float fl=rn>.5?-1.:1.; transformed=ce+rt*(position.x*sc*fl+sway)+vec3(0.,position.y*sc,0.)+dir*(${sh ? '0.' : 'position.x*position.x*sc*-.35'}); vT=vec2((vw+uv.x)/4.,1.-(sp+1.-uv.y)/8.); vTw=wc; vQ=vec3((uv.x-.5)*2.*fl,uv.y,rn);`;
  M.trees = extend(new THREE.MeshStandardMaterial({ roughness: .95, alphaTest: .42, side: THREE.DoubleSide, }), 'trees' + q.msaa, {
    vpars: TV + '', vert: TB(false), vend: 'vWN=normalize(rt*(vQ.x*.75)+vec3(0.,.35+(vQ.y-.45)*.9,0.)+dir*.75);',
    fpars: 'varying vec2 vT;varying vec3 vTw;varying vec3 vQ;uniform sampler2D tTr;float gSn;' + GL_NORM,
    color: /* glsl */`vec4 t=texture(tTr,vT); float ds=length(vTw-uEye); float al=t.a; al=(al-.42)/max(fwidth(al),.0001)+.5; if(t.a<mix(.42,.22,smoothstep(60.,400.,ds)))discard; vec3 c=t.rgb; float sp=floor((1.-vT.y)*8.); bool con=sp<1.5||(sp>4.5&&sp<5.5); float leaf=smoothstep(-.02,.05,c.g-c.r*.92); vec3 au=mix(vec3(.42,.19,.03),vec3(.45,.30,.05),vQ.z); if(!con){ c=mix(c,au*(dot(c,vec3(.33))*5.+.1),leaf*uAutumn*(.45+.55*vQ.z)); c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.1,.95,.8),uWinter*.75*leaf*(sp==2.?.3:1.)); if(uWinter>.6&&sp!=2.&&h21(floor(vT*vec2(1400.,2800.)))<leaf*.55)discard; c=mix(c,c*vec3(1.05,1.22,.8),uSpring*leaf*.5);} else c*=vec3(.95,1.,.9); c*=.85+.35*vQ.z; gSn=max(uSnow,smoothstep(uSnowLine-60.,uSnowLine+250.,vTw.y))*smoothstep(.35,.9,dot(c,vec3(.9))*2.2+vQ.y*.4)*.75; c=mix(c,vec3(.78,.82,.88),gSn); c*=1.-.25*uWet; c*=.55+.45*smoothstep(0.,.5,vQ.y+abs(vQ.x)*.3); diffuseColor=vec4(c,1.);`,
    normal: 'normal=wToV(normalize(vWN));', spec: /* glsl */`{float bk=pow(max(0.,dot(normalize(vW-uEye),uSunDir)),3.);
      #if NUM_DIR_LIGHTS > 0
      float ss=1.;
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0
      ss=sunShadow3();
      #endif
      reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(.9,1.,.35)*bk*.16*ss; reflectedLight.directSpecular*=.2;reflectedLight.indirectSpecular*=.3;
      #endif
    }`,
  }, { tTr: { value: trees } });
  M.treeDepth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); M.treeDepth.onBeforeCompile = (s) => { s.uniforms.uTime = U.uTime; s.uniforms.uSunDir = U.uSunDir; s.uniforms.uWind = U.uWind; s.uniforms.tTr = { value: trees }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;uniform vec2 uWind;uniform vec3 uSunDir;' + TV).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + TB(true)); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vT;uniform sampler2D tTr;').replace('#include <map_fragment>', 'if(texture(tTr,vT).a<.4)discard;'); };
  // ------------------------------------------------------------------ water
  M.water = extend(new THREE.MeshStandardMaterial({ roughness: .06, transparent: true }), 'water', {
    fpars: 'vec3 gN;' + GL_NORM, color: /* glsl */`vec2 P=vW.xz+uOrg;float d=length(vW-uEye);vec2 n=vec2(0.);float am=1.;vec2 w=normalize(uWind+.01);for(int i=0;i<4;i++){float f=pow(2.1,float(i));vec2 q=P*f/61.+w*uTime*.035*sqrt(f)*(i==1?-1.:1.);vec2 e=vec2(1./256.,0.);float c=texture(uNoise,q).g;n+=vec2(c-texture(uNoise,q+e).g,c-texture(uNoise,q+e.yx).g)*am;am*=.72;} float k=(.9+length(uWind)*.5)*smoothstep(6000.,60.,d)+.12; gN=normalize(vec3(n.x*k*1.5,1.,n.y*k*1.5)); vec3 deep=mix(vec3(.006,.030,.042),vec3(.012,.055,.060),texture(uNoise,P/900.).r); diffuseColor=vec4(deep,1.);`,
    normal: 'normal=wToV(gN);', rough: 'roughnessFactor=mix(.05,.22,smoothstep(100.,3000.,length(vW-uEye)));', spec: /* glsl */`if(uReflOn>.5&&abs(vW.y-uReflY)<1.2){vec2 s=gl_FragCoord.xy/uRes;vec3 vd=normalize(uEye-vW);float fr=.02+.98*pow(1.-max(0.,dot(vd,gN)),5.);vec3 r=textureLod(uRefl,vec2(1.-s.x-gN.x*.16,s.y+gN.z*.16),1.5).rgb;reflectedLight.indirectSpecular=r*fr;}`,
  }); M.water.transparent = false;
  return M;
}
