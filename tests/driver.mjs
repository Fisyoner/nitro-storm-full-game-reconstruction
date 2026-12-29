// Drives the real game deterministically: the render loop is stopped and game time is stepped by hand,
// so a software-rendered CI browser plays at full speed. Inputs still go through the real Input / DOM paths.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
const DIST = new URL('../dist/', import.meta.url).pathname, MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };
const { chromium } = createRequire('/')(process.env.PLAYWRIGHT || 'playwright');
export async function boot({ port = 4173, ctx = { viewport: { width: 1280, height: 720 } }, shots = 'tests/shots', quality = 'medium', lang = 'en', seed } = {}) {
  if (process.env.TOUCH) ctx = { viewport: { width: +(process.env.W || 640), height: +(process.env.H || 360) }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 };
  mkdirSync(shots, { recursive: true });
  if (!existsSync(join(DIST, 'index.html'))) throw new Error('run npm run build first');
  const srv = createServer((q, r) => { const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), f = join(DIST, p === '/' ? 'index.html' : p); if (!f.startsWith(DIST) || !existsSync(f)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }).end(readFileSync(f)); }); await new Promise((r, j) => { srv.on('error', j); srv.listen(port, '127.0.0.1', r); });
  const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }); const c = await br.newContext(ctx); const page = await c.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/KHR_parallel|GPU stall|swiftshader|GL Driver Message|pointer lock/i.test(m.text())) errors.push(m.text()); });
  await c.addInitScript(({ quality, lang, seed }) => { if (!localStorage.getItem('tmih.settings.v1')) localStorage.setItem('tmih.settings.v1', JSON.stringify({ quality, lang })); if (seed && !localStorage.getItem('tmih.progress.v1')) localStorage.setItem('tmih.progress.v1', JSON.stringify(seed)); }, { quality, lang, seed });
  // TOUCH=1: the same play, but every key becomes a finger on the on-screen control. Nothing reaches the game through the keyboard.
  if (process.env.TOUCH) {
    const cdp = await c.newCDPSession(page), pts = new Map(); let run = false, walk = false; const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...pts.values()] });
    const box = async (sel) => { const b = await page.locator(sel).first().boundingBox(); if (!b) throw new Error(`touch control not on screen: ${sel}`); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    const on = async (sel, id) => { pts.set(id, { ...(await box(sel)), id }); await send('touchStart'); }, off = async (id) => { if (pts.delete(id)) await send(pts.size ? 'touchMove' : 'touchEnd'); };
    const stick = async () => { if (walk && !pts.has(1)) { for (let i = 0; i < 30 && !(await page.evaluate(() => document.querySelector('.touch').classList.contains('on') && __game.playing)); i++) await page.evaluate(() => __step(0.2)); await on('.stick', 1); } if (walk) { const o = await box('.stick'); const p = pts.get(1); p.oy ??= p.y; void o; p.y = p.oy - (run ? 60 : 42); await send('touchMove'); } else await off(1); };
    page.keyboard.down = async (k) => { if (k === 'KeyE') await on('.usebtn', 2); else if (k === 'ShiftLeft') { run = true; if (walk) await stick(); } else if (k === 'KeyW') { walk = true; await stick(); } else throw new Error(`no touch control for ${k}`); };
    page.keyboard.up = async (k) => { if (k === 'KeyE') await off(2); else if (k === 'ShiftLeft') run = false; else { walk = false; await stick(); } };
    page.keyboard.press = async (k) => { if (k === 'Escape') await page.locator('.modal .close').last().tap(); else { await page.keyboard.down(k); await page.keyboard.up(k); } }; page.click = (s, o) => page.tap(s, o);
  }
  const d = {
    page, errors, br, async open() { await page.goto(`http://localhost:${port}/?debug`); await page.waitForSelector('body.ready, .menu.error', { timeout: 90000, state: 'attached' }); await page.evaluate(() => { const e = __game.engine; e.renderer.setAnimationLoop(null); e.lockScale = true; window.__step = async (s, dt = 0.05) => { for (let i = 0; i < s / dt; i++) { e.frame++; if (!e.paused) e.time += dt; for (const u of [...e.updaters]) u(dt, e.time, e.paused); __game.input.endFrame(); if (i % 2 === 0) await new Promise((r) => setTimeout(r, 0)); } }; }); },
    step: (s, dt) => page.evaluate(([s, dt]) => __step(s, dt), [s, dt]),
    async until(fn, max = 60) { for (let i = 0; i < max; i++) { if (await page.evaluate(fn)) return true; await d.step(1); } throw new Error(`timeout: ${fn}`); },
    async shot(n) { await page.evaluate(() => { __game.engine.renderer.shadowMap.needsUpdate = true; __game.scene?.cabin?.screens.drawAll(); __game.engine.render(); }); await page.screenshot({ path: `${shots}/${n}.png` }); },
    state: () => page.evaluate(() => ({ step: __game.scene.step, state: __game.state, prompt: document.querySelector('.prompt.on')?.textContent, pos: __game.player.pos.toArray(), saved: JSON.parse(localStorage.getItem('tmih.progress.v1') || 'null'), modal: !!__game.modal.current, busy: __game.scene.busy, sub: document.querySelector('.subtitle.on')?.textContent })),
    /** Look at an interactable from where the player stands. */
    aim: (id) => page.evaluate((id) => { const g = __game, p = g.player, it = g.scene.interaction.get(id); p.camera.position.set(p.pos.x, p.eye, p.pos.z); const a = p.lookAtAngles(it.pos); p.yaw = a.yaw; p.pitch = a.pitch; }, id),
    /** Walk to a floor position with held keys, steering like a player would; fails if the furniture blocks the way. */
    async walk(x, z, max = 12) { await page.evaluate(([x, z]) => { const p = __game.player; p.yaw = Math.atan2(-(x - p.pos.x), -(z - p.pos.z)); p.pitch = 0; }, [x, z]); await page.keyboard.down('KeyW'); let ok = false; for (let i = 0; i < max * 5 && !ok; i++) { await d.step(0.2); ok = await page.evaluate(([x, z]) => { const p = __game.player; p.yaw = Math.atan2(-(x - p.pos.x), -(z - p.pos.z)); return Math.hypot(x - p.pos.x, z - p.pos.z) < 0.16; }, [x, z]); } await page.keyboard.up('KeyW'); await d.step(0.4); if (!ok) throw new Error(`blocked on the way to ${x},${z}: ${JSON.stringify(await d.state())}`); },
    async use(id) { await d.aim(id); await d.step(0.15); const s = await d.state(); if (!s.prompt) throw new Error(`no prompt for ${id} at ${s.pos}`); await page.keyboard.press('KeyE'); await d.step(0.1); return s.prompt; },
    /** Find a way over the chapter's own collision boxes and walk it with held keys. near = how close is close enough. */
    async go(x, z, near = 0.35, { run = true, max = 90, stop } = {}) {
      const plan = () => page.evaluate(([x, z, near]) => {
        const p = __game.player, [x0, x1, z0, z1] = p.bounds, h = 0.2, R = p.r + 0.04, W = Math.ceil((x1 - x0) / h) + 1, D = Math.ceil((z1 - z0) / h) + 1, bad = new Uint8Array(W * D);
        for (const [a, b, c, d] of p.boxes) { for (let i = Math.max(0, Math.floor((a - R - x0) / h)); i <= Math.min(W - 1, Math.ceil((b + R - x0) / h)); i++) for (let j = Math.max(0, Math.floor((c - R - z0) / h)); j <= Math.min(D - 1, Math.ceil((d + R - z0) / h)); j++) { const px = x0 + i * h, pz = z0 + j * h, ex = px - Math.max(a, Math.min(b, px)), ez = pz - Math.max(c, Math.min(d, pz)); const near0 = Math.hypot(px - p.pos.x, pz - p.pos.z) < 0.45, Q = near0 ? p.r - 0.03 : R; if (ex * ex + ez * ez < Q * Q) bad[j * W + i] = 1; } }
        let s = Math.round((p.pos.z - z0) / h) * W + Math.round((p.pos.x - x0) / h); const from = new Int32Array(W * D).fill(-1), q = [s]; from[s] = s; bad[s] = 0; let end = -1; const free = (i, j) => i >= 0 && j >= 0 && i < W && j < D && !bad[j * W + i];
        for (let k = 0; k < q.length; k++) { const c = q[k], i = c % W, j = (c / W) | 0; if (Math.hypot(x0 + i * h - x, z0 + j * h - z) <= near) { end = c; break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { if (!free(i + a, j + b) || (a && b && (!free(i + a, j) || !free(i, j + b)))) continue; const n = (j + b) * W + i + a; if (from[n] < 0) { from[n] = c; q.push(n); } } }
        if (end < 0) return null; const path = []; for (let c = end; c !== s; c = from[c]) path.unshift([x0 + (c % W) * h, z0 + ((c / W) | 0) * h]); return path;
      }, [x, z, near]);
      let path = await plan(); if (!path) throw new Error(`no way to ${x},${z}: ${JSON.stringify(await d.state())}`); if (run) await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); let ok = false, still = 0;
      for (let i = 0; i < max * 5 && !ok; i++) {
        const r = await page.evaluate(async ([path, x, z, near]) => { const p = __game.player, b = p.pos.clone(); for (let k = 0; k < 4; k++) { while (path.length > 1 && Math.hypot(path[0][0] - p.pos.x, path[0][1] - p.pos.z) < 0.3) path.shift(); const t = path[0] || [x, z]; if (__game.playing) { p.yaw = Math.atan2(-(t[0] - p.pos.x), -(t[1] - p.pos.z)); p.pitch = 0; } await __step(0.05); if (Math.hypot(p.pos.x - x, p.pos.z - z) <= near + 0.16) return { ok: true, path }; } return { path, moved: b.distanceTo(p.pos), play: __game.playing && !__game.scene.busy }; }, [path, x, z, near]);
        ok = !!r.ok; path = r.path; if (stop && await page.evaluate(stop)) break; if (!ok && r.play && r.moved < 0.02) { if (++still > 5) { still = 0; path = await plan(); if (!path) break; } } else still = 0;
      }
      await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft'); await d.step(0.3); if (!ok && !stop) throw new Error(`stuck on the way to ${x},${z}: ${JSON.stringify(await d.state())}`); return ok;
    },
    /** Walk up to an interactable, look at it and use it. hold = seconds to keep the key down. */
    async act(id, { hold = 0, near, run = true } = {}) {
      for (let i = 0; i < 80 && await page.evaluate(() => __game.scene.dialogue.active || __game.scene.busy); i++) await d.step(0.5);
      const it = await page.evaluate((id) => { const i = __game.scene.interaction.get(id); return i && { x: i.pos.x, z: i.pos.z, y: i.pos.y, reach: i.reach }; }, id); if (!it) throw new Error(`no such interactable ${id}`); const flat = Math.sqrt(Math.max(0.2, (it.reach * 0.92) ** 2 - (1.64 - it.y) ** 2)); let p = null;
      for (const n of near ? [near] : [flat, flat * 0.75, flat * 0.5]) { await d.go(it.x, it.z, Math.max(0.2, n - 0.18), { run }); await d.aim(id); await d.step(0.15); p = await page.evaluate(() => __game.scene.interaction.current?.id); if (p === id) break; }
      if (p !== id) throw new Error(`cannot target ${id} (got ${p}): ${JSON.stringify(await d.state())}`); if (!(await d.state()).prompt) throw new Error(`no prompt for ${id}`);
      await page.keyboard.down('KeyE'); await d.step(0.1); if (hold) { for (let i = 0; i < hold / 0.5; i++) { await d.step(0.5); } } await page.keyboard.up('KeyE'); await d.step(0.1);
    },
    async pick(id) { await page.locator(`.talk [data-opt="${id}"]`).click({ timeout: 8000 }); await page.waitForTimeout(350); await d.step(0.2); },
    /** Step until a check holds; fails loudly with the state. */
    async wait(fn, arg, max = 60) { for (let i = 0; i < max * 2; i++) { if (await page.evaluate(fn, arg)) return; await d.step(0.5); } throw new Error(`timeout ${fn} ${JSON.stringify(arg)}: ${JSON.stringify(await d.state())}`); },
    to: (step, max = 60) => d.wait((s) => __game.scene?.step === s && __game.playing && !__game.scene.busy && !__game.modal.current, step, max),
    async close() { await br.close(); srv.close(); },
  }; return d;
}
