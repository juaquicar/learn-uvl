# Authoring guide

How the pages of learnUVL are built, so that anyone can add or fix a lesson.

## Files

```
docs/                       ← published as-is by GitHub Pages
  index.html                landing page
  playground.html           full-screen UVL lab
  cheatsheet.html           one-page reference
  exam.html                 final exam
  lessons/NN-slug.html      one page per lesson
  assets/uvl.js             the UVL engine (parser, CNF, #SAT counter, analysis, sampling)
  assets/ui.js              page chrome, i18n, highlighting and widgets
  assets/style.css          styles
  examples/*.uvl            example models
tests/                      engine tests (node) and page validator (puppeteer)
tools/video/                scripts that render the explainer videos
```

## A lesson page

Copy `docs/lessons/01-variability.html`. The `<body>` must carry
`data-page="lesson" data-lesson="NN-slug"` (the slug must be in the `LESSONS` list in `ui.js`).
Write the content inside `<main>`; the top bar, table of contents, course index, pager and
footer are injected by `ui.js`. Every `<h2>` becomes a TOC entry.

### Bilingual text

Every piece of prose exists twice, in Spanish and English, side by side:

```html
<p><span class="es">Texto en español.</span><span class="en">English text.</span></p>
```

The reader switches with the ES/EN button (or `?lang=en`). Code and UVL are not translated.
The validator checks that the number of `.es` and `.en` elements matches.

### Static code

```html
<pre class="code uvl">
features
    Car
        mandatory
            Engine
</pre>
```

`pre.code.uvl` is syntax-highlighted; any other `pre.code` (python, bash…) is shown verbatim.
Escape `<`, `>` and `&` inside `<pre>` as `&lt;`, `&gt;`, `&amp;`.

### Interactive lab

```html
<script type="text/uvl" data-lab data-tabs="diagram,analysis,all,cnf,logic" data-pct>
features
    Car
        optional
            Radio
</script>
```

The raw text inside the script is the model (no escaping needed; it is dedented automatically).
Options: `data-tabs` (any of `diagram`, `analysis`, `all`, `cnf`, `logic`; first one opens),
`data-pct` (show the % of configurations containing each feature), `data-height` (editor px),
`data-side` (editor and output side by side), `data-title-es` / `data-title-en`.
A lab whose model is *meant* to fail must be wrapped in `<div data-expect-error>…</div>`.

### Quiz

```html
<div class="quiz" data-answer="2">
  <p class="q"><span class="es">¿Pregunta?</span><span class="en">Question?</span></p>
  <ol><li>…</li><li>correct one</li><li>…</li></ol>
  <p class="why"><span class="es">Explicación.</span><span class="en">Explanation.</span></p>
</div>
```

`data-answer` is 1-based.

### Exercise with automatic checking

```html
<div class="exercise" data-check='{"features":["Car","Engine"],"count":3,"groups":{"Engine":"alternative"}}'>
  <h4><span class="es">Título</span><span class="en">Title</span></h4>
  <p><span class="es">Enunciado…</span><span class="en">Task…</span></p>
  <script type="text/uvl" data-lab>
  features
      Car
  </script>
  <p class="hint"><span class="es">Pista…</span><span class="en">Hint…</span></p>
  <script type="text/plain" class="solution">
  features
      Car
          mandatory
              Engine
                  alternative
                      Petrol
                      Diesel
                      Electric
  </script>
</div>
```

Check keys (all optional, combined with AND):

| key | meaning |
|---|---|
| `features` | these feature names must exist |
| `root` | name of the root feature |
| `count` | exact number of valid configurations |
| `notVoid` | at least one valid configuration |
| `groups` | `{"Parent": "alternative"}` — parent has a group of that kind (`mandatory`, `optional`, `alternative`, `or`, or a cardinality text like `[1..2]`) |
| `valid` / `invalid` | lists of full configurations (arrays of selected feature names; the rest are deselected) |
| `never` | pairs `[A, B]` that must not be selectable together |
| `implies` | pairs `[A, B]`: selecting A must force B |
| `core` / `dead` | features that must be core / dead |
| `noDead` | the model must have no dead features |
| `minConstraints` / `maxConstraints` | bounds on the number of cross-tree constraints |
| `attrs` | `{"Feature.attr": value}` |
| `abstract` | features that must be `{abstract}` |
| `levels` | language levels the model must use, e.g. `"Arithmetic"` |

The solution must pass its own check: `node tests/validate_pages.mjs` clicks "show solution" and
"check" on every exercise.

## What the teaching engine supports

`uvl.js` parses the full UVL grammar (namespace, include, imports, typed features, feature
cardinalities, attributes incl. vectors and nested attributes, attribute constraints, group
cardinalities, Boolean and arithmetic constraints, aggregates `sum`/`avg`/`len`/`floor`/`ceil`,
quoted names, comments). For analysis:

* The Boolean part is encoded exactly into CNF and counted exactly (BigInt).
* Typed features count as present/absent (their values are not enumerated).
* Feature cardinalities (clones) count as present/absent.
* Arithmetic constraints that only use feature attributes (`price`, `Feature.attr`, `sum(attr)`)
  are evaluated by enumerating the Boolean configurations, when there are at most 200,000.
* Constraints over typed feature values or imported features are reported and ignored.
* Imports are parsed but submodels are not loaded.

## Checks

```bash
node tests/fuzz.js                 # counter == brute force on 400 random models
node tests/smoke.mjs docs/examples/*.uvl
node tests/validate_pages.mjs      # every page: no JS errors, labs parse, exercises pass
```
