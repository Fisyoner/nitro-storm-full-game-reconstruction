import * as THREE from 'three';
import { Moon, MAW_AXIS } from '../scenes/intro/Moon.js';
const NOISE = /* glsl */`float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<OCT;i++){ s+=a*n2(p); p=p*2.03+17.; a*=.5; } return s; }`;
const domeV = 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; gl_Position.z=gl_Position.w*.9999; }';
const domeF = /* glsl */`precision highp float; uniform vec3 top,hor,gcol,gdir,ccol; uniform float t,cover,stars,veil,aur,expo; varying vec3 d; ${NOISE}
void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(hor,top,pow(smoothstep(0.,.75,y),.62)); float g=max(dot(v,gdir),0.); c+=gcol*(pow(g,5.)*.5+pow(g,40.)*.6);
 #ifdef VEIL
 float a=max(veil, smoothstep(.16,-.02,v.y)); float cv=0.; if(cover>0. && v.y>.015){ vec2 p=v.xz/(v.y+.12)*1.1; cv=smoothstep(1.-cover,1.35-cover,fb(p+t*.012+fb(p*.7-t*.007)))*smoothstep(.015,.2,v.y); } c=mix(c,ccol+gcol*pow(g,3.)*.35,cv*.85); a=max(a,cv*.92); gl_FragColor=vec4(c*expo,a);
 #else
 if(stars>0.){ vec3 a=abs(v); vec2 q=(a.y>a.x&&a.y>a.z?v.xz/a.y:a.x>a.z?v.yz/a.x:v.xy/a.z)*46.; vec2 id=floor(q); float r=h2(id+floor(v.yy*3.)); vec2 o=vec2(h2(id+3.),h2(id+7.))*.7+.15; float s=smoothstep(.09,.0,length(fract(q)-o))*step(.72,r); c+=stars*s*(r-.6)*2.2*vec3(.95,1.,1.1)*smoothstep(0.,.25,v.y); }
 if(aur>0.){ vec2 p=v.xz/(v.y+.25); float b=fb(vec2(p.x*1.6+t*.03,p.y*.35)); float r=pow(1.-abs(b*2.-1.),7.)*smoothstep(.08,.35,v.y)*smoothstep(.95,.5,v.y); c+=aur*r*mix(vec3(.1,.9,.45),vec3(.5,.25,.9),smoothstep(.2,.7,v.y)); }
 gl_FragColor=vec4(c*expo,1.);
 #endif
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
/** The sky is its own layer: gradient dome, stars, the living Moon hung in it, then a veil of haze and cloud drawn over the Moon so it sits inside the weather. */
export class Sky {
  constructor(engine, assets, o = {}) {
    this.engine = engine; this.assets = assets; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(70, 1, 0.5, 3000); const C = (h) => new THREE.Color(h); this.sun = (o.sun || new THREE.Vector3(0.6, 0.35, 0.7)).clone().normalize();
    this.u = { top: { value: C(o.top ?? 0x0c1a2b) }, hor: { value: C(o.hor ?? 0x4a6274) }, gcol: { value: C(o.glow ?? 0x33414a) }, gdir: { value: (o.glowDir || new THREE.Vector3(0, 0.2, -1)).clone().normalize() }, ccol: { value: C(o.cloud ?? 0x2b3a46) }, t: { value: 0 }, cover: { value: o.cover ?? 0.4 }, stars: { value: o.stars ?? 0.5 }, veil: { value: o.veil ?? 0.25 }, aur: { value: o.aurora ?? 0 }, expo: { value: 1 } };
    const g = new THREE.SphereGeometry(10, 32, 20), oct = engine.tierName === 'low' ? 3 : 4, mk = (veil) => new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: domeV, fragmentShader: domeF, side: THREE.BackSide, depthWrite: false, depthTest: false, transparent: veil, defines: veil ? { OCT: oct, VEIL: 1 } : { OCT: oct } });
    this.dome = new THREE.Mesh(g, mk(false)); this.dome.renderOrder = -10; this.veil = new THREE.Mesh(g, mk(true)); this.veil.renderOrder = 20; for (const m of [this.dome, this.veil]) { m.frustumCulled = false; this.scene.add(m); } this.bodies = [];
  }
  async addMoon({ az = 0, el = 0.35, size = 0.4, open = 1, turn = 0, dim = 1, sun, warm } = {}) {
    const a = this.assets, tier = this.engine.tier, [col, nor, det, tendril] = await Promise.all([a.texture(`moon_col${tier.moonTex}`, { srgb: true }), a.texture(`moon_nor${tier.moonTex}`), a.texture('moon_detail', { repeat: true }), a.model('tendril')]);
    const m = this.moon = new Moon({ col, nor, det, tendril, tier, sunDir: (sun || this.sun).clone().normalize() }); m.open = open; m.u.uDim.value = dim; if (warm) m.u.uSunCol.value.set(warm).multiplyScalar(2.6); this.scene.add(m.group); this.scene.add(new THREE.AmbientLight(0xffffff, 0.25)); const L = new THREE.DirectionalLight(0xffffff, 1.4); L.position.copy(m.u.uSun.value).multiplyScalar(50); this.scene.add(L); this.mp = { az, el, size, turn }; this.placeMoon(); return m;
  }
  /** az 0 is straight ahead (-z), el in radians, size = angular radius, turn 0 = maw facing the viewer. */
  placeMoon(p = {}) { Object.assign(this.mp, p); const { az, el, size, turn } = this.mp, g = this.moon.group, d = this.moon.radius / Math.sin(Math.min(1.45, size)); g.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(d); const to = g.position.clone().normalize().negate(); g.quaternion.setFromUnitVectors(MAW_AXIS, to).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn)); }
  moonDir(v = new THREE.Vector3()) { return v.copy(this.moon.group.position).normalize(); }
  addBody(b) { this.bodies.push(b); this.scene.add(b.group); return b; }
  update(dt, t, cam) { this.u.t.value = t; this.moon?.update(dt, t); for (const b of this.bodies) b.update(dt, t); const c = this.camera; c.position.set(0, 0, 0); c.quaternion.copy(cam.quaternion); if (c.fov !== cam.fov || c.aspect !== cam.aspect) { c.fov = cam.fov; c.aspect = cam.aspect; c.updateProjectionMatrix(); } }
}
