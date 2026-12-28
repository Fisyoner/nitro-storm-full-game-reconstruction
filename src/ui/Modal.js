import { el } from './dom.js';
import { t } from '../data/i18n.js';
/** One modal at a time over the running game. Opening releases the pointer; closing returns control. */
export class Modal {
  constructor(root, input, audio) { this.root = root; this.input = input; this.audio = audio; this.current = null; addEventListener('keydown', (e) => { if (this.current && ['Escape', 'KeyQ'].includes(e.code) && this.current.closable) { e.preventDefault(); this.input.pressed.clear(); this.close(); } }); }
  open(node, { closable = true, cls = '', onClose, bare = false } = {}) {
    if (this.current) this.close(true); this.input.captureEnabled = false; this.input.unlock(); const x = closable ? el('button.close', { onclick: () => this.close() }, t('act.close')) : null; const wrap = el(`div.modal${cls ? `.${cls}` : ''}`, { role: 'dialog', 'aria-modal': 'true' }, bare ? [node, x] : el('div.sheet', {}, node, x)); this.root.append(wrap); requestAnimationFrame(() => wrap.classList.add('on')); this.current = { wrap, closable, onClose }; this.onChange?.(true); return wrap;
  }
  close(silent) { const c = this.current; if (!c) return; this.current = null; c.wrap.classList.remove('on'); setTimeout(() => c.wrap.remove(), 260); this.onChange?.(false, silent); c.onClose?.(); }
  document(title, body) { this.audio.play('click', { gain: 0.5, rate: 0.7 }); return new Promise((r) => this.open(el('article.paper', {}, el('h2', {}, title), el('div.body', {}, body)), { cls: 'doc', onClose: r })); }
}
