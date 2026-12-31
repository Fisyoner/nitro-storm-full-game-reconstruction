// Optimises raw Poly Haven glTF scans into game-ready GLBs.
// usage: node tools/build-props.mjs <rawDir>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress, quantize, flatten, join, meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const raw = process.argv[2], out = 'public/assets/props';
const BIG = { wheelchair_01: [14000, 1024], service_pistol: [9000, 1024], old_gas_mask: [6000, 1024], vintage_flashlight: [5000, 1024] };
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const manifest = {};
const names = fs.readdirSync(raw).filter((n) => fs.existsSync(`${raw}/${n}/${n}.gltf`));
let i = 0;
async function worker() {
  while (i < names.length) {
    const n = names[i++];
    const doc = await io.read(`${raw}/${n}/${n}.gltf`);
    const [maxTri, tex] = BIG[n] || [3500, 512];
    const tris = () => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((a, p) => a + (p.getIndices()?.getCount() ?? 0) / 3, 0);
    await doc.transform(dedup(), flatten(), join(), weld());
    const t0 = tris();
    if (t0 > maxTri) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: maxTri / t0, error: 0.02 }));
    await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [tex, tex], quality: 82 }), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    await io.write(`${out}/${n}.glb`, doc);
    manifest[n] = { tris: tris(), nodes: doc.getRoot().listNodes().length, kb: Math.round(fs.statSync(`${out}/${n}.glb`).size / 1024) };
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
const total = Object.values(manifest).reduce((a, m) => a + m.kb, 0);
console.log(JSON.stringify(manifest).replaceAll('"', ''), '\nTOTAL KB', total);
