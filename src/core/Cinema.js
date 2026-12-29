import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
/**
 * The film pipeline used from High upwards. The frame is drawn once with its depth; everything after that is worked out from depth:
 * contact shadows in corners (AO), floors that mirror what stands on them (SSR), light hanging in the air (sun rays cut by the real
 * shadow map, glow round lamps, shafts round the Moon), then bloom, tone, colour and grain.
 */
const VERT = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const COMMON = /* glsl */`precision highp float; precision highp sampler2D; varying vec2 u; uniform sampler2D tDepth; uniform mat4 pInv,proj,cam; uniform vec2 px; uniform float seed;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec3 view(vec2 q,float d){ vec4 p=pInv*vec4(vec3(q,d)*2.-1.,1.); return p.xyz/p.w; }
vec2 snap(vec2 q){ return (floor(q/px)+.5)*px; } // half-size passes land between pixels: always read a real one
float dep(vec2 q){ return texture2D(tDepth,q).r; }
vec3 vpos(vec2 q){ q=snap(q); return view(q,dep(q)); }
vec3 normal(vec2 q,vec3 p){ vec3 l=p-vpos(q-vec2(px.x,0.)),r=vpos(q+vec2(px.x,0.))-p,b=p-vpos(q-vec2(0.,px.y)),t=vpos(q+vec2(0.,px.y))-p; return normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t)); }`;
const AO = `${COMMON} uniform float radius;
void main(){ vec2 c0=snap(u+px*.25); float d=dep(c0); if(d>=.99999){ gl_FragColor=vec4(1.,1e4,0.,1.); return; } vec3 p=view(c0,d),n=normal(c0,p); float a=ign(gl_FragCoord.xy+seed)*6.2831853,occ=0.; float R=min(radius,-p.z*.35); vec2 k=R*vec2(proj[0][0],proj[1][1])*.5/max(.05,-p.z);
 for(int i=0;i<N;i++){ float f=(float(i)+.5)/float(N),w=a+float(i)*2.3999632; vec2 q=u+vec2(cos(w),sin(w))*k*f; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) continue; vec3 v=vpos(q)-p; float l=dot(v,v); occ+=max(0.,dot(v,n)-.012-.0025*-p.z)/(l+.012)*pow(max(0.,1.-l/(R*R)),2.)*R; }
 gl_FragColor=vec4(clamp(1.-occ*2.6/float(N)*1.9,0.,1.),-p.z,0.,1.); }`;
const BLUR = /* glsl */`precision highp float; varying vec2 u; uniform sampler2D t; uniform vec2 dir; void main(){ vec4 c=texture2D(t,u); float w=1.,s=c.r; for(int i=-3;i<=3;i++){ if(i==0) continue; vec4 q=texture2D(t,u+dir*float(i)); float k=exp(-float(i*i)*.16)*max(0.,1.-abs(q.g-c.g)/(.06+.04*c.g)); s+=q.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }`;
const SOFT = /* glsl */`precision highp float; varying vec2 u; uniform sampler2D t; uniform vec2 dir; void main(){ vec4 s=vec4(0.); float w=0.; for(int i=-4;i<=4;i++){ float k=exp(-float(i*i)*.11); s+=texture2D(t,u+dir*float(i))*k; w+=k; } gl_FragColor=s/w; }`;
// Floors only: anything that faces up. A ray leaves the floor and walks across the depth picture until something is in its way.
const SSR = `${COMMON} uniform sampler2D tColor; uniform float wet; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ gl_FragColor=vec4(0.); vec2 c0=snap(u+px*.25); float d=dep(c0); if(d>=.99999) return; vec3 p=view(c0,d); if(-p.z>30.) return; vec3 n=normal(c0,p),wn=mat3(cam)*n; float up=smoothstep(.93,.985,wn.y); if(up<=0.) return; vec3 wp=(cam*vec4(p,1.)).xyz; if(wp.y>1.05) return;
 vec3 flat_=normalize(transpose(mat3(cam))*vec3(0.,1.,0.)),e=normalize(p),r=normalize(reflect(e,flat_)); float j=ign(gl_FragCoord.xy+seed),pud=smoothstep(.32,.72,n2(wp.xz*.55)+.25*n2(wp.xz*2.1)); float F=.16+.84*pow(1.-max(0.,dot(-e,flat_)),3.); vec3 a=p+flat_*.02; float s=.08+.12*j; vec3 col=vec3(0.); float hit=0.,behind=0.; vec2 q;
 for(int i=0;i<N;i++){ vec3 m=a+r*s; if(m.z>-.05) break; vec4 c=proj*vec4(m,1.); q=c.xy/c.w*.5+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) break; float D=dep(q); if(D>=.99999){ hit=behind>0.?0.:2.; } else { float z=view(q,D).z,g=z-m.z; if(g>.0&&g<.25+s*.22){ float b=s*.5; for(int k=0;k<5;k++){ vec3 m2=a+r*(s-b); vec4 c2=proj*vec4(m2,1.); vec2 q2=c2.xy/c2.w*.5+.5; if(view(q2,dep(q2)).z>m2.z){ s-=b; q=q2; } b*=.5; } hit=1.; break; } if(g>0.) behind=1.; hit=0.; } s*=GROW; }
 if(hit<=0.) return; col=min(texture2D(tColor,q).rgb,vec3(6.)); vec2 b=smoothstep(vec2(0.),vec2(.12),q)*smoothstep(vec2(0.),vec2(.12),1.-q); gl_FragColor=vec4(col,1.)*(b.x*b.y*up*F*wet*mix(.45,1.,pud)*smoothstep(30.,16.,-p.z)); }`;
// Air: the sun marched through its own shadow map, the closed-form glow of each lamp, and shafts pulled out of the bright sky.
const AIR = `${COMMON} precision highp sampler2DShadow; uniform sampler2D tColor; uniform sampler2DShadow tSun; uniform mat4 sunM; uniform vec3 sunDir,sunCol; uniform float sunK,shaft; uniform vec3 disc; uniform vec4 lp[6]; uniform vec3 lc[6]; uniform int ln;
void main(){ float d=dep(u); vec3 v=view(u,min(d,.99999)),o=cam[3].xyz,w=(cam*vec4(v,1.)).xyz-o; float len=min(length(w),26.); vec3 r=normalize(w); float j=ign(gl_FragCoord.xy+seed); vec3 c=vec3(0.);
 if(sunK>0.){ float s=0.; for(int i=0;i<N;i++){ float f=(float(i)+j)/float(N); vec3 p=o+r*len*f; vec4 q=sunM*vec4(p,1.); vec3 k=q.xyz/q.w; float lit=(k.x<0.||k.y<0.||k.x>1.||k.y>1.||k.z>1.)?1.:texture(tSun,vec3(k.xy,k.z-.002)); s+=lit; } float m=dot(r,sunDir),g=.35; c+=sunCol*sunK*(d>=.99999?.12:1.)*(s/float(N))*(1.-exp(-len*.09))*min(1.8,(1.-g*g)/pow(1.+g*g-2.*g*m,1.5)); }
 vec3 lg=vec3(0.); for(int i=0;i<6;i++){ if(i>=ln) break; vec3 q=o-lp[i].xyz; float b=dot(r,q),cc=sqrt(max(.03,dot(q,q)-b*b)); float g=(atan((len+b)/cc)-atan(b/cc))/cc; lg+=lc[i]*g*lp[i].w; } c+=lg/(1.+dot(lg,vec3(.3,.6,.1))/.03); // a lamp hangs a glow in the air, it never fills the room with milk
 if(shaft>0.&&disc.z>0.){ vec2 dl=(u-disc.xy)/float(N)*.85,q=u-dl*j; vec3 s=vec3(0.); float k=1.; for(int i=0;i<N;i++){ if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.&&dep(q)>=.99999){ vec3 b=min(texture2D(tColor,q).rgb,vec3(3.)); s+=b*max(0.,max(b.r,max(b.g,b.b))-.8)*k; } k*=.965; q-=dl; } c+=s/float(N)*shaft*disc.z*(d>=.99999?.15:1.); }
 gl_FragColor=vec4(c,1.); }`;
const MIX = /* glsl */`precision highp float; varying vec2 u; uniform sampler2D tColor,tDepth,tAO,tSSR,tAir; uniform float ao,ssr,air; void main(){ vec3 c=min(texture2D(tColor,u).rgb,vec3(5.)); if(ao>0.){ float a=texture2D(tAO,u).r; float l=dot(c,vec3(.25,.6,.15)); a=mix(a,1.,smoothstep(.7,2.4,l)*.75); vec3 m=mix(vec3(a),vec3(a*a*.35+a*.65,a,a),.5); c*=mix(vec3(1.),m,ao); } if(ssr>0.){ vec4 r=texture2D(tSSR,u); c=c*(1.-r.a*.75)+r.rgb*ssr; } if(air>0.) c+=texture2D(tAir,u).rgb*air; gl_FragColor=vec4(c,1.); }`;
const FILM = /* glsl */`precision highp float; varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float seed,sharp,vig,grain,ca,con,sat; uniform vec3 sh,hi; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 e=u-.5; float r2=dot(e,e); vec3 c=texture2D(t,u).rgb; if(ca>0.){ vec2 o=e*r2*ca; c.r=texture2D(t,u-o).r; c.b=texture2D(t,u+o).b; } if(sharp>0.){ vec3 n=texture2D(t,u+vec2(0.,px.y)).rgb,s=texture2D(t,u-vec2(0.,px.y)).rgb,a=texture2D(t,u+vec2(px.x,0.)).rgb,b=texture2D(t,u-vec2(px.x,0.)).rgb; vec3 lo=min(c,min(min(n,s),min(a,b))),up=max(c,max(max(n,s),max(a,b))); c=clamp(c+(c*4.-n-s-a-b)*sharp,lo*.9,up*1.1); }
 gl_FragColor=vec4(max(c,0.),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 c=gl_FragColor.rgb; float l=dot(c,vec3(.2126,.7152,.0722)); c+=sh*(1.-smoothstep(0.,.55,l))*smoothstep(0.,.08,l)+hi*smoothstep(.35,1.,l); c=mix(vec3(l),c,sat); c=mix(c,c*c*(3.-2.*c),con); c*=1.-vig*smoothstep(.12,.72,r2*1.35); float g=h(gl_FragCoord.xy+seed*61.)-.5; c+=g*(grain*(1.-l*.7)+1./255.); gl_FragColor=vec4(c,1.); }`;
/** Per place: how wet the floor is, how thick the air is, and which way shadows and highlights lean. */
const MOODS = {
  intro: { wet: 0.12, sun: 0.002, air: 0.35, shaft: 0.09, sh: [-0.008, 0, 0.012], hi: [0.012, 0.004, -0.01] }, 1: { wet: 0.16, air: 0.8, shaft: 0.24, sh: [-0.012, 0, 0.02], hi: [0.016, 0.006, -0.012] }, 2: { wet: 1.4, air: 0.8, sun: 0.028, shaft: 0.14, sh: [-0.012, 0.004, 0.01], hi: [0.01, 0.006, -0.008] }, 3: { wet: 1, air: 0.8, shaft: 0.28, sh: [-0.014, 0.004, 0.012], hi: [0.012, 0.01, -0.002] },
  4: { wet: 0.35, air: 0.8, shaft: 0.24, sh: [-0.01, 0, 0.014], hi: [0.012, 0.004, -0.01] }, 5: { wet: 0.7, air: 0.8, shaft: 0.10, sh: [0, -0.002, 0.01], hi: [0.012, 0.002, -0.012] }, 6: { wet: 0.8, sun: 0.03, air: 0.8, shaft: 0.21, sh: [0.002, -0.006, 0.016], hi: [0.014, 0.004, -0.008] }, 7: { wet: 0, air: 0.35, shaft: 0.12, sh: [-0.004, 0, 0.014], hi: [0.01, 0.004, -0.012] }, 8: { wet: 0.25, sun: 0.006, air: 0.3, shaft: 0.24, sh: [0.004, -0.004, 0.008], hi: [0.012, 0.002, -0.006] },
};
const rt = (type, depth, samples = 0) => { const t = new THREE.WebGLRenderTarget(4, 4, { type, samples, depthBuffer: !!depth, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }); if (depth) { t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; } return t; };
export class Cinema {
  constructor(renderer, tier) {
    this.r = renderer; this.o = tier.film; const H = THREE.HalfFloatType, o = this.o; this.frame = rt(H, true, 4); this.lit = rt(H); this.ao = [rt(H), rt(H)]; this.ssr = [rt(H), rt(H)]; this.air = [rt(H), rt(H)]; this.dummy = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); this.dummy.compareFunction = THREE.LessEqualCompare; this.dummy.needsUpdate = true;
    this.u = { tDepth: { value: this.frame.depthTexture }, tColor: { value: this.frame.texture }, pInv: { value: new THREE.Matrix4() }, proj: { value: new THREE.Matrix4() }, cam: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, seed: { value: 0 } };
    const m = (fragmentShader, uniforms, defines = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending })); const V = (v) => ({ value: v }), v3 = () => V(new THREE.Vector3());
    if (o.ao) { this.qAO = m(AO, { ...this.u, radius: V(0.7) }, { N: o.ao }); this.qBlur = m(BLUR, { t: V(null), dir: V(new THREE.Vector2()) }); } if (o.ssr) this.qSSR = m(SSR, { ...this.u, wet: V(0) }, { N: o.ssr, GROW: (o.ssr > 32 ? 1.13 : 1.18).toFixed(2) }); if (o.air) this.qAir = m(AIR, { ...this.u, tSun: V(this.dummy), sunM: V(new THREE.Matrix4()), sunDir: v3(), sunCol: v3(), sunK: V(0), shaft: V(0), disc: v3(), lp: V(Array.from({ length: 6 }, () => new THREE.Vector4())), lc: V(Array.from({ length: 6 }, () => new THREE.Vector3())), ln: V(0) }, { N: o.air }); if (o.ssr || o.air) this.qSoft = m(SOFT, { t: V(null), dir: V(new THREE.Vector2()) });
    this.qMix = m(MIX, { tColor: this.u.tColor, tDepth: this.u.tDepth, tAO: V(this.ao[0].texture), tSSR: V(this.ssr[0].texture), tAir: V(this.air[0].texture), ao: V(0), ssr: V(0), air: V(0) }); this.qFilm = m(FILM, { t: V(this.lit.texture), px: this.u.px, seed: this.u.seed, sharp: V(o.sharp), vig: V(o.vig), grain: V(o.grain), ca: V(o.ca), con: V(o.con), sat: V(o.sat), sh: v3(), hi: v3() }); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), o.bloom, 0.45, 1.3); this.mood = MOODS.intro; this.n = 0;
  }
  setMood(id) { this.mood = MOODS[id] || MOODS.intro; }
  setSize(w, h) { const a = Math.max(2, w >> 1), b = Math.max(2, h >> 1); this.frame.setSize(w, h); this.lit.setSize(w, h); for (const t of [...this.ao, ...this.ssr, ...this.air]) t.setSize(a, b); this.bloom.setSize(w, h); this.u.px.value.set(1 / w, 1 / h); this.hx = 1 / a; this.hy = 1 / b; }
  #pass(q, to) { this.r.setRenderTarget(to); q.render(this.r); }
  #two(q, a, step) { const u = q.material.uniforms; u.t.value = a[0].texture; u.dir.value.set(this.hx * step, 0); this.#pass(q, a[1]); u.t.value = a[1].texture; u.dir.value.set(0, this.hy * step); this.#pass(q, a[0]); }
  /** `light` describes the place for this frame: { sun, lamps: [{pos,color,k}], disc: direction of the Moon }. */
  render(layers, light) {
    const r = this.r, u = this.u, W = layers[1], deep = W && !W.hidden && !layers.slice(2).some((l) => !l.hidden), mood = this.mood, mix = this.qMix.material.uniforms, auto = r.autoClear; r.setRenderTarget(this.frame); r.setClearColor(0, 1); r.clear(); for (const l of layers) { if (l.hidden) continue; r.setRenderTarget(this.frame); r.clearDepth(); r.render(l.scene, l.camera); }
    u.seed.value = this.n = (this.n + 1) % 64; mix.ao.value = mix.ssr.value = mix.air.value = 0;
    if (deep) {
      const c = W.camera; u.pInv.value.copy(c.projectionMatrixInverse); u.proj.value.copy(c.projectionMatrix); u.cam.value.copy(c.matrixWorld);
      if (this.qAO) { this.#pass(this.qAO, this.ao[0]); this.#two(this.qBlur, this.ao, 1); mix.ao.value = 0.9; }
      if (this.qSSR && mood.wet > 0) { this.qSSR.material.uniforms.wet.value = mood.wet; this.#pass(this.qSSR, this.ssr[0]); this.#two(this.qSoft, this.ssr, 0.7); mix.ssr.value = 1; }
      if (this.qAir) { const a = this.qAir.material.uniforms, s = light?.sun, map = s?.shadow?.map?.depthTexture; a.sunK.value = map && s.visible && s.intensity > 0 ? mood.sun ?? 0.012 : 0; a.tSun.value = map?.compareFunction ? map : this.dummy; if (a.sunK.value) { a.sunM.value.copy(s.shadow.matrix); a.sunDir.value.copy(s.position).sub(s.target.position).normalize(); a.sunCol.value.set(s.color.r, s.color.g, s.color.b).multiplyScalar(s.intensity); }
        const L = light?.lamps || []; a.ln.value = Math.min(6, L.length); for (let i = 0; i < a.ln.value; i++) { a.lp.value[i].set(L[i].pos.x, L[i].pos.y, L[i].pos.z, 0.0011 * mood.air); a.lc.value[i].set(L[i].color.r, L[i].color.g, L[i].color.b).multiplyScalar(L[i].k); }
        a.shaft.value = light?.disc ? mood.shaft * this.o.shaft : 0; if (a.shaft.value) { const v = this.v ??= new THREE.Vector3(); v.copy(light.disc).transformDirection(c.matrixWorldInverse); const front = -v.z; v.applyMatrix4(c.projectionMatrix); a.disc.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, THREE.MathUtils.smoothstep(front, 0.05, 0.5)); } this.#pass(this.qAir, this.air[0]); this.#two(this.qSoft, this.air, 1); mix.air.value = 1; }
    }
    this.#pass(this.qMix, this.lit); this.bloom.render(r, null, this.lit, 0, false); const f = this.qFilm.material.uniforms; f.sh.value.fromArray(mood.sh).multiplyScalar(this.o.tint); f.hi.value.fromArray(mood.hi).multiplyScalar(this.o.tint); this.#pass(this.qFilm, null); r.autoClear = auto;
  }
  dispose() { for (const t of [this.frame, this.lit, ...this.ao, ...this.ssr, ...this.air]) t.dispose(); this.dummy.dispose(); this.bloom.dispose(); for (const q of [this.qAO, this.qBlur, this.qSSR, this.qAir, this.qSoft, this.qMix, this.qFilm]) { q?.material.dispose(); q?.dispose(); } }
}
