import * as THREE from 'three';
import { SpaceView } from './SpaceView.js';
import { Cabin } from './Cabin.js';
import { ScopeView } from './ScopeView.js';
import { openBreakers } from './BreakerPanel.js';
import { openTuner } from './CommsTuner.js';
import { playFinale } from './Finale.js';
import { Astronaut } from '../../characters/Astronaut.js';
import { Interaction } from '../../gameplay/Interaction.js';
import { Inspector } from '../../gameplay/Inspector.js';
import { disposeTree } from '../../core/Assets.js';
import { t } from '../../data/i18n.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const STEPS = ['wake', 'fuse', 'breakers', 'comms', 'scope', 'window', 'call', 'finale'];
const MARK = { talk: V(-0.92, 1.35, -0.72), fuse: V(-1.12, 0.62, 3.1), breakers: V(-1.82, 1.25, 3.03), comms: V(1.8, 1.17, 1.34), scope: V(-1.2, 1.25, 1.32), window: V(0.25, 1.5, -0.55), call: V(1.8, 1.17, 1.34), finale: V(0.25, 1.5, -0.55) };
// [x0, x1, z0, z1] footprints of furniture on the deck.
const BOXES = [[-1.4, -0.5, -1.2, -0.36], [0.5, 1.4, -1.2, -0.36], [-0.3, 0.3, -1.95, -1.0], [-1.9, -1.2, 0.67, 1.97], [1.22, 1.9, 0.5, 2.13], [1.45, 1.9, 2.2, 3.3], [0.65, 1.6, 2.95, 3.6], [-1.44, -0.8, 3.03, 3.6], [-1.5, -1.24, -0.42, -0.14]];
const AHEAD = V(-0.95, 1.2, -6);
const STAND = { x: -0.74, z: -0.02 };
/** Chapter "intro": The Moon's Awakening. Owns the spacecraft and drives the story one checkpointed step at a time. */
export class IntroScene {
  constructor(game) { this.game = game; for (const k of ['engine', 'assets', 'audio', 'input', 'hud', 'modal', 'player', 'dialogue', 'journal', 'save']) this[k] = game[k]; this.time = 0; this.busy = false; }
  async load() {
    this.space = new SpaceView(this.engine, this.assets); this.cabin = new Cabin(this.engine, this.assets); const [, , astro] = await Promise.all([this.space.load(), this.cabin.load(), this.assets.model('astronaut')]);
    this.h = new Astronaut(astro); this.cabin.scene.add(this.h.root); this.h.root.traverse((o) => { if (o.isMesh) { o.material.envMap = this.cabin.env; } }); this.inspector = new Inspector(this.cabin.env);
    this.interaction = new Interaction(this.player.camera); this.layers = [{ scene: this.space.scene, camera: this.space.camera }, { scene: this.cabin.scene, camera: this.player.camera }, this.inspector.layer]; this.scope = new ScopeView({ engine: this.engine, input: this.input, audio: this.audio, space: this.space, screens: this.cabin.screens, root: this.game.uiRoot, dialogue: this.dialogue, settings: this.save.settings });
    this.player.boxes = [...BOXES]; this.player.bounds = [-1.1, 1.1, -1.75, 3.15]; this.player.onStep = (s) => this.audio.play(`step${(Math.random() * 4) | 0}`, { gain: s > 2 ? 0.34 : 0.2, rate: 0.92 + Math.random() * 0.16 }); this.#interactables(); this.h.lookTarget = AHEAD; this.applyState('wake'); this.cabin.applyLight();
  }
  objective(step = this.step) { return t(`obj.${step === 'wake' ? 'talk' : step}`); }
  dispose() { this.dialogue.cancel(); this.audio.stopAll(1); disposeTree(this.space.scene); disposeTree(this.cabin.scene); disposeTree(this.inspector.scene); this.engine.light = null; this.engine.setLayers([]); }
  get cam() { return this.player.camera; }
  wait(s) { return this.dialogue.wait(s); }
  tween(d, fn) { return new Promise((r) => { let e = 0; const f = (dt, time, p) => { if (p) return; e += dt; const k = Math.min(1, e / d); fn(k * k * (3 - 2 * k), k, dt, time); if (k >= 1) { this.engine.updaters.delete(f); r(); } }; this.engine.updaters.add(f); }); }
  /** Title backdrop: the Moon alone, drifting. */
  showTitle() { this.title = true; this.layers[1].hidden = true; this.engine.setLayers(this.layers); this.engine.cinema?.setMood('intro'); this.engine.light = () => ({ sun: this.cabin.sun, lamps: [], disc: null }); }
  // ---------- world state derived purely from the current step, so any checkpoint can be resumed ----------
  applyState(step) {
    const i = STEPS.indexOf(step), c = this.cabin, s = c.screens; this.step = step; s.power.main = true; s.power.aft = i >= 3; s.state.fuse = i >= 3; s.state.bus = i >= 3 ? [1, 1, 1, 1] : [0, 0, 0, 0]; s.state.lock = i >= 4; s.state.sat = i >= 5 ? 0 : 1; s.state.mode = i >= 7 ? 'corrupt' : i >= 5 ? 'wrong' : 'normal'; c.aftLevel = i >= 3 ? 1 : 0.35; c.lightLevel = i >= 7 ? 0.1 : 1; c.emergency = i >= 7 ? 1 : 0; this.space.yaw = [0, 0, 0, 0, 0, 0, 1.0, 1.75][i]; this.scope.gone = i >= 5; this.space.sat.visible = i < 5; this.space.moon.open = 0; this.space.moon.u.uPupil.value = 0; this.seat(i < 5 ? 'seat' : 'window'); s.state.moonYaw = this.space.yaw; c.applyLight(); s.drawAll(); c.shadowDirty();
  }
  seat(where) { const r = this.h.root; if (where === 'seat') { r.position.set(-0.92, 0, -0.98); r.rotation.y = Math.PI; this.h.play('sit', 0); MARK.talk.set(-0.92, 1.25, -0.72); this.player.boxes = [...BOXES]; } else { r.position.set(STAND.x, 0, STAND.z); r.rotation.y = Math.PI - 0.12; this.h.play('idle', 0); MARK.talk.set(STAND.x, 1.55, STAND.z); this.player.boxes = [...BOXES, [STAND.x - 0.2, STAND.x + 0.2, STAND.z - 0.2, STAND.z + 0.2]]; } this.h.seated = where === 'seat'; }
  // ---------- flow ----------
  async start(step) {
    this.title = false; this.layers[1].hidden = false; this.layers[0].camera = this.space.camera; this.engine.setLayers(this.layers); this.journal.load(this.save.progress?.data); this.applyState(step); this.audio.loop('amb_cabin', 0.5, 3); if (step === 'wake') return this.#wake(); const p = { fuse: [0, 0.3, 0], breakers: [-0.5, 2.6, 1.2], comms: [-0.9, 2.4, -0.6], scope: [0.7, 1.35, 1.1], window: [-0.75, 1.32, 0], call: [0.2, -0.1, 0], finale: [0.75, 1.35, -0.4] }[step]; this.player.place(...p, -0.05); this.hud.fade(0, 1.4); if (STEPS.indexOf(step) >= 5) this.audio.loop('dread', 0.45, 3); if (step === 'finale') this.audio.loop('alarm', 0.10, 1); this.game.control(true); this.enter(step);
  }
  enter(step, save = true) {
    this.step = step; if (save) { this.save.checkpoint('intro', step, this.journal.data()); } this.stepAt = this.time; const o = t(`obj.${step === 'wake' ? 'talk' : step}`); this.journal.objective = o; this.hud.objective(o); this.audio.play('click', { gain: 0.2, rate: 1.4 });
  }
  async #wake() {
    const p = this.player, eye = V(0.92, 1.28, -0.62); p.place(0, -0.15, 0.25); p.camera.position.copy(eye); this.hud.fade(1, 0); const look = eye.clone().addScaledVector(V(-0.42, -0.02, -1), 3); p.focusOn(eye, look, { time: 0.01 }); this.hud.cinema(true); this.audio.play('breath', { gain: 0.35 });
    await this.wait(1.2); this.hud.fade(0.35, 1.2); await this.wait(1.3); this.hud.fade(0.85, 0.35); await this.wait(0.5); this.hud.fade(0, 1.8); this.hud.placeCard(t('place'), t('date')); await this.wait(2.2); this.h.lookTarget = eye; await this.dialogue.say('wake', { pan: -0.4 }); this.h.lookTarget = AHEAD;
    p.yaw = 0.32; p.pitch = -0.03; await p.release(1.6); this.hud.cinema(false); this.game.control(true); this.enter('wake'); this.hud.toast(t(this.input.touch ? 'hint.moveT' : 'hint.move'), 6500); if (this.input.touch && this.engine.aspect < 1) setTimeout(() => this.hud.toast(t('hint.rotate'), 4500), 7200);
  }
  async talk() {
    if (this.dialogue.active) return; this.h.lookTarget = this.cam.position; if (this.step === 'wake') { this.enter('fuse'); await this.dialogue.say('bus'); } else await this.dialogue.say(`t_${this.step}`); this.h.lookTarget = AHEAD;
  }
  #interactables() {
    const I = this.interaction, c = this.cabin, at = (id, y = 0) => c.props[id].position.clone().add(V(0, y, 0)); const insp = (id, y, extra = {}) => I.add({ id, pos: at(id, y), r: 0.14, label: () => t('act.inspect', { o: t(`o.${id}`) }), use: () => this.#inspect(id), ...extra });
    I.add({ id: 'halvorsen', pos: MARK.talk, r: 0.3, reach: 1.9, active: () => !this.dialogue.active && this.step !== 'finale', label: () => t('act.talk'), use: () => this.talk() });
    I.add({ id: 'toolchest', pos: at('toolchest', 0.4), r: 0.36, label: () => t('act.open', { o: t('o.toolchest') }), use: () => this.#chest() });
    I.add({ id: 'breakers', pos: V(-1.84, 1.25, 3.03), r: 0.3, reach: 1.5, label: () => t('act.use', { o: t('o.breakers') }), use: () => this.#breakers() });
    I.add({ id: 'comms', pos: V(1.84, 1.17, 1.34), r: 0.5, reach: 1.75, label: () => t(this.step === 'call' ? 'act.transmit' : 'act.use', this.step === 'call' ? {} : { o: t('o.comms') }), use: () => this.#comms() });
    I.add({ id: 'scope', pos: V(-1.25, 1.25, 1.32), r: 0.42, reach: 1.7, label: () => t('act.use', { o: t('o.scope') }), use: () => this.#scope() });
    I.add({ id: 'clipboard', pos: at('clipboard', 0.02), r: 0.14, label: () => t('act.read', { o: t('o.clipboard') }), use: () => this.#read('check') });
    I.add({ id: 'log', pos: V(1.12, 1.25, 2.98), r: 0.45, label: () => t('act.read', { o: t('o.log') }), use: () => this.#read('log') });
    I.add({ id: 'hatch', pos: V(-0.05, 1.15, 3.4), r: 0.4, reach: 1.4, label: () => t('act.inspect', { o: t('o.hatch') }), use: () => { this.audio.play('thunk', { gain: 0.35 }); this.hud.toast(t('toast.hatch')); } });
    I.add({ id: 'look', pos: V(-0.1, 1.45, -2.4), r: 0.75, reach: 2.4, active: () => (this.step === 'window' || this.step === 'finale') && !this.busy, label: () => t('act.look'), use: () => this.#window() });
    insp('thermos', 0.13); insp('cassette', 0.06); insp('multimeter', 0.1, { reach: 2.1 }); insp('instrument', 0.11); insp('medbox', 0.05); insp('extinguisher', 0.3, { r: 0.2, reach: 1.9 });
  }
  async #inspect(id) { this.audio.play('click', { gain: 0.4, rate: 0.8 }); await this.inspector.open(this.cabin.props[id], t(`insp.${id}`), this.modal, t(`o.${id}`)); }
  async #read(d) { await this.journal.read(d); this.save.checkpoint('intro', this.step, this.journal.data()); }
  #chest() { this.audio.play('thunk', { gain: 0.5, rate: 1.3 }); if (['wake', 'fuse'].includes(this.step) && !this.journal.has('fuse')) { this.journal.add('fuse'); this.audio.play('confirm', { gain: 0.35 }); this.hud.toast(t('toast.fuse')); this.enter('breakers'); } else this.hud.toast(t('toast.chest')); }
  async #breakers() {
    if (STEPS.indexOf(this.step) >= 3) { this.hud.toast(t('toast.done')); return; } this.busy = true; const p = this.player; p.focusOn(V(-1.12, 1.42, 3.03), V(-1.9, 1.18, 3.03), { time: 0.7, fov: 52 }); const c = this.cabin;
    const ok = await openBreakers({ modal: this.modal, audio: this.audio, screens: c.screens, fuseIn: !!this.fuseIn, hasFuse: () => this.journal.has('fuse'), onFuse: () => { this.fuseIn = true; this.journal.remove('fuse'); }, onTrip: () => { p.shake(0.18); this.tween(0.5, (_, k) => { c.lightLevel = 0.6 + 0.4 * k; c.applyLight(); }); } });
    if (!ok) { if (this.fuseIn) { this.fuseIn = false; this.journal.add('fuse'); c.screens.state.fuse = false; } await p.release(); this.busy = false; return; }
    c.screens.power.aft = true; this.audio.play('power_up', { gain: 0.7 }); this.tween(1.6, (e, k) => { c.aftLevel = 0.35 + 0.65 * e * (k < 0.5 && Math.sin(k * 70) > 0 ? 0.3 : 1); c.applyLight(); }); await p.release(); this.busy = false; this.enter('comms'); await this.dialogue.say('power', { pan: 0.2 });
  }
  async #comms() {
    if (this.step === 'call') return this.#call(); if (this.step === 'finale') { this.audio.play('click', { gain: 0.4 }); this.hud.toast(t('toast.dead')); return; } if (!this.cabin.screens.power.aft) { this.audio.play('deny', { gain: 0.4 }); this.hud.toast(t('toast.nopower')); return; } if (this.step !== 'comms') { this.hud.toast(t('toast.locked')); return; }
    this.busy = true; this.player.focusOn(V(1.02, 1.42, 1.34), V(1.87, 1.15, 1.34), { time: 0.7, fov: 58 }); const ok = await openTuner({ modal: this.modal, audio: this.audio, engine: this.engine }); if (ok) { this.cabin.screens.state.lock = true; this.enter('scope'); } await this.player.release(); this.busy = false; if (ok) { await this.dialogue.say('g1', { who: 'ground' }); await this.dialogue.say('clean', { pan: -0.2 }); }
  }
  async #scope() {
    if (!this.cabin.screens.power.aft) { this.audio.play('deny', { gain: 0.4 }); this.hud.toast(t('toast.nopower')); return; } if (STEPS.indexOf(this.step) >= 5) { this.hud.toast(t('toast.noscope')); return; } if (this.step === 'comms') { this.hud.toast(t('obj.comms')); return; }
    this.busy = true; this.game.station(true); await this.player.focusOn(V(-1.12, 1.42, 1.32), V(-1.55, 1.25, 1.32), { time: 0.7, fov: 45 }); this.hud.fade(1, 0.25); await this.wait(0.3); this.layers[1].hidden = true; const res = this.scope.open(); this.hud.show(false); this.hud.fade(0, 0.5); const seen = await res;
    this.hud.fade(1, 0.2); await this.wait(0.25); this.layers[1].hidden = false; if (seen) { this.seat('window'); this.cabin.screens.state.mode = 'wrong'; this.cabin.shadowDirty(); } this.hud.show(true); this.hud.fade(0, 0.6); this.player.release(0.9).then(() => { this.busy = false; this.game.station(false); }); if (seen) { this.player.yaw = 0.05; this.player.pitch = 0; this.enter('window'); await this.wait(0.6); await this.dialogue.say('window', { pan: -0.3 }); }
  }
  #window() { if (this.step === 'finale') return this.#finale(); if (this.step === 'window') return this.#turning(); }
  // The Moon turns.
  async #turning() {
    this.busy = true; this.dialogue.cancel(); this.game.control(false); this.hud.cinema(true); const p = this.player, aim = (e) => this.space.moon.group.position.clone().normalize().multiplyScalar(5).add(e), eye = V(-0.02, 1.6, 0.62), eye2 = V(-0.12, 1.52, -1.45), c = () => aim(eye2); this.h.lookTarget = AHEAD; p.focusOn(eye, aim(eye), { time: 1.6, fov: 58 }); await this.wait(1.8); this.audio.play('moon_groan', { gain: 1, rate: 0.7 }); this.h.play('point', 0.6); this.audio.loop('heart', 0.35, 2);
    this.wait(3.2).then(() => p.focusOn(eye2, c(), { time: 9, fov: 60 })); const y0 = this.space.yaw, rot = this.tween(15, (e, k, dt) => { this.space.yaw = y0 + (1.0 - y0) * e; this.cabin.screens.state.moonYaw = this.space.yaw; if (k < 0.8) p.shake(0.22); }); await this.wait(2.6); await this.dialogue.say('face', { pan: -0.5 }); await rot; this.audio.play('stinger', { gain: 0.3 }); await this.dialogue.say('callit', { pan: -0.5 }); this.h.play('idle', 0.8); p.pos.set(0.12, 0, -0.45); const a = p.lookAtAngles(c()); p.yaw = a.yaw; p.pitch = a.pitch; await p.release(0.8); this.hud.cinema(false); this.game.control(true); this.busy = false; this.enter('call');
  }
  async #call() {
    this.busy = true; this.dialogue.cancel(); this.game.control(false); this.hud.cinema(true); const p = this.player, c = this.cabin, s = c.screens; await p.focusOn(V(1.0, 1.45, 1.34), V(1.87, 1.17, 1.34), { time: 0.9, fov: 58 }); this.audio.play('switch', { gain: 0.6 }); await this.wait(0.4); this.audio.loop('static', 0.05, 0.6);
    const drift = this.tween(20, (e) => { this.space.yaw = 1.0 + 0.75 * e; s.state.moonYaw = this.space.yaw; }); await this.dialogue.say('r1', { who: 'reyes' }); await this.wait(0.7); this.audio.loop('static', 0.14, 1); await this.dialogue.say('g2', { who: 'ground' }); this.audio.loop('static', 0.32, 0.4); s.state.mode = 'corrupt'; p.shake(0.45); this.audio.play('moon_groan', { gain: 1, rate: 0.6 });
    await this.tween(1.8, (e, k) => { c.lightLevel = Math.sin(k * 60) * Math.sin(k * 23) > 0 ? 1 - k * 0.6 : 0.15; c.applyLight(); }); this.audio.stopLoop('static', 0.1); this.audio.play('power_down', { gain: 0.9 }); c.lightLevel = 0; s.power.main = false; c.applyLight(); s.drawAll(); await this.wait(2.2); this.audio.loop('alarm', 0.10, 0.6); s.power.main = true; await this.tween(1.2, (e) => { c.emergency = e; c.lightLevel = 0.1 * e; c.applyLight(); }); void drift;
    p.pos.set(0.7, 0, 1.34); p.yaw = 0.2; p.pitch = 0; await p.release(0.9); this.hud.cinema(false); this.game.control(true); this.busy = false; this.enter('finale'); await this.dialogue.say('facing', { pan: -0.4 });
  }
  async #finale() { this.busy = true; this.dialogue.cancel(); this.game.control(false); await playFinale(this); await this.game.nextChapter('intro'); }
  // ---------- per frame ----------
  update(dt, time) {
    this.time = time; const sp = this.space; if (this.title) { const a = this.engine.aspect; sp.update(dt, time); this.scope.drift(dt); sp.camera.position.set(0, 0, 0); const m = sp.moonHome, yaw = Math.atan2(-m.x, -m.z); sp.camera.rotation.set(Math.asin(m.y) + (a < 1 ? -0.16 : 0.02), yaw + (a < 1 ? 0 : 0.30) + Math.sin(time * 0.05) * 0.015, 0, 'YXZ'); sp.camera.fov = a < 1 ? 78 : 58; sp.camera.aspect = a; sp.camera.near = 0.5; sp.camera.updateProjectionMatrix(); this.player.update(dt, time); return; }
    this.h.update(dt); this.player.update(dt, time); this.inspector.update(dt, this.engine.aspect); sp.update(dt, time); this.cabin.update(dt, time); if (this.cabin.emergency) { this.cabin.lRed.intensity = this.cabin.emergency * (4 + 4 * Math.max(0, Math.sin(time * 2.6))); }
    if (this.scope.active) this.scope.update(dt, time, sp.camera); else if (!this.exterior) { this.scope.drift(dt); const c = this.cam; sp.camera.position.set(0, 0, 0); sp.camera.quaternion.copy(c.quaternion); sp.camera.fov = c.fov; sp.camera.aspect = c.aspect; sp.camera.near = 0.5; sp.camera.updateProjectionMatrix(); }
    if (this.engine.tier.liveShadows && this.engine.frame % 2 === 0 && !this.layers[1].hidden) this.cabin.shadowDirty();
    const free = this.player.enabled && !this.player.focus && !this.busy && !this.modal.current; this.interaction.enabled = free; if (this.interaction.update() || this.lblStep !== this.step) { this.lblStep = this.step; const c = this.interaction.current; this.hud.setPrompt(c ? c.label() : null); }
    if (free && this.input.was('KeyE')) this.interaction.use(); if (free && this.step === 'window' && this.player.pos.z < -0.25 && !this.dialogue.active) this.#turning();
    const mk = MARK[this.step === 'wake' ? 'talk' : this.step]; this.hud.updateMarker(free && mk && time - this.stepAt > 9 ? mk : null, this.cam, this.engine.w, this.engine.h);
  }
}
