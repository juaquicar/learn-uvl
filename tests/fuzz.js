// random feature models + constraints: count must equal brute force over all assignments
const U = require('../docs/assets/uvl.js');
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];
let bad = 0;
for (let t = 0; t < 400; t++) {
  let k = 0; const names = [];
  const feat = (d) => {
    const n = 'F' + (k++); names.push(n);
    let s = '    '.repeat(d) + n + '\n';
    if (d < 3 && rnd() < 0.7) {
      const ng = 1 + Math.floor(rnd() * 2);
      for (let g = 0; g < ng; g++) {
        const kind = pick(['mandatory', 'optional', 'alternative', 'or', '[1..2]', '[0..1]', '[2..3]']);
        s += '    '.repeat(d + 1) + kind + '\n';
        const nc = 1 + Math.floor(rnd() * 3);
        for (let c = 0; c < nc && k < 12; c++) s += feat(d + 2);
      }
    }
    return s;
  };
  let src = 'features\n' + feat(1);
  const ops = ['&', '|', '=>', '<=>'];
  const ex = (d) => d === 0 || rnd() < 0.3 ? (rnd() < 0.3 ? '!' : '') + pick(names) : '(' + ex(d - 1) + ' ' + pick(ops) + ' ' + ex(d - 1) + ')';
  const nc = Math.floor(rnd() * 3);
  if (nc) { src += 'constraints\n'; for (let i = 0; i < nc; i++) src += '    ' + ex(3) + '\n'; }
  const m = U.load(src); const a = new U.Analyzer(m);
  const c = a.count();
  // brute force: for each assignment of features, check if some aux assignment exists (aux determined -> count of full models via countCNF with all features fixed)
  let bf = 0n; const n = names.length;
  for (let mask = 0; mask < (1 << n); mask++) {
    const asm = names.map((nm, i) => (mask >> i & 1 ? 1 : -1) * (i + 1));
    const r = U.countCNF(a.cnf.nvars, a.cnf.clauses, asm);
    if (r > 1n) { console.log('aux not determined', src); bad++; }
    bf += r;
  }
  const en = a.all(100000).length;
  if (bf !== c || BigInt(en) !== c) { bad++; console.log('MISMATCH', c, bf, en, '\n' + src); }
  // per-feature & sample sanity
  if (t % 50 === 0) { const r = a.report(); const s = a.sample(5); for (const x of s) if (!a.check(x).ok) { bad++; console.log('bad sample', x, a.check(x)); } }
}
console.log('fuzz done, problems:', bad);
process.exit(bad ? 1 : 0);
