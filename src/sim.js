// Host-authoritative game simulation. Runs in the browser (solo / host) and in Node (tests).
import { Nav } from './nav.js';
import { ROOMS, DOORS, DOOR, ITEMS, ITEM, DARK, EVIDENCE, CAMS, PATROLS, roomAt } from './layout.js';
import { L, GLYPH } from './text.js'; import { VOICE } from './voice-dur.js'; import { LINES, LEAD } from './scenes.js';
const hyp = Math.hypot, dist = (a, b) => hyp(a.x - b.x, a.z - b.z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), angd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const STEPS = ['wake', 'out', 'exp1', 'exp1b', 'explore', 'gallery', 'analyze', 'chair', 'chair2', 'chair3', 'breach', 'power', 'security', 'rebel', 'admin', 'vorn', 'final', 'fcollapse', 'fdirector', 'ftogether', 'alone', 'end'];
export const CHAPTER = { wake: 0, out: 0, exp1: 0, exp1b: 0, explore: 1, gallery: 1, analyze: 1, chair: 1, chair2: 1, chair3: 1, breach: 2, power: 2, security: 3, rebel: 3, admin: 4, vorn: 4, final: 5, fcollapse: 5, fdirector: 5, ftogether: 5 };
const at = (s) => STEPS.indexOf(s), AI = new Set(['tenant', 'skein', 'colleague', 'chair', 'guard', 'vorn']);
// Dr. Sorel hides in the office after the breach; her interaction point follows her on every machine
export function placeSorel(step) { const hid = at(step) >= at('breach'); Object.assign(ITEM.sorel, hid ? { x: 4.9, z: 24.2, room: 'office' } : { x: 17.8, z: 23.4, room: 'lab' }); }
export const SPEED = { crouch: 1.25, walk: 2.5, run: 4.6 };
export const reach = (p, i) => hyp(p.x - i.x, p.z - i.z) < 1.9;
// Movement shared by the local player on every machine
export function stepPlayer(nav, p, inp, dt) {
  const mag = Math.min(1, hyp(inp.x, inp.y)); p.crouch = !!inp.crouch; p.run = !!inp.run && !p.crouch && mag > 0.4 && inp.y < 0.3 && p.stam > 0 && !p.tired;
  p.stam = clamp(p.stam + (p.run ? -dt / 7 : dt / (mag > 0.1 ? 9 : 5)), 0, 1); if (p.stam <= 0) p.tired = true; if (p.stam > 0.35) p.tired = false;
  let sp = p.downed ? 0.35 : p.crouch ? SPEED.crouch : p.run ? SPEED.run : SPEED.walk; if (p.cold > 0.5) sp *= 0.75; if (p.seated || p.dead) sp = 0;
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), vx = (inp.x * c + inp.y * s), vz = (-inp.x * s + inp.y * c); const n = hyp(inp.x, inp.y) || 1, k = mag * sp / n;
  p.vx = (p.vx || 0) + (vx * k - (p.vx || 0)) * Math.min(1, dt * 11); p.vz = (p.vz || 0) + (vz * k - (p.vz || 0)) * Math.min(1, dt * 11);
  const ox = p.x, oz = p.z; nav.move(p, p.vx * dt, p.vz * dt); p.spd = hyp(p.x - ox, p.z - oz) / Math.max(dt, 1e-4); p.mv = p.spd > 0.25 ? (p.run ? 3 : p.crouch ? 1 : 2) : 0;
}
// a line lasts as long as its recording, or as long as its subtitle needs to be read
export const lineTime = (k, gap = 0.35) => Math.max((VOICE[k] ?? 0) + gap, 0.9 + L[k][2].length / 21, k === 'glyphs' ? 6.5 : 0);
const newPlayer = (x, z) => ({ x, z, yaw: Math.PI, pitch: 0, hp: 100, stam: 1, bat: 1, light: false, crouch: false, run: false, mv: 0, spd: 0, downed: 0, dead: false, warm: 0, cold: 0, hold: null, seated: false, act: '', actT: 0, lonely: 0 });
export class Sim {
  constructor({ coop = false, save = null, seed = Date.now() } = {}) {
    this.nav = new Nav(); this.coop = coop; this.npc = !coop; this.ni = 1; /* index the AI controls when npc is on */ this.out = []; this.talk = []; this.talkT = 0; this.r = seed >>> 0 || 1; this.time = 0;
    this.P = [newPlayer(2.8, 3), newPlayer(6.8, 3)]; this.E = []; this.ai = { mode: 'follow', path: null, t: 0, cool: 0, hesit: 0 };
    this.S = { v: 1, step: 'wake', t: 0, flags: {}, cards: [], inv: { med: 0, bat: 1, can: 0, ammo: 0, pistol: 0 }, taken: [], docs: [], tapes: [], open: {}, seal: {}, main: true, lever: false, heat: 0, cams: true, vents: {}, timer: 0, timerMax: 0, vote: null, ending: null, forks: 0,
      code: String(1000 + Math.floor(this.rnd() * 9000)), glyph: Array.from({ length: 4 }, () => Math.floor(this.rnd() * 9)).join('') };
    for (const d of DOORS) { this.S.open[d.id] = 0; this.S.seal[d.id] = d.lock === 'seal' ? 1 : 0; }
    if (save) this.load(save); else this.enter('wake');
    this.sync();
  }
  rnd() { this.r = (this.r * 1664525 + 1013904223) >>> 0; return this.r / 4294967296; }
  emit(e, o = {}) { this.out.push({ e, ...o }); } snd(n, p, o = {}) { this.emit('snd', { n, x: p?.x, z: p?.z, ...o }); }
  touch() { this.S.v++; }
  say(...keys) { for (const k of keys) this.talk.push(typeof k === 'string' ? { k } : k); } get talking() { return this.talk.length > 0 || this.talkT > 0; } get staged() { return !!this.S.cine || this.talk.some((t) => t.cine); }
  // a cinematic: queued like speech; the world holds still until it ends or everyone skips it
  cine(id, keys = LINES[id], now) { this.S.wait = 1; this.touch(); if (now) { this.talk = []; this.talkT = 0; } this.talk.push({ cine: id, lead: LEAD[id] }, ...keys.map((k) => (typeof k === 'string' ? { k, c: 1 } : k)), { fin: id }); }
  cineEnd() { const i = this.talk.findIndex((t) => t.fin); for (const t of this.talk.splice(0, i + 1)) if (t.ev) this.emit(t.ev); this.talkT = 0; this.S.cine = null; this.S.wait = 0; this.touch(); this.emit('hush'); }
  sayNow(k, o) { if (this.staged || this.talk.some((t) => t.k === k)) return; this.talk.unshift({ k, ...o }); }
  // ---------- saves ----------
  save() { return JSON.parse(JSON.stringify({ S: this.S, P: this.P.map((p) => ({ x: p.x, z: p.z, yaw: p.yaw, hp: Math.max(35, p.hp), bat: p.bat })), coop: this.coop })); }
  load(d) { this.S = JSON.parse(JSON.stringify(d.S)); this.S.ending = null; this.S.vote = null; this.S.cine = null; this.S.wait = 0; d.P.forEach((p, i) => Object.assign(this.P[i], p, { hp: Math.max(60, p.hp), downed: 0, dead: false })); if (this.S.step === 'chair3') this.S.step = 'chair2'; if (['fcollapse', 'fdirector', 'ftogether'].includes(this.S.step)) { this.S.step = 'final'; this.S.seal.lift = 1; this.S.open.lift = 0; } this.spawn(); this.sync(); if (this.S.step === 'wake') this.enter('wake'); if (this.S.step === 'final') this.say('fin1'); }
  checkpoint() { this.emit('save', { data: this.save() }); }
  sync() { DOORS.forEach((d, i) => { this.nav.open[i] = !!this.S.open[d.id]; }); }
  // ---------- world state ----------
  lit(room) { if (room === 'ch1') return this.S.lever || at(this.S.step) < at('exp1'); if (DARK.includes(room) || !room) return false; if (this.S.flags.failing && ['c1', 'c2', 'core', 'gallery'].includes(room)) return false; return this.S.main; }
  setDoor(id, o, quiet) { if (!!this.S.open[id] === !!o) return; this.S.open[id] = o ? 1 : 0; this.sync(); if (!o) this.clearDoor(DOOR[id]); this.touch(); if (!quiet) { this.snd(['lift', 'ch1', 'ch3', 'core'].includes(id) ? 'door_heavy' : o ? 'door_open' : 'door_close', DOOR[id]); this.noise(DOOR[id], 4); } }
  // nobody may be left standing inside a closing door: step them to the side they were on
  clearDoor(d) { for (const q of [...this.P, ...this.E]) { const a = d.axis === 'x' ? q.x - d.x : q.z - d.z, b = d.axis === 'x' ? q.z - d.z : q.x - d.x; if (Math.abs(a) < 1 && Math.abs(b) < 0.75) { const t = (b < 0 ? -1 : 1) * 0.8; if (d.axis === 'x') q.z = d.z + t; else q.x = d.x + t; q.path = null; const i = this.P.indexOf(q); if (i >= 0) this.emit('tele', { i, x: q.x, z: q.z }); } } }
  unseal(id, open = true) { if (this.S.seal[id]) { this.S.seal[id] = 0; this.snd('unlock', DOOR[id]); this.touch(); } if (open) this.setDoor(id, 1); }
  seal(id) { this.setDoor(id, 0); this.S.seal[id] = 1; this.touch(); }
  canOpen(id) { const d = DOOR[id]; if (this.S.seal[id]) return 'sealed'; if (/^L\d/.test(d.lock) && !this.S.cards.includes(d.lock)) return d.lock; if ((d.lock === 'code' || d.lock === 'glyph') && !this.S.flags['door_' + id]) return d.lock; return ''; }
  gal(p) { const g = ROOMS.gallery; return p.x > g.x - 3 && p.x < g.x + g.w && p.z > g.z && p.z < g.z + g.d; }
  noise(p, r, src) { for (const e of this.E) { if (e.k === 'skein' && dist(e, p) < r * 1.35 && e.st !== 'stun' && !(e.calm > 0 && !src) && (src || this.S.flags.failing || this.gal(p))) { e.tx = p.x; e.tz = p.z; e.st = 'hunt'; e.t = 6; if (dist(e, p) < 7) e.t = 8; this.snd('skein_alert', e); } if (e.k === 'guard' && src && dist(e, p) < r && e.st === 'patrol') { e.st = 'search'; e.tx = p.x; e.tz = p.z; e.t = 7; this.bark(e, 'g_hear'); } } }
  bark(e, k) { if ((this.bk || 0) > this.time) return; this.bk = this.time + 4; this.emit('bark', { k, x: e.x, z: e.z }); }
  alive() { return this.P.filter((p) => !p.dead && !p.downed); }
  ev() { return this.S.docs.filter((d) => EVIDENCE.includes(d)).length; }
  // ---------- story ----------
  add(k, x, z, o = {}) { const e = { id: k + this.E.length, k, x, z, yaw: 0, st: 'idle', t: 0, hp: 100, act: '', path: null, pt: 0, cd: 0, spd: 0, ...o }; this.E.push(e); return e; }
  spawn() {
    const s = at(this.S.step), f = this.S.flags; this.E = []; placeSorel(this.S.step);
    if (s >= at('exp1') && s < at('alone')) s < at('breach') ? this.add('tenant', 41, 5) : this.add('tenant', 2, 57, { st: 'roam' });
    if (s >= at('gallery') && s < at('alone')) this.add('skein', 40, 24, { st: 'patrol' });
    if (s >= at('chair') && s < at('alone')) this.add('chair', 29, 31, { yaw: Math.PI, st: s >= at('breach') ? 'gone' : 'idle' });
    if (s >= at('breach') && s < at('alone')) this.add('colleague', 41, 37, { st: 'walk' });
    if (s >= at('security') && s < at('fdirector')) for (let i = 0; i < (f.cells === 'free' ? 2 : 4); i++) { const r = PATROLS[f.cells === 'free' ? i + 2 : i]; this.add('guard', r[0][0], r[0][1], { st: 'patrol', route: f.cells === 'free' ? i + 2 : i, wp: 0 }); }
    if (s < at('breach')) this.add('sorel', 17.8, 23.6, { yaw: Math.PI }); else if (s < at('alone')) this.add('sorel', 4.9, 24.2, { yaw: Math.PI / 2, st: 'hide' });
    if (s < at('final') && s >= at('admin')) this.add('vorn', 47.2, 54.9, { yaw: -Math.PI / 2 });
  }
  go(step) { this.enter(step); this.checkpoint(); }
  enter(step) {
    const S = this.S, f = S.flags, prev = CHAPTER[S.step]; S.step = step; S.t = 0; S.timer = 0; this.ai.path = null; this.ai.hesit = 0; if (!['fcollapse', 'ftogether', 'chair3'].includes(step)) S.timerMax = 0;
    if (CHAPTER[step] !== undefined && (step === 'wake' || CHAPTER[step] !== prev)) this.emit('chapter', { n: CHAPTER[step] });
    const keepE = ['exp1b', 'analyze', 'chair2', 'chair3', 'power', 'fcollapse', 'final', 'vorn', 'ftogether', 'explore'].includes(step); if (!keepE) this.spawn();
    ({
      wake: () => this.cine('wake'), out: () => { this.unseal('cellA'); this.unseal('cellB'); this.say('out1'); },
      exp1: () => { this.setDoor('ch1', 0); this.cine('exp1', undefined, true); this.say('exp1c'); }, exp1b: () => this.sayNow('got1'),
      explore: () => { S.cards.push('L1'); this.say('exp1d', 'exp1e'); }, gallery: () => { this.unseal('gallery', false); this.cine('sorel', undefined, true); this.say('gal1'); },
      analyze: () => this.sayNow('gal3'), chair: () => { this.unseal('ch3', false); this.say('sor4', 'sor5'); }, chair2: () => { this.setDoor('ch3', 0); this.S.seal.ch3 = 1; this.cine('chair'); },
      chair3: () => { S.timer = S.timerMax = 30; this.say('sit1', S.seated === 1 ? 'sitK' : 'sitD'); },
      breach: () => { S.main = false; S.seated = undefined; this.P.forEach((p) => { p.seated = false; }); f.breach = 1; this.unseal('ch3'); this.unseal('c2'); this.unseal('ch1'); this.unseal('obs3', false); this.cine('breach', [...(f.refused ? ['ref1', 'ref2'] : []), { ev: 'breach' }, 'br1', 'br2'], true); this.say('br3'); },
      power: () => { S.main = true; this.emit('poweron'); this.cine('power', undefined, true); }, security: () => this.say('sec1'), rebel: () => this.say('reb1'),
      admin: () => this.say('adm1', 'adm2'), vorn: () => this.cine('vorn', undefined, true), final: () => { this.cine('final'); this.say('fin2'); },
      fcollapse: () => { f.failing = 1; S.timer = S.timerMax = 55; this.say('fc1', 'fc2'); this.setDoor('gallery', 1); const t = this.ent('tenant'), c = this.ent('colleague'), k = this.ent('skein'); if (t) { t.x = 33; t.z = 64; } if (c) { c.x = 24; c.z = 37; } if (k) { k.x = 33; k.z = 42; k.st = 'patrol'; } this.emit('alarm', { on: 1 }); },
      fdirector: () => this.say('fd1'), ftogether: () => { S.timer = S.timerMax = 45; f.failing = 1; this.say('ft1'); const t = this.ent('tenant'), c = this.ent('colleague'); if (t) { t.x = 17; t.z = 61; t.st = 'roam'; } if (c) { c.x = 33; c.z = 42; } this.emit('alarm', { on: 1 }); },
      alone: () => { const i = S.ending.dead ? 0 : 1, p = this.P[i]; Object.assign(p, { x: 104, z: 64, yaw: 0, downed: 0, seated: false, dead: false, light: false, crouch: false }); S.home = []; this.emit('tele', { i, x: 104, z: 64, yaw: 0 }); this.cine(S.ending.chair ? 'alone' : 'alone2', undefined, true); },
    })[step]?.();
    this.touch();
  }
  ent(k) { return this.E.find((e) => e.k === k); }
  end(id, dead) { if (this.S.ending) return; this.S.ending = { id, dead: dead ?? null, ev: this.ev(), tapes: this.S.tapes.length, chair: this.S.step === 'chair3' }; this.S.cine = null; this.talk = []; this.talkT = 0; this.E = []; this.emit('ending', this.S.ending); if (id === 'alone') this.enter('alone'); else this.enter('end'); }
  endNow() { if (this.S.step === 'alone') this.enter('end'); }
  both(room) { return this.P.every((p) => p.dead || roomAt(p.x, p.z) === room); } any(room) { return this.P.some((p) => !p.dead && roomAt(p.x, p.z) === room); }
  holding(id) { return this.P.findIndex((p) => p.hold === id && !p.downed && !p.dead && reach(p, ITEM[id])); }
  story(dt) {
    const S = this.S, f = S.flags; S.t += dt;
    if (this.talkT > 0) this.talkT -= dt; else if (this.talk.length) { const n = this.talk.shift(); if (n.cine) { S.cine = { id: n.cine, skip: 0 }; this.P.forEach((p) => { p.hold = null; p.mv = 0; p.spd = 0; }); this.talkT = n.lead; this.touch(); } else if (n.fin) { S.cine = null; S.wait = 0; this.touch(); } else if (n.ev) this.emit(n.ev); else { const d = lineTime(n.k, n.c ? 0.55 : 0.35); this.talkT = d; this.emit('line', { k: n.k, d, a: n.a }); } }
    if (S.cine) return;
    const dual = (a, b, need) => { const on = this.holding(a) >= 0 && this.holding(b) >= 0; S.dual = clamp((S.dual || 0) + (on ? dt : -dt * 2), 0, need); if (on && Math.floor(S.dual * 2) !== this._d) { this._d = Math.floor(S.dual * 2); this.snd('charge', ITEM[a]); } if (S.dual >= need) { S.dual = 0; return true; } return false; };
    switch (S.step) {
      case 'wake': if (!this.talking) this.go('out'); break;
      case 'out': if (S.seal.block && this.any('block') && !this.talking) this.unseal('block'); if (this.both('obs1')) this.go('exp1'); break;
      case 'exp1': if (S.seal.ch1 && !this.talking) this.unseal('ch1'); break;
      case 'chair': if (this.both('ch3') && this.P.every((p) => p.x > 25.4)) this.go('chair2'); break;
      case 'chair3': {
        const h = this.holding('release'); S.timer -= dt; if (h >= 0 && h !== S.seated) { S.dual = (S.dual || 0) + dt; if (S.dual > 2.5) { S.dual = 0; f.released = 1; this.P[S.seated].hp = Math.min(this.P[S.seated].hp, 70); this.snd('release', ITEM.release); this.go('breach'); break; } } else S.dual = 0;
        if (S.timer <= 0) { const d = S.seated; this.P[d].dead = true; this.end('alone', d); } break;
      }
      case 'breach': if (this.any('gen') && !f.gen1) { f.gen1 = 1; this.say('gen1'); } if (dual('breakerA', 'breakerB', 3)) this.go('power'); break;
      case 'power': if (this.any('security')) this.go('security'); break;
      case 'security': if (S.cards.includes('L3') && f.cells) this.go('rebel'); break;
      case 'rebel': if (this.both('admin')) this.go('admin'); break;
      case 'admin': if (f.door_director && this.any('director')) this.go('vorn'); break;
      case 'vorn': if (S.cards.includes('L4') && f.vorn) this.go('final'); break;
      case 'fcollapse': if (this.any('broadcast')) S.timer -= dt; if (S.timer <= 0) this.end('collapse'); break;
      case 'fdirector': if (dual('keyA', 'keyB', 5)) this.end('director'); break;
      case 'ftogether': if (S.timer > 0) { S.timer -= dt; if (S.timer <= 0) { this.unseal('lift'); this.snd('lift', DOOR.lift); this.say('ft2'); } } else if (this.both('lift') && !this.P.some((p) => p.dead || p.downed)) this.end('together'); break;
      case 'alone': if (S.home?.length === 5 && !this.talking) this.end2(); break;
    }
    if (S.step === 'exp1' || S.step === 'exp1b') { const on = this.holding('lampLever') >= 0 && !S.trip; if (on !== S.lever) { S.lever = on; this.snd('lever', ITEM.lampLever); this.touch(); } S.heat = clamp(S.heat + (on ? dt / 20 : -dt / 6), 0, 1); if (S.heat >= 1 && !S.trip) { S.trip = 1; this.snd('spark', ITEM.lampLever); if (this.npc) this.sayNow('hot'); } if (S.trip && S.heat < 0.35) S.trip = 0; }
    for (const k of Object.keys(S.vents)) { S.vents[k] -= dt; if (S.vents[k] <= -25) { delete S.vents[k]; this.touch(); } }
  }
  end2() { this.say('e_a9'); this.S.step = 'end'; this.touch(); this.emit('credits', { d: 6 }); }
  // ---------- actions ----------
  act(i, m) {
    const S = this.S, f = S.flags, p = this.P[i]; if (!p || (p.dead && m.t !== 'hold')) return; if (S.ending && S.step !== 'alone') return;
    if (m.t === 'skip') { if (S.cine) { S.cine.skip |= 1 << i; this.touch(); if (S.cine.skip === 3 || this.npc) this.cineEnd(); } return; } if (S.cine || (this.staged && m.t === 'use')) return;
    if (m.t === 'key') { if ((m.id === 'keyA' || m.id === 'keyB') && reach(p, ITEM[m.id])) { if (m.opt === 'yes') { if (S.step === 'final' && this.ev() >= 3 && (f.sorel === 'ally' || f.cells === 'free')) this.propose(i, 'director'); } else this.keyTry(i); } return; }
    if (m.t === 'hold') { if (!m.id || p.downed) p.hold = null; else if (m.id === 'revive' || (ITEM[m.id]?.type === 'hold' && reach(p, ITEM[m.id]))) p.hold = m.id; return; }
    if (p.downed) return;
    switch (m.t) {
      case 'door': { const d = DOOR[m.id]; if (!d || hyp(p.x - d.x, p.z - d.z) > 2.6) return; const why = this.canOpen(m.id); if (why && !S.open[m.id]) { this.snd('denied', d); this.emit('deny', { i, why, id: m.id }); return; } if (S.open[m.id] && [...this.P, ...this.E].some((q) => !q.dead && hyp(q.x - d.x, q.z - d.z) < 0.75)) return; this.setDoor(m.id, !S.open[m.id]); if (/^L/.test(d.lock)) this.snd('beep', d); break; }
      case 'code': { const d = DOOR[m.id]; if (!d || hyp(p.x - d.x, p.z - d.z) > 3) return; const ok = String(m.val) === (d.lock === 'code' ? S.code : S.glyph); this.snd(ok ? 'beep' : 'denied', d); if (ok) { f['door_' + m.id] = 1; this.setDoor(m.id, 1); this.touch(); } this.emit('codeR', { i, ok }); break; }
      case 'use': if (ITEM[m.id] && reach(p, ITEM[m.id])) { p.act = 'use'; p.actT = 0.9; this.use(i, ITEM[m.id], m.opt); } break;
      case 'vote': if (S.vote && S.vote.by !== i) { if (m.yes) { const w = S.vote.w; S.vote = null; this.touch(); this.commit(w); } else { S.vote = null; this.touch(); this.emit('voteno', { i: 1 - i }); } } break;
      case 'throw': if (S.inv.can > 0) { S.inv.can--; this.touch(); const o = { x: p.x, z: p.z }; const d = 9; for (let k = 0; k < 30; k++) { const nx = o.x - Math.sin(p.yaw) * d / 30, nz = o.z - Math.cos(p.yaw) * d / 30; if (this.nav.blocked(nx, nz)) break; o.x = nx; o.z = nz; } this.emit('throw', { x0: p.x, z0: p.z, x: o.x, z: o.z }); this.later = (this.later || []).concat({ t: 0.7, f: () => { this.snd('can', o); this.noise(o, 15, 1); } }); } break;
      case 'shoot': if (S.inv.pistol && S.inv.ammo > 0 && !(p.actT > 0 && p.act === 'shoot')) { S.inv.ammo--; this.touch(); p.act = 'shoot'; p.actT = 0.35; this.snd('shot', p); this.noise(p, 40, 1); let best = null, bd = 25; for (const e of this.E) { if (!['guard', 'tenant', 'skein', 'colleague'].includes(e.k) || e.st === 'dead') continue; const d = dist(e, p); if (d < bd && Math.abs(angd(Math.atan2(p.x - e.x, p.z - e.z), p.yaw)) < Math.atan2(0.5, d) + 0.03 && this.nav.los(p.x, p.z, e.x, e.z)) { best = e; bd = d; } } if (best) { this.emit('hit', { x: best.x, z: best.z, k: best.k }); if (best.k === 'guard') { best.hp -= 50; if (best.hp <= 0) { best.st = 'dead'; best.act = ''; this.snd('body', best); } else { best.st = 'chase'; best.t = 6; } } else { best.stun = 2.2; this.snd('hurt_' + best.k, best); } } } break;
      case 'med': if (S.inv.med > 0 && p.hp < 100) { S.inv.med--; p.hp = Math.min(100, p.hp + 60); this.snd('med', p); this.touch(); } break;
      case 'bat': if (S.inv.bat > 0 && p.bat < 0.95) { S.inv.bat--; p.bat = 1; this.snd('click', p); this.touch(); } break;
      case 'light': p.light = !p.light && p.bat > 0; this.snd('click', p); break;
      case 'cmd': if (this.npc) { const w = this.ai.mode === 'follow'; this.ai.mode = m.c || (w ? 'wait' : 'follow'); this.sayNow(this.ai.mode === 'wait' ? 'c_wait' : 'c_follow'); this.ai.path = null; this.emit('cmd', { m: this.ai.mode }); } break;
    }
  }
  give(id, fn) { if (this.S.taken.includes(id)) return; this.S.taken.push(id); fn(); this.snd('pickup', ITEM[id]); this.emit('got', { id }); this.touch(); }
  propose(i, w) { if (this.npc) { this.commit(w); } else { this.S.vote = { by: i, w }; this.touch(); this.emit('vote', { by: i, w }); } }
  commit(w) { if (this.S.step === 'final') this.go('f' + w); }
  use(i, it, opt) {
    const S = this.S, f = S.flags, id = it.id, inv = S.inv;
    if (it.type === 'doc') { if (!S.docs.includes(id)) { S.docs.push(id); this.touch(); } this.snd('paper', it); this.emit('doc', { i, id }); return; }
    if (it.type === 'tape') { if (!S.tapes.includes(id)) { S.tapes.push(id); this.touch(); } this.snd('click', it); this.emit('tape', { i, id }); return; }
    if (it.type === 'vent') { if (!(id in S.vents)) { S.vents[id] = 20; this.snd('steam', it); this.noise(it, 9); this.touch(); } return; }
    if (it.type === 'item') {
      if (id === 'coreA') { if (S.step === 'exp1') this.give(id, () => this.go('exp1b')); return; }
      if (id.startsWith('fork')) { if (S.step === 'gallery') this.give(id, () => { S.forks++; this.noise(it, 7); if (S.forks === 3) this.go('analyze'); }); return; }
      if (id.startsWith('card')) { const c = 'L' + id.at(-1); if (c === 'L4' && !f.vorn) return; this.give(id, () => S.cards.push(c)); return; }
      const n = id.replace(/\d/, ''); if (n === 'pistol') this.give(id, () => { inv.pistol = 1; inv.ammo += 6; }); else if (n === 'ammo') this.give(id, () => { inv.ammo += 6; }); else this.give(id, () => { inv[n]++; }); return;
    }
    switch (id) {
      case 'tray': if (S.step === 'exp1b' && !this.any('ch1')) { S.lever = false; this.seal('ch1'); this.snd('pickup', it); const t = this.ent('tenant'); if (t) { t.x = 41; t.z = 5; } this.go('explore'); } break;
      case 'sorel': this.talkSorel(i, opt); break;
      case 'analyzer': if (S.step === 'analyze') { this.snd('charge', it); this.go('chair'); } break;
      case 'decoy': if (!(this.dec > 0)) { this.dec = 10; const q = { x: 42, z: opt === 'near' ? 17 : 25 }; const pl = this.P.find((p) => roomAt(p.x, p.z) === 'gallery'); if (pl) { q.x = pl.x > 34 ? 26 : 42; q.z = pl.z > 21 ? 16.5 : 25.5; } this.snd('decoy', q); this.noise(q, 40); } break;
      case 'seat': if (S.step === 'chair2') { if (!opt) return this.emit('ask', { i, q: 'seat' }); if (opt === 'friend' && !this.npc) return; const w = opt === 'friend' ? this.ni : i, c = this.ent('chair'), p = this.P[w]; S.seated = w; p.seated = true; p.x = c.x; p.z = c.z; p.yaw = c.yaw; this.emit('tele', { i: w, x: p.x, z: p.z, yaw: p.yaw }); f.sat = w === i ? 'self' : 'friend'; this.enter('chair3'); } break;
      case 'refuse': if (S.step === 'chair2') { f.refused = 1; this.go('breach'); } break;
      case 'cctv': this.emit('cctv', { i }); if (opt === 'off' && S.cams) { S.cams = false; this.touch(); this.snd('poweroff', it); } break;
      case 'cellRelease': if (S.step === 'security' && !f.cells) { if (!opt) return this.emit('ask', { i, q: 'cells' }); f.cells = opt; this.touch(); if (opt === 'free') { this.unseal('cell3'); this.unseal('cell4'); this.say('free1'); } else this.say('keep1'); } break;
      case 'vorn': if (S.step === 'vorn' && !f.vorn) { if (this.talking && !opt) return; if (!opt) return this.emit('ask', { i, q: 'vorn' }); if (opt === 'kill' && !(inv.pistol && inv.ammo)) return; f.vorn = opt; const v = this.ent('vorn'); if (opt === 'kill') { inv.ammo--; v.st = 'dead'; this.snd('shot', v); this.say('vKill'); } else if (opt === 'free') { v.st = 'leave'; this.say('vFree'); } else this.say('vLock'); this.touch(); } break;
      case 'uplink': if (S.step === 'final') { if (!opt) return this.emit('ask', { i, q: 'collapse' }); this.propose(i, 'collapse'); } break;
      case 'liftCall': if (S.step === 'final') { if (!opt) return this.emit('ask', { i, q: 'together' }); this.propose(i, 'together'); } break;
    }
    if (it.room === 'home' && S.step === 'alone' && !S.home.includes(id) && !this.talking && (id !== 'hDoor' || S.home.length === 4)) { S.home.push(id); this.say(id); this.touch(); }
  }
  talkSorel(i, opt) { const S = this.S, f = S.flags; if (S.step === 'explore') return this.go('gallery'); if (at(S.step) >= at('power') && at(S.step) <= at('final') && !f.sorel) { if (this.talking) return; if (this.ev() < 2) return this.say('sor6', 'sorW'); if (!opt) return this.emit('ask', { i, q: 'sorel' }); f.sorel = opt === 'give' ? 'ally' : 'refused'; this.say('sor7', opt === 'give' ? 'sorY' : 'sorN'); this.touch(); } }
  keyTry(i) { const S = this.S; if (S.step !== 'final') return; if (this.ev() >= 3 && (S.flags.sorel === 'ally' || S.flags.cells === 'free')) this.emit('ask', { i, q: 'director' }); else if (!this.talking) this.say('fd0'); }
  hurt(p, d) { if (p.downed || p.dead || p.god || this.S.ending) return; const n = this.P.indexOf(p); d *= this.diff ?? 1; if (this.npc && n === this.ni) d *= 0.3; p.hp -= d; p.calm = 8; this.emit('hurt', { i: n, d }); this.snd('hurt', p); if (p.hp <= 0) { p.hp = 0; p.downed = 90; p.hold = null; this.emit('down', { i: n }); if (this.npc) this.sayNow(n === this.ni ? 'kdown' : 'down'); } }
  // ---------- tick ----------
  tick(dt) {
    this.time += dt; if (this.S.step === 'end') { this.story(dt); return; } this.story(dt); if (this.S.ending || this.S.cine) return;
    if (this.later) { this.later = this.later.filter((l) => { l.t -= dt; if (l.t <= 0) { l.f(); return false; } return true; }); } if (this.dec > 0) this.dec -= dt;
    this.P.forEach((p, i) => {
      if (p.dead) return; if (p.actT > 0) { p.actT -= dt; if (p.actT <= 0) p.act = ''; }
      if (p.light) { p.bat = Math.max(0, p.bat - dt / 420); if (!p.bat) p.light = false; }
      p.warm = clamp(p.warm + (p.mv === 3 ? dt / 5 : p.mv === 2 ? (p.warm < 0.4 ? dt / 12 : -dt / 14) : -dt / 9), 0, 1);
      if (p.mv > 1 && !p.downed) { p.nt = (p.nt || 0) + dt; if (p.nt > 0.45) { p.nt = 0; this.noise(p, p.mv === 3 ? 13 : this.npc && i === this.ni ? 2.5 : 4.5, p.mv === 3); } }
      if (!p.downed && !p.dead && (p.calm = (p.calm || 0) - dt) < 0 && p.hp < 60) p.hp = Math.min(60, p.hp + dt * 3);
      if (p.downed) {        const o = this.P[1 - i], help = o && !o.downed && !o.dead && o.hold === 'revive' && dist(o, p) < 1.9; p.rev = clamp((p.rev || 0) + (help ? dt / 3 : -dt), 0, 1); if (!help) p.downed -= dt;
        if (p.rev >= 1) { p.downed = 0; p.rev = 0; p.hp = 40; o.hold = null; this.emit('up', { i }); this.snd('med', p); if (this.npc && i === this.ni) this.sayNow('thanks'); }
        else if (p.downed <= 0) { p.downed = 0; p.dead = true; if (o.downed || o.dead || (this.npc && i !== this.ni)) return this.gameover(); this.end('alone', i); }
      }
    });
    if (this.S.ending) return; if (this.P.every((p) => p.downed || p.dead)) return this.gameover();
    if (this.npc) this.friend(dt); for (const e of this.E) if (AI.has(e.k)) this[e.k](e, dt); this.cameras(dt);
  }
  gameover() { if (this.S.over) return; this.S.over = 1; this.emit('gameover'); this.touch(); }
  cameras(dt) { const s = at(this.S.step); if (!this.S.cams || !this.S.main || s < at('security') || s > at('final')) return; for (const c of CAMS) { const yaw = c.yaw + Math.sin(this.time * 0.5 + c.id) * c.sweep; for (const p of this.alive()) { if (this.npc && p === this.P[this.ni]) continue; const d = dist(p, c); if (d < 9 && Math.abs(angd(Math.atan2(p.x - c.x, p.z - c.z), yaw)) < 0.5 && this.nav.los(c.x + (p.x - c.x) * 0.06, c.z + (p.z - c.z) * 0.06, p.x, p.z)) { this.seen = (this.seen || 0) + dt * 1.5; if (this.seen > 1) { this.seen = -14; this.emit('alarm', { on: 1, x: p.x, z: p.z }); for (const g of this.E) if (g.k === 'guard' && g.st !== 'dead' && g.st !== 'chase') { g.st = 'search'; g.tx = p.x; g.tz = p.z; g.t = 9; } } } } } this.seen = (this.seen || 0) > 0 ? Math.max(0, this.seen - dt * 0.4) : Math.min(0, (this.seen || 0) + dt); }
  // walk toward a point; returns distance left. pass: which closed doors may be opened on the way
  to(e, x, z, sp, dt, pass) {
    e.pt = (e.pt || 0) - dt; const far = !e.goal || hyp(e.goal[0] - x, e.goal[1] - z) > 0.8;
    if (!e.path || (far && e.pt <= 0) || e.pt < -3) { e.path = this.nav.path(e.x, e.z, x, z, pass); e.goal = [x, z]; e.pt = 0.6; if (!e.path) { e.spd = 0; e.pt = 1.2; e.path = []; return 99; } }
    while (e.path.length && hyp(e.path[0][0] - e.x, e.path[0][1] - e.z) < 0.22) e.path.shift(); const d = hyp(x - e.x, z - e.z); if (!e.path.length) { e.spd = 0; return d; }
    const [tx, tz] = e.path[0], a = Math.atan2(tx - e.x, tz - e.z); if (pass) for (const q of DOORS) if (!this.S.open[q.id] && hyp(q.x - e.x, q.z - e.z) < 1.3 && pass(DOORS.indexOf(q))) this.setDoor(q.id, 1);
    const l = hyp(tx - e.x, tz - e.z), k = Math.min(l, sp * dt), ox = e.x, oz = e.z; this.nav.move(e, (tx - e.x) / l * k, (tz - e.z) / l * k, 0.2); e.spd = hyp(e.x - ox, e.z - oz) / dt; if (e.spd < sp * 0.2) { e.jam = (e.jam || 0) + dt; if (e.jam > 0.8) { e.path = null; e.jam = 0; } } else e.jam = 0;
    e.yaw += angd(a + Math.PI, e.yaw) * Math.min(1, dt * 8); return d;
  }
  face(e, p, dt) { e.yaw += angd(Math.atan2(e.x - p.x, e.z - p.z), e.yaw) * Math.min(1, dt * 6); }
  pick(e, f) { let b = null, bs = -1e9; for (const p of this.alive()) { if (p.seated) continue; const s = f(p, dist(e, p)); if (s > bs) { bs = s; b = p; } } return bs > -1e8 ? b : null; }
  strike(e, p, dmg, cd) { e.act = 'attack'; e.cd = cd; this.snd('atk_' + e.k, e); this.hurt(p, dmg); }
  beam(e) { return this.P.some((p) => p.light && !p.dead && dist(p, e) < 11 && Math.abs(angd(Math.atan2(p.x - e.x, p.z - e.z), p.yaw)) < 0.3 && this.nav.los(p.x, p.z, e.x, e.z)); }
  dark(d) { return !this.lit(DOORS[d].a) || !this.lit(DOORS[d].b) ? !this.canOpen(DOORS[d].id) : false; }
  // The Tenant: owns the dark. Light pins it; a steady beam drives it off.
  tenant(e, dt) {
    e.cd -= dt; e.stun = (e.stun || 0) - dt; const room = roomAt(e.x, e.z), lit = this.lit(room), beam = this.beam(e); if (e.cd < 1.2 && e.act) e.act = ''; const inCh = at(this.S.step) < at('breach');
    if (this.S.step !== 'exp1' && this.S.step !== 'exp1b' && inCh) { e.spd = 0; e.vis = 0; return; }
    e.held = beam ? (e.held || 0) + dt : Math.max(0, (e.held || 0) - dt); if (e.held > 2.6) { e.held = 0; e.st = 'flee'; e.t = 12; this.snd('hurt_tenant', e); e.path = null; }
    if (e.st === 'flee') { e.t -= dt; if (e.t <= 0) e.st = 'roam'; const q = inCh ? { x: 42, z: 4.4 } : [{ x: 4, z: 54 }, { x: 18, z: 57 }, { x: 4, z: 31 }].sort((a, b) => dist(b, this.P[0]) - dist(a, this.P[0]))[0]; if (!lit) this.to(e, q.x, q.z, 3.6, dt, (d) => this.dark(d)); return; }
    if (lit || beam || e.stun > 0) { e.spd = 0; e.frozen = 1; return; } e.frozen = 0;
    const t = this.pick(e, (p, d) => (this.lit(roomAt(p.x, p.z)) || d > 22 ? -1e9 : -d)); if (!t) { if (!inCh) { e.t -= dt; if (e.t <= 0 || !e.wx) { const o = ['cold', 'tunnel', 'interlock', 'archive', 'gen', 'c2'].filter((r) => !this.lit(r)), r = ROOMS[o[Math.floor(this.rnd() * o.length)]]; e.wx = r.x + r.w * (0.3 + this.rnd() * 0.4); e.wz = r.z + r.d * (0.3 + this.rnd() * 0.4); e.t = 14; } this.to(e, e.wx, e.wz, 1.1, dt, (d) => this.dark(d)); } else e.spd = 0; return; }
    const d = this.to(e, t.x, t.z, d2(e, t) < 5 ? 2.9 : 1.9, dt, (k) => this.dark(k)); if (d < 1.3 && e.cd <= 0 && this.nav.los(e.x, e.z, t.x, t.z)) { this.strike(e, t, 32, 3); e.st = 'flee'; e.t = 5; }
  }
  // The Skein: blind; walks to sound.
  skein(e, dt) {
    e.cd -= dt; if (e.act && e.cd < 1) e.act = ''; e.stun = (e.stun || 0) - dt; if (e.stun > 0) { e.spd = 0; return; } const loose = this.S.flags.failing || this.S.open.gallery; const pass = () => false;
    if (at(this.S.step) < at('gallery')) return; const near = this.pick(e, (p, d) => (d < 1.5 && (p.mv > 0 || d < 0.9) ? -d : -1e9)); if (near && e.cd <= 0 && this.nav.los(e.x, e.z, near.x, near.z)) { this.strike(e, near, 34, 3.2); const g = ROOMS.gallery; e.st = 'patrol'; e.t = 7; e.calm = 7; if (roomAt(e.x, e.z) === 'gallery') { e.wx = near.x > g.x + g.w / 2 ? g.x + 1.5 : g.x + g.w - 1.5; e.wz = near.z > g.z + g.d / 2 ? g.z + 1.5 : g.z + g.d - 1.5; } return; } e.calm = (e.calm || 0) - dt; if (e.cd > 1) { e.spd = 0; return; }
    if (e.st === 'hunt') { e.t -= dt; const d = this.to(e, e.tx, e.tz, 3.9, dt, pass); if (d < 1 || e.t <= 0) { e.st = 'listen'; e.t = 3.5; e.spd = 0; } }
    else if (e.st === 'listen') { e.spd = 0; e.t -= dt; e.yaw += Math.sin(this.time * 2) * dt; if (e.t <= 0) e.st = 'patrol'; }
    else { e.t -= dt; if (!e.wx || e.t <= 0) { const r = ROOMS[this.S.flags.failing ? ['admin', 'c2', 'core'][Math.floor(this.rnd() * 3)] : 'gallery']; e.wx = r.x + 1 + this.rnd() * (r.w - 2); e.wz = r.z + 1 + this.rnd() * (r.d - 2); e.t = 9; } if (this.to(e, e.wx, e.wz, 1.25, dt, pass) < 0.6) e.wx = 0; }
  }
  // The Colleague: never runs, never stops, follows body heat. Steam repels him; his presence freezes.
  colleague(e, dt) {
    e.cd -= dt; e.stun = (e.stun || 0) - dt; if (e.act && e.cd < 5) e.act = ''; for (const p of this.P) { const d = dist(p, e); p.cold = clamp((p.cold || 0) + (d < 5 && !p.dead && this.nav.los(e.x, e.z, p.x, p.z) ? dt / 3 : -dt / 2), 0, 1); if (d < 7 && !this.S.flags.cold1 && this.nav.los(e.x, e.z, p.x, p.z)) { this.S.flags.cold1 = 1; if (this.npc) this.say('cold1'); } }
    if (e.stun > 0 || e.cd > 1.5) { e.spd = 0; return; } const pass = (k) => !this.canOpen(DOORS[k].id) || DOORS[k].lock === '';
    const v = Object.entries(this.S.vents).find(([k, t]) => t > 0 && dist(ITEM[k], e) < 9); if (v) { const s = ITEM[v[0]], a = Math.atan2(e.x - s.x, e.z - s.z); this.nav.move(e, Math.sin(a) * dt * 1.1, Math.cos(a) * dt * 1.1); e.yaw = a + Math.PI; e.path = null; e.spd = 0.6; return; }
    const t = this.pick(e, (p, d) => (d > 34 ? -1e9 : p.warm * 14 - d * 0.6 + (e.tg === this.P.indexOf(p) ? 2 : 0))); if (!t || (t.warm < 0.12 && dist(t, e) > 6)) { e.t -= dt; if (e.t <= 0 || !e.wx) { const r = ROOMS[['c2', 'gen', 'c1', 'c2', 'tunnel'][Math.floor(this.rnd() * 5)]]; e.wx = r.x + r.w / 2; e.wz = r.z + r.d / 2; e.t = 20; } if (this.to(e, e.wx, e.wz, 0.95, dt, pass) < 1) e.t = 0; return; }
    e.tg = this.P.indexOf(t); if (this.to(e, t.x, t.z, 1.45, dt, pass) < 1.1 && e.cd <= 0 && this.nav.los(e.x, e.z, t.x, t.z)) this.strike(e, t, 32, 6.5);
  }
  // The Empty Chair: comes for whoever is alone.
  chair(e, dt) {
    if (at(this.S.step) < at('breach')) return; e.cd -= dt; const [a, b] = this.P, safe = ['fcollapse', 'fdirector', 'ftogether'].includes(this.S.step); const apart = !a.dead && !b.dead && dist(a, b) > 13 && !this.nav.los(a.x, a.z, b.x, b.z) && !safe;
    for (const p of [a, b]) p.lonely = clamp(p.lonely + (apart && !p.downed ? dt / 40 : -dt / 5), 0, 1);
    if (e.st === 'gone') { e.x = -50; e.spd = 0; const hum = this.npc ? [this.P[1 - this.ni]] : [a, b], t = hum.find((p) => p.lonely >= 1); if (t && e.cd <= 0) { const pts = []; for (let k = 0; k < 24; k++) { const g = k * 0.262, x = t.x + Math.cos(g) * 9, z = t.z + Math.sin(g) * 9; if (roomAt(x, z) && !this.nav.blocked(x, z) && !this.nav.los(t.x, t.z, x, z)) pts.push([x, z]); } for (const [x, z] of pts) { const pa = this.nav.path(x, z, t.x, t.z); if (pa) { e.x = x; e.z = z; e.st = 'come'; e.t = 45; e.tg = this.P.indexOf(t); this.snd('wheels', e); this.emit('wheels', { i: e.tg }); break; } } } return; }
    const t = this.P[e.tg || 0]; e.t -= dt; if (e.st === 'come') { if (!apart || t.downed || e.t <= 0) { e.st = 'gone'; e.cd = 30; a.lonely = b.lonely = 0; this.snd('wheels', e); return; } if (this.to(e, t.x, t.z, 1.35, dt, () => false) < 1.1) { this.strike(e, t, 60, 30); e.st = 'gone'; a.lonely = b.lonely = 0; } }
  }
  guard(e, dt) {
    if (e.st === 'dead') { e.spd = 0; return; } e.cd -= dt; if (e.act && e.cd < 0.9) e.act = ''; const pass = (k) => !['seal', 'code', 'glyph'].includes(DOORS[k].lock); let see = null, sd = 99;
    for (const p of this.alive()) { const d = dist(p, e), lim = (this.lit(roomAt(p.x, p.z)) || p.light ? 13 : 5) * (p.crouch ? 0.6 : 1); if (d < lim && (Math.abs(angd(Math.atan2(e.x - p.x, e.z - p.z), e.yaw)) < 0.95 || d < 1.6) && this.nav.los(e.x, e.z, p.x, p.z) && d < sd) { see = p; sd = d; } }
    if (see) { e.sus = (e.sus || 0) + dt * (sd < 5 ? 2.4 : 1); e.tx = see.x; e.tz = see.z; } else e.sus = Math.max(0, (e.sus || 0) - dt * 0.4);
    if (see && e.sus > 0.9 && e.st !== 'chase') { e.st = 'chase'; e.t = 6; this.bark(e, 'g_see' + (1 + Math.floor(this.rnd() * 3))); for (const g of this.E) if (g.k === 'guard' && g !== e && g.st === 'patrol' && dist(g, e) < 14) { g.st = 'search'; g.tx = see.x; g.tz = see.z; g.t = 7; } }
    if (e.st === 'chase') { if (see) { e.t = 6; if (sd < 9) { e.spd = 0; e.path = null; this.face(e, see, dt); e.act = 'aim'; if (e.cd <= 0) { e.cd = 1.7; this.snd('shot', e); this.emit('muzzle', { x: e.x, z: e.z, yaw: e.yaw }); if (this.rnd() < (see.mv === 3 ? 0.25 : sd > 5 ? 0.4 : 0.55)) this.hurt(see, 9); } } else this.to(e, see.x, see.z, 3.3, dt, pass); } else { e.t -= dt; e.act = ''; if (this.to(e, e.tx, e.tz, 3.1, dt, pass) < 1 || e.t <= 0) { e.st = 'search'; e.t = 5; } } }
    else if (e.st === 'search') { e.t -= dt; e.act = 'aim'; if (this.to(e, e.tx, e.tz, 1.9, dt, pass) < 1.2) e.yaw += dt * 1.2; if (e.t <= 0) { e.st = 'patrol'; e.act = ''; this.bark(e, 'g_lost'); } }
    else { const r = PATROLS[e.route]; if (this.to(e, r[e.wp][0], r[e.wp][1], 1.35, dt, pass) < 0.8) { e.t += dt; if (e.t > 2) { e.t = 0; e.wp = (e.wp + 1) % r.length; } } }
  }
  vorn(e, dt) { if (e.st === 'leave') { if (this.to(e, 33, 50, 1.4, dt, () => true) < 1) e.x = -60; } else if (e.st !== 'dead') { const p = this.pick(e, (q, d) => -d); if (p && dist(p, e) < 8) this.face(e, p, dt); } }
  // ---------- the friend ----------
  setNpc(on, idx = 1) { this.npc = on; this.ni = idx; const k = this.P[idx]; k.hold = null; k.path = null; k.mv = 0; this.ai.path = null; this.ai.mode = 'follow'; this.touch(); }
  friend(dt) {
    const S = this.S, f = S.flags, k = this.P[this.ni], p = this.P[1 - this.ni], ai = this.ai; ai.cool -= dt; if (k.dead || k.downed || k.seated) { k.mv = 0; k.spd = 0; return; } k.bat = 1;
    const pass = (d) => !this.canOpen(DOORS[d].id), walk = (x, z, sp, near = 0.5) => { const d = hyp(x - k.x, z - k.z); if (d < near) { k.mv = 0; k.spd = 0; k.path = null; return true; } this.to(k, x, z, sp, dt, pass); k.mv = k.spd > 0.2 ? (sp > 3.2 ? 3 : k.crouch ? 1 : 2) : 0; return false; };
    const goHold = (id, sp = 3) => { if (p.hold === id) return false; const it = ITEM[id]; if (hyp(it.x - k.x, it.z - k.z) < 1.7 || walk(it.x, it.z, sp, 1.5)) { k.mv = 0; k.spd = 0; k.hold = id; this.face(k, it, dt); return true; } k.hold = null; return false; };
    k.light = !this.lit(roomAt(k.x, k.z)); k.crouch = p.crouch && dist(k, p) < 9; k.hold = k.hold === 'revive' ? null : k.hold; const room = roomAt(p.x, p.z);
    if (p.downed) { if (dist(k, p) > 1.4) { k.hold = null; k.crouch = false; walk(p.x, p.z, 4.2, 1.2); } else { k.mv = 0; k.spd = 0; k.hold = 'revive'; this.face(k, p, dt); } return; }
    // danger: break away from a nearby attacker, toward the player when possible
    const th = this.E.filter((e) => (['tenant', 'skein', 'colleague'].includes(e.k) && !e.frozen && !(e.stun > 0) && dist(e, k) < (e.k === 'skein' ? 3.2 : 4.6) && this.nav.los(e.x, e.z, k.x, k.z)) || (e.k === 'guard' && e.st === 'chase' && dist(e, k) < 9 && !(p.hold && k.hp > 25) && !(ai.dash > 0))).sort((a, b) => dist(a, k) - dist(b, k))[0];
    ai.dash = (ai.dash || 0) - dt; if (th?.k === 'guard') { ai.fear = (ai.fear || 0) + dt; if (ai.fear > 6) { ai.fear = 0; ai.dash = 9; } } // nerve: after hanging back she makes a run for it
    if (th && !(k.hold && th.k !== 'colleague' && S.step !== 'exp1')) { if (th.k === 'tenant') { this.face(k, th, dt); k.light = true; if (dist(th, k) > 1.6) { k.yaw = Math.atan2(k.x - th.x, k.z - th.z); k.mv = 0; k.spd = 0; if (k.hold !== 'lampLever') return; } } else { ai.fl = (ai.fl || 0) - dt; if (ai.fl <= 0 || !ai.fp) { ai.fl = 0.8; let b = null, bs = -1e9; for (let g = 0; g < 16; g++) for (const R of [4, 7]) { const a = g * Math.PI / 8, x = k.x + Math.cos(a) * R, z = k.z + Math.sin(a) * R; if (this.nav.blocked(x, z) || !this.nav.los(k.x, k.z, x, z)) continue; const s = hyp(x - th.x, z - th.z) * 1.6 - hyp(x - p.x, z - p.z) * 0.6; if (s > bs) { bs = s; b = [x, z]; } } ai.fp = b; k.path = null; } if (ai.fp) { k.hold = null; k.crouch = th.k === 'skein'; walk(ai.fp[0], ai.fp[1], th.k === 'skein' ? 1.3 : 4.2, 0.4); return; } } }
    // cooperative tasks
    if (S.step === 'exp1' || S.step === 'exp1b') {
      if (p.hold !== 'lampLever') { if (!S.seal.ch1 || S.step === 'exp1b') { goHold('lampLever'); return; } }
      else if (S.step === 'exp1' && !this.talking) { k.hold = null; if (S.lever && S.heat < 0.55 || roomAt(k.x, k.z) === 'ch1' && S.lever) { if (walk(ITEM.coreA.x, ITEM.coreA.z, 4, 1.5)) this.act(this.ni, { t: 'use', id: 'coreA' }); } else if (roomAt(k.x, k.z) === 'ch1') walk(28.5, 8, 4.2); else walk(28.6, 8, 2.4); return; }
      else if (S.step === 'exp1b') { k.hold = null; walk(27, 8.6, 4.2); return; }
    }
    if (S.step === 'gallery') { k.hold = null; if (walk(23, 14.3, 2.6, 0.7)) { this.face(k, ITEM.decoy, dt); const s = this.ent('skein'); if (room === 'gallery' && s && dist(s, p) < 6 && ai.cool <= 0 && !(this.dec > 0)) { ai.cool = 13; this.sayNow('gal2'); this.act(this.ni, { t: 'use', id: 'decoy' }); } } return; }
    if (S.step === 'chair2') { k.hold = null; walk(31.5, 32.5, 2, 0.8); return; }
    if (S.step === 'chair3') { if (S.seated === 1 - this.ni) { ai.hesit += dt; if (ai.hesit > 9) { if (!ai.said) { ai.said = 1; this.sayNow('rel1'); } goHold('release'); } } return; }
    const pair = { breach: ['breakerA', 'breakerB', 'gen'], fdirector: ['keyA', 'keyB', 'core'] }[S.step]; if (pair && room === pair[2]) { const [a, b] = pair, mine = dist(p, ITEM[a]) < dist(p, ITEM[b]) ? b : a; if (dist(p, ITEM[a]) < 4 || dist(p, ITEM[b]) < 4) { goHold(mine, 3.6); return; } }
    if (S.step === 'admin' && !f.door_director) {
      if (p.hold === 'projector') { k.hold = null; ai.hesit += dt; if (walk(35, 54, 3.4, 1.2)) { if (ai.hesit > 3) { ai.hesit = -9; this.act(this.ni, { t: 'code', id: 'director', val: S.glyph }); } } return; }
      if (room === 'admin' && p.z > 50 && !this.E.some((e) => e.k === 'guard' && e.st === 'chase')) { if (goHold('projector', 3.2) && ai.cool <= 0 && !this.talking) { ai.cool = 12; this.say({ k: 'glyphs', a: { g: [...S.glyph].map((c) => GLYPH[+c]).join(' ') } }); } return; }
    }
    k.hold = null; if (S.step === 'fcollapse' && room === 'broadcast') { walk(26, 55.5, 2.6, 0.9); return; } if (S.step === 'ftogether' && room === 'lift') { walk(38, 63.6, 4.2, 0.4); return; }
    if (ai.mode === 'wait' && !(S.step === 'out' || S.step === 'chair')) { k.mv = 0; k.spd = 0; k.crouch = false; return; }
    const d = dist(k, p); if (d > 2.6 || (ai.mv && d > 1.7)) { ai.mv = true; walk(p.x, p.z, k.crouch ? 1.5 : d > 6 || p.mv === 3 ? 4.5 : 2.7, 1.6); } else { ai.mv = false; k.mv = 0; k.spd = 0; k.path = null; if (p.mv === 0) { const e = this.E.find((q) => ['tenant', 'skein', 'colleague', 'guard'].includes(q.k) && q.st !== 'dead' && dist(q, k) < 11 && this.nav.los(q.x, q.z, k.x, k.z)); this.face(k, e || p, dt); } }
  }
  // compact per-tick snapshot for the network
  snap() { const n = (v) => Math.round(v * 100) / 100, q = (p) => [n(p.x), n(p.z), n(p.yaw), n(p.pitch || 0), p.mv || 0, (p.crouch ? 1 : 0) | (p.light ? 2 : 0) | (p.dead ? 4 : 0) | (p.seated ? 8 : 0), Math.round(p.hp), n(p.downed), p.act, p.hold || '', n(p.cold || 0), n(p.bat), n(p.lonely), n(p.rev || 0)]; return { P: this.P.map(q), E: this.E.map((e) => [e.id, e.k, n(e.x), n(e.z), n(e.yaw), n(e.spd), e.st, e.act, e.frozen ? 1 : 0]), T: [n(this.S.timer), n(this.S.heat), n(this.S.dual || 0)] }; }
}
const d2 = dist;
