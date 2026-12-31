// Reader for the CC0 MakeHuman data (base mesh, body shapes, fitted parts) used by build-heads.mjs.
import fs from 'node:fs'; import zlib from 'node:zlib';
const TY = { Uint32Array, Uint8Array, Float32Array, Uint16Array, Int16Array };
export const pack = (f) => {
  const d = zlib.gunzipSync(fs.readFileSync(f)), n = d.readUInt32LE(4), j = JSON.parse(d.subarray(8, 8 + n)), o = 8 + n, a = {};
  for (const x of j.arrays) { const A = TY[x.type], b = new Uint8Array(x.length * A.BYTES_PER_ELEMENT); b.set(d.subarray(o + x.offset, o + x.offset + b.length)); a[x.name] = new A(b.buffer); }
  return { meta: j.meta, ...a };
};
export class Human {
  constructor(dir) {
    this.dir = dir; this.base = pack(dir + '/base.pack'); this.t = pack(dir + '/targets.pack'); this.x = pack(dir + '/web/targets/expression-units.pack');
  }
  target(name) { // sparse offsets of one shape: [index, dx, dy, dz]
    const p = this.t.meta.targets[name] ? this.t : this.x, m = p.meta.targets[name]; if (!m) throw new Error('no shape ' + name);
    const [o, n, k] = m, out = []; let id = 0; const ac = [0, 0, 0], ax = ['x', 'y', 'z'];
    for (let i = o; i < o + n; i++) { ax.forEach((c, q) => { ac[q] = ((ac[q] + (p[c + 'lo'][i] | (p[c + 'hi'][i] << 8))) << 16) >> 16; }); id += p.idx[i]; out.push([id & 65535, ac[0] * k, ac[1] * k, ac[2] * k]); }
    return out;
  }
  add(P, name, w) { if (w) for (const [i, x, y, z] of this.target(name)) { P[i * 3] += x * w; P[i * 3 + 1] += y * w; P[i * 3 + 2] += z * w; } return P; }
  // age 0 = 25 years, 1 = 90 years; race: {caucasian, asian, african}; shape: fine shapes by name
  body({ sex = 'male', age = 0.2, race = { caucasian: 1 }, muscle = 0.6, weight = 0.5, shape = {} }) {
    const P = this.base.positions.slice();
    for (const [a, wa] of [['young', 1 - age], ['old', age]]) {
      for (const [r, wr] of Object.entries(race)) this.add(P, `macrodetails/${r}-${sex}-${a}`, wa * wr);
      const tri = (v, l, m, h) => (v < 0.5 ? [[l, 1 - v * 2], [m, v * 2]] : [[m, 2 - v * 2], [h, v * 2 - 1]]);
      for (const [mu, wm] of tri(muscle, 'minmuscle', 'averagemuscle', 'maxmuscle')) for (const [we, ww] of tri(weight, 'minweight', 'averageweight', 'maxweight')) { const n = `macrodetails/universal-${sex}-${a}-${mu}-${we}`; if (this.t.meta.targets[n]) this.add(P, n, wa * wm * ww); }
    }
    for (const [n, w] of Object.entries(shape)) this.add(P, n, w);
    return P;
  }
  // a fitted part (hair, eyes, teeth...) placed on a body
  part(file, P) {
    const p = pack(`${this.dir}/proxies/${file}.pack`), n = p.meta.vertexCount, V = new Float32Array(n * 3), sc = p.meta.scale.map((s, a) => (s ? Math.abs(P[s[0] * 3 + a] - P[s[1] * 3 + a]) / s[2] : 1));
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { let v = p.offsets[i * 3 + a] * sc[a]; for (let k = 0; k < 3; k++) v += P[p.refs[i * 3 + k] * 3 + a] * p.weights[i * 3 + k]; V[i * 3 + a] = v; }
    const F = []; let o = 0; for (const s of p.faceSizes) { F.push({ v: [...p.faceVerts.subarray(o, o + s)], u: [...p.faceUVs.subarray(o, o + s)] }); o += s; }
    return { V, F, uv: p.uvs, meta: p.meta };
  }
}
