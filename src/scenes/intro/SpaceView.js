import * as THREE from 'three';
import { Moon } from './Moon.js';
import { Tentacles } from './Tentacles.js';
export const SUN_DIR = new THREE.Vector3(0.80, 0.46, 0.30).normalize(); // toward the sun: starboard, above, slightly aft
/** Everything outside the hull: stars, sun, Moon, Earth, the relay satellite, our own ship for exterior shots. */
export class SpaceView {
  constructor(engine, assets) { this.engine = engine; this.assets = assets; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x000000); this.camera = new THREE.PerspectiveCamera(70, 1, 0.02, 4000); this.shake = 0; }
  async load() {
    const { assets: a, engine: { tier } } = this; const [col, nor, det, tendril, sat, earth, ship] = await Promise.all([a.texture(`moon_col${tier.moonTex}`, { srgb: true }), a.texture(`moon_nor${tier.moonTex}`), a.texture('moon_detail', { repeat: true }), a.model('tendril'), a.model('sat'), a.texture('earth', { srgb: true }), a.model('ship')]);
    this.moon = new Moon({ col, nor, det, tendril, tier, sunDir: SUN_DIR }); this.moonHome = new THREE.Vector3(-0.30, -0.10, -1).normalize(); this.moonDist = 21; this.scene.add(this.moon.group);
    this.sun = new THREE.DirectionalLight(0xfff4e6, 4.2); this.sun.position.copy(SUN_DIR).multiplyScalar(100); this.scene.add(this.sun, new THREE.AmbientLight(0x8fa4c8, 0.05));
    this.sat = new THREE.Group(); const body = sat.scene; body.traverse((o) => { if (o.isMesh) { o.material.envMapIntensity = 0.4; o.material.metalness = Math.min(o.material.metalness, 0.6); } }); this.sat.add(body); this.sat.scale.setScalar(0.085); this.scene.add(this.sat); this.satBody = body;
    this.#mouthTendrils(); this.#stars(tier.stars); this.#sunGlare(); this.#earth(earth);
    this.ship = ship.scene; this.ship.visible = false; this.scene.add(this.ship); this.yaw = 0; this.placeMoon(); this.satT = 0;
  }
  #mouthTendrils() { this.mt = new Tentacles(11, this.moon.u); this.mt.mesh.visible = false; this.scene.add(this.mt.mesh); }
  #stars(n) {
    const p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n); let seed = 9; const r = () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296; const v = new THREE.Vector3(), band = new THREE.Vector3(0.3, 0.8, 0.52).normalize();
    for (let i = 0; i < n; i++) { do v.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < 0.01); v.normalize(); if (i % 5 > 1) { v.addScaledVector(band, -v.dot(band) * (0.75 + r() * 0.25)).normalize(); } v.toArray(p, i * 3); const m = Math.pow(r(), 7), h = r(); s[i] = 0.8 + m * 2.6; const b = 0.24 + m * 1.4 + r() * 0.2; c[i * 3] = b * (0.85 + h * 0.3); c[i * 3 + 1] = b * 0.95; c[i * 3 + 2] = b * (1.18 - h * 0.35); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    this.starU = { uDpr: { value: 1 } }; const m = new THREE.ShaderMaterial({ uniforms: this.starU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float aS; attribute vec3 color; varying vec3 vC; uniform float uDpr; void main(){ vC=color; vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*position*1000.,1.); gl_Position=p; gl_PointSize=aS*uDpr*1.5; }', fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vC*smoothstep(.5,.05,d),1.); }' });
    this.stars = new THREE.Points(g, m); this.stars.renderOrder = -5; this.scene.add(this.stars);
  }
  #sunGlare() {
    const mk = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const t = mk((x) => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, '#fff'); g.addColorStop(0.06, '#fff'); g.addColorStop(0.1, 'rgba(255,240,215,.5)'); g.addColorStop(0.3, 'rgba(255,215,165,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
    this.glare = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(3, 2.9, 2.7) })); this.glare.scale.setScalar(620); this.glare.position.copy(SUN_DIR).multiplyScalar(1500); this.scene.add(this.glare);
  }
  #earth(map) {
    const u = { uMap: { value: map }, uSun: { value: SUN_DIR } }; map.wrapS = THREE.RepeatWrapping;
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv; varying vec3 vN,vV; void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'uniform sampler2D uMap; uniform vec3 uSun; varying vec2 vUv; varying vec3 vN,vV; void main(){ vec3 n=normalize(vN); float l=smoothstep(-.12,.9,dot(n,uSun)); float f=pow(1.-max(dot(n,vV),0.),2.6); vec3 c=texture2D(uMap,vUv).rgb*l*2.1+vec3(.22,.48,1.)*f*l*2.2; gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    this.earth.position.copy(this.moonHome).multiplyScalar(-150).add(new THREE.Vector3(30, 18, 0)); this.earth.scale.setScalar(7); this.scene.add(this.earth);
  }
  placeMoon() {
    const g = this.moon.group; g.position.copy(this.moonHome).multiplyScalar(this.moonDist); // near side (+X local) looks at the ship at yaw 0
    g.quaternion.setFromEuler(new THREE.Euler(0, -Math.atan2(-g.position.z, -g.position.x) + this.yaw, 0, 'YXZ'));
  }
  /** Satellite on a slow pass over the near side. u: -1..1 along the track. */
  satelliteAt(u, alt = 1.07) { const c = this.moon.group.position, toCam = c.clone().negate().normalize(), right = new THREE.Vector3(0, 1, 0).cross(toCam).normalize(), up = toCam.clone().cross(right); const a = u * 0.42 - 0.12, b = 0.16 + u * 0.05; const d = toCam.clone().multiplyScalar(Math.cos(a) * Math.cos(b)).addScaledVector(right, Math.sin(a) * Math.cos(b)).addScaledVector(up, Math.sin(b)); return { pos: d.clone().multiplyScalar(this.moon.radius * alt).add(c), dir: d }; }
  update(dt, t) {
    this.moon.update(dt, t); this.starU.uDpr.value = this.engine.renderer.getPixelRatio(); this.earth.rotation.y += dt * 0.004; this.placeMoon();
  }
  setMouth(worldDirPoint, radius) { this.moon.group.updateMatrixWorld(true); this.moon.toLocalDir(worldDirPoint, this.moon.u.uMouth.value); this.moon.u.uMouthR.value = radius; }
  /** Ring of tentacles around the near-side mouth. grow 0..1.1 lengthens them; past 0.75 they close over whatever is above. */
  updateMouthTendrils(center, dir, grow) {
    const T = this.mt, vis = T.mesh.visible = grow > 0.01; if (!vis) return; const x = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), y = dir.clone().cross(x), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(); T.u.uCurl.value = 0.35 + 1.1 * Math.max(0, grow - 0.5);
    for (let i = 0; i < T.count; i++) { const a = (i / T.count) * Math.PI * 2 + 0.3 * Math.sin(i * 7), o = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)), up = dir.clone().addScaledVector(o, 0.55 - 0.35 * grow).normalize(), inw = o.clone().negate(); inw.addScaledVector(up, -inw.dot(up)).normalize(); q.setFromRotationMatrix(m.makeBasis(inw, up, inw.clone().cross(up))); p.copy(center).addScaledVector(o, 0.36).addScaledVector(dir, -0.10); s.setScalar(Math.max(1e-3, grow * (0.95 + 0.45 * Math.abs(Math.sin(i * 5.3))))); T.mesh.setMatrixAt(i, m.compose(p, q, s)); } T.mesh.instanceMatrix.needsUpdate = true;
  }
}
