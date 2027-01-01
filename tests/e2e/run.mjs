// Runs every end-to-end suite, a few at a time. Starts its own Vite server unless BASE is set. Usage: npm run test:e2e [-- suite …]
import { spawn } from 'node:child_process'; import { createServer } from 'vite'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url)), want = process.argv.slice(2); let srv, base = process.env.BASE;
if (!base) { srv = await createServer({ root: path.join(dir, '../..'), server: { port: 5300, hmr: false, watch: null }, logLevel: 'error' }); await srv.listen(); base = srv.resolvedUrls.local[0].replace(/\/$/, ''); }
const jobs = [['surus'], ['harita'], ['galeri'], ['ayar'], ['mobil'], ['uzunyol'], ['cevre'], ['kalite'], ...[0, 1, 2, 3].map((PART) => ['yaris', { PART }])].filter((j) => !want.length || want.includes(j[0])), bad = [];
const run = ([n, env = {}]) => new Promise((r) => { const c = spawn(process.execPath, [path.join(dir, n + '.mjs')], { env: { ...process.env, BASE: base, OUT: process.env.OUT || os.tmpdir(), ...env } }); let o = ''; c.stdout.on('data', (d) => (o += d)); c.stderr.on('data', (d) => (o += d)); c.on('close', (code) => { console.log(o.trimEnd()); if (code) bad.push(n + (env.PART ?? '')); r(); }); });
const w = Math.max(1, Math.min(3, os.cpus().length - 1)); await Promise.all(Array.from({ length: w }, async () => { while (jobs.length) await run(jobs.shift()); }));
await srv?.close(); console.log(bad.length ? 'BAŞARISIZ: ' + bad.join(', ') : 'Bütün uçtan uca testler geçti'); process.exit(bad.length ? 1 : 0);
