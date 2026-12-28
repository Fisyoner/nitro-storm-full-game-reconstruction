import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { TIERS, resolveTier } from './Quality.js';
/** Owns the renderer and the frame. Scenes hand it layers ({scene,camera}) that are drawn back to front with a depth clear between. */
export class Engine {
  constructor(canvas, settings) {
    this.settings = settings; this.tierName = resolveTier(settings.quality); this.tier = TIERS[this.tierName];
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.tier.bloom, powerPreference: 'high-performance', stencil: false });
    r.autoClear = false; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false;
    this.layers = []; this.updaters = new Set(); this.clock = new THREE.Timer(); this.scale = 1; this.frame = 0; this.acc = 0; this.n = 0; this.time = 0; this.paused = false;
    addEventListener('resize', () => this.resize()); this.resize();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.onContextLost?.(); });
  }
  setLayers(layers) {
    this.layers = layers; this.composer?.dispose(); this.composer = null;
    if (this.tier.bloom && layers.length) {
      const s = this.renderer.getDrawingBufferSize(new THREE.Vector2()); const rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: 4 });
      const c = this.composer = new EffectComposer(this.renderer, rt);
      this.passes = layers.map((l, i) => { const p = new RenderPass(l.scene, l.camera); p.clear = i === 0; p.clearDepth = i > 0; c.addPass(p); return p; });
      this.bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), 0.32, 0.55, 0.92); c.addPass(this.bloom); c.addPass(new OutputPass());
    }
    this.resize();
  }
  resize() {
    const w = this.w = innerWidth, h = this.h = innerHeight; const dpr = Math.min(devicePixelRatio || 1, this.tier.maxDpr) * this.scale;
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.composer?.setPixelRatio(dpr); this.composer?.setSize(w, h);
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
    if (this.composer) { this.passes.forEach((p, i) => { p.enabled = !this.layers[i].hidden; p.camera = this.layers[i].camera; p.clear = this.layers.findIndex((l) => !l.hidden) === i; }); this.composer.render(); return; }
    r.clear(); this.layers.forEach((l) => { if (l.hidden) return; r.clearDepth(); r.render(l.scene, l.camera); });
  }
  // Dynamic resolution: keep mid-range phones near 40+ fps without touching art settings.
  #adapt(dt) {
    if (dt > 0.5 || document.hidden || this.lockScale) return; this.acc += dt; if (++this.n < 90) return; const fps = this.n / this.acc; this.fps = fps; this.n = this.acc = 0;
    const s = this.scale; if (fps < 34 && s > 0.55) this.scale = Math.max(0.55, s - 0.12); else if (fps > 56 && s < 1) this.scale = Math.min(1, s + 0.06); if (s !== this.scale) this.resize();
  }
}
