#!/usr/bin/env python3
"""Assemble the learnUVL explainer film.

    python3 make.py es timings   # synthesise the narration, write timings_es.json
    node record.mjs http://127.0.0.1:8790/ frames_es es timings_es.json
    python3 make.py es video     # cut the footage to the narration and join everything

Needs piper (with the voices in ./voices), ffmpeg and node with puppeteer-core.
"""
import json, os, subprocess as sp, sys, wave

lang, mode = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "video")
S = os.path.dirname(os.path.abspath(__file__))
OUT = f"{S}/build_{lang}"
os.makedirs(OUT, exist_ok=True)
VOICE = {"es": "es_ES-davefx-medium", "en": "en_US-ryan-high"}[lang]
FPS = 25
FACTS = json.load(open(f"{S}/facts.json"))

# (scene, kind, [(subtitle, spoken or None)])
ES = [
 ("title", "slide", [
  ("UVL, el Lenguaje Universal de Variabilidad.", "u uve ele, el Lenguaje Universal de Variabilidad."),
  ("Un curso interactivo y gratuito para ingenieros, de cero a dominarlo.", None),
 ]),
 ("explosion", "footage", [
  ("Casi todo el software se configura. Y cada opción nueva duplica el número de combinaciones.", None),
  ("Con trescientas opciones ya hay más combinaciones que átomos en el universo. No se puede probar todo: hay que describir las reglas.", None),
 ]),
 ("model", "footage", [
  ("Eso es un modelo de características: un árbol de opciones con reglas. Obligatorias, opcionales, alternativas y grupos or.", "Eso es un modelo de características: un árbol de opciones con reglas. Obligatorias, opcionales, alternativas, y grupos or."),
  ("Elige piña y el configurador propaga la decisión: los champiñones se vuelven imposibles, y el contador te dice exactamente cuántas pizzas válidas quedan.", None),
 ]),
 ("uvl", "slide", [
  ("UVL es la forma textual estándar de escribir estos modelos: texto indentado, legible, que se versiona en git como cualquier código.", "u uve ele es la forma textual estándar de escribir estos modelos: texto indentado, legible, que se versiona en guit como cualquier código."),
 ]),
 ("syntax", "footage", [
  ("Escribes el modelo y el diagrama se dibuja solo. Cada grupo tiene su notación: círculo lleno para lo obligatorio, arco para las alternativas.", None),
  ("Las restricciones cruzan el árbol: implica, excluye, equivale. Añade una y mira cómo cambia el número.", None),
 ]),
 ("logic", "footage", [
  ("Por debajo, cada modelo es una fórmula lógica. El curso te enseña a traducirlo, regla a regla, a forma normal conjuntiva y a DIMACS, el idioma de los solvers SAT.", "Por debajo, cada modelo es una fórmula lógica. El curso te enseña a traducirlo, regla a regla, a forma normal conjuntiva, y a dímacs, el idioma de los sólvers sat."),
 ]),
 ("analysis", "footage", [
  ("Y con esa fórmula llega el análisis automatizado: modelos vacíos, features muertas, falsas opcionales, y muestreo uniforme para probar sin sesgos.", "Y con esa fórmula llega el análisis automatizado: modelos vacíos, fíchers muertas, falsas opcionales, y muestreo uniforme para probar sin sesgos."),
 ]),
 ("course", "slide", [
  ("{LESSONS_ES}", "{LESSONS_ES_SPOKEN}"),
 ]),
 ("exercise", "footage", [
  ("Los ejercicios se corrigen solos: no se compara texto, se razona sobre las configuraciones de tu modelo.", None),
 ]),
 ("countless", "slide", [
  ("Y al final, la pregunta difícil: ¿cuántas configuraciones hay? La última lección es la antesala de countless, que cuenta 10^1534 configuraciones en tu navegador.", "Y al final, la pregunta difícil: ¿cuántas configuraciones hay? La última lección es la antesala de cáuntles, que cuenta diez elevado a mil quinientas treinta y cuatro configuraciones en tu navegador."),
 ]),
 ("cta", "slide", [
  ("Es gratis, bilingüe y de código abierto, con licencia MIT. El enlace está en la descripción.", "Es gratis, bilingüe y de código abierto, con licencia eme i te. El enlace está en la descripción."),
 ]),
]
EN = [
 ("title", "slide", [
  ("UVL, the Universal Variability Language.", "U V L, the Universal Variability Language."),
  ("A free, interactive course for engineers, from zero to mastery.", None),
 ]),
 ("explosion", "footage", [
  ("Almost all software is configurable. And every new option doubles the number of combinations.", None),
  ("With three hundred options there are more combinations than atoms in the universe. You cannot test them all: you have to describe the rules.", None),
 ]),
 ("model", "footage", [
  ("That is a feature model: a tree of options with rules. Mandatory, optional, alternative and or groups.", None),
  ("Pick pineapple and the configurator propagates the decision: mushrooms become impossible, and the counter tells you exactly how many valid pizzas are left.", None),
 ]),
 ("uvl", "slide", [
  ("UVL is the standard textual way to write these models: indented, readable text you version in git like any other code.", "U V L is the standard textual way to write these models: indented, readable text you version in git like any other code."),
 ]),
 ("syntax", "footage", [
  ("You write the model and the diagram draws itself. Every group has its notation: a filled circle for mandatory, an arc for alternatives.", None),
  ("Constraints cut across the tree: implies, excludes, equivalent. Add one and watch the number change.", None),
 ]),
 ("logic", "footage", [
  ("Underneath, every model is a logic formula. The course shows you how to translate it, rule by rule, into conjunctive normal form and DIMACS, the language of SAT solvers.", "Underneath, every model is a logic formula. The course shows you how to translate it, rule by rule, into conjunctive normal form, and DIMACS, the language of SAT solvers."),
 ]),
 ("analysis", "footage", [
  ("And with that formula comes automated analysis: void models, dead features, false optional features, and uniform sampling to test without bias.", None),
 ]),
 ("course", "slide", [
  ("{LESSONS_EN}", "{LESSONS_EN_SPOKEN}"),
 ]),
 ("exercise", "footage", [
  ("Exercises check themselves: no text comparison, the checker reasons about the configurations of your model.", None),
 ]),
 ("countless", "slide", [
  ("And at the end, the hard question: how many configurations are there? The last lesson is the prequel to countless, which counts 10^1534 configurations in your browser.", "And at the end, the hard question: how many configurations are there? The last lesson is the prequel to countless, which counts ten to the one thousand five hundred and thirty four configurations in your browser."),
 ]),
 ("cta", "slide", [
  ("It is free, bilingual and open source, under the MIT license. The link is in the description.", None),
 ]),
]

def fill(s):
    for k, v in FACTS.items():
        s = s.replace("{" + k + "}", str(v))
    return s

SCENES = [(sid, kind, [(fill(a), fill(b) if b else None) for a, b in lines]) for sid, kind, lines in {"es": ES, "en": EN}[lang]]
run = lambda *a, **k: sp.run(a, check=True, stdout=sp.DEVNULL, stderr=sp.PIPE, **k)

def wav_len(p):
    with wave.open(p) as w: return w.getnframes() / w.getframerate()

def tts(text, out):
    stamp = out + ".txt"
    if os.path.exists(out) and os.path.exists(stamp) and open(stamp).read() == text: return
    sp.run([os.path.expanduser("~/.local/bin/piper"), "-m", f"{S}/voices/{VOICE}.onnx", "-f", out, "--length-scale", "1.04"],
           input=text.encode(), check=True, stdout=sp.DEVNULL, stderr=sp.DEVNULL)
    open(stamp, "w").write(text)

def chunks(text, limit=58):
    words, out, cur = text.split(), [], ""
    for w in words:
        if cur and len(cur) + 1 + len(w) > limit: out.append(cur); cur = w
        else: cur = (cur + " " + w).strip()
    if cur: out.append(cur)
    if len(out) > 1 and len(out[-1]) < 14:
        last = out.pop(); out[-1] += " " + last
    return out

LEAD, GAP, TAIL = 0.5, 0.38, 0.9
# breathing room after the narration, so the pictures can finish what they are doing
EXTRA = {"explosion": 1.0, "model": 1.5, "syntax": 1.5, "analysis": 1.0, "exercise": 1.5}
plan = []
for sid, kind, lines in SCENES:
    t, starts, wavs = LEAD, [], []
    for i, (sub, spoken) in enumerate(lines):
        w = f"{OUT}/{sid}_{i}.wav"; tts(spoken or sub, w); d = wav_len(w)
        starts.append(round(t, 2)); wavs.append((w, t, d, sub)); t += d + GAP
    dur = round((t - GAP + TAIL + EXTRA.get(sid, 0)) * FPS) / FPS
    plan.append((sid, kind, wavs, dur, starts))
if mode == "timings":
    json.dump({sid: {"dur": dur, "lines": starts} for sid, kind, _, dur, starts in plan if kind == "footage"}, open(f"{S}/timings_{lang}.json", "w"), indent=1)
    for sid, kind, _, dur, starts in plan: print(f"{sid:8} {kind:8} {dur:5.1f} s  lines at {starts}")
    print("total", round(sum(p[3] for p in plan), 1), "s")
    sys.exit()

ts = lambda t: f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}"
parts, srt, clock, chapters = [], [], 0.0, []
for sid, kind, wavs, dur, starts in plan:
    chapters.append((sid, clock))
    flt = "".join(f"[{i}:a]adelay={int(st * 1000)}:all=1[a{i}];" for i, (_, st, _, _) in enumerate(wavs))
    flt += "".join(f"[a{i}]" for i in range(len(wavs))) + f"amix=inputs={len(wavs)}:normalize=0,apad=whole_dur={dur},aresample=48000,pan=stereo|c0=c0|c1=c0[a]"
    cmd = ["ffmpeg", "-y", "-loglevel", "error"]
    for w, *_ in wavs: cmd += ["-i", w]
    run(*cmd, "-filter_complex", flt, "-map", "[a]", "-t", f"{dur}", f"{OUT}/{sid}.wav")
    cues = []
    for w, st, d, sub in wavs:
        cs = chunks(sub); total = sum(len(c) for c in cs); a = st
        for c in cs:
            b = a + d * len(c) / total; cues.append((a, b, c)); a = b
    ml, mr = (372, 30) if kind == "footage" else (140, 140)
    ass = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: S,Noto Sans,46,&H00FFFFFF,&H00FFFFFF,&H000F0805,&HA00F0805,1,0,0,0,100,100,0,0,3,10,0,2,{ml},{mr},58,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    for a, b, c in cues:
        ass += f"Dialogue: 0,{ts(a)},{ts(b)},S,,0,0,0,,{c}\n"
        srt.append((clock + a, clock + b, c))
    open(f"{OUT}/{sid}.ass", "w").write(ass)
    fade = f"fade=t=in:st=0:d=0.3,fade=t=out:st={dur - 0.3:.2f}:d=0.3"
    sub = f"subtitles={OUT}/{sid}.ass"
    if kind == "slide":
        png = f"{OUT}/{sid}.png"
        run("node", f"{S}/slide.mjs", f"{S}/slides.html", sid, lang, png)
        nf = int(dur * FPS)
        vf = f"scale=3840:2160:flags=lanczos,zoompan=z='1+0.03*on/{nf}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={nf}:s=1920x1080:fps={FPS},{sub},{fade},format=yuv420p"
        vin = ["-i", png]
    else:
        frames = f"{S}/frames_{lang}/{sid}"
        have = len(os.listdir(frames)) / FPS
        if have + 0.05 < dur: print(f"  note: {sid} footage is {have:.1f} s, narration needs {dur:.1f} s (last frame held)")
        vf = f"tpad=stop_mode=clone:stop_duration={dur},{sub},{fade},format=yuv420p"
        vin = ["-framerate", str(FPS), "-i", f"{frames}/f%05d.jpg"]
    run("ffmpeg", "-y", "-loglevel", "error", *vin, "-i", f"{OUT}/{sid}.wav", "-vf", vf, "-t", f"{dur}", "-r", str(FPS),
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-c:a", "aac", "-b:a", "160k", "-shortest", f"{OUT}/{sid}.mp4")
    parts.append(f"{OUT}/{sid}.mp4"); clock += dur
    print(f"{sid}: {dur:.1f} s", flush=True)

open(f"{OUT}/list.txt", "w").write("".join(f"file '{p}'\n" for p in parts))
os.makedirs(f"{S}/../../out", exist_ok=True)
final = os.path.abspath(f"{S}/../../out/learnuvl_{lang}.mp4")
run("ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", f"{OUT}/list.txt", "-c", "copy", "-movflags", "+faststart", final)
st = lambda t: f"{int(t // 3600):02d}:{int(t % 3600 // 60):02d}:{int(t % 60):02d},{int(t * 1000 % 1000):03d}"
open(final[:-4] + ".srt", "w").write("".join(f"{i + 1}\n{st(a)} --> {st(b)}\n{c}\n\n" for i, (a, b, c) in enumerate(srt)))
json.dump([{"scene": s, "at": round(t, 1)} for s, t in chapters], open(final[:-4] + ".chapters.json", "w"))
print("total", f"{clock:.1f} s ->", final)
