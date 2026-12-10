/*!
 * ui.js — page chrome, i18n, syntax highlighting and interactive widgets for learn-uvl.
 * Widgets: <script type="text/uvl" data-lab>, .quiz, .exercise, pre.code.uvl
 * MIT License — https://github.com/juaquicar/learn-uvl
 */
(function () {
  'use strict';
  const UVL = window.UVL;
  const ROOT = document.currentScript.src.replace(/assets\/ui\.js.*$/, '');
  const REPO = 'https://github.com/juaquicar/learn-uvl';
  const COUNTLESS = 'https://github.com/juaquicar/countless';

  const LESSONS = [
    ['01-variability', 'Variabilidad y líneas de producto', 'Variability and product lines', 'Por qué el software configurable necesita un modelo.', 'Why configurable software needs a model.'],
    ['02-feature-models', 'Modelos de características', 'Feature models', 'Árbol, notación FODA y semántica: configuraciones válidas.', 'Tree, FODA notation and semantics: valid configurations.'],
    ['03-uvl-syntax', 'Sintaxis UVL: features y grupos', 'UVL syntax: features and groups', 'Indentación, nombres, mandatory, optional, alternative, or, [n..m].', 'Indentation, names, mandatory, optional, alternative, or, [n..m].'],
    ['04-constraints', 'Restricciones cross-tree', 'Cross-tree constraints', 'requires, excludes, equivalencias y precedencia de operadores.', 'requires, excludes, equivalences and operator precedence.'],
    ['05-attributes-types', 'Atributos, tipos y cardinalidades', 'Attributes, types and cardinalities', 'Metadatos, features tipadas, clones y expresiones aritméticas.', 'Metadata, typed features, clones and arithmetic expressions.'],
    ['06-language-levels', 'Niveles, namespaces e imports', 'Levels, namespaces and imports', 'include, niveles del lenguaje y composición de modelos.', 'include, language levels and model composition.'],
    ['07-semantics', 'Semántica: de UVL a lógica', 'Semantics: from UVL to logic', 'Fórmulas proposicionales, CNF, Tseitin y DIMACS.', 'Propositional formulas, CNF, Tseitin and DIMACS.'],
    ['08-analysis', 'Análisis automatizado', 'Automated analysis', 'Modelo vacío, features muertas, core, falsas opcionales, muestreo.', 'Void models, dead, core and false-optional features, sampling.'],
    ['09-tooling', 'Ecosistema y herramientas', 'Ecosystem and tooling', 'flamapy, UVLHub, FeatureIDE, parsers, VS Code, CI.', 'flamapy, UVLHub, FeatureIDE, parsers, VS Code, CI.'],
    ['10-modeling', 'Modelar bien: patrones y errores', 'Modelling well: patterns and pitfalls', 'Buenas prácticas, smells, refactorings y un caso real.', 'Good practice, smells, refactorings and a real case.'],
    ['11-counting', 'Contar configuraciones: hacia countless', 'Counting configurations: towards countless', '#SAT, d-DNNF, conteo exacto y muestreo uniforme.', '#SAT, d-DNNF, exact counting and uniform sampling.'],
  ];
  const EXTRA = [['playground', 'Playground', 'Playground'], ['cheatsheet', 'Chuleta', 'Cheat sheet'], ['exam', 'Examen', 'Final exam']];
  window.LEARN_UVL = { LESSONS, EXTRA, ROOT, REPO, COUNTLESS };

  // ───────────── language & theme ─────────────
  const html = document.documentElement;
  const L = () => html.dataset.lang;
  const setLang = (l) => { html.dataset.lang = l; html.lang = l; localStorage.setItem('uvl-lang', l); document.dispatchEvent(new CustomEvent('langchange')); };
  const params = new URLSearchParams(location.search);
  setLang(params.get('lang') || localStorage.getItem('uvl-lang') || ((navigator.language || 'en').startsWith('es') ? 'es' : 'en'));
  if (localStorage.getItem('uvl-theme') === 'light') html.classList.add('light');
  const t = (es, en) => (L() === 'es' ? es : en);
  const bi = (es, en) => `<span class="es">${es}</span><span class="en">${en}</span>`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ───────────── progress ─────────────
  const done = () => JSON.parse(localStorage.getItem('uvl-done') || '{}');
  const markDone = (id) => { const d = done(); d[id] = Date.now(); localStorage.setItem('uvl-done', JSON.stringify(d)); };

  // ───────────── chrome ─────────────
  function chrome() {
    const page = document.body.dataset.page || '';
    const bar = document.createElement('header');
    bar.className = 'topbar';
    bar.innerHTML = `<a class="brand" href="${ROOT}index.html">learn<b>UVL</b></a>
      <nav>
        <a href="${ROOT}index.html#lessons">${bi('Lecciones', 'Lessons')}</a>
        <a href="${ROOT}playground.html" class="${page === 'playground' ? 'on' : ''}">Playground</a>
        <a href="${ROOT}cheatsheet.html" class="${page === 'cheatsheet' ? 'on' : ''}">${bi('Chuleta', 'Cheat sheet')}</a>
        <a href="${ROOT}exam.html" class="${page === 'exam' ? 'on' : ''}">${bi('Examen', 'Exam')}</a>
        <a href="${ROOT}lessons/11-counting.html">countless →</a>
      </nav>
      <button class="tb-btn" id="langBtn" title="Español / English">${bi('EN', 'ES')}</button>
      <button class="tb-btn" id="themeBtn" title="Theme">◐</button>
      <a class="tb-btn" href="${REPO}" title="GitHub">GitHub</a>`;
    document.body.prepend(bar);
    const pb = document.createElement('div'); pb.className = 'progressbar'; document.body.prepend(pb);
    addEventListener('scroll', () => { const h = document.documentElement; pb.style.width = (100 * h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) + '%'; }, { passive: true });
    bar.querySelector('#langBtn').onclick = () => setLang(L() === 'es' ? 'en' : 'es');
    bar.querySelector('#themeBtn').onclick = () => { html.classList.toggle('light'); localStorage.setItem('uvl-theme', html.classList.contains('light') ? 'light' : 'dark'); };

    if (page === 'lesson') {
      const id = document.body.dataset.lesson;
      const i = LESSONS.findIndex((x) => x[0] === id);
      const main = document.querySelector('main');
      const shell = document.createElement('div'); shell.className = 'lesson';
      const toc = document.createElement('aside'); toc.className = 'toc';
      main.parentNode.insertBefore(shell, main); shell.append(toc, main);
      const heads = [...main.querySelectorAll('h2')];
      heads.forEach((h, k) => { if (!h.id) h.id = 's' + (k + 1); });
      const d = done();
      toc.innerHTML = `<h4>${bi('En esta lección', 'On this page')}</h4>` + heads.map((h) => `<a href="#${h.id}">${h.innerHTML}</a>`).join('') +
        `<h4 style="margin-top:1.4em">${bi('Curso', 'Course')}</h4><div class="lessons">` +
        LESSONS.map((x, k) => `<a href="${x[0]}.html" class="${k === i ? 'cur' : ''} ${d[x[0]] ? 'done' : ''}">${String(k + 1).padStart(2, '0')} ${bi(x[1], x[2])}</a>`).join('') +
        EXTRA.map((x) => `<a href="../${x[0]}.html">${bi(x[1], x[2])}</a>`).join('') + '</div>';
      const links = [...toc.querySelectorAll('a[href^="#"]')];
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { links.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); } }), { rootMargin: '0px 0px -70% 0px' });
      heads.forEach((h) => io.observe(h));
      const pg = document.createElement('div'); pg.className = 'pager';
      const prev = LESSONS[i - 1], next = LESSONS[i + 1];
      pg.innerHTML = (prev ? `<a href="${prev[0]}.html"><small>← ${bi('Anterior', 'Previous')}</small>${bi(prev[1], prev[2])}</a>` : `<a href="../index.html"><small>←</small>${bi('Inicio', 'Home')}</a>`) +
        (next ? `<a class="next" href="${next[0]}.html"><small>${bi('Siguiente', 'Next')} →</small>${bi(next[1], next[2])}</a>` : `<a class="next" href="../exam.html"><small>${bi('Final', 'Final')} →</small>${bi('Examen final', 'Final exam')}</a>`);
      main.append(pg);
      // mark lesson as done when the reader reaches the pager
      new IntersectionObserver((es) => { if (es[0].isIntersecting) markDone(id); }).observe(pg);
      document.title = `${String(i + 1).padStart(2, '0')} · ${LESSONS[i][2]} — learnUVL`;
    }
    const foot = document.createElement('footer'); foot.className = 'footer';
    foot.innerHTML = `learnUVL · Code MIT · Content CC BY 4.0 · ${bi('Hecho para ingenieros, como antesala de', 'Made for engineers, as the prequel to')} <a href="${COUNTLESS}">countless</a> · <a href="${REPO}">${bi('Código fuente', 'Source code')}</a>`;
    document.body.append(foot);
  }

  // ───────────── highlighting ─────────────
  function highlight(src) {
    const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^'\n])*')|("(?:[^"\n])*")|(\[\s*\d+\s*(?:\.\.\s*(?:\d+|\*)\s*)?\])|\b(namespace|include|imports|as|features|constraints|constraint|cardinality|true|false)\b|\b(mandatory|optional|alternative|or)\b|\b(Boolean|Integer|Real|String|Arithmetic|Type)\b|\b(sum|avg|len|floor|ceil)\b(?=\s*\()|(\b\d+(?:\.\d+)?\b)|(<=>|=>|==|!=|<=|>=|[!&|<>])|(\{[^}\n]*\})/g;
    let out = '', last = 0, m;
    while ((m = re.exec(src))) {
      out += esc(src.slice(last, m.index));
      const [s] = m;
      const cls = m[1] ? 'com' : m[2] ? 'str' : m[3] ? 'qid' : m[4] ? 'card' : m[5] ? 'kw' : m[6] ? 'grp' : m[7] ? 'type' : m[8] ? 'fn' : m[9] ? 'num' : m[10] ? 'op' : 'attrblk';
      if (cls === 'attrblk') out += '<span class="tk-attr">{</span>' + highlight(s.slice(1, -1)) + '<span class="tk-attr">}</span>';
      else out += `<span class="tk-${cls}">${esc(s)}</span>`;
      last = m.index + s.length;
    }
    return out + esc(src.slice(last));
  }

  function codeBlocks() {
    document.querySelectorAll('pre.code').forEach((pre) => {
      const raw = pre.textContent.replace(/^\n/, '').replace(/\s+$/, '');
      if (pre.classList.contains('uvl')) pre.innerHTML = highlight(raw); else pre.textContent = raw;
      const b = document.createElement('button'); b.className = 'btn copy'; b.textContent = 'copy';
      b.onclick = () => { navigator.clipboard.writeText(raw); b.textContent = '✓'; setTimeout(() => (b.textContent = 'copy'), 1200); };
      pre.append(b);
    });
  }

  // ───────────── diagram ─────────────
  const CW = 7.3; // px per char (12.5px semibold)
  function layout(root, tall) {
    const nodes = [];
    const gapX = 14, levelH = 74;
    let cursor = 0;
    const place = (f, depth) => {
      const w = Math.max(44, f.name.length * CW + 22 + (f.type !== 'Boolean' ? 20 : 0));
      const n = { f, w, h: tall ? 40 : 28, depth, children: [] };
      nodes.push(n);
      if (!f.children.length) { n.x = cursor + w / 2; cursor += w + gapX; }
      else {
        n.children = f.children.map((c) => place(c, depth + 1));
        const a = n.children[0].x, b = n.children[n.children.length - 1].x;
        n.x = (a + b) / 2;
        // make sure the parent fits
        const left = n.x - w / 2;
        if (left < 0) shift(n, -left);
        cursor = Math.max(cursor, n.x + w / 2 + gapX);
      }
      n.y = depth * levelH + 10;
      return n;
    };
    const shift = (n, dx) => { n.x += dx; n.children.forEach((c) => shift(c, dx)); };
    const top = place(root, 0);
    const W = Math.max(...nodes.map((n) => n.x + n.w / 2)) + 10;
    const H = Math.max(...nodes.map((n) => n.y + n.h)) + 14;
    return { nodes, top, W, H };
  }
  function svgDiagram(model, state) {
    if (!model.root) return '<p class="mute">—</p>';
    const { nodes, W, H } = layout(model.root, state && state(model.root.name).pct != null);
    const byName = new Map(nodes.map((n) => [n.f.name, n]));
    let edges = '', marks = '', boxes = '';
    for (const n of nodes) {
      const px = n.x, py = n.y + n.h;
      for (const g of n.f.groups) {
        const kids = g.children.map((c) => byName.get(c.name));
        for (const k of kids) {
          edges += `<path class="edge" d="M${px},${py} L${k.x},${k.y}"/>`;
          if (g.kind === 'mandatory') marks += `<circle class="mand" cx="${k.x}" cy="${k.y - 1}" r="4.5"/>`;
          if (g.kind === 'optional') marks += `<circle class="opt" cx="${k.x}" cy="${k.y - 1}" r="4.5"/>`;
        }
        if (g.kind === 'alternative' || g.kind === 'or' || g.kind === 'cardinality') {
          const r = 20;
          const ang = (k) => Math.atan2(k.y - py, k.x - px);
          const a1 = ang(kids[0]), a2 = ang(kids[kids.length - 1]);
          const p1 = [px + r * Math.cos(a1), py + r * Math.sin(a1)], p2 = [px + r * Math.cos(a2), py + r * Math.sin(a2)];
          if (kids.length === 1) { /* nothing to span */ }
          else if (g.kind === 'or') marks += `<path class="arc-or" d="M${px},${py} L${p1[0]},${p1[1]} A${r},${r} 0 0 0 ${p2[0]},${p2[1]} Z"/>`;
          else marks += `<path class="arc-alt" d="M${p1[0]},${p1[1]} A${r},${r} 0 0 0 ${p2[0]},${p2[1]}"/>`;
          if (g.kind === 'cardinality') marks += `<text class="cardlbl" x="${Math.max(p1[0], p2[0]) + 4}" y="${py + 16}">${esc(g.card.text)}</text>`;
        }
      }
      const st = state ? state(n.f.name) : {};
      const cls = ['node', n.f.abstract ? 'abstract' : '', st.cls || '', state ? 'click' : ''].join(' ');
      boxes += `<g class="${cls}" data-f="${esc(n.f.name)}"><title>${esc(n.f.name)}${st.title ? ' — ' + esc(st.title) : ''}</title>
        <rect x="${n.x - n.w / 2}" y="${n.y}" width="${n.w}" height="${n.h}"/>
        <text x="${n.x}" y="${n.y + 18.5}" text-anchor="middle">${n.f.type !== 'Boolean' ? `<tspan class="typelbl">${n.f.type[0]}</tspan> ` : ''}${esc(n.f.name)}${n.f.cardinality ? `<tspan class="cardlbl"> ${esc(n.f.cardinality.text)}</tspan>` : ''}</text>
        ${st.pct != null ? `<text class="pct" x="${n.x}" y="${n.y + 33}" text-anchor="middle">${st.pct}</text>` : ''}</g>`;
    }
    return `<svg width="${W}" height="${H + 6}" viewBox="0 0 ${W} ${H + 6}" xmlns="http://www.w3.org/2000/svg">${edges}${boxes}${marks}</svg>`;
  }
  function outline(model, state) {
    const kindLbl = (g) => (g.kind === 'cardinality' ? g.card.text : g.kind);
    const w = (f) => {
      const st = state ? state(f.name) : {};
      let s = `<li><span class="node ${st.cls || ''} ${f.abstract ? 'abstract' : ''}" data-f="${esc(f.name)}" style="cursor:pointer">${esc(f.name)}</span>${st.pct != null ? ` <small class="mute">${st.pct}</small>` : ''}`;
      if (f.groups.length) s += '<ul>' + f.groups.map((g) => `<li><span class="tk-grp">${kindLbl(g)}</span><ul>${g.children.map(w).join('')}</ul></li>`).join('') + '</ul>';
      return s + '</li>';
    };
    return `<ul class="outline">${w(model.root)}</ul>`;
  }

  // ───────────── the lab widget ─────────────
  const I18N = {
    diagram: ['Diagrama y configurador', 'Diagram & configurator'], analysis: ['Análisis', 'Analysis'], all: ['Configuraciones', 'Configurations'],
    cnf: ['CNF / DIMACS', 'CNF / DIMACS'], logic: ['Lógica', 'Logic'],
  };
  class Lab {
    constructor(host, src, opts = {}) {
      this.opts = opts; this.choices = {}; this.gen = 0;
      const tabs = (opts.tabs || 'diagram,analysis,all,cnf').split(',').map((s) => s.trim()).filter(Boolean);
      this.tab = tabs[0];
      const el = document.createElement('div');
      el.className = 'lab' + (opts.side ? ' side' : '');
      el.innerHTML = `<div class="lab-head"><span class="title">${opts.title || '🧪 ' + bi('Laboratorio UVL — edita y observa', 'UVL lab — edit and watch')}</span>
          <button class="btn" data-act="reset" title="Reset">↺</button>
          <button class="btn" data-act="pg" title="Playground">⤢ Playground</button></div>
        <div class="lab-body"><div class="ed" style="height:${opts.height || Math.max(130, Math.min(440, src.split('\n').length * 21.6 + 30))}px"><div class="gutter"></div><pre aria-hidden="true"></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off"></textarea></div>
        <div class="out"><div class="tabs">${tabs.map((k) => `<button data-tab="${k}" class="${k === this.tab ? 'on' : ''}">${bi(...I18N[k])}</button>`).join('')}</div><div class="pane"></div></div></div>
        <div class="status"></div>`;
      host.replaceWith(el);
      this.el = el; this.ta = el.querySelector('textarea'); this.pre = el.querySelector('.ed pre'); this.gut = el.querySelector('.gutter');
      this.pane = el.querySelector('.pane'); this.status = el.querySelector('.status');
      this.initial = src; this.ta.value = src;
      this.ta.addEventListener('input', () => { this.paint(); clearTimeout(this.tm); this.tm = setTimeout(() => this.update(), 220); });
      this.ta.addEventListener('scroll', () => { this.pre.scrollTop = this.ta.scrollTop; this.pre.scrollLeft = this.ta.scrollLeft; this.gut.scrollTop = this.ta.scrollTop; });
      this.ta.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
          e.preventDefault();
          const s = this.ta.selectionStart, en = this.ta.selectionEnd, v = this.ta.value;
          if (s === en && !e.shiftKey) { this.ta.setRangeText('    ', s, en, 'end'); }
          else { // indent / outdent selected lines
            const ls = v.lastIndexOf('\n', s - 1) + 1;
            const block = v.slice(ls, en);
            const nb = e.shiftKey ? block.replace(/^( {1,4}|\t)/gm, '') : block.replace(/^/gm, '    ');
            this.ta.setRangeText(nb, ls, en, 'select');
          }
          this.ta.dispatchEvent(new Event('input'));
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const s = this.ta.selectionStart, v = this.ta.value;
          const ls = v.lastIndexOf('\n', s - 1) + 1; const line = v.slice(ls, s);
          let ind = /^\s*/.exec(line)[0];
          if (/^\s*(features|constraints|include|imports|mandatory|optional|alternative|or|\[[\d.*\s]+\])\s*$/.test(line)) ind += '    ';
          this.ta.setRangeText('\n' + ind, s, this.ta.selectionEnd, 'end');
          this.ta.dispatchEvent(new Event('input'));
        }
      });
      el.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => { this.tab = b.dataset.tab; el.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b)); this.render(); }));
      el.querySelector('[data-act=reset]').onclick = () => { this.ta.value = this.initial; this.choices = {}; this.paint(); this.update(); };
      el.querySelector('[data-act=pg]').onclick = () => { location.href = ROOT + 'playground.html#m=' + encodeURIComponent(b64(this.ta.value)); };
      document.addEventListener('langchange', () => this.render());
      this.paint(); this.update();
    }
    get src() { return this.ta.value; }
    set src(v) { this.ta.value = v; this.paint(); this.update(); }
    paint(errLine) {
      const v = this.ta.value;
      let h = highlight(v);
      if (errLine) { const lines = h.split('\n'); if (lines[errLine - 1] !== undefined) lines[errLine - 1] = `<span class="errline">${lines[errLine - 1] || ' '}</span>`; h = lines.join('\n'); }
      this.pre.innerHTML = h + '\n';
      const n = v.split('\n').length;
      this.gut.innerHTML = Array.from({ length: n }, (_, i) => (i + 1 === errLine ? `<div class="err">${i + 1}</div>` : `<div>${i + 1}</div>`)).join('');
    }
    update() {
      this.err = null; this.model = null; this.an = null;
      try {
        this.model = UVL.load(this.ta.value);
        this.an = new UVL.Analyzer(this.model);
        for (const k of Object.keys(this.choices)) if (!this.model.features.has(k)) delete this.choices[k];
      } catch (e) { this.err = e; if (!(e instanceof UVL.UVLError)) console.error(e); }
      this.paint(this.err && this.err.line);
      this.compute();
      if (this.opts.onUpdate) this.opts.onUpdate(this);
    }
    compute() {
      // per-feature counts are computed in small asynchronous batches so big models stay responsive
      const gen = ++this.gen;
      this.per = null; this.total = null;
      if (!this.an) return this.render();
      try { this.total = this.an.count(this.choices); this.base = this.an.count(); } catch (e) { this.total = null; this.slow = true; return this.render(); }
      this.per = {}; this.perDone = false; this.render();
      const names = this.an.names.slice();
      const step = () => {
        if (gen !== this.gen) return;
        const t0 = performance.now();
        while (names.length && performance.now() - t0 < 30) {
          const n = names.shift();
          this.per[n] = this.choices[n] === true ? this.total : this.choices[n] === false ? 0n : (this.total === 0n ? 0n : this.an.count({ ...this.choices, [n]: true }));
        }
        if (!names.length) { this.perDone = true; this.render(); } else { this.perDone = false; setTimeout(step, 0); }
      };
      setTimeout(step, 0);
    }
    stateOf(name) {
      const c = this.choices[name];
      const p = this.per && this.per[name];
      const total = this.total;
      let cls = '', title = '';
      if (c === true) { cls = 'sel'; title = t('seleccionada por ti', 'selected by you'); }
      else if (c === false) { cls = 'desel'; title = t('descartada por ti', 'deselected by you'); }
      else if (p !== undefined && total !== null && total > 0n) {
        if (p === total) { cls = 'fsel'; title = t('obligatoria ahora (forzada)', 'now mandatory (forced)'); }
        else if (p === 0n) { cls = 'fdesel'; title = t('imposible ahora', 'now impossible'); }
      }
      const pct = p !== undefined && total ? (Number((p * 10000n) / total) / 100).toFixed(p === total || p === 0n ? 0 : 1) + '%' : null;
      return { cls, title, pct: this.showPct ? pct : null };
    }
    render() {
      this.renderStatus();
      const P = this.pane;
      if (this.err) { P.innerHTML = `<p class="msg-err" style="color:var(--red);font-family:var(--mono)">✖ ${t('Error en la línea', 'Error on line')} ${this.err.line ?? '?'}${this.err.col ? ':' + this.err.col : ''}<br>${esc(this.err.message)}</p>`; return; }
      if (!this.model) return;
      const m = this.model, an = this.an;
      if (this.tab === 'diagram') {
        const big = m.features.size > 140;
        const st = (n) => this.stateOf(n);
        P.innerHTML = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
            <button class="btn" data-a="rand">🎲 ${t('Configuración aleatoria uniforme', 'Uniform random configuration')}</button>
            <button class="btn" data-a="clear">${t('Limpiar decisiones', 'Clear choices')}</button>
            <label style="font-size:.8rem;color:var(--mute)"><input type="checkbox" data-a="pct" ${this.showPct ? 'checked' : ''}> % ${t('de configuraciones con cada feature', 'of configurations containing each feature')}</label></div>
          <div class="diagram ${this.zoom ? 'zoom' : ''}" title="${t('Doble clic en el fondo: zoom 1:1', 'Double-click the background: 1:1 zoom')}">${m.root ? (big ? outline(m, st) : svgDiagram(m, st)) : ''}</div>
          <div class="legend"><span class="l-sel">${t('elegida', 'selected')}</span><span class="l-desel">${t('descartada', 'deselected')}</span><span class="l-fsel">${t('forzada por las reglas', 'forced by the rules')}</span><span class="l-fdesel">${t('imposible', 'impossible')}</span><i>● mandatory ○ optional ◠ alternative ◢ or [n..m]</i></div>
          <p style="font-size:.8rem;color:var(--mute);margin:.4em 0">${t('Haz clic en una feature: elegir → descartar → sin decidir.', 'Click a feature: select → deselect → undecided.')}</p>
          ${this.consList()}`;
        P.querySelectorAll('[data-f]').forEach((g) => (g.onclick = () => {
          const n = g.dataset.f, c = this.choices[n];
          if (c === undefined) this.choices[n] = true; else if (c === true) this.choices[n] = false; else delete this.choices[n];
          this.compute();
        }));
        P.querySelector('[data-a=rand]').onclick = () => {
          const s = an.sample(1, {})[0];
          if (!s) return;
          this.choices = Object.fromEntries(an.names.map((n) => [n, s.includes(n)]));
          this.compute();
        };
        P.querySelector('.diagram').ondblclick = (e) => { if (!e.target.closest('[data-f]')) { this.zoom = !this.zoom; this.render(); } };
        P.querySelector('[data-a=clear]').onclick = () => { this.choices = {}; this.compute(); };
        P.querySelector('[data-a=pct]').onchange = (e) => { this.showPct = e.target.checked; this.render(); };
      } else if (this.tab === 'analysis') {
        if (!this.perDone || !this.per || this.total == null) { P.innerHTML = `<p>${t('Calculando…', 'Computing…')}</p>`; return; }
        const total = this.total;
        const opt = an.optionalSet();
        const core = [], dead = [], fo = [], vari = [];
        for (const n of an.names) { if (total === 0n) break; const p = this.per[n]; if (p === total) { core.push(n); if (opt.has(n)) fo.push(n); } else if (p === 0n) dead.push(n); else vari.push(n); }
        const chips = (arr, cls) => (arr.length ? arr.map((x) => `<span class="chip ${cls}">${esc(x)}</span>`).join('') : '<span class="chip var">—</span>');
        const choiceNote = Object.keys(this.choices).length ? `<p class="warn">${t('Análisis bajo tus decisiones actuales en el configurador.', 'Analysis under your current choices in the configurator.')}</p>` : '';
        P.innerHTML = choiceNote + `<table>
          <tr><th>${t('Configuraciones válidas', 'Valid configurations')}</th><td><b style="font-family:var(--mono);color:var(--acc2)">${UVL.prettyBig(total)}</b>${total.toString().length > 15 ? ` <small>(${total.toString().length} ${t('cifras', 'digits')})</small>` : ''}</td></tr>
          <tr><th>${t('¿Modelo vacío (void)?', 'Void model?')}</th><td>${total === 0n ? '<b style="color:var(--red)">' + t('SÍ — ninguna configuración es válida', 'YES — no valid configuration exists') + '</b>' : t('No', 'No')}</td></tr>
          <tr><th>Features</th><td>${an.names.length} (${[...m.features.values()].filter((f) => !f.children.length).length} ${t('hojas', 'leaves')}, ${[...m.features.values()].filter((f) => f.abstract).length} abstract)</td></tr>
          <tr><th>${t('Restricciones', 'Constraints')}</th><td>${m.constraints.length}</td></tr>
          <tr><th>${t('Niveles usados', 'Levels used')}</th><td>${m.levels.map((x) => `<span class="pill">${x}</span>`).join(' ')}</td></tr>
          <tr><th>CNF</th><td>${an.cnf.nvars} ${t('variables', 'variables')} (${an.cnf.aux} aux) · ${an.cnf.clauses.length} ${t('cláusulas', 'clauses')}</td></tr></table>
          <h4>${t('Core (en todas las configuraciones)', 'Core (in every configuration)')}</h4><div class="chips">${chips(core, 'core')}</div>
          <h4>${t('Muertas (en ninguna)', 'Dead (in none)')}</h4><div class="chips">${chips(dead, 'dead')}</div>
          <h4>${t('Falsas opcionales (opcionales en el árbol, pero siempre presentes)', 'False-optional (optional in the tree, yet always present)')}</h4><div class="chips">${chips(fo, 'fo')}</div>
          <h4>${t('Commonality: % de configuraciones que contienen cada feature', 'Commonality: % of configurations containing each feature')}</h4>
          <div class="bars">${an.names.map((n) => { const p = total ? Number((this.per[n] * 10000n) / total) / 100 : 0; return `<span>${esc(n)}</span><span class="bar"><i style="width:${p}%"></i></span><span>${p.toFixed(1)}%</span>`; }).join('')}</div>
          ${this.warnings()}`;
      } else if (this.tab === 'all') {
        const total = this.total;
        if (total > 256n) {
          P.innerHTML = `<p>${t('Hay', 'There are')} <b>${UVL.prettyBig(total)}</b> ${t('configuraciones: demasiadas para listarlas. Aquí van 12 extraídas uniformemente al azar:', 'configurations: too many to list. Here are 12 drawn uniformly at random:')}</p><button class="btn" data-a="more">🎲 ${t('Otra muestra', 'Another sample')}</button><div class="smp"></div>`;
          const draw = () => { P.querySelector('.smp').innerHTML = this.table(an.sample(12, this.choices)); };
          P.querySelector('[data-a=more]').onclick = draw; draw();
        } else {
          const all = an.all(256, this.choices);
          P.innerHTML = `<p>${t('Las', 'All')} <b>${all.length}</b> ${t('configuraciones válidas', 'valid configurations')}${Object.keys(this.choices).length ? t(' (bajo tus decisiones)', ' (under your choices)') : ''}:</p>` + this.table(all);
        }
      } else if (this.tab === 'cnf') {
        const { cnf } = an;
        let s = `<span class="c">c ${t('Cada línea es una cláusula: un OR de literales (n = feature n presente, -n = ausente). 0 cierra la línea.', 'Each line is a clause: an OR of literals (n = feature n present, -n = absent). 0 ends the line.')}</span>\n`;
        cnf.names.forEach((n, i) => { s += `<span class="c">c ${i + 1} ${esc(n)}</span>\n`; });
        s += `p cnf ${cnf.nvars} ${cnf.clauses.length}\n`;
        let lastWhy = '';
        cnf.clauses.forEach((cl, i) => {
          if (cnf.origin[i] !== lastWhy) { s += `<span class="c">c ── ${esc(cnf.origin[i])}</span>\n`; lastWhy = cnf.origin[i]; }
          s += cl.join(' ') + ' 0\n';
        });
        P.innerHTML = `<button class="btn" data-a="dl">⬇ model.cnf</button><pre class="dimacs">${s}</pre>${this.warnings()}`;
        P.querySelector('[data-a=dl]').onclick = () => download('model.cnf', an.dimacs());
      } else if (this.tab === 'logic') {
        P.innerHTML = this.logicView();
      }
    }
    logicView() {
      const m = this.model; const lines = [];
      const v = (n) => `<b>${esc(n)}</b>`;
      lines.push(`${v(m.root.name)} <span class="tk-op">${t('(raíz: siempre)', '(root: always)')}</span>`);
      const w = (f) => {
        for (const g of f.groups) {
          for (const c of g.children) lines.push(`${v(c.name)} → ${v(f.name)}`);
          const cs = g.children.map((c) => v(c.name));
          if (g.kind === 'mandatory') g.children.forEach((c) => lines.push(`${v(f.name)} → ${v(c.name)}`));
          if (g.kind === 'or') lines.push(`${v(f.name)} → (${cs.join(' ∨ ')})`);
          if (g.kind === 'alternative') { lines.push(`${v(f.name)} → (${cs.join(' ∨ ')})`); if (cs.length > 1) lines.push(`${t('a lo sumo una de', 'at most one of')} {${cs.join(', ')}}`); }
          if (g.kind === 'cardinality') lines.push(`${v(f.name)} → ${g.card.lo} ≤ |{${cs.join(', ')}}| ≤ ${g.card.hi === Infinity ? '∗' : g.card.hi}`);
          g.children.forEach(w);
        }
      };
      w(m.root);
      const sym = (s) => s.replace(/<=>/g, '↔').replace(/=>/g, '→').replace(/&/g, '∧').replace(/\|/g, '∨').replace(/!/g, '¬');
      for (const c of m.constraints) lines.push(`<span style="color:var(--violet)">${esc(sym(UVL.exprToString(c)))}</span>`);
      return `<p>${t('El modelo es la conjunción (∧) de estas fórmulas:', 'The model is the conjunction (∧) of these formulas:')}</p><ol style="font-family:var(--mono);font-size:.85rem">${lines.map((x) => `<li>${x}</li>`).join('')}</ol>`;
    }
    table(cfgs) {
      const names = this.an.names;
      return `<div style="overflow:auto"><table class="cfgs"><tr><th>#</th>${names.map((n) => `<th>${esc(n)}</th>`).join('')}</tr>` +
        cfgs.map((c, i) => `<tr><td>${i + 1}</td>${names.map((n) => (c.includes(n) ? '<td class="y">●</td>' : '<td class="n">·</td>')).join('')}</tr>`).join('') + '</table></div>';
    }
    consList() {
      const m = this.model, an = this.an;
      if (!m.constraints.length) return '';
      const ign = new Set(an.ignored.map((s) => s.src));
      return `<ul class="cons-list">${m.constraints.map((c) => `<li class="${ign.has(c.src) ? 'skip' : ''}" title="${ign.has(c.src) ? t('No evaluada (fuera del alcance de este motor didáctico)', 'Not evaluated (beyond this teaching engine)') : ''}">${highlight(UVL.exprToString(c))}</li>`).join('')}</ul>`;
    }
    warnings() {
      const w = [...this.model.warnings.map((x) => x.msg), ...this.an.cnf.warnings, ...this.an.ignored.map((s) => t('Restricción no evaluada: ', 'Constraint not evaluated: ') + s.src)];
      if (this.an.mode === 'enum') w.unshift(t('Restricciones aritméticas evaluadas por enumeración de configuraciones.', 'Arithmetic constraints evaluated by enumerating configurations.'));
      return w.length ? `<div class="note" style="font-size:.85rem">${w.map(esc).join('<br>')}</div>` : '';
    }
    renderStatus() {
      const S = this.status;
      if (this.err) { S.innerHTML = `<span class="msg-err">✖ ${t('línea', 'line')} ${this.err.line ?? '?'}: ${esc(this.err.message)}</span>`; return; }
      if (this.total == null) { S.innerHTML = this.slow ? t('Modelo demasiado grande para este motor didáctico: prueba countless.', 'Model too large for this teaching engine: try countless.') : ''; return; }
      const nch = Object.keys(this.choices).length;
      const w = this.model.warnings.length + this.an.ignored.length;
      S.innerHTML = `<span><span class="count">${UVL.prettyBig(this.total)}</span> ${t('configuraciones válidas', 'valid configurations')}${nch ? ` <small style="color:var(--mute)">(${t('de', 'of')} ${UVL.prettyBig(this.base)}, ${nch} ${t('decisiones', 'choices')})</small>` : ''}</span>
        <span style="color:var(--mute)">${this.model.features.size} features · ${this.model.constraints.length} ${t('restricciones', 'constraints')}</span>
        ${this.total === 0n ? `<span class="msg-void" style="color:var(--red);font-weight:700">${t('⚠ ninguna configuración válida', '⚠ no valid configuration')}</span>` : ''}
        ${w ? `<span class="msg-warn">⚠ ${w} ${t('avisos', 'warnings')}</span>` : ''}`;
    }
  }
  const b64 = (s) => btoa(unescape(encodeURIComponent(s)));
  const unb64 = (s) => decodeURIComponent(escape(atob(s)));
  function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = name; a.click(); }

  function dedent(s) {
    s = s.replace(/^\n+/, '').replace(/\s+$/, '');
    const ls = s.split('\n').filter((l) => l.trim());
    let pre = /^[ \t]*/.exec(ls[0] || '')[0];
    for (const l of ls) while (pre && !l.startsWith(pre)) pre = pre.slice(0, -1);
    return s.split('\n').map((l) => (l.startsWith(pre) ? l.slice(pre.length) : l.trimStart())).join('\n') + '\n';
  }
  function labs() {
    document.querySelectorAll('script[type="text/uvl"][data-lab]').forEach((s) => {
      if (s.closest('.exercise')) return;
      const d = s.dataset;
      const lab = new Lab(s, dedent(s.textContent), { tabs: d.tabs, height: d.height, side: d.side !== undefined, title: d.title ? bi(d.titleEs || d.title, d.titleEn || d.title) : undefined });
      if (d.pct !== undefined) { lab.showPct = true; lab.render(); }
    });
  }

  // ───────────── quizzes ─────────────
  function quizzes() {
    document.querySelectorAll('.quiz').forEach((q) => {
      const ok = +q.dataset.answer;
      const items = [...q.querySelectorAll('ol > li')];
      items.forEach((li, i) => (li.onclick = () => {
        if (q.classList.contains('answered')) return;
        q.classList.add('answered');
        li.classList.add(i + 1 === ok ? 'right' : 'wrong');
        items[ok - 1].classList.add('right');
        const sc = JSON.parse(localStorage.getItem('uvl-quiz') || '{}');
        sc[location.pathname + '#' + [...document.querySelectorAll('.quiz')].indexOf(q)] = i + 1 === ok;
        localStorage.setItem('uvl-quiz', JSON.stringify(sc));
        document.dispatchEvent(new CustomEvent('quizanswer', { detail: { quiz: q, right: i + 1 === ok } }));
      }));
    });
  }

  // ───────────── exercises ─────────────
  function exercises() {
    document.querySelectorAll('.exercise').forEach((ex) => {
      const s = ex.querySelector('script[type="text/uvl"]');
      const spec = JSON.parse(ex.dataset.check || '{}');
      const lab = new Lab(s, dedent(s.textContent), { tabs: s.dataset.tabs || 'diagram,analysis,all', height: s.dataset.height || 260, title: '✏️ ' + bi('Tu modelo', 'Your model') });
      const bar = document.createElement('div');
      bar.innerHTML = `<button class="btn primary">${bi('Comprobar', 'Check')}</button> <button class="btn" data-h>${bi('Pista', 'Hint')}</button>${ex.querySelector('.solution') ? ` <button class="btn" data-s>${bi('Ver solución', 'Show solution')}</button>` : ''}<div class="result"></div>`;
      lab.el.after(bar);
      bar.querySelector('[data-h]').onclick = () => ex.classList.toggle('show-hint');
      const sol = ex.querySelector('.solution');
      if (sol) { sol.style.display = 'none'; bar.querySelector('[data-s]').onclick = () => { lab.src = dedent(sol.textContent); }; }
      bar.querySelector('.primary').onclick = () => {
        const r = bar.querySelector('.result');
        const res = check(lab, spec);
        r.className = 'result ' + (res.ok ? 'ok' : 'ko');
        r.innerHTML = res.ok ? '✔ ' + t('¡Correcto! ', 'Correct! ') + (res.msg || '') : '✖ ' + res.msg;
      };
    });
  }
  function check(lab, spec) {
    if (lab.err) return { ok: false, msg: t('El modelo tiene un error de sintaxis: ', 'The model has a syntax error: ') + esc(lab.err.message) };
    const m = lab.model, an = lab.an;
    const total = an.count();
    const has = (n) => m.features.has(n);
    for (const n of spec.features || []) if (!has(n)) return { ok: false, msg: t('Falta la feature ', 'Missing feature ') + `<code>${esc(n)}</code>` };
    if (spec.root && m.root.name !== spec.root) return { ok: false, msg: t('La raíz debería ser ', 'The root should be ') + `<code>${esc(spec.root)}</code>` };
    if (spec.minConstraints != null && m.constraints.length < spec.minConstraints) return { ok: false, msg: t(`Necesitas al menos ${spec.minConstraints} restricción(es) cross-tree`, `You need at least ${spec.minConstraints} cross-tree constraint(s)`) };
    if (spec.maxConstraints != null && m.constraints.length > spec.maxConstraints) return { ok: false, msg: t(`Usa como mucho ${spec.maxConstraints} restricción(es) cross-tree`, `Use at most ${spec.maxConstraints} cross-tree constraint(s)`) };
    for (const [p, kind] of Object.entries(spec.groups || {})) {
      const f = m.features.get(p);
      if (!f || !f.groups.some((g) => g.kind === kind || (g.card && g.card.text === kind))) return { ok: false, msg: t(`<code>${esc(p)}</code> debería tener un grupo <code>${kind}</code>`, `<code>${esc(p)}</code> should have a <code>${kind}</code> group`) };
    }
    for (const lvl of spec.levels || []) if (!m.levels.includes(lvl)) return { ok: false, msg: t('El modelo debería usar el nivel ', 'The model should use level ') + lvl };
    for (const [k, v] of Object.entries(spec.attrs || {})) { const [f, a] = k.split('.'); if (!has(f) || m.features.get(f).attributes[a] !== v) return { ok: false, msg: t(`Falta el atributo <code>${esc(a)}</code> = ${esc(JSON.stringify(v))} en <code>${esc(f)}</code>`, `Missing attribute <code>${esc(a)}</code> = ${esc(JSON.stringify(v))} on <code>${esc(f)}</code>`) }; }
    for (const n of spec.abstract || []) if (!has(n) || !m.features.get(n).abstract) return { ok: false, msg: t(`<code>${esc(n)}</code> debería ser abstract`, `<code>${esc(n)}</code> should be abstract`) };
    const cfg = (arr) => Object.fromEntries(an.names.map((n) => [n, arr.includes(n)]));
    for (const c of spec.valid || []) { if (c.some((n) => !has(n))) return { ok: false, msg: t('Faltan features de una configuración esperada: ', 'Missing features of an expected configuration: ') + esc(c.join(', ')) }; if (an.count(cfg(c)) === 0n) return { ok: false, msg: t('Esta configuración debería ser válida y no lo es: ', 'This configuration should be valid but is not: ') + `<code>{${esc(c.join(', '))}}</code>` }; }
    const miss = [...(spec.invalid || []).flat(), ...(spec.never || []).flat(), ...(spec.implies || []).flat()].find((n) => !has(n));
    if (miss) return { ok: false, msg: t('Falta la feature ', 'Missing feature ') + `<code>${esc(miss)}</code>` };
    for (const c of spec.invalid || []) if (c.every(has) && an.count(cfg(c)) > 0n) return { ok: false, msg: t('Esta configuración debería ser inválida y es válida: ', 'This configuration should be invalid but is valid: ') + `<code>{${esc(c.join(', '))}}</code>` };
    for (const [a, b] of spec.never || []) if (has(a) && has(b) && an.count({ [a]: true, [b]: true }) > 0n) return { ok: false, msg: t(`<code>${esc(a)}</code> y <code>${esc(b)}</code> no deberían poder ir juntas`, `<code>${esc(a)}</code> and <code>${esc(b)}</code> should not be possible together`) };
    for (const [a, b] of spec.implies || []) if (has(a) && has(b) && an.count({ [a]: true, [b]: false }) > 0n) return { ok: false, msg: t(`Elegir <code>${esc(a)}</code> debería obligar a <code>${esc(b)}</code>`, `Selecting <code>${esc(a)}</code> should force <code>${esc(b)}</code>`) };
    const rep = (spec.core || spec.dead || spec.noDead) ? an.report() : null;
    for (const n of spec.core || []) if (!rep.core.includes(n)) return { ok: false, msg: `<code>${esc(n)}</code> ` + t('debería estar en todas las configuraciones', 'should be in every configuration') };
    for (const n of spec.dead || []) if (!rep.dead.includes(n)) return { ok: false, msg: `<code>${esc(n)}</code> ` + t('debería ser una feature muerta', 'should be a dead feature') };
    if (spec.noDead && rep.dead.length) return { ok: false, msg: t('Hay features muertas: ', 'There are dead features: ') + esc(rep.dead.join(', ')) };
    if (spec.count != null && total !== BigInt(spec.count)) return { ok: false, msg: t(`Tu modelo tiene ${total} configuraciones; se esperaban ${spec.count}.`, `Your model has ${total} configurations; expected ${spec.count}.`) };
    if (spec.notVoid && total === 0n) return { ok: false, msg: t('El modelo es vacío (void).', 'The model is void.') };
    return { ok: true, msg: `${UVL.prettyBig(total)} ${t('configuraciones válidas.', 'valid configurations.')}` };
  }

  window.LearnUVL = { Lab, highlight, svgDiagram, bi, t, esc, b64, unb64, download, dedent, done, markDone };
  document.addEventListener('DOMContentLoaded', () => { chrome(); codeBlocks(); labs(); quizzes(); exercises(); document.dispatchEvent(new CustomEvent('learnuvl-ready')); });
})();
