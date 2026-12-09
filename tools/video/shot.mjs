// node shot.mjs URL OUT.png [W H] [lang] — screenshot a page (full page), print console errors
import puppeteer from 'puppeteer-core';
const [url, out, w = 1400, h = 900, lang = 'es', full = '1'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const p = await b.newPage();
await p.setViewport({ width: +w, height: +h, deviceScaleFactor: 1 });
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console:', m.text()); });
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto(url + (url.includes('?') ? '&' : '?') + 'lang=' + lang, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 1500));
await p.screenshot({ path: out, fullPage: full === '1' });
await b.close();
