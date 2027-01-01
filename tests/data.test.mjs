import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { fwd, inv, TILE } from '../src/world/proj.js'; import { PackStore, decodeRoads, decodeTerrain, decodeBuildings, decodeGraph, decodePlaces, decodeOverview, inflate } from '../src/world/decode.js';
export const fsReader = async (p, o, n) => { if (!fs.existsSync(p)) return null; const f = fs.openSync(p, 'r'), b = new Uint8Array(n); fs.readSync(f, b, 0, n, o); fs.closeSync(f); return { data: b, full: false }; };
const S = new PackStore('public/data', fsReader), rd = async (f) => inflate(new Uint8Array(fs.readFileSync('public/data/' + f)));
test('projection round-trips and is metric', () => { const [x, z] = fwd(29, 41), [a, b] = inv(x, z); assert.ok(Math.abs(a - 29) < 1e-9 && Math.abs(b - 41) < 1e-9); const q = fwd(32.85, 39.93); const d = Math.hypot(q[0] - x, q[1] - z); assert.ok(d > 345e3 && d < 355e3, 'İstanbul–Ankara ' + d); });
test('all 81 provinces, 970+ districts, villages and neighbourhoods', async () => {
  const P = decodePlaces(await rd('places.bin')); assert.equal(new Set(P.filter((p) => p.t === 0).map((p) => p.p)).size, 81);
  assert.ok(P.filter((p) => p.t === 1).length >= 973); assert.ok(P.filter((p) => p.t === 3).length > 30000); assert.ok(P.filter((p) => p.t === 4).length > 30000);
});
test('every province centre has road, terrain and building data', async () => {
  const P = decodePlaces(await rd('places.bin')).filter((p) => p.t === 0);
  for (const p of P) { const tx = Math.floor(p.x / TILE), tz = Math.floor(p.z / TILE); const r = decodeRoads(await S.tile('r', tx, tz)), t = decodeTerrain(await S.tile('t', tx, tz)), b = decodeBuildings(await S.tile('b', tx, tz));
    assert.ok(r.ns > 100, p.n); assert.ok(b.rect.n + b.poly.n > 20, p.n + ' ' + b.rect.n);
    for (let i = 0; i < r.nv; i++) if (r.x[i] < 0 || r.x[i] > TILE || r.z[i] < 0 || r.z[i] > TILE || r.y[i] > 4000 || r.y[i] < -60) assert.fail(`${p.n} vertex ${i} ${r.x[i]} ${r.z[i]} ${r.y[i]}`);
    assert.ok(Math.max(...t.h) < 5200); }
});
test('graph connects every mainland province', async () => {
  const g = decodeGraph(await rd('graph.bin')), P = decodePlaces(await rd('places.bin')).filter((p) => p.t === 0); const par = new Int32Array(g.nn).map((_, i) => i); const f = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  for (let i = 0; i < g.ne; i++) par[f(g.a[i])] = f(g.b[i]); const c = new Map(); for (let i = 0; i < g.nn; i++) c.set(f(i), (c.get(f(i)) || 0) + 1); const [root, n] = [...c].sort((a, b) => b[1] - a[1])[0]; assert.ok(n / g.nn > .95, n / g.nn);
  for (const p of P) { let b = 1e9; for (let i = 0; i < g.nn; i++) if (f(i) === root) b = Math.min(b, Math.hypot(g.kx[i] / 5 - p.x, g.kz[i] / 5 - p.z)); assert.ok(b < 5000, p.n + ' ' + b); }
});
test('overview', async () => { const o = decodeOverview(await rd('overview.bin')); assert.equal(o.w, 1776); assert.ok(o.h.reduce((a, b) => Math.max(a, b), 0) > 3500); });
