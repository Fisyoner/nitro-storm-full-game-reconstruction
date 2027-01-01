import fs from 'node:fs'; import { PackStore } from '../src/world/decode.js';
export const nodeStore = () => new PackStore('public/data', async (p, o, n) => { if (!fs.existsSync(p)) return null; const f = fs.openSync(p, 'r'), b = new Uint8Array(n); fs.readSync(f, b, 0, n, o); fs.closeSync(f); return { data: b, full: false }; });
