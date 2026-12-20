#!/usr/bin/env python3
"""Extrae el mazo (clubes, futbolistas, tipos de carta de acción) de un index.html de cartas
(Champions/LaLiga/Premier) y lo guarda como JSON para el juego digital.
Uso: python3 -I tools/extraer_mazo.py ruta/index.html src/data/champions.json "champions" "Champions League 26-27"
"""
import json, re, sys
src, out, mid, nombre = sys.argv[1:5]
s = open(src, encoding="utf-8").read()
# futbolistas
i = s.index("const PLAYERS=") + len("const PLAYERS=")
j = s.index(";\n", i)
P = json.loads(s[i:j])
# clubes
i = s.index("const CLUBS={"); j = s.index("\n};", i)
clubs = {}
for m in re.finditer(r"^\s*([A-Z0-9]{2,4}):\{n:\"([^\"]+)\",p:'(#[0-9a-fA-F]+)',s:'(#[0-9a-fA-F]+)',k:'(\w)'\}", s[i:j+3], re.M):
    clubs[m.group(1)] = {"n": m.group(2), "p": m.group(3), "s": m.group(4), "k": m.group(5)}
# caras del dado
i = s.index("const ACT={"); j = s.index("\n};", i)
acts = {m.group(1): {"n": m.group(2), "t": m.group(3)} for m in re.finditer(r"(\w+):\{n:'([^']+)',t:'(\w)'\}", s[i:j])}
# acciones
i = s.index("const ACTION_TYPES=["); j = s.index("\n];", i)
body = s[i + len("const ACTION_TYPES="): j + 2]
acc = []
for m in re.finditer(r"\[(?:'([^']*)'|\"([^\"]*)\"),'([^']*)','([^']*)','([^']*)','([^']*)',(\d+)\]", body):
    acc.append({"nombre": m.group(1) or m.group(2), "icono": m.group(3), "efecto": m.group(4),
                "desc": m.group(5), "tono": m.group(6), "copias": int(m.group(7))})
jug = [{"id": f"p{k}", "club": r[0], "name": r[1], "shirt": r[2], "num": r[3], "pos": r[4],
        "rar": r[5], "price": r[6], "acts": r[7], "skill": r[8]} for k, r in enumerate(P)]
assert len(jug) == 160, len(jug)
assert sum(a["copias"] for a in acc) == 56, sum(a["copias"] for a in acc)
assert all(len(j["acts"]) == 6 for j in jug)
missing = {j["club"] for j in jug} - set(clubs)
assert not missing, missing
json.dump({"id": mid, "nombre": nombre, "clubs": clubs, "acts": acts, "jugadores": jug, "acciones": acc},
          open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("OK", len(jug), "futbolistas,", len(clubs), "clubes,", len(acc), "tipos de acción ->", out)
