import * as THREE from 'three';
import { Tentacles } from './Tentacles.js';
/** The Moon. A sphere whose far side morphs open into a maw; near side can open a small mouth in the shader. */
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
function vnoise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash(X, Y, Z), hash(X + 1, Y, Z), u), L(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v), L(L(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), L(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
}
const fbm = (x, y, z, o) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += vnoise(x, y, z) * a; x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s; };
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const MAW_AXIS = new THREE.Vector3(-1, 0.1, 0.06).normalize();
const MAW_R = 0.52;

function rimRadius(cx, sx) { return MAW_R * (1 + 0.42 * fbm(cx * 1.6 + 5, sx * 1.6, 2.2, 2) + 0.42 * fbm(cx * 5 + 1, sx * 5, 7.7, 3)); }
function buildGeometry([NT, NP]) {
  const n = (NT + 1) * (NP + 1), pos = new Float32Array(n * 3), open = new Float32Array(n * 3), nor = new Float32Array(n * 3), onor = new Float32Array(n * 3), cav = new Float32Array(n);
  const A = MAW_AXIS, U = new THREE.Vector3(0, 1, 0).cross(A).normalize(), V = A.clone().cross(U), d = new THREE.Vector3();
  for (let i = 0; i <= NT; i++) {
    const t = i / NT, th = t < 0.7 ? (t / 0.7) * 0.95 : 0.95 + ((t - 0.7) / 0.3) * (Math.PI - 0.95);
    for (let j = 0; j <= NP; j++) {
      const ph = ((j % NP) / NP) * Math.PI * 2, c = Math.cos(ph), s = Math.sin(ph), k = i * (NP + 1) + j;
      d.copy(A).multiplyScalar(Math.cos(th)).addScaledVector(U, Math.sin(th) * c).addScaledVector(V, Math.sin(th) * s).normalize();
      pos[k * 3] = d.x; pos[k * 3 + 1] = d.y; pos[k * 3 + 2] = d.z;
      const R = rimRadius(c, s), tt = (R - th) / R; let r = 1, cv = 0;
      const rough = fbm(d.x * 9, d.y * 9, d.z * 9, 4);
      if (tt > 0) {
        const steps = Math.sin(tt * 30 + rough * 5) * 0.012 * (1 - tt), ribs = Math.pow(Math.abs(Math.sin(ph * 11 + fbm(c * 3, s * 3, tt * 3, 2) * 4)), 3) * 0.07 * sstep(0.05, 0.4, tt) * (1 - sstep(0.7, 1, tt));
        r = 1 - (0.05 * sstep(0, 0.03, tt) + 0.62 * Math.pow(sstep(0.02, 0.85, tt), 0.8)) + steps + ribs + rough * 0.07 * (1 - tt * 0.7); cv = Math.min(1, 0.22 * sstep(0, 0.05, tt) + 0.95 * sstep(0.05, 0.75, tt) - ribs * 1.2);
      } else { const o = (th - R) / 0.16; r = 1 + Math.exp(-o * o * 1.4) * (0.022 + 0.05 * Math.max(0, rough)) + Math.exp(-o) * rough * 0.03; }
      open[k * 3] = d.x * r; open[k * 3 + 1] = d.y * r; open[k * 3 + 2] = d.z * r; cav[k] = Math.max(0, cv);
    }
  }
  const idx = []; for (let i = 0; i < NT; i++) for (let j = 0; j < NP; j++) { const a = i * (NP + 1) + j, b = a + NP + 1; if (i > 0) idx.push(a, b, a + 1); if (i < NT - 1) idx.push(b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(open, 3)); g.computeVertexNormals(); onor.set(g.attributes.normal.array);
  const flip = onor[(NT >> 1) * (NP + 1) * 3] * open[(NT >> 1) * (NP + 1) * 3] + onor[(NT >> 1) * (NP + 1) * 3 + 1] * open[(NT >> 1) * (NP + 1) * 3 + 1] + onor[(NT >> 1) * (NP + 1) * 3 + 2] * open[(NT >> 1) * (NP + 1) * 3 + 2] < 0;
  if (flip) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); for (let i = 0; i < onor.length; i++) onor[i] *= -1; }
  for (let i = 0; i <= NT; i++) { const a = i * (NP + 1) * 3, b = a + NP * 3; for (let q = 0; q < 3; q++) onor[a + q] = onor[b + q] = (onor[a + q] + onor[b + q]) / 2; }
  nor.set(pos); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aOpen', new THREE.BufferAttribute(open, 3)); g.setAttribute('aOpenN', new THREE.BufferAttribute(onor, 3)); g.setAttribute('aCav', new THREE.BufferAttribute(cav, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.1); return g;
}
const vert = /* glsl */`
attribute vec3 aOpen, aOpenN; attribute float aCav; uniform float uOpen, uTime; varying vec3 vDir, vN, vView; varying float vCav; varying mat3 vRot; varying vec3 vP;
void main(){ vDir = position; float w = smoothstep(0., 1., clamp(uOpen*1.6 - (1.-aCav)*.6, 0., 1.)); w = mix(w, uOpen, step(aCav, .001));
  float br = sin(uTime*.5 + aCav*5.)*.012*uOpen*aCav; vec3 p = mix(position, aOpen, w) + position*br; vN = normalize(mix(normal, aOpenN, w)); vCav = aCav*w; vP = p;
  vec4 wp = modelMatrix*vec4(p,1.); vView = cameraPosition - wp.xyz; vRot = mat3(modelMatrix); gl_Position = projectionMatrix*viewMatrix*wp; }`;
const frag = /* glsl */`
precision highp float; uniform sampler2D uCol, uNor, uDet; uniform vec3 uSun, uSunCol, uMouth; uniform float uMouthR, uOpen, uTime, uPupil, uDetail, uDim; varying vec3 vDir, vN, vView; varying float vCav; varying mat3 vRot; varying vec3 vP;
#include <common>
#include <dithering_pars_fragment>
vec2 wrapD(vec2 d){ d.x = fract(d.x+.5)-.5; return d; }
void main(){
  vec3 d = normalize(vDir); vec2 uv = vec2(atan(d.z,-d.x)/6.28318530718, 1.-acos(clamp(d.y,-1.,1.))/3.14159265359); vec2 gx = wrapD(dFdx(uv)), gy = wrapD(dFdy(uv));
  vec3 alb = textureGrad(uCol, uv, gx, gy).rgb; vec2 nt = textureGrad(uNor, uv, gx, gy).xy*2.-1.;
  vec2 S1 = vec2(26.,13.), S2 = vec2(110.,55.); vec3 d1 = textureGrad(uDet, uv*S1, gx*S1, gy*S1).rgb*2.-1., d2 = textureGrad(uDet, uv.yx*S2.yx+.37, gx.yx*S2.yx, gy.yx*S2.yx).rgb*2.-1.;
  nt += d1.xy*.55 + d2.xy*.45*uDetail; alb *= 1. + d1.z*.45 + d2.z*.35*uDetail;
  float cl = sqrt(max(1.-d.y*d.y,1e-4)); vec3 E = vec3(d.z,0.,-d.x)/cl, N0 = cross(d,E); vec3 Ng = normalize(vN);
  float shade = 1.;
  // inside the maw the direction-based UVs would smear, so switch to triplanar rock on the real position
  if (vCav > .01) { vec3 b = pow(abs(Ng), vec3(3.)); b /= b.x+b.y+b.z; vec3 a1 = texture2D(uDet, vP.yz*2.3).rgb*b.x + texture2D(uDet, vP.zx*2.3).rgb*b.y + texture2D(uDet, vP.xy*2.3).rgb*b.z, a2 = texture2D(uDet, vP.yz*9.).rgb*b.x + texture2D(uDet, vP.zx*9.).rgb*b.y + texture2D(uDet, vP.xy*9.).rgb*b.z; a1 = a1*2.-1.; a2 = a2*2.-1.; float k = smoothstep(.01,.12,vCav);
    alb = mix(alb, vec3(.30,.285,.27)*(1.+a1.z*.8+a2.z*.6)*(1.+.35*sin(length(vP)*60.+a1.z*4.)), k); nt = mix(nt, a1.xy*1.3+a2.xy*1.1, k); }
  // near-side mouth: the regolith parts
  if (uMouthR > .0005) { float a = acos(clamp(dot(d,uMouth),-1.,1.)); vec3 td = normalize(d - uMouth*dot(d,uMouth)+1e-6); vec3 bx = normalize(cross(uMouth, vec3(0.,1.,.01))), by = cross(uMouth,bx); float an = atan(dot(td,by),dot(td,bx));
    float jag = .18*sin(an*3.+1.)+.13*sin(an*7.+2.)+.09*sin(an*13.+4.)+.06*sin(an*29.); float R = uMouthR*(1.+jag); float q = a/R;
    float lip = exp(-pow((q-1.12)/.22,2.)); Ng = normalize(Ng + td*lip*(q>1.12?1.:-1.)*.9*smoothstep(0.,.02,uMouthR)); float crack = smoothstep(.35,.0,abs(sin(an*9.+sin(a*160.)*.6)))*smoothstep(2.6,1.,q)*step(1.,q);
    alb *= 1.-crack*.75; alb = mix(alb, alb*1.25, lip*.6); shade *= smoothstep(.72,1.02,q); float ring = .5+.5*sin(q*26.-uTime*2.); shade += (1.-smoothstep(.55,.98,q))*ring*.035*smoothstep(.1,.6,q); }
  vec3 n = normalize(Ng + (E*nt.x + N0*nt.y)*.95); vec3 V = normalize(vView);
  vec3 wn = normalize(vRot*n), wg = normalize(vRot*Ng); float nl = dot(wn,uSun), gl = dot(wg,uSun), ball = dot(normalize(vRot*d),uSun), nv = max(dot(wn,V),.05);
  float lit = max(nl,0.)*smoothstep(-.06,.10,gl)*mix(1., smoothstep(-.12,.16,ball), 1.-vCav*.6); float ls = lit/(lit+nv*.6+.2)*1.25; float D = mix(lit, ls, .55);
  float occ = pow(max(1.-vCav,0.),2.4); vec3 col = alb*uSunCol*D*mix(1.,occ,.995) + alb*vec3(.010,.013,.019)*(.4+occ);
  col *= shade; float pup = smoothstep(.90,.995,vCav); float slit = smoothstep(.0,.6,uPupil);
  col += vec3(.50,.42,.34)*pow(pup,3.)*slit*.18*(1.+.25*sin(uTime*.9)); col += alb*vec3(.10,.115,.14)*smoothstep(.15,.6,vCav)*(1.-smoothstep(.6,.97,vCav))*uPupil*.35*(.6+.4*max(0.,dot(wn,V)));
  col *= uDim; gl_FragColor = vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <dithering_fragment>
}`;
export class Moon {
  constructor({ col, nor, det, tendril, tier, sunDir, radius = 10 }) {
    this.group = new THREE.Group(); this.radius = radius; col.wrapS = nor.wrapS = det.wrapS = det.wrapT = THREE.RepeatWrapping;
    this.u = { uCol: { value: col }, uNor: { value: nor }, uDet: { value: det }, uSun: { value: sunDir }, uSunCol: { value: new THREE.Color(2.6, 2.52, 2.4) }, uMouth: { value: new THREE.Vector3(1, 0, 0) }, uMouthR: { value: 0 }, uOpen: { value: 0 }, uTime: { value: 0 }, uPupil: { value: 0 }, uDetail: { value: 0 }, uDim: { value: 1 } };
    this.mesh = new THREE.Mesh(buildGeometry(tier.moonRings), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vert, fragmentShader: frag, dithering: true })); this.mesh.scale.setScalar(radius); this.group.add(this.mesh); this.#tendrils(tendril, tier.tendrils);
  }
  #tendrils(gltf, count) {
    let src; gltf.scene.traverse((o) => { if (o.isMesh) src ??= o; }); gltf.scene.updateMatrixWorld(true); const g = src.geometry.clone().applyMatrix4(src.matrixWorld); const m = src.material.clone(); m.color.set(0x8d8a84); m.roughness = 1; m.metalness = 0; m.envMapIntensity = 0;
    this.tendrilGeo = g; this.tendrilMat = m; this.tm = new THREE.InstancedMesh(g, m, count); this.tm.frustumCulled = false; this.group.add(this.tm); const A = MAW_AXIS, U = new THREE.Vector3(0, 1, 0).cross(A).normalize(), V = A.clone().cross(U); this.td = [];
    for (let i = 0; i < count; i++) {
      const ph = ((i + 0.7 * hash(i, 3, 1)) / count) * Math.PI * 2, c = Math.cos(ph), s = Math.sin(ph), th = rimRadius(c, s) * (0.86 + 0.16 * hash(i, 5, 5)); const out = U.clone().multiplyScalar(c).addScaledVector(V, s);
      const dir = A.clone().multiplyScalar(Math.cos(th)).addScaledVector(out, Math.sin(th)); const inward = out.clone().negate(), up = dir.clone().multiplyScalar(0.75).addScaledVector(inward, 0.15 + 0.7 * hash(i, 9, 2)).normalize();
      const x = inward.clone().addScaledVector(up, -inward.dot(up)).normalize(), z = x.clone().cross(up); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, z)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (hash(i, 1, 8) - 0.5) * 1.8 + Math.PI));
      this.td.push({ p: dir.multiplyScalar(radiusIn(0.93)), q, s: 0.07 + 0.09 * hash(i, 2, 6) ** 1.6, k: hash(i, 7, 7), axis: z });
    }
    const n = count, L = this.limbs = new Tentacles(n, this.u); this.group.add(L.mesh); this.ld = [];
    for (let i = 0; i < n; i++) {
      const ph = ((i + 0.8 * hash(i, 4, 11)) / n) * Math.PI * 2, c = Math.cos(ph), s = Math.sin(ph), over = i % 3 === 0, deep = over ? 0.05 : hash(i, 6, 3), th = rimRadius(c, s) * (over ? 0.9 : 1.0 - 0.34 * deep); const out = U.clone().multiplyScalar(c).addScaledVector(V, s), dir = A.clone().multiplyScalar(Math.cos(th)).addScaledVector(out, Math.sin(th)); // a third of them reach over the rim, the rest curl across the opening
      const lean = over ? out.clone() : out.clone().negate(), up = dir.clone().addScaledVector(lean, 0.25 + 0.5 * hash(i, 8, 1)).normalize(), x = lean.clone().addScaledVector(up, -lean.dot(up)).normalize(), z = x.clone().cross(up);
      this.ld.push({ p: dir.multiplyScalar(0.90 - 0.42 * deep), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, z)), s: 0.42 + 0.55 * hash(i, 2, 9), k: hash(i, 7, 2) });
    }
    this.#m = new THREE.Matrix4(); this.#q = new THREE.Quaternion(); this.#v = new THREE.Vector3(); this.#s = new THREE.Vector3();
  }
  #m; #q; #v; #s;
  set open(v) { this.u.uOpen.value = v; } get open() { return this.u.uOpen.value; }
  update(dt, t) {
    this.u.uTime.value = t; const o = this.open; this.tm.visible = this.limbs.mesh.visible = o > 0.02; if (!this.tm.visible) return;
    this.td.forEach((d, i) => { const g = Math.max(0, Math.min(1, o * 1.9 - d.k * 0.9)), e = g * g * (3 - 2 * g), sway = Math.sin(t * (0.23 + d.k * 0.25) + d.k * 20) * 0.13 + (1 - e) * 0.9; this.#q.setFromAxisAngle(d.axis, sway).multiply(d.q); this.#s.setScalar(Math.max(1e-4, d.s * e * this.radius)); this.#v.copy(d.p).multiplyScalar(this.radius * (0.9 + 0.1 * e)); this.tm.setMatrixAt(i, this.#m.compose(this.#v, this.#q, this.#s)); }); this.tm.instanceMatrix.needsUpdate = true;
    this.ld.forEach((d, i) => { const g = Math.max(0, Math.min(1, o * 2.2 - 0.5 - d.k * 0.7)), e = g * g * (3 - 2 * g); this.#s.setScalar(Math.max(1e-4, d.s * e * this.radius)); this.#v.copy(d.p).multiplyScalar(this.radius * 0.99); this.limbs.mesh.setMatrixAt(i, this.#m.compose(this.#v, d.q, this.#s)); }); this.limbs.mesh.instanceMatrix.needsUpdate = true;
  }
  /** World-space direction -> object-space unit vector on the surface. */
  toLocalDir(worldPoint, out = new THREE.Vector3()) { return this.group.worldToLocal(out.copy(worldPoint)).normalize(); }
}
const radiusIn = (k) => k;
