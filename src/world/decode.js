// Binary tile decoding. Works in browsers, workers and Node (tests).
import { TILE, PACK } from './proj.js';
export async function inflate(u8) {
  const s = new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw')));
  return new Uint8Array(await s.arrayBuffer());
}
// Pack reader: HTTP range requests, falls back to whole-file when the server ignores Range.
export class PackStore {
  constructor(base, reader) { this.base = base; this.reader = reader || httpReader; this.packs = new Map(); }
  async pack(kind, px, pz) {
    const k = `${kind}/${px}_${pz}`;
    if (!this.packs.has(k)) this.packs.set(k, this.reader(`${this.base}/${k}.pak`, 0, 2048).then(
      (r) => r && { url: `${this.base}/${k}.pak`, tab: new Uint32Array(r.data.slice(0, 2048).buffer), full: r.full ? r.data : null },
      (e) => { this.packs.delete(k); throw e; }));
    return this.packs.get(k);
  }
  async tile(kind, tx, tz) {
    const p = await this.pack(kind, Math.floor(tx / PACK), Math.floor(tz / PACK));
    if (!p) return null;
    const i = (tx % PACK) + (tz % PACK) * PACK, o = p.tab[i * 2], n = p.tab[i * 2 + 1];
    if (!n) return null;
    if (p.full) return inflate(p.full.subarray(o, o + n));
    const r = await this.reader(p.url, o, n);
    if (r.full) { p.full = r.data; return inflate(r.data.subarray(o, o + n)); }
    return inflate(r.data);
  }
}
async function httpReader(url, off, len) {
  for (let t = 0; ; t++) {
    try {
      const r = await fetch(url, { headers: { Range: `bytes=${off}-${off + len - 1}` } });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      const ct = r.headers.get('content-type') || '';
      if (ct.includes('text/html')) return null; // SPA fallback for a missing pack
      return { data: new Uint8Array(await r.arrayBuffer()), full: r.status === 200 };
    } catch (e) { if (t >= 3) throw e; await new Promise((q) => setTimeout(q, 400 * 2 ** t)); }
  }
}
class Rd {
  constructor(u8) { this.b = u8; this.o = 0; this.v = new DataView(u8.buffer, u8.byteOffset); }
  u32() { const r = this.v.getUint32(this.o, true); this.o += 4; return r; }
  bytes(n) { const r = this.b.subarray(this.o, this.o + n); this.o += n; return r; }
  u16s(n) { const a = new Uint16Array(n), b = this.b, o = this.o; for (let i = 0; i < n; i++) a[i] = b[o + i] | (b[o + n + i] << 8); this.o += 2 * n; return a; }
  u32s(n) { const a = new Uint32Array(n), b = this.b, o = this.o; for (let i = 0; i < n; i++) a[i] = (b[o + i] | (b[o + n + i] << 8) | (b[o + 2 * n + i] << 16) | (b[o + 3 * n + i] << 24)) >>> 0; this.o += 4 * n; return a; }
  zig16(n) { const a = this.u16s(n), r = new Int32Array(n); for (let i = 0; i < n; i++) r[i] = (a[i] >> 1) ^ -(a[i] & 1); return r; }
}
const td = new TextDecoder();
export function decodeTerrain(u8) {
  const r = new Rd(u8); r.o = 4;
  const n = 65, d = r.zig16(n * n), h = new Float32Array(n * n), q = new Int32Array(n * n);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const i = z * n + x; let p = 0;
    if (x && z) p = q[i - 1] + q[i - n] - q[i - n - 1]; else if (x) p = q[i - 1]; else if (z) p = q[i - n];
    q[i] = p + d[i]; h[i] = q[i] / 2;
  }
  return { h, lc: r.bytes(128 * 128), prov: r.bytes(64) };
}
export function decodeRoads(u8) {
  const r = new Rd(u8), ns = r.u32(), nv = r.u32(), nb = r.u32(); r.u32();
  const names = td.decode(r.bytes(nb)).split('\n'), cls = r.bytes(ns), flag = r.bytes(ns), spd = r.bytes(ns), name = r.u16s(ns), cnt = r.u16s(ns);
  const dx = r.zig16(nv), dz = r.zig16(nv), dy = r.zig16(nv);
  const x = new Float32Array(nv), z = new Float32Array(nv), y = new Float32Array(nv), kx = new Int32Array(nv), kz = new Int32Array(nv);
  // deltas are stored mod 2^16; coordinates stay in 0..40960 so wrap after summing
  let a = 0, b = 0, c = 0; const w = (v) => ((v + 8192) & 0xffff) - 8192;
  for (let i = 0; i < nv; i++) { a = w(a + dx[i]); b = w(b + dz[i]); c += dy[i]; c = ((c + 16384) & 0xffff) - 16384; kx[i] = a; kz[i] = b; x[i] = a / 5; z[i] = b / 5; y[i] = c / 10; }
  const off = new Uint32Array(ns + 1); for (let i = 0; i < ns; i++) off[i + 1] = off[i] + cnt[i];
  return { ns, nv, names, cls, flag, spd, name, off, x, z, y, kx, kz };
}
export function decodeBuildings(u8) {
  const r = new Rd(u8), nr = r.u32(), np = r.u32(), npt = r.u32(), nq = r.u32();
  const cum = (n) => { const d = r.zig16(n), a = new Float32Array(n); let s = 0; for (let i = 0; i < n; i++) { s = (s + d[i]) & 0xffff; a[i] = s / 5; } return a; };
  const o = { rect: { n: nr }, poly: { n: np }, pts: { n: nq } };
  if (nr) { const q = o.rect; q.x = cum(nr); q.z = cum(nr); q.h = r.bytes(nr); q.mosque = r.bytes(nr); }
  if (np) { const q = o.poly; q.x = cum(np); q.z = cum(np); q.h = r.bytes(np); q.mosque = r.bytes(np); }
  if (nr) { const q = o.rect; q.w = r.bytes(nr); q.l = r.bytes(nr); q.a = r.bytes(nr); }
  if (np) { const q = o.poly; q.cnt = r.bytes(np); q.px = r.zig16(npt); q.pz = r.zig16(npt); q.off = new Uint32Array(np + 1); for (let i = 0; i < np; i++) q.off[i + 1] = q.off[i] + q.cnt[i]; }
  if (nq) { const q = o.pts; q.t = r.bytes(nq); const a = r.u16s(nq), b = r.u16s(nq); q.x = Float32Array.from(a, (v) => v / 5); q.z = Float32Array.from(b, (v) => v / 5); }
  return o;
}
export function decodeGraph(u8) {
  const r = new Rd(u8), nn = r.u32(), ne = r.u32(), np = r.u32(), nb = r.u32(), names = td.decode(r.bytes(nb)).split('\n');
  const uz = (v) => (v >>> 1) ^ -(v & 1), cum = (n, z) => { const d = r.u32s(n), a = new Int32Array(n); let s = 0; for (let i = 0; i < n; i++) { s = (s + (z ? uz(d[i]) : d[i])) | 0; a[i] = s; } return a; };
  const kx = cum(nn, 1), kz = cum(nn, 1), a = cum(ne, 0), db = r.u32s(ne), b = new Int32Array(ne); for (let i = 0; i < ne; i++) b[i] = a[i] + uz(db[i]);
  const len = r.u32s(ne), cls = r.bytes(ne), flag = r.bytes(ne), spd = r.bytes(ne), name = r.u32s(ne), cnt = r.u16s(ne), dx = r.zig16(np), dz = r.zig16(np), off = new Uint32Array(ne + 1);
  for (let i = 0; i < ne; i++) off[i + 1] = off[i] + cnt[i];
  const px = new Float32Array(np), pz = new Float32Array(np);
  for (let i = 0; i < ne; i++) { let x = Math.round(kx[a[i]] / 5), z = Math.round(kz[a[i]] / 5); for (let k = off[i]; k < off[i + 1]; k++) { x += dx[k]; z += dz[k]; px[k] = x; pz[k] = z; } }
  return { nn, ne, names, kx, kz, a, b, len, cls, flag, spd, name, off, px, pz };
}
export function decodeOverview(u8) {
  const r = new Rd(u8), h0 = u8[0] | (u8[1] << 8), h1 = u8[2] | (u8[3] << 8); r.o = 4; const d = r.zig16(h0 * h1), h = new Int16Array(h0 * h1);
  for (let z = 0, i = 0; z < h1; z++) { let s = 0; for (let x = 0; x < h0; x++, i++) { s += d[i]; h[i] = s; } }
  return { w: h0, hgt: h1, h, lcw: h0 * 2, lch: h1 * 2, lc: r.bytes(h0 * 2 * h1 * 2), prov: r.bytes(h0 * 2 * h1 * 2) };
}
export const PLACE_TYPES = ['İl', 'İlçe', 'Şehir/Belde', 'Köy', 'Mahalle', 'Mezra'];
export function decodePlaces(u8) {
  return td.decode(u8).split('\n').map((l) => { const a = l.split('\t'); return { t: +a[0], n: a[1], p: +a[2], d: a[3], x: +a[4], z: +a[5], pop: +a[6] }; });
}
