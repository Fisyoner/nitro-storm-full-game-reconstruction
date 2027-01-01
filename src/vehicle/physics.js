// 6-DOF vehicle dynamics: independent raycast suspension, combined-slip tyres, clutch/gearbox/engine, driver aids.
// World: x east, y up, z south. Body axes: +z forward, +y up, +x left.
import { tuning } from '../data/cars.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), G = 9.81;
export const DT = 1 / 240;
export const SURF = { asphalt: 0, wet: 1, snow: 2, grass: 3, dirt: 4, ice: 5, gravel: 6 };
const GRIP = [1, .74, .34, .58, .66, .14, .6], ROLL = [1, 1.1, 2.4, 5, 3.4, 1, 3.2];
export const TRANS = { M: 'Manuel', A: 'Otomatik', S: 'Yarı Otomatik', Q: 'Sıralı (Sequential)' };
export class Vehicle {
  constructor(car, o = {}) {
    this.car = car; const t = (this.t = tuning(car)); this.m = car.kg + 75; this.pos = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0];
    this.Ix = this.m * (car.H * car.H + car.L * car.L) / 12 * 1.05; this.Iy = this.m * (car.W * car.W + car.L * car.L) / 12 * 1.0; this.Iz = this.m * (car.H * car.H + car.W * car.W) / 12 * 1.15;
    const a = car.WB * (1 - t.wf), b = car.WB * t.wf; this.a = a; this.b = b; this.hc = t.cg; const hx = t.track / 2, f = t.susp * 6.283;
    this.wh = [[hx, a, 0], [-hx, a, 0], [hx, -b, 1], [-hx, -b, 1]].map(([x, z, r], i) => { const mc = (this.m * (r ? a : b)) / car.WB / 2, k = mc * f * f * (r ? 1.08 : 1); return { x, z, rear: r, left: x > 0, k, c: 2 * .36 * Math.sqrt(k * mc), stat: (mc * G) / k, om: 0, ang: 0, comp: 0, pc: 0, Fz: 0, sx: 0, sy: 0, sl: 0, steer: 0, surf: 0, gnd: false, I: 1.1 + t.wr * 2.4 + car.kg / 2600, br: 0, rot: 0, temp: 20, y: 0, mc }; });
    this.trav = t.mid || t.sport ? .09 : car.body === 'suv' || car.body === 'pickup' ? .15 : .115; this.we = 0; this.on = false; this.gear = 0; this.sel = 'P'; this.mode = o.mode || 'A'; this.shiftT = 0; this.clutch = 0; this.thr = 0; this.fuel = t.tank * .8; this.odo = 0; this.trip = 0; this.cool = 20;
    this.in = { thr: 0, brk: 0, clu: 0, hb: 0, steer: 0 }; this.aid = { abs: t.abs, esp: t.elec, tc: t.elec, autoClutch: true }; this.ab = [1, 1, 1, 1]; this.tcCut = 1; this.espOn = this.absOn = this.tcOn = false; this.st = 0; this.turbo = 0; this.dmg = 0; this.events = []; this.wet = 0; this.wind = [0, 0, 0]; this.limp = 1; this.stall = false; this.tune = { grip: 1, power: 1, stiff: 1, ride: 0, fd: 1 };
    this.cal = o.cal || 1; this.Ie = t.ev ? .06 : .09 + car.nm / 3200; this.kmhR = 0; this.up = [0, 1, 0]; this.fw = [0, 0, 1]; this.lf = [1, 0, 0]; this.vl = 0; this.vs = 0; this.gLon = 0; this.gLat = 0; this.slipA = 0; this.limiter = 0; this.auto_ = { t: 0 };
    const P = (car.hp * 735.5), rp = t.red * (t.dis ? .84 : .93), wp = rp * Math.PI / 30; this.Tp = P / wp; this.rp = rp; this.Pmax = P;
  }
  // full-throttle torque at rpm
  torque(r) { const t = this.t, n = this.car.nm; if (t.ev) return Math.min(n, this.Pmax / Math.max(1, r * Math.PI / 30)); const Tp = Math.min(this.Tp, n * 1.05), lo = t.turbo || t.dis ? t.red * .26 : t.red * .52, hi = Math.min(t.turbo || t.dis ? Math.min(.9 * this.rp, (this.Pmax / n) * 30 / Math.PI * .93) : t.red * .72, this.rp * .97); if (r < lo) { const s = clamp(r / lo, 0, 1), f = t.turbo || t.dis ? .5 : .62; return n * (f + (1 - f) * Math.sin(s * 1.5708)) * (r < 400 ? .4 : 1); } if (r < hi) return n; if (r < this.rp) return n + (Tp - n) * ((r - hi) / (this.rp - hi)) ** 1.3; return Tp * (1 - .5 * clamp((r - this.rp) / (t.red - this.rp + 1), 0, 1) ** 2 * .4); }
  get calF() { return 1 + (this.cal - 1) * clamp((48 - Math.abs(this.vl)) / 16, 0, 1); }
  get rpm() { return this.we * 30 / Math.PI; }
  get kmh() { return Math.hypot(this.v[0], this.v[2], this.v[1]) * 3.6; }
  get speedo() { return Math.abs(this.vl) * 3.6; }
  ratio(g) { const t = this.t; if (!g) return 0; const fd = t.fd * this.tune.fd; if (g < 0) return -t.rev * fd; if (this.car.gbox === 'C' && this.mode === 'A') return (this.cvt || t.ratios[0]) * fd; return t.ratios[g - 1] * fd; }
  place(x, y, z, yaw) { this.pos = [x, y + this.hc + .02, z]; this.q = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; for (const w of this.wh) { w.ey = undefined; w.om = 0; w.comp = w.pc = w.stat; } this.axes(); }
  get yaw() { return Math.atan2(this.fw[0], this.fw[2]); }
  axes() { const [x, y, z, w] = this.q; this.lf = [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)]; this.up = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; this.fw = [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)]; }
  toW(x, y, z) { const { lf, up, fw, pos } = this; return [pos[0] + lf[0] * x + up[0] * y + fw[0] * z, pos[1] + lf[1] * x + up[1] * y + fw[1] * z, pos[2] + lf[2] * x + up[2] * y + fw[2] * z]; }
  velAt(r) { const { v, w } = this; return [v[0] + w[1] * r[2] - w[2] * r[1], v[1] + w[2] * r[0] - w[0] * r[2], v[2] + w[0] * r[1] - w[1] * r[0]]; }
  ev(t, d) { this.events.push([t, d]); }
  start() { if (this.on || this.fuel <= 0) return; if (this.mode === 'M' && !this.t.ev && this.gear && this.in.clu < .6 && !this.aid.autoClutch) { this.ev('deny', 'Debriyaja basın'); return; } this.on = true; this.stall = false; this.we = this.t.ev ? 0 : this.t.idle * 1.35 * Math.PI / 30; this.ev('start'); }
  stop() { if (this.on) { this.on = false; this.ev('stop'); } }
  setGear(g) { // direct H-pattern request (manual) or semi/sequential request
    const n = this.t.ratios.length; g = clamp(g, -1, n); if (g === this.gear || this.shiftT > 0) return false;
    if (this.mode === 'M') { const ac = this.aid.autoClutch; if (!ac && g !== 0 && this.in.clu < .55 && this.on) { const tgt = Math.abs(this.wd0() * this.ratio(g)) * 30 / Math.PI; if (Math.abs(tgt - this.rpm) > 380) { this.ev('grind'); return false; } } }
    if (g < 0 && this.vl > 2) { this.ev('deny', 'Geri vites için durun'); return false; } if (g > 0 && this.vl < -3) { this.ev('deny', 'Önce durun'); return false; }
    if (g > 0 && g < this.gear && this.mode !== 'M') { const r = Math.abs(this.wd0() * this.ratio(g)) * 30 / Math.PI; if (r > this.t.red * 1.02) { this.ev('deny', 'Devir çok yüksek'); return false; } }
    const d = this.mode === 'Q' ? .045 : this.car.gbox === 'S' ? .07 : this.mode === 'M' ? (this.aid.autoClutch ? .24 : .03) : .2; this.next = g; this.shiftT = this.shiftD = d; this.shiftUp = g > this.gear; this.gear = 0; this.ev('shift', g); return true;
  }
  shift(d) { const c = this.shiftT > 0 ? this.next : this.gear; if (this.mode === 'A') return this.select({ 1: 1, [-1]: -1 }[d]); return this.setGear(c + d); }
  select(d) { const L = ['P', 'R', 'N', 'D'], i = typeof d === 'number' ? clamp(L.indexOf(this.sel) + d, 0, 3) : L.indexOf(d), s = L[i]; if (s === this.sel) return false; if (s === 'P' && Math.abs(this.vl) > 1.2) { this.ev('deny', 'P için aracı durdurun'); return false; } if (s === 'R' && this.vl > 1.8) { this.ev('deny', 'R için aracı durdurun'); return false; } if (s === 'D' && this.vl < -1.8) { this.ev('deny', 'D için aracı durdurun'); return false; } this.sel = s; this.gear = s === 'D' ? 1 : s === 'R' ? -1 : 0; this.shiftT = 0; this.ev('sel', s); return true; }
  setMode(m) { this.mode = m; this.shiftT = 0; if (m === 'A') { this.sel = this.vl > 1.5 ? 'D' : 'P'; this.gear = this.sel === 'D' ? 1 : 0; } else { this.sel = 'D'; if (this.vl < 1) this.gear = m === 'M' ? 0 : 1; } }
  driven() { const d = this.car.drive; return d === 'F' ? [0, 1] : d === 'R' ? [2, 3] : [0, 1, 2, 3]; }
  wd0() { const D = this.driven(); let s = 0; for (const i of D) s += this.wh[i].om; return s / D.length; }
  autoGear(dt) {
    const t = this.t, a = this.auto_; a.t -= dt; if (this.sel !== 'D' || this.shiftT > 0) return; const v = Math.max(0, this.vl), p = (a.p = (a.p || 0) + (Math.max(this.in.thr, this.cruise > 0 ? .3 : 0) - (a.p || 0)) * Math.min(1, dt * 6));
    if (this.car.gbox === 'C') { const want = clamp((t.idle * 1.5 + (t.red * .93 - t.idle * 1.5) * p ** 1.25) * Math.PI / 30, 1, 1e4), lo = t.ratios[t.ratios.length - 1], hi = t.ratios[0], r = clamp(want / Math.max(4, this.wd0() * t.fd), lo, hi); this.cvt = (this.cvt || hi) + (r - (this.cvt || hi)) * Math.min(1, dt * 2.6); this.gear = 1; return; }
    if (t.ratios.length < 2 || a.t > 0) return; const wv = v / t.wr, rp = (g) => wv * t.ratios[g - 1] * t.fd * this.tune.fd * 30 / Math.PI, g = this.gear; const up = t.red * (t.dis ? .42 : .34) + t.red * (t.dis ? .5 : .62) * p ** 1.4, dn = t.red * (t.dis ? .25 : .19) + t.red * .5 * p ** 2.2;
    if (g < 1) return; if (g < t.ratios.length && rp(g) > up && rp(g + 1) > t.idle * 1.35 && !this.wh.some((w) => w.sx > .3)) { this.setGear(g + 1); a.t = this.car.gbox === 'S' ? .22 : .5; } else if (g > 1 && rp(g) < dn && rp(g - 1) < Math.min(t.red * .88, up * .84)) { let q = g - 1; while (p > .8 && q > 1 && rp(q - 1) < Math.min(t.red * .82, up * .84)) q--; this.setGear(q); a.t = .45; }
  }
  // env.surface(x,z,y) -> {y, nx,ny,nz, s(urface id)}
  step(dt, env) {
    const { t, wh, car } = this, I = this.in; this.axes(); const { lf, up, fw } = this, v = this.v, w = this.w; const vl = (this.vl = v[0] * fw[0] + v[1] * fw[1] + v[2] * fw[2]), vs = (this.vs = v[0] * lf[0] + v[1] * lf[1] + v[2] * lf[2]), sp = Math.hypot(v[0], v[1], v[2]);
    const F = [0, -this.m * G, 0], T = [0, 0, 0], add = (f, r) => { F[0] += f[0]; F[1] += f[1]; F[2] += f[2]; T[0] += r[1] * f[2] - r[2] * f[1]; T[1] += r[2] * f[0] - r[0] * f[2]; T[2] += r[0] * f[1] - r[1] * f[0]; };
    // --- steering: speed-sensitive rack, Ackermann
    const lock = .62 / (1 + Math.max(0, sp - 4) * .032 * (I.raw ? .35 : 1)), tgt = I.steer * lock; this.st += clamp(tgt - this.st, -dt * 3.2, dt * 3.2); const R = Math.abs(this.st) > 1e-4 ? car.WB / Math.tan(this.st) : 1e9; wh[0].steer = Math.atan(car.WB / (R + t.track / 2)); wh[1].steer = Math.atan(car.WB / (R - t.track / 2)); // positive = right (towards -x)
    // --- engine / gearbox
    if (this.shiftT > 0) { this.shiftT -= dt; if (this.shiftT <= 0) { this.gear = this.next; this.shiftT = 0; } }
    if (this.mode === 'A') this.autoGear(dt); let thr = this.on ? I.thr : 0; if (this.fuel <= 0 && this.on) { this.stop(); this.ev('deny', t.ev ? 'Batarya bitti' : 'Yakıt bitti'); }
    thr *= this.tcCut; if (this.shiftT > 0 && this.mode !== 'M') thr *= this.shiftUp ? .08 : .55; if (this.shiftT > 0 && this.mode === 'M' && this.aid.autoClutch) thr *= .15; if (this.sel === 'D' && this.mode === 'A' && this.cruise > 0) thr = Math.max(thr, clamp((this.cruise / 3.6 - vl) * .35 + .12, 0, 1)); this.thr += (thr - this.thr) * Math.min(1, dt * (t.ev ? 26 : 14));
    const rat = this.ratio(this.gear), D = this.driven(), wd = this.wd0() * rat, rpm = this.rpm; let Te = 0;
    if (t.ev) { // motor is rigidly geared; regen on lift
      this.we = Math.abs(wd); const s = Math.sign(rat); Te = this.on && this.gear ? this.torque(this.rpm) * this.thr * this.tune.power * this.calF * s * Math.sign(rat) : 0; const lim = vl * 3.6 > car.vmax * 1.01 ? 0 : 1; if (this.gear < 0 && vl < -11) Te = 0; Te *= lim; const rg = this.on && this.gear && this.thr < .03 && Math.abs(vl) > 1.2 ? -Math.sign(wd) * car.nm * .16 * clamp(Math.abs(vl) / 7, 0, 1) : 0; this.Tw = (Te + rg) * rat; this.load = this.thr; const pw = Te * this.we; this.fuel = clamp(this.fuel - (pw > 0 ? pw / .9 : 0) * dt / 3.6e6 + (rg ? Math.abs(rg * this.we) * .7 * dt / 3.6e6 : 0) - .0004 * dt, 0, t.tank); this.regen = rg ? 1 : 0; this.clutch = this.gear ? 1 : 0;
    } else {
      const boostT = t.turbo ? clamp(this.thr * clamp((rpm - t.red * .2) / (t.red * .16), 0, 1), 0, 1) : 1; if (t.turbo && this.turbo > .6 && this.thr < .2 && boostT < .1) this.ev('bov'); this.turbo += (boostT - this.turbo) * Math.min(1, dt * (boostT > this.turbo ? 3.2 : 9)); const bf = t.turbo ? .68 + .32 * this.turbo : 1;
      let fr = car.nm * (.045 + .1 * (rpm / t.red)) * (t.dis ? 1.35 : 1); const idleT = this.on ? clamp((t.idle - rpm) * .0042, 0, .42) * car.nm : 0; if (rpm > t.red) this.limiter = .045; this.limiter -= dt; const cut = this.limiter > 0 ? 0 : 1;
      if (this.on) { Te = Math.max(idleT, this.torque(Math.max(rpm, 300)) * this.thr * bf * cut * this.tune.power * this.calF * (1 - this.dmg * .35)) + (this.thr > .02 ? fr * this.thr : 0) - fr; } else Te = -fr - (rpm > 5 ? car.nm * .12 : 0);
      // clutch engagement
      let eng; const auto = this.mode !== 'M' || this.aid.autoClutch;
      if (!this.gear || this.shiftT > 0) eng = 0; else if (!auto) eng = clamp(1.25 - I.clu * 1.45, 0, 1) ** 1.6; else { const lau = clamp((rpm - t.idle * .82) / (t.idle * (this.thr > .5 ? 2.3 : 1.25)), 0, 1), lock_ = Math.abs(wd) * 30 / Math.PI > t.idle * 1.05; eng = lock_ ? 1 : lau ** 1.35 * .92; if (this.mode === 'A' && car.gbox !== 'M' && I.thr < .02) eng = Math.max(lock_ ? 1 : .075 * (1 - .7 * I.brk), 0); if (!lock_ && I.brk > .1 && I.thr < .05) eng = Math.min(eng, .03); if (I.clu > .3 && this.mode === 'M') eng *= 1 - I.clu; }
      this.clutch = eng; const cap = car.nm * 1.9 * eng * this.tune.power * Math.max(1, this.cal); let Tc = 0;
      for (const i of D) wh[i].Ie = wh[i].I; const df = this.we - wd; this.locked = false;
      if (rat && eng > 0) {
        let Iw = 0; for (const i of D) Iw += wh[i].I; if (eng > .9 && Math.abs(df) < 9 && Math.abs(Te) < cap) { this.locked = true; Tc = Te; for (const i of D) wh[i].Ie = wh[i].I + this.Ie * rat * rat / D.length; }
        else { const K = .45 / (dt * (1 / this.Ie + rat * rat / Iw)); Tc = clamp(df * K + Te, -cap, cap); }
      }
      if (this.locked) this.we += (wd - this.we) * .35; else this.we = Math.max(0, this.we + (Te - Tc) / this.Ie * dt);
      this.Tw = Tc * rat * .9 ** (Tc * rat * vl > 0 ? 1 : -1); this.load = this.on ? this.thr : 0;
      if (this.on && this.rpm < t.idle * .48) { if (auto) this.we = t.idle * .5 * Math.PI / 30; else { this.on = false; this.stall = true; this.ev('stall'); } } const pw = Math.max(0, Te + fr) * this.we; this.lph = (pw / 3.6e6 * (t.dis ? .215 / .835 : .27 / .745) * 3600) + (this.on ? .5 : 0); this.fuel = Math.max(0, this.fuel - this.lph * dt / 3600 * (car.fuel === 'H' ? .72 : 1)); this.cool += ((this.on ? 90 + 12 * this.thr * (sp < 8 ? 1 : .3) : 20) - this.cool) * dt * .012;
    }
    // --- driver aids
    const vf = Math.max(.5, Math.abs(vl)); let spin = 0; for (const i of D) spin = Math.max(spin, (Math.abs(wh[i].om) * t.wr - Math.abs(vl)) / Math.max(3.5, vf)); const tcLim = this.sport ? .17 : .085; this.tcOn = this.aid.tc && spin > tcLim * 1.35 && I.thr > .05; { const want = this.aid.tc ? clamp(1 - (spin - tcLim) * 5.5, .03, 1) : 1; this.tcCut += (want - this.tcCut) * Math.min(1, dt * (want < this.tcCut ? 60 : 14)); }
    const yr = -(w[0] * up[0] + w[1] * up[1] + w[2] * up[2]); let espB = [0, 0, 0, 0]; this.espOn = false; if (this.aid.esp && vl > 6 && I.hb < .2) { const muE = t.mu * GRIP[wh[0].surf] * .9, K = .0024, des = clamp((vl * Math.tan(this.st)) / (car.WB * (1 + K * vl * vl)), -muE * G / vl, muE * G / vl), er = yr - des, beta = Math.atan2(vs, vl); if (Math.abs(er) > .13 || Math.abs(beta) > .16) { this.espOn = true; const f = clamp(Math.abs(er) * 1.6 + Math.max(0, Math.abs(beta) - .12) * 3, 0, .85); if (Math.abs(yr) > Math.abs(des)) espB[yr > 0 ? 0 : 1] = f; /* oversteer: outer front */ else espB[des > 0 ? 3 : 2] = f * .7; this.tcCut = Math.min(this.tcCut, 1 - f * .8); } }
    // --- wheels
    const cmp = [0, 0, 0, 0]; this.absOn = false; let gndN = 0; const hub = this.hc - t.wr;
    for (let i = 0; i < 4; i++) { const W = wh[i], top = this.trav + W.stat - this.tune.ride, rest = W.stat; /* hub height below CG at static = hub */ const rx = lf[0] * W.x + fw[0] * W.z, ry = lf[1] * W.x + fw[1] * W.z, rz = lf[2] * W.x + fw[2] * W.z; const px = this.pos[0] + rx, pz = this.pos[2] + rz, ay = this.pos[1] + ry; const S = env.surface(px, pz, ay - this.hc + .5); W.s = S; W.surf = S.s; /* a tyre rolls up onto a step instead of being teleported on top of it */ const lim = W.ey === undefined ? 1e9 : W.ey + dt * (1.4 + Math.hypot(this.v[0], this.v[2]) * .42), ey = W.ey = Math.min(S.y, lim); const ext = ay - (ey + S.b) - t.wr, uy = Math.max(.25, up[1]); let c = rest + this.tune.ride * 0 + (hub - ext / uy); W.gy = S.y; W.pc = W.comp; c = clamp(c, 0, top + .1); W.comp = c; W.gnd = c > 0 && up[1] > .15; cmp[i] = c; }
    for (let i = 0; i < 4; i++) {
      const W = wh[i], S = W.s, o = cmp[i ^ 1], top = this.trav + W.stat - .02; let Fz = 0; const cd = (W.comp - W.pc) / dt;
      if (W.gnd) { Fz = W.k * this.tune.stiff * W.comp + clamp(W.c * Math.sqrt(this.tune.stiff) * (cd > 0 ? .85 : 1.25) * cd, -W.mc * 22, W.mc * 38) + (W.comp - o) * W.k * (t.sport ? .55 : .32); if (W.comp > top) Fz += (W.comp - top) * W.k * 9; Fz = clamp(Fz, 0, W.mc * 52); gndN++; } W.Fz = Fz;
      const rx = lf[0] * W.x - up[0] * this.hc + fw[0] * W.z, ry = lf[1] * W.x - up[1] * this.hc + fw[1] * W.z, rz = lf[2] * W.x - up[2] * this.hc + fw[2] * W.z, r = [rx, ry, rz]; let Fx = 0;
      // torque on the wheel
      const dr = D.includes(i); let Td = 0; if (dr) { const n = D.length, o2 = wh[i ^ 1]; let share = 1 / n; if (n === 4) share = W.rear ? .28 : .22; Td = (this.Tw || 0) * share - clamp((W.om - o2.om) * (t.sport ? 190 : 46), -Math.abs(this.Tw || 0) * .3 - 30, Math.abs(this.Tw || 0) * .3 + 30); }
      const bm = this.m * G * t.wr * (t.old ? .95 : 1.3) * (W.rear ? .17 : .33); let Tb = bm * clamp(I.brk * this.ab[i] + espB[i], 0, 1); if (W.rear) Tb += I.hb * bm * 3.1; if (this.mode === 'A' && this.sel === 'P' && Math.abs(vl) < 2) Tb += W.rear ? bm * 4 : 0;
      if (Fz > 1) {
        const cs = Math.cos(W.steer), sn = Math.sin(W.steer), n = [S.nx, S.ny, S.nz]; let f0 = fw[0] * cs - lf[0] * sn, f1 = fw[1] * cs - lf[1] * sn, f2 = fw[2] * cs - lf[2] * sn; const d = f0 * n[0] + f1 * n[1] + f2 * n[2]; f0 -= n[0] * d; f1 -= n[1] * d; f2 -= n[2] * d; const l = Math.hypot(f0, f1, f2) || 1; f0 /= l; f1 /= l; f2 /= l; const s0 = n[1] * f2 - n[2] * f1, s1 = n[2] * f0 - n[0] * f2, s2 = n[0] * f1 - n[1] * f0; // lateral (left)
        const vc = this.velAt(r), vx = vc[0] * f0 + vc[1] * f1 + vc[2] * f2, vy = vc[0] * s0 + vc[1] * s1 + vc[2] * s2, den = Math.max(Math.abs(vx), 2.6);
        const load = Fz / W.mc / G, mu = t.mu * this.tune.grip * GRIP[S.s] * (W.rear ? 1.03 : 1) * clamp(1.07 - .085 * load, .7, 1.1) * (1 - this.dmg * .1) * (dr && this.thr > .3 ? Math.max(1, this.calF) : 1), slide = (W.om * t.wr - vx), sx = slide / den, sy = -vy / den, off = S.s >= 2 && S.s !== 5 ? 1.9 : 1, a = sx / (.105 * off), b = sy / (.135 * off), sg = Math.hypot(a, b) || 1e-6, f = sg < 1 ? (2 * sg) / (1 + sg * sg) : .79 + .21 * (2 * sg) / (1 + sg * sg), Fm = mu * Fz * f; Fx = (Fm * a) / sg; let Fy = (Fm * b) / sg;
        const cmx = Math.abs(slide) / (dt * (t.wr * t.wr / (W.Ie || W.I) + 1 / (W.mc * 1.0))) + Math.abs(Td / t.wr) * 0, cmy = (Math.abs(vy) * W.mc * .55) / dt; 
        // static regime: brakes/hand brake hold the car instead of creeping
        const hold = Tb > Math.abs(Td) && Math.abs(vx) < .35 && Math.abs(W.om) < .6; if (hold) { const lim = mu * Fz; Fx = clamp(-vx * W.mc * .5 / dt - (F[0] * 0), -lim, lim); W.om = 0; W.hx = clamp((W.hx || 0) - vx * W.mc * 55 * dt, -lim, lim); Fx = clamp(Fx * .25 + W.hx, -lim, lim); } else { W.hx = 0; Fx = clamp(Fx, -cmx, cmx); } if (sp < 1.2) { const lim = mu * Fz; W.hy = clamp((W.hy || 0) - vy * W.mc * 55 * dt, -lim, lim); Fy = clamp(-vy * W.mc * .12 / dt + W.hy, -lim, lim); } else { W.hy = 0; Fy = clamp(Fy, -cmy, cmy); }
        W.sx = sx; W.sy = sy; W.sl = clamp(sg - 1, 0, 4) * (sp > 1.5 || Math.abs(slide) > 1.5 ? 1 : 0); W.slide = Math.hypot(slide, vy);
        const rr = t.Crr * Fz * ROLL[S.s] * clamp(vx * .7, -1, 1), fx = Fx - rr; add([n[0] * Fz + f0 * fx + s0 * Fy, n[1] * Fz + f1 * fx + s1 * Fy, n[2] * Fz + f2 * fx + s2 * Fy], [rx, ry + (up[1] * .12 * this.hc) * (Math.abs(Fy) > 0 ? .6 : 0), rz]);
        if (!hold) { const wi = W.Ie || W.I; W.om += ((Td - Fx * t.wr) / wi) * dt; const db = (Tb / wi) * dt; W.om = Math.abs(W.om) <= db ? 0 : W.om - Math.sign(W.om) * db; }
        // ABS
        const ls = (Math.abs(W.om) * t.wr - Math.abs(vx)) / Math.max(1, Math.abs(vx)); if (this.aid.abs && I.brk > .05 && Math.abs(vx) > 1.8) { if (ls < -.13) { this.ab[i] = Math.max(.04, this.ab[i] - dt * 16); this.absOn = true; } else this.ab[i] = Math.min(1, this.ab[i] + dt * (ls < -.08 ? .5 : 5)); } else this.ab[i] = 1;
      } else { W.sx = W.sy = W.sl = 0; W.hx = W.hy = 0; W.om += (Td / W.I) * dt; const db = ((Tb + 3) / W.I) * dt; W.om = Math.abs(W.om) <= db ? 0 : W.om - Math.sign(W.om) * db; }
      W.rot += W.om * dt; W.temp += (20 + sp * .8 + W.sl * 60 - W.temp) * dt * .25;
    }
    // --- aero
    const ax = v[0] - this.wind[0], ay = v[1] - this.wind[1], az = v[2] - this.wind[2], va = Math.hypot(ax, ay, az), q = .5 * 1.2 * t.A * va; F[0] -= q * t.cd * ax; F[1] -= q * t.cd * ay; F[2] -= q * t.cd * az; if (gndN) { const d = q * va * t.df * .55; F[0] -= up[0] * d; F[1] -= up[1] * d; F[2] -= up[2] * d; }
    // --- body contact (roll-over, kerb strikes)
    for (const [bx, by, bz] of [[1, 1, 1], [-1, 1, 1], [1, 1, -1], [-1, 1, -1], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1]]) { const r_ = [bx * car.W * (by ? .36 : .44), by ? car.H - this.hc - .05 : -this.hc + .17, bz * car.L * (by ? .2 : .45)], r = [lf[0] * r_[0] + up[0] * r_[1] + fw[0] * r_[2], lf[1] * r_[0] + up[1] * r_[1] + fw[1] * r_[2], lf[2] * r_[0] + up[2] * r_[1] + fw[2] * r_[2]]; const S = env.surface(this.pos[0] + r[0], this.pos[2] + r[2], this.pos[1] + r[1] + .6), d = S.y - (this.pos[1] + r[1]); if (d > 0 && d < 1.5) { const vc = this.velAt(r), N = clamp(d * this.m * 70 - vc[1] * this.m * 5, 0, this.m * 24), vh = Math.hypot(vc[0], vc[2]) || 1, fr = Math.min(N * .45, vh * this.m * 2); add([-(vc[0] / vh) * fr, N, -(vc[2] / vh) * fr], r); if (N > this.m * 14 && vc[1] < -2) this.hit(-vc[1] * .6, r); if (vh > 2) this.scrape = Math.min(1, vh / 20); } }
    // --- integrate
    const im = 1 / this.m; this.gLon += ((F[0] * fw[0] + (F[1] + 0) * fw[1] + F[2] * fw[2]) * im / G - this.gLon) * dt * 14; this.gLat += ((F[0] * lf[0] + F[2] * lf[2]) * im / G - this.gLat) * dt * 14;
    v[0] += F[0] * im * dt; v[1] += F[1] * im * dt; v[2] += F[2] * im * dt; const tl = [T[0] * lf[0] + T[1] * lf[1] + T[2] * lf[2], T[0] * up[0] + T[1] * up[1] + T[2] * up[2], T[0] * fw[0] + T[1] * fw[1] + T[2] * fw[2]], wl = [w[0] * lf[0] + w[1] * lf[1] + w[2] * lf[2], w[0] * up[0] + w[1] * up[1] + w[2] * up[2], w[0] * fw[0] + w[1] * fw[1] + w[2] * fw[2]];
    wl[0] += (tl[0] - (this.Iz - this.Iy) * wl[1] * wl[2]) / this.Ix * dt; wl[1] += (tl[1] - (this.Ix - this.Iz) * wl[2] * wl[0]) / this.Iy * dt; wl[2] += (tl[2] - (this.Iy - this.Ix) * wl[0] * wl[1]) / this.Iz * dt; const dm = 1 - dt * (gndN ? .25 : .08); for (let k = 0; k < 3; k++) w[k] = (lf[k] * wl[0] + up[k] * wl[1] + fw[k] * wl[2]) * dm;
    if (sp < .04 && Math.hypot(...w) < .02 && I.thr < .01 && gndN === 4 && (I.brk > .05 || I.hb > .05 || this.sel === 'P')) { v[0] *= .9; v[2] *= .9; w[1] *= .9; }
    const P = this.pos; P[0] += v[0] * dt; P[1] += v[1] * dt; P[2] += v[2] * dt; const Q = this.q, h = dt * .5, [x, y, z, s] = Q; Q[0] += h * (w[0] * s + w[1] * z - w[2] * y); Q[1] += h * (w[1] * s + w[2] * x - w[0] * z); Q[2] += h * (w[2] * s + w[0] * y - w[1] * x); Q[3] += h * (-w[0] * x - w[1] * y - w[2] * z); const ql = 1 / Math.hypot(...Q); for (let k = 0; k < 4; k++) Q[k] *= ql;
    const ds = Math.abs(vl) * dt; this.odo += ds; this.trip += ds; this.slipA = Math.atan2(vs, Math.max(2, Math.abs(vl)));
  }
  hit(dv, r) { if (dv < 1.2) return; this.ev('crash', dv); if (dv > 3) this.dmg = Math.min(1, this.dmg + (dv - 3) * .018); this.lastHit = { dv, r }; }
  // impulse against a static (or moving) obstacle: contact point (world), normal towards us, penetration
  contact(px, py, pz, nx, nz, pen, ov = [0, 0, 0], om = 1e9, e = .18, mu = .35) {
    const r = [px - this.pos[0], clamp(py - this.pos[1], -.2, .2), pz - this.pos[2]], vc = this.velAt(r), rvx = vc[0] - ov[0], rvz = vc[2] - ov[2], vn = rvx * nx + rvz * nz; const k = om > 1e8 ? 1 : om / (om + this.m); this.pos[0] += nx * pen * k; this.pos[2] += nz * pen * k; if (vn >= 0) return 0;
    const rn = r[2] * nx - r[0] * nz, iM = 1 / this.m + 1 / om + (rn * rn) / this.Iy, j = (-(1 + e) * vn) / iM, tx = -nz, tz = nx, vt = rvx * tx + rvz * tz, rt = r[2] * tx - r[0] * tz, jt = clamp(-vt / (1 / this.m + 1 / om + (rt * rt) / this.Iy), -mu * j, mu * j), ix = nx * j + tx * jt, iz = nz * j + tz * jt; this.v[0] += ix / this.m; this.v[2] += iz / this.m; this.w[1] += (r[2] * ix - r[0] * iz) / this.Iy; this.hit(-vn * k, r); if (Math.abs(vt) > 3) this.scrape = Math.min(1, Math.abs(vt) / 20); return j;
  }
}
// flat-road helper used by tests and by the gallery's performance figures
export const FLAT = (s = 0) => ({ surface: () => ({ y: 0, b: 0, nx: 0, ny: 1, nz: 0, s }) });
export function accelTest(car, to = 100, cal = 1, s = 0) { const v = new Vehicle(car, { mode: 'A', cal }); v.aid.tc = true; /* ideal launch driver */ v.place(0, 0, 0, 0); const E = FLAT(s); v.start(); v.select('D'); v.in.brk = 1; for (let i = 0; i < 120; i++) v.step(DT, E); v.in.brk = 0; v.in.thr = 1; let t = 0; while (v.vl * 3.6 < to && t < 60) { v.step(DT, E); t += DT; v.events.length = 0; } return t; }

const calCache = new Map();
// small per-car correction so that the simulated 0-100 matches the published figure
export function calibrate(car) { if (calCache.has(car.id)) return calCache.get(car.id); let c = 1; for (let i = 0; i < 5; i++) { const t = accelTest(car, 100, c), r = t / car.acc; if (Math.abs(r - 1) < .025) break; c = clamp(c * r ** (r > 1 ? .95 : .9), .72, 1.9); } calCache.set(car.id, c); return c; }
