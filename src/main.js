import '@fontsource/barlow-condensed/400.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/share-tech-mono/400.css';
import { Engine } from './core/Engine.js';
import { Assets } from './core/Assets.js';
import { AudioBus } from './core/AudioBus.js';
import { Input } from './core/Input.js';
import { Save } from './core/Save.js';
import { Player } from './player/Player.js';
import { Dialogue } from './gameplay/Dialogue.js';
import { Journal } from './gameplay/Journal.js';
import { HUD } from './ui/HUD.js';
import { Menu } from './ui/Menu.js';
import { Modal } from './ui/Modal.js';
import { TouchControls } from './ui/TouchControls.js';
import { el } from './ui/dom.js';
import { t, setLang, detectLang, LINES } from './data/i18n.js';
import { VOICED } from './data/voices.js';
import { IntroScene } from './scenes/intro/IntroScene.js';
import { LOADERS, nextOf } from './scenes/registry.js';
const SFX = ['amb_cabin', 'dread', 'static', 'breath', 'alarm', 'click', 'switch', 'thunk', 'beep', 'confirm', 'deny', 'step0', 'step1', 'step2', 'step3', 'power_up', 'power_down', 'squelch', 'moon_groan', 'moon_call', 'crush', 'stinger', 'boom', 'heart', 'title'];
/** Composition root: builds the services, owns the menu / playing / paused states, and hands control to a chapter scene. */
class Game {
  constructor() {
    const canvas = document.getElementById('view'); this.uiRoot = document.getElementById('ui'); this.save = new Save(); const s = this.save.settings; s.lang ??= detectLang(); setLang(s.lang); this.bootQuality = s.quality; this.audio = new AudioBus(s); this.input = new Input(canvas, s); this.hud = new HUD(this.uiRoot, s, this.input.touch); this.menu = new Menu(this.uiRoot, this); this.state = 'boot';
    document.body.classList.toggle('is-touch', this.input.touch); addEventListener('pointerdown', () => this.audio.unlock()); addEventListener('keydown', () => this.audio.unlock()); addEventListener('contextmenu', (e) => e.preventDefault());
    try { this.engine = new Engine(canvas, s); } catch (e) { console.error(e); this.menu.error('err.gl', false); return; }
    this.assets = new Assets(this.engine.tier.aniso); this.player = new Player(this.input, this.engine, s); this.dialogue = new Dialogue(this.engine, this.audio, this.hud, s); this.modal = new Modal(this.uiRoot, this.input, this.audio); this.journal = new Journal(this.modal, this.hud); this.touchUi = new TouchControls(this.uiRoot, this.input);
    this.hud.onPrompt = (v) => this.touchUi.hot(v); this.modal.onChange = (open) => { if (this.state !== 'play') return; this.touchUi.show(!open && this.playing); this.input.captureEnabled = !open && this.playing; if (!open && this.playing) this.input.lock(); }; this.engine.onContextLost = () => { if (this.engine.tier.film) { s.quality = 'medium'; this.save.saveSettings(); } this.menu.error('err.lost'); }; // a device that cannot carry the film settings comes back on Medium
    document.addEventListener('pointerlockchange', () => { if (!this.input.locked && this.state === 'play' && this.playing && !this.modal.current && !this.ownUnlock) this.pause(); this.ownUnlock = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); }); this.boot();
  }
  async boot() {
    const bar = el('i'), pct = el('span', {}, '0%'), box = el('div.loading', {}, el('h1.logo', { lang: 'en' }, el('span', {}, 'The Moon'), el('span', {}, 'Is Hungry')), el('div.bar', {}, bar), el('p', {}, t('menu.loading'), ' ', pct)); this.uiRoot.append(box); let best = 0; this.assets.onProgress = (p) => { best = Math.max(best, p); bar.style.width = `${best * 100}%`; pct.textContent = `${Math.round(best * 100)}%`; };
    try { this.scene = new IntroScene(this); await this.scene.load(); this.scene.showTitle(); this.engine.renderer.compile(this.scene.space.scene, this.scene.space.camera); } catch (e) { console.error(e); box.remove(); this.menu.error('err.load'); return; }
    this.engine.updaters.add((dt, time, paused) => { this.#keys(); if (!paused) this.scene?.update(dt, time); }); this.engine.start(); this.audio.preload(SFX); box.classList.add('out'); setTimeout(() => box.remove(), 900); this.state = 'menu'; this.menu.show('title'); document.body.classList.add('ready');
    const render = this.engine.render.bind(this.engine); this.engine.render = () => { render(); this.input.endFrame(); };
  }
  #keys() { if (this.state !== 'play' || this.modal.current) return; if (this.input.was('Escape', 'KeyP')) { this.pause(); return; } if (this.playing && !this.inStation && !this.scene?.busy && this.input.was('KeyJ', 'Tab')) { this.audio.play('click', { gain: 0.4 }); this.journal.open(); } }
  /** mode: 'new' | 'continue' | a chapter id from the chapter list. */
  async play(mode) {
    if (this.starting) return; this.starting = true; this.audio.unlock(); this.audio.play('boom', { gain: 0.5 }); this.input.lock(); this.hud.fade(1, 0.7); if (mode === 'new') this.save.newGame(); else if (mode !== 'continue') this.save.openChapter(mode); await new Promise((r) => setTimeout(r, 800)); this.menu.hide(); const p = this.save.progress, id = p.chapter; this.state = 'play';
    if (id !== 'intro') { this.starting = false; await this.goto(id, p.step, !p.step); return; }
    await Promise.race([this.audio.preload(SFX), new Promise((r) => setTimeout(r, 6000))]); this.audio.preload([...VOICED].map((v) => `voice/${v}`)); this.starting = false; const sc = this.scene; await this.engine.renderer.compileAsync(sc.cabin.scene, this.player.camera).catch(() => {}); await sc.start(p.step || 'wake');
  }
  /** Swap the running chapter for another. The old one is freed first so only one location is ever in memory. */
  async goto(id, step, card = true) {
    const old = this.scene; this.scene = null; this.control(false); this.player.focus = null; this.player.lift = 0; this.player.onStep = null; this.journal.objective = ''; this.hud.objective(null); old?.dispose(); this.assets.clear(); this.engine.renderer.renderLists.dispose();
    const bar = el('i'), line = el('div.loadline.bar', {}, bar); this.uiRoot.append(line); requestAnimationFrame(() => line.classList.add('on')); let best = 0; this.assets.onProgress = (v) => { best = Math.max(best, v); bar.style.width = `${best * 100}%`; }; const shown = card ? this.textCard(el('div.chapcard', {}, el('small', {}, t('ch.tag', { n: id })), el('b', {}, t(`ch.${id}`))), 3.4) : Promise.resolve(); if (card) this.audio.play('boom', { gain: 0.4, rate: 0.7 });
    try { const m = await LOADERS[id](), sc = new m.default(this); const voices = [...LINES.keys()].filter((k) => k.startsWith(`c${id}_`)); this.audio.dropVoices(); await sc.load(); this.audio.preload(voices.map((v) => `voice/${v}`)); await shown; line.remove(); this.scene = sc; await sc.start(step); } catch (e) { console.error(e); line.remove(); this.menu.error('err.load'); }
  }
  async nextChapter(id) { const n = nextOf(id); if (n) { this.save.completeChapter(id, n); await this.goto(n, null); } else { this.save.completeChapter(id, id); this.state = 'end'; this.input.unlock(); this.hud.fade(1, 0); this.menu.show('end'); } }
  lineWho(k) { return LINES.get(k) || 'halvorsen'; }
  /** A question asked inside the world. Resolves with the chosen id. */
  choose(title, opts) { return new Promise((res) => { let pick = opts.at(-1)[0]; this.modal.open(el('div.panel', {}, el('h2', {}, title), ...opts.map(([id, x]) => el('button.opt', { 'data-opt': id, onclick: () => { pick = id; this.audio.play('click', { gain: 0.4 }); this.modal.close(); } }, x))), { cls: 'talk', closable: false, onClose: () => res(pick) }); }); }
  /** Give or take player control. */
  control(v) { this.playing = v; this.player.enabled = v; this.hud.show(v); this.touchUi.show(v); this.input.captureEnabled = v; this.input.takeLook(); }
  /** Station mode (telescope): look input stays live, walking UI hides. */
  station(v) { this.inStation = v; this.player.seated = v; this.player.enabled = !v; this.touchUi.show(true, v); if (!v) this.hud.show(true); }
  /** Android back button. Returns false when there is nothing left to go back to, so the app may leave. */
  back() {
    if (this.menu.name === 'pause') { this.resume(); return true; } if (this.menu.stack.length) { this.menu.back(); return true; } if (this.modal?.current) { if (this.modal.current.closable) this.modal.close(); return true; }
    if (this.state !== 'play') return false; const out = this.inStation && document.querySelector('.scope .close'); if (out) out.click(); else this.pause(); return true;
  }
  pause() { if (this.engine.paused || this.state !== 'play') return; this.engine.paused = true; this.input.captureEnabled = false; this.input.unlock(); this.touchUi.show(false); this.audio.held = true; this.audio.ctx?.suspend(); this.menu.stack = []; this.menu.show('pause'); }
  resume() { this.menu.hide(); this.engine.paused = false; this.audio.held = false; this.audio.ctx?.resume(); if (this.playing && !this.modal.current) { this.touchUi.show(true, this.inStation); this.input.captureEnabled = true; this.input.lock(); } }
  onLang() { const s = this.scene; if (s?.step && this.state === 'play') { const o = s.objective(); this.journal.objective = o; this.hud.objective(o); s.lblStep = null; s.lbl = null; } }
  #card(node, ms) { this.uiRoot.append(node); requestAnimationFrame(() => node.classList.add('on')); return this.dialogue.wait(ms).then(() => { node.classList.remove('on'); return this.dialogue.wait(1.6); }).then(() => node.remove()); }
  titleCard() { return this.#card(el('div.card', {}, el('h1.logo', { lang: 'en' }, el('span', {}, 'The Moon'), el('span', {}, 'Is Hungry'))), 6); }
  textCard(x, s = 3.2, low = false) { return this.#card(el(low ? 'div.card.low' : 'div.card', {}, x instanceof Node ? x : el('p.later', {}, x)), s); }
}
const game = new Game();
window.__back = () => game.back();
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) window.__game = game;
