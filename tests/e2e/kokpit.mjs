// Every body in the catalogue: all lamps are there, the driver sees the road and everything stays inside the windscreen.
import { createRequire } from 'node:module'; import { suite } from './lib.mjs'; let pw; for (const b of [import.meta.url, '/opt/node22/lib/node_modules/']) try { pw = createRequire(b)('playwright'); break; } catch { }
const [i, n] = [+(process.env.PART || 0), +(process.env.PARTS || 3)];
suite(`Gövde, lamba ve kokpit ${i + 1}/${n}`, async () => {
  const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); await p.goto((process.env.BASE || 'http://localhost:5199') + '/tests/e2e/garage.html'); await p.waitForFunction('window.READY', null, { timeout: 90000 });
  const R = await p.evaluate(async ([i, n]) => { const { CARS, loadCar, carModel, bodyKey } = window.mod, seen = new Set(), out = [], L = CARS.filter((c) => !seen.has(bodyKey(c)) && seen.add(bodyKey(c))).filter((_, k) => k % n === i), deg = 180 / Math.PI;
    for (const c of L) { await loadCar(c); const m = carModel(c, 0), S = m.A.S, [x, y, z] = m.A.in.eye; let bad = 0; for (const g of Object.values(m)) for (const v of g?.attributes?.position?.array || []) if (!Number.isFinite(v)) bad++;
      const P = m.body.attributes.position, M = m.body.attributes.cM, lamp = {}; for (let j = 0; j < P.count; j++) { const id = Math.round(M.getZ(j) * 16); if (id) lamp[id + (P.getZ(j) > 0 ? 'ön' : 'arka') + (P.getX(j) > 0 ? '+' : '-')] = 1; }
      const miss = ['1ön+', '1ön-', '3arka+', '3arka-', '4arka+', '4arka-', '5arka+', '6arka-'].filter((q) => !lamp[q]);
      out.push({ miss, k: bodyKey(c), up: Math.atan2(S.T(S.zWst, x) - .05 - y, S.zWst - z) * deg, down: Math.atan2(y - S.T0(S.zCowl) - .02, S.zCowl - z) * deg, dash: S.zCowl - .06 - (z + .74), head: S.T(z, x) - y, seat: y - S.gc, bad, tri: m.body.index.count / 3 }); for (const g of Object.values(m)) g?.dispose?.(); } return out; }, [i, n]);
  let f = 0; for (const r of R) { const e = []; if (r.up < 6) e.push('üst görüş ' + r.up.toFixed(1)); if (r.down < 5) e.push('alt görüş ' + r.down.toFixed(1)); if (r.dash < -.001) e.push('gösterge camın dışında'); if (r.head < .1) e.push('tavan ' + r.head.toFixed(2)); if (r.miss.length) e.push('lamba yok: ' + r.miss); if (r.bad) e.push('bozuk köşe'); if (r.tri < 12000 || r.tri > 50000) e.push('üçgen ' + r.tri); if (e.length) { f++; console.log('  FAIL ' + r.k + ': ' + e.join(', ')); } }
  console.log(`${R.length - f}/${R.length} gövde uygun`); if (f) process.exitCode = 1; await b.close();
});
