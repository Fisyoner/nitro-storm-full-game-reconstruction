import * as THREE from 'three';
import { el } from './dom.js';
import { t } from '../data/i18n.js';
/** Passive in-game overlay: crosshair, prompt, objective, subtitles, toasts, fades. Never captures input. */
export class HUD {
  constructor(root, settings, touch) {
    this.settings = settings; this.touch = touch; this.prompt = el('div.prompt'); this.cross = el('div.cross'); this.objText = el('span'); this.obj = el('div.objective', {}, this.objText); this.sub = el('div.subtitle', { role: 'status', 'aria-live': 'polite' }); this.toasts = el('div.toasts'); this.marker = el('div.marker'); this.place = el('div.place');
    this.mText = el('span'); this.mBar = el('i'); this.met = el('div.meter', {}, this.mText, el('div.bar', {}, this.mBar)); this.hud = el('div.hud', {}, this.met, this.cross, this.prompt, this.obj, this.toasts, this.marker); this.fadeEl = el('div.fade'); this.bars = el('div.bars', {}, el('i'), el('i')); root.append(el('div.vignette'), this.hud, this.bars, this.fadeEl, this.place, this.sub); this.#v = new THREE.Vector3(); this.show(false);
  }
  #v;
  show(v) { this.hud.classList.toggle('on', v); this.visible = v; }
  cinema(v) { this.bars.classList.toggle('on', v); }
  setPrompt(text) { this.cross.classList.toggle('hot', !!text); this.prompt.classList.toggle('on', !!text); if (text) this.prompt.replaceChildren(...(this.touch ? [] : [el('kbd', {}, 'E')]), el('span', {}, text)); this.onPrompt?.(!!text); }
  objective(text) { this.obj.classList.remove('on'); clearTimeout(this.ot); if (!text) return; this.ot = setTimeout(() => { this.objText.textContent = text; this.obj.classList.add('on'); }, 350); }
  subtitle(who, text) { if (!who || !this.settings.subtitles) { this.sub.classList.remove('on'); return; } this.sub.replaceChildren(el('b', {}, who), el('span', {}, text)); this.sub.classList.add('on'); }
  /** Centre-bottom gauge (held actions, attention, pull). */
  meter(label, v = 0, danger = false) { const m = this.met; m.classList.toggle('on', !!label); m.classList.toggle('danger', !!danger); if (!label) return; if (this.mLabel !== label) this.mText.textContent = this.mLabel = label; this.mBar.style.width = `${Math.max(0, Math.min(1, v)) * 100}%`; }
  toast(text, ms = 3200) { const e = el('div.toast', {}, text); this.toasts.replaceChildren(e); requestAnimationFrame(() => e.classList.add('on')); setTimeout(() => { e.classList.remove('on'); setTimeout(() => e.remove(), 400); }, ms); }
  fade(a, s = 0.8, color = '#000') { const f = this.fadeEl; f.style.background = color; f.style.transition = `opacity ${s}s linear`; void f.offsetWidth; f.style.opacity = a; }
  placeCard(a, b, ms = 5200) { this.place.replaceChildren(el('b', {}, a), el('span', {}, b)); this.place.classList.add('on'); setTimeout(() => this.place.classList.remove('on'), ms); }
  /** Projected waypoint; clamps to the screen edge when the target is behind the player. */
  updateMarker(pos, cam, w, h) { const m = this.marker; if (!pos) { m.style.opacity = 0; return; } const v = this.#v.copy(pos).project(cam); let x = v.x, y = v.y; if (v.z > 1) { x = -x; y = -Math.abs(y); const k = Math.max(Math.abs(x), Math.abs(y), 1e-3); x /= k; y /= k; } const ex = 1 - 72 / w, ey = 1 - 200 / h; x = Math.max(-ex, Math.min(ex, x)); y = Math.max(-ey, Math.min(ey, y)); m.style.transform = `translate(${((x + 1) / 2) * w}px,${((1 - y) / 2) * h}px) rotate(45deg)`; m.style.opacity = Math.hypot(x, y) < 0.18 ? 0.25 : 0.9; }
}
