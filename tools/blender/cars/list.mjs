// Writes the distinct car bodies of the catalogue for the Blender builder: node list.mjs out.json
import { writeFileSync } from 'node:fs'; import { CARS, tuning, bodyKey } from '../../../src/data/cars.js';
const LUX = new Set(['Mercedes-Benz', 'BMW', 'Audi', 'Lexus', 'Volvo', 'Jaguar', 'Land Rover', 'Bentley', 'Rolls-Royce', 'Alfa Romeo', 'Maserati', 'Genesis', 'DS', 'Lincoln', 'Cadillac', 'Infiniti']), m = new Map();
for (const c of CARS) { const k = bodyKey(c), t = tuning(c), q = m.get(k); if (q) { q.hp = Math.max(q.hp, c.hp); q.tw = Math.max(q.tw, t.tw); continue; } m.set(k, { key: k, brand: c.brand, model: c.model, gen: c.gen, body: c.body, style: c.style, y0: c.y0, L: c.L, W: c.W, H: c.H, WB: c.WB, hp: c.hp, kg: c.kg, fuel: c.fuel, wr: t.wr, tw: t.tw, lux: LUX.has(c.brand) && c.style !== 'box' ? 1 : 0 }); }
writeFileSync(process.argv[2], JSON.stringify([...m.values()])); console.log(m.size + ' gövde');
