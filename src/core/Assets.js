import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const BASE = `${import.meta.env.BASE_URL}assets/`;
export class Assets {
  constructor(aniso = 4) {
    this.manager = new THREE.LoadingManager(); this.gltf = new GLTFLoader(this.manager).setMeshoptDecoder(MeshoptDecoder); this.tex = new THREE.TextureLoader(this.manager);
    this.aniso = aniso; this.models = new Map(); this.textures = new Map(); this.manager.onProgress = (_, a, b) => this.onProgress?.(a / b);
  }
  model(n) { if (!this.models.has(n)) this.models.set(n, this.gltf.loadAsync(`${BASE}models/${n}.glb`)); return this.models.get(n); }
  async texture(n, { srgb = false, repeat = false, channel = 0, flipY = true } = {}) {
    const k = `${n}|${srgb}|${repeat}|${channel}|${flipY}`;
    if (!this.textures.has(k)) this.textures.set(k, this.tex.loadAsync(`${BASE}textures/${n}.webp`).then((t) => {
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.channel = channel; t.flipY = flipY; t.anisotropy = this.aniso; return t;
    }));
    return this.textures.get(k);
  }
  json(p) { return fetch(`${BASE}${p}`).then((r) => { if (!r.ok) throw new Error(p); return r.json(); }); }
}
export function disposeTree(root) {
  root.traverse((o) => { o.geometry?.dispose?.(); for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); } });
}
