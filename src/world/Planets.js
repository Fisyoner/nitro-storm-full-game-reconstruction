import * as THREE from 'three';
const N = /* glsl */`float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); } float fb(vec3 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*n3(p); p=p*2.03+7.; a*=.5; } return s; }`;
const TYPE = { jupiter: 0, saturn: 1, mars: 2, venus: 3, neptune: 4, earth: 5 };
const vert = 'varying vec3 o,n,w; void main(){ o=position; n=normalize(mat3(modelMatrix)*normal); vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }';
// The eye sits on the local +Z axis; gaze moves its pupil. open 0 is an ordinary planet.
const frag = /* glsl */`precision highp float; uniform vec3 sun,scol,sky; uniform vec2 gaze; uniform float t,open,dim,haze; varying vec3 o,n,w; ${N}
vec3 bands(vec3 p, vec3 a, vec3 b, vec3 c, vec3 e, float f, float w0){ float q=fb(p*vec3(3.,9.,3.)+vec3(t*.012,0.,0.)); float y=p.y+(q-.5)*w0; float k=.5+.5*sin(y*f+sin(y*f*.37)*2.); float m=.5+.5*sin(y*f*.53+1.7); return mix(mix(a,b,smoothstep(.2,.8,k)),mix(c,e,smoothstep(.3,.7,q)),m*.6); }
void main(){ vec3 p=normalize(o); vec3 c; float eye=0.; vec2 e=p.xy; float ang=acos(clamp(p.z,-1.,1.));
#if KIND==0
 vec2 q=e*vec2(1.,1.75)-vec2(0.,-.42); float r=length(q)/.27; float sw=atan(q.y,q.x)+(1.-min(r,1.6))*5.; vec3 pp=p; if(r<1.7) pp.y=mix(p.y,-.24+.09*sin(sw*2.+r*9.-t*.25),smoothstep(1.7,.8,r)*step(0.,p.z));
 c=bands(pp,vec3(.80,.66,.50),vec3(.52,.32,.20),vec3(.93,.86,.74),vec3(.68,.46,.31),34.,.10); float spot=smoothstep(1.15,.85,r)*step(0.,p.z); c=mix(c,vec3(.62,.23,.13)*(.8+.5*fb(vec3(q*14.,sw*.4))),spot);
 vec2 g=q-gaze*.09; float ir=length(g*vec2(1.,1.))/.27; float lid=smoothstep(open*.85,open*.85-.08,abs(q.y)/.27/max(.05,sqrt(max(0.,1.-pow(q.x/.25,2.))))); eye=open*spot*lid; float fib=fb(vec3(atan(g.y,g.x)*7.,ir*4.,t*.05)); vec3 iris=mix(vec3(.95,.52,.16),vec3(.35,.09,.03),smoothstep(.1,.75,ir))*(.55+.9*fib); iris*=smoothstep(.80,.72,ir)*.9+.1; float pup=smoothstep(.17*max(.35,1.-open*.4),.20,length(g*vec2(2.6,1.))/.27); iris*=pup; c=mix(c,iris*1.25,eye); c*=1.-.45*smoothstep(.25,.0,abs(r-1.02))*open;
#elif KIND==1
 c=bands(p,vec3(.86,.76,.55),vec3(.74,.60,.40),vec3(.93,.86,.68),vec3(.80,.68,.48),22.,.035); float hx=length(e*vec2(1.,2.2)); float lid=smoothstep(open*.13,open*.13-.02,abs(p.y)-.0); float slit=lid*smoothstep(.72,.60,abs(p.x-gaze.x*.1))*step(0.,p.z); vec3 deep=vec3(.10,.07,.05)+vec3(.9,.7,.35)*smoothstep(.10,.0,abs(p.y))*fb(vec3(p.x*20.,t*.2,3.))*.6; float pu=smoothstep(.05,.075,abs(p.x-gaze.x*.35)); c=mix(c,deep*(.15+.85*pu),slit*step(.01,open));
#elif KIND==2
 float q=fb(p*4.),r=fb(p*13.+3.); c=mix(vec3(.62,.27,.13),vec3(.36,.17,.10),smoothstep(.4,.65,q))*(.65+.7*r); c=mix(c,vec3(.9,.88,.84),smoothstep(.86,.92,abs(p.y)+r*.08)); float vy=p.y+.04+.05*sin(p.x*5.); float le=max(0.,1.-pow(p.x/.55,2.)); float gap=.018+open*.16*le; float in1=smoothstep(gap,gap*.75,abs(vy))*step(0.,p.z)*step(.01,le); vec2 g=vec2(p.x-gaze.x*.3,vy); float ir=length(g)/.17; vec3 iris=mix(vec3(.9,.45,.2),vec3(.2,.04,.02),smoothstep(.2,1.,ir))*(.5+fb(vec3(atan(g.y,g.x)*6.,ir*3.,1.))); iris*=smoothstep(.30,.36,length(g*vec2(2.2,1.))/.17); vec3 wh=vec3(.20,.10,.08); c=mix(c,mix(iris,wh,smoothstep(.95,1.05,ir)),in1); c*=1.-.5*smoothstep(.03,0.,abs(abs(vy)-gap))*step(0.,p.z)*step(.01,le);
#elif KIND==3
 float s=fb(vec3(p.x*2.+abs(p.y)*3.+t*.02,p.y*5.,p.z*2.)),s2=fb(p*8.+t*.03); c=mix(vec3(.93,.82,.58),vec3(.72,.52,.30),s)*(.85+.3*s2); float d=ang+ (s2-.5)*.25; float hole=smoothstep(open*.62,open*.62-.18,d); float ring=.5+.5*sin(d*46.-t*.7); vec3 dk=vec3(.10,.05,.03)+vec3(.75,.25,.08)*pow(ring,5.)*smoothstep(.05,.5,d); dk*=smoothstep(.06,.12,length(e-gaze*.12)); c=mix(c,dk,hole);
#elif KIND==5
 float ld=fb(p*2.1+3.7)*.75+fb(p*6.3)*.25, land=smoothstep(.49,.53,ld); vec3 sea=mix(vec3(.012,.05,.13),vec3(.03,.13,.22),smoothstep(.40,.5,ld)); vec3 gr=mix(vec3(.13,.17,.08),vec3(.42,.33,.21),smoothstep(.45,.62,fb(p*4.+9.))); gr=mix(gr,vec3(.85),smoothstep(.72,.8,abs(p.y)+.12*fb(p*8.))); c=mix(sea,gr,land); float cl=fb(p*3.2+vec3(t*.006,0.,2.)+1.6*fb(p*2.+t*.004)); c=mix(c,vec3(.86,.9,.95),smoothstep(.52,.78,cl)*.9);
 float le=max(0.,1.-pow(p.x/.62,2.)); float vy=p.y-.03*sin(p.x*3.), gap=.004+open*.30*le; float ins=smoothstep(gap,gap*.86,abs(vy))*step(0.,p.z)*step(.01,le)*step(.01,open); vec2 g=vec2(p.x-gaze.x*.2,vy-gaze.y*.12); float ir=length(g)/.27, an=atan(g.y,g.x); float fib=fb(vec3(cos(an)*7.,sin(an)*7.,ir*2.-t*.05)); vec3 iris=mix(vec3(.55,.85,1.),vec3(.02,.12,.30),smoothstep(.35,1.,ir))*(.45+1.1*fib); iris*=smoothstep(.34,.42,ir); vec3 wh=vec3(.62,.72,.76)*(.7+.4*fb(p*9.)); c=mix(c,mix(iris,wh,smoothstep(.96,1.06,ir)),ins); eye=ins*smoothstep(1.1,.3,ir); c*=1.-.65*smoothstep(.045,0.,abs(abs(vy)-gap))*step(0.,p.z)*step(.01,le)*step(.01,open);
#else
 c=bands(p,vec3(.16,.34,.80),vec3(.10,.22,.62),vec3(.24,.48,.92),vec3(.12,.28,.72),16.,.08);
#endif
 vec3 V=normalize(cameraPosition-w); vec3 nn=normalize(n); float l=smoothstep(-.12,1.,dot(nn,sun)); float rim=pow(1.-max(dot(nn,V),0.),3.); c=c*scol*(l*1.25+.03)*(1.-rim*.55)+c*eye*.35; c+=scol*vec3(.35,.28,.2)*rim*l*.35; c=mix(c,sky,haze); gl_FragColor=vec4(c*dim,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const ringF = /* glsl */`precision highp float; uniform vec3 sun,scol,sky; uniform float dim,haze,t; varying vec3 o,w; ${N} void main(){ float r=length(o.xy); float k=(r-1.25)/1.05; if(k<0.||k>1.) discard; float a=.55+.45*n3(vec3(k*60.,0.,0.)); a*=.6+.4*n3(vec3(k*190.,3.,0.)); a*=smoothstep(0.,.05,k)*smoothstep(1.,.95,k); a*=1.-smoothstep(.58,.6,k)*smoothstep(.68,.66,k)*.93; a*=mix(.35,1.,smoothstep(.0,.3,k)); vec3 c=mix(vec3(.86,.74,.54),vec3(.68,.58,.45),n3(vec3(k*24.,1.,1.)))*scol*1.0; c=mix(c,sky,haze); gl_FragColor=vec4(c*dim,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
/** A living planet for the sky layer or the telescope. open 0..1 wakes it, gaze [-1..1]^2 is where it looks. */
export class Planet {
  constructor(kind, { radius = 10, sun = new THREE.Vector3(1, 0.4, 0.6), color = 0xffffff, haze = 0, sky = 0x000000, seg = 64 } = {}) {
    this.group = new THREE.Group(); this.radius = radius; this.kind = kind; this.u = { sun: { value: sun.clone().normalize() }, scol: { value: new THREE.Color(color) }, sky: { value: new THREE.Color(sky) }, gaze: { value: new THREE.Vector2() }, t: { value: 0 }, open: { value: 0 }, dim: { value: 1 }, haze: { value: haze } };
    this.body = new THREE.Mesh(new THREE.SphereGeometry(1, seg, seg * 0.7 | 0), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vert, fragmentShader: frag, defines: { KIND: TYPE[kind] } })); this.tilt = new THREE.Group(); this.tilt.add(this.body); this.tilt.scale.setScalar(radius); this.group.add(this.tilt);
    if (kind === 'saturn') { this.ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 2.3, 128, 1), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vert, fragmentShader: ringF, side: THREE.DoubleSide, transparent: true, depthWrite: false })); this.ring.rotation.x = Math.PI / 2; this.tilt.add(this.ring); }
    this.look = new THREE.Vector2(); this.wander = 1;
  }
  get open() { return this.u.open.value; } set open(v) { this.u.open.value = v; }
  /** Hang it in the sky facing the origin. */
  place(az, el, size, { roll = 0, nod = 0 } = {}) { const d = this.radius / Math.sin(size); this.group.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(d); this.group.lookAt(0, 0, 0); this.tilt.rotation.set(nod, 0, roll); return this; }
  update(dt, t) { this.u.t.value = t; const k = 1 - Math.exp(-dt * 1.6), w = this.wander; const g = this.u.gaze.value; g.x += (this.look.x + Math.sin(t * 0.31) * 0.35 * w - g.x) * k; g.y += (this.look.y + Math.sin(t * 0.23 + 1) * 0.3 * w - g.y) * k; }
}
