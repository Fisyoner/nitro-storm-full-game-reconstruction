import { open, suite } from './lib.mjs';
suite('Çevre: hava, yol tutuşu, tünel, hava geçişi', async () => {
  const S = await open('at=32.5900,38.7000&scale=.3', { size: { width: 640, height: 360 } }), { ok, ev } = S; await ev(() => { G.manual = true; G.drive(); });
  const stop = async (w) => ev(async (w) => { G.E.sky.set(w, true); T.stub(); await G.moveTo(await G.roadPose(...fwd(32.59, 38.70))); const v = G.v; await T.run(1); v.fuel = 30; v.select('D'); v.aid.abs = true; const d = [v.fw[0], v.fw[2]]; v.v = [d[0] * 22, 0, d[1] * 22]; for (const q of v.wh) q.om = 22 / v.t.r || 70; const x = v.pos[0], z = v.pos[2]; let t = 0; await T.run(14, () => { T.key('fren', 1); t += 1 / 60; return t > .3 && v.vl < .3; }); T.none(); return { d: Math.hypot(v.pos[0] - x, v.pos[2] - z), t, wet: G.E.sky.wet, snow: G.E.sky.snow }; }, w);
  const dry = await stop('acik'), wet = await stop('yagmur'), snow = await stop('kar'); ok('fren mesafesi kuru < ıslak < kar', dry.d < wet.d && wet.d < snow.d && wet.wet > .4 && snow.snow > .3, { dry, wet, snow });
  for (const w of ['acik', 'parcali', 'kapali', 'yagmur', 'firtina', 'sis', 'kar']) { const r = await ev(async (w) => { T.real(); G.E.sky.set(w, true); for (let i = 0; i < 2; i++) G.frame(1 / 30); return { w: G.E.sky.weather, e: G.E.r.getContext().getError() }; }, w); ok('hava: ' + w, r.w === w && !r.e, r); }
  const t = await ev(async () => { T.stub(); G.E.sky.set('yagmur', true); const [x, z] = [1236593, 258230]; await G.moveTo({ x, z, y: await G.roadY(x, z), yaw: -1.19 }); await T.run(2); return { tun: G.W.inTunnel, far: G.li, k: G.E.sky.tunnel, y: G.v.pos[1] }; }); ok('tünel algılanır, farlar yanar', t.tun && t.far >= 1 && t.k > .8, t);
  await S.done();
});
