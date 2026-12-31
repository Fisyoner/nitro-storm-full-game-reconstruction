// Plays the game through the public action API: walking, holding, using, voting. No state is edited.
import { Sim } from '../src/sim.js'; import { ITEM, DOORS, DOOR, roomAt } from '../src/layout.js';
export class Bot {
  constructor(opts) { this.s = new Sim(opts); this.log = []; this.god = opts.god ?? true; this.s.P.forEach((p) => { p.god = this.god; }); this.coop = !!opts.coop; this.dt = 0.05; this.n = 0; this.evs = []; this.drain(); }
  drain() { this.evs.push(...this.s.out.splice(0)); }
  tick() { if (++this.n > 60000) throw Error('time budget exceeded at step ' + this.s.S.step); this.s.tick(this.dt); this.drain(); }
  until(f, why, max = 90) { let t = 0; while (!f()) { this.tick(); if ((t += this.dt) > max) throw Error(`timeout: ${why} (step ${this.s.S.step})`); } }
  walk(i, x, z, near = 1.2, sp = 3) { const s = this.s, p = s.P[i]; let t = 0, path = null, pt = 0; while (Math.hypot(p.x - x, p.z - z) > near) { if (!path || (pt -= this.dt) <= 0) { path = s.nav.path(p.x, p.z, x, z, (d) => !s.canOpen(DOORS[d].id)); pt = 1.5; if (!path) throw Error(`no path for ${i} from ${roomAt(p.x, p.z)} ${p.x.toFixed(1)},${p.z.toFixed(1)} to ${x},${z} step ${s.S.step}`); } while (path.length > 1 && Math.hypot(path[0][0] - p.x, path[0][1] - p.z) < 0.25) path.shift(); for (const d of DOORS) if (!s.S.open[d.id] && Math.hypot(d.x - p.x, d.z - p.z) < 1.5 && !s.canOpen(d.id)) s.act(i, { t: 'door', id: d.id }); const [tx, tz] = path[0], l = Math.hypot(tx - p.x, tz - p.z) || 1, k = Math.min(l, sp * this.dt); s.nav.move(p, (tx - p.x) / l * k, (tz - p.z) / l * k, 0.2); p.yaw = Math.atan2(p.x - tx, p.z - tz); p.mv = 2; this.tick(); if (s.S.ending && s.S.step !== 'alone') return; if ((t += this.dt) > 150) throw Error(`walk timeout ${i} to ${x},${z} at ${p.x.toFixed(1)},${p.z.toFixed(1)} step ${s.S.step}`); } p.mv = 0; }
  goto(i, id) { this.walk(i, ITEM[id].x, ITEM[id].z, 1.7); }
  settle() { this.until(() => !this.s.staged, 'cinematic', 60); }
  use(i, id, opt) { this.goto(i, id); this.settle(); this.s.act(i, { t: 'use', id, opt }); this.drain(); }
  hold(i, id) { if (id) { this.goto(i, id); this.settle(); } this.s.act(i, { t: 'hold', id }); }
  play({ chair = 'refuse', cells = 'free', sorel = 'give', vorn = 'lock', final = 'together', solo1 = 'enter' } = {}) {
    const b = this, s = this.s, S = s.S, co = this.coop;
    b.until(() => S.step === 'out', 'intro'); b.walk(0, 18, 7); b.until(() => !S.seal.block, 'block unsealed'); if (co) b.walk(1, 17, 7); b.walk(0, 27, 7); if (co) b.walk(1, 27, 8.5); b.until(() => S.step === 'exp1', 'both at obs1');
    b.until(() => !S.seal.ch1, 'chamber open');
    if (co) { b.hold(1, 'lampLever'); b.until(() => S.lever, 'lamp on'); b.use(0, 'coreA'); } else if (solo1 === 'lever') { b.hold(0, 'lampLever'); b.until(() => S.step === 'exp1b', 'Kaya fetches the core', 240); b.hold(0, null); } else { b.until(() => S.lever, 'Kaya holds lamp'); b.use(0, 'coreA'); }
    if (S.step !== 'exp1b') throw Error('core not taken'); if (co) b.hold(1, null); b.goto(0, 'tray'); b.settle(); b.until(() => (s.act(0, { t: 'use', id: 'tray' }), S.step === 'explore'), 'tray'); b.use(0, 'sorel'); if (co) b.walk(1, 22, 20);
    for (const f of ['fork1', 'fork2', 'fork3']) b.use(0, f); b.use(0, 'evBudget'); b.use(0, 'analyzer'); b.walk(0, 29, 33); if (co) b.walk(1, 30, 29); b.until(() => S.step === 'chair2', 'both at chair'); s.unsealTest?.();
    if (chair === 'refuse') b.use(0, 'refuse');
    else { b.use(0, 'seat', chair === 'friend' || chair === 'die' && !co ? 'friend' : 'self'); if (chair === 'die') { b.until(() => S.ending, 'death'); return this.epilogue(co ? 1 : 0); } if (chair === 'friend') { b.hold(0, 'release'); } else if (co) b.hold(1, 'release'); b.until(() => S.step === 'breach', 'release'); b.s.act(0, { t: 'hold', id: null }); b.s.act(1, { t: 'hold', id: null }); }
    if (co) { b.walk(1, 10, 41); b.hold(1, 'breakerB'); } b.goto(0, 'breakerA'); b.hold(0, 'breakerA'); b.until(() => S.step === 'power', 'breakers', 120); b.hold(0, null); if (co) s.act(1, { t: 'hold', id: null });
    b.use(0, 'cardL2'); b.use(0, 'evIntake'); b.use(0, 'cctv'); if (co) b.walk(1, 25, 42); b.use(0, 'cardL3'); b.use(0, 'cellRelease', cells); b.until(() => S.step === 'rebel', 'rebel', 3);
    b.walk(0, 25, 45.8, 0.8); s.act(0, { t: 'code', id: 'armory', val: '0000' }); if (S.open.armory) throw Error('wrong code accepted'); s.act(0, { t: 'code', id: 'armory', val: S.code }); b.use(0, 'pistol'); if (!S.inv.pistol) throw Error('pistol');
    b.use(0, 'evCull'); b.until(() => !s.talking, 'talk', 200); b.use(0, 'sorel', sorel); if (!S.flags.sorel) throw Error('sorel'); b.walk(0, 33, 45); if (co) b.walk(1, 33, 43); b.until(() => S.step === 'admin', 'admin'); b.use(0, 'evCouncil');
    if (co) { b.hold(1, 'projector'); b.walk(0, 35, 54); s.act(0, { t: 'code', id: 'director', val: S.glyph }); } else { b.hold(0, 'projector'); b.until(() => S.flags.door_director, 'Kaya enters code', 120); b.hold(0, null); }
    b.walk(0, 44, 54); b.until(() => S.step === 'vorn', 'vorn'); b.until(() => !s.talking, 'speech', 120); b.use(0, 'vorn', vorn); b.use(0, 'cardL4'); b.until(() => S.step === 'final', 'final', 3); b.use(0, 'evZero');
    if (final === 'alone') { const q = s.P[1]; q.god = false; s.hurt(q, 999); s.act(0, { t: 'cmd', c: 'wait' }); b.until(() => S.ending, 'bleed out', 110); return this.epilogue(0); }
    if (final === 'collapse') { b.use(0, 'uplink', 'yes'); if (co) { b.goto(1, 'uplink'); s.act(1, { t: 'vote', yes: true }); } b.until(() => S.ending, 'upload', 90); }
    if (final === 'director') { b.goto(0, 'keyA'); s.act(0, { t: 'key', id: 'keyA', opt: 'yes' }); if (co) { s.act(1, { t: 'vote', yes: true }); b.hold(1, 'keyB'); } b.until(() => S.step === 'fdirector', 'command'); b.hold(0, 'keyA'); b.until(() => S.ending, 'keys', 120); }
    if (final === 'together') { b.use(0, 'liftCall', 'yes'); if (co) { s.act(1, { t: 'vote', yes: true }); b.walk(1, 34, 63); } b.until(() => S.open.lift, 'lift', 70); b.walk(0, 39, 63, 0.6); if (co) b.walk(1, 38, 64, 0.6); b.until(() => S.ending, 'boarding', 40); }
    return S.ending;
  }
  epilogue(i) { const s = this.s; for (const h of ['hTable', 'hTv', 'hBox', 'hBed', 'hDoor']) { this.goto(i, h); this.until(() => !s.talking, 'narration', 60); s.act(i, { t: 'use', id: h }); if (!s.S.home.includes(h)) throw Error('home ' + h); } this.until(() => s.S.step === 'end', 'credits', 60); return s.S.ending; }
}
