<div align="center">

# learn<span>UVL</span>

**The Universal Variability Language, from zero to mastery — interactively, in your browser.**

A free, bilingual (🇪🇸 ES · 🇬🇧 EN) course for engineers on feature models and UVL,
with live labs, a configurator, exact counting, auto-checked exercises and a final exam.
The prequel to [**countless**](https://github.com/juaquicar/countless).

[**▶ Start the course**](https://juaquicar.github.io/learn-uvl/) · [Playground](https://juaquicar.github.io/learn-uvl/playground.html) · [Cheat sheet](https://juaquicar.github.io/learn-uvl/cheatsheet.html) · [Exam](https://juaquicar.github.io/learn-uvl/exam.html) · [Video (ES)](https://youtu.be/7LNISDLtY1s) · [Video (EN)](https://youtu.be/nnIbZlwTz3U)

![learnUVL: edit a UVL model, see the feature diagram, configure it and count its configurations](docs/assets/og.png)

</div>

Almost all software is configurable, and its options come with rules: *this requires that,
that excludes the other*. A **feature model** writes those rules down; **UVL** is the
community's standard textual language for feature models, understood by
[flamapy](https://flamapy.github.io/), [FeatureIDE](https://featureide.github.io/),
[UVLHub](https://www.uvlhub.io/) and [countless](https://github.com/juaquicar/countless).

This course teaches you to read, write, reason about and analyse UVL models — and why
counting their configurations is hard.

```uvl
namespace Car
features
    Car {abstract}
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
        [1..2]
            Red
            Blue
            Green
constraints
    Electric => !"Tow bar"
    (DAB | Bluetooth) => Radio
```

*240 valid configurations. Every lab in the course tells you that number as you type.*

## Syllabus

| # | Lesson | You learn |
|---|---|---|
| 01 | [Variability and product lines](https://juaquicar.github.io/learn-uvl/lessons/01-variability.html) | Why configurable software needs a model; SPLs; combinatorial explosion; history from FODA to UVL |
| 02 | [Feature models](https://juaquicar.github.io/learn-uvl/lessons/02-feature-models.html) | Tree, FODA notation, semantics, counting by hand, decision propagation |
| 03 | [UVL syntax: features and groups](https://juaquicar.github.io/learn-uvl/lessons/03-uvl-syntax.html) | File structure, indentation, names, comments, groups, common errors |
| 04 | [Cross-tree constraints](https://juaquicar.github.io/learn-uvl/lessons/04-constraints.html) | `! & \| => <=>`, precedence, requires/excludes, from requirements to constraints |
| 05 | [Attributes, types and cardinalities](https://juaquicar.github.io/learn-uvl/lessons/05-attributes-types.html) | Attributes, typed features, clones, arithmetic and aggregate functions |
| 06 | [Levels, namespaces and imports](https://juaquicar.github.io/learn-uvl/lessons/06-language-levels.html) | `include`, language levels, composition of models |
| 07 | [Semantics: from UVL to logic](https://juaquicar.github.io/learn-uvl/lessons/07-semantics.html) | Propositional encoding, CNF, Tseitin, DIMACS, SAT vs #SAT |
| 08 | [Automated analysis](https://juaquicar.github.io/learn-uvl/lessons/08-analysis.html) | Void, dead, core, false-optional, explanations, uniform sampling, t-wise |
| 09 | [Ecosystem and tooling](https://juaquicar.github.io/learn-uvl/lessons/09-tooling.html) | flamapy, UVLHub, FeatureIDE, parsers, VS Code, models in CI |
| 10 | [Modelling well](https://juaquicar.github.io/learn-uvl/lessons/10-modeling.html) | Patterns, smells, refactorings, a case study, review checklist |
| 11 | [Counting configurations: towards countless](https://juaquicar.github.io/learn-uvl/lessons/11-counting.html) | #SAT, component caching, d-DNNF, exact counting and uniform sampling |
| ★ | [Playground](https://juaquicar.github.io/learn-uvl/playground.html) · [Cheat sheet](https://juaquicar.github.io/learn-uvl/cheatsheet.html) · [Final exam](https://juaquicar.github.io/learn-uvl/exam.html) | |

## What makes it interactive

Every concept comes with a **lab**: an editor with UVL highlighting, and next to it

* the **feature diagram** in FODA notation, which is also a **configurator**: click a feature to
  select or deselect it and watch the rules propagate (forced features turn gold, impossible ones fade);
* the **exact number of valid configurations**, updated as you type;
* **analysis**: void model, core, dead and false-optional features, commonality of every feature;
* the full **list of configurations** (or uniform random samples when there are too many);
* the **logic** behind the model and its **CNF / DIMACS** encoding, clause by clause, with the reason for each clause.

**Exercises are checked semantically**: the checker does not compare your text with a solution,
it reasons about the set of configurations your model defines.

## The engine

All of it runs on [`docs/assets/uvl.js`](docs/assets/uvl.js), a single dependency-free file
(browser and Node) written for this course:

* a parser for the full UVL grammar with precise, friendly error messages;
* an exact encoding of the Boolean semantics into CNF (Tseitin auxiliaries defined by full
  equivalence, so the count is preserved);
* an exact **#SAT counter** (DPLL with unit propagation, component decomposition and
  component caching, BigInt arithmetic);
* analysis operations, uniform random sampling and DIMACS export;
* evaluation of attribute-based arithmetic constraints (`sum(price) < 1000`) by enumeration.

```js
const UVL = require('./docs/assets/uvl.js');
const model = UVL.load(fs.readFileSync('car.uvl', 'utf8'));
const an = new UVL.Analyzer(model);
an.count();                       // 240n
an.count({ Electric: true });     // 48n
an.report();                      // { core, dead, falseOptional, per-feature counts, … }
an.sample(5);                     // 5 configurations drawn uniformly at random
an.dimacs();                      // CNF in DIMACS format
```

It is validated against brute force on random models (`tests/fuzz.js`) and against countless
on real ones. It is a teaching engine: for industrial models with thousands of features, use
[countless](https://github.com/juaquicar/countless) or [flamapy](https://flamapy.github.io/).

## Run it locally

```bash
git clone https://github.com/juaquicar/learn-uvl && cd learn-uvl
python3 -m http.server -d docs 8000      # then open http://localhost:8000
node tests/engine.test.js && node tests/fuzz.js
```

No build step and no dependencies: the site is static HTML, CSS and JavaScript.

## Contributing

Lessons are plain HTML with declarative widgets (`<script type="text/uvl" data-lab>`,
`.quiz`, `.exercise`). See [AUTHORING.md](AUTHORING.md). `node tests/validate_pages.mjs`
opens every page in headless Chrome and checks that labs parse and every exercise's
solution passes its own check.

## En español

**learnUVL** es un curso gratuito e interactivo, en español e inglés, para que cualquier
ingeniero domine UVL, el lenguaje estándar para modelos de características: sintaxis,
restricciones, semántica lógica, análisis automatizado y conteo exacto de configuraciones.
Cada lección tiene laboratorios vivos (diagrama, configurador, conteo, análisis, CNF),
ejercicios que se corrigen solos y preguntas de test; al final hay una chuleta, un examen
y un playground. Es la antesala de [countless](https://github.com/juaquicar/countless).
Pulsa **ES/EN** arriba a la derecha para cambiar de idioma.

## References

* Kang et al. *Feature-Oriented Domain Analysis (FODA) Feasibility Study*. CMU/SEI-90-TR-21, 1990.
* Batory. *Feature Models, Grammars, and Propositional Formulas*. SPLC 2005.
* Benavides, Segura, Ruiz-Cortés. *Automated analysis of feature models 20 years later*. Information Systems, 2010.
* Sundermann et al. *Yet another textual variability language? A community effort towards a unified language*. SPLC 2021.
* Benavides et al. *UVL: Feature modelling with the Universal Variability Language*. Journal of Systems and Software, 2025.
* Darwiche, Marquis. *A Knowledge Compilation Map*. JAIR, 2002.

Example models `printer.uvl` and `busybox.uvl` come from the
[SoftVarE feature-model-benchmark](https://github.com/SoftVarE-Group/feature-model-benchmark)
(MIT, see `docs/examples/LICENSE-feature-model-benchmark`).

## License

© Juanma Quijada.

* **Code** (`docs/assets/`, `tools/`, `tests/`): [MIT](LICENSE).
* **Course content** (lesson texts, exercises, diagrams and videos): [Creative Commons Attribution 4.0 International](LICENSE-CONTENT) (CC BY 4.0). You may reuse and adapt it, also in your own courses, as long as you credit learnUVL and link to this repository.
* Example models from third parties keep their own licence (see above).
