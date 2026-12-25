#!/usr/bin/env python3
"""Retoques a mano de cracks sobre las barajas laliga y champions, después de reequilibrar.py (criterio de Andrés, 2026-12-25).
Las habilidades de crack marcan la diferencia que no cabe en 6 caras: se dan por lo determinante que es cada uno, no por precio.
Escribe src/data/*.json y db/007_ajustes_cracks.sql. Uso: python3 -I tools/ajustes_cracks.py (repetible)"""
import json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PEN, EXP = 'Lanzador de penaltis', 'Experto en penaltis'
VINI = dict(price=26, acts='TP LD AD PF PB CO'.split(), skill=PEN)
RAPHA = dict(price=36, rar='g', acts='LD TP PB TP PF TP'.split(), skill=PEN + ' | Killer')
CORTO, UNO = dict(skill=EXP + ' | Salvador 1-2'), dict(skill=EXP + ' | Salvador 1')
AJ = {'laliga': {'Courtois': CORTO, 'Oblak': UNO, 'Unai Simón': dict(price=26, skill=EXP), 'Vinícius Jr.': VINI, 'Raphinha': RAPHA},
      'champions': {'Courtois': CORTO, 'Oblak': UNO, 'Donnarumma': UNO, 'Neuer': dict(price=22, skill=UNO['skill']), 'Vinícius Jr.': VINI, 'Raphinha': RAPHA,
                    'Haaland': dict(price=32, acts='TP PF TP PB TP CO'.split()),
                    'Mbappé': dict(acts='PB AD TP PF TP PF'.split())}}
sql = '-- Ajustes de cracks (tools/ajustes_cracks.py). No toca cartas editadas a mano desde la app.\n'
for f, cs in AJ.items():
    p = os.path.join(R, 'src/data', f + '.json'); d = json.load(open(p, encoding='utf-8'))
    for n, c in cs.items():
        q = [j for j in d['jugadores'] if j['name'] == n]; assert len(q) == 1, (f, n); j = q[0]; j.update(c)
        sql += "update public.lj_jugadores set rar='%s', price=%d, acts='{%s}', skill='%s' where mazo='%s' and id='%s' and updated_by is null; -- %s\n" % (j['rar'], j['price'], ','.join(j['acts']), j['skill'], f, j['id'], n)
    open(p, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, separators=(',', ':')))
open(os.path.join(R, 'db/007_ajustes_cracks.sql'), 'w', encoding='utf-8').write(sql)
