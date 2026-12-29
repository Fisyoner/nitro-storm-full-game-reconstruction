import * as THREE from 'three';
/** Heavy water that leans toward the Moon. uPull lifts the far sea into a hill; uStorm scales the chop. */
export class Sea {
  constructor(engine, { y = -2.4, deep = 0x0b2a2e, crest = 0x7fb8b0, fog = 0x2f5a5c, density = 0.012, glint = 0xbfe6ea, dir = new THREE.Vector3(0, 0.4, -1), size = 520 } = {}) {
    const n = { low: 70, medium: 110, high: 160 }[engine.tierName] ?? 220, g = new THREE.PlaneGeometry(size, size, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / size * 2, z = p.getZ(i) / size * 2; p.setX(i, Math.sign(x) * x * x * size / 2); p.setZ(i, Math.sign(z) * z * z * size / 2); }
    this.u = { t: { value: 0 }, uPull: { value: 0 }, uStorm: { value: 1 }, deep: { value: new THREE.Color(deep) }, crest: { value: new THREE.Color(crest) }, fogC: { value: new THREE.Color(fog) }, fd: { value: density }, gl: { value: new THREE.Color(glint) }, dir: { value: dir.clone().normalize() } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: `uniform float t,uPull,uStorm; varying vec3 w; varying float h; float wv(vec2 p){ return sin(p.x*.21+t*.9)*.35+sin(p.y*.17-t*.7+p.x*.06)*.45+sin((p.x+p.y)*.41+t*1.5)*.16+sin((p.x-p.y*1.3)*.73-t*2.1)*.07; } void main(){ vec4 q=modelMatrix*vec4(position,1.); float d=length(q.xz-vec2(20.,-235.)); float a=wv(q.xz)*uStorm; q.y+=a+uPull*58.*exp(-d*d/4200.)+uPull*.25*sin(q.z*.35+t*4.); h=a; w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }`, fragmentShader: `precision highp float; uniform float t,fd,uStorm; uniform vec3 deep,crest,fogC,gl,dir; varying vec3 w; varying float h; float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){ vec3 n=normalize(cross(dFdx(w),dFdy(w))); if(n.y<0.) n=-n; float D=length(cameraPosition-w); vec2 r=vec2(n2(w.xz*1.7+t*.8)-n2(w.xz*1.7+vec2(.4,0.)+t*.8), n2(w.xz*1.9-t*.7)-n2(w.xz*1.9+vec2(0.,.4)-t*.7)); n=normalize(n+vec3(r.x,0.,r.y)*.9*exp(-D*.02)); vec3 v=normalize(cameraPosition-w); float f=pow(1.-max(dot(n,v),0.),4.); vec3 c=mix(deep,fogC*1.15,f); float s=pow(max(dot(reflect(-dir,n),v),0.),60.); c+=gl*s*1.4; float fo=smoothstep(.62,.95,n2(w.xz*.9+t*.25)*.6+n2(w.xz*3.1-t*.4)*.4+h*.22*uStorm); c=mix(c,crest,fo*.75); float k=1.-exp(-fd*fd*D*D); c=mix(c,fogC,k); gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); this.mesh.position.y = y; this.mesh.frustumCulled = false;
  }
  update(t) { this.u.t.value = t; }
}
