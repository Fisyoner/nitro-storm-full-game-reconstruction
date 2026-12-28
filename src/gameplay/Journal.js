import { el } from '../ui/dom.js';
import { t } from '../data/i18n.js';
/** Carried items + collected documents, persisted in the checkpoint data. */
export class Journal {
  constructor(modal, hud) { this.modal = modal; this.hud = hud; this.items = new Set(); this.docs = new Set(); this.objective = ''; }
  load(d = {}) { this.items = new Set(d.items || []); this.docs = new Set(d.docs || []); }
  data() { return { items: [...this.items], docs: [...this.docs] }; }
  add(i) { this.items.add(i); } has(i) { return this.items.has(i); } remove(i) { this.items.delete(i); }
  async read(d) { const fresh = !this.docs.has(d); this.docs.add(d); await this.modal.document(t(`doc.${d}`), t(`doc.${d}.b`)); if (fresh) { this.hud.toast(t('toast.doc', { d: t(`doc.${d}`) })); this.onAdd?.(); } }
  open() { const list = (a) => (a.length ? a : [el('p.none', {}, t('jr.none'))]); this.modal.open(el('div.journal', {}, el('h2', {}, t('jr.title')), el('h3', {}, t('jr.obj')), el('p', {}, this.objective || t('jr.none')), el('h3', {}, t('jr.items')), ...list([...this.items].map((i) => el('p', {}, t(`it.${i}`)))), el('h3', {}, t('jr.docs')), ...list([...this.docs].map((d) => el('button.row', { onclick: () => this.read(d) }, t(`doc.${d}`)))))); }
}
