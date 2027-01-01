// Chunk mesher: turns real terrain/road/building tiles into render-ready geometry + physics surfaces. Pure JS (worker + Node).
import { hangs } from './bridges.js';
import { TILE, CHUNK, NX, NZ } from './proj.js';
import { decodeTerrain, decodeRoads, decodeBuildings } from './decode.js';
import { roadSpec, laneOffset } from './roadspec.js';
export const hash = (x, y = 0, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const smooth = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function vnoise(x, z, s = 0) { const i = Math.floor(x), k = Math.floor(z); let a = x - i, b = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (hash(i, k, s) * (1 - a) + hash(i + 1, k, s) * a) * (1 - b) + (hash(i, k + 1, s) * (1 - a) + hash(i + 1, k + 1, s) * a) * b; }

class Buf { // growable typed buffer
  constructor(T, n = 1024) { this.T = T; this.a = new T(n); this.n = 0; }
  need(k) { if (this.n + k > this.a.length) { const b = new this.T(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } }
  p(...v) { this.need(v.length); for (let i = 0; i < v.length; i++) this.a[this.n++] = v[i]; }
  out() { return this.a.slice(0, this.n); }
}
class Geo { // pos3 nrm3(i8) uv2 + extra float attributes
  constructor(ex = {}) { this.pos = new Buf(Float32Array, 3072); this.nrm = new Buf(Int8Array, 4096); this.uv = new Buf(Float32Array, 2048); this.idx = new Buf(Uint32Array, 4096); this.ex = {}; this.sz = ex; for (const k in ex) this.ex[k] = new Buf(ex[k][1], 1024); }
  get nv() { return this.pos.n / 3; }
  v(x, y, z, nx, ny, nz, u, v) { this.pos.p(x, y, z); this.nrm.p(nx * 127, ny * 127, nz * 127, 0); this.uv.p(u, v); return this.nv - 1; }
  tri(a, b, c) { this.idx.p(a, b, c); }
  quad(a, b, c, d) { this.idx.p(a, b, c, a, c, d); }
  wind() { const P = this.pos.a, N = this.nrm.a, I = this.idx.a; for (let i = 0; i < this.idx.n; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, n = I[i] * 4, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; if ((uy * vz - uz * vy) * N[n] + (uz * vx - ux * vz) * N[n + 1] + (ux * vy - uy * vx) * N[n + 2] < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } } }
  out() { if (!this.idx.n) return null; this.wind(); const o = { pos: this.pos.out(), nrm: this.nrm.out(), uv: this.uv.out(), idx: this.nv < 65536 ? Uint16Array.from(this.idx.a.subarray(0, this.idx.n)) : this.idx.out(), ex: {} }; for (const k in this.ex) o.ex[k] = [this.ex[k].out(), this.sz[k][0], !!this.sz[k][2]]; return o; }
}

export class TileCache {
  constructor(store, max = 40) { this.s = store; this.m = new Map(); this.max = max; }
  get(kind, tx, tz) {
    if (tx < 0 || tz < 0 || tx >= NX || tz >= NZ) return Promise.resolve(null);
    const k = kind + tx + '_' + tz; let e = this.m.get(k);
    if (e) { this.m.delete(k); this.m.set(k, e); return e; }
    e = this.s.tile(kind, tx, tz).then((u) => { if (!u) return null; const d = kind === 't' ? decodeTerrain(u) : kind === 'r' ? indexRoads(decodeRoads(u)) : indexBuildings(decodeBuildings(u)); d.tx = tx; d.tz = tz; return d; });
    e.catch(() => this.m.delete(k)); this.m.set(k, e);
    while (this.m.size > this.max) this.m.delete(this.m.keys().next().value);
    return e;
  }
}
const GC = 64, GW = TILE / GC; // 128 m index cells
function indexRoads(r) {
  // edges
  const ne = r.nv - r.ns, es = new Uint32Array(ne), ev = new Uint32Array(ne); let k = 0;
  for (let s = 0; s < r.ns; s++) for (let i = r.off[s]; i < r.off[s + 1] - 1; i++) { es[k] = s; ev[k++] = i; }
  r.ne = k; r.es = es; r.ev = ev;
  const cell = new Uint32Array(k), cnt = new Uint32Array(GC * GC + 1);
  for (let e = 0; e < k; e++) { const i = ev[e], cx = clamp(((r.x[i] + r.x[i + 1]) / 2 / GW) | 0, 0, GC - 1), cz = clamp(((r.z[i] + r.z[i + 1]) / 2 / GW) | 0, 0, GC - 1); cell[e] = cx + cz * GC; cnt[cell[e] + 1]++; }
  for (let i = 0; i < GC * GC; i++) cnt[i + 1] += cnt[i];
  const o = cnt.slice(), ed = new Uint32Array(k); for (let e = 0; e < k; e++) ed[o[cell[e]]++] = e; r.cell0 = cnt; r.cellE = ed;
  // junctions: vertices shared by more than one polyline (or used twice)
  const m = new Map(), key = (i) => r.kx[i] * 65536 + r.kz[i];
  for (let s = 0; s < r.ns; s++) for (let i = r.off[s]; i < r.off[s + 1]; i++) { const end = i === r.off[s] || i === r.off[s + 1] - 1, q = key(i); let j = m.get(q); if (!j) m.set(q, (j = { arms: 0, segs: [] })); j.arms += end ? 1 : 2; if (j.segs.length < 8) j.segs.push(s); }
  // jt: 0 none, else trim radius (largest crossing half width) when 3+ arms
  const jt = new Float32Array(r.nv), jc = new Uint8Array(r.nv);
  for (let s = 0; s < r.ns; s++) for (let i = r.off[s]; i < r.off[s + 1]; i++) {
    const j = m.get(key(i)); if (j.arms < 3) { if (j.arms === 1) jc[i] = 1; continue; }
    let w = 0, same = 0; for (const q of j.segs) { if (q !== s) w = Math.max(w, roadSpec(r.cls[q], r.flag[q]).hw); } if (!w) w = roadSpec(r.cls[s], r.flag[s]).hw;
    jt[i] = w; jc[i] = j.arms;
  }
  r.jt = jt; r.jc = jc; r.jmap = m;
  level(r, m, key);
  // neighbour across polyline ends that simply continue (2 arms): used for smooth tangents
  const nb = new Int32Array(r.nv).fill(-1), ends = new Map();
  for (let s = 0; s < r.ns; s++) for (const [i, n] of [[r.off[s], r.off[s] + 1], [r.off[s + 1] - 1, r.off[s + 1] - 2]]) { if (m.get(key(i)).arms !== 2) continue; const q = key(i), p = ends.get(q); if (p && p[0] !== i) { nb[i] = p[1]; nb[p[0]] = n; } else ends.set(q, [i, n]); }
  r.nb = nb; return r;
}
// Parallel or diverging carriageways that overlap in plan (forks, slip roads, service roads) come with independent
// height profiles. Pull them together where they share ground so no step is left between two lanes.
function level(r, m, key) {
  const C = 32, W = TILE / C, g = new Map(), Y = r.y, hw = new Float32Array(r.ns); for (let s = 0; s < r.ns; s++) hw[s] = roadSpec(r.cls[s], r.flag[s]).hw;
  for (let e = 0; e < r.ne; e++) { if (r.cls[r.es[e]] > 7) continue; const i = r.ev[e], h = hw[r.es[e]] + 2, x0 = Math.min(r.x[i], r.x[i + 1]) - h, x1 = Math.max(r.x[i], r.x[i + 1]) + h, z0 = Math.min(r.z[i], r.z[i + 1]) - h, z1 = Math.max(r.z[i], r.z[i + 1]) + h; for (let k = Math.floor(z0 / C); k <= z1 / C; k++) for (let q = Math.floor(x0 / C); q <= x1 / C; q++) { const o = k * (W + 8) + q; let c = g.get(o); if (!c) g.set(o, (c = [])); c.push(e); } }
  const P = [], edge = (v) => r.x[v] < 1 || r.z[v] < 1 || r.x[v] > TILE - 1 || r.z[v] > TILE - 1; // P: start vertex + position, other start vertex + position, weight
  for (let e = 0; e < r.ne; e++) { const s = r.es[e]; if (r.cls[s] > 7) continue; const a = r.ev[e], lx = r.x[a + 1] - r.x[a], lz = r.z[a + 1] - r.z[a], ns = Math.max(1, Math.ceil(Math.hypot(lx, lz) / 9)), last = a + 2 === r.off[s + 1];
    for (let k = 0; k < ns + (last ? 1 : 0); k++) { const f = k / ns, x = r.x[a] + lx * f, z = r.z[a] + lz * f, y = Y[a] + (Y[a + 1] - Y[a]) * f;
      for (const b of g.get(Math.floor(z / C) * (W + 8) + Math.floor(x / C)) || []) { const q = r.es[b]; if (q === s) continue; const i = r.ev[b], ux = r.x[i + 1] - r.x[i], uz = r.z[i + 1] - r.z[i], t = clamp(((x - r.x[i]) * ux + (z - r.z[i]) * uz) / (ux * ux + uz * uz || 1e-6), 0, 1), o = hw[s] + hw[q] - Math.hypot(x - r.x[i] - ux * t, z - r.z[i] - uz * t); if (o > 0 && Math.abs(Y[i] + (Y[i + 1] - Y[i]) * t - y) < 2.4) P.push(a, f, i, t, Math.min(1, 1.4 * o / Math.min(hw[s], hw[q]))); } } }
  if (!P.length) return; const n = r.nv, A = new Float32Array(n), B = new Float32Array(n);
  const on = new Uint8Array(n), G2 = new Map(), J = []; for (let k = 0; k < P.length; k += 5) { on[P[k]] = on[P[k] + 1] = 1; }
  for (let v = 0; v < n; v++) { const q = key(v), j = m.get(q); if (!j || j.arms < 2) continue; let a = G2.get(q); if (!a) G2.set(q, (a = [])); a.push(v); }
  for (const a of G2.values()) if (a.length > 1 && a.some((v) => on[v]) && !a.some(edge)) J.push(a);
  for (let it = 0; it < 10; it++) {
    A.fill(0); B.fill(0); for (let k = 0; k < P.length; k += 5) { const a = P[k], f = P[k + 1], i = P[k + 2], t = P[k + 3], d = Y[i] + (Y[i + 1] - Y[i]) * t - Y[a] - (Y[a + 1] - Y[a]) * f, u = P[k + 4] * (1 - f), w = P[k + 4] * f; A[a] += u * d; B[a] += u; A[a + 1] += w * d; B[a + 1] += w; }
    for (let v = 0; v < n; v++) if (B[v] && !edge(v)) Y[v] += (A[v] / Math.max(1, B[v])) * .5;
    for (const a of J) { let h = 0; for (const v of a) h += Y[v]; h /= a.length; for (const v of a) Y[v] = h; } // vertices at one junction stay at one height
  }
}
function indexBuildings(b) {
  const g = new Map(), add = (k, x, z) => { const c = Math.min(15, (x / CHUNK) | 0) + Math.min(15, (z / CHUNK) | 0) * 16; let a = g.get(c); if (!a) g.set(c, (a = [])); a.push(k); };
  for (let i = 0; i < b.rect.n; i++) add(i, b.rect.x[i], b.rect.z[i]); for (let i = 0; i < b.poly.n; i++) add(-1 - i, b.poly.x[i], b.poly.z[i]); b.grid = g;
  const p = new Map(); for (let i = 0; i < b.pts.n; i++) { const c = Math.min(15, (b.pts.x[i] / CHUNK) | 0) + Math.min(15, (b.pts.z[i] / CHUNK) | 0) * 16; let a = p.get(c); if (!a) p.set(c, (a = [])); a.push(i); } b.pgrid = p; return b;
}

export class Mesher {
  constructor(store) { this.c = new TileCache(store); }
  async tiles(x0, z0, x1, z1) { // all terrain+road tiles touching a box
    const o = []; for (let tz = Math.floor(z0 / TILE); tz <= Math.floor(z1 / TILE); tz++) for (let tx = Math.floor(x0 / TILE); tx <= Math.floor(x1 / TILE); tx++) o.push(Promise.all([tx, tz, this.c.get('t', tx, tz), this.c.get('r', tx, tz)]));
    return new Map((await Promise.all(o)).map(([a, b, t, r]) => [a + '_' + b, { tx: a, tz: b, t, r }]));
  }
  static hAt(T, ix, iz) { // raw 128 m post
    const tx = Math.floor(ix / 64), tz = Math.floor(iz / 64), t = T.get(tx + '_' + tz)?.t; if (t) return t.h[(iz - tz * 64) * 65 + ix - tx * 64];
    const a = T.get(Math.floor((ix - 1) / 64) + '_' + tz)?.t; if (a && ix % 64 === 0) return a.h[(iz - tz * 64) * 65 + 64]; return 0;
  }
  static lcAt(T, cx, cz) { const tx = Math.floor(cx / 128), tz = Math.floor(cz / 128), t = T.get(tx + '_' + tz)?.t; return t ? t.lc[(cz - tz * 128) * 128 + cx - tx * 128] : 0; }
  // bicubic base height over a patch
  static patch(T, x0, z0, x1, z1) {
    const i0 = Math.floor(x0 / 128) - 1, k0 = Math.floor(z0 / 128) - 1, w = Math.ceil(x1 / 128) + 3 - i0, h = Math.ceil(z1 / 128) + 3 - k0, a = new Float32Array(w * h);
    for (let k = 0; k < h; k++) for (let i = 0; i < w; i++) a[k * w + i] = Math.max(0, Mesher.hAt(T, i0 + i, k0 + k));
    const cr = (p0, p1, p2, p3, t) => p1 + .5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
    return (x, z) => { const fx = x / 128 - i0, fz = z / 128 - k0, i = clamp(Math.floor(fx), 1, w - 3), k = clamp(Math.floor(fz), 1, h - 3), t = fx - i, u = fz - k; const r = (q) => cr(a[q * w + i - 1], a[q * w + i], a[q * w + i + 1], a[q * w + i + 2], t); return Math.max(0, cr(r(k - 1), r(k), r(k + 1), r(k + 2), u)); };
  }
  // smooth sub-edges for every road edge whose midpoint lies inside the box
  static edges(T, x0, z0, x1, z1, ox, oz, maxCls, fine) {
    const out = [];
    for (const { tx, tz, r } of T.values()) {
      if (!r) continue; const bx = tx * TILE, bz = tz * TILE, c0 = clamp(Math.floor((x0 - bx) / GW), 0, GC), c1 = clamp(Math.floor((x1 - bx) / GW), -1, GC - 1), d0 = clamp(Math.floor((z0 - bz) / GW), 0, GC), d1 = clamp(Math.floor((z1 - bz) / GW), -1, GC - 1);
      for (let cz = d0; cz <= d1; cz++) for (let cx = c0; cx <= c1; cx++) for (let q = r.cell0[cz * GC + cx]; q < r.cell0[cz * GC + cx + 1]; q++) {
        const e = r.cellE[q], s = r.es[e], i = r.ev[e]; if (r.cls[s] > maxCls) continue;
        const mx = (r.x[i] + r.x[i + 1]) / 2 + bx, mz = (r.z[i] + r.z[i + 1]) / 2 + bz; if (mx < x0 || mx >= x1 || mz < z0 || mz >= z1) continue;
        out.push(Mesher.spline(r, s, i, bx - ox, bz - oz, fine));
      }
    }
    return out;
  }
  static spline(r, s, i, dx, dz, fine) {
    const a = r.off[s], b = r.off[s + 1] - 1, X = r.x, Z = r.z, Y = r.y, j = i + 1;
    const ux = X[j] - X[i], uz = Z[j] - Z[i], L = Math.hypot(ux, uz) || .01, ex = ux / L, ez = uz / L;
    // tangent at a vertex = bisector with the neighbouring edge (also across polyline joints)
    const tan = (v, pv, fwdDir) => { if (pv < 0) return [ex, ez, 1]; let px = fwdDir ? X[pv] - X[v] : X[v] - X[pv], pz = fwdDir ? Z[pv] - Z[v] : Z[v] - Z[pv]; const l = Math.hypot(px, pz) || 1; px /= l; pz /= l; const c = px * ex + pz * ez; if (c < .3) return [ex, ez, 0]; let tx = px + ex, tz = pz + ez; const q = Math.hypot(tx, tz); return [tx / q, tz / q, 1]; };
    const t0 = tan(i, i > a ? i - 1 : r.nb[i], false), t1 = tan(j, j < b ? j + 1 : r.nb[j], true);
    const bend = Math.min(t0[0] * ex + t0[1] * ez, t1[0] * ex + t1[1] * ez), n = fine && bend < .9998 ? clamp(Math.ceil(L / 7), 2, 14) : L > 60 && fine ? 2 : 1;
    const sp = roadSpec(r.cls[s], r.flag[s]), p = new Float32Array((n + 1) * 5);
    for (let k = 0; k <= n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = -2 * t3 + 3 * t2, h3 = t3 - t2; let x, z, tx, tz;
      if (n === 1 || bend >= .9998) { x = X[i] + ux * t; z = Z[i] + uz * t; tx = t0[0] * (1 - t) + t1[0] * t; tz = t0[1] * (1 - t) + t1[1] * t; }
      else { x = h0 * X[i] + h1 * L * t0[0] + h2 * X[j] + h3 * L * t1[0]; z = h0 * Z[i] + h1 * L * t0[1] + h2 * Z[j] + h3 * L * t1[1]; const g0 = 6 * t2 - 6 * t, g1 = 3 * t2 - 4 * t + 1, g3 = 3 * t2 - 2 * t; tx = g0 * (X[i] - X[j]) + L * (g1 * t0[0] + g3 * t1[0]); tz = g0 * (Z[i] - Z[j]) + L * (g1 * t0[1] + g3 * t1[1]); }
      const l = Math.hypot(tx, tz) || 1; p[k * 5] = x + dx; p[k * 5 + 1] = Y[i] + (Y[j] - Y[i]) * t; p[k * 5 + 2] = z + dz; p[k * 5 + 3] = tx / l; p[k * 5 + 4] = tz / l;
    }
    let v0 = 0; for (let k = i - 1; k >= a && k > i - 60; k--) v0 += Math.hypot(X[k + 1] - X[k], Z[k + 1] - Z[k]);
    return { p, n, L, cls: r.cls[s], flag: r.flag[s], spd: r.spd[s], name: r.name[s] ? r.names[r.name[s]] : r.names[r.name[s]] || '', hw: sp.hw, sp, v0, first: i === a, last: j === b, j0: r.jt[i], j1: r.jt[j], c0: r.jc[i], c1: r.jc[j], s0: t0[2], s1: t1[2], sid: s, i, r, prevBridge: 0 };
  }

  async chunk(cx, cz, lod) {
    const ox = cx * CHUNK, oz = cz * CHUNK, M = 140, T = await this.tiles(ox - M, oz - M, ox + CHUNK + M, oz + CHUNK + M);
    const tx = Math.floor(ox / TILE), tz = Math.floor(oz / TILE), me = T.get(tx + '_' + tz);
    const B = lod < 2 ? await this.c.get('b', tx, tz) : null;
    const baseA = Mesher.patch(T, ox - 64, oz - 64, ox + CHUNK + 64, oz + CHUNK + 64), base = (x, z) => baseA(x + ox, z + oz), lc = (x, z) => Mesher.lcAt(T, Math.floor((x + ox) / 64), Math.floor((z + oz) / 64));
    const fine = lod === 0, near = Mesher.edges(T, ox - 90, oz - 90, ox + CHUNK + 90, oz + CHUNK + 90, ox, oz, lod === 0 ? 8 : lod === 1 ? 7 : 4, fine);
    const own = near.filter((e) => { const r = e.r, mx = (r.x[e.i] + r.x[e.i + 1]) / 2 + r.tx * TILE - ox, mz = (r.z[e.i] + r.z[e.i + 1]) / 2 + r.tz * TILE - oz; return mx >= 0 && mx < CHUNK && mz >= 0 && mz < CHUNK; });
    const out = { cx, cz, lod };
    // ---------------------------------------------------------------- terrain
    const G = lod === 0 ? 64 : lod === 1 ? 24 : 12, st = CHUNK / G, n = G + 1, H = new Float32Array(n * n), rd = new Float32Array(n * n).fill(99), ry = new Float32Array(n * n), cap = new Float32Array(n * n).fill(1e9), hole = new Uint8Array(n * n), tun = new Float32Array(n * n).fill(-1e9);
    let urbanRoad = 0; for (const e of own) if (e.cls >= 4 && e.cls <= 7) urbanRoad += e.L;
    let uc = 0; for (let k = 0; k < 8; k++) for (let i = 0; i < 8; i++) { const c = lc(i * 64 + 32, k * 64 + 32); if (c === 3 || c === 11) uc++; }
    const urban = Math.max(smooth(1200, 4200, urbanRoad), smooth(10, 44, uc));
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const x = i * st, z = k * st, h = base(x, z); let d = 0; if (lod === 0) { const sl = Math.abs(base(x + 24, z) - base(x - 24, z)) + Math.abs(base(x, z + 24) - base(x, z - 24)), am = Math.min(7, sl * .16) * (1 - urban); const X = x + ox, Z = z + oz; d = am * ((vnoise(X / 74, Z / 74, 1) - .5) * 1.1 + (vnoise(X / 31, Z / 31, 2) - .5) * .5 + (vnoise(X / 13, Z / 13, 3) - .5) * .22) * smooth(0, 20, Math.min(x, z, CHUNK - x, CHUNK - z)); } H[k * n + i] = h + d; }
    for (const e of near) for (let q = 0; q < e.n; q++) {
      const a = q * 5, P = e.p, x0 = P[a], y0 = P[a + 1], z0 = P[a + 2], x1 = P[a + 5], y1 = P[a + 6], z1 = P[a + 7], R = e.hw + (lod ? st * 1.3 + 8 : 38), ux = x1 - x0, uz = z1 - z0, L2 = ux * ux + uz * uz || 1e-6;
      const i0 = Math.max(0, Math.ceil((Math.min(x0, x1) - R) / st)), i1 = Math.min(G, Math.floor((Math.max(x0, x1) + R) / st)), k0 = Math.max(0, Math.ceil((Math.min(z0, z1) - R) / st)), k1 = Math.min(G, Math.floor((Math.max(z0, z1) + R) / st));
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
        const px = i * st - x0, pz = k * st - z0, t = clamp((px * ux + pz * uz) / L2, 0, 1), d = Math.hypot(px - ux * t, pz - uz * t) - e.hw, y = y0 + (y1 - y0) * t, o = k * n + i;
        if (e.flag & 4) { if (d < 2.5 + st * .3 && y > tun[o]) tun[o] = y; continue; }
        if (d < st * 1.05) cap[o] = Math.min(cap[o], y - (e.flag & 2 ? 2.2 : .14));
        if (e.flag & 2) continue;
        if (d < rd[o]) { rd[o] = d; ry[o] = y; }
      }
    }
    for (let o = 0; o < n * n; o++) {
      const w0 = H[o]; if (rd[o] < 98) { const f = clamp(Math.abs(ry[o] - w0) * 1.7 + 5, 6, 34), w = 1 - smooth(1.5, f, rd[o]); H[o] = w0 + (ry[o] - .14 - w0) * w; }
      if (H[o] > cap[o]) H[o] = cap[o];
      if (tun[o] > -1e8 && H[o] > tun[o] - 1 && H[o] < tun[o] + 7.4) hole[o] = 1;
    }
    // water
    // land cover marks narrow creeks as water too: above sea level only level ground can hold a visible water surface
    const isW = (x, z) => { if (lc(x, z) !== 0) return false; const y = base(x, z); if (y < 2) return true; let a = y, b = y; for (const [i, k] of [[26, 0], [-26, 0], [0, 26], [0, -26]]) { const q = base(x + i, z + k); if (q < a) a = q; if (q > b) b = q; } return b - a < 2.6; }; let anyW = 0; const WL = new Float32Array(81), WF = new Uint8Array(81);
    for (let k = 0; k <= 8; k++) for (let i = 0; i <= 8; i++) { const x = i * 64, z = k * 64; let f = 0, m = 1e9; for (const [a, b] of [[-32, -32], [32, -32], [-32, 32], [32, 32]]) if (isW(x + a, z + b)) { f++; m = Math.min(m, base(x + a, z + b)); } WF[k * 9 + i] = f; WL[k * 9 + i] = m; anyW += f; }
    if (anyW) for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const x = i * st, z = k * st, o = k * n + i; let w = 0; for (const [a, b] of [[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22]]) w += isW(x + a, z + b) ? 1 : 0; if (w) { const near_ = smooth(-1, 14, rd[o]); H[o] = Math.max(-6, H[o] - w * .9 * near_); if (rd[o] > 14) H[o] = Math.min(H[o], base(x, z) - w * .5); } }
    const tp = new Float32Array((n * n + 4 * n) * 3), tn = new Int8Array((n * n + 4 * n) * 4), w0 = new Uint8Array((n * n + 4 * n) * 4), w1 = new Uint8Array((n * n + 4 * n) * 4), ti = new Buf(Uint32Array, G * G * 6 + G * 24);
    const gx = (o, d) => H[o + d] - H[o];
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
      const o = k * n + i, x = i * st, z = k * st; tp[o * 3] = x; tp[o * 3 + 1] = H[o]; tp[o * 3 + 2] = z;
      // edge normals fall back to the analytic surface so neighbouring chunks match
      const hx0 = i ? H[o - 1] : base(x - st, z), hx1 = i < G ? H[o + 1] : base(x + st, z), hz0 = k ? H[o - n] : base(x, z - st), hz1 = k < G ? H[o + n] : base(x, z + st);
      let nx = hx0 - hx1, ny = 2 * st, nz = hz0 - hz1; if (!i || i === G) nx = base(x - st, z) - base(x + st, z); if (!k || k === G) nz = base(x, z - st) - base(x, z + st); const l = Math.hypot(nx, ny, nz); tn[o * 4] = (nx / l) * 127; tn[o * 4 + 1] = (ny / l) * 127; tn[o * 4 + 2] = (nz / l) * 127;
      // landcover weights (jittered bilinear): grass, steppe, crop, forest | barren, urban, sand, road-side
      const a = new Float32Array(8), jx = (vnoise((x + ox) / 23, (z + oz) / 23, 7) - .5) * 44, jz = (vnoise((x + ox) / 23, (z + oz) / 23, 8) - .5) * 44;
      for (const [dx, dz] of [[-20, -20], [20, -20], [-20, 20], [20, 20]]) { const c = lc(x + jx + dx, z + jz + dz); a[c === 0 ? 6 : c === 1 ? 3 : c === 2 ? 2 : c === 3 || c === 11 ? 5 : c === 4 ? 4 : c === 5 || c === 8 || c === 10 ? 0 : c === 6 ? 1 : c === 9 ? 2 : 4] += .25; }
      if (urban > .2) { const u = Math.min(1, urban * 1.4), c = a[2] * u, b = (a[4] + a[1]) * u * .7; a[2] -= c; a[4] *= 1 - u * .7; a[1] *= 1 - u * .7; a[0] += c * .6 + b * .3; a[5] += c * .4 + b * .7; }
      for (let q = 0; q < 4; q++) { w0[o * 4 + q] = a[q] * 255; w1[o * 4 + q] = q < 3 ? a[4 + q] * 255 : 255 * (1 - smooth(0, 7, rd[o])); }
    }
    for (let k = 0; k < G; k++) for (let i = 0; i < G; i++) { const a = k * n + i, b = a + 1, c = a + n, d = c + 1; if (hole[a] + hole[b] + hole[c] + hole[d]) { if (hole[a] + hole[b] + hole[c] + hole[d] >= 1) continue; } if ((i + k) & 1) ti.p(a, c, b, b, c, d); else ti.p(a, c, d, a, d, b); } // counter-clockwise seen from above
    let sv = n * n;
    const grow = (A, m) => { const B2 = new A.constructor((n * n + 8 * G) * m); B2.set(A.subarray(0, n * n * m)); return B2; }; const T_ = [grow(tp, 3), grow(tn, 4), grow(w0, 4), grow(w1, 4)];
    { let [a, b, c, d] = T_; const s2 = (o, o2, flip) => { const q = sv; for (const v of [o, o2]) { a[sv * 3] = a[v * 3]; a[sv * 3 + 1] = a[v * 3 + 1] - (lod ? 30 : 10); a[sv * 3 + 2] = a[v * 3 + 2]; for (let m = 0; m < 4; m++) { b[sv * 4 + m] = b[v * 4 + m]; c[sv * 4 + m] = c[v * 4 + m]; d[sv * 4 + m] = d[v * 4 + m]; } sv++; } flip ? ti.p(o, o2, q, o2, q + 1, q) : ti.p(o, q, o2, o2, q, q + 1); };
      for (let i = 0; i < G; i++) { s2(i, i + 1, 1); s2(G * n + i, G * n + i + 1, 0); s2(i * n, i * n + n, 0); s2(i * n + G, i * n + G + n, 1); }
      out.terrain = { pos: a, nrm: b, w0: c, w1: d, idx: sv < 65536 ? Uint16Array.from(ti.out()) : ti.out() }; }
    if (lod === 0) out.hgt = H;
    const hAt = (x, z) => { const fx = clamp(x / st, 0, G - 1e-4), fz = clamp(z / st, 0, G - 1e-4), i = fx | 0, k = fz | 0, a = fx - i, b = fz - k, o = k * n + i, A = H[o], B_ = H[o + 1], C = H[o + n], D = H[o + n + 1]; return (i + k) & 1 ? (a + b < 1 ? A + (B_ - A) * a + (C - A) * b : D + (C - D) * (1 - a) + (B_ - D) * (1 - b)) : b > a ? A + (D - C) * a + (C - A) * b : A + (B_ - A) * a + (D - B_) * b; };
    // exact clearance (m) to the nearest carriageway edge; used for anything that stands beside the road
    const clr = (x, z, skip) => { let b = 99; for (const e of near) { if (e === skip || e.cls > 8 || e.flag & 6) continue; const P = e.p; for (let i = 0; i < e.n; i++) { const a = i * 5, c = a + 5, ux = P[c] - P[a], uz = P[c + 2] - P[a + 2], t = clamp(((x - P[a]) * ux + (z - P[a + 2]) * uz) / (ux * ux + uz * uz || 1), 0, 1), d = Math.hypot(P[a] + ux * t - x, P[a + 2] + uz * t - z) - e.hw; if (d < b) b = d; } } return b; };
    // stretches of edge e (offset o, metres A..B) that no other carriageway runs through: slip roads and side streets open gaps in rails and pavements
    const decks = near.filter((e) => e.flag & 6 && e.cls < 9);
    const dEdge = (f, x, z) => { let b = 1e9; const P = f.p; for (let i = 0; i < f.n; i++) { const a = i * 5, ux = P[a + 5] - P[a], uz = P[a + 7] - P[a + 2], t = clamp(((x - P[a]) * ux + (z - P[a + 2]) * uz) / (ux * ux + uz * uz || 1), 0, 1); b = Math.min(b, Math.hypot(P[a] + ux * t - x, P[a + 2] + uz * t - z)); } return b; };
    const ebb = new Map(), bbOf = (e) => { let b = ebb.get(e); if (!b) { b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i <= e.n * 5; i += 5) { b[0] = Math.min(b[0], e.p[i]); b[1] = Math.min(b[1], e.p[i + 2]); b[2] = Math.max(b[2], e.p[i]); b[3] = Math.max(b[3], e.p[i + 2]); } b[0] -= e.hw + 4; b[1] -= e.hw + 4; b[2] += e.hw + 4; b[3] += e.hw + 4; ebb.set(e, b); } return b; };
    const runs = (e, o, m, A, B, tun) => { const b = bbOf(e), C = near.filter((f) => { if (f.sid === e.sid || f.cls > 8 || (tun ? !(f.flag & 4) || Math.abs(f.p[1] - e.p[1]) > 5 : f.flag & 4)) return false; const q = bbOf(f); return q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1]; }); B = Math.min(B, e.L); if (!C.length) return [[A, B]]; const R = []; let s0 = -1, d = A; for (;;) { const [x, y, z, tx, tz] = along(e.p, e.n, d), X = x - tz * o, Z = z + tx * o; let hit = false; for (const f of C) { const P = f.p; for (let i = 0; i < f.n && !hit; i++) { const a = i * 5, ux = P[a + 5] - P[a], uz = P[a + 7] - P[a + 2], t = clamp(((X - P[a]) * ux + (Z - P[a + 2]) * uz) / (ux * ux + uz * uz || 1), 0, 1); if (Math.hypot(P[a] + ux * t - X, P[a + 2] + uz * t - Z) < f.hw + m && (tun || Math.abs(P[a + 1] + (P[a + 6] - P[a + 1]) * t - y) < 1.8)) hit = true; /* same level only: a road passing above or below leaves the barrier alone */ } if (hit) break; } if (hit) { if (s0 >= 0 && d - 1.5 - s0 > 1) R.push([s0, d - 1.5]); s0 = -1; } else if (s0 < 0) s0 = d; if (d >= B) break; d = Math.min(B, d + 1.5); } if (s0 >= 0 && B - s0 > .5) R.push([s0, B]); return R; };
    const rdAt = (x, z) => { const fx = clamp(x / st, 0, G - 1e-4), fz = clamp(z / st, 0, G - 1e-4), i = fx | 0, k = fz | 0, a = fx - i, b = fz - k, o = k * n + i; return (rd[o] * (1 - a) + rd[o + 1] * a) * (1 - b) + (rd[o + n] * (1 - a) + rd[o + n + 1] * a) * b; };
    if (anyW) { const g = new Geo(); const id = new Int32Array(81).fill(-1), lvl = (i, k) => { let m = WL[k * 9 + i]; if (m < 1e8) return m; for (let d = 1; d < 3; d++) for (let a = -d; a <= d; a++) for (let b = -d; b <= d; b++) { const q = WL[clamp(k + b, 0, 8) * 9 + clamp(i + a, 0, 8)]; if (q < 1e8) m = Math.min(m, q); } return m; };
      const vt = (i, k) => { const o = k * 9 + i; if (id[o] < 0) id[o] = g.v(i * 64, lvl(i, k) + .02, k * 64, 0, 1, 0, i * 64, k * 64); return id[o]; };
      for (let k = 0; k < 8; k++) for (let i = 0; i < 8; i++) { const f = WF[k * 9 + i] + WF[k * 9 + i + 1] + WF[k * 9 + i + 9] + WF[k * 9 + i + 10]; if (!f) continue; if (lvl(i, k) > 1e8 || lvl(i + 1, k) > 1e8 || lvl(i, k + 1) > 1e8 || lvl(i + 1, k + 1) > 1e8) continue; const lo = Math.min(lvl(i, k), lvl(i + 1, k), lvl(i, k + 1), lvl(i + 1, k + 1)), hi = Math.max(lvl(i, k), lvl(i + 1, k), lvl(i, k + 1), lvl(i + 1, k + 1)); if (hi - lo > 3.5) continue;
        let dry = false; for (const e of near) { if (e.flag & 6 || e.cls > 8) continue; for (let q = 0; q <= e.n && !dry; q++) { const x = e.p[q * 5], z = e.p[q * 5 + 2]; if (x > i * 64 - 4 && x < i * 64 + 68 && z > k * 64 - 4 && z < k * 64 + 68 && e.p[q * 5 + 1] < hi + .5) dry = true; } if (dry) break; } if (dry) continue; g.quad(vt(i, k), vt(i, k + 1), vt(i + 1, k + 1), vt(i + 1, k)); } out.water = g.out(); }

    // ---------------------------------------------------------------- roads
    const RG = new Geo({ a0: [4, Float32Array], a1: [2, Float32Array] }), SG = new Geo({ col: [4, Uint8Array, 1] }), surf = new Buf(Float32Array, 4096), lamps = new Buf(Float32Array, 256), posts = new Buf(Float32Array, 256), signs = [], colliders = new Buf(Float32Array, 256), walls = new Buf(Float32Array, 256);
    const col = (c, k = 4) => { for (let i = 0; i < k; i++) SG.ex.col.p(c[0], c[1], c[2], c[3]); };
    const CONC = [168, 165, 158, 220], METAL = [176, 180, 184, 70], PAVE = [158, 152, 144, 235], KERB = [188, 186, 180, 225], TUN = [150, 148, 140, 200], DARK = [70, 70, 70, 220];
    const box = (x, y, z, hx, hy, hz, dx, dz, c, bottom) => { // oriented box, (dx,dz) = local x axis, centre y
      const px = -dz, pz = dx, V = (a, b, d, nx, ny, nz) => SG.v(x + dx * a * hx + px * d * hz, y + b * hy, z + dz * a * hx + pz * d * hz, nx, ny, nz, (a + d) * .5, b * .5);
      const F = (A, B2, C, D, nx, ny, nz) => { const i = V(...A, nx, ny, nz); V(...B2, nx, ny, nz); V(...C, nx, ny, nz); V(...D, nx, ny, nz); SG.quad(i, i + 1, i + 2, i + 3); col(c); };
      F([1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1], dx, 0, dz); F([-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], -dx, 0, -dz); F([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], px, 0, pz); F([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], -px, 0, -pz); F([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], 0, 1, 0); if (bottom) F([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], 0, -1, 0);
    };
    // strip along an edge: two rails (offset,height) -> quads
    const strip = (e, o0, h0, o1, h1, c, s0 = 0, s1 = 1e9, uvs = .25) => {
      const P = e.p; let acc = 0, prev = -1, nx, ny, nz; const dl = Math.hypot(o1 - o0, h1 - h0) || 1, lo = -(h1 - h0) / dl, up = (o1 - o0) / dl;
      const put = (x, y, z, tx, tz, s) => { const rx = -tz, rz = tx; nx = rx * lo; nz = rz * lo; ny = up; const sg = 1; const i = SG.v(x + rx * o0, y + h0, z + rz * o0, nx * sg, ny * sg, nz * sg, s * uvs, 0); SG.v(x + rx * o1, y + h1, z + rz * o1, nx * sg, ny * sg, nz * sg, s * uvs, dl * uvs); col(c, 2); if (prev >= 0) SG.quad(prev, i, i + 1, prev + 1); prev = i; };
      for (let q = 0; q < e.n; q++) { const a = q * 5, L = Math.hypot(P[a + 5] - P[a], P[a + 7] - P[a + 2]) || 1e-3, lp = (t) => put(P[a] + (P[a + 5] - P[a]) * t, P[a + 1] + (P[a + 6] - P[a + 1]) * t, P[a + 2] + (P[a + 7] - P[a + 2]) * t, P[a + 3] + (P[a + 8] - P[a + 3]) * t, P[a + 4] + (P[a + 9] - P[a + 4]) * t, acc + L * t); const A = Math.max(0, (s0 - acc) / L), B2 = Math.min(1, (s1 - acc) / L); if (B2 > A) { if (prev < 0) lp(A); lp(B2); } acc += L; }
    };
    if (lod === 0) { const mine = new Set(own); for (const e of near) { if (mine.has(e)) continue; const P = e.p; for (let q = 0; q < e.n; q++) { const a = q * 5, m = e.hw + 3; if (Math.max(P[a], P[a + 5]) > -m && Math.min(P[a], P[a + 5]) < CHUNK + m && Math.max(P[a + 2], P[a + 7]) > -m && Math.min(P[a + 2], P[a + 7]) < CHUNK + m) surf.p(P[a], P[a + 1], P[a + 2], P[a + 5], P[a + 6], P[a + 7], e.hw, e.cls + (e.flag << 8)); } } } // neighbours' carriageways reaching over the border
    for (const e of own) {
      const P = e.p, hw = e.hw, br = e.flag & 2, tu = e.flag & 4, len = e.L; let acc = 0; const lift = .012 * (8 - e.cls) * .5 + (br ? .01 : 0);
      const nearW = Math.max(0, e.j0), farW = Math.max(0, e.j1), paved = e.cls < 9, sub = urban > .25 && e.cls >= 2 && !br && !tu && e.cls <= 7, lamp = (urban > .2 && e.cls <= 6 && !tu) || (e.cls <= 1 && urban > .05) ? 1 : 0;
      // distance from junctions, propagated along the polyline a little
      const r = e.r, s = e.sid, dj = (i, dir) => { let d = 0; for (let k = i; k >= r.off[s] && k < r.off[s + 1]; k += dir) { if (r.jt[k] > 0 && (r.cls[s] >= 4 || r.jt[k] > 3.3)) return d - r.jt[k]; const q = k + dir; if (q < r.off[s] || q >= r.off[s + 1]) break; d += Math.hypot(r.x[q] - r.x[k], r.z[q] - r.z[k]); if (d > 120) break; } return 200; };
      const ja = dj(e.i, -1), jb = dj(e.i + 1, 1);
      let prev = -1; for (let q = 0; q <= e.n; q++) {
        const a = q * 5, rx = -P[a + 4], rz = P[a + 3]; if (q) acc += Math.hypot(P[a] - P[a - 5], P[a + 2] - P[a - 3]); const t = q / e.n, sl = q < e.n ? (P[a + 6] - P[a + 1]) / (Math.hypot(P[a + 5] - P[a], P[a + 7] - P[a + 2]) || 1) : (P[a + 1] - P[a - 4]) / (Math.hypot(P[a] - P[a - 5], P[a + 2] - P[a - 3]) || 1), nl = Math.hypot(1, sl);
        const i = RG.v(P[a] - rx * hw, P[a + 1] + lift, P[a + 2] - rz * hw, (-sl * P[a + 3]) / nl, 1 / nl, (-sl * P[a + 4]) / nl, -hw, e.v0 + acc); RG.v(P[a] + rx * hw, P[a + 1] + lift, P[a + 2] + rz * hw, (-sl * P[a + 3]) / nl, 1 / nl, (-sl * P[a + 4]) / nl, hw, e.v0 + acc);
        for (let c = 0; c < 2; c++) { RG.ex.a0.p(hw, e.cls + (e.flag & 8 ? 16 : 0), e.sp.oneway ? -e.sp.lanes : e.sp.lanes, lamp + (tu ? 2 : 0)); RG.ex.a1.p(ja + acc, jb + len - acc); }
        if (prev >= 0) RG.quad(prev, i, i + 1, prev + 1); prev = i;
        if (q < e.n) surf.p(P[a], P[a + 1], P[a + 2], P[a + 5], P[a + 6], P[a + 7], hw, e.cls + (e.flag << 8));
      }
      // round caps where polylines end or turn sharply
      if (lod < 2) for (const [end, yes] of [[0, e.first || !e.s0], [1, e.last || !e.s1]]) if (yes && !tu) {
        const a = end ? e.n * 5 : 0, sg = end ? 1 : -1, tx = P[a + 3] * sg, tz = P[a + 4] * sg, c = RG.v(P[a], P[a + 1] + lift * .9, P[a + 2], 0, 1, 0, 0, e.v0); RG.ex.a0.p(hw, e.cls, e.sp.lanes, lamp); RG.ex.a1.p(-5, -5);
        const seg = 7; for (let k = 0; k <= seg; k++) { const an = -Math.PI / 2 + (Math.PI * k) / seg, cs = Math.cos(an), sn = Math.sin(an), x = (tx * cs - tz * sn) * hw, z = (tz * cs + tx * sn) * hw; RG.v(P[a] + x, P[a + 1] + lift * .9, P[a + 2] + z, 0, 1, 0, x, z); RG.ex.a0.p(hw, e.cls, e.sp.lanes, lamp); RG.ex.a1.p(-5, -5); if (k) RG.tri(c, c + k + 1, c + k); }
      }
      if (lod > 1) continue;
      const t0 = ja < 1e2 ? Math.max(0, 1.6 - ja) : 0, t1 = jb < 1e2 ? Math.min(len, len + jb - 1.6) : 1e9;
      if (sub && lod === 0) for (const sd of [-1, 1]) { const w = e.cls <= 4 ? 2.4 : 1.5; if (t1 - t0 < 1) continue; for (const [u0, u1] of runs(e, (hw + w * .5) * sd, w * .5 - .25, t0, t1)) if (sd > 0) { strip(e, hw - .02, -.02, hw + .02, .15, KERB, u0, u1); strip(e, hw + .02, .15, hw + w, .17, PAVE, u0, u1, .5); strip(e, hw + w, .17, hw + w + .1, -.5, PAVE, u0, u1); } else { strip(e, -hw - w - .1, -.5, -hw - w, .17, PAVE, u0, u1); strip(e, -hw - w, .17, -hw - .02, .15, PAVE, u0, u1, .5); strip(e, -hw - .02, .15, -hw + .02, -.02, KERB, u0, u1); } }
      if (br) { for (const [a, b] of runs(e, -hw - .25, .1, 0, 1e9)) { strip(e, -hw - .5, 0, -hw - .5, .95, CONC, a, b); strip(e, -hw - .5, .95, -hw - .15, .95, CONC, a, b); strip(e, -hw - .15, .95, -hw, 0, CONC, a, b); } for (const [a, b] of runs(e, hw + .25, .1, 0, 1e9)) { strip(e, hw, 0, hw + .15, .95, CONC, a, b); strip(e, hw + .15, .95, hw + .5, .95, CONC, a, b); strip(e, hw + .5, .95, hw + .5, 0, CONC, a, b); } strip(e, -hw - .5, -1.3, -hw - .5, -.02, CONC); strip(e, hw + .5, -.02, hw + .5, -1.3, CONC); strip(e, hw + .5, -1.3, -hw - .5, -1.3, CONC);
        for (let d = 14; d < len - 4; d += 32) { const [x, y, z, tx, tz] = along(P, e.n, d), g = x > 0 && x < CHUNK && z > 0 && z < CHUNK ? hAt(x, z) : base(x, z), h = y - 1.3 - g; if (h > 1.5 && h < 220 && !(e.cls <= 1 && hangs(x + ox, z + oz))) for (const o of hw > 6 ? [-.5, .5] : [0]) box(x - tz * hw * o, g + h / 2 - 1, z + tx * hw * o, .9, h / 2 + 1, h > 40 ? 2.4 : 1.1, tx, tz, CONC); } }
      if (tu) { const W = hw + .9, K = 5.2; strip(e, -W, 0, -hw, .02, TUN); strip(e, hw, .02, W, 0, TUN); const sl = (K * .39) / (W * .45), A = W + .5, B = W * .55 - .5; for (const [a, b] of runs(e, W, .6, 0, 1e9, 1)) { strip(e, W, -.6, W, K * .66 + .6, TUN, a, b); strip(e, A, K * .66 - .5 * sl, B, K * 1.05 + .5 * sl, TUN, a, b); }
        strip(e, W * .55 + .7, K * 1.05, -W * .55 - .7, K * 1.05, TUN); for (const [a, b] of runs(e, -W, .6, 0, 1e9, 1)) { strip(e, -B, K * 1.05 + .5 * sl, -A, K * .66 - .5 * sl, TUN, a, b); strip(e, -W, K * .66 + .6, -W, -.6, TUN, a, b); }
        for (const [end, yes] of [[0, e.first && isPortal(e, 0)], [1, e.last && isPortal(e, 1)]]) if (yes) { const a = end ? e.n * 5 : 0, x = P[a], y = P[a + 1], z = P[a + 2], tx = P[a + 3], tz = P[a + 4]; for (const o of [-1, 1]) { let w = 7; for (let u = .5; u <= 7; u += .5) if (near.some((f) => f !== e && f.sid !== e.sid && f.cls < 9 && Math.abs(f.p[1] - y) < 9 && dEdge(f, x - tz * o * (W + u), z + tx * o * (W + u)) < f.hw + 1.1)) { w = u - .5; break; } if (w > .4) box(x - tz * o * (W + w / 2), y + 4, z + tx * o * (W + w / 2), .45, 6.5, w / 2, tx, tz, CONC, 1); } box(x, y + K * 1.05 + 2.6, z, .45, 2.6, W + .1, tx, tz, CONC, 1); } }
      // guard rails
      const inG = (x, z) => x > 2 && x < CHUNK - 2 && z > 2 && z < CHUNK - 2;
      if (!br && !tu && e.cls <= 5 && lod < 2) for (const sd of [-1, 1]) {
        const a = Math.floor(e.n / 2) * 5, o = (hw + 16) * sd, qx = P[a] - P[a + 4] * o, qz = P[a + 2] + P[a + 3] * o, drop = P[a + 1] - base(qx, qz);
        const mw = e.cls === 0 && !(e.flag & 8); if (!(mw || drop > (e.cls <= 1 ? 2.2 : 3.4))) continue;
        const A_ = ja < 1e2 ? Math.max(0, (mw ? 45 : 7) - ja) : 0, B_ = jb < 1e2 ? len + jb - (mw ? 45 : 7) : 1e9; if (B_ - A_ < 3) continue; const w = (hw + .45) * sd; for (const [A, B2] of runs(e, w, .5, A_, B_)) { // W-beam, both faces
        if (sd > 0) { strip(e, w, .42, w - .05, .58, METAL, A, B2); strip(e, w - .05, .58, w, .74, METAL, A, B2); strip(e, w + .03, .76, w + .03, .42, METAL, A, B2); } else { strip(e, w + .05, .58, w, .42, METAL, A, B2); strip(e, w, .74, w + .05, .58, METAL, A, B2); strip(e, w - .03, .42, w - .03, .76, METAL, A, B2); }
        for (let d = A + 1; d < Math.min(len, B2); d += 4) { const [x, y, z, tx, tz] = along(P, e.n, d); posts.p(x - tz * (w + .1 * sd), y - .1, z + tx * (w + .1 * sd)); }
        for (let d = A; d < Math.min(len, B2); d += 8) { const p = along(P, e.n, d), q = along(P, e.n, Math.min(d + 8, len, B2)); surfWall(p, q, w); } }
      }
      if (br) for (const w of [-hw - .1, hw + .1]) for (const [a, b] of runs(e, w, .1, 0, 1e9)) for (let d = a; d < b; d += 10) surfWall(along(P, e.n, d), along(P, e.n, Math.min(d + 10, b)), w);
      if (tu) for (const w of [-hw - .7, hw + .7]) for (const [a, b] of runs(e, w, .6, 0, 1e9, 1)) for (let d = a; d < b; d += 12) surfWall(along(P, e.n, d), along(P, e.n, Math.min(d + 12, b)), w);
      // street lamps every 35 m aligned with the v coordinate used by the road shader
      if (lamp && e.cls <= 6) { const sp = 35; for (let v = Math.ceil(e.v0 / sp) * sp; v < e.v0 + len; v += sp) { const d = v - e.v0; if ((ja < 1e2 && ja + d < 2) || (jb < 1e2 && jb + len - d < 2)) continue; const sd = e.sp.oneway ? 1 : Math.round(v / sp) % 2 ? 1 : -1, [x, y, z, tx, tz] = along(P, e.n, d), o = (hw + .7) * sd; if (clr(x - tz * o, z + tx * o) < .35) continue; lamps.p(x - tz * o, y, z + tx * o, Math.atan2(tz * sd, -tx * sd) /* heading */, e.cls <= 3 ? 10 : 7.5); colliders.p(x - tz * o, z + tx * o, .18, y + 7); } }
      if (tu) for (let d = 6; d < len; d += 14) { const [x, y, z, tx, tz] = along(P, e.n, d); lamps.p(x, y + 5.3, z, Math.atan2(tx, tz), -1); }
      // sign slots
      if (lod === 0 && !tu && len > 14) { const h = hash(Math.round(P[0] + ox), Math.round(P[2] + oz), 5); if (e.cls <= 2 && !(e.flag & 8) && h < (e.cls === 0 ? .05 : .028)) sign(e, len / 2, 'dir'); else if (e.cls <= 6 && h > (e.cls <= 3 ? .93 : .965)) sign(e, len / 2, 'spd'); else if (e.cls <= 5 && h > .5 && h < .6) { const a = e.p[3] * e.p[e.n * 5 + 3] + e.p[4] * e.p[e.n * 5 + 4], c = e.p[3] * e.p[e.n * 5 + 4] - e.p[4] * e.p[e.n * 5 + 3]; if (a < .96 && urban < .4) sign(e, 1, c > 0 ? 'right' : 'left'); } }
    }
    function sign(e, d, t) { const [x, y, z, tx, tz] = along(e.p, e.n, d), o = e.hw + (t === 'dir' ? 2.4 : 1.1), px = x - tz * o, pz = z + tx * o; if ((e.cls > 1 && !inS(px, pz)) || clr(px, pz) < .4) return; signs.push({ t, x: px, y, z: pz, dx: tx, dz: tz, spd: e.spd, cls: e.cls, name: e.name }); colliders.p(px, pz, .15, y + 3); }
    function inS(x, z) { return x > 0 && z > 0 && x < CHUNK && z < CHUNK; }
    function along(P, n, d) { let q = 0; for (; q < n; q++) { const a = q * 5, L = Math.hypot(P[a + 5] - P[a], P[a + 7] - P[a + 2]); if (d <= L || q === n - 1) { const t = clamp(d / (L || 1), 0, 1); return [0, 1, 2, 3, 4].map((k) => P[a + k] + (P[a + 5 + k] - P[a + k]) * t); } d -= L; } return [0, 1, 2, 3, 4].map((k) => P[k]); }
    function surfWall(p, q, w) { walls.p(p[0] - p[4] * w, p[2] + p[3] * w, q[0] - q[4] * w, q[2] + q[3] * w, Math.min(p[1], q[1]) - 1.5, Math.max(p[1], q[1]) + 1.1); }
    function isPortal(e, end) { const r = e.r, i = end ? e.i + 1 : e.i, j = r.jmap.get(r.kx[i] * 65536 + r.kz[i]); return j.segs.some((s) => !(r.flag[s] & 4)); }
    out.road = RG.out(); if (lod === 0) { out.surf = surf.out(); out.walls = walls.out(); }

    // ---------------------------------------------------------------- buildings
    const BG = new Geo({ bd: [4, Float32Array] }), mosques = new Buf(Float32Array, 64), feet = [], fp = new Buf(Float32Array, 1024), ow = new Buf(Float32Array, 1024); let real = 0;
    if (B) {
      const ids = B.grid.get((cx % 16) + (cz % 16) * 16) || [], bx = tx * TILE - ox, bz = tz * TILE - oz, dens = ids.length; real = dens;
      for (const id of ids) {
        let poly, mos, h, area, long = 0;
        if (id >= 0) { const q = B.rect, x = q.x[id] + bx, z = q.z[id] + bz, w = q.w[id] / 4, l = q.l[id] / 4, a = (q.a[id] / 255) * Math.PI, c = Math.cos(a), s = Math.sin(a); poly = [[-w, -l], [w, -l], [w, l], [-w, l]].map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]); mos = q.mosque[id]; h = q.h[id] / 2; area = 4 * w * l; feet.push([x, z, Math.hypot(w, l)]); poly.r = [x, z, w, l, a]; }
        else { const q = B.poly, i = -1 - id, x = q.x[i] + bx, z = q.z[i] + bz; poly = []; area = 0; let R = 0; for (let k = q.off[i]; k < q.off[i + 1]; k++) { const u = q.px[k] / 5, v = q.pz[k] / 5; poly.push([x + u, z + v]); R = Math.max(R, Math.hypot(u, v)); } for (let k = 0; k < poly.length; k++) { const [a, b] = poly[k], [c, d] = poly[(k + 1) % poly.length]; area += a * d - c * b; } area = Math.abs(area / 2); mos = q.mosque[i]; h = q.h[i] / 2; feet.push([x, z, R]); poly.r = [x, z, R, R, 0]; poly.ol = 1; }
        // a surveyed footprint may reach into our carriageway (widths are derived from class and lanes): pull it back, or drop it if it really stands on the road
        { const r = poly.r, R = Math.hypot(r[2], r[3]), C = near.filter((e) => { if (e.flag & 6 || e.cls > 7) return false; const b = bbOf(e); return b[0] < r[0] + R && b[2] > r[0] - R && b[1] < r[1] + R && b[3] > r[1] - R; }); if (C.length) { const bad = () => C.some((e) => { const m = e.hw + .25; if (dEdge(e, r[0], r[1]) < m) return true; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], c = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3) || 1; for (let j = 0; j < c; j++) if (dEdge(e, p[0] + (q[0] - p[0]) * j / c, p[1] + (q[1] - p[1]) * j / c) < m) return true; } return false; }); let k = 0; while (k < 5 && bad()) { k++; for (const p of poly) { p[0] = r[0] + (p[0] - r[0]) * .86; p[1] = r[1] + (p[1] - r[1]) * .86; } r[2] *= .86; r[3] *= .86; area *= .74; } if (k === 5) continue; } }
        // skip footprints that the (slightly widened) road surface would cut
        let bad = false; if (lod === 0) for (const [x, z] of poly) if (rdAt(x, z) < 5 && clr(x, z) < -.3) { bad = true; break; } if (bad) continue;
        const sd = hash(Math.round(poly.r[0] * 3 + ox), Math.round(poly.r[1] * 3 + oz), 11);
        if (mos) { const [x, z, w, l, a] = poly.r; mosques.p(x, hAt(x, z), z, Math.max(w, l), a, sd); fp.p(x, z, w, l, a, hAt(x, z) + 9); continue; }
        if (!h) { const f = dens > 420 ? 1.3 : dens > 200 ? 1 : dens > 90 ? .7 : .35, k = area < 60 ? 1 : area < 120 ? 1 + sd * 2.2 * f : area < 700 ? 1.6 + (1.4 + sd * 4.6) * f : area < 2000 ? 2 + sd * 5 * f : 2 + sd * 1.5; h = Math.max(1, Math.round(k)) * 3.05 + .4; }
        building(poly, h, area, sd, lod);
      }
    }
    // procedural infill where no footprint survey exists but real streets do
    if (lod < 2 && real < 6 && urbanRoad > 60) for (const e of own) {
      if (e.cls < 4 || e.cls > 7 || e.flag & 6 || (e.cls === 5 && urbanRoad < 900)) continue; const c0 = lc(e.p[0], e.p[2]); if (c0 === 0 || (c0 !== 3 && e.cls !== 6)) continue;
      for (let d = 8; d < e.L - 6; d += 17 + hash(e.i, d, 3) * 14) for (const sd of [-1, 1]) {
        const q = hash(Math.round(e.p[0] + ox) + Math.round(d * 7), Math.round(e.p[2] + oz), 20 + sd); if (q > .62) continue; const [x, y, z, tx_, tz_] = along(e.p, e.n, d), w = 4.5 + q * 5, l = 4.2 + hash(d * 9, e.i, 4) * 4, o = (e.hw + 4 + l + q * 7) * sd, X = x - tz_ * o, Z = z + tx_ * o; if (!inS(X, Z) || rdAt(X, Z) < l + 1.5 || Math.abs(hAt(X, Z) - y) > 6 || isW(X, Z) || feet.some((f) => Math.hypot(f[0] - X, f[1] - Z) < f[2] + Math.max(w, l) + 1.5)) continue;
        const a = Math.atan2(tz_, tx_), c = Math.cos(a), s = Math.sin(a), p = [[-w, -l], [w, -l], [w, l], [-w, l]].map(([u, v]) => [X + u * c - v * s, Z + u * s + v * c]); p.r = [X, Z, w, l, a]; feet.push([X, Z, Math.hypot(w, l)]); building(p, (1 + Math.round(q * 2.6)) * 3.05 + .4, 4 * w * l, q / .62, lod);
      }
    }
    function building(poly, h, area, sd, lod) {
      let g = 1e9, gt = -1e9; for (const [x, z] of poly) { const y = hAt(clamp(x, 0, CHUNK), clamp(z, 0, CHUNK)); g = Math.min(g, y); gt = Math.max(gt, y); } let y0 = g - 1.5, over = false; const yb = (g + gt) / 2 + .1, r = poly.r;
      // tunnels below and viaducts above the plot: lift the foundation clear of the tube, keep the roof under the deck
      for (const e of decks) { if (dEdge(e, r[0], r[1]) > Math.hypot(r[2], r[3]) + e.hw + 1) continue; const m = e.hw + 1.3; let hit = dEdge(e, r[0], r[1]) < m + Math.min(r[2], r[3]) * (poly.ol ? .3 : .9); for (let i = 0; i < poly.length && !hit; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], c = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4) || 1; for (let j = 0; j < c && !hit; j++) hit = dEdge(e, p[0] + (q[0] - p[0]) * j / c, p[1] + (q[1] - p[1]) * j / c) < m; } if (!hit) continue; let ey = 0, b = 1e9; for (let i = 0; i <= e.n * 5; i += 5) { const d = Math.hypot(e.p[i] - r[0], e.p[i + 2] - r[1]); if (d < b) { b = d; ey = e.p[i + 1]; } } if (e.flag & 4) { if (ey + 5.9 <= y0) continue; if (yb < ey + 6.4) return; y0 = Math.max(y0, ey + 5.9); over = true; } else { const mx = ey - 2.2 - yb; if (mx < 2.8) return; h = Math.min(h, mx); } }
      const fl = Math.max(1, Math.round(h / 3.05)), y1 = yb + h; if (over || (poly.ol && poly.length > 3)) { for (let k = 0; k < poly.length; k++) { const A = poly[k], C = poly[(k + 1) % poly.length]; ow.p(A[0], A[1], C[0], C[1], over ? y0 : y1 - 200, y1); } } else fp.p(r[0], r[1], r[2], r[3], r[4], y1); const kind = area > 1400 ? 2 : fl >= 3 ? 1 : 0, N = poly.length, ds = (k = 1) => { for (let i = 0; i < k; i++) BG.ex.bd.p(sd, fl, kind, 0); }, dr = (k, t) => { for (let i = 0; i < k; i++) BG.ex.bd.p(sd, fl, kind, t); };
      // ensure outward winding
      let ar = 0; for (let i = 0; i < N; i++) { const a = poly[i], b = poly[(i + 1) % N]; ar += a[0] * b[1] - b[0] * a[1]; } if (ar < 0) poly.reverse();
      for (let i = 0; i < N; i++) { const a = poly[i], b = poly[(i + 1) % N], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .2) continue; const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; const q = BG.v(a[0], y0, a[1], nx, 0, nz, 0, y0 - yb); BG.v(b[0], y0, b[1], nx, 0, nz, L, y0 - yb); BG.v(b[0], y1, b[1], nx, 0, nz, L, h); BG.v(a[0], y1, a[1], nx, 0, nz, 0, h); dr(4, 8 * Math.min(4000, Math.round(L * 10))); BG.quad(q, q + 3, q + 2, q + 1);
        // real balconies on apartment fronts
        if (lod === 0 && kind === 1 && L > 9 && hash(i, Math.round(sd * 1e6), 9) < .55) { const nb = L > 17 ? 2 : 1, bw = Math.min(3.4, L / nb - 3); for (let b2 = 0; b2 < nb; b2++) { const t = (b2 + .5) / nb, mx = a[0] + (b[0] - a[0]) * t, mz = a[1] + (b[1] - a[1]) * t, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; for (let f = 1; f < fl; f++) bal(mx + nx * .62, yb + f * 3.05, mz + nz * .62, bw / 2, dx, dz, nx, nz); } } }
      function bal(x, y, z, hw, dx, dz, nx, nz) { const c = (u, v, h) => [x + dx * u * hw + nx * v * .62, y + h, z + dz * u * hw + nz * v * .62]; const f = (A, B2, C, D, a, b, c2) => { const q = BG.v(...A, a, b, c2, 0, 0); BG.v(...B2, a, b, c2, 1, 0); BG.v(...C, a, b, c2, 1, 1); BG.v(...D, a, b, c2, 0, 1); dr(4, 3); BG.quad(q, q + 1, q + 2, q + 3); }; f(c(-1, 1, -.15), c(-1, 1, .95), c(1, 1, .95), c(1, 1, -.15), nx, 0, nz); f(c(1, 1, -.15), c(1, 1, .95), c(1, -1, .95), c(1, -1, -.15), dx, 0, dz); f(c(-1, -1, -.15), c(-1, -1, .95), c(-1, 1, .95), c(-1, 1, -.15), -dx, 0, -dz); f(c(-1, -1, 0), c(-1, 1, 0), c(1, 1, 0), c(1, -1, 0), 0, 1, 0); f(c(-1, 1, -.15), c(-1, -1, -.15), c(1, -1, -.15), c(1, 1, -.15), 0, -1, 0); }
      if (N === 4 && kind < 2 && (fl <= 5 ? sd < .78 : sd < .3) && r[2] > 1.5 && lod < 2) { // hipped clay-tile roof with eaves
        const [x, z, w, l, a] = r, c = Math.cos(a), s = Math.sin(a), ev = .55, W = w + ev, D = l + ev, lg = W >= D, rh = Math.min(W, D) * .42, rl = Math.abs(W - D), q = (u, v, y) => [x + u * c - v * s, y, z + u * s + v * c], e0 = y1 - .05, C = [q(-W, -D, e0), q(W, -D, e0), q(W, D, e0), q(-W, D, e0)], R1 = lg ? q(-rl, 0, e0 + rh) : q(0, -rl, e0 + rh), R2 = lg ? q(rl, 0, e0 + rh) : q(0, rl, e0 + rh);
        const face = (pts) => { const [A, B2, C2] = pts, ux = B2[0] - A[0], uy = B2[1] - A[1], uz = B2[2] - A[2], vx = C2[0] - A[0], vy = C2[1] - A[1], vz = C2[2] - A[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l_ = Math.hypot(nx, ny, nz) || 1, f = ny < 0 ? -1 : 1; nx *= f / l_; ny *= f / l_; nz *= f / l_; const el = Math.hypot(ux, uz) || 1, i0 = BG.nv; for (const p of pts) { const u = ((p[0] - A[0]) * ux + (p[2] - A[2]) * uz) / el, v = Math.hypot(p[0] - A[0] - (ux / el) * u, p[1] - A[1], p[2] - A[2] - (uz / el) * u); BG.v(p[0], p[1], p[2], nx, ny, nz, u, v); } dr(pts.length, 1); for (let i = 1; i < pts.length - 1; i++) f < 0 ? BG.tri(i0, i0 + i + 1, i0 + i) : BG.tri(i0, i0 + i, i0 + i + 1); };
        if (lg) { face([C[0], C[1], R2, R1]); face([C[1], C[2], R2]); face([C[2], C[3], R1, R2]); face([C[3], C[0], R1]); } else { face([C[0], C[1], R1]); face([C[1], C[2], R2, R1]); face([C[2], C[3], R2]); face([C[3], C[0], R1, R2]); }
        const u0 = BG.nv; for (const p of C) { BG.v(p[0], p[1] - .02, p[2], 0, -1, 0, 0, 0); } dr(4, 3); BG.quad(u0, u0 + 1, u0 + 2, u0 + 3);
      } else { const i0 = BG.nv, yr = y1 - (lod === 0 ? .55 : 0); for (const [x, z] of poly) BG.v(x, yr, z, 0, 1, 0, x, z); dr(N, 2); for (const [i, j, k] of ear(poly)) BG.tri(i0 + i, i0 + k, i0 + j);
        if (lod === 0) for (let i = 0; i < N; i++) { const a = poly[i], b = poly[(i + 1) % N], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; const q = BG.v(a[0] + nx * .2, yr, a[1] + nz * .2, nx, 0, nz, 0, 0); BG.v(b[0] + nx * .2, yr, b[1] + nz * .2, nx, 0, nz, L, 0); BG.v(b[0] + nx * .2, y1, b[1] + nz * .2, nx, 0, nz, L, .5); BG.v(a[0] + nx * .2, y1, a[1] + nz * .2, nx, 0, nz, 0, .5); const t = BG.v(a[0], y1, a[1], 0, 1, 0, 0, 0); BG.v(b[0], y1, b[1], 0, 1, 0, 0, 0); BG.v(b[0] + nx * .2, y1, b[1] + nz * .2, 0, 1, 0, 0, 0); BG.v(a[0] + nx * .2, y1, a[1] + nz * .2, 0, 1, 0, 0, 0); dr(8, 3); BG.quad(q, q + 1, q + 2, q + 3); BG.quad(t, t + 3, t + 2, t + 1); } 
        if (lod === 0 && fl > 2 && area > 90) { const [x, z] = r; rbox(x, yr + 1.3, z, 1.8, 1.3, 2.2, Math.cos(r[4]), Math.sin(r[4])); if (sd > .4) for (let q = 0; q < 3; q++) rbox(x + (q - 1) * 2.4, yr + .9, z + 3.6, .8, .07, .5, 1, 0, 4); } }
      function rbox(x, y, z, hx, hy, hz, dx, dz, t = 3) { const px = -dz, pz = dx, V = (a, b, d, nx, ny, nz) => BG.v(x + dx * a * hx + px * d * hz, y + b * hy, z + dz * a * hx + pz * d * hz, nx, ny, nz, 0, 0); const F = (A, B2, C, D, ...n) => { const i = V(...A, ...n); V(...B2, ...n); V(...C, ...n); V(...D, ...n); BG.quad(i, i + 1, i + 2, i + 3); dr(4, t); }; F([1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1], dx, 0, dz); F([-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], -dx, 0, -dz); F([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], px, 0, pz); F([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], -px, 0, -pz); F([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], 0, 1, 0); }
    }
    out.build = BG.out(); if (lod === 0) { out.foot = fp.out(); out.edges = ow.out(); } if (mosques.n) out.mosques = mosques.out();

    // ---------------------------------------------------------------- vegetation  (x,y,z,scale,species,rnd)
    const V = new Buf(Float32Array, 4096), lon0 = (ox - 909312) / 1e6, coast = 0;
    if (lod < 2) {
      const step = lod === 0 ? 9 : 17; for (let gz = 0; gz * step < CHUNK; gz++) for (let gx_ = 0; gx_ * step < CHUNK; gx_++) {
        const ux = Math.round((gx_ * step + ox) / step), uz = Math.round((gz * step + oz) / step), a = hash(ux, uz, 31), x = (gx_ + a) * step, z = (gz + hash(ux, uz, 32)) * step; if (x >= CHUNK || z >= CHUNK) continue; const c = lc(x + (a - .5) * 50, z + (hash(ux, uz, 33) - .5) * 50), q = hash(ux, uz, 34);
        const cl = vnoise((x + ox) / 90, (z + oz) / 90, 5), den = c === 1 ? .55 + cl * .4 : c === 6 ? .05 + cl * .07 : c === 5 ? .03 + cl * .06 : c === 2 ? .012 : c === 9 ? .5 : c === 10 ? .3 : c === 3 ? .1 : c === 4 ? .006 : 0; if (q > den * (lod ? 1.2 : 1)) continue;
        if (rdAt(x, z) < 3.2) continue; let hit = false; for (const f of feet) if (Math.abs(f[0] - x) < f[2] + 1.6 && Math.abs(f[1] - z) < f[2] + 1.6) { hit = true; break; } if (hit) continue; const y = hAt(x, z); if (y < .6) continue; const r = hash(ux, uz, 35), alt = y;
        let sp, sc; if (c === 1) { const con = smooth(500, 1300, alt) * .75 + .15; if (r < con) { sp = alt > 1000 ? (r * 7 % 1 < .5 ? 0 : 1) : 1; sc = 9 + hash(ux, uz, 36) * 10; } else { sp = 2 + Math.floor(hash(ux, uz, 37) * 3); sc = 6 + hash(ux, uz, 36) * 7; } } else if (c === 6 || c === 5) { sp = r < .16 ? 7 : 2 + Math.floor(r * 17) % 3; sc = r < .16 ? 1.1 + r * 3 : 2.2 + r * 3.4; } else if (c === 9) { sp = 4; sc = 3.4 + r * 1.2; } else { sp = [2, 3, 4, 6, 1][Math.floor(r * 5)]; sc = 5 + hash(ux, uz, 36) * 5; }
        V.p(x, y - .1, z, sc * (lod ? 1.15 : 1), sp, hash(ux, uz, 38)); if (lod === 0 && rdAt(x, z) < 26 && sp !== 7) colliders.p(x, z, .12 + sc * .018, y + Math.min(7.5, sc * .6));
      }
      // roadside avenue trees in towns
      if (lod === 0) for (const e of own) if (urban > .3 && e.cls >= 2 && e.cls <= 6 && !(e.flag & 6)) for (let d = 9; d < e.L - 6; d += 15) for (const sd of [-1, 1]) { const q = hash(Math.round(e.p[0] + ox + d * 3), Math.round(e.p[2] + oz), 50 + sd); if (q > .28) continue; const [x, y, z, tx_, tz_] = along(e.p, e.n, d), o = (e.hw + (e.cls <= 4 ? 1.9 : 1.2)) * sd, X = x - tz_ * o, Z = z + tx_ * o; if (!inS(X, Z) || clr(X, Z) < .7 || feet.some((f) => Math.hypot(f[0] - X, f[1] - Z) < f[2] * .8 + .8)) continue; V.p(X, y + .05, Z, 4 + q * 12, 2 + Math.floor(q * 90) % 3, q / .28); colliders.p(X, Z, .2, y + 4); }
      // open-field grass tufts near roads
    }
    out.trees = V.out(); out.lamps = lamps.out(); out.posts = lod === 0 ? posts.out() : null; if (signs.length) out.signs = signs;
    // ---------------------------------------------------------------- real-world points
    if (B && lod < 2) { const L = B.pgrid.get((cx % 16) + (cz % 16) * 16) || [], P = []; for (const i of L) { const x = B.pts.x[i] + tx * TILE - ox, z = B.pts.z[i] + tz * TILE - oz, t = B.pts.t[i]; let near_ = null, bd = t === 1 ? 45 : t === 6 ? 90 : 60; for (const e of near) { if (e.flag & 6) continue; for (let q = 0; q < e.n; q++) { const a = q * 5, ux = e.p[a + 5] - e.p[a], uz = e.p[a + 7] - e.p[a + 2], l2 = ux * ux + uz * uz || 1, s = clamp(((x - e.p[a]) * ux + (z - e.p[a + 2]) * uz) / l2, 0, 1), X = e.p[a] + ux * s, Z = e.p[a + 2] + uz * s, D = Math.hypot(x - X, z - Z) + (t === 6 && e.cls > 6 ? 40 : 0); if (D < bd) { bd = D; const l = Math.sqrt(l2), sd = (x - X) * -uz + (z - Z) * ux > 0 ? 1 : -1; near_ = { x: X, y: e.p[a + 1] + (e.p[a + 6] - e.p[a + 1]) * s, z: Z, tx: ux / l, tz: uz / l, hw: e.hw, cls: e.cls, sd }; } } } if (near_ || t === 2 || t === 3) P.push({ t, x, y: hAt(x, z), z, r: near_ }); } if (P.length) out.pts = P; }
    // signals: one head per approach of the junction nearest to each real traffic-signal point
    if (out.pts && lod === 0) { const S = new Map(); for (const p of out.pts) if (p.t === 1) { let b = null, bd = 60; for (const e of near) if (e.cls <= 7 && !(e.flag & 6)) for (const end of [0, 1]) { if ((end ? e.c1 : e.c0) < 3) continue; const a = end ? e.n * 5 : 0, d = Math.hypot(e.p[a] - p.x, e.p[a + 2] - p.z); if (d < bd) { bd = d; b = [e.p[a], e.p[a + 1], e.p[a + 2]]; } } if (b) S.set(Math.round(b[0] + ox) + '_' + Math.round(b[2] + oz), b); }
      const sig = []; for (const [k, j] of S) for (const e of near) for (const end of [0, 1]) { const a = end ? e.n * 5 : 0; if (Math.hypot(e.p[a] - j[0], e.p[a + 2] - j[2]) > 1 || e.cls > 7) continue; if (e.sp.oneway && !end) continue; const sg = end ? 1 : -1, d = (end ? e.j1 : e.j0) + 3, q = along(e.p, e.n, end ? Math.max(0, e.L - d) : Math.min(e.L, d)), dx = q[3] * sg, dz = q[4] * sg; if (clr(q[0] - dz * (e.hw + .8), q[2] + dx * (e.hw + .8)) < .15) continue; sig.push({ x: q[0] - dz * (e.hw + .8), y: q[1], z: q[2] + dx * (e.hw + .8), dx, dz, jx: Math.round(j[0] + ox), jz: Math.round(j[2] + oz), hw: e.hw }); colliders.p(q[0] - dz * (e.hw + .8), q[2] + dx * (e.hw + .8), .15, q[1] + 4); } if (sig.length) out.signals = sig; }
    out.struct = SG.out(); if (lod === 0) out.coll = colliders.out(); out.urban = urban; out.prov = me?.t ? me.t.prov[Math.min(7, ((oz - tz * TILE) / 1024) | 0) * 8 + Math.min(7, ((ox - tx * TILE) / 1024) | 0)] : 0;
    return out;
  }
  // 8 km far terrain tile at 128/256 m
  async far(tx, tz, step) {
    const T = await this.tiles(tx * TILE, tz * TILE, tx * TILE + TILE, tz * TILE + TILE), t = T.get(tx + '_' + tz)?.t; if (!t) return null; const n = 64 / step + 1, p = new Float32Array(n * n * 3), c = new Uint8Array(n * n * 4), N = new Int8Array(n * n * 4), ix = [];
    const h = (i, k) => Math.max(0, t.h[clamp(k, 0, 64) * 65 + clamp(i, 0, 64)]);
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const o = k * n + i, a = i * step, b = k * step; p[o * 3] = a * 128; p[o * 3 + 1] = h(a, b); p[o * 3 + 2] = b * 128; const nx = h(a - 1, b) - h(a + 1, b), nz = h(a, b - 1) - h(a, b + 1), l = Math.hypot(nx, 256, nz); N[o * 4] = (nx / l) * 127; N[o * 4 + 1] = (256 / l) * 127; N[o * 4 + 2] = (nz / l) * 127; c[o * 4] = t.lc[Math.min(127, b * 2) * 128 + Math.min(127, a * 2)]; }
    for (let k = 0; k < n - 1; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i; ix.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); }
    return { tx, tz, pos: p, nrm: N, lc: c, lcm: t.lc.slice(), idx: Uint16Array.from(ix) };
  }
  // local road network for traffic + last-mile routing: links between junction nodes
  async net(x, z, R) {
    const T = await this.tiles(x - R, z - R, x + R, z + R), links = [], nodes = new Map();
    for (const { tx, tz, r } of T.values()) { if (!r) continue; const bx = tx * TILE, bz = tz * TILE, key = (i) => (r.kx[i] + tx * 40960) + '_' + (r.kz[i] + tz * 40960);
      const seen = new Set(), c = (v) => clamp(Math.floor(v / GW), 0, GC - 1); for (let cz = c(z - R - bz); cz <= c(z + R - bz); cz++) for (let cx = c(x - R - bx); cx <= c(x + R - bx); cx++) for (let q = r.cell0[cz * GC + cx]; q < r.cell0[cz * GC + cx + 1]; q++) seen.add(r.es[r.cellE[q]]);
      for (const s of seen) { let st = r.off[s]; for (let i = st + 1; i < r.off[s + 1]; i++) { if (i < r.off[s + 1] - 1 && !(r.jc[i] >= 3)) continue; const P = []; for (let k = st; k < i; k++) { const e = Mesher.spline(r, s, k, bx, bz, true); for (let q = k === st ? 0 : 1; q <= e.n; q++) P.push(e.p[q * 5], e.p[q * 5 + 1], e.p[q * 5 + 2]); }
        // Float32 cannot hold absolute coordinates precisely: rebase to the query centre
        const a = key(st), b = key(i), pts = new Float64Array(P); links.push({ a, b, pts, cls: r.cls[s], flag: r.flag[s], spd: r.spd[s], name: r.names[r.name[s]] || '', ja: r.jc[st], jb: r.jc[i] }); nodes.set(a, 1); nodes.set(b, 1); st = i; } } }
    return { links, x, z, R };
  }
  async height(x, z) { const T = await this.tiles(x - 300, z - 300, x + 300, z + 300); return Mesher.patch(T, x - 1, z - 1, x + 1, z + 1)(x, z); }
}
// simple ear clipping (footprints have < 60 vertices)
function ear(p) { const n = p.length, V = [...Array(n).keys()], o = []; let g = 0; const A = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); while (V.length > 3 && g++ < 400) { let ok = false; for (let i = 0; i < V.length; i++) { const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length]; if (A(p[a], p[b], p[c]) <= 0) continue; let ins = false; for (const q of V) if (q !== a && q !== b && q !== c && A(p[a], p[b], p[q]) >= 0 && A(p[b], p[c], p[q]) >= 0 && A(p[c], p[a], p[q]) >= 0) { ins = true; break; } if (ins) continue; o.push([a, b, c]); V.splice(i, 1); ok = true; break; } if (!ok) break; } if (V.length === 3) o.push([V[0], V[1], V[2]]); return o; }
export function transferables(o, s = new Set()) { for (const k in o) { const v = o[k]; if (ArrayBuffer.isView(v)) s.add(v.buffer); else if (v && typeof v === 'object') transferables(v, s); } return [...s]; }
