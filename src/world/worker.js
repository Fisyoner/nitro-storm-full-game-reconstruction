import { PackStore, inflate, decodeGraph } from './decode.js'; import { Mesher, transferables } from './mesher.js'; import { Router } from './router.js';
let M, R, base;
const api = {
  init: async (b) => { base = b; M = new Mesher(new PackStore(b)); return true; },
  chunk: (...a) => M.chunk(...a), far: (...a) => M.far(...a), net: (...a) => M.net(...a), height: (...a) => M.height(...a),
  graph: async () => { if (!R) R = (async () => new Router(decodeGraph(await inflate(new Uint8Array(await (await fetch(base + '/graph.bin')).arrayBuffer())))))(); return (await R).mapData(); },
  route: async (a, b, o) => { await api.graph(); return (await R).route(a, b, o, M); },
  refine: async (r, d0, d1) => { await api.graph(); return (await R).refine(r, d0, d1, M); },
};
self.onmessage = async ({ data: { id, fn, args } }) => { try { const r = await api[fn](...args); self.postMessage({ id, r }, fn === 'chunk' || fn === 'far' ? transferables(r) : []); } catch (e) { self.postMessage({ id, err: String(e?.stack || e) }); } };
