import * as THREE from 'three';
const CLIPS = { sit: 'human_000085', idle: 'human_000092', point: 'human_000041', walk: 'human_000260' };
/** Suited crew member: clip playback with crossfades and a head look-at. */
export class Astronaut {
  constructor(gltf, height = 1.86) {
    this.root = new THREE.Group(); const m = gltf.scene; m.scale.setScalar(height / 1.9); m.position.y = 0.952 * (height / 1.9); this.root.add(m); m.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material.userData.env = 0.9; this.mesh ??= o; } if (o.isBone && o.name.endsWith('Head')) this.head = o; if (o.isBone && o.name.endsWith('Neck')) this.neck = o; });
    this.mixer = new THREE.AnimationMixer(m); this.actions = {}; for (const [k, n] of Object.entries(CLIPS)) { const c = gltf.animations.find((a) => a.name === n); if (c) this.actions[k] = this.mixer.clipAction(c); }
    this.look = 0; this.lookTarget = null; this.#q = new THREE.Quaternion(); this.#yaw = null; this.#pitch = 0; this.root.updateMatrixWorld(true); this.#fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.head.getWorldQuaternion(new THREE.Quaternion()).invert());
  }
  #q; #yaw; #pitch; #fwd;
  play(name, fade = 0.5) { const a = this.actions[name]; if (!a || this.cur === a) return; a.reset().setEffectiveWeight(1).play(); if (this.cur) a.crossFadeFrom(this.cur, fade); this.cur = a; this.state = name; if (name === 'point') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
  freezeAt(k) { const a = this.cur; a.time = a.getClip().duration * k; a.paused = true; }
  /** Turns the head toward lookTarget. The clip's own head direction is measured first, so the result is absolute, not added on top of it. */
  update(dt) {
    this.mixer.update(dt); if (!this.head || !this.lookTarget) return; this.root.updateWorldMatrix(true, true); const f = this.root.rotation.y, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); const d = this.lookTarget.clone().sub(this.head.getWorldPosition(new THREE.Vector3())); const ty = THREE.MathUtils.clamp(wrap(Math.atan2(d.x, d.z) - f), -1.2, 1.2), tp = THREE.MathUtils.clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.5, 0.5);
    const hw = this.head.getWorldQuaternion(new THREE.Quaternion()), pw = this.head.parent.getWorldQuaternion(new THREE.Quaternion()), c = this.#fwd.clone().applyQuaternion(hw), cy = wrap(Math.atan2(c.x, c.z) - f), cp = Math.asin(THREE.MathUtils.clamp(c.y, -1, 1)); const k = 1 - Math.exp(-dt * 3.2); if (this.#yaw === null) { this.#yaw = ty; this.#pitch = tp; } this.#yaw += (ty - this.#yaw) * k; this.#pitch += (tp - this.#pitch) * k;
    const h = f + this.#yaw, side = new THREE.Vector3(Math.cos(h), 0, -Math.sin(h)); this.#q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), wrap(this.#yaw - cy)).premultiply(new THREE.Quaternion().setFromAxisAngle(side, cp - this.#pitch)); this.head.quaternion.copy(pw.invert().multiply(this.#q.multiply(hw)));
  }
}
