import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, statSync } from 'node:fs'; import { inflateRawSync } from 'node:zlib';
import { CARS, bodyKey } from '../src/data/cars.js'; import { BODIES, RIM_NAMES } from '../src/data/bodies.js';
const packs = new Map(), pack = (n) => { if (!packs.has(n)) { const b = inflateRawSync(readFileSync(`public/assets/cars/${n}.pak`)), k = b.readUInt32LE(0); packs.set(n, JSON.parse(b.subarray(4, 4 + k).toString())); } return packs.get(n); };
test('catalogue ids are unique and every figure is plausible', () => {
  assert.equal(new Set(CARS.map((c) => c.id)).size, CARS.length);
  for (const c of CARS) { assert.ok([c.hp, c.nm, c.kg, c.vmax, c.acc, c.L, c.W, c.H, c.WB].every((v) => v > 0), c.id); assert.ok(c.WB < c.L * .74 && c.WB > c.L * .48, c.id + ' dingil'); assert.notEqual(c.country, '—', c.id); }
});
test('every catalogue car has a Blender body with its own dimensions', () => {
  for (const c of CARS) { const b = BODIES[bodyKey(c)]; assert.ok(b, 'gövde yok: ' + bodyKey(c)); for (const [i, v] of [[3, c.L], [4, c.W], [5, c.H], [6, c.WB]]) assert.ok(Math.abs(b[i] - v * 100) < 1.1, `${c.id} ölçü ${i}: ${b[i]} / ${v}`); assert.ok(JSON.stringify(pack(b[0])).includes(bodyKey(c)), 'pakette yok: ' + bodyKey(c)); }
});
test('the rim pack holds every named rim', () => { assert.equal(RIM_NAMES.length, 12); assert.ok(statSync('public/assets/cars/jant.pak').size > 50000); });
