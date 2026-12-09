// Record the footage scenes of the explainer as numbered JPEG frames, one folder per scene.
// usage: node record.mjs http://127.0.0.1:8790/ frames_es es timings_es.json [scene ...]
// Each scene lasts exactly timings[scene].dur seconds; actions are placed at the moments the
// narration lines start (timings[scene].lines). Frames are taken one by one (no real-time
// recording), so the result is smooth whatever the machine.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const [base, outDir, lang = 'en', timingsFile, ...only] = process.argv.slice(2);
const TM = JSON.parse(fs.readFileSync(timingsFile, 'utf8'));
const FPS = 25, W = 1440, H = 810, SCALE = 1920 / 1440;
const ES = lang === 'es';

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: SCALE });
page.on('pageerror', (e) => console.error('pageerror', e.message));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = (fn, ...a) => page.evaluate(fn, ...a);

const CURSOR = `(() => { if (document.getElementById('fc')) return; const c = document.createElement('div'); c.id = 'fc';
  c.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24"><path d="M4 2l16 10-7 1.5L9.5 21z" fill="#fff" stroke="#000" stroke-width="1.5"/></svg>';
  c.style.cssText = 'position:fixed;left:-50px;top:-50px;z-index:99999;pointer-events:none;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6));transition:none';
  document.body.appendChild(c);
  const r = document.createElement('div'); r.id = 'fr'; r.style.cssText = 'position:fixed;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;border:3px solid #f2c14e;z-index:99998;pointer-events:none;opacity:0';
  document.body.appendChild(r); })()`;

async function open(url) {
  await page.goto(url, { waitUntil: 'networkidle0' });
  await ev(() => { localStorage.setItem('uvl-theme', 'dark'); });
  await sleep(1200);
  await ev(CURSOR);
  if (url.includes('playground')) {
    await ev(() => {
      const st = document.createElement('style');
      st.textContent = `.lab.side .lab-body{grid-template-columns:minmax(0,3.6fr) minmax(0,8.4fr)!important}.lab .ed{height:500px!important}
        .lab .pane{max-height:none!important}.diagram svg{width:100%!important;max-height:400px}.pg>h1,.pg>p,.pg-bar{display:none!important}`;
      document.head.appendChild(st);
    });
    await sleep(500);
  }
}
let dir = null, n = 0, cur = { x: W * 0.7, y: H * 0.8 };
async function shot() {
  await page.screenshot({ path: path.join(dir, `f${String(n++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92, optimizeForSpeed: true });
}
const setCursor = (x, y, ring = 0) => ev((x, y, ring) => { const c = document.getElementById('fc'); c.style.left = x + 'px'; c.style.top = y + 'px'; const r = document.getElementById('fr'); r.style.left = x + 'px'; r.style.top = y + 'px'; r.style.opacity = ring; r.style.transform = `scale(${1.6 - ring * 0.6})`; }, x, y, ring);
async function center(sel) {
  return ev((sel) => { const e = typeof sel === 'string' ? document.querySelector(sel) : null; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
}
// timeline: list of [time, async fn(frameIndex)] plus continuous per-frame hooks
async function scene(name, build) {
  if (only.length && !only.includes(name)) return;
  const tm = TM[name]; if (!tm) { console.log('no timings for', name); return; }
  dir = path.join(outDir, name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); n = 0;
  const total = Math.round(tm.dur * FPS);
  const tl = await build(tm.lines);
  tl.sort((a, b) => a.at - b.at);
  const active = [];
  for (let i = 0; i < total; i++) {
    const t = i / FPS;
    while (tl.length && tl[0].at <= t) { const a = tl.shift(); if (a.frames) active.push({ ...a, i0: i }); if (a.once) await a.once(); }
    for (const a of [...active]) { const k = i - a.i0; if (k >= a.frames) { active.splice(active.indexOf(a), 1); if (a.end) await a.end(); continue; } await a.each(k / Math.max(1, a.frames - 1), k); }
    await shot();
  }
  console.log(name, total, 'frames');
}
const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
// move the fake cursor to an element over `sec` seconds, then click it
function clickAt(at, sel, sec = 0.7, after) {
  let from, to;
  return [
    { at, frames: Math.round(sec * FPS), once: async () => { from = { ...cur }; to = await center(typeof sel === 'function' ? await sel() : sel); if (!to) console.log('missing', sel); },
      each: async (u) => { if (!to) return; const e = ease(u); cur = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e }; await setCursor(cur.x, cur.y, 0); },
      end: async () => { if (!to) return; await setCursor(to.x, to.y, 1); await ev((sel) => { const e = document.querySelector(sel); e && e.dispatchEvent(new MouseEvent('click', { bubbles: true })); if (e && e.tagName === 'BUTTON') e.click && 0; }, typeof sel === 'string' ? sel : ''); if (after) await after(); } },
    { at: at + sec + 0.35, once: async () => setCursor(cur.x, cur.y, 0) },
  ];
}
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const MODELS = {
  pizza: fs.readFileSync(new URL('../../docs/examples/pizza.uvl', import.meta.url), 'utf8'),
  car: fs.readFileSync(new URL('../../docs/examples/car.uvl', import.meta.url), 'utf8'),
};
let nav = 0;
const pg = (src) => `${base}playground.html?lang=${lang}&v=${++nav}#m=${encodeURIComponent(b64(src))}`;
const pct = () => ev(() => { const c = document.querySelector('[data-a=pct]'); if (c && !c.checked) { c.checked = true; c.dispatchEvent(new Event('change')); } });

// ───────── explosion: the 2^n slider of lesson 01 ─────────
await scene('explosion', async (lines) => {
  await open(`${base}lessons/01-variability.html?lang=${lang}`);
  await ev(() => { const b = document.getElementById('boom'); window.scrollTo(0, b.getBoundingClientRect().top + scrollY - 250); });
  const set = (v) => ev((v) => { const r = document.querySelector('#boom input'); r.value = v; r.dispatchEvent(new Event('input')); }, v);
  await set(1);
  const d1 = lines[1] - 0.3, d2 = TM.explosion.dur - lines[1] - 0.8;
  return [
    { at: 0.3, frames: Math.round(d1 * FPS), each: (u) => set(Math.round(1 + 39 * ease(u))) },
    { at: lines[1], frames: Math.round(d2 * FPS), each: (u) => set(Math.round(40 + 260 * ease(u))) },
  ];
});

// ───────── model: configure a pizza ─────────
await scene('model', async (lines) => {
  await open(pg(MODELS.pizza));
  await ev(() => { const c = document.querySelector('[data-a=pct]'); c.checked = true; c.dispatchEvent(new Event('change')); });
  await sleep(600);
  await ev(() => { const p = document.querySelector('.lab'); window.scrollTo(0, p.getBoundingClientRect().top + scrollY - 70); });
  const f = (name) => `.diagram [data-f="${name}"] rect`;
  return [
    ...clickAt(lines[1] + 0.2, f('Pineapple')),
    ...clickAt(lines[1] + 3.6, f('Thin')),
    ...clickAt(lines[1] + 6.0, f('Cream')),
  ];
});

// ───────── syntax: type a model, then a constraint ─────────
await scene('syntax', async (lines) => {
  const start = 'features\n';
  await open(pg(start));
  await pct();
  await ev(() => { const p = document.querySelector('.lab'); window.scrollTo(0, p.getBoundingClientRect().top + scrollY - 70); });
  const body = `    Car {abstract}
        mandatory
            Engine
                alternative
                    Petrol
                    Diesel
                    Electric
        optional
            Radio
                or
                    FM
                    DAB
                    Bluetooth
            "Tow bar"
`;
  const cons = `constraints
    Electric => !"Tow bar"
`;
  const type = (txt) => ev((txt) => { const ta = document.querySelector('.lab textarea'); ta.value = txt; ta.dispatchEvent(new Event('input')); ta.scrollTop = 0; }, txt);
  const d1 = lines[1] - 0.6, d2 = Math.min(3.5, TM.syntax.dur - lines[1] - 2);
  return [
    { at: 0.3, frames: Math.round(d1 * FPS), each: (u) => type(start + body.slice(0, Math.round(body.length * u))) },
    { at: lines[1] + 0.2, frames: Math.round(d2 * FPS), each: (u) => type(start + body + cons.slice(0, Math.round(cons.length * u))) },
  ];
});

// ───────── logic: logic tab, then DIMACS ─────────
await scene('logic', async (lines) => {
  await open(pg(MODELS.car));
  await ev(() => { const p = document.querySelector('.lab'); window.scrollTo(0, p.getBoundingClientRect().top + scrollY - 70); });
  const dur = TM.logic.dur;
  return [
    ...clickAt(0.4, '.tabs button[data-tab=logic]'),
    ...clickAt(dur * 0.5, '.tabs button[data-tab=cnf]'),
    { at: dur * 0.5 + 1.5, frames: Math.round((dur * 0.5 - 2) * FPS), each: (u) => ev((u) => { const p = document.querySelector('.pane'); p.scrollTop = (p.scrollHeight - p.clientHeight) * u; }, ease(u)) },
  ];
});

// ───────── analysis: dead / false-optional, then uniform samples ─────────
await scene('analysis', async (lines) => {
  const src = fs.readFileSync(new URL('../../docs/examples/cloud.uvl', import.meta.url), 'utf8') + '    Serverless => DynamoDB\n    DynamoDB => !Serverless\n    Runtime => Logs\n';
  await open(pg(src));
  await ev(() => { const p = document.querySelector('.lab'); window.scrollTo(0, p.getBoundingClientRect().top + scrollY - 70); });
  const dur = TM.analysis.dur;
  return [
    ...clickAt(0.4, '.tabs button[data-tab=analysis]'),
    ...clickAt(dur * 0.58, '.tabs button[data-tab=all]'),
    ...clickAt(dur * 0.58 + 2.2, '.pane [data-a=more]'),
  ];
});

// ───────── exercise: solve and check ─────────
await scene('exercise', async (lines) => {
  const page_ = process.env.EX_PAGE || 'lessons/03-uvl-syntax.html';
  await open(`${base}${page_}?lang=${lang}`);
  await ev(() => { const e = document.querySelector('.exercise .btn.primary'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 430); });
  const dur = TM.exercise.dur;
  return [
    ...clickAt(0.4, '.exercise .btn.primary'),
    ...clickAt(dur * 0.35, '.exercise [data-s]'),
    ...clickAt(dur * 0.62, '.exercise .btn.primary'),
  ];
});

await browser.close();
