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
import { t, setLang, detectLang } from './data/i18n.js';
import { VOICED } from './data/voices.js';
import { IntroScene } from './scenes/intro/IntroScene.js';
const SFX = ['amb_cabin', 'dread', 'static', 'breath', 'alarm', 'click', 'switch', 'thunk', 'beep', 'confirm', 'deny', 'step0', 'step1', 'step2', 'step3', 'power_up', 'power_down', 'squelch', 'moon_groan', 'moon_call', 'crush', 'stinger', 'boom', 'heart', 'title'];
/** Composition root: builds the services, owns the menu / playing / paused states, and hands control to a chapter scene. */
class Game {
  constructor() {
    const canvas = document.getElementById('view'); this.uiRoot = document.getElementById('ui'); this.save = new Save(); const s = this.save.settings; s.lang ??= detectLang(); setLang(s.lang); this.bootQuality = s.quality; this.audio = new AudioBus(s); this.input = new Input(canvas, s); this.hud = new HUD(this.uiRoot, s, this.input.touch); this.menu = new Menu(this.uiRoot, this); this.state = 'boot';
    document.body.classList.toggle('is-touch', this.input.touch); addEventListener('pointerdown', () => this.audio.unlock()); addEventListener('keydown', () => this.audio.unlock()); addEventListener('contextmenu', (e) => e.preventDefault());
    try { this.engine = new Engine(canvas, s); } catch (e) { console.error(e); this.menu.error('err.gl', false); return; }
    this.assets = new Assets(this.engine.tier.aniso); this.player = new Player(this.input, this.engine, s); this.dialogue = new Dialogue(this.engine, this.audio, this.hud, s); this.modal = new Modal(this.uiRoot, this.input, this.audio); this.journal = new Journal(this.modal, this.hud); this.touchUi = new TouchControls(this.uiRoot, this.input);
    this.hud.onPrompt = (v) => this.touchUi.hot(v); this.modal.onChange = (open) => { if (this.state !== 'play') return; this.touchUi.show(!open && this.playing); this.input.captureEnabled = !open && this.playing; if (!open && this.playing) this.input.lock(); }; this.engine.onContextLost = () => this.menu.error('err.lost');
    document.addEventListener('pointerlockchange', () => { if (!this.input.locked && this.state === 'play' && this.playing && !this.modal.current && !this.ownUnlock) this.pause(); this.ownUnlock = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); }); this.boot();
  }
  async boot() {
    const bar = el('i'), pct = el('span', {}, '0%'), box = el('div.loading', {}, el('h1.logo', { lang: 'en' }, el('span', {}, 'The Moon'), el('span', {}, 'Is Hungry')), el('div.bar', {}, bar), el('p', {}, t('menu.loading'), ' ', pct)); this.uiRoot.append(box); let best = 0; this.assets.onProgress = (p) => { best = Math.max(best, p); bar.style.width = `${best * 100}%`; pct.textContent = `${Math.round(best * 100)}%`; };
    try { this.scene = new IntroScene(this); await this.scene.load(); this.scene.showTitle(); this.engine.renderer.compile(this.scene.space.scene, this.scene.space.camera); } catch (e) { console.error(e); box.remove(); this.menu.error('err.load'); return; }
    this.engine.updaters.add((dt, time, paused) => { this.#keys(); if (!paused) this.scene.update(dt, time); }); this.engine.start(); this.audio.preload(SFX); box.classList.add('out'); setTimeout(() => box.remove(), 900); this.state = 'menu'; this.menu.show('title'); document.body.classList.add('ready');
    const render = this.engine.render.bind(this.engine); this.engine.render = () => { render(); this.input.endFrame(); };
  }
  #keys() { if (this.state !== 'play' || this.modal.current) return; if (this.input.was('Escape', 'KeyP')) { this.pause(); return; } if (this.playing && !this.inStation && !this.scene.busy && this.input.was('KeyJ', 'Tab')) { this.audio.play('click', { gain: 0.4 }); this.journal.open(); } }
  async play(mode) {
    if (this.starting) return; this.starting = true; this.audio.unlock(); this.audio.play('boom', { gain: 0.5 }); this.input.lock(); this.hud.fade(1, 0.7); if (mode === 'new') this.save.newGame(); await new Promise((r) => setTimeout(r, 800)); this.menu.hide(); await Promise.race([this.audio.preload(SFX), new Promise((r) => setTimeout(r, 6000))]); this.audio.preload([...VOICED].map((v) => `voice/${v}`)); this.state = 'play'; this.starting = false; const sc = this.scene; await this.engine.renderer.compileAsync(sc.cabin.scene, this.player.camera).catch(() => {}); await sc.start(mode === 'continue' ? this.save.progress.step : 'wake');
  }
  /** Give or take player control. */
  control(v) { this.playing = v; this.player.enabled = v; this.hud.show(v); this.touchUi.show(v); this.input.captureEnabled = v; this.input.takeLook(); }
  /** Station mode (telescope): look input stays live, walking UI hides. */
  station(v) { this.inStation = v; this.player.enabled = !v; this.touchUi.show(true, v); if (!v) this.hud.show(true); }
  pause() { if (this.engine.paused || this.state !== 'play') return; this.engine.paused = true; this.input.captureEnabled = false; this.input.unlock(); this.touchUi.show(false); this.audio.ctx?.suspend(); this.menu.stack = []; this.menu.show('pause'); }
  resume() { this.menu.hide(); this.engine.paused = false; this.audio.ctx?.resume(); if (this.playing && !this.modal.current) { this.touchUi.show(true, this.inStation); this.input.captureEnabled = true; this.input.lock(); } }
  onLang() { const s = this.scene; if (s.step && this.state === 'play') { const o = t(`obj.${s.step === 'wake' ? 'talk' : s.step}`); this.journal.objective = o; this.hud.objective(o); s.lblStep = null; } }
  #card(node, ms) { this.uiRoot.append(node); requestAnimationFrame(() => node.classList.add('on')); return this.dialogue.wait(ms).then(() => { node.classList.remove('on'); return this.dialogue.wait(1.6); }).then(() => node.remove()); }
  titleCard() { return this.#card(el('div.card', {}, el('h1.logo', { lang: 'en' }, el('span', {}, 'The Moon'), el('span', {}, 'Is Hungry'))), 6); }
  textCard(x) { return this.#card(el('div.card', {}, el('p.later', {}, x)), 3.2); }
  chapterEnd() { this.state = 'end'; this.input.unlock(); this.menu.show('end'); }
}
const game = new Game();
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) window.__game = game;
