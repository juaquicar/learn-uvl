import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const UVL = require('../docs/assets/uvl.js');
for (const f of process.argv.slice(2)) {
  const t0 = Date.now();
  try {
    const m = UVL.load(fs.readFileSync(f, 'utf8'));
    const a = new UVL.Analyzer(m);
    const c = a.count();
    console.log(f.split('/').pop(), m.features.size, 'features', c.toString().length > 30 ? UVL.prettyBig(c) : c.toString(), a.mode, (Date.now()-t0)+'ms', 'levels', m.levels.join(','), 'skipped', a.cnf.skipped.length);
  } catch (e) { console.log(f, 'ERROR', e.message, e.line, e.col); }
}
