import * as THREE from 'three';
import { Cinema } from './Cinema.js';
import { TIERS, resolveTier } from './Quality.js';
/** Owns the renderer and the frame. Scenes hand it layers ({scene,camera}) that are drawn back to front with a depth clear between. */
export class Engine {
  constructor(canvas, settings) {
    this.settings = settings; this.tierName = resolveTier(settings.quality); this.tier = TIERS[this.tierName];
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.tier.film, powerPreference: 'high-performance', stencil: false });
    if (this.tier.film && !r.extensions.has('EXT_color_buffer_float') && !r.extensions.has('EXT_color_buffer_half_float')) this.tier = { ...TIERS.medium };
    r.autoClear = false; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false;
    this.layers = []; this.updaters = new Set(); this.clock = new THREE.Timer(); this.scale = 1; this.frame = 0; this.acc = 0; this.n = 0; this.time = 0; this.paused = false;
    addEventListener('resize', () => this.resize()); this.resize();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.onContextLost?.(); });
  }
  setLayers(layers) {
    this.layers = layers; if (this.tier.film && !this.cinema) this.cinema = new Cinema(this.renderer, this.tier);
    this.resize();
  }
  resize() {
    const w = this.w = innerWidth, h = this.h = innerHeight; const dpr = Math.min(devicePixelRatio || 1, this.tier.maxDpr) * this.scale;
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.cinema?.setSize(this.renderer.domElement.width, this.renderer.domElement.height);
    this.aspect = w / h; this.onResize?.(w, h);
  }
  fov(base) { return this.aspect >= 1.2 ? base : Math.min(96, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(base / 2)) * Math.min(1.75, 1.2 / this.aspect)))); }
  start() { this.renderer.setAnimationLoop((t) => this.tick(t)); }
  tick(t) {
    this.clock.update(t); const raw = this.clock.getDelta(), dt = Math.min(raw, 0.05); this.frame++;
    if (!this.paused) this.time += dt; for (const u of [...this.updaters]) u(dt, this.time, this.paused); this.render(); this.#adapt(raw);
  }
  render() {
    const r = this.renderer; r.info.reset(); if (!this.layers.length) { r.setClearColor(0); r.clear(); return; }
    if (this.cinema) { this.cinema.render(this.layers, this.light?.()); return; }
    r.clear(); this.layers.forEach((l) => { if (l.hidden) return; r.clearDepth(); r.render(l.scene, l.camera); });
  }
  // Dynamic resolution: keep mid-range phones near 40+ fps without touching art settings.
  #adapt(dt) {
    if (dt > 0.5 || document.hidden || this.lockScale) return; this.acc += dt; if (++this.n < 90) return; const fps = this.n / this.acc; this.fps = fps; this.n = this.acc = 0;
    const s = this.scale, min = this.tier.film ? 0.42 : 0.55; if (fps < 34 && s > min) this.scale = Math.max(min, s - 0.12); else if (fps > 56 && s < 1) this.scale = Math.min(1, s + 0.06); if (s !== this.scale) this.resize();
  }
}
