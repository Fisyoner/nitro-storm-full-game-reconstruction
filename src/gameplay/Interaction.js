import * as THREE from 'three';
/** Picks the interactable nearest the centre of view. Angular test (not mesh raycast) so it stays forgiving on touch. */
export class Interaction {
  constructor(camera) { this.camera = camera; this.items = new Map(); this.current = null; this.enabled = true; this.#d = new THREE.Vector3(); this.#f = new THREE.Vector3(); }
  #d; #f;
  add(o) { this.items.set(o.id, { reach: 1.7, r: 0.22, active: true, ...o }); return this; }
  get(id) { return this.items.get(id); }
  setActive(id, v) { const i = this.items.get(id); if (i) i.active = v; }
  update() { let best = null, bs = 1e9; if (this.enabled) { this.camera.getWorldDirection(this.#f); for (const i of this.items.values()) { if (!(typeof i.active === 'function' ? i.active() : i.active)) continue; this.#d.copy(i.pos).sub(this.camera.position); const l = this.#d.length(); if (l > i.reach) continue; const a = this.#d.divideScalar(l).angleTo(this.#f), lim = Math.atan2(i.r, l) + 0.05; if (a < lim && a / lim < bs) { bs = a / lim; best = i; } } } const ch = best !== this.current; this.current = best; return ch; }
  use() { const c = this.current; if (c) c.use(c); return !!c; }
}
