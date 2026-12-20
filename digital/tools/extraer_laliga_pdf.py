#!/usr/bin/env python3
"""Extrae el mazo LaLiga 26-27 del PDF imprimible (LALIGA_26-27_cartas.pdf) a src/data/laliga.json.
Las cartas de acción son las mismas que las del mazo Champions (se copian de champions.json).
Uso: python3 tools/extraer_laliga_pdf.py LALIGA_26-27_cartas.pdf src/data/laliga.json src/data/champions.json
"""
import json, re, sys, pymupdf
pdf, out, champ = sys.argv[1:4]
C = json.load(open(champ, encoding='utf-8'))
ACTN = {v['n']: k for k, v in C['acts'].items()}
SKILLS = {}
for j in C['jugadores']:
    for s in j['skill'].split('|'):
        s = s.strip()
        if s: SKILLS[re.sub(r'\W', '', s.upper())] = s
# clubes de LaLiga: clave = nombre sin espacios en mayúsculas
CL = {
 'REALMADRID': ('RMA', 'Real Madrid', '#ffffff', '#f0b323', 's'), 'FCBARCELONA': ('FCB', 'FC Barcelona', '#a50044', '#004d98', 'v'),
 'ATLÉTICODEMADRID': ('ATM', 'Atlético de Madrid', '#ffffff', '#cb3524', 'v'), 'ATHLETICCLUB': ('ATH', 'Athletic Club', '#e30613', '#ffffff', 'v'),
 'REALSOCIEDAD': ('RSO', 'Real Sociedad', '#0067b1', '#ffffff', 's'), 'VILLARREALCF': ('VIL', 'Villarreal CF', '#fbe13c', '#005187', 's'),
 'REALBETIS': ('BET', 'Real Betis', '#ffffff', '#0bb363', 'v'), 'SEVILLAFC': ('SEV', 'Sevilla FC', '#ffffff', '#d4001f', 's'),
 'VALENCIACF': ('VAL', 'Valencia CF', '#ffffff', '#f18a00', 's'), 'CELTADEVIGO': ('CEL', 'Celta de Vigo', '#8ac3ee', '#ffffff', 's'),
 'DEPORTIVOALAVÉS': ('ALA', 'Deportivo Alavés', '#005baa', '#ffffff', 'v'), 'GETAFECF': ('GET', 'Getafe CF', '#005999', '#ffffff', 's'),
 'CAOSASUNA': ('OSA', 'CA Osasuna', '#d91a21', '#0a346f', 's'), 'RAYOVALLECANO': ('RAY', 'Rayo Vallecano', '#ffffff', '#e53027', 'v'),
 'RCDESPANYOL': ('ESP', 'RCD Espanyol', '#007fc8', '#ffffff', 'v'), 'ELCHECF': ('ELC', 'Elche CF', '#ffffff', '#009a3d', 's'),
 'LEVANTEUD': ('LEV', 'Levante UD', '#b4053f', '#004d98', 'v'), 'MÁLAGACF': ('MAL', 'Málaga CF', '#ffffff', '#1c75bc', 'v'),
 'RCDEPORTIVO': ('DEP', 'RC Deportivo', '#0a4aa8', '#ffffff', 's'), 'RACINGSANTANDER': ('RAC', 'Racing Santander', '#00863d', '#ffffff', 's'),
}
d = pymupdf.open(pdf)
jug, vistos = [], set()
for pn in range(len(d)):
    pg = d[pn]
    if not pg.get_text().lstrip()[:12].replace('\n', '')[0:1].isdigit(): continue
    if 'Futbolistas' not in pg.get_text(): continue
    cel = {}
    for b in pg.get_text('blocks'):
        x0, y0, x1, y1, t = b[:5]
        if y0 > 800: continue
        cel.setdefault((int((y0 - 40) // 150), 0 if x0 < 300 else 1), []).append((y0, x0, t.strip('\n')))
    for key in sorted(cel):
        bl = sorted(cel[key]); x0 = min(b[1] for b in bl)
        col = lambda b: b[1] < x0 + 80  # columna izquierda de la carta (datos)
        txt = [b[2] for b in bl if col(b)]
        faces = [b[2] for b in bl if not col(b)]
        m = re.match(r'(\d+)M\n(POR|DEF|MED|DEL)', txt[0]); assert m, txt[0]
        price, pos = int(m.group(1)), m.group(2)
        rar = {'GOLD': 'g', 'SILVER': 's', 'ESTÁNDAR': 'n'}[next(t for t in txt if t in ('GOLD', 'SILVER', 'ESTÁNDAR'))]
        dn = next(t for t in txt[1:] if re.fullmatch(r'[\d\n]+', t)).split('\n')[0]
        if len(dn) % 3 == 0 and dn == dn[:len(dn) // 3] * 3: dn = dn[:len(dn) // 3]
        i = next(k for k, t in enumerate(txt) if t.startswith('D O R S A L')) + 1
        resto = [l for l in '\n'.join(txt[i:]).split('\n') if not l.isdigit()]
        ic = next((k for k, l in enumerate(resto) if len(l.split()) >= 4 and all(len(w) <= 3 for w in l.split()) and sum(len(w) == 1 for w in l.split()) >= 3), None)
        assert ic is not None, (pn, key, resto)
        shirt = ' '.join(resto[:ic]).strip(); club = resto[ic].replace(' ', '')
        sk = []
        for l in resto[ic + 1:]:
            if l.startswith('★'): sk.append(l[1:].strip())
            elif sk: sk[-1] += ' ' + l.strip()
        skl = []
        for s in sk:
            k = re.sub(r'\W', '', s.upper()); assert k in SKILLS, s
            skl.append(SKILLS[k])
        acts = [ACTN[re.sub(r'\s+', ' ', f)] for f in faces]
        assert len(acts) == 6, (pn, key, faces)
        # el club aparece con letras separadas: «T A» de GETAFE sale como 'TA'; ya colapsado
        if club not in CL: CL[club] = ('??' + club[:3], club, '#888888', '#ffffff', 's')
        jug.append({'club': CL[club][0], 'shirt': shirt, 'num': int(dn), 'pos': pos, 'rar': rar, 'price': price, 'acts': acts, 'skill': ' | '.join(skl)})
        vistos.add(club)
for k, j in enumerate(jug):
    j['id'] = 'p%d' % k
    j['name'] = j['shirt'].title() if j['shirt'] == j['shirt'].upper() else j['shirt']
    jug[k] = {x: j[x] for x in ('id', 'club', 'name', 'shirt', 'num', 'pos', 'rar', 'price', 'acts', 'skill')}
clubs = {v[0]: {'n': v[1], 'p': v[2], 's': v[3], 'k': v[4]} for k, v in CL.items() if k in vistos}
json.dump({'id': 'laliga', 'nombre': 'LALIGA 26-27', 'clubs': clubs, 'acts': C['acts'], 'jugadores': jug, 'acciones': C['acciones']},
          open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
from collections import Counter
print('OK', len(jug), 'futbolistas,', len(clubs), 'clubes ->', out)
print(Counter(j['pos'] for j in jug), Counter(j['rar'] for j in jug))
