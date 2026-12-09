// node tools/og.mjs — render docs/assets/og.png (1280x640) from the landing page lab
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const puppeteer = require('./video/node_modules/puppeteer-core');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 640, deviceScaleFactor: 1.5 });
await p.goto('http://127.0.0.1:8790/index.html?lang=en', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 1000));
await p.evaluate(() => {
  const c = document.querySelector('[data-a=pct]'); c.checked = true; c.dispatchEvent(new Event('change'));
  for (const n of ['Electric', 'DAB']) document.querySelector(`[data-f="${n}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true }));
});
await new Promise((r) => setTimeout(r, 1200));
await p.evaluate(() => {
  const st = document.createElement('style');
  st.textContent = '.topbar,.progressbar{display:none!important}.lab .ed{height:470px!important}.diagram svg{width:100%!important}';
  document.head.appendChild(st);
});
await new Promise((r) => setTimeout(r, 500));
const y = await p.evaluate(() => document.querySelector('.lab').getBoundingClientRect().top + scrollY - 14);
await p.screenshot({ path: new URL('../docs/assets/og.png', import.meta.url).pathname, clip: { x: 0, y, width: 1280, height: 640 }, captureBeyondViewport: true });
await b.close();
