import { el } from '../../ui/dom.js';
import { t } from '../../data/i18n.js';
import { PANEL, ORDER } from './breakerOrder.js';
/** Breaker puzzle. Seat the fuse, then close breakers in checklist order. Resolves true once the bus is live, false if left early. */
export function openBreakers({ modal, audio, screens, fuseIn, hasFuse, onFuse, onTrip }) {
  return new Promise((res) => {
    let seq = [], fuse = fuseIn, done = false; const st = screens.state; st.bus = [0, 0, 0, 0]; const msg = el('p.msg', { role: 'status' }, t('brk.hint')); const slot = el('button.fuse', {}, el('i'), el('span')); const br = PANEL.map((n, i) => { const b = el('button.breaker', { 'aria-pressed': 'false' }, el('i', {}, el('u')), el('b', { lang: 'en' }, n), el('small', {}, t('brk.off'))); b.onclick = () => flip(i); return b; });
    const paint = () => { slot.classList.toggle('in', fuse); slot.disabled = fuse; slot.lastChild.textContent = `${t('brk.slot')}: ${fuse ? t('brk.ok') : hasFuse() ? t('brk.insert') : t('brk.empty')}`; br.forEach((b, i) => { const on = seq.includes(PANEL[i]); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.lastChild.textContent = t(on ? 'brk.on' : 'brk.off'); st.bus[i] = on ? 1 : 0; }); st.fuse = fuse; };
    slot.onclick = () => { if (!hasFuse()) { audio.play('deny', { gain: 0.5 }); msg.textContent = t('toast.needfuse'); return; } fuse = true; audio.play('thunk', { gain: 0.8 }); onFuse(); paint(); };
    function flip(i) { if (done) return; const n = PANEL[i]; if (!fuse) { audio.play('deny', { gain: 0.5 }); msg.textContent = t('toast.needfuse'); return; } if (seq.includes(n)) return; seq.push(n); audio.play('switch', { gain: 0.9 }); paint(); if (n !== ORDER[seq.length - 1]) { done = true; setTimeout(() => { seq = []; done = false; audio.play('power_down', { gain: 0.35, rate: 1.7 }); audio.play('deny', { gain: 0.6 }); msg.textContent = t('brk.trip'); msg.classList.add('bad'); onTrip(); paint(); }, 280); return; } msg.classList.remove('bad'); msg.textContent = t('brk.hint'); if (seq.length === 4) { done = true; msg.textContent = t('brk.live'); msg.classList.add('good'); setTimeout(() => { ok = true; modal.close(); }, 900); } }
    let ok = false; paint(); modal.open(el('div.panel', {}, el('h2', {}, t('brk.title')), slot, el('div.breakers', {}, ...br), msg), { cls: 'device', onClose: () => { if (!ok) st.bus = [0, 0, 0, 0]; res(ok); } });
  });
}
