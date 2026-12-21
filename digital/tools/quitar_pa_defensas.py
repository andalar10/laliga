#!/usr/bin/env python3
"""Los defensas NO tienen «pase atrás» en el juego real: cada cara PA de una carta de defensa se sustituye por otra
de las acciones que esa misma carta ya tiene (reparto aleatorio con semilla fija, ponderado por cuántas veces sale cada una).
Uso: python3 -I tools/quitar_pa_defensas.py   (idempotente: si ya no queda PA en defensas no cambia nada)"""
import json, os, random, collections
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NOMBRES = {'laliga': {'p107': 'Raţiu', 'p110': 'Raúl de Tomás', 'p28': 'Ruiz de Galarreta'}}  # correcciones hechas en el artefacto de revisión
for mid in ('laliga', 'champions'):
    f = os.path.join(R, 'src', 'data', mid + '.json')
    d = json.load(open(f, encoding='utf-8')); n = 0
    for j in d['jugadores']:
        if j['id'] in NOMBRES.get(mid, {}): j['name'] = NOMBRES[mid][j['id']]
        if j['pos'] != 'DEF' or 'PA' not in j['acts']: continue
        otras = [a for a in j['acts'] if a != 'PA']
        rnd = random.Random(mid + j['id'])
        j['acts'] = [rnd.choice(otras) if a == 'PA' else a for a in j['acts']]; n += 1
    open(f, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, separators=(',', ':')))
    c = collections.Counter(a for j in d['jugadores'] if j['pos'] == 'DEF' for a in j['acts'])
    print(mid, 'defensas corregidos:', n, '· acciones de defensas:', dict(c))
