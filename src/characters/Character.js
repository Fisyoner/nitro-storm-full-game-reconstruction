import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
const UP = new THREE.Vector3(0, 1, 0), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _p = new THREE.Quaternion();
const ONCE = new Set(['point', 'fall', 'valve', 'press', 'lookback']);
const HEIGHT = { jiri: 1.88, alex: 1.82, maya: 1.7, noah: 1.86, lena: 1.68, turned: 1.84 };
/** Survivor or Turned: skinned body + the shared motion library, head look-at with eased turning, and walking along waypoints. */
export class Character {
  constructor(name, gltf, anims) {
    this.name = name; this.root = new THREE.Group(); const m = this.model = cloneSkinned(gltf.scene), k = (HEIGHT[name] || 1.8) / 1.9; m.scale.setScalar(k); m.position.y = 0.95 * k; this.root.add(m); this.height = 1.9 * k; this.meshes = [];
    m.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.meshes.push(o); } if (o.name === 'Head') this.head = o; });
    this.mixer = new THREE.AnimationMixer(m); this.actions = {}; for (const c of anims.animations) this.actions[c.name] = this.mixer.clipAction(c); this.lookTarget = null; this.w = 0; this.yaw = 0; this.pitch = 0; this.root.updateMatrixWorld(true); this.fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.head.getWorldQuaternion(new THREE.Quaternion()).invert()); this.path = null; this.speed = 1.15; this.rest = 'idle';
  }
  get pos() { return this.root.position; }
  /** Own copies of the materials, so one instance can be tinted without touching the others. */
  ownMaterials(fn) { for (const m of this.meshes) { m.material = m.material.clone(); fn?.(m.material); } return this; }
  play(n, fade = 0.45, rate = 1) { const a = this.actions[n]; if (!a) return this; a.timeScale = rate; if (this.cur === a) return this; a.reset().setEffectiveWeight(1).setEffectiveTimeScale(rate); if (ONCE.has(n)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } a.play(); if (this.cur) { if (fade > 0) a.crossFadeFrom(this.cur, fade); else this.cur.stop(); } this.cur = a; this.state = n; return this; }
  seek(k) { if (this.cur) this.cur.time = this.cur.getClip().duration * k; return this; }
  place(x, z, yaw = this.root.rotation.y, y = 0) { this.root.position.set(x, y, z); this.root.rotation.y = yaw; return this; }
  headPos(v = new THREE.Vector3()) { return this.head.getWorldPosition(v).add(_b.set(0, 0.08, 0)); }
  faceTo(p, dt, k = 3) { const d = wrap(Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - this.root.rotation.y); this.root.rotation.y += d * (1 - Math.exp(-dt * k)); return Math.abs(d); }
  /** Walk through [x, z] points; resolves when the last one is reached. */
  walk(points, { gait = 'walk', speed = 1.15, rate = 1, then = this.rest, yaw } = {}) { this.path?.done(false); this.play(gait, 0.35, rate); return new Promise((done) => { this.path = { points: points.map((p) => [...p]), speed, then, yaw, done }; }); }
  halt(clip = this.rest) { if (this.path) { const d = this.path.done; this.path = null; d(false); } this.play(clip); }
  update(dt) {
    const p = this.path; if (p) { const [x, z] = p.points[0], dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz), s = p.speed * dt; const off = this.faceTo({ x, z }, dt, 6); if (d <= Math.max(s, 0.04)) { this.pos.x = x; this.pos.z = z; p.points.shift(); if (!p.points.length) { this.path = null; this.play(p.then, 0.4); this.turnTo = p.yaw; p.done(true); } } else { const k = Math.min(1, s / d) * (off > 1.2 ? 0.25 : 1); this.pos.x += dx * k; this.pos.z += dz * k; } } else if (this.turnTo !== undefined) { const d = wrap(this.turnTo - this.root.rotation.y); this.root.rotation.y += d * (1 - Math.exp(-dt * 4)); if (Math.abs(d) < 0.02) this.turnTo = undefined; }
    this.mixer.update(dt); this.#look(dt);
  }
  #look(dt) {
    const h = this.head, on = !!this.lookTarget; this.w += ((on ? 1 : 0) - this.w) * (1 - Math.exp(-dt * 3)); if (this.w < 0.01) return; this.root.updateWorldMatrix(true, true); const f = this.root.rotation.y; h.getWorldQuaternion(_q); const c = _a.copy(this.fwd).applyQuaternion(_q), cy = wrap(Math.atan2(c.x, c.z) - f), cp = Math.asin(THREE.MathUtils.clamp(c.y, -1, 1));
    if (on) { const d = _b.copy(this.lookTarget).sub(h.getWorldPosition(_a)); let ty = wrap(Math.atan2(d.x, d.z) - f), tp = Math.atan2(d.y, Math.hypot(d.x, d.z)); if (Math.abs(ty) > 1.75) { ty = 0; tp = 0; } ty = THREE.MathUtils.clamp(ty, -1.15, 1.15); tp = THREE.MathUtils.clamp(tp, -0.55, 0.75); const k = 1 - Math.exp(-dt * 3.4); this.yaw += (ty - this.yaw) * k; this.pitch += (tp - this.pitch) * k; }
    const y = cy + wrap(this.yaw - cy) * this.w, pt = cp + (this.pitch - cp) * this.w, a = f + y; _r.setFromAxisAngle(UP, wrap(y - cy)).premultiply(_p.setFromAxisAngle(_a.set(Math.cos(a), 0, -Math.sin(a)), cp - pt)); h.parent.getWorldQuaternion(_p).invert(); h.quaternion.copy(_p.multiply(_r.multiply(_q))); h.updateMatrixWorld(true);
  }
  setVisible(v) { this.root.visible = v; return this; }
  dispose() { this.mixer.stopAllAction(); this.root.removeFromParent(); }
}
/** Loads bodies on demand and hands out independent instances. */
export class Cast {
  constructor(assets) { this.assets = assets; }
  async load(names) { const [an, ...g] = await Promise.all([this.assets.model('anims'), ...names.map((n) => this.assets.model(n))]); this.anims = an; this.gltf ??= {}; names.forEach((n, i) => { this.gltf[n] = g[i]; }); return this; }
  make(name) { return new Character(name, this.gltf[name], this.anims); }
}
