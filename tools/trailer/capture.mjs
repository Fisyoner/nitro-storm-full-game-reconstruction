// Films shots frame by frame from the real game. npm run build first.
// node tools/trailer/capture.mjs <out dir> <WxH> <fps|still> <shot,shot,...> [from frame] [to frame]
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { boot } from '../../tests/driver.mjs';
import { SHOTS } from './shots.mjs';
const [out, size, rate, list, from = 0, to = 1e9] = process.argv.slice(2), [w, h] = size.split('x').map(Number), still = rate === 'still', fps = still ? 15 : +rate; mkdirSync(out, { recursive: true });
for (const name of list.split(',')) {
  const s = SHOTS[name], d = await boot({ port: 5000 + (process.pid % 900), quality: process.env.Q || 'high', ctx: { viewport: { width: w, height: h }, deviceScaleFactor: 1 }, seed: { chapter: s.ch, step: s.step, data: { items: [], docs: [] }, completed: ['intro'] } });
  await d.open(); await d.page.click('.item:has-text("Continue")'); for (let i = 0; i < 200 && !(await d.page.evaluate((c) => __game.state === 'play' && !!__game.scene?.step && (c === 'intro' || !!__game.scene.kit) && __game.playing, s.ch)); i++) { await d.step(0.3); await d.page.waitForTimeout(60); } await d.step(1.5);
  await d.page.evaluate(async ([init, frame]) => {
    const g = window.G = __game; window.S = g.scene; window.P = g.player; window.E = g.engine; window.W = {}; const C = P.pos.constructor; window.V = (x, y, z) => new C(x, y, z); window.ease = (k) => k * k * (3 - 2 * k);
    window.cam = (x, y, z, yaw, pitch, fov) => { P.focus = null; P.place(x, z, yaw, pitch); P.eye = y; P.baseFov = fov; }; S.fail = () => {}; S.dialogue.say = async () => {}; g.control(false); P.enabled = false; document.getElementById('ui').style.display = 'none';
    const fn = (src) => (0, eval)(`(function ${src.replace(/^function /, '')})`); await fn(init)(); window.F = fn(frame); window.T = 0; const cv = document.getElementById('view');
    window.shoot = async (k, t, dt) => { F(k, t, dt); E.frame++; E.time += dt; for (const u of [...E.updaters]) u(dt, E.time, false); F(k, t, 0); E.renderer.shadowMap.needsUpdate = true; S.cabin?.screens?.drawAll?.(); E.render(); return cv.toDataURL('image/jpeg', 0.95).slice(23); };
  }, [s.init.toString(), s.frame.toString()]);
  const n = Math.round(s.dur * fps), t0 = Date.now(); let c = 0;
  for (let i = 0; i < Math.min(n, +to); i++) { const last = i === n - 1; const want = still ? i === 1 || i === n >> 1 || last : i >= +from; const f = `${out}/${name}_${String(i).padStart(4, '0')}.jpg`;
    if (!want) { await d.page.evaluate(([k, t, dt]) => { F(k, t, dt); E.frame++; E.time += dt; for (const u of [...E.updaters]) u(dt, E.time, false); }, [i / (n - 1), i / fps, 1 / fps]); continue; }
    writeFileSync(f, Buffer.from(await d.page.evaluate(([k, t, dt]) => shoot(k, t, dt), [i / (n - 1), i / fps, 1 / fps]), 'base64')); c++; }
  console.log(name, `${c} frames`, ((Date.now() - t0) / 1000 / Math.max(1, c)).toFixed(2), 's each', d.errors.slice(0, 2).join(' | ').slice(0, 400)); await d.close();
}
