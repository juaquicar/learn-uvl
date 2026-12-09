/*!
 * uvl.js — a small, dependency-free engine for the Universal Variability Language (UVL)
 * for teaching: parser with precise errors, feature-model semantics, CNF/DIMACS encoding,
 * exact #SAT counting (BigInt), analysis operations and uniform random sampling.
 * Works in the browser (window.UVL) and in Node (module.exports).
 * MIT License — part of https://github.com/juaquicar/learn-uvl
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.UVL = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  class UVLError extends Error {
    constructor(msg, line, col) { super(msg); this.line = line; this.col = col; }
  }

  // ───────────────────────────── Lexer ─────────────────────────────
  const KEYWORDS = new Set(['namespace', 'include', 'imports', 'as', 'features', 'constraints', 'constraint',
    'mandatory', 'optional', 'alternative', 'or', 'cardinality', 'Boolean', 'Integer', 'Real', 'String',
    'true', 'false', 'sum', 'avg', 'len', 'floor', 'ceil']);
  const SYMBOLS = ['<=>', '=>', '==', '!=', '<=', '>=', '{', '}', '(', ')', '[', ']', ',', '.', '!', '&', '|', '<', '>', '+', '-', '*', '/', '='];
  const ID_START = /[\p{L}_]/u, ID_PART = /[\p{L}\p{N}_#§%?\\'$]/u;

  /** Tokenise into logical lines with indentation tokens. */
  function lex(src) {
    const toks = [];
    const push = (type, value, line, col) => toks.push({ type, value, line, col });
    const stack = [0];
    let depth = 0; // bracket depth: newlines inside brackets are ignored
    let i = 0, line = 1, col = 1, atLineStart = true, lineHasTokens = false;
    const n = src.length;
    const adv = (k = 1) => { for (let j = 0; j < k; j++) { if (src[i] === '\n') { line++; col = 1; } else col++; i++; } };
    while (i < n) {
      if (atLineStart && depth === 0) {
        // measure indentation
        let w = 0, j = i;
        while (j < n && (src[j] === ' ' || src[j] === '\t')) { w += src[j] === '\t' ? 4 : 1; j++; }
        // blank or comment-only line?
        const rest = src.slice(j, src.indexOf('\n', j) === -1 ? n : src.indexOf('\n', j));
        if (rest.trim() === '' || rest.trimStart().startsWith('//')) {
          const nl = src.indexOf('\n', j);
          if (nl === -1) { i = n; break; }
          while (i <= nl) adv();
          continue;
        }
        if (rest.trimStart().startsWith('/*')) {
          // block comment at line start: skip it without affecting indentation
          adv(j - i);
          const end = src.indexOf('*/', i + 2);
          if (end === -1) throw new UVLError('Unclosed block comment /* … */', line, col);
          while (i < end + 2) adv();
          continue;
        }
        const top = stack[stack.length - 1];
        if (w > top) { stack.push(w); push('INDENT', null, line, 1); }
        else if (w < top) {
          while (stack[stack.length - 1] > w) { stack.pop(); push('DEDENT', null, line, 1); }
          if (stack[stack.length - 1] !== w) throw new UVLError('Inconsistent indentation (does not match any outer level)', line, 1);
        }
        adv(j - i);
        atLineStart = false; lineHasTokens = false;
        continue;
      }
      const c = src[i];
      if (c === '\n') {
        if (depth === 0) { if (lineHasTokens) push('NEWLINE', null, line, col); atLineStart = true; }
        adv(); continue;
      }
      if (c === ' ' || c === '\t' || c === '\r') { adv(); continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') adv(); continue; }
      if (c === '/' && src[i + 1] === '*') {
        const end = src.indexOf('*/', i + 2);
        if (end === -1) throw new UVLError('Unclosed block comment /* … */', line, col);
        while (i < end + 2) adv();
        continue;
      }
      const L = line, C = col;
      lineHasTokens = true;
      if (c === '"') {
        let j = i + 1;
        while (j < n && src[j] !== '"' && src[j] !== '\n') j++;
        if (src[j] !== '"') throw new UVLError('Unclosed quoted name "…"', L, C);
        const v = src.slice(i + 1, j);
        if (v.includes('.')) throw new UVLError('Quoted names cannot contain a dot', L, C);
        push('ID', v, L, C); push_quoted(toks); adv(j - i + 1); continue;
      }
      if (c === "'") {
        let j = i + 1;
        while (j < n && src[j] !== "'" && src[j] !== '\n') j++;
        if (src[j] !== "'") throw new UVLError("Unclosed string literal '…'", L, C);
        push('STRING', src.slice(i + 1, j), L, C); adv(j - i + 1); continue;
      }
      if (c === '[') {
        const m = /^\[\s*(\d+)\s*(?:\.\.\s*(\d+|\*)\s*)?\]/.exec(src.slice(i, i + 40));
        if (m) {
          const lo = +m[1], hi = m[2] === undefined ? lo : (m[2] === '*' ? Infinity : +m[2]);
          push('CARD', { lo, hi, text: m[0].replace(/\s+/g, '') }, L, C); adv(m[0].length); continue;
        }
      }
      if (/[0-9]/.test(c)) {
        const m = /^\d+(\.\d+)?([eE][+-]?\d+)?/.exec(src.slice(i, i + 64));
        push('NUMBER', parseFloat(m[0]), L, C); adv(m[0].length); continue;
      }
      if (ID_START.test(c)) {
        let j = i + 1;
        while (j < n && ID_PART.test(src[j])) j++;
        const v = src.slice(i, j);
        push(KEYWORDS.has(v) ? 'KW' : 'ID', v, L, C); adv(j - i); continue;
      }
      const sym = SYMBOLS.find((s) => src.startsWith(s, i));
      if (sym) {
        if (sym === '(' || sym === '[' || sym === '{') depth++;
        if (sym === ')' || sym === ']' || sym === '}') depth = Math.max(0, depth - 1);
        push('SYM', sym, L, C); adv(sym.length); continue;
      }
      throw new UVLError(`Unexpected character '${c}'`, L, C);
    }
    if (lineHasTokens && !atLineStart) push('NEWLINE', null, line, col);
    while (stack.length > 1) { stack.pop(); push('DEDENT', null, line, 1); }
    push('EOF', null, line, col);
    return toks;
  }
  function push_quoted(toks) { toks[toks.length - 1].quoted = true; }

  // ───────────────────────────── Parser ─────────────────────────────
  const BIN = { '<=>': [1, 'iff'], '=>': [2, 'implies'], '|': [3, 'or'], '&': [4, 'and'],
      '==': [5, 'cmp'], '=': [5, 'cmp'], '!=': [5, 'cmp'], '<': [5, 'cmp'], '>': [5, 'cmp'], '<=': [5, 'cmp'], '>=': [5, 'cmp'],
      '+': [6, 'arith'], '-': [6, 'arith'], '*': [7, 'arith'], '/': [7, 'arith'] };
  function parse(src) {
    const T = lex(src);
    let p = 0;
    const peek = (k = 0) => T[p + k];
    const is = (type, value) => { const t = T[p]; return t.type === type && (value === undefined || t.value === value); };
    const isKW = (v) => is('KW', v);
    const isSym = (v) => is('SYM', v);
    const desc = (t) => t.type === 'NEWLINE' ? 'end of line' : t.type === 'INDENT' ? 'more indentation' : t.type === 'DEDENT' ? 'less indentation'
      : t.type === 'EOF' ? 'end of file' : t.type === 'CARD' ? `'${t.value.text}'` : `'${t.value}'`;
    const fail = (msg, t = T[p]) => { throw new UVLError(msg + ` (found ${desc(t)})`, t.line, t.col); };
    const expect = (type, value, what) => {
      if (!is(type, value)) fail(`Expected ${what || (value !== undefined ? `'${value}'` : type)}`);
      return T[p++];
    };
    const skipNL = () => { while (is('NEWLINE')) p++; };

    const model = { namespace: null, includes: [], imports: [], root: null, constraints: [], features: new Map(), warnings: [] };

    function reference() {
      const first = T[p];
      if (!is('ID')) fail('Expected a name');
      const parts = [T[p++].value];
      while (isSym('.') && (peek(1).type === 'ID')) { p++; parts.push(T[p++].value); }
      return { parts, name: parts.join('.'), line: first.line, col: first.col };
    }

    skipNL();
    if (isKW('namespace')) { p++; model.namespace = reference().name; expect('NEWLINE', undefined, 'end of line'); skipNL(); }
    if (isKW('include')) {
      p++; expect('NEWLINE', undefined, 'end of line after include'); expect('INDENT', undefined, 'an indented list of language levels');
      while (!is('DEDENT')) {
        const t = T[p];
        if (!(is('KW', 'Boolean') || is('ID', 'Arithmetic') || is('ID', 'Type'))) fail('Expected a language level: Boolean, Arithmetic or Type');
        p++;
        let lvl = t.value;
        if (isSym('.')) { p++; if (isSym('*')) { p++; lvl += '.*'; } else { const parts = []; while (is('ID') || is('KW') || isSym('-')) parts.push(T[p++].value); lvl += '.' + parts.join(''); } }
        model.includes.push(lvl);
        expect('NEWLINE', undefined, 'end of line');
      }
      p++; skipNL();
    }
    if (isKW('imports')) {
      p++; expect('NEWLINE', undefined, 'end of line after imports'); expect('INDENT', undefined, 'an indented list of imports');
      while (!is('DEDENT')) {
        const r = reference(); let alias = null;
        if (isKW('as')) { p++; alias = reference().name; }
        model.imports.push({ ns: r.name, alias: alias || r.name });
        expect('NEWLINE', undefined, 'end of line');
      }
      p++; skipNL();
    }
    if (isKW('features')) {
      p++; expect('NEWLINE', undefined, "end of line after 'features'");
      expect('INDENT', undefined, 'an indented root feature');
      model.root = feature(null);
      if (!is('DEDENT')) fail('A feature model has exactly one root feature; this line is at the same level as the root');
      p++; skipNL();
    }
    if (isKW('constraints')) {
      p++; expect('NEWLINE', undefined, "end of line after 'constraints'");
      if (is('INDENT')) {
        p++;
        while (!is('DEDENT')) {
          const t = T[p];
          const c = expr(0);
          c.line = t.line; c.src = srcSlice(t);
          model.constraints.push(c);
          expect('NEWLINE', undefined, 'end of the constraint (one constraint per line)');
        }
        p++;
      }
      skipNL();
    }
    if (!is('EOF')) fail("Expected 'features' or 'constraints' at the top level");

    function srcSlice(t) { return src.split('\n')[t.line - 1].replace(/\/\/.*$/, '').trim(); }

    function feature(parent) {
      const t = T[p];
      const f = { name: null, type: 'Boolean', cardinality: null, attributes: {}, groups: [], parent, line: t.line, abstract: false, children: [] };
      if (is('KW') && /^(Boolean|Integer|Real|String)$/.test(t.value)) { f.type = t.value; p++; }
      if (!is('ID')) fail('Expected a feature name');
      const r = reference(); f.name = r.name; f.quoted = T[p - 1].quoted;
      if (isKW('cardinality')) { p++; const c = expect('CARD', undefined, 'a cardinality like [1..3]'); f.cardinality = c.value; }
      if (isSym('{')) f.attributes = attributes();
      f.abstract = f.attributes.abstract === true;
      if (model.features.has(f.name)) throw new UVLError(`Duplicate feature name '${f.name}' (first defined on line ${model.features.get(f.name).line})`, t.line, t.col);
      model.features.set(f.name, f);
      expect('NEWLINE', undefined, 'end of line after the feature');
      if (is('INDENT')) {
        p++;
        while (!is('DEDENT')) f.groups.push(group(f));
        p++;
      }
      for (const g of f.groups) f.children.push(...g.children);
      return f;
    }

    function group(parent) {
      const t = T[p];
      let kind, card = null;
      if (isKW('mandatory') || isKW('optional') || isKW('alternative') || isKW('or')) { kind = t.value; p++; }
      else if (is('CARD')) { kind = 'cardinality'; card = t.value; p++; }
      else if (is('ID') || (is('KW') && /^(Boolean|Integer|Real|String)$/.test(t.value)))
        fail(`Missing group keyword before feature '${t.value}': children must be inside a group (mandatory, optional, alternative, or, [n..m])`);
      else fail('Expected a group keyword: mandatory, optional, alternative, or, or a cardinality like [1..2]');
      expect('NEWLINE', undefined, 'end of line after the group keyword');
      if (!is('INDENT')) fail(`The '${kind}' group needs at least one child feature, indented below it`);
      p++;
      const g = { kind, card, children: [], line: t.line };
      while (!is('DEDENT')) g.children.push(feature(parent));
      p++;
      if (card && (card.lo > card.hi)) throw new UVLError(`Group cardinality ${card.text}: lower bound greater than upper bound`, t.line, t.col);
      if (card && card.lo > g.children.length) model.warnings.push({ line: t.line, msg: `Group cardinality ${card.text} asks for more children than the ${g.children.length} available: the parent can never be selected` });
      return g;
    }

    function attributes() {
      expect('SYM', '{');
      const out = {};
      while (!isSym('}')) {
        const t = T[p];
        if (isKW('constraint')) { p++; (out.constraint = out.constraint || []).push(expr(0)); }
        else if (isKW('constraints')) {
          p++; expect('SYM', '['); out.constraint = out.constraint || [];
          while (!isSym(']')) { out.constraint.push(expr(0)); if (isSym(',')) p++; else break; }
          expect('SYM', ']');
        } else {
          if (!(is('ID') || is('KW'))) fail('Expected an attribute name');
          const key = T[p++].value;
          if (isSym(',') || isSym('}')) out[key] = true;
          else out[key] = value();
        }
        void t;
        if (isSym(',')) p++; else if (!isSym('}')) fail("Expected ',' or '}' in the attribute list");
      }
      p++;
      return out;
    }

    function value() {
      const t = T[p];
      if (isKW('true')) { p++; return true; }
      if (isKW('false')) { p++; return false; }
      if (is('STRING')) { p++; return t.value; }
      if (isSym('-') && peek(1).type === 'NUMBER') { p += 2; return -peek(-1).value; }
      if (is('NUMBER')) { p++; return t.value; }
      if (is('CARD')) { p++; return t.value.hi === t.value.lo ? [t.value.lo] : [t.value.lo, t.value.hi]; }
      if (isSym('[')) {
        p++; const arr = [];
        while (!isSym(']')) { arr.push(value()); if (isSym(',')) p++; else break; }
        expect('SYM', ']'); return arr;
      }
      if (isSym('{')) return attributes();
      fail('Expected an attribute value (number, \'string\', true/false, [vector] or {attributes})');
    }

    // Pratt parser for constraints and arithmetic expressions
    function expr(minBp) {
      let left = prefix();
      for (;;) {
        const t = T[p];
        if (t.type !== 'SYM' || !BIN[t.value]) break;
        const [bp] = BIN[t.value];
        if (bp <= minBp) break;
        p++;
        const right = expr(bp); // left-associative
        const op = t.value === '=' ? '==' : t.value;
        left = { op, a: left, b: right };
      }
      return left;
    }
    function prefix() {
      const t = T[p];
      if (isSym('!')) { p++; return { op: '!', a: expr(4.5) }; }
      if (isSym('(')) { p++; const e = expr(0); expect('SYM', ')', "')'"); return e; }
      if (isSym('-')) { p++; const e = prefix(); return { op: 'neg', a: e }; }
      if (is('NUMBER')) { p++; return { op: 'num', v: t.value }; }
      if (is('STRING')) { p++; return { op: 'str', v: t.value }; }
      if (isKW('true') || isKW('false')) { p++; return { op: 'bool', v: t.value === 'true' }; }
      if (isKW('sum') || isKW('avg') || isKW('len') || isKW('floor') || isKW('ceil')) {
        p++; expect('SYM', '(', "'('");
        const args = [];
        while (!isSym(')')) { args.push(t.value === 'floor' || t.value === 'ceil' ? expr(0) : reference().name); if (isSym(',')) p++; else break; }
        expect('SYM', ')', "')'");
        return { op: t.value, args };
      }
      if (is('ID')) { const r = reference(); return { op: 'ref', name: r.name, line: r.line, col: r.col }; }
      fail('Expected a feature name, a number, ! or (');
    }
    return model;
  }

  // ───────────────────── Semantic checks & language levels ─────────────────────
  function analyseLevels(m) {
    const used = new Set(['Boolean']);
    const visit = (f) => {
      if (f.type !== 'Boolean') used.add('Type');
      if (f.cardinality) used.add('Arithmetic.feature-cardinality');
      for (const g of f.groups) { if (g.kind === 'cardinality') used.add('Boolean.group-cardinality'); g.children.forEach(visit); }
    };
    if (m.root) visit(m.root);
    const walk = (e) => {
      if (!e) return;
      if (e.op === 'cmp' || ['==', '!=', '<', '>', '<=', '>='].includes(e.op)) used.add('Arithmetic');
      if (['+', '-', '*', '/', 'neg'].includes(e.op)) used.add('Arithmetic');
      if (['sum', 'avg'].includes(e.op)) used.add('Arithmetic.aggregate-function');
      if (['floor', 'ceil'].includes(e.op)) used.add('Arithmetic.aggregate-function');
      if (e.op === 'len' || e.op === 'str') used.add('Type.string-constraints');
      walk(e.a); walk(e.b); (e.args || []).forEach((x) => typeof x === 'object' && walk(x));
    };
    m.constraints.forEach(walk);
    for (const f of m.features.values()) (f.attributes.constraint || []).forEach(walk);
    return [...used];
  }

  function resolveRefs(m) {
    const aliases = new Set(m.imports.map((x) => x.alias));
    const check = (e, ctx) => {
      if (!e) return;
      if (e.op === 'ref') {
        if (m.features.has(e.name)) { e.kind = 'feature'; return; }
        const dot = e.name.lastIndexOf('.');
        if (dot > 0 && m.features.has(e.name.slice(0, dot))) { e.kind = 'attribute'; e.feature = e.name.slice(0, dot); e.attr = e.name.slice(dot + 1); return; }
        if (dot > 0 && aliases.has(e.name.split('.')[0])) { e.kind = 'imported'; return; }
        if (ctx === 'arith') { e.kind = 'attrname'; return; }
        const close = [...m.features.keys()].find((k) => k.toLowerCase() === e.name.toLowerCase());
        throw new UVLError(`Unknown feature '${e.name}' in constraint` + (close ? ` — did you mean '${close}'?` : ''), e.line, e.col);
      }
      const arith = ['==', '!=', '<', '>', '<=', '>=', '+', '-', '*', '/', 'neg', 'floor', 'ceil'].includes(e.op);
      check(e.a, arith ? 'arith' : ctx); check(e.b, arith ? 'arith' : ctx);
      (e.args || []).forEach((x) => typeof x === 'object' && check(x, 'arith'));
    };
    m.constraints.forEach((c) => check(c, 'bool'));
    for (const f of m.features.values()) (f.attributes.constraint || []).forEach((c) => check(c, 'bool'));
  }

  function isBooleanExpr(e) {
    if (!e) return true;
    if (e.op === 'ref') return e.kind === 'feature';
    if (e.op === 'bool') return true;
    if (['!', '&', '|', '=>', '<=>'].includes(e.op)) return isBooleanExpr(e.a) && isBooleanExpr(e.b);
    return false;
  }

  // ───────────────────────────── Encoding to CNF ─────────────────────────────
  function toCNF(m) {
    const names = [...m.features.keys()];
    const id = new Map(names.map((n, i) => [n, i + 1]));
    let nvars = names.length;
    const clauses = [];
    const origin = []; // human-readable reason per clause
    const add = (cl, why) => { clauses.push(cl); origin.push(why); };
    const skipped = [];
    const warnings = [];
    if (!m.root) return { names, id, nvars, clauses, origin, skipped, warnings, aux: 0 };
    add([id.get(m.root.name)], `root: ${m.root.name}`);
    const visit = (f) => {
      const p = id.get(f.name);
      if (f.cardinality) warnings.push(`'${f.name}' has feature cardinality ${f.cardinality.text}: counted as present/absent (Boolean abstraction)`);
      if (f.type !== 'Boolean') warnings.push(`'${f.name}' is ${f.type}: its value is not enumerated, only its presence`);
      for (const g of f.groups) {
        const cs = g.children.map((c) => id.get(c.name));
        for (const c of g.children) add([-id.get(c.name), p], `${c.name} ⇒ ${f.name} (child needs parent)`);
        if (g.kind === 'mandatory') for (const c of g.children) add([-p, id.get(c.name)], `${f.name} ⇒ ${c.name} (mandatory)`);
        else if (g.kind === 'or') add([-p, ...cs], `${f.name} ⇒ at least one of its or-group`);
        else if (g.kind === 'alternative') {
          add([-p, ...cs], `${f.name} ⇒ one of its alternative group`);
          for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++)
            add([-cs[i], -cs[j]], `alternative: not both ${g.children[i].name} and ${g.children[j].name}`);
        } else if (g.kind === 'cardinality') {
          const { lo, hi } = g.card; const k = cs.length;
          if (k > 18) { warnings.push(`group ${g.card.text} under '${f.name}' has ${k} children: encoding skipped`); continue; }
          // at most hi: every subset of size hi+1 cannot be all true
          if (hi < k) for (const s of subsets(cs, hi + 1)) add(s.map((x) => -x), `[${lo}..${hi === Infinity ? '*' : hi}] under ${f.name}: at most ${hi}`);
          // at least lo when parent selected: every subset of size k-lo+1 has a true one
          if (lo > k) { add([-p], `[${lo}..${hi === Infinity ? '*' : hi}] under ${f.name}: needs more children than exist`); continue; }
          if (lo > 0) for (const s of subsets(cs, k - lo + 1)) add([-p, ...s], `[${lo}..${hi === Infinity ? '*' : hi}] under ${f.name}: at least ${lo}`);
        }
        g.children.forEach(visit);
      }
    };
    visit(m.root);
    // cross-tree constraints (Boolean ones); attribute-attached constraints too
    const all = [...m.constraints.map((c) => ({ c, src: c.src }))];
    for (const f of m.features.values()) for (const c of (f.attributes.constraint || [])) all.push({ c, src: `{constraint} on ${f.name}` });
    for (const { c, src } of all) {
      if (!isBooleanExpr(c)) { skipped.push({ src, c }); continue; }
      const cnf = toClauses(c);
      if (cnf) cnf.forEach((cl) => add(cl, src));
      else { // Tseitin with full equivalences: auxiliaries are determined, count preserved
        const top = tseitin(c);
        add([top], src);
      }
    }
    function lit(e) { return id.get(e.name); }
    // NNF distribution if small
    function toClauses(e) {
      const nnf = NNF(e, false);
      const out = dist(nnf);
      if (!out || out.length > 64) return null;
      return out.map((cl) => [...new Set(cl)]).filter((cl) => !cl.some((x) => cl.includes(-x)));
    }
    function NNF(e, neg) {
      switch (e.op) {
        case 'ref': return { op: 'lit', v: neg ? -lit(e) : lit(e) };
        case 'bool': return { op: 'const', v: e.v !== neg };
        case '!': return NNF(e.a, !neg);
        case '&': return { op: neg ? '|' : '&', a: NNF(e.a, neg), b: NNF(e.b, neg) };
        case '|': return { op: neg ? '&' : '|', a: NNF(e.a, neg), b: NNF(e.b, neg) };
        case '=>': return neg ? { op: '&', a: NNF(e.a, false), b: NNF(e.b, true) } : { op: '|', a: NNF(e.a, true), b: NNF(e.b, false) };
        case '<=>': return neg
          ? { op: '|', a: { op: '&', a: NNF(e.a, false), b: NNF(e.b, true) }, b: { op: '&', a: NNF(e.a, true), b: NNF(e.b, false) } }
          : { op: '&', a: { op: '|', a: NNF(e.a, true), b: NNF(e.b, false) }, b: { op: '|', a: NNF(e.a, false), b: NNF(e.b, true) } };
      }
      throw new Error('bad op ' + e.op);
    }
    function dist(e) {
      if (e.op === 'lit') return [[e.v]];
      if (e.op === 'const') return e.v ? [] : [[]];
      const A = dist(e.a), B = dist(e.b);
      if (!A || !B) return null;
      if (e.op === '&') return A.concat(B);
      if (A.length * B.length > 64) return null;
      const r = []; for (const x of A) for (const y of B) r.push(x.concat(y)); return r;
    }
    function tseitin(e) {
      if (e.op === 'ref') return lit(e);
      if (e.op === '!') return -tseitin(e.a);
      if (e.op === 'bool') { const v = ++nvars; add([e.v ? v : -v], 'constant'); return v; }
      const a = tseitin(e.a), b = tseitin(e.b), v = ++nvars;
      const why = 'auxiliary (Tseitin) definition';
      if (e.op === '&') { add([-v, a], why); add([-v, b], why); add([v, -a, -b], why); }
      else if (e.op === '|') { add([-v, a, b], why); add([v, -a], why); add([v, -b], why); }
      else if (e.op === '=>') { add([-v, -a, b], why); add([v, a], why); add([v, -b], why); }
      else if (e.op === '<=>') { add([-v, -a, b], why); add([-v, a, -b], why); add([v, a, b], why); add([v, -a, -b], why); }
      return v;
    }
    return { names, id, nvars, clauses, origin, skipped, warnings, aux: nvars - names.length };
  }
  function* subsets(arr, k) {
    const n = arr.length; if (k > n || k <= 0) return;
    const idx = Array.from({ length: k }, (_, i) => i);
    for (;;) {
      yield idx.map((i) => arr[i]);
      let i = k - 1; while (i >= 0 && idx[i] === i + n - k) i--;
      if (i < 0) return; idx[i]++; for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1;
    }
  }

  // ───────────────────────────── #SAT counter ─────────────────────────────
  // Exhaustive DPLL with unit propagation, component decomposition and component caching.
  function countCNF(nvars, clauses, assumptions = [], opts = {}) {
    const assign = new Int8Array(nvars + 1);
    for (const a of assumptions) {
      const v = Math.abs(a), s = a > 0 ? 1 : -1;
      if (assign[v] && assign[v] !== s) return 0n;
      assign[v] = s;
    }
    const cache = new Map();
    let steps = 0; const budget = opts.budget || 5e6;
    // simplify clauses under an assignment; returns null on conflict
    function simplify(cls, asg) {
      const out = [];
      for (const cl of cls) {
        let sat = false; const rest = [];
        for (const l of cl) { const v = asg[Math.abs(l)]; if (!v) rest.push(l); else if ((l > 0) === (v > 0)) { sat = true; break; } }
        if (sat) continue;
        if (!rest.length) return null;
        out.push(rest);
      }
      return out;
    }
    function count(cls, vars) { // vars: array of free variables relevant to this sub-problem
      if (++steps > budget) throw new Error('budget exceeded');
      // unit propagation
      const local = new Map();
      let changed = true;
      while (changed) {
        changed = false;
        const next = [];
        for (const cl of cls) {
          let sat = false; const rest = [];
          for (const l of cl) { const v = local.get(Math.abs(l)); if (v === undefined) rest.push(l); else if ((l > 0) === v) { sat = true; break; } }
          if (sat) continue;
          if (!rest.length) return 0n;
          if (rest.length === 1) { local.set(Math.abs(rest[0]), rest[0] > 0); changed = true; continue; }
          next.push(rest);
        }
        cls = next;
      }
      const free = vars.filter((v) => !local.has(v));
      if (!cls.length) return 1n << BigInt(free.length);
      // components over the clause graph
      const inCl = new Set(); for (const cl of cls) for (const l of cl) inCl.add(Math.abs(l));
      const loose = free.filter((v) => !inCl.has(v)).length;
      const comps = components(cls);
      let total = 1n << BigInt(loose);
      for (const comp of comps) {
        const key = comp.cls.map((c) => c.slice().sort((a, b) => a - b).join(',')).sort().join(';');
        let r = cache.get(key);
        if (r === undefined) {
          // branch on the most frequent variable
          const freq = new Map(); for (const cl of comp.cls) for (const l of cl) freq.set(Math.abs(l), (freq.get(Math.abs(l)) || 0) + 1);
          let best = 0, bf = -1; for (const [v, f] of freq) if (f > bf) { bf = f; best = v; }
          const rest = comp.vars.filter((v) => v !== best);
          r = 0n;
          for (const val of [best, -best]) {
            const sub = [];
            let bad = false;
            for (const cl of comp.cls) {
              if (cl.includes(val)) continue;
              const nc = cl.filter((l) => l !== -val);
              if (!nc.length) { bad = true; break; }
              sub.push(nc);
            }
            if (!bad) r += count(sub, rest);
          }
          cache.set(key, r);
        }
        if (r === 0n) return 0n;
        total *= r;
      }
      return total;
    }
    function components(cls) {
      const parent = new Map();
      const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
      for (const cl of cls) for (const l of cl) { const v = Math.abs(l); if (!parent.has(v)) parent.set(v, v); }
      for (const cl of cls) { const a = find(Math.abs(cl[0])); for (const l of cl) { const b = find(Math.abs(l)); if (a !== b) parent.set(b, a); } }
      const groups = new Map();
      for (const cl of cls) { const r = find(Math.abs(cl[0])); if (!groups.has(r)) groups.set(r, { cls: [], vars: new Set() }); const g = groups.get(r); g.cls.push(cl); cl.forEach((l) => g.vars.add(Math.abs(l))); }
      return [...groups.values()].map((g) => ({ cls: g.cls, vars: [...g.vars] }));
    }
    const s = simplify(clauses, assign);
    if (!s) return 0n;
    const vars = []; for (let v = 1; v <= nvars; v++) if (!assign[v]) vars.push(v);
    return count(s, vars);
  }

  // enumerate all satisfying assignments over the first `nfeat` variables (aux are determined)
  function enumerate(nvars, clauses, nfeat, limit = 100000, assumptions = []) {
    const out = [];
    const asg = new Int8Array(nvars + 1);
    for (const a of assumptions) asg[Math.abs(a)] = a > 0 ? 1 : -1;
    const watch = clauses;
    function ok() {
      for (const cl of watch) {
        let sat = false, open = false;
        for (const l of cl) { const v = asg[Math.abs(l)]; if (!v) { open = true; } else if ((l > 0) === (v > 0)) { sat = true; break; } }
        if (!sat && !open) return false;
      }
      return true;
    }
    function rec(v) {
      if (out.length >= limit) return;
      if (!ok()) return;
      if (v > nvars) { out.push(Array.from(asg.slice(1, nfeat + 1), (x) => x > 0)); return; }
      if (asg[v]) return rec(v + 1);
      asg[v] = 1; rec(v + 1); asg[v] = -1; rec(v + 1); asg[v] = 0;
    }
    rec(1);
    return out;
  }

  // ───────────────────── Evaluation of arithmetic constraints ─────────────────────
  function evalExpr(e, m, sel) { // sel: Map name -> boolean
    const num = (x) => (typeof x === 'number' ? x : x === true ? 1 : 0);
    switch (e.op) {
      case 'num': case 'str': case 'bool': return e.v;
      case 'ref':
        if (e.kind === 'feature') return !!sel.get(e.name);
        if (e.kind === 'attribute') { const v = m.features.get(e.feature).attributes[e.attr]; return v === undefined ? 0 : v; }
        throw new Error('unsupported reference ' + e.name);
      case '!': return !evalExpr(e.a, m, sel);
      case '&': return evalExpr(e.a, m, sel) && evalExpr(e.b, m, sel);
      case '|': return evalExpr(e.a, m, sel) || evalExpr(e.b, m, sel);
      case '=>': return !evalExpr(e.a, m, sel) || evalExpr(e.b, m, sel);
      case '<=>': return evalExpr(e.a, m, sel) === evalExpr(e.b, m, sel);
      case '==': return evalExpr(e.a, m, sel) === evalExpr(e.b, m, sel);
      case '!=': return evalExpr(e.a, m, sel) !== evalExpr(e.b, m, sel);
      case '<': return num(evalExpr(e.a, m, sel)) < num(evalExpr(e.b, m, sel));
      case '>': return num(evalExpr(e.a, m, sel)) > num(evalExpr(e.b, m, sel));
      case '<=': return num(evalExpr(e.a, m, sel)) <= num(evalExpr(e.b, m, sel));
      case '>=': return num(evalExpr(e.a, m, sel)) >= num(evalExpr(e.b, m, sel));
      case '+': return num(evalExpr(e.a, m, sel)) + num(evalExpr(e.b, m, sel));
      case '-': return num(evalExpr(e.a, m, sel)) - num(evalExpr(e.b, m, sel));
      case '*': return num(evalExpr(e.a, m, sel)) * num(evalExpr(e.b, m, sel));
      case '/': return num(evalExpr(e.a, m, sel)) / num(evalExpr(e.b, m, sel));
      case 'neg': return -num(evalExpr(e.a, m, sel));
      case 'floor': return Math.floor(num(evalExpr(e.args[0], m, sel)));
      case 'ceil': return Math.ceil(num(evalExpr(e.args[0], m, sel)));
      case 'len': { const v = attrOf(e.args[0], m); return typeof v === 'string' ? v.length : 0; }
      case 'sum': case 'avg': {
        // sum(attr) over all selected features, or sum(Feature, attr) over the selected subtree of Feature
        const attr = e.args[e.args.length - 1];
        let scope = [...m.features.values()];
        if (e.args.length === 2) { const r = m.features.get(e.args[0]); scope = []; const w = (f) => { scope.push(f); f.children.forEach(w); }; if (r) w(r); }
        const vals = scope.filter((f) => sel.get(f.name) && typeof f.attributes[attr] === 'number').map((f) => f.attributes[attr]);
        const s = vals.reduce((a, b) => a + b, 0);
        return e.op === 'sum' ? s : (vals.length ? s / vals.length : 0);
      }
    }
    throw new Error('cannot evaluate ' + e.op);
  }
  function attrOf(name, m) { const d = name.lastIndexOf('.'); const f = m.features.get(name.slice(0, d)); return f ? f.attributes[name.slice(d + 1)] : undefined; }
  function evaluable(e, m) {
    if (!e) return true;
    if (typeof e === 'string') { // reference argument of an aggregate / len
      const f = m.features.get(e); if (f) return f.type === 'Boolean';
      const d = e.lastIndexOf('.'); return d < 0 || m.features.has(e.slice(0, d));
    }
    if (e.op === 'ref') {
      if (e.kind === 'feature') return m.features.get(e.name).type === 'Boolean';
      return e.kind === 'attribute';
    }
    if ((e.op === 'sum' || e.op === 'avg') && e.args.length === 2 && !m.features.has(e.args[0])) return false;
    if ((e.op === 'sum' || e.op === 'avg')) return true;
    return evaluable(e.a, m) && evaluable(e.b, m) && (e.args || []).every((x) => evaluable(x, m));
  }

  // ───────────────────────────── Analyzer ─────────────────────────────
  class Analyzer {
    constructor(model) {
      this.model = model;
      this.cnf = toCNF(model);
      this.names = this.cnf.names;
      this.arith = this.cnf.skipped.filter((s) => evaluable(s.c, model));
      this.ignored = this.cnf.skipped.filter((s) => !evaluable(s.c, model));
      this.mode = 'sat';
      if (this.arith.length) {
        const all = enumerate(this.cnf.nvars, this.cnf.clauses, this.names.length, 200001);
        if (all.length > 200000) { this.mode = 'sat'; this.ignored.push(...this.arith); this.arith = []; this.note = 'Too many configurations to evaluate arithmetic constraints by enumeration: they are ignored.'; }
        else {
          this.mode = 'enum';
          this.configs = all.filter((c) => {
            const sel = new Map(this.names.map((n, i) => [n, c[i]]));
            return this.arith.every((s) => evalExpr(s.c, model, sel) === true);
          });
        }
      }
    }
    idx(name) { return this.names.indexOf(name); }
    toAssumptions(choices) { // choices: {name: true|false}
      return Object.entries(choices).filter(([, v]) => v !== undefined && v !== null).map(([n, v]) => (this.cnf.id.get(n)) * (v ? 1 : -1));
    }
    count(choices = {}) {
      if (!this.model.root) return 0n;
      if (this.mode === 'enum') {
        const ch = Object.entries(choices).filter(([, v]) => v !== undefined && v !== null).map(([n, v]) => [this.idx(n), v]);
        let k = 0; for (const c of this.configs) if (ch.every(([i, v]) => c[i] === v)) k++;
        return BigInt(k);
      }
      return countCNF(this.cnf.nvars, this.cnf.clauses, this.toAssumptions(choices));
    }
    /** For every feature: number of valid configurations containing it (under choices). */
    perFeature(choices = {}) {
      const total = this.count(choices);
      const res = {};
      for (const n of this.names) {
        if (choices[n] === true) res[n] = total; else if (choices[n] === false) res[n] = 0n;
        else res[n] = total === 0n ? 0n : this.count({ ...choices, [n]: true });
      }
      return { total, per: res };
    }
    /** core, dead, false-optional, variant; void model; commonality */
    report(choices = {}) {
      const { total, per } = this.perFeature(choices);
      const core = [], dead = [], falseOptional = [], variant = [];
      const optional = this.optionalSet();
      for (const n of this.names) {
        if (total === 0n) continue;
        if (per[n] === total) { core.push(n); if (optional.has(n)) falseOptional.push(n); }
        else if (per[n] === 0n) dead.push(n);
        else variant.push(n);
      }
      return { total, per, core, dead, falseOptional, variant, void: total === 0n };
    }
    optionalSet() { // features that the tree alone does not force
      const s = new Set();
      const visit = (f, forced) => { if (!forced) s.add(f.name); for (const g of f.groups) for (const c of g.children) visit(c, forced && g.kind === 'mandatory'); };
      if (this.model.root) visit(this.model.root, true);
      return s;
    }
    /** Uniform random sample of k configurations. */
    sample(k = 1, choices = {}, rnd = Math.random) {
      const out = [];
      if (this.mode === 'enum') {
        const ch = Object.entries(choices).filter(([, v]) => v != null).map(([n, v]) => [this.idx(n), v]);
        const pool = this.configs.filter((c) => ch.every(([i, v]) => c[i] === v));
        for (let i = 0; i < k && pool.length; i++) out.push(this.names.filter((_, j) => pool[Math.floor(rnd() * pool.length)][j]));
        return out;
      }
      for (let s = 0; s < k; s++) {
        const cur = { ...choices };
        let total = this.count(cur);
        if (total === 0n) return out;
        for (const n of this.names) {
          if (cur[n] != null) continue;
          const t = this.count({ ...cur, [n]: true });
          const r = randBig(total, rnd);
          if (r < t) { cur[n] = true; total = t; } else { cur[n] = false; total -= t; }
        }
        out.push(this.names.filter((n) => cur[n]));
      }
      return out;
    }
    /** List all valid configurations (small models only). */
    all(limit = 512, choices = {}) {
      if (this.mode === 'enum') return this.configs.slice(0, limit).map((c) => this.names.filter((_, j) => c[j]));
      return enumerate(this.cnf.nvars, this.cnf.clauses, this.names.length, limit, this.toAssumptions(choices)).map((c) => this.names.filter((_, j) => c[j]));
    }
    /** Is a full configuration (set of selected names) valid? returns {ok, reasons[]} */
    check(selected) {
      const sel = new Set(selected);
      const reasons = [];
      this.cnf.clauses.forEach((cl, i) => {
        if (cl.some((l) => Math.abs(l) > this.names.length)) return;
        const sat = cl.some((l) => (l > 0) === sel.has(this.names[Math.abs(l) - 1]));
        if (!sat) reasons.push(this.cnf.origin[i]);
      });
      const auxOk = this.cnf.aux === 0 || this.count(Object.fromEntries(this.names.map((n) => [n, sel.has(n)]))) > 0n;
      if (!auxOk && !reasons.length) reasons.push('a cross-tree constraint is violated');
      if (this.mode === 'enum') {
        const m = new Map(this.names.map((n) => [n, sel.has(n)]));
        for (const s of this.arith) if (evalExpr(s.c, this.model, m) !== true) reasons.push(s.src);
      }
      return { ok: !reasons.length, reasons: [...new Set(reasons)] };
    }
    dimacs() {
      const { names, nvars, clauses } = this.cnf;
      let s = `c CNF encoding of ${this.model.namespace || this.model.root?.name || 'model'} generated by uvl.js\n`;
      names.forEach((n, i) => { s += `c ${i + 1} ${n}\n`; });
      for (let v = names.length + 1; v <= nvars; v++) s += `c ${v} __aux${v - names.length}\n`;
      s += `p cnf ${nvars} ${clauses.length}\n`;
      for (const cl of clauses) s += cl.join(' ') + ' 0\n';
      return s;
    }
  }
  function randBig(max, rnd) { // uniform in [0, max)
    if (max <= BigInt(Number.MAX_SAFE_INTEGER)) return BigInt(Math.floor(rnd() * Number(max)));
    const digits = max.toString().length + 8;
    let s = ''; for (let i = 0; i < digits; i++) s += Math.floor(rnd() * 10);
    return BigInt(s) % max;
  }

  // ───────────────────────────── Public API ─────────────────────────────
  function load(src) {
    const m = parse(src);
    resolveRefs(m);
    m.levels = analyseLevels(m);
    if (m.includes.length) {
      const declared = m.includes;
      const rank = { Boolean: 0, Arithmetic: 1, Type: 2 };
      const covered = (u) => declared.some((d) => {
        const [dm, dn] = d.split('.'), [um, un] = u.split('.');
        if (rank[dm] > rank[um]) return true;
        if (dm !== um) return false;
        return !dn || dn === '*' || !un || dn === un;
      });
      for (const u of m.levels) if (u !== 'Boolean' && !covered(u)) m.warnings.push({ line: 1, msg: `The model uses ${u} but does not include it` });
    }
    return m;
  }
  function format(m) { // pretty-print a model back to canonical UVL
    const q = (n) => (/^[\p{L}_][\p{L}\p{N}_]*$/u.test(n) && !KEYWORDS.has(n) ? n : `"${n}"`);
    const val = (v) => (typeof v === 'string' ? `'${v}'` : Array.isArray(v) ? `[${v.map(val).join(', ')}]` : typeof v === 'object' ? attrs(v) : String(v));
    const attrs = (a) => { const e = Object.entries(a).map(([k, v]) => (k === 'constraint' ? v.map((c) => 'constraint ' + exprToString(c)).join(', ') : v === true ? k : `${k} ${val(v)}`)); return e.length ? '{' + e.join(', ') + '}' : ''; };
    let out = '';
    if (m.namespace) out += `namespace ${m.namespace}\n\n`;
    if (m.includes.length) out += 'include\n' + m.includes.map((x) => `    ${x}\n`).join('') + '\n';
    if (m.root) {
      out += 'features\n';
      const w = (f, d) => {
        const at = attrs(f.attributes);
        out += '    '.repeat(d) + (f.type !== 'Boolean' ? f.type + ' ' : '') + q(f.name) + (f.cardinality ? ` cardinality ${f.cardinality.text}` : '') + (at ? ' ' + at : '') + '\n';
        for (const g of f.groups) { out += '    '.repeat(d + 1) + (g.kind === 'cardinality' ? g.card.text : g.kind) + '\n'; g.children.forEach((c) => w(c, d + 2)); }
      };
      w(m.root, 1);
    }
    if (m.constraints.length) out += '\nconstraints\n' + m.constraints.map((c) => '    ' + exprToString(c) + '\n').join('');
    return out;
  }
  function exprToString(e, parentBp = 0) {
    const bp = { '<=>': 1, '=>': 2, '|': 3, '&': 4, '==': 5, '!=': 5, '<': 5, '>': 5, '<=': 5, '>=': 5, '+': 6, '-': 6, '*': 7, '/': 7 }[e.op];
    if (bp) { const s = `${exprToString(e.a, bp - 0.5)} ${e.op} ${exprToString(e.b, bp)}`; return bp <= parentBp ? `(${s})` : s; }
    switch (e.op) {
      case '!': return '!' + exprToString(e.a, 9);
      case 'neg': return '-' + exprToString(e.a, 9);
      case 'ref': return /^[\p{L}_][\p{L}\p{N}_.]*$/u.test(e.name) ? e.name : `"${e.name}"`;
      case 'num': return String(e.v);
      case 'str': return `'${e.v}'`;
      case 'bool': return String(e.v);
      default: return `${e.op}(${e.args.map((a) => (typeof a === 'string' ? a : exprToString(a))).join(', ')})`;
    }
  }
  function prettyBig(b) {
    const s = b.toString();
    if (s.length <= 15) return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${s[0]}.${s.slice(1, 4)} × 10^${s.length - 1}`;
  }

  return { lex, parse, load, toCNF, countCNF, enumerate, Analyzer, UVLError, format, exprToString, prettyBig, subsets };
});
