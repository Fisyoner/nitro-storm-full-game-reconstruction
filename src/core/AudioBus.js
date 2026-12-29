// Web Audio mixer: buses for ambience / sfx / voice, looping beds with fades, radio filtering for voices.
export class AudioBus {
  constructor(settings) { this.settings = settings; this.buffers = new Map(); this.loops = new Map(); this.ctx = null; this.pending = new Map(); }
  unlock() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const c = this.ctx = new C(); this.master = c.createGain(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      this.master.connect(comp).connect(c.destination);
      this.bus = {}; for (const b of ['amb', 'sfx', 'voice']) { this.bus[b] = c.createGain(); this.bus[b].connect(this.master); }
      this.applySettings();
      document.addEventListener('visibilitychange', () => (document.hidden || this.held ? c.suspend() : c.resume()));
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  applySettings() { if (!this.ctx) return; this.master.gain.value = this.settings.volume; this.bus.voice.gain.value = 1.35 * this.settings.voice; }
  async load(name, url = `${import.meta.env.BASE_URL}assets/audio/${name}.mp3`) {
    if (this.buffers.has(name)) return this.buffers.get(name);
    if (this.pending.has(name)) return this.pending.get(name);
    const p = (async () => {
      const r = await fetch(url); if (!r.ok) throw new Error(`audio ${name}: ${r.status}`);
      const data = await r.arrayBuffer(); const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const buf = await (this.ctx || new Off(2, 1, 44100)).decodeAudioData(data); this.buffers.set(name, buf); return buf;
    })().catch((e) => { console.warn(e.message); return null; }).finally(() => this.pending.delete(name));
    this.pending.set(name, p); return p;
  }
  dropVoices() { for (const k of [...this.buffers.keys()]) if (k.startsWith('voice/')) this.buffers.delete(k); }
  preload(names) { return Promise.all(names.map((n) => this.load(n))); }
  play(name, { gain = 1, rate = 1, bus = 'sfx', pan = 0, delay = 0, radio = false } = {}) {
    const b = this.buffers.get(name); if (!this.ctx || !b) { if (!b) this.load(name); return null; }
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain;
    let n = s;
    if (radio) {
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = radio === 'suit' ? 260 : 480;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = radio === 'suit' ? 5200 : 2900;
      const ws = c.createWaveShaper(), k = radio === 'suit' ? 1.3 : 3.2; ws.curve = Float32Array.from({ length: 512 }, (_, i) => Math.tanh((i / 256 - 1) * k) / Math.tanh(k));
      n.connect(hp).connect(lp).connect(ws); n = ws;
    }
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); n.connect(p); n = p; }
    n.connect(g).connect(this.bus[bus]); s.start(c.currentTime + delay); return { source: s, gain: g, duration: b.duration / rate, stop: (f = 0.1) => { g.gain.setTargetAtTime(0, c.currentTime, f / 3); s.stop(c.currentTime + f); } };
  }
  async loop(name, gain = 0.5, fade = 1.5, rate = 1) {
    const cur = this.loops.get(name);
    if (cur) { cur.target = gain; if (this.ctx && cur.g) { cur.g.gain.setTargetAtTime(gain, this.ctx.currentTime, fade / 3); cur.s.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, fade / 3); } return; }
    const e = { target: gain }; this.loops.set(name, e); const b = await this.load(name);
    if (!b || !this.ctx || this.loops.get(name) !== e) { if (this.loops.get(name) === e) this.loops.delete(name); return; }
    const c = this.ctx; e.s = c.createBufferSource(); e.s.buffer = b; e.s.loop = true; e.s.loopStart = 0.03; e.s.loopEnd = b.duration - 0.03; e.s.playbackRate.value = rate; e.g = c.createGain(); e.g.gain.value = 0;
    e.s.connect(e.g).connect(this.bus.amb); e.s.start(); e.g.gain.setTargetAtTime(e.target, c.currentTime, fade / 3);
  }
  stopLoop(name, fade = 1.5) { const e = this.loops.get(name); this.loops.delete(name); if (!e?.g) return; e.g.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3); e.s.stop(this.ctx.currentTime + fade * 1.6); }
  stopAll(fade = 1) { for (const n of [...this.loops.keys()]) this.stopLoop(n, fade); }
}
