// HDR pipeline: GTAO-style ambient occlusion, aerial perspective + volumetric fog, motion blur, bloom, auto exposure, ACES, grading.
import * as THREE from 'three';
import { U } from './common.js';
const V = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DEP = /* glsl */`precision highp float;precision highp sampler2DShadow;varying vec2 vUv;uniform sampler2D tD;uniform vec4 uP;uniform vec2 uT;uniform mat4 uCW;
float vz(float d){return uP.w>.5?uP.y/(d+uP.x):uP.y/((d*2.-1.)+uP.x);} float raw(vec2 u){return textureLod(tD,u,0.).r;} float lin(vec2 u){return vz(raw(u));} bool isSky(float d){return uP.w>.5?d<=1e-9:d>=.9999985;}
vec3 vpos(vec2 u,float z){return vec3((u*2.-1.)*uT*z,-z);}`;
const AO = DEP + /* glsl */`uniform vec2 uR;uniform float uF;out vec4 o;
vec2 sn(vec2 u){vec2 S=vec2(textureSize(tD,0));return (floor(u*S)+.5)/S;} vec3 PP(vec2 u){u=sn(u);return vpos(u,lin(u));}
void main(){ vec2 c0=sn(vUv); float d=raw(c0); if(isSky(d)){o=vec4(1.);return;} float z=vz(d); vec3 p=vpos(c0,z); vec2 e=1./vec2(textureSize(tD,0)); vec3 dx1=PP(c0+vec2(e.x,0.))-p,dx2=p-PP(c0-vec2(e.x,0.)),dy1=PP(c0+vec2(0.,e.y))-p,dy2=p-PP(c0-vec2(0.,e.y)); vec3 n=normalize(cross(abs(dx1.z)<abs(dx2.z)?dx1:dx2,abs(dy1.z)<abs(dy2.z)?dy1:dy2)); vec3 v=normalize(-p);
  float R=mix(.35,2.6,smoothstep(1.2,14.,z)); float pr=clamp(R/(z*uT.y)*.5,.004,.16); float nz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float occ=0.; const int D=3,S=5;
  for(int i=0;i<D;i++){ float a=(float(i)+nz)*3.14159/float(D); vec2 dr=vec2(cos(a),sin(a)*uR.x/uR.y)*pr; vec3 sd=vec3(cos(a),sin(a),0.); vec3 od=sd-dot(sd,v)*v; vec3 ax=normalize(cross(sd,v)); vec3 pn=n-ax*dot(n,ax); float ln=length(pn); float cN=clamp(dot(pn,v)/max(ln,1e-4),-1.,1.); float N=sign(dot(od,pn))*acos(cN); float h1=-1.,h2=-1.; 
    for(int j=0;j<S;j++){ float t=(float(j)+.35+nz*.6)/float(S);t*=t; vec2 q=dr*t; vec3 a1=PP(c0+q)-p,a2=PP(c0-q)-p; float l1=length(a1),l2=length(a2); h1=max(h1,mix(dot(a1/l1,v),-1.,smoothstep(R*.5,R*1.3,l1))); h2=max(h2,mix(dot(a2/l2,v),-1.,smoothstep(R*.5,R*1.3,l2))); }
    float t1=N+min(acos(clamp(h1,-1.,1.))-N,1.5708),t2=N+max(-acos(clamp(h2,-1.,1.))-N,-1.5708); occ+=ln*.25*((cN+2.*t1*sin(N)-cos(2.*t1-N))+(cN+2.*t2*sin(N)-cos(2.*t2-N))); }
  float ao=clamp(occ/float(D),0.,1.); ao=mix(ao,1.,smoothstep(90.,260.,z)); o=vec4(ao,z/400.,0.,1.);}`;
const BLUR = /* glsl */`precision highp float;varying vec2 vUv;uniform sampler2D tA;uniform vec2 uD;out vec4 o;void main(){vec2 c=texture(tA,vUv).rg;float s=c.r,w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 q=texture(tA,vUv+uD*float(i)).rg;float k=exp(-float(i*i)*.14)*exp(-abs(q.g-c.g)*400./(c.g*400.*.04+.05));s+=q.r*k;w+=k;}o=vec4(s/w,c.g,0.,1.);}`;
// in-scattering + transmittance at half resolution
const FOG = DEP + /* glsl */`uniform sampler2D tL,uNoise;uniform vec3 uE,uSun,uSC;uniform float uHz,uH0,uAlt,uTime,uVS,uNight;uniform vec2 uOrg;out vec4 o;
#if CASC>0
uniform sampler2DShadow sh0;uniform mat4 sm0;
#if CASC>1
uniform sampler2DShadow sh1;uniform mat4 sm1;
#endif
float shd(vec3 p){vec4 c;
#if CASC>1
c=sm1*vec4(p,1.);if(all(lessThan(abs(c.xyz-.5),vec3(.49))))return texture(sh1,vec3(c.xy,c.z BIAS .0006));
#endif
c=sm0*vec4(p,1.);if(all(lessThan(abs(c.xyz-.5),vec3(.49))))return texture(sh0,vec3(c.xy,c.z BIAS .0003));return 1.;}
#else
float shd(vec3 p){return 1.;}
#endif
vec3 L(vec3 d){float e=asin(clamp(d.y,-1.,1.))/1.5707963;return textureLod(tL,vec2(atan(d.x,d.z)/6.2831853+.5,.5+.5*sign(e)*sqrt(abs(e))),0.).rgb;}
float od(vec3 a,vec3 d,float t,float b,float H,float h0){float k=d.y/H;float y=exp(-max(a.y-h0,-60.)/H);return b*y*(abs(k*t)<1e-3?t:(1.-exp(-clamp(k*t,-40.,40.)))/k);}
void main(){ float dd=raw(vUv); bool sky=isSky(dd); float z=sky?60000.:vz(dd); vec3 vp=vpos(vUv,z); float t=length(vp); vec3 d=normalize(mat3(uCW)*vp); 
  float b1=(1.1e-5+uHz*2.1e-5),b2=uHz>8.?uHz*3.2e-4:uHz*1.1e-5; float a=od(uE,d,t,b1,1500.,0.)+od(uE,d,t,b2,uHz>8.?70.:120.,uH0); float T=exp(-a); vec3 dh=normalize(vec3(d.x,max(d.y*.5,.03),d.z)); vec3 S=L(dh)*.55+L(normalize(vec3(d.x,.22,d.z)))*.45; float mu=dot(d,uSun); S+=uSC*.045*pow(max(mu,0.),12.)*(.3+min(uHz,3.)*.25); vec3 ins=S*(1.-T); if(sky){ T=uHz>8.?exp(-min(a,30.)*.9):1.-smoothstep(.10,-.02,d.y)*.35*min(1.,uHz*.5); ins=S*(1.-T);}
  #if STEPS>0
  { float mx=min(t,uHz>8.?140.:220.); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float ds=mx/float(STEPS); float acc=0.; for(int i=0;i<STEPS;i++){ float s=(float(i)+j)*ds; vec3 p=uE+d*s; vec2 nuv=(p.xz+uOrg)/73.+uTime*.01; float nn=.55+.9*texture(uNoise,nuv+p.y*.02).r; acc+=shd(p)*nn*exp(-s*.004)*ds; } float g=.72; float ph=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.08+.012; ins+=uSC*ph*acc*uVS*(.00006+uHz*.00016)*T; }
  #endif
  o=vec4(ins,T);}`;
const COMP = DEP + /* glsl */`uniform sampler2D tC,tA,tF;uniform vec2 uR;uniform float uAO;out vec4 o;
void main(){ vec4 c=texture(tC,vUv); float d=raw(vUv); float z=min(vz(d),60000.); float ao=1.; vec2 e=1./vec2(textureSize(tF,0)); vec2 f=vUv*vec2(textureSize(tF,0))-.5; vec2 b=(floor(f)+.5)*e; f=fract(f);
  if(!isSky(d)&&uAO>0.){ float w=0.,s=0.; for(int i=0;i<4;i++){vec2 q=vec2(i&1,i>>1);vec2 a=texture(tA,b+q*e).rg;float k=(mix(1.-f.x,f.x,q.x)*mix(1.-f.y,f.y,q.y)+.01)/(.02+abs(a.g*400.-z)/z*8.);s+=a.r*k;w+=k;} ao=mix(1.,s/w,uAO); float l=dot(c.rgb,vec3(.3,.6,.1)); ao=mix(ao,1.,smoothstep(3.,12.,l)*.6); }
  vec4 fg=texture(tF,vUv); if(!isSky(d)){ float w=0.;vec4 s=vec4(0.); vec2 b9=(floor(vUv*vec2(textureSize(tF,0)))+.5)*e; for(int i=0;i<9;i++){vec2 q=vec2(i%3-1,i/3-1);vec2 u=b9+q*e;float k=1./(.03+abs(min(lin(u),60000.)-z)/z*6.);s+=texture(tF,u)*k;w+=k;} fg=s/w; }
  o=vec4(c.rgb*ao*fg.a+fg.rgb,c.a);}`;
const MB = DEP + /* glsl */`uniform sampler2D tC;uniform mat4 uPV;uniform float uK;out vec4 o;
void main(){ vec4 c=texture(tC,vUv); float d=raw(vUv); float z=min(vz(d),8000.); vec4 w=uCW*vec4(vpos(vUv,z),1.); vec4 p=uPV*w; vec2 q=p.xy/p.w*.5+.5; vec2 v=(vUv-q)*uK; float l=length(v); if(c.a<.6||z<2.3||p.w<=0.||l<.0006){o=c;return;} v*=min(1.,.045/l); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5; vec3 s=c.rgb;float n=1.; for(int i=-4;i<=4;i++){if(i==0)continue;vec2 u=vUv+v*(float(i)+j)/8.;vec4 t=texture(tC,clamp(u,.001,.999));float k=step(.6,t.a);s+=min(t.rgb,vec3(60.))*k;n+=k;} o=vec4(s/n,c.a);}`;
const DOWN = /* glsl */`precision highp float;varying vec2 vUv;uniform sampler2D tC;uniform float uFst;out vec4 o;vec3 S(vec2 a){vec3 c=min(texture(tC,vUv+a/vec2(textureSize(tC,0))).rgb,vec3(400.));if(uFst>.5)c/=1.+max(c.r,max(c.g,c.b))*.05;return c;}void main(){vec3 a=S(vec2(0.))*.125+(S(vec2(-1.,-1.))+S(vec2(1.,-1.))+S(vec2(-1.,1.))+S(vec2(1.,1.)))*.125+(S(vec2(-2.,0.))+S(vec2(2.,0.))+S(vec2(0.,2.))+S(vec2(0.,-2.)))*.0625+(S(vec2(-2.,-2.))+S(vec2(2.,-2.))+S(vec2(-2.,2.))+S(vec2(2.,2.)))*.03125;o=vec4(max(a,0.),1.);}`;
const UP = /* glsl */`precision highp float;varying vec2 vUv;uniform sampler2D tC,tB;uniform float uK;out vec4 o;void main(){vec2 e=1./vec2(textureSize(tC,0));vec3 s=texture(tC,vUv).rgb*4.;s+=(texture(tC,vUv+vec2(e.x,0.)).rgb+texture(tC,vUv-vec2(e.x,0.)).rgb+texture(tC,vUv+vec2(0.,e.y)).rgb+texture(tC,vUv-vec2(0.,e.y)).rgb)*2.;s+=texture(tC,vUv+e).rgb+texture(tC,vUv-e).rgb+texture(tC,vUv+vec2(e.x,-e.y)).rgb+texture(tC,vUv+vec2(-e.x,e.y)).rgb;o=vec4(mix(texture(tB,vUv).rgb,s/16.,uK),1.);}`;
const EXPO = /* glsl */`precision highp float;uniform sampler2D tB,tP;uniform float uK,uBias;out vec4 o;void main(){float l=0.,w=0.;for(int y=0;y<6;y++)for(int x=0;x<8;x++){vec2 u=(vec2(x,y)+.5)/vec2(8.,6.);float k=1.-.6*length(u-vec2(.5,.45));vec3 c=texture(tB,u).rgb;l+=log2(dot(c,vec3(.25,.6,.15))+1e-4)*k;w+=k;}l=exp2(l/w);float t=clamp(.125/pow(max(l,.0008),.86)*uBias,.055,14.);float p=texture(tP,vec2(.5)).r;o=vec4(uK>=1.||p<=0.?t:mix(p,t,uK),l,0.,1.);}`;
const FINAL = /* glsl */`precision highp float;varying vec2 vUv;uniform sampler2D tC,tB,tE,uNoise;uniform float uBl,uTime,uSat,uCon,uGrain,uVig,uFx,uRain,uWarm,uFade;uniform vec2 uR;out vec4 o;
vec3 RRT(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
vec3 aces(vec3 c){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);return clamp(B*RRT(A*(c/.6)),0.,1.);}
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 T(vec2 u){return min(texture(tC,u).rgb,vec3(900.));}
vec3 tm(vec2 u){float e=texture(tE,vec2(.5)).r;return aces((T(u)+texture(tB,u).rgb*uBl)*e);}
void main(){ vec2 u=vUv; if(uRain>.01){ vec2 g=u*vec2(uR.x/uR.y,1.)*9.; for(int i=0;i<2;i++){ vec2 id=floor(g),f=fract(g)-.5; vec4 r=texture(uNoise,(id+.5)/256.*37.3+float(i)*.31); float lf=fract(uTime*(.10+r.g*.16)+r.a*9.); vec2 pt=(vec2(r.r,r.b)-.5)*.7; float rd=.05+.13*r.a; float dr=length(f-pt); float m=smoothstep(rd,rd*.55,dr)*smoothstep(1.,.7,lf)*step(r.a,uRain*.55); u+=(f-pt)*m*-.14; g=g*1.9+3.7; } }
  vec3 c; if(uFx>.5){ vec2 e=1./uR; vec3 m=tm(u); float a=lum(tm(u+vec2(-e.x,-e.y))),b=lum(tm(u+vec2(e.x,-e.y))),d=lum(tm(u+vec2(-e.x,e.y))),f=lum(tm(u+e)),l=lum(m); float mn=min(l,min(min(a,b),min(d,f))),mx=max(l,max(max(a,b),max(d,f))); if(mx-mn<max(.03,mx*.1))c=m;else{ vec2 dr=vec2(-((a+b)-(d+f)),(a+d)-(b+f)); float rc=max((a+b+d+f)*.03125,.0078); dr=clamp(dr/(min(abs(dr.x),abs(dr.y))+rc),-8.,8.)*e; vec3 A=.5*(tm(u+dr*(1./3.-.5))+tm(u+dr*(2./3.-.5))),B=A*.5+.25*(tm(u-dr*.5)+tm(u+dr*.5)); float q=lum(B);c=(q<mn||q>mx)?A:B;} } else c=tm(u);
  // colour grading: split toning, contrast around mid grey, saturation
  float l=lum(c); c=mix(vec3(l),c,uSat); c=mix(c,c*vec3(1.04,1.0,.95),smoothstep(.3,.9,l)*uWarm)+vec3(-.004,.0005,.008)*(1.-smoothstep(0.,.4,l)); c=pow(max(c,0.),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),uCon);
  vec2 q=vUv-.5; c*=1.-uVig*smoothstep(.25,.95,length(q*vec2(1.,.85))*1.25); c+=(texture(uNoise,gl_FragCoord.xy/256.+fract(uTime*7.13)).a-.5)*uGrain*(1.-l*.6); o=vec4(c*uFade,1.);}`;
export class Post {
  constructor(r, q) { this.r = r; this.q = q; this.rev = r.capabilities.reversedDepthBuffer; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.pv = new THREE.Matrix4(); this.pvOk = false; this.fade = 1; this.w = 0;
    const mk = (f, u, d) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V, fragmentShader: f, uniforms: u, defines: d, depthTest: false, depthWrite: false, toneMapped: false }); const t = () => ({ value: null }), D = (this.D = { tD: t(), uP: { value: new THREE.Vector4() }, uT: { value: new THREE.Vector2() }, uCW: { value: new THREE.Matrix4() } });
    this.ao = mk(AO, { ...D, uR: { value: new THREE.Vector2() }, uF: { value: 0 } }); this.blur = mk(BLUR, { tA: t(), uD: { value: new THREE.Vector2() } });
    this.fogM = mk(FOG.replaceAll('BIAS', this.rev ? '+' : '-'), { ...D, tL: t(), uNoise: U.uNoise, uE: { value: new THREE.Vector3() }, uSun: U.uSunDir, uSC: { value: new THREE.Color() }, uHz: { value: 1 }, uH0: { value: 0 }, uAlt: { value: 0 }, uTime: U.uTime, uVS: { value: 1 }, uNight: U.uNight, uOrg: U.uOrg, sh0: t(), sm0: t(), sh1: t(), sm1: t() }, { CASC: Math.min(2, q.cascades), STEPS: q.volume });
    this.comp = mk(COMP, { ...D, tC: t(), tA: t(), tF: t(), uR: { value: new THREE.Vector2() }, uAO: { value: q.ao ? 1 : 0 } }); this.mb = mk(MB, { ...D, tC: t(), uPV: { value: new THREE.Matrix4() }, uK: { value: .5 } }); this.down = mk(DOWN, { tC: t(), uFst: { value: 0 } }); this.up = mk(UP, { tC: t(), tB: t(), uK: { value: .6 } }); this.exp = mk(EXPO, { tB: t(), tP: t(), uK: { value: 1 }, uBias: { value: 1 } });
    this.fin = mk(FINAL, { tC: t(), tB: t(), tE: t(), uNoise: U.uNoise, uBl: { value: .07 }, uTime: U.uTime, uSat: { value: 1 }, uCon: { value: .18 }, uGrain: { value: .022 }, uVig: { value: .32 }, uFx: { value: q.msaa ? 0 : 1 }, uRain: { value: 0 }, uWarm: { value: 1 }, uFade: { value: 1 }, uR: { value: new THREE.Vector2() } });
    const e = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); this.e = [e(), e()]; this.ef = 0; this.first = true; }
  size(w, h) { if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.free(); const q = this.q, H = THREE.HalfFloatType, mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: H, depthBuffer: false, ...o });
    const dt = new THREE.DepthTexture(w, h, this.rev ? THREE.FloatType : THREE.UnsignedIntType); dt.format = THREE.DepthFormat; this.main = mk(w, h, { depthBuffer: true, depthTexture: dt, samples: q.msaa }); this.hw = w >> 1; this.hh = h >> 1; this.aoA = mk(this.hw, this.hh); this.aoB = mk(this.hw, this.hh); this.fg = mk(this.hw, this.hh, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.aoA.texture.minFilter = this.aoA.texture.magFilter = this.aoB.texture.minFilter = this.aoB.texture.magFilter = THREE.NearestFilter; this.c1 = mk(w, h); if (q.mblur) this.c2 = mk(w, h); this.bl = []; let a = w >> 1, b = h >> 1; for (let i = 0; i < q.bloom && a > 4 && b > 4; i++) { this.bl.push([mk(a, b), mk(a, b)]); a >>= 1; b >>= 1; } U.uRes.value.set(w, h); this.pvOk = false; }
  free() { for (const k of ['main', 'aoA', 'aoB', 'fg', 'c1', 'c2']) { this[k]?.depthTexture?.dispose(); this[k]?.dispose(); this[k] = null; } this.bl?.flat().forEach((t) => t.dispose()); }
  pass(m, t) { this.mesh.material = m; this.r.setRenderTarget(t); this.r.render(this.scene, this.cam); }
  render(scene, cam, sky, dt, o) {
    const r = this.r, q = this.q; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); const D = this.D, e = cam.projectionMatrix.elements; D.tD.value = this.main.depthTexture; D.uP.value.set(e[10], e[14], 0, this.rev ? 1 : 0); D.uT.value.set(1 / e[0], 1 / e[5]); D.uCW.value.copy(cam.matrixWorld); if (this.rev) {/* z = B/(d+A) */ }
    if (q.ao) { this.ao.uniforms.uR.value.set(this.w, this.h); this.pass(this.ao, this.aoA); this.blur.uniforms.tA.value = this.aoA.texture; this.blur.uniforms.uD.value.set(1 / this.hw, 0); this.pass(this.blur, this.aoB); this.blur.uniforms.tA.value = this.aoB.texture; this.blur.uniforms.uD.value.set(0, 1 / this.hh); this.pass(this.blur, this.aoA); }
    const f = this.fogM.uniforms; f.tL.value = sky.lut.texture; f.uE.value.setFromMatrixPosition(cam.matrixWorld); f.uSC.value.copy(sky.sunC); f.uHz.value = sky.cur.haze * (1 - sky.tunnel * .9); f.uH0.value = o.ground; f.uVS.value = (1 - sky.tunnel); sky.sun.slice(0, 2).forEach((l, i) => { if (q.cascades > i) { f['sh' + i].value = l.shadow.map?.depthTexture || null; f['sm' + i].value = l.shadow.matrix; } }); this.pass(this.fogM, this.fg);
    const c = this.comp.uniforms; c.tC.value = this.main.texture; c.tA.value = this.aoA.texture; c.tF.value = this.fg.texture; this.pass(this.comp, this.c1); let cur = this.c1;
    const pv = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (q.mblur && o.blur > 0 && this.pvOk) { const m = this.mb.uniforms; m.tC.value = cur.texture; m.uPV.value.copy(this.pv); m.uK.value = o.blur * Math.min(1.5, .0166 / Math.max(dt, .004)); this.pass(this.mb, this.c2); cur = this.c2; } this.pv.copy(pv); this.pvOk = true;
    let s = cur.texture; this.bl.forEach(([a], i) => { this.down.uniforms.tC.value = s; this.down.uniforms.uFst.value = i ? 0 : 1; this.pass(this.down, a); s = a.texture; }); const low = s; let u = s; for (let i = this.bl.length - 2; i >= 0; i--) { this.up.uniforms.tC.value = u; this.up.uniforms.tB.value = this.bl[i][0].texture; this.pass(this.up, this.bl[i][1]); u = this.bl[i][1].texture; }
    const ex = this.exp.uniforms; ex.tB.value = low; ex.tP.value = this.e[this.ef].texture; ex.uK.value = this.first ? 1 : 1 - Math.exp(-dt * 1.6); ex.uBias.value = o.expo || 1; this.first = false; this.ef ^= 1; this.pass(this.exp, this.e[this.ef]);
    const n = this.fin.uniforms; n.tC.value = cur.texture; n.tB.value = u; n.tE.value = this.e[this.ef].texture; n.uR.value.set(this.w, this.h); n.uRain.value = o.lens || 0; n.uFade.value = this.fade; n.uBl.value = .05 + .05 * U.uNight.value; n.uSat.value = o.sat ?? .98; this.pass(this.fin, null);
  }
}
