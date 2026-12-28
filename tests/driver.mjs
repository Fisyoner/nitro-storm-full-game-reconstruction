// Drives the real game deterministically: the render loop is stopped and game time is stepped by hand,
// so a software-rendered CI browser plays at full speed. Inputs still go through the real Input / DOM paths.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
const DIST = new URL('../dist/', import.meta.url).pathname, MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };
const { chromium } = createRequire('/')(process.env.PLAYWRIGHT || 'playwright');
export async function boot({ port = 4173, ctx = { viewport: { width: 1280, height: 720 } }, shots = 'tests/shots', quality = 'medium', lang = 'en', seed } = {}) {
  mkdirSync(shots, { recursive: true });
  if (!existsSync(join(DIST, 'index.html'))) throw new Error('run npm run build first');
  const srv = createServer((q, r) => { const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), f = join(DIST, p === '/' ? 'index.html' : p); if (!f.startsWith(DIST) || !existsSync(f)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }).end(readFileSync(f)); }); await new Promise((r, j) => { srv.on('error', j); srv.listen(port, '127.0.0.1', r); });
  const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }); const c = await br.newContext(ctx); const page = await c.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/KHR_parallel|GPU stall|swiftshader|GL Driver Message|pointer lock/i.test(m.text())) errors.push(m.text()); });
  await c.addInitScript(({ quality, lang, seed }) => { if (!localStorage.getItem('tmih.settings.v1')) localStorage.setItem('tmih.settings.v1', JSON.stringify({ quality, lang })); if (seed && !localStorage.getItem('tmih.progress.v1')) localStorage.setItem('tmih.progress.v1', JSON.stringify(seed)); }, { quality, lang, seed });
  const d = {
    page, errors, br, async open() { await page.goto(`http://localhost:${port}/?debug`); await page.waitForSelector('body.ready, .menu.error', { timeout: 90000, state: 'attached' }); await page.evaluate(() => { const e = __game.engine; e.renderer.setAnimationLoop(null); e.lockScale = true; window.__step = async (s, dt = 0.05) => { for (let i = 0; i < s / dt; i++) { e.frame++; if (!e.paused) e.time += dt; for (const u of [...e.updaters]) u(dt, e.time, e.paused); __game.input.endFrame(); if (i % 2 === 0) await new Promise((r) => setTimeout(r, 0)); } }; }); },
    step: (s, dt) => page.evaluate(([s, dt]) => __step(s, dt), [s, dt]),
    async until(fn, max = 60) { for (let i = 0; i < max; i++) { if (await page.evaluate(fn)) return true; await d.step(1); } throw new Error(`timeout: ${fn}`); },
    async shot(n) { await page.evaluate(() => { __game.engine.renderer.shadowMap.needsUpdate = true; __game.scene.cabin.screens.drawAll(); __game.engine.render(); }); await page.screenshot({ path: `${shots}/${n}.png` }); },
    state: () => page.evaluate(() => ({ step: __game.scene.step, state: __game.state, prompt: document.querySelector('.prompt.on')?.textContent, pos: __game.player.pos.toArray(), saved: JSON.parse(localStorage.getItem('tmih.progress.v1') || 'null'), modal: !!__game.modal.current, busy: __game.scene.busy, sub: document.querySelector('.subtitle.on')?.textContent })),
    /** Look at an interactable from where the player stands. */
    aim: (id) => page.evaluate((id) => { const g = __game, p = g.player, it = g.scene.interaction.get(id); p.camera.position.set(p.pos.x, p.eye, p.pos.z); const a = p.lookAtAngles(it.pos); p.yaw = a.yaw; p.pitch = a.pitch; }, id),
    /** Walk to a floor position with held keys, steering like a player would; fails if the furniture blocks the way. */
    async walk(x, z, max = 12) { await page.evaluate(([x, z]) => { const p = __game.player; p.yaw = Math.atan2(-(x - p.pos.x), -(z - p.pos.z)); p.pitch = 0; }, [x, z]); await page.keyboard.down('KeyW'); let ok = false; for (let i = 0; i < max * 5 && !ok; i++) { await d.step(0.2); ok = await page.evaluate(([x, z]) => { const p = __game.player; p.yaw = Math.atan2(-(x - p.pos.x), -(z - p.pos.z)); return Math.hypot(x - p.pos.x, z - p.pos.z) < 0.16; }, [x, z]); } await page.keyboard.up('KeyW'); await d.step(0.4); if (!ok) throw new Error(`blocked on the way to ${x},${z}: ${JSON.stringify(await d.state())}`); },
    async use(id) { await d.aim(id); await d.step(0.15); const s = await d.state(); if (!s.prompt) throw new Error(`no prompt for ${id} at ${s.pos}`); await page.keyboard.press('KeyE'); await d.step(0.1); return s.prompt; },
    async close() { await br.close(); srv.close(); },
  }; return d;
}
