import { el } from './dom.js';
import { t } from '../data/i18n.js';
const S = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
export const ICON = { hand: 'M8 12V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5a1.5 1.5 0 0 1 3 0V11m0-4.5a1.5 1.5 0 0 1 3 0V14c0 4-2.2 7-6 7-3 0-4.4-1.6-6-4.6L4 13.6c-.6-1.2.9-2.3 2-1.2L8 14.5', pause: 'M9 5v14M15 5v14', book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4zM9 8h6M9 12h6' };
/** Floating joystick on the left, interact on the right, pause + journal on top (the last two also show on desktop). */
export class TouchControls {
  constructor(root, input) {
    this.input = input; this.zone = el('div.stickzone'); this.base = el('div.stick', {}, el('i')); this.knob = this.base.firstChild; this.zone.append(this.base); this.use = el('button.usebtn', { 'aria-label': t('ctl.use') }); this.use.innerHTML = S(ICON.hand); this.pause = el('button.icon', { 'aria-label': t('ctl.pause') }); this.pause.innerHTML = S(ICON.pause); this.journal = el('button.icon', { 'aria-label': t('ctl.journal') }); this.journal.innerHTML = S(ICON.book); this.el = el('div.touch', {}, this.zone, this.use, el('div.topbtns', {}, this.journal, this.pause)); this.el.classList.toggle('coarse', input.touch); root.append(this.el);
    const hit = (b, code) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); input.trigger(code); }); hit(this.use, 'KeyE'); this.use.addEventListener('pointerdown', () => { input.useHeld = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) this.use.addEventListener(n, () => { input.useHeld = false; }); hit(this.pause, 'Escape'); hit(this.journal, 'KeyJ');
    let id = null, ox = 0, oy = 0; const R = 54; const reset = () => { id = null; input.stick.x = input.stick.y = 0; this.knob.style.transform = ''; this.base.classList.remove('on'); this.base.style.left = this.base.style.top = ''; };
    this.zone.addEventListener('pointerdown', (e) => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { this.zone.setPointerCapture(id); } catch { /* synthetic pointer */ } const r = this.zone.getBoundingClientRect(); ox = e.clientX; oy = e.clientY; this.base.style.left = `${ox - r.left}px`; this.base.style.top = `${oy - r.top}px`; this.base.classList.add('on'); });
    this.zone.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; let x = e.clientX - ox, y = e.clientY - oy; const l = Math.hypot(x, y); if (l > R) { x *= R / l; y *= R / l; } this.knob.style.transform = `translate(${x}px,${y}px)`; const d = Math.min(1, l / R), k = d < 0.14 ? 0 : 1; input.stick.x = (x / R) * k; input.stick.y = (-y / R) * k; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) this.zone.addEventListener(n, (e) => { if (e.pointerId === id) reset(); }); this.reset = reset; this.show(false);
  }
  show(v, station = false) { this.el.classList.toggle('on', v); this.el.classList.toggle('station', station); if (!v) { this.reset?.(); this.input.useHeld = false; } }
  hot(v) { this.use.classList.toggle('hot', v); }
}
