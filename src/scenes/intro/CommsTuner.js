import { el } from '../../ui/dom.js';
import { t } from '../../data/i18n.js';
/** Wave matching. Each control has its own strength meter and latches by itself once it is right, so a thumb on a small screen can do them one at a time. */
const WIN = { f: 0.07, a: 0.11, p: 0.1 }, DWELL = 0.25;
export function openTuner({ modal, audio, engine }, { title = 'com.title', hint = 'com.hint', locked = 'com.locked' } = {}) {
  return new Promise((res) => {
    const tgt = { f: 0.35 + Math.random() * 0.45, a: 0.35 + Math.random() * 0.45, p: 0.2 + Math.random() * 0.6 }, v = { f: 0.08, a: 0.95, p: 0.02 }, dials = {}; const c = el('canvas', { width: 720, height: 260, 'aria-hidden': 'true' }), x = c.getContext('2d'); let ok = false, beep = 0, strength = 0; const bar = el('i'), msg = el('p.msg', { role: 'status' }, t(hint));
    const dial = (k, l) => { const input = el('input', { type: 'range', min: 0, max: 1000, value: v[k] * 1000, 'aria-label': t(l), 'data-k': k }), fill = el('i'), state = el('b'); input.oninput = () => { if (!dials[k].on) v[k] = input.value / 1000; }; const node = el('label.dial.tune', {}, el('span', {}, t(l), ' ', state), input, el('div.bar', {}, fill)); dials[k] = { input, fill, state, node, t: 0, on: false }; return node; };
    const wave = (o, i, time) => 130 + Math.sin(i * (0.02 + o.f * 0.05) + o.p * 6.283 + time * 1.2) * (22 + o.a * 82);
    const node = el('div.panel', {}, el('h2', {}, t(title)), c, el('div.dials', {}, dial('f', 'com.freq'), dial('a', 'com.amp'), dial('p', 'com.phase')), el('div.lock', {}, el('span', {}, t('com.lock')), el('div.bar', {}, bar)), msg);
    const tick = (dt, time, paused) => {
      if (paused) return; let sum = 0, best = 0;
      for (const k of ['f', 'a', 'p']) {
        const d = dials[k], off = Math.abs(tgt[k] - v[k]); if (!d.on) { d.t = off < WIN[k] ? d.t + dt : 0; if (d.t >= DWELL) { d.on = true; d.input.disabled = true; d.node.classList.add('on'); d.state.textContent = '✓'; audio.play('confirm', { gain: 0.35, rate: 1.25 }); } }
        if (d.on) { v[k] += (tgt[k] - v[k]) * Math.min(1, dt * 10); d.input.value = v[k] * 1000; } const near = d.on ? 1 : Math.max(0, 1 - off / 0.6) ** 1.5 * 0.92; d.fill.style.width = `${near * 100}%`; sum += near; if (!d.on) best = Math.max(best, near);
      }
      const q = sum / 3, all = dials.f.on && dials.a.on && dials.p.on; strength += (q - strength) * Math.min(1, dt * 8); bar.style.width = `${strength * 100}%`;
      x.fillStyle = '#04100f'; x.fillRect(0, 0, 720, 260); x.strokeStyle = '#123335'; x.lineWidth = 1; x.beginPath(); for (let i = 0; i <= 720; i += 60) { x.moveTo(i, 0); x.lineTo(i, 260); } for (let j = 10; j < 260; j += 60) { x.moveTo(0, j); x.lineTo(720, j); } x.stroke();
      x.strokeStyle = '#4b9496'; x.lineWidth = 5; x.beginPath(); for (let i = 0; i <= 720; i += 4) x.lineTo(i, wave(tgt, i, time) + (Math.random() - 0.5) * (4 + (1 - q) * 22)); x.stroke(); x.strokeStyle = all ? '#c9fff9' : '#f0a83a'; x.lineWidth = 2.5; x.beginPath(); for (let i = 0; i <= 720; i += 4) x.lineTo(i, wave(v, i, time)); x.stroke();
      audio.loop('static', 0.02 + (1 - q) * 0.16, 0.2); beep -= dt; if (!all && best > 0.45 && beep <= 0) { audio.play('beep', { gain: 0.14 + best * 0.1, rate: 0.7 + best * 0.5 }); beep = 1.1 - best * 0.85; }
      if (all && !ok) { ok = true; msg.textContent = t(locked); msg.classList.add('good'); audio.play('confirm', { gain: 0.6 }); setTimeout(() => modal.close(), 1100); }
    };
    engine.updaters.add(tick); modal.open(node, { cls: 'device', onClose: () => { engine.updaters.delete(tick); audio.stopLoop('static', 0.6); res(ok); } }); node.tuner = { tgt, v, dials };
  });
}
