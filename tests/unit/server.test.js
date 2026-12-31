import test from 'node:test'; import assert from 'node:assert/strict'; import { spawn } from 'node:child_process'; import { WebSocket } from 'ws';
const PORT = 18000 + (process.pid % 2000); let srv;
const client = () => new Promise((ok) => { const w = new WebSocket(`ws://localhost:${PORT}/ws`), q = [], wait = []; w.on('message', (b) => { const m = JSON.parse(b); const i = wait.findIndex((x) => x.f(m)); if (i >= 0) wait.splice(i, 1)[0].ok(m); else q.push(m); }); w.next = (f) => new Promise((r, no) => { const i = q.findIndex(f); if (i >= 0) return r(q.splice(i, 1)[0]); const e = { f, ok: r }; wait.push(e); setTimeout(() => no(Error('no message')), 4000).unref(); }); w.tx = (o) => w.send(JSON.stringify(o)); w.on('open', () => ok(w)); });
test.before(async () => { srv = spawn('node', ['server/index.js'], { env: { ...process.env, PORT } }); await new Promise((r) => srv.stdout.once('data', r)); }); test.after(() => srv.kill());
test('two players meet, relay, survive a host drop and a rejoin', async () => {
  const a = await client(); a.tx({ t: 'create', name: 'A' }); const tok = (await a.next((m) => m.t === 'token')).token, room = await a.next((m) => m.t === 'room'); assert.match(room.code, /^[A-Z2-9]{5}$/);
  const b = await client(); b.tx({ t: 'join', code: room.code.toLowerCase(), name: '<b>B' }); const rb = await b.next((m) => m.t === 'room' && m.players[1]); assert.equal(rb.you, 1); assert.equal(rb.players[1].name, 'bB');
  const c = await client(); c.tx({ t: 'join', code: room.code }); assert.equal((await c.next((m) => m.t === 'err')).e, 'full'); c.tx({ t: 'join', code: 'ZZZZZ' }); assert.equal((await c.next((m) => m.t === 'err')).e, 'none');
  a.tx({ t: 'start', d: { x: 1 } }); assert.equal((await b.next((m) => m.t === 'start')).d.x, 1); b.tx({ t: 'm', d: 'hi' }); assert.equal((await a.next((m) => m.t === 'm')).d, 'hi');
  a.terminate(); const drop = await b.next((m) => m.t === 'peer' && !m.on); assert.equal(drop.auth, 1);
  const a2 = await client(); a2.tx({ t: 'join', code: room.code, token: tok }); const r2 = await a2.next((m) => m.t === 'room'); assert.equal(r2.you, 0); assert.equal(r2.auth, 1); assert.equal((await b.next((m) => m.t === 'peer' && m.on)).auth, 1); [b, c, a2].forEach((w) => w.close());
});
test('static server refuses path escapes', async () => { const r = await fetch(`http://localhost:${PORT}/..%2f..%2fpackage.json`); assert(r.status === 403 || r.status === 404); assert.equal((await (await fetch(`http://localhost:${PORT}/health`)).json()).ok, true); });
