import { t, LINES } from '../data/i18n.js';
import { VOICED } from '../data/voices.js';
/** Sequential subtitle + voice player. say() resolves when the line has finished; a newer sequence cancels older ones. */
export class Dialogue {
  constructor(engine, audio, hud, settings) { this.engine = engine; this.audio = audio; this.hud = hud; this.settings = settings; this.token = 0; this.active = false; }
  cancel() { this.token++; this.cur?.stop(0.1); this.cur = null; this.hud.subtitle(null); this.active = false; }
  async say(key, { who = 'halvorsen', radio = who === 'ground' ? true : 'suit', gap = 0.35, pan = 0, noise = 0 } = {}) {
    const my = this.token, text = t(`line.${key}`); this.active = true; let dur = 1.3 + text.length * 0.055; if (radio) this.audio.play('squelch', { gain: who === 'ground' ? 0.35 : 0.12 });
    if (VOICED.has(key) || LINES.has(key)) { await this.audio.load(`voice/${key}`); if (my !== this.token) return false; this.cur = this.audio.play(`voice/${key}`, { bus: 'voice', radio, pan }); if (this.cur) dur = Math.max(1.2, this.cur.duration + 0.25); }
    if (noise) this.audio.loop('static', noise, 0.2); this.hud.subtitle(t(`who.${who}`), text); this.speaking = who; await this.wait(dur); if (my !== this.token) return false; if (noise) this.audio.stopLoop('static', 0.6); this.hud.subtitle(null); this.speaking = null; await this.wait(gap); if (my === this.token) this.active = false; return my === this.token;
  }
  wait(s) { return new Promise((r) => { let e = 0; const off = this.engine.updaters; const f = (dt, _, p) => { if (!p && (e += dt) >= s) { off.delete(f); r(); } }; off.add(f); }); }
}
