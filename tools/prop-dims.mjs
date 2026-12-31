// Writes src/props.json: bounding boxes of every prop, used for collision and placement.
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const out = {};
for (const f of fs.readdirSync('public/assets/props').sort()) {
  const d = await io.read('public/assets/props/' + f), b = getBounds(d.getRoot().getDefaultScene() ?? d.getRoot().listScenes()[0]);
  out[f.slice(0, -4)] = [...b.min, ...b.max].map((v) => +v.toFixed(3));
}
fs.writeFileSync('src/props.json', JSON.stringify(out));
for (const [k, b] of Object.entries(out)) console.log(k, 'size', (b[3] - b[0]).toFixed(2), (b[4] - b[1]).toFixed(2), (b[5] - b[2]).toFixed(2), 'min', b.slice(0, 3).join(','));
