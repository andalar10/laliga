#!/usr/bin/env python3
"""Retoques a mano de cracks sobre las barajas laliga y champions, después de reequilibrar.py (criterio de Andrés, 2026-12-25).
Las habilidades de crack marcan la diferencia que no cabe en 6 caras: se dan por lo determinante que es cada uno, no por precio.
Escribe src/data/*.json y db/007_ajustes_cracks.sql. Uso: python3 -I tools/ajustes_cracks.py (repetible)"""
import json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PEN, EXP = 'Lanzador de penaltis', 'Experto en penaltis'
VINI = dict(price=26, acts='TP LD AD PF PB CO'.split(), skill=PEN)
RAPHA = dict(price=36, rar='g', acts='LD TP PB TP PF TP'.split(), skill=PEN)
COURT = dict(acts='PAR PAR GOL PAR GOL PAR'.split()) # mismas paradas que Oblak: lo distingue el Salvador 1-2-3
AJ = {'laliga': {'Courtois': COURT, 'Unai Simón': dict(price=26, skill=EXP), 'Vinícius Jr.': VINI, 'Raphinha': RAPHA},
      'champions': {'Courtois': COURT, 'De Bruyne': dict(acts='AD PB TP AD PA CO'.split()), 'Neuer': dict(price=22), 'Vinícius Jr.': VINI, 'Raphinha': RAPHA, 'Haaland': dict(price=32, acts='TP PF TP PB TP CO'.split()), 'Mbappé': dict(acts='PB AD TP PF TP PF'.split())}}
# Niveles de las habilidades de crack: 1, 1-2 o 1-2-3 (como «Salvador»). Quien no está en la lista no tiene ninguna.
N = {1: '1', 2: '1-2', 3: '1-2-3'}
NIV = {'laliga': {'Salvador': {'Courtois': 3, 'Oblak': 2}, 'Muralla': {'Cubarsí': 2, 'Cuti Romero': 2, 'Rüdiger': 1},
                  'Visión de juego': {'Pedri': 3, 'Rodri': 3, 'Bellingham': 2, 'Valverde': 1}, 'Pase de oro': {'Pedri': 2, 'De Jong': 1, 'Isco': 1},
                  'Killer': {'Mbappé': 3, 'Lamine Yamal': 2, 'Raphinha': 2, 'Julián Álvarez': 1, 'Iago Aspas': 1}},
       'champions': {'Salvador': {'Courtois': 3, 'Oblak': 2, 'Donnarumma': 2, 'Alisson': 1, 'Neuer': 1}, 'Muralla': {'Van Dijk': 3, 'Saliba': 2, 'Marquinhos': 1, 'Cubarsí': 1},
                     'Visión de juego': {'Pedri': 3, 'Rodri': 3, 'De Bruyne': 2, 'Bellingham': 2, 'Vitinha': 2, 'Musiala': 1, 'Wirtz': 1, 'Declan Rice': 1},
                     'Pase de oro': {'De Bruyne': 3, 'Pedri': 2, 'Bruno Fernandes': 2, 'Kimmich': 1, 'Vitinha': 1},
                     'Killer': {'Mbappé': 3, 'Haaland': 3, 'Harry Kane': 2, 'Lamine Yamal': 2, 'Raphinha': 2, 'Dembélé': 2, 'Isak': 1, 'Lautaro Martínez': 1}}}
sql = '-- Ajustes de cracks (tools/ajustes_cracks.py). No toca cartas editadas a mano desde la app.\n'
for f, cs in AJ.items():
    p = os.path.join(R, 'src/data', f + '.json'); d = json.load(open(p, encoding='utf-8'))
    por = {j['name']: j for j in d['jugadores']}; tocadas = set()
    for n, c in cs.items(): por[n].update(c); tocadas.add(n)
    for j in d['jugadores']: # fuera los niveles anteriores y se ponen los de la tabla
        t = [x for x in j['skill'].split(' | ') if x and not any(x.startswith(h) for h in NIV[f])]
        t += [h + ' ' + N[q[j['name']]] for h, q in NIV[f].items() if j['name'] in q]
        if ' | '.join(t) != j['skill']: tocadas.add(j['name'])
        j['skill'] = ' | '.join(t)
    assert all(n in por for q in NIV[f].values() for n in q)
    for j in d['jugadores']:
        if j['name'] in tocadas or any(j['name'] in q for q in NIV[f].values()):
            sql += "update public.lj_jugadores set rar='%s', price=%d, acts='{%s}', skill='%s' where mazo='%s' and id='%s' and updated_by is null; -- %s\n" % (j['rar'], j['price'], ','.join(j['acts']), j['skill'], f, j['id'], j['name'])
    open(p, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, separators=(',', ':')))
open(os.path.join(R, 'db/007_ajustes_cracks.sql'), 'w', encoding='utf-8').write(sql)
