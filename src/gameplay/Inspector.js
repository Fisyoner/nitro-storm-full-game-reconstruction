import * as THREE from 'three';
import { el } from '../ui/dom.js';
import { t } from '../data/i18n.js';
/** Hold an object up to the light: its own render layer, drag to rotate, with a caption. */
export class Inspector {
  constructor(env) { this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(32, 1, 0.05, 20); this.camera.position.z = 3; this.layer = { scene: this.scene, camera: this.camera, hidden: true }; const dim = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0x020404, transparent: true, opacity: 0.8, depthWrite: false })); dim.position.z = -8; dim.renderOrder = -1; this.scene.add(dim, new THREE.HemisphereLight(0xe8f0f5, 0x4a3d30, 1.4)); const k = new THREE.DirectionalLight(0xfff0dc, 3.4); k.position.set(2, 2.4, 3); const r = new THREE.DirectionalLight(0x79c9d6, 2.0); r.position.set(-3, 1, -2); this.scene.add(k, r); this.pivot = new THREE.Group(); this.scene.add(this.pivot); this.env = env; }
  open(src, text, modal, title) {
    this.pivot.clear(); const o = src.clone(true); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.setScalar(1); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()).length(); const g = new THREE.Group(); o.position.sub(c); g.add(o); g.scale.setScalar(1.25 / s); this.pivot.add(g); this.pivot.rotation.set(0.25, -0.5, 0); this.vy = 0.25; this.layer.hidden = false;
    const pad = el('div.inspectpad'); let last = null; pad.onpointerdown = (e) => { last = [e.clientX, e.clientY]; try { pad.setPointerCapture(e.pointerId); } catch { /* synthetic */ } }; pad.onpointermove = (e) => { if (!last) return; this.pivot.rotation.y += (e.clientX - last[0]) * 0.009; this.pivot.rotation.x = Math.max(-1.3, Math.min(1.3, this.pivot.rotation.x + (e.clientY - last[1]) * 0.009)); this.vy = 0; last = [e.clientX, e.clientY]; }; pad.onpointerup = pad.onpointercancel = () => { last = null; };
    return new Promise((r) => modal.open(el('div.inspect', {}, pad, el('div.caption', {}, el('h2', {}, title), el('p', {}, text), el('small', {}, t('act.rotate')))), { cls: 'bare', bare: true, onClose: () => { this.layer.hidden = true; r(); } }));
  }
  update(dt, aspect) { if (this.layer.hidden) return; this.pivot.rotation.y += this.vy * dt; const c = this.camera; if (c.aspect !== aspect) { c.aspect = aspect; c.fov = aspect < 1 ? 46 : 32; c.updateProjectionMatrix(); } this.pivot.position.y = 0.16; }
}
