#!/usr/bin/env python3
"""Write out/yt_LANG.json (title, description with chapters, tags) from the film's chapter file.
usage: python3 yt_meta.py LANG   (run from the repository root or anywhere)"""
import json, os, sys

lang = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "out")
ch = json.load(open(f"{OUT}/learnuvl_{lang}.chapters.json"))
NAMES = {
    "en": {"title": "UVL in one minute", "explosion": "The combinatorial explosion", "model": "Feature models and configurators",
           "uvl": "UVL: feature models as text", "syntax": "Writing UVL: groups and constraints", "logic": "From UVL to logic, CNF and DIMACS",
           "analysis": "Automated analysis", "course": "What the course includes", "exercise": "Auto-checked exercises",
           "countless": "Counting configurations: countless", "cta": "Start learning"},
    "es": {"title": "UVL en un minuto", "explosion": "La explosión combinatoria", "model": "Modelos de características y configuradores",
           "uvl": "UVL: modelos de características en texto", "syntax": "Escribir UVL: grupos y restricciones", "logic": "De UVL a lógica, CNF y DIMACS",
           "analysis": "Análisis automatizado", "course": "Qué incluye el curso", "exercise": "Ejercicios autocorregidos",
           "countless": "Contar configuraciones: countless", "cta": "Empieza a aprender"},
}[lang]
chapters = "\n".join(f"{int(c['at'] // 60)}:{int(c['at'] % 60):02d} {NAMES[c['scene']]}" for c in ch)
links = """Course (free, in your browser): https://juaquicar.github.io/learn-uvl/
Code (MIT): https://github.com/juaquicar/learn-uvl
Playground: https://juaquicar.github.io/learn-uvl/playground.html
countless (exact configuration counting): https://github.com/juaquicar/countless"""
if lang == "en":
    title = "Learn UVL, the Universal Variability Language — free interactive course for engineers"
    desc = f"""Almost all software is configurable, and every option doubles the number of combinations. Feature models describe the rules; UVL is the community's standard language to write them.

learnUVL is a free, bilingual (English / Spanish) interactive course that takes you from zero to mastery: variability and product lines, feature models, UVL syntax, cross-tree constraints, attributes and types, language levels, the logic behind it (CNF, DIMACS, SAT and #SAT), automated analysis, tooling (flamapy, UVLHub, FeatureIDE) and exact configuration counting. Every lesson has live labs with a feature diagram, a configurator, exact counting and auto-checked exercises.

It is the prequel to countless, which counts 10^1534 configurations of a real automotive product line in your browser.

{links}

{chapters}

Narration: synthetic voice (Piper TTS). Footage: the course itself, recorded in headless Chrome.
#UVL #FeatureModels #SoftwareProductLines #Variability #SAT"""
    tags = ["UVL", "Universal Variability Language", "feature model", "feature models", "software product lines", "variability",
            "SAT", "#SAT", "model counting", "flamapy", "FeatureIDE", "configuration", "software engineering", "tutorial", "course"]
else:
    title = "Aprende UVL, el Lenguaje Universal de Variabilidad — curso interactivo gratuito para ingenieros"
    desc = f"""Casi todo el software se configura, y cada opción duplica el número de combinaciones. Los modelos de características describen las reglas; UVL es el lenguaje estándar de la comunidad para escribirlos.

learnUVL es un curso interactivo, gratuito y bilingüe (español / inglés) que te lleva de cero a dominarlo: variabilidad y líneas de producto, modelos de características, sintaxis UVL, restricciones cross-tree, atributos y tipos, niveles del lenguaje, la lógica que hay debajo (CNF, DIMACS, SAT y #SAT), análisis automatizado, herramientas (flamapy, UVLHub, FeatureIDE) y conteo exacto de configuraciones. Cada lección tiene laboratorios vivos con diagrama, configurador, conteo exacto y ejercicios autocorregidos.

Es la antesala de countless, que cuenta las 10^1534 configuraciones de una línea de productos real de automoción en tu navegador.

{links}

{chapters}

Narración: voz sintética (Piper TTS). Imágenes: el propio curso, grabado en Chrome headless.
#UVL #ModelosDeCaracterísticas #LíneasDeProducto #Variabilidad #SAT"""
    tags = ["UVL", "Universal Variability Language", "modelos de características", "feature models", "líneas de producto software",
            "variabilidad", "SAT", "conteo de modelos", "flamapy", "FeatureIDE", "ingeniería del software", "tutorial", "curso"]
json.dump({"title": title[:100], "description": desc, "tags": tags, "privacy": "unlisted", "language": lang},
          open(f"{OUT}/yt_{lang}.json", "w"), ensure_ascii=False, indent=1)
print(f"{OUT}/yt_{lang}.json", len(title))
