// Nationwide A* over the contracted OSM graph + last-mile links from the full-detail tiles.
const KMH = [120, 100, 80, 65, 50, 40, 35, 20, 15];
class Heap { constructor() { this.k = []; this.v = []; } get size() { return this.k.length; } push(k, v) { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v); while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; } pop() { const K = this.k, V = this.v, r = V[0], k = K.pop(), v = V.pop(), n = K.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; } return r; } }
export class Router {
  constructor(g) { this.g = g; const o = new Uint32Array(g.nn + 1); for (let e = 0; e < g.ne; e++) { o[g.a[e] + 1]++; o[g.b[e] + 1]++; } for (let i = 0; i < g.nn; i++) o[i + 1] += o[i]; const q = o.slice(), A = new Int32Array(g.ne * 2); for (let e = 0; e < g.ne; e++) { A[q[g.a[e]]++] = e + 1; A[q[g.b[e]]++] = -(e + 1); } this.o = o; this.A = A; this.key = new Map(); for (let i = 0; i < g.nn; i++) this.key.set(g.kx[i] * 16777216 + g.kz[i], i); }
  mapData() { // polylines for the map, motorway..primary first
    const g = this.g, L = [[], [], [], [], []]; for (let e = 0; e < g.ne; e++) { const c = g.cls[e]; if (c > 4) continue; const p = [Math.round(g.kx[g.a[e]] / 5), Math.round(g.kz[g.a[e]] / 5)]; for (let k = g.off[e]; k < g.off[e + 1]; k++) p.push(g.px[k], g.pz[k]); p.push(Math.round(g.kx[g.b[e]] / 5), Math.round(g.kz[g.b[e]] / 5)); L[c].push(p); }
    return L.map((l) => { let n = 0; for (const p of l) n += p.length + 1; const a = new Int32Array(n); let o = 0; for (const p of l) { a[o++] = p.length / 2; a.set(p, o); o += p.length; } return a; });
  }
  async local(x, z, M) { // dijkstra-ready local links around a point
    for (const R of [700, 1800, 4500]) { const n = await M.net(x, z, R); if (n.links.length > 2) { let best = null, bd = 1e9; n.links.forEach((l, i) => { const P = l.pts; for (let k = 0; k < P.length - 3; k += 3) { const ux = P[k + 3] - P[k], uz = P[k + 5] - P[k + 2], t = Math.max(0, Math.min(1, ((x - P[k]) * ux + (z - P[k + 2]) * uz) / (ux * ux + uz * uz || 1))), d = Math.hypot(P[k] + ux * t - x, P[k + 2] + uz * t - z); if (d < bd) { bd = d; best = { i, k, t, x: P[k] + ux * t, z: P[k + 2] + uz * t }; } } }); if (best && n.links.some((l) => this.key.has(this.nk(l.a)) || this.key.has(this.nk(l.b)))) return { n, best, bd }; } } return null;
  }
  nk(s) { const i = s.indexOf('_'); return +s.slice(0, i) * 16777216 + +s.slice(i + 1); }
  async route(a, b, opt = {}, M) {
    const g = this.g, A = await this.local(a[0], a[1], M), B = await this.local(b[0], b[1], M); if (!A || !B) return null;
    // merged graph: numeric ids for national nodes, extra ids for local nodes
    const ex = new Map(), pos = [], adj = new Map(); let nx = g.nn; const id = (s, x, z) => { const k = this.key.get(this.nk(s)); if (k !== undefined) return k; let i = ex.get(s); if (i === undefined) { i = nx++; ex.set(s, i); pos.push([x, z]); } return i; };
    const add = (u, v, w, geo, l) => { let q = adj.get(u); if (!q) adj.set(u, (q = [])); q.push({ v, w, geo, l }); };
    const S = nx++; pos.push(a); const D = nx++; pos.push(b);
    const len = (P) => { let d = 0; for (let k = 3; k < P.length; k += 3) d += Math.hypot(P[k] - P[k - 3], P[k + 2] - P[k - 1]); return d; }, rev = (P) => { const r = new Float64Array(P.length); for (let k = 0; k < P.length; k += 3) { const q = P.length - 3 - k; r[k] = P[q]; r[k + 1] = P[q + 1]; r[k + 2] = P[q + 2]; } return r; };
    for (const [Q, st] of [[A, 1], [B, 0]]) Q.n.links.forEach((l, i) => {
      const P = l.pts, u = id(l.a, P[0], P[2]), v = id(l.b, P[P.length - 3], P[P.length - 1]), w = len(P) / (KMH[l.cls] / 3.6), ow = l.flag & 1; add(u, v, w, P, l); if (!ow) add(v, u, w, rev(P), l); if (i !== Q.best.i) return;
      const k = Q.best.k, m = [Q.best.x, P[k + 1], Q.best.z], h = Float64Array.from([...P.slice(0, k + 3), ...m]), t = Float64Array.from([...m, ...P.slice(k + 3)]), sp = KMH[l.cls] / 3.6;
      if (st) { add(S, v, len(t) / sp, t, l); add(S, u, len(h) / sp * (ow ? 6 : 1), rev(h), l); } else { add(u, D, len(h) / sp, h, l); add(v, D, len(t) / sp * (ow ? 6 : 1), rev(t), l); if (A.best.i === i && A.n.links[i]?.a === l.a && A.n.links[i]?.b === l.b) add(S, D, Math.hypot(a[0] - b[0], a[1] - b[1]) / sp, Float64Array.from([A.best.x, 0, A.best.z, Q.best.x, 0, Q.best.z]), l); }
    });
    const N = nx, dist = new Float64Array(N).fill(Infinity), pv = new Int32Array(N).fill(-1), pe = new Array(0), pi = new Map(), H = new Heap(), px = (i) => (i < g.nn ? g.kx[i] / 5 : pos[i - g.nn][0]), pz = (i) => (i < g.nn ? g.kz[i] / 5 : pos[i - g.nn][1]), hh = (i) => Math.hypot(px(i) - b[0], pz(i) - b[1]) / 36.2, done = new Uint8Array(N), ed = new Int32Array(N);
    dist[S] = 0; H.push(hh(S), S); let it = 0;
    while (H.size) { const u = H.pop(); if (done[u]) continue; done[u] = 1; it++; if (u === D) break; const d0 = dist[u];
      if (u < g.nn) for (let q = this.o[u]; q < this.o[u + 1]; q++) { const e = this.A[q], k = Math.abs(e) - 1, f = e > 0; if (!f && g.flag[k] & 1) continue; if (opt.noMotorway && g.cls[k] === 0) continue; const v = f ? g.b[k] : g.a[k], w = d0 + g.len[k] / (Math.min(KMH[g.cls[k]], (g.spd[k] || 90) * 1.05) / 3.6) + 1.5; if (w < dist[v]) { dist[v] = w; pv[v] = u; ed[v] = e; H.push(w + hh(v), v); } }
      const L = adj.get(u); if (L) L.forEach((e, i) => { const w = d0 + e.w + 2; if (w < dist[e.v]) { dist[e.v] = w; pv[e.v] = u; ed[e.v] = 0; pi.set(e.v, e); H.push(w + hh(e.v), e.v); } }); }
    if (!done[D]) return null; const path = []; for (let v = D; v !== S; v = pv[v]) path.push(v); path.reverse();
    const pts = [], steps = []; let total = 0, secs = dist[D]; const push = (x, z) => { const n = pts.length; if (n && Math.hypot(pts[n - 2] - x, pts[n - 1] - z) < .5) return; if (n) total += Math.hypot(pts[n - 2] - x, pts[n - 1] - z); pts.push(x, z); };
    for (const v of path) { const e = ed[v]; let nm, cls, lk; const at = total, i0 = pts.length; if (!e) { const q = pi.get(v); for (let k = 0; k < q.geo.length; k += 3) push(q.geo[k], q.geo[k + 2]); nm = q.l.name; cls = q.l.cls; lk = q.l.flag & 8; } else { const k = Math.abs(e) - 1, f = e > 0, u = f ? g.a[k] : g.b[k]; push(px(u), pz(u)); if (f) for (let i = g.off[k]; i < g.off[k + 1]; i++) push(g.px[i], g.pz[i]); else for (let i = g.off[k + 1] - 1; i >= g.off[k]; i--) push(g.px[i], g.pz[i]); push(px(v), pz(v)); nm = g.names[g.name[k]]; cls = g.cls[k]; lk = g.flag[k] & 2; } steps.push({ at, i: i0, name: nm || '', cls, link: !!lk, deg: v < g.nn ? this.o[v + 1] - this.o[v] : adj.get(v)?.length || 0 }); }
    return { pts: Float64Array.from(pts), steps, dist: total, time: secs, explored: it };
  }
}
