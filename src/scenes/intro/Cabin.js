import * as THREE from 'three';
import { SUN_DIR } from './SpaceView.js';
import { Screens } from './Screens.js';
const LM_SCALE = 0.6706; // printed by tools/assets/make_lightmap.py
/** Ship interior: lightmapped shell + generated props + live sun through the windows. */
export class Cabin {
  constructor(engine, assets) { this.engine = engine; this.assets = assets; this.scene = new THREE.Scene(); this.screens = new Screens(); this.props = {}; this.lightLevel = 1; this.aftLevel = 0.35; this.emergency = 0; }
  async load() {
    const a = this.assets, tier = this.engine.tier; const layout = await a.json('data/cabin_layout.json'); const names = [...new Set(layout.map((l) => l.model))];
    const pbr = async (n, rep = 1) => { const [m, nor, orm] = await Promise.all([a.texture(`${n}_col`, { srgb: true, repeat: true }), a.texture(`${n}_nor`, { repeat: true }), a.texture(`${n}_orm`, { repeat: true })]); for (const t of [m, nor, orm]) t.repeat.setScalar(rep); return { map: m, normalMap: nor, roughnessMap: orm }; };
    const [cab, lm, paint, metal, floor, quilt, ...gl] = await Promise.all([a.model('cabin'), a.texture(`cabin_lm${tier.moonTex}`, { srgb: true, channel: 1, flipY: false }), pbr('paint', 0.8), pbr('metal', 1.6), pbr('floor', 1), pbr('quilt', 1), ...names.map((n) => a.model(n))]);
    const S = (o, e = 0.35) => { const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, lightMap: lm, ...o }); m.userData.env = e; m.shadowSide = THREE.DoubleSide; return m; };
    this.lmMats = []; const lib = { paint: S(paint), metal: S({ ...metal, metalness: 0.45 }, 0.8), floor: S({ ...floor, metalness: 0.2 }, 0.5), quilt: S({ ...quilt, color: 0xffffff, normalScale: new THREE.Vector2(0.9, 0.9) }, 0.2), dark: S({ color: 0x2b2e31, roughness: 0.55, metalness: 0.3, normalMap: metal.normalMap, normalScale: new THREE.Vector2(0.4, 0.4) }, 0.7), rubber: S({ color: 0x161718, roughness: 0.8 }, 0.3), accent: S({ color: 0xa3560f, roughness: 0.5, metalness: 0.1 }, 0.4) };
    this.strip = new THREE.MeshBasicMaterial({ color: 0xffffff }); this.glass = new THREE.MeshStandardMaterial({ color: 0x0a0e12, transparent: true, opacity: 0.10, roughness: 0.06, metalness: 0, depthWrite: false }); this.glass.userData.env = 2.0;
    lib.quilt.color.setScalar(1.9); lib.floor.color.setScalar(1.6); this.shellMats = Object.values(lib); const shell = cab.scene;
    shell.traverse((o) => { if (!o.isMesh) return; const n = o.material.name; if (n === 'glass') { o.material = this.glass; o.renderOrder = 5; return; } o.material = n === 'lightstrip' ? this.strip : n.startsWith('screen_') ? this.screens.material(n.slice(7)) : lib[n] || lib.dark; o.castShadow = !n.startsWith('screen_') && n !== 'lightstrip'; o.receiveShadow = true; }); this.scene.add(shell); this.shell = shell; this.#liftScreens(shell);
    const byName = Object.fromEntries(names.map((n, i) => [n, gl[i]]));
    for (const it of layout) { const g = byName[it.model].scene.clone(true); g.position.fromArray(it.pos); g.quaternion.fromArray(it.quat); g.scale.multiplyScalar(it.size); g.name = it.id; g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material.userData.env = 0.9; } }); this.scene.add(g); this.props[it.id] = g; }
    this.#lights(tier); this.#dust(tier.dust); this.#shafts(); this.screens.drawAll(); this.#bakeEnv();
  }
  // The comms console leans further back than its displays; bring any buried corner out to the console face.
  #liftScreens(shell) {
    shell.updateMatrixWorld(true); const ms = [], solid = []; shell.traverse((o) => { if (!o.isMesh) return; const pg = Object.entries(this.screens.pages).find(([, q]) => q.tex === o.material.map)?.[0]; if (pg === 'comms' || pg === 'telem') ms.push(o); else if (!pg && o.material !== this.glass) solid.push(o); }); const ray = new THREE.Raycaster();
    for (const o of ms) { const P = o.geometry.attributes.position, N = new THREE.Vector3().fromBufferAttribute(o.geometry.attributes.normal, 0).transformDirection(o.matrixWorld), pts = []; for (let i = 0; i < P.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld)); const c = pts.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(pts.length); const out = new Float32Array(P.count * 3); pts.forEach((q, i) => { ray.set(q.clone().lerp(c, 0.12).addScaledVector(N, 0.3), N.clone().negate()); const h = ray.intersectObjects(solid, false)[0]; const lift = h && h.distance < 0.3 ? 0.3 - h.distance + 0.006 : 0; q.addScaledVector(N, lift); o.worldToLocal(q).toArray(out, i * 3); }); o.geometry.setAttribute('position', new THREE.BufferAttribute(out, 3)); o.geometry.computeBoundingSphere(); }
  }
  #lights(tier) {
    const sun = this.sun = new THREE.DirectionalLight(0xfff1dd, 6.5); sun.position.copy(SUN_DIR).multiplyScalar(9).add(new THREE.Vector3(0, 1, 0.3)); sun.target.position.set(0, 1, 0.3); sun.castShadow = true; const c = sun.shadow.camera; c.left = -4.2; c.right = 4.2; c.top = 3; c.bottom = -3; c.near = 2; c.far = 16; sun.shadow.mapSize.setScalar(tier.shadow); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.018; sun.shadow.radius = 2; this.scene.add(sun, sun.target);
    this.hemi = new THREE.HemisphereLight(0xdfe6ee, 0x3a3835, 0.55); this.lAft = new THREE.PointLight(0xfff0d8, 3.2, 7, 1.6); this.lAft.position.set(0, 2.15, 1.7); this.lFwd = new THREE.PointLight(0xfff0d8, 2.6, 6, 1.6); this.lFwd.position.set(0, 2.2, -0.2); this.lScreen = new THREE.PointLight(0x6fd6e0, 0.7, 2.6, 1.8); this.lScreen.position.set(0, 1.15, -1.45);
    this.lRed = new THREE.PointLight(0xff2a12, 0, 8, 1.3); this.lRed.position.set(0, 2.2, 0.6); this.lMoon = new THREE.PointLight(0xbfd0e6, 0, 9, 1.1); this.lMoon.position.set(-0.5, 1.4, -2.9); this.scene.add(this.hemi, this.lAft, this.lFwd, this.lScreen, this.lRed, this.lMoon);
  }
  #dust(n) { const dc = document.createElement('canvas'); dc.width = dc.height = 32; const dx = dc.getContext('2d'), dg = dx.createRadialGradient(16, 16, 0, 16, 16, 16); dg.addColorStop(0, '#fff'); dg.addColorStop(1, '#000'); dx.fillStyle = dg; dx.fillRect(0, 0, 32, 32); const dot = new THREE.CanvasTexture(dc); const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 3; p[i * 3 + 1] = 0.3 + Math.random() * 1.9; p[i * 3 + 2] = -2.4 + Math.random() * 5.6; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff0d8, size: 0.006, map: dot, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })); this.scene.add(this.dust); }
  // Soft light shafts under the starboard cockpit windows (additive, view-faded so they never read as planes).
  #shafts() {
    const m = this.shaftMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uK: { value: 1 } }, vertexShader: 'varying vec2 vUv; varying vec3 vN,vV; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'uniform float uK; varying vec2 vUv; varying vec3 vN,vV; void main(){ float e=smoothstep(0.,.45,vUv.x)*smoothstep(1.,.55,vUv.x)*pow(1.-vUv.y,1.6)*smoothstep(0.,.12,vUv.y); float f=smoothstep(.05,.6,abs(dot(normalize(vN),vV))); gl_FragColor=vec4(vec3(1.,.90,.74)*e*f*.075*uK,1.); }' });
    for (const [x, y, z, w] of [[1.95, 1.6, -0.12, 0.5], [2.0, 1.55, -1.02, 0.6], [1.35, 2.15, -1.02, 0.6], [1.5, 1.5, -2.3, 0.9]]) for (const off of [-0.14, 0.14]) { const L = 2.6, g = new THREE.PlaneGeometry(w, L); g.translate(0, L / 2, 0); const s = new THREE.Mesh(g, m); s.position.set(x, y + off * 0.6, z); const d = SUN_DIR.clone().negate(), n = new THREE.Vector3(0, 0, 1).cross(d).normalize().applyAxisAngle(d, off * 5); s.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(d.clone().cross(n), d, n)); s.renderOrder = 6; this.scene.add(s); }
  }
  #bakeEnv() {
    const pm = new THREE.PMREMGenerator(this.engine.renderer); const r = this.engine.renderer; this.applyLight(0); r.shadowMap.needsUpdate = true; this.env = pm.fromScene(this.scene, 0.03, 0.1, 30, { position: new THREE.Vector3(0, 1.4, 0.2) }).texture; pm.dispose();
    this.scene.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.material.envMap = this.env; o.material.needsUpdate = true; } });
  }
  setEnvScale(k) { this.scene.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) o.material.envMapIntensity = (o.material.userData.env ?? 0.8) * k; }); }
  applyLight() {
    const L = this.lightLevel, aft = this.aftLevel; const k = L * (0.62 + 0.38 * aft); for (const m of this.shellMats) m.lightMapIntensity = LM_SCALE * Math.PI * 3.3 * k + 0.02; this.strip.color.setRGB(3.2 * k + 0.02, 3.0 * k + 0.02, 2.6 * k + 0.02);
    this.hemi.intensity = 0.18 + 0.75 * k; this.lAft.intensity = 3.2 * L * aft; this.lFwd.intensity = 2.2 * L; this.lScreen.intensity = 0.7 * (this.screens.power.main ? 1 : 0); this.lRed.intensity = this.emergency * 7; this.setEnvScale(0.15 + 0.85 * k);
  }
  shadowDirty() { this.engine.renderer.shadowMap.needsUpdate = true; }
  update(dt, t) { this.screens.update(dt, t); this.dust.position.y = Math.sin(t * 0.11) * 0.08; this.dust.position.x = Math.sin(t * 0.07) * 0.1; }
}
