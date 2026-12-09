// Validate every HTML page: no JS errors, every lab model parses, every exercise's solution passes its own check.
// usage: node tests/validate_pages.mjs [docs/lessons/03-uvl-syntax.html ...]   (default: all pages)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const puppeteer = require('../tools/video/node_modules/puppeteer-core');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let files = process.argv.slice(2).map((f) => path.resolve(f));
if (!files.length) files = [...fs.readdirSync(`${ROOT}/docs`).filter((f) => f.endsWith('.html')).map((f) => `${ROOT}/docs/${f}`),
  ...fs.readdirSync(`${ROOT}/docs/lessons`).filter((f) => f.endsWith('.html')).map((f) => `${ROOT}/docs/lessons/${f}`)];
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
let problems = 0;
for (const f of files) {
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto('file://' + f + '?lang=en', { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 1200));
  const r = await p.evaluate(async () => {
    const out = { labs: 0, labErrors: [], exercises: 0, exFail: [], quizzes: 0, quizBad: [], i18n: [] };
    document.querySelectorAll('.lab').forEach((lab, i) => {
      if (lab.closest('.exercise')) return;
      out.labs++;
      const err = lab.querySelector('.status .msg-err');
      const expect = lab.closest('[data-expect-error]');
      if (err && !expect) out.labErrors.push(`lab #${i}: ${err.textContent}`);
      if (expect && !err && !lab.querySelector('.status .msg-void')) out.labErrors.push(`lab #${i}: expected an error or a void model, got none`);
    });
    for (const ex of document.querySelectorAll('.exercise')) {
      out.exercises++;
      const s = [...ex.querySelectorAll('button')].find((x) => x.dataset.s !== undefined);
      const title = (ex.querySelector('h4') || {}).textContent;
      if (!s) { out.exFail.push(`${title}: no .solution`); continue; }
      s.click();
      await new Promise((r) => setTimeout(r, 700));
      ex.querySelector('.btn.primary').click();
      const res = ex.querySelector('.result');
      if (!res.classList.contains('ok')) out.exFail.push(`${title}: ${res.textContent}`);
    }
    document.querySelectorAll('.quiz').forEach((q, i) => {
      out.quizzes++;
      const n = q.querySelectorAll('ol > li').length, a = +q.dataset.answer;
      if (!(a >= 1 && a <= n)) out.quizBad.push(`quiz #${i}: data-answer=${q.dataset.answer} with ${n} options`);
      if (!q.querySelector('.why')) out.quizBad.push(`quiz #${i}: no .why explanation`);
    });
    // every .es should have an .en sibling-ish: rough count check
    const es = document.querySelectorAll('.es').length, en = document.querySelectorAll('.en').length;
    if (es !== en) out.i18n.push(`.es=${es} .en=${en}`);
    return out;
  });
  const bad = errs.length + r.labErrors.length + r.exFail.length + r.quizBad.length + r.i18n.length;
  problems += bad;
  console.log(`${bad ? '✖' : '✔'} ${path.relative(ROOT, f)}: ${r.labs} labs, ${r.exercises} exercises, ${r.quizzes} quizzes`);
  for (const x of [...errs, ...r.labErrors, ...r.exFail, ...r.quizBad, ...r.i18n]) console.log('    ' + x);
  await p.close();
}
await b.close();
console.log(problems ? `${problems} problem(s)` : 'all pages OK');
process.exit(problems ? 1 : 0);
