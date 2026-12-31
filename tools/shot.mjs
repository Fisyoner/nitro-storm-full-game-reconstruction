import { createRequire } from 'node:module'; const { chromium } = createRequire('/')('playwright');
const [, , url, out, w = 1280, h = 720] = process.argv; const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } }); p.on('console', (m) => m.type() === 'error' && console.log(m.text())); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto(url); await p.waitForFunction(() => document.title === 'done', null, { timeout: 90000 }); await p.screenshot({ path: out }); await b.close();
