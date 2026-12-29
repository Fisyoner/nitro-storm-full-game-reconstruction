import { el } from '../../ui/dom.js';
import { t } from '../../data/i18n.js';
/** Wave matching. Three live controls; the carrier drifts slightly so the lock has to be held, not just hit. */
export function openTuner({ modal, audio, engine }, { title = 'com.title', hint = 'com.hint', locked = 'com.locked' } = {}) {
  return new Promise((res) => {
    const tgt = { f: 0.35 + Math.random() * 0.45, a: 0.35 + Math.random() * 0.45, p: 0.2 + Math.random() * 0.6 }, v = { f: 0.08, a: 0.95, p: 0.02 }; const c = el('canvas', { width: 720, height: 260, 'aria-hidden': 'true' }), x = c.getContext('2d'); let hold = 0, ok = false, beep = 0; const bar = el('i'), msg = el('p.msg', { role: 'status' }, t(hint));
    const dial = (k, l) => { const r = el('input', { type: 'range', min: 0, max: 1000, value: v[k] * 1000, 'aria-label': t(l), 'data-k': k }); r.oninput = () => { v[k] = r.value / 1000; }; return el('label.dial', {}, el('span', {}, t(l)), r); };
    const wave = (o, i, time) => 130 + Math.sin(i * (0.02 + o.f * 0.05) + o.p * 6.283 + time * 1.2) * (22 + o.a * 82);
    const node = el('div.panel', {}, el('h2', {}, t(title)), c, el('div.dials', {}, dial('f', 'com.freq'), dial('a', 'com.amp'), dial('p', 'com.phase')), el('div.lock', {}, el('span', {}, t('com.lock')), el('div.bar', {}, bar)), msg);
    const tick = (dt, time, paused) => {
      if (paused) return; const d = { f: tgt.f, a: tgt.a + Math.sin(time * 0.5) * 0.02, p: tgt.p + Math.sin(time * 0.37) * 0.012 }; const e = Math.abs(d.f - v.f) * 1.5 + Math.abs(d.a - v.a) * 0.6 + Math.abs(d.p - v.p) * 0.8, q = Math.max(0, 1 - e / 0.6), hit = Math.abs(d.f - v.f) < 0.035 && Math.abs(d.a - v.a) < 0.1 && Math.abs(d.p - v.p) < 0.07;
      x.fillStyle = '#04100f'; x.fillRect(0, 0, 720, 260); x.strokeStyle = '#123335'; x.lineWidth = 1; x.beginPath(); for (let i = 0; i <= 720; i += 60) { x.moveTo(i, 0); x.lineTo(i, 260); } for (let j = 10; j < 260; j += 60) { x.moveTo(0, j); x.lineTo(720, j); } x.stroke();
      x.strokeStyle = '#4b9496'; x.lineWidth = 5; x.beginPath(); for (let i = 0; i <= 720; i += 4) x.lineTo(i, wave(d, i, time) + (Math.random() - 0.5) * (4 + (1 - q) * 22)); x.stroke(); x.strokeStyle = hit ? '#c9fff9' : '#f0a83a'; x.lineWidth = 2.5; x.beginPath(); for (let i = 0; i <= 720; i += 4) x.lineTo(i, wave(v, i, time)); x.stroke();
      audio.loop('static', 0.02 + (1 - q) * 0.16, 0.2); if (!ok) hold = Math.max(0, Math.min(1, hold + (hit ? dt / 1.6 : -dt * 0.8))); bar.style.width = `${hold * 100}%`; beep -= dt; if (hit && beep <= 0) { audio.play('beep', { gain: 0.25, rate: 0.9 + hold * 0.4 }); beep = 0.34; }
      if (hold >= 1 && !ok) { ok = true; msg.textContent = t(locked); msg.classList.add('good'); audio.play('confirm', { gain: 0.6 }); setTimeout(() => modal.close(), 900); }
    };
    engine.updaters.add(tick); modal.open(node, { cls: 'device', onClose: () => { engine.updaters.delete(tick); audio.stopLoop('static', 0.6); res(ok); } }); node.tuner = { tgt, v };
  });
}
