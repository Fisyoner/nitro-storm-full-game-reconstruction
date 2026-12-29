// anims.mjs <rig.glb> <animDir> <out.glb> : one shared motion library (rotations + hip travel) for every character bound to the same skeleton.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, resample, dedup, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { EXTMeshoptCompression } from '@gltf-transform/extensions';
import { readdirSync } from 'fs';
const [rig, dir, out] = process.argv.slice(2);
const CLIP = { human_000092: 'idle', human_000093: 'idle2', human_000260: 'walk', human_000050: 'sad', human_000041: 'point', human_000226: 'run', human_000150: 'downed', human_000085: 'sit', human_000069: 'limp', human_000143: 'gaze', human_000177: 'valve', human_000151: 'help', human_000086: 'tiptoe', human_000012: 'sway', human_000187: 'stalk', human_000147: 'sleep', human_000158: 'float', human_000054: 'fall', human_000183: 'lookwalk', human_000082: 'stagger', human_000101: 'kneel', human_000122: 'read', human_000045: 'lookback', human_000178: 'press' };
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(rig), root = doc.getRoot(), buf = root.listBuffers()[0], nodes = new Map(root.listNodes().map((n) => [n.getName(), n]));
for (const n of root.listNodes()) { n.setMesh(null); n.setSkin(null); } for (const k of ['listMeshes', 'listSkins', 'listMaterials', 'listTextures']) root[k]().forEach((x) => x.dispose());
const add = (name, chans) => { const a = doc.createAnimation(name); for (const [node, path, i, o] of chans) { if (!nodes.has(node) || (path === 'translation' && node !== 'Hips')) continue; const s = doc.createAnimationSampler().setInput(doc.createAccessor().setType('SCALAR').setArray(i).setBuffer(buf)).setOutput(doc.createAccessor().setType(path === 'rotation' ? 'VEC4' : 'VEC3').setArray(o).setBuffer(buf)); a.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(nodes.get(node)).setTargetPath(path).setSampler(s)); } };
const grab = (d) => d.getRoot().listAnimations().map((a) => [a.getName(), a.listChannels().map((c) => [c.getTargetNode().getName(), c.getTargetPath(), c.getSampler().getInput().getArray().slice(), c.getSampler().getOutput().getArray().slice()])]);
const all = grab(doc); root.listAnimations().forEach((a) => a.dispose());
for (const f of readdirSync(dir).filter((x) => x.endsWith('.glb'))) all.push(...grab(await io.read(`${dir}/${f}`)));
for (const [n, c] of all) if (CLIP[n]) add(CLIP[n], c);
// Travelling clips: take the linear drift out of the hips so the game moves the root, and report the natural speed.
for (const a of root.listAnimations()) for (const c of a.listChannels()) if (c.getTargetPath() === 'translation') { const s = c.getSampler(), t = s.getInput().getArray(), o = s.getOutput().getArray(), n = t.length, d = [0, 2].map((k) => o[(n - 1) * 3 + k] - o[k]), L = Math.hypot(...d); if (L > 0.35 && !['fall', 'point', 'press', 'valve'].includes(a.getName())) { console.log(a.getName(), 'speed', (L / t[n - 1]).toFixed(2)); for (let i = 0; i < n; i++) { const k = t[i] / t[n - 1]; o[i * 3] -= d[0] * k; o[i * 3 + 2] -= d[1] * k; } s.getOutput().setArray(o); } if (['walk', 'run', 'limp', 'tiptoe', 'stalk', 'stagger', 'lookwalk'].includes(a.getName())) { const mx = o.filter((_, i) => i % 3 === 0).reduce((q, v) => q + v, 0) / n, mz = o.filter((_, i) => i % 3 === 2).reduce((q, v) => q + v, 0) / n; for (let i = 0; i < n; i++) { o[i * 3] -= mx; o[i * 3 + 2] -= mz; } s.getOutput().setArray(o); } }
await doc.transform(resample({ tolerance: 1e-3 }), dedup(), prune({ keepLeaves: true }), quantize());
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(out, doc); console.log(out, root.listAnimations().map((a) => `${a.getName()} ${Math.max(...a.listSamplers().map((s) => s.getInput().getMax([])[0])).toFixed(1)}s`).join(', '));
