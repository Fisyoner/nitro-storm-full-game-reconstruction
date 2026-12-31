// Half-metre navigation grid: movement collision, line of sight and A*. No rendering dependencies.
import { ROOMS, DOORS, PROPS, DIMS, DOOR_W, roomAt } from './layout.js';
export const C = 0.25, OX = -1, OZ = -1, W = 150 * 4, D = 72 * 4;
const ix = (x) => Math.floor((x - OX) / C), iz = (z) => Math.floor((z - OZ) / C);
export const PROPSCALE = { steel_frame_shelves_01: 0.1 };
export function propBox([m, dx, dz, r = 0, y = 0, s = 1], room) {
  const b = DIMS[m], k = s * (PROPSCALE[m] || 1), a = r * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); let x0 = 9e9, x1 = -9e9, z0 = 9e9, z1 = -9e9;
  for (const px of [b[0], b[3]]) for (const pz of [b[2], b[5]]) { const X = (px * c + pz * n) * k, Z = (-px * n + pz * c) * k; x0 = Math.min(x0, X); x1 = Math.max(x1, X); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z); }
  const R = ROOMS[room]; return { x0: R.x + dx + x0, x1: R.x + dx + x1, z0: R.z + dz + z0, z1: R.z + dz + z1, h: (b[4]) * k + y };
}
export class Nav {
  constructor() {
    this.solid = new Uint8Array(W * D).fill(1); this.tall = new Uint8Array(W * D).fill(1); this.door = new Int16Array(W * D).fill(-1); this.open = DOORS.map(() => false);
    const T = 0.13;
    for (const r of Object.values(ROOMS)) this.each(r.x + T, r.z + T, r.x + r.w - T, r.z + r.d - T, (i) => { this.solid[i] = 0; this.tall[i] = 0; });
    DOORS.forEach((d, k) => { const h = DOOR_W / 2, [x0, x1, z0, z1] = d.axis === 'x' ? [d.x - h, d.x + h, d.z - 0.3, d.z + 0.3] : [d.x - 0.3, d.x + 0.3, d.z - h, d.z + h]; this.each(x0, z0, x1, z1, (i) => { this.solid[i] = 0; this.tall[i] = 0; this.door[i] = k; }); });
    for (const [room, list] of Object.entries(PROPS)) for (const p of list) { if (p[6]) continue; const b = propBox(p, room); this.each(b.x0, b.z0, b.x1, b.z1, (i) => { if (this.door[i] < 0) { this.solid[i] = 1; if (b.h > 1.7) this.tall[i] = 1; } }); }
    // clearance: walkable centres for a 0.3 m radius body
    this.walk = new Uint8Array(W * D);
    for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) { let ok = 1; for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1; b++) if (this.solid[(z + a) * W + x + b]) { ok = 0; break; } this.walk[z * W + x] = ok; }
  }
  each(x0, z0, x1, z1, f) { for (let z = Math.max(0, iz(z0 + C / 2)); z <= iz(z1 - C / 2); z++) for (let x = Math.max(0, ix(x0 + C / 2)); x <= ix(x1 - C / 2); x++) f(z * W + x); }
  blocked(x, z) { const i = iz(z) * W + ix(x); return !(i >= 0 && i < W * D) || this.solid[i] === 1 || (this.door[i] >= 0 && !this.open[this.door[i]]); }
  // circle-vs-grid movement with wall sliding
  hit(x, z, r) { for (let a = 0; a < 8; a++) if (this.blocked(x + Math.cos(a * Math.PI / 4) * r, z + Math.sin(a * Math.PI / 4) * r)) return true; return false; }
  move(p, dx, dz, r = 0.28) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1)); dx /= n; dz /= n; const l = Math.hypot(dx, dz); let moved = false; if (l < 1e-6) return false;
    for (let i = 0; i < n; i++) {
      const stuck = this.hit(p.x, p.z, r), free = (x, z) => (stuck ? !this.blocked(x, z) : !this.hit(x, z, r)), x0 = p.x, z0 = p.z;
      if (free(p.x + dx, p.z + dz)) { p.x += dx; p.z += dz; } else { if (free(p.x + dx, p.z)) p.x += dx; if (free(p.x, p.z + dz)) p.z += dz; }
      if (Math.hypot(p.x - x0, p.z - z0) < l * 0.3) { // snagged on a corner: slide toward whichever side opens up ahead
        let best = 0; for (let k = 0.1; k < 0.5 && !best; k += 0.1) for (const s of [1, -1]) if (!this.hit(p.x + dx / l * 0.25 - dz / l * s * k, p.z + dz / l * 0.25 + dx / l * s * k, r)) { best = s; break; }
        if (best) { const nx = p.x - dz * best, nz = p.z + dx * best; if (!this.blocked(nx, nz) && (stuck || !this.hit(nx, nz, r * 0.9))) { p.x = nx; p.z = nz; } }
      }
      if (p.x !== x0 || p.z !== z0) moved = true;
    }
    return moved;
  }
  los(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.2); for (let i = 1; i < n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, k = iz(z) * W + ix(x); if (this.tall[k] || (this.door[k] >= 0 && !this.open[this.door[k]])) return false; } return true; }
  near(x, z) { const cx = ix(x), cz = iz(z); if (this.walk[cz * W + cx]) return cz * W + cx; for (let r = 1; r < 10; r++) { let best = -1, bd = 1e9; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const i = (cz + a) * W + cx + b; if (i > 0 && i < W * D && this.walk[i] && roomAt(OX + (cx + b + 0.5) * C, OZ + (cz + a + 0.5) * C) === (roomAt(x, z) ?? undefined)) { const d = a * a + b * b; if (d < bd) { bd = d; best = i; } } } if (best >= 0) return best; } return -1; }
  // pass(doorIndex) -> may the walker go through this closed door?
  path(ax, az, bx, bz, pass = () => false) {
    const s = this.near(ax, az), g = this.near(bx, bz); if (s < 0 || g < 0) return null; if (s === g) return [[bx, bz]];
    this.G ??= new Float32Array(W * D); this.F ??= new Int32Array(W * D); this.V ??= new Uint32Array(W * D); this.tick = (this.tick || 0) + 1; const { G, F, V, tick } = this, gx = g % W, gz = (g / W) | 0;
    const heap = [], push = (i, f) => { let k = heap.push([f, i]) - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (;;) { let c = k * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[k][0] <= heap[c][0]) break; [heap[k], heap[c]] = [heap[c], heap[k]]; k = c; } } return t[1]; };
    const h = (i) => { const dx = Math.abs(i % W - gx), dz = Math.abs(((i / W) | 0) - gz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    G[s] = 0; F[s] = -1; V[s] = tick; push(s, h(s)); const done = (this.Q ??= new Uint32Array(W * D)); let n = 0;
    while (heap.length && n++ < 90000) {
      const i = pop(); if (done[i] === tick) continue; done[i] = tick; if (i === g) break;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const j = i + a * W + b; if (!this.walk[j] || (a && b && (!this.walk[i + a * W] || !this.walk[i + b]))) continue; const dr = this.door[j]; if (dr >= 0 && !this.open[dr] && !pass(dr)) continue; const c = G[i] + (a && b ? 1.414 : 1); if (V[j] !== tick || c < G[j]) { V[j] = tick; G[j] = c; F[j] = i; push(j, c + h(j)); } }
    }
    if (done[g] !== tick) return null; const cells = []; for (let i = g; i >= 0; i = F[i]) cells.push(i); cells.reverse();
    const P = cells.map((i) => [OX + (i % W + 0.5) * C, OZ + (((i / W) | 0) + 0.5) * C]), out = this.walk[iz(az) * W + ix(ax)] ? [] : [P[0]]; let k = 0; // string-pull
    while (k < P.length - 1) { let j = Math.min(P.length - 1, k + 40); while (j > k + 1 && !this.clear(P[k], P[j])) j--; out.push(P[j]); k = j; } return out;
  }
  clear(a, b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 0.12); for (let i = 1; i <= n; i++) { const k = iz(a[1] + (b[1] - a[1]) * i / n) * W + ix(a[0] + (b[0] - a[0]) * i / n); if (!this.walk[k] || (this.door[k] >= 0 && !this.open[this.door[k]])) return false; } return true; }
}
