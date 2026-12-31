// Optimises rigged characters and packs all motion clips into a skeleton-neutral library.
// usage: node tools/build-chars.mjs <rigDir> <clipDir>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import * as T from 'three';
import sharp from 'sharp';
import fs from 'node:fs';
await MeshoptSimplifier.ready;
const [, , rigDir, clipDir] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const CHARS = { deniz: '25', kaya: '19', sorel: '21', vorn: '23', colleague: '27', tenant: '30', skein: '29' };
await Promise.all(Object.entries(CHARS).map(async ([name, f]) => {
  const doc = await io.read(`${rigDir}/${f}.glb`);
  doc.getRoot().listAnimations().forEach((a) => a.dispose());
  await doc.transform(dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.62, error: 0.004 }), prune({ keepLeaves: true }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 84 }));
  await io.write(`public/assets/chars/${name}.glb`, doc);
  if (name === 'kaya') { // security uniform: same garment repainted to black/graphite
    for (const m of doc.getRoot().listMaterials()) {
      const t = m.getBaseColorTexture(); const img = sharp(Buffer.from(t.getImage()));
      const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
      for (let i = 0; i < data.length; i += info.channels) {
        const l = (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255; const v = 14 + Math.pow(l, 1.4) * 74;
        data[i] = v * 0.94; data[i + 1] = v; data[i + 2] = v * 1.05;
      }
      t.setImage(new Uint8Array(await sharp(data, { raw: info }).webp({ quality: 84 }).toBuffer()));
    }
    await io.write('public/assets/chars/guard.glb', doc);
  }
  console.log(name, Math.round(fs.statSync(`public/assets/chars/${name}.glb`).size / 1024), 'KB');
}));
const BONES = ['Pelvis', 'Spine01', 'Spine02', 'Chest', 'Neck', 'Head', 'LeftClavicle', 'LeftUpperArm', 'LeftLowerArm', 'LeftHand', 'RightClavicle', 'RightUpperArm', 'RightLowerArm', 'RightHand', 'LeftUpperLeg', 'LeftLowerLeg', 'LeftFoot', 'LeftToes', 'RightUpperLeg', 'RightLowerLeg', 'RightFoot', 'RightToes'];
const FPS = 20, lib = { bones: BONES, fps: FPS, clips: {} }, chunks = []; let off = 0;
const LOCO = /walk|jog|run|sprint|shamble|crawl/;
for (const file of fs.readdirSync(clipDir).filter((f) => f.endsWith('.glb')).sort()) {
  const doc = await io.read(`${clipDir}/${file}`), root = doc.getRoot(), anim = root.listAnimations()[0], name = file.slice(0, -4);
  const nodes = root.listNodes(), objs = new Map(nodes.map((n) => { const o = new T.Object3D(); o.name = n.getName(); o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); o.scale.fromArray(n.getScale()); return [n, o]; }));
  nodes.forEach((n) => n.listChildren().forEach((c) => objs.get(n).add(objs.get(c))));
  const top = new T.Object3D(); objs.forEach((o) => { if (!o.parent) top.add(o); }); top.updateMatrixWorld(true);
  const by = Object.fromEntries([...objs.values()].map((o) => [o.name, o]));
  const rest = BONES.map((b) => by[b].getWorldQuaternion(new T.Quaternion()).invert()), restP = by.Pelvis.getWorldPosition(new T.Vector3());
  let dur = 0; const tr = anim.listChannels().map((c) => { const s = c.getSampler(), t = s.getInput().getArray(), v = s.getOutput().getArray(), p = c.getTargetPath(); dur = Math.max(dur, t[t.length - 1]); return { o: objs.get(c.getTargetNode()), p, i: p === 'rotation' ? new T.QuaternionLinearInterpolant(t, v, 4) : new T.LinearInterpolant(t, v, 3) }; });
  const N = Math.max(2, Math.round(dur * FPS) + 1), q = new T.Quaternion(), pos = [], rot = new Int16Array(N * BONES.length * 4);
  for (let f = 0; f < N; f++) {
    const time = Math.min(dur, (f / (N - 1)) * dur);
    for (const c of tr) { const r = c.i.evaluate(time); (c.p === 'rotation' ? c.o.quaternion : c.p === 'scale' ? c.o.scale : c.o.position).fromArray(r); }
    top.updateMatrixWorld(true);
    BONES.forEach((b, k) => { by[b].getWorldQuaternion(q).multiply(rest[k]).normalize(); rot.set([q.x, q.y, q.z, q.w].map((x) => Math.round(x * 32767)), (f * BONES.length + k) * 4); });
    pos.push(by.Pelvis.getWorldPosition(new T.Vector3()).sub(restP).divideScalar(restP.y));
  }
  const drift = pos[N - 1].clone().sub(pos[0]);
  if (LOCO.test(name)) pos.forEach((p, f) => { p.x -= drift.x * f / (N - 1) + pos[0].x * 0; p.z -= drift.z * f / (N - 1); });
  const P = new Float32Array(pos.flatMap((p) => [p.x, p.y, p.z]));
  lib.clips[name] = { n: N, dur, pos: off, rot: off + P.byteLength, drift: +drift.length().toFixed(3) };
  chunks.push(Buffer.from(P.buffer), Buffer.from(rot.buffer)); off += P.byteLength + rot.byteLength;
}
fs.writeFileSync('public/assets/chars/motion.bin', Buffer.concat(chunks)); fs.writeFileSync('public/assets/chars/motion.json', JSON.stringify(lib));
console.log(Object.entries(lib.clips).map(([k, c]) => `${k}:${c.dur.toFixed(2)}s drift ${c.drift}`).join(' | '), Math.round(off / 1024), 'KB');
