// Serves the built game and relays online co-op rooms. One process, no database.
import http from 'node:http'; import os from 'node:os'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { randomBytes, randomInt } from 'node:crypto'; import zlib from 'node:zlib'; import { WebSocketServer } from 'ws';
const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist'), PORT = +process.env.PORT || 8080, ORIGIN = process.env.ALLOWED_ORIGIN || '';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.hdr': 'application/octet-stream', '.bin': 'application/octet-stream', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const PUB = path.resolve(DIST, '../public'); const gz = new Map();
const server = http.createServer((q, r) => {
  let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { r.writeHead(400).end(); return; }
  if (p === '/health') { r.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true, rooms: rooms.size })); return; }
  if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405).end(); return; }
  let f = path.join(DIST, p === '/' ? 'index.html' : p); if (!f.startsWith(DIST + path.sep)) { r.writeHead(403).end(); return; }
  if (p.startsWith('/assets/') && !fs.existsSync(f)) f = path.join(PUB, path.relative(DIST, f));
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) { r.writeHead(404, { 'content-type': 'text/plain' }).end('Not found'); return; }
    const ext = path.extname(f), h = { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': p.startsWith('/build/') ? 'public, max-age=31536000, immutable' : ext === '.html' ? 'no-cache' : 'public, max-age=86400', 'x-content-type-options': 'nosniff' };
    if (/\.(js|css|html|json)$/.test(ext) && /gzip/.test(q.headers['accept-encoding'] || '')) { const k = f + st.mtimeMs; let b = gz.get(k); if (!b) { b = zlib.gzipSync(fs.readFileSync(f)); gz.set(k, b); } r.writeHead(200, { ...h, 'content-encoding': 'gzip', 'content-length': b.length }); r.end(q.method === 'HEAD' ? undefined : b); return; }
    r.writeHead(200, { ...h, 'content-length': st.size }); if (q.method === 'HEAD') r.end(); else fs.createReadStream(f).pipe(r);
  });
});
const rooms = new Map(), AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', KEEP = 10 * 60e3;
const code = () => { let c; do c = Array.from({ length: 5 }, () => AB[randomInt(AB.length)]).join(''); while (rooms.has(c)); return c; };
const send = (w, o) => w && w.readyState === 1 && w.send(JSON.stringify(o));
const info = (R) => R.slots.forEach((s, i) => s?.ws && send(s.ws, { t: 'room', code: R.code, you: i, auth: R.auth, started: R.started, players: R.slots.map((q) => q && { name: q.name, on: !!q.ws }) }));
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 256 * 1024, verifyClient: ({ origin }) => !ORIGIN || ORIGIN.split(',').includes(origin) });
wss.on('connection', (ws) => {
  let R = null, me = -1, n = 0, win = Date.now(); ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
  const leave = (forget) => { if (!R) return; const s = R.slots[me], r = R; R = null; if (!s || s.ws !== ws) return; s.ws = null; if (forget && !r.started) { r.slots[me] = null; } const o = r.slots[1 - me]; if (o?.ws) { if (r.auth === me) r.auth = 1 - me; send(o.ws, { t: 'peer', on: false, auth: r.auth }); info(r); } else if (!r.slots.some((q) => q)) rooms.delete(r.code); r.idle = Date.now(); };
  ws.on('message', (buf) => {
    if (Date.now() - win > 1000) { win = Date.now(); n = 0; } if (++n > 120) return ws.close(1008, 'rate'); let m; try { m = JSON.parse(buf); } catch { return; } if (!m || typeof m !== 'object') return; const name = String(m.name || '').replace(/[<>&"]/g, '').slice(0, 16);
    if (m.t === 'create') { leave(true); if (rooms.size > 5000) return; R = { code: code(), slots: [{ ws, name: name || 'Deniz', token: randomBytes(12).toString('hex') }, null], auth: 0, started: false, idle: Date.now() }; me = 0; rooms.set(R.code, R); send(ws, { t: 'token', token: R.slots[0].token }); info(R); }
    else if (m.t === 'join') {
      const r = rooms.get(String(m.code || '').toUpperCase().trim()); if (!r) return send(ws, { t: 'err', e: 'none' }); let i = r.slots.findIndex((s) => s && m.token && s.token === m.token); if (i < 0) i = r.slots.findIndex((s) => !s); if (i < 0) i = r.slots.findIndex((s) => !s.ws); if (i < 0) return send(ws, { t: 'err', e: 'full' });
      leave(true); const old = r.slots[i]; if (old?.ws && old.ws !== ws) old.ws.close(4000, 'replaced'); R = r; me = i; const other = r.slots[1 - i]; r.slots[i] = { ws, name: name || old?.name || (i ? 'Kaya' : 'Deniz'), token: old?.token || randomBytes(12).toString('hex') }; if (!other?.ws) r.auth = i; send(ws, { t: 'token', token: r.slots[i].token }); info(r); if (other?.ws) send(other.ws, { t: 'peer', on: true, auth: r.auth });
    } else if (m.t === 'start') { if (R && R.auth === me && R.slots.every((s) => s?.ws)) { R.started = true; R.slots.forEach((s) => send(s.ws, { t: 'start', d: m.d })); } }
    else if (m.t === 'm') { if (R) { R.idle = Date.now(); send(R.slots[1 - me]?.ws, { t: 'm', d: m.d }); } }
    else if (m.t === 'ping') send(ws, { t: 'pong', at: m.at }); else if (m.t === 'leave') { leave(true); }
  });
  ws.on('close', () => leave(false));
});
setInterval(() => { for (const w of wss.clients) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } for (const [c, r] of rooms) if (!r.slots.some((s) => s?.ws) && Date.now() - r.idle > KEEP) rooms.delete(c); }, 15000).unref();
server.listen(PORT, () => { console.log(`SUBJECT ZERO-TWO server on http://localhost:${PORT}`); for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) if (a.family === 'IPv4' && !a.internal) console.log(`  same Wi-Fi: http://${a.address}:${PORT}`); });
