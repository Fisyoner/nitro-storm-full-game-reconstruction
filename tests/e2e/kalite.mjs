import { open, suite } from './lib.mjs';
// every quality preset really renders a driving frame without a GL or script error
suite('Grafik düzeyleri', async () => {
  let n = 0; for (const q of ['dusuk', 'orta', 'yuksek', 'ultra']) { const S = await open(`at=32.5900,38.7000&scale=.25&q=${q}`, { size: { width: 480, height: 270 } }); const r = await S.ev(async () => { G.manual = true; G.drive(); for (let i = 0; i < 2; i++) G.frame(1 / 30); return { q: G.S.q, gl: G.E.r.getContext().getError(), refl: G.E.q.refl, ao: G.E.q.ao, vol: G.E.q.volume, tri: G.E.r.info.render.triangles }; }); S.ok('düzey ' + q, r.q === q && !r.gl, r); await S.done(); }
});
