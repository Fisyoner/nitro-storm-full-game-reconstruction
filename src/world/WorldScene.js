import * as THREE from 'three';
import { Kit } from './Kit.js';
import { Sky } from './Sky.js';
import { Cast } from '../characters/Character.js';
import { Interaction } from '../gameplay/Interaction.js';
import { Inspector } from '../gameplay/Inspector.js';
import { disposeTree } from '../core/Assets.js';
import { t, hasText } from '../data/i18n.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _h = V(), _disc = V();
let blob; const blobMat = () => { if (blob) return blob; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (blob = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); };
/**
 * Base of every playable chapter. A chapter declares its steps and builds a place; the base owns loading, light, sky, people,
 * interactions, checkpoints, retry and teardown. World state is always derived from the step index, so any checkpoint can be resumed.
 * Subclasses define: id, steps, mats, props, people, look, spawns, marks, build(), wire(), state(i), begin_<step>(), tick().
 */
export class WorldScene {
  constructor(game) { this.game = game; for (const k of ['engine', 'assets', 'audio', 'input', 'hud', 'modal', 'player', 'dialogue', 'journal', 'save']) this[k] = game[k]; this.scene = new THREE.Scene(); this.time = 0; this.busy = false; this.npcs = new Map(); this.solids = []; this.off = new Set(); this.dead = false; }
  static mats = []; static props = []; static people = []; static sounds = [];
  get cam() { return this.player.camera; }
  get index() { return this.steps.indexOf(this.step); }
  get steps() { return this.constructor.steps; }
  get id() { return this.constructor.id; }
  at(step) { return this.index >= this.steps.indexOf(step); }
  wait(s) { return this.dialogue.wait(s); }
  tween(d, fn) { return new Promise((r) => { let e = 0; const f = (dt, time, p) => { if (this.dead) { this.engine.updaters.delete(f); return; } if (p) return; e += dt; const k = Math.min(1, e / d); fn(k * k * (3 - 2 * k), k, dt, time); if (k >= 1) { this.engine.updaters.delete(f); r(); } }; this.engine.updaters.add(f); }); }
  async until(fn) { while (!this.dead && !fn()) await this.wait(0.1); }
  // ---------- loading ----------
  async load() {
    const C = this.constructor, L = this.look; this.kit = new Kit(this.scene, this.assets, this.engine); this.cast = new Cast(this.assets); this.interaction = new Interaction(this.player.camera); this.player.camera.far = L.far || 220; this.player.camera.near = 0.05; this.player.pace = L.pace || 1; this.player.eye = 1.64; this.player.baseFov = 70; this.player.bounds = L.bounds; this.player.boxes = [];
    this.sky = new Sky(this.engine, this.assets, L.sky); const jobs = [this.kit.load(C.mats, C.props), this.cast.load(C.people), this.audio.preload(C.sounds)]; if (L.moon) jobs.push(this.sky.addMoon(L.moon)); await Promise.all(jobs); this.#light(L); await this.build(this.kit); this.kit.finish(); this.static = this.kit.colliders; this.inspector = new Inspector(this.scene.environment); this.inspector.scene.environment = this.scene.environment;
    this.layers = [{ scene: this.sky.scene, camera: this.sky.camera }, { scene: this.scene, camera: this.player.camera }, this.inspector.layer]; this.wire(); this.engine.cinema?.setMood(this.id); const lit = []; this.engine.light = () => { lit.length = 0; for (const s of this.kit.pool || []) if (s.p.intensity > 0) lit.push({ pos: s.p.position, color: s.p.color, k: s.p.intensity }); return { sun: this.sun, lamps: lit, disc: this.sky.moon?.group.visible ? this.sky.moonDir(_disc) : null }; };
  }
  #light(L) {
    const S = this.scene; if (L.fog) S.fog = new THREE.FogExp2(L.fog[0], L.fog[1]); S.add(this.hemi = new THREE.HemisphereLight(L.hemi[0], L.hemi[1], L.hemi[2] * (this.engine.tier.fill || 1))); const s = L.sun; if (s) { const l = this.sun = new THREE.DirectionalLight(s.color, s.power * (this.engine.tier.key || 1)); this.sunDir = V(...s.dir).normalize(); l.castShadow = true; l.shadow.mapSize.setScalar(this.engine.tier.shadow); const r = s.range || 17, c = l.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 90; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.05; S.add(l, l.target); }
    const pm = new THREE.PMREMGenerator(this.engine.renderer), m = this.sky.moon?.group; if (m) m.visible = false; this.envRT = pm.fromScene(this.sky.scene, 0, 0.1, 100); if (m) m.visible = true; S.environment = this.envRT.texture; S.environmentIntensity = (L.env ?? 0.5) * Math.sqrt(this.engine.tier.fill || 1); pm.dispose(); this.audio.reverb?.(L.reverb);
  }
  // ---------- people ----------
  /** A survivor in the scene. talk: key list, or function. Everyone looks at the player when they come near. */
  npc(name, { x = 0, z = 0, yaw = 0, clip = 'idle', body = name, talk, solid = true, watch = 3.4, label, when } = {}) {
    const c = this.cast.make(body); this.scene.add(c.root); c.place(x, z, yaw).play(clip, 0); c.mixer.setTime(Math.random() * 3); const n = { name, c, talk, solid, watch, box: [0, 0, 0, 0], aim: V(), pos: V(), look: true, on: true }; this.npcs.set(name, n); if (this.look.blob) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), blobMat()); b.position.y = 0.035; c.root.add(b); }
    if (talk) this.on(name, { pos: n.pos, r: 0.36, reach: 2.4, when: () => n.on && c.root.visible && !this.dialogue.active && (!when || when()), label: () => t(label || 'act.speak', { o: hasText(`who.${name}`) ? t(`who.${name}`) : t(`who.${body}`) }), use: () => this.#speak(n) }); return c;
  }
  async #speak(n) { n.talking = true; const was = n.c.state, p = n.c.path; if (!p && ['idle', 'idle2', 'lookback', 'read'].includes(was)) n.c.turnTo = Math.atan2(this.cam.position.x - n.c.pos.x, this.cam.position.z - n.c.pos.z); try { const r = typeof n.talk === 'function' ? await n.talk() : n.talk; if (Array.isArray(r)) await this.say(...r); } finally { n.talking = false; } }
  who(name) { return this.npcs.get(name)?.c; }
  show(name, v = true) { const n = this.npcs.get(name); n.on = v; n.c.root.visible = v; return n.c; }
  /** Put someone somewhere: used by state(). */
  put(name, x, z, yaw, clip = 'idle', y = 0) { const n = this.npcs.get(name), c = n.c; c.path = null; c.turnTo = undefined; c.place(x, z, yaw, y).play(clip, 0); n.on = c.root.visible = true; n.look = true; clearTimeout(n.r); n.routine = null; return c; }
  /** Unscripted daily life: loop through [{at:[x,z], via:[[x,z]], yaw, clip, time}] and pause while spoken to. */
  routine(name, stops) { const n = this.npcs.get(name); n.routine = { stops, i: -1, left: 1 + Math.random() * 3 }; }
  #life(n, dt) { const r = n.routine; if (!r || n.talking || n.c.path) return; if ((r.left -= dt) > 0) return; r.i = (r.i + 1) % r.stops.length; const s = r.stops[r.i]; r.left = s.time || 6; n.c.walk([...(s.via || []), s.at], { gait: 'walk', rate: 0.68, speed: 1.35, then: s.clip || 'idle', yaw: s.yaw }); }
  async say(...keys) { for (const k of keys) { if (this.dead) return false; const who = this.game.lineWho(k), n = this.npcs.get(this.speaker?.[who] || who); if (n) n.talking = true; const pan = n ? this.panOf(n.pos) : 0; const ok = await this.dialogue.say(k, { who, pan, radio: this.radioWho?.(who) || false }); if (n) n.talking = false; if (!ok) return false; } return true; }
  panOf(p) { const d = _h.copy(p).sub(this.cam.position), a = Math.atan2(d.x, -d.z) + this.player.yaw; return Math.sin(a) * 0.6; }
  /** Someone keeps to the player's trail, a step behind, while cond() holds. */
  async follow(name, cond, { slow = 'walk', slowRate = 0.7, slowSpeed = 1.5, fast = 'run', fastSpeed = 3.2, fastRate = 0.9, gap = 1.5, rest = 'idle' } = {}) { const n = this.npcs.get(name), c = n.c, trail = [], turn = (n.turn = (n.turn || 0) + 1); n.solid = false; while (!this.dead && n.turn === turn && cond()) { const p = this.player.pos, l = trail.at(-1); if (!l || Math.hypot(p.x - l[0], p.z - l[1]) > 0.45) trail.push([p.x, p.z]); const d = Math.hypot(p.x - c.pos.x, p.z - c.pos.z); if (d > gap && trail.length > 1 && !c.path) { const q = trail.shift(), far = d > 3.6; if (Math.hypot(p.x - q[0], p.z - q[1]) > 0.9) c.walk([q], { gait: far ? fast : slow, speed: far ? fastSpeed : slowSpeed, rate: far ? fastRate : slowRate, then: far ? fast : slow }); } else if (!c.path && c.state !== rest && d <= gap) c.play(rest); await this.wait(0.08); } }
  // ---------- interactions ----------
  on(id, o) { this.interaction.add({ id, ...o, active: () => !this.busy && (o.when ? o.when() : true) }); return this; }
  label(k, o) { return () => t(k, o ? { o: t(o) } : undefined); }
  doc(id, pos, o = {}) { this.on(`doc_${id}`, { pos, r: 0.2, reach: 1.9, label: () => t('act.read', { o: t(`doc.${id}`) }), use: async () => { await this.journal.read(id); this.#save(); }, ...o }); }
  inspect(id, obj, pos, o = {}) { this.on(`insp_${id}`, { pos, r: 0.2, reach: 1.9, label: () => t('act.inspect', { o: t(`o.${id}`) }), use: async () => { this.audio.play('click', { gain: 0.4, rate: 0.8 }); await this.inspector.open(obj, t(`insp.${id}`), this.modal, t(`o.${id}`)); }, ...o }); }
  give(item) { this.journal.add(item); this.audio.play('confirm', { gain: 0.35 }); this.hud.toast(t('toast.took', { o: t(`it.${item}`) })); }
  /** Keep the action held near a point. Resolves true when full, false when let go or walked away. */
  holdUse(pos, secs, { key = 'hud.hold', sound, every = 0.5, reach = 2.4, keep = false, start = 0, onTick } = {}) {
    if (this.holding) return Promise.resolve(false); this.holding = true; return new Promise((res) => { let v = start, beat = 0, grace = 0.35; const f = (dt, _, p) => { if (this.dead) { this.engine.updaters.delete(f); return; } if (p) return; grace -= dt; const ok = (this.input.holding || grace > 0) && this.cam.position.distanceTo(pos) < reach && !this.failing; if (ok) { v += dt / secs; if (sound && (beat -= dt) <= 0) { beat = every; this.audio.play(sound, { gain: 0.35, rate: 0.85 + v * 0.3 }); } } this.hud.meter(t(key), Math.min(1, v)); onTick?.(Math.min(1, v), dt); if (v >= 1 || !ok) { this.engine.updaters.delete(f); this.holding = false; this.hud.meter(null); res(v >= 1 ? true : keep ? v : false); } }; this.engine.updaters.add(f); });
  }
  /** Conversation choice shown over the live scene. opts: [[id, textKey]]. */
  choose(titleKey, opts, vars) { return this.game.choose(t(titleKey, vars), opts.map(([id, k]) => [id, t(k)])); }
  // ---------- flow ----------
  objective(step = this.step) { return t(`obj.c${this.id}_${step}`); }
  #save() { this.save.checkpoint(this.id, this.step, { ...this.journal.data(), flags: this.flags }); }
  apply(step) { this.step = step; this.busy = false; this.failing = false; this.holding = false; this.hud.meter(null); this.state(this.index); }
  async start(step) {
    const s = this.steps.includes(step) ? step : this.steps[0], d = this.save.progress?.data || {}; this.journal.load(d); this.flags = { ...(d.flags || {}) }; this.player.camera.updateProjectionMatrix(); this.engine.setLayers(this.layers); this.player.onStep = (v) => this.audio.play(`${this.stepSound?.() || this.look.step || 'step'}${(Math.random() * 4) | 0}`, { gain: v > 2.6 ? 0.34 : 0.2, rate: 0.9 + Math.random() * 0.18 }); for (const [n, g] of Object.entries(this.look.amb || {})) this.audio.loop(n, g, 3); await this.begin(s);
  }
  async begin(step, silent = false) {
    this.dialogue.cancel(); this.apply(step); const p = this.spawns[step]; if (p) this.player.place(...p, 0); this.#boxes(); await this.engine.renderer.compileAsync(this.scene, this.cam).catch(() => {}); const open = this[`open_${step}`]; if (open && !silent) { this.busy = true; await open.call(this); if (this.dead) return; this.busy = false; } else { this.player.focus = null; this.hud.fade(0, 1.4); this.game.control(true); } this.enter(step, !silent);
  }
  enter(step, save = true) { this.step = step; if (save) this.#save(); const o = this.objective(); this.journal.objective = o; this.hud.objective(o); this.audio.play('click', { gain: 0.2, rate: 1.4 }); this[`begin_${step}`]?.(); }
  /** Move on without a cut. */
  next(step) { this.step = step; this.enter(step); }
  async fail(key) { if (this.failing || this.dead) return; this.failing = true; this.busy = true; this.dialogue.cancel(); this.audio.play('stinger', { gain: 0.5 }); this.player.shake(0.9); this.game.control(false); this.hud.fade(1, 0.9); await this.wait(1.2); await this.game.textCard(t(key), 2.4); if (this.dead) return; await this.begin(this.step, true); }
  cinema(v) { this.hud.cinema(v); this.game.control(!v); this.busy = v; }
  look3(eye, target, o) { return this.player.focusOn(eye, target, o); }
  async finish() { if (this.finished) return; this.finished = true; this.busy = true; this.game.control(false); this.hud.fade(1, 1.8); this.audio.stopAll(2.4); await this.wait(2.2); this.hud.cinema(false); await this.game.nextChapter(this.id); }
  lighting(k) { this.hemi.intensity = this.look.hemi[2] * k; }
  // ---------- frame ----------
  #boxes() { const P = this.player, list = P.boxes; list.length = 0; for (const b of this.static) list.push(b); for (const b of this.solids) if (!b.off) list.push(b.box || b); for (const n of this.npcs.values()) if (n.solid && n.on) { const p = n.c.pos, r = 0.2; n.box[0] = p.x - r; n.box[1] = p.x + r; n.box[2] = p.z - r; n.box[3] = p.z + r; list.push(n.box); } }
  door(box) { const b = { box, off: false }; this.solids.push(b); return b; }
  update(dt, time) {
    if (this.dead) return; this.time += dt; const cam = this.cam; for (const n of this.npcs.values()) { if (!n.c.root.visible) continue; this.#life(n, dt); n.c.headPos(n.pos); const d = n.pos.distanceTo(cam.position); if (n.watch) n.c.lookTarget = n.look && (n.talking || d < n.watch) ? n.aim.copy(cam.position) : n.lookAt || null; if (d < 45) n.c.update(dt); n.pos.y -= 0.1; }
    this.#boxes(); this.player.update(dt, time); this.tick?.(dt, time); this.kit.update(dt, time, cam.position); this.sky.update(dt, time, cam); this.weather?.update(dt, time, cam.position); if (this.sun) { const s = this.sun, g = 1.2; s.target.position.set(Math.round(cam.position.x / g) * g, 0, Math.round(cam.position.z / g) * g); s.position.copy(this.sunDir).multiplyScalar(42).add(s.target.position); }
    const tn = this.engine.tierName; if (this.engine.tier.film || this.engine.frame % (tn === 'medium' ? 2 : 6) === 0) this.engine.renderer.shadowMap.needsUpdate = true;
    this.inspector.update(dt, this.engine.aspect); this.interaction.enabled = this.game.playing && !this.busy && !this.modal.current && !this.holding; const ch = this.interaction.update(), it = this.interaction.current, lb = it ? (typeof it.label === 'function' ? it.label() : it.label) : null; if (ch || lb !== this.lbl) this.hud.setPrompt(this.lbl = lb); if (it && this.interaction.enabled && this.input.was('KeyE')) { this.input.pressed.delete('KeyE'); this.interaction.use(); }
    const m = this.game.playing && !this.busy ? (this.markNow?.() ?? this.marks[this.step]) : null; this.hud.updateMarker(m || null, cam, this.engine.w, this.engine.h);
  }
  dispose() { this.dead = true; blob = null; this.dialogue.cancel(); this.audio.stopAll(0.5); for (const n of this.npcs.values()) n.c.dispose(); this.hud.setPrompt(null); this.hud.meter(null); this.hud.updateMarker(null); this.inspector && disposeTree(this.inspector.scene); disposeTree(this.scene); disposeTree(this.sky.scene); this.envRT?.dispose(); this.sun?.shadow.map?.dispose(); this.engine.light = null; this.engine.setLayers([]); }
}
