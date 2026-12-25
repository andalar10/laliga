#!/usr/bin/env python3
"""Baraja «Leyendas del fútbol» (v0.22): 160 futbolistas históricos, con el molde de la baraja original.
 - Mismo reparto que la original: 20 porteros, 47 defensas, 49 medios y 44 delanteros.
 - Mismo dinero por posición: PRECIOS reparte entre los de cada demarcación la misma suma que la original (6-40 M).
   En porteros y delanteros los precios son idénticos; en defensas y medios la suma se concentra más en los mejores.
 - Mismas acciones por precio: puntos por cara y objetivo de tools/reequilibrar.py. El estilo de cada uno decide qué caras le tocan.
 - Las grandes figuras ofensivas que además organizaban (Maradona, Di Stéfano, Cruyff, Zico…) van de medios.
Escribe src/data/leyendas.json y db/008_carga_leyendas.sql. Uso: python3 -I tools/mazo_leyendas.py (repetible: mismo resultado siempre)
Cada línea: selección dorsal | nombre | camiseta | época | caras de su estilo | habilidades. Van ordenados de más a menos caro."""
import collections as C, json, os, random
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARTAS = {'POR': """
URS 1 | Yashin | YASHIN | 50-60 | | PP S3
ESP 1 | Casillas | CASILLAS | 2000 | | PP S2
ITA 1 | Buffon | BUFFON | 2000 | | PP S2
ENG 1 | Gordon Banks | BANKS | 60 | | S1
GER 1 | Sepp Maier | MAIER | 70 | | S1
DEN 1 | Schmeichel | SCHMEICHEL | 90 | | PP
ITA 1 | Dino Zoff | ZOFF | 70-80 | |
GER 1 | Oliver Kahn | KAHN | 90-2000 | | PP
NED 1 | Van der Sar | VAN DER SAR | 90-2000 | | PP
ESP 1 | Ricardo Zamora | ZAMORA | 20-30 | |
CZE 1 | Petr Čech | ČECH | 2000 | |
ESP 1 | Iríbar | IRÍBAR | 60-70 | |
ARG 5 | Fillol | FILLOL | 70-80 | |
BRA 1 | Taffarel | TAFFAREL | 90 | | PP
URS 1 | Dasáyev | DASÁYEV | 80 | |
BEL 1 | Preud'homme | PREUD'HOMME | 80-90 | |
ESP 1 | Zubizarreta | ZUBIZARRETA | 80-90 | |
CMR 1 | N'Kono | N'KONO | 80 | |
PRY 1 | Chilavert | CHILAVERT | 90 | | PP
COL 1 | Higuita | HIGUITA | 90 | |
""", 'DEF': """
GER 5 | Beckenbauer | BECKENBAUER | 60-70 | AM AD TP | M2
ITA 3 | Paolo Maldini | MALDINI | 90-2000 | AM AD CO | M3
ITA 6 | Franco Baresi | BARESI | 80-90 | AM AD | M2
BRA 6 | Roberto Carlos | ROBERTO CARLOS | 90-2000 | LD TP | LF
BRA 2 | Cafú | CAFÚ | 90-2000 | AD AM |
ENG 6 | Bobby Moore | BOBBY MOORE | 60 | AM AD | M1
ESP 15 | Sergio Ramos | SERGIO RAMOS | 2000-10 | CO PF TP | RC
ITA 5 | Cannavaro | CANNAVARO | 2000 | AM CO | M1
ARG 19 | Passarella | PASSARELLA | 70-80 | LD CO PF | RC
ESP 5 | Puyol | PUYOL | 2000 | CO AM | RC
NED 4 | Ronald Koeman | KOEMAN | 80-90 | LD TP PF | LF
ITA 3 | Facchetti | FACCHETTI | 60-70 | TP CO |
BRA 4 | Carlos Alberto | CARLOS ALBERTO | 60-70 | TP AD |
ITA 7 | Scirea | SCIREA | 70-80 | AM AD |
BRA 3 | Nilton Santos | NILTON SANTOS | 50-60 | AD AM |
ITA 13 | Nesta | NESTA | 90-2000 | AM |
CHI 5 | Elías Figueroa | FIGUEROA | 70 | CO AM | RC
GER 16 | Philipp Lahm | LAHM | 2000-10 | AD AM |
NED 12 | Ruud Krol | KROL | 70 | AM AD |
BRA 2 | Djalma Santos | DJALMA SANTOS | 50-60 | AD LD |
FRA 15 | Thuram | THURAM | 90-2000 | AM TP |
ESP 6 | Fernando Hierro | HIERRO | 90 | PF TP CO | LP
ARG 4 | Javier Zanetti | ZANETTI | 90-2000 | AD AM |
GER 3 | Andreas Brehme | BREHME | 80-90 | PF LD | LP
FRA 8 | Desailly | DESAILLY | 90 | CO AM |
GER 6 | Matthias Sammer | SAMMER | 90 | TP AD |
GER 3 | Paul Breitner | BREITNER | 70-80 | PF TP | LP
URU 2 | José Nasazzi | NASAZZI | 20-30 | AM |
URU 5 | Santamaría | SANTAMARÍA | 50-60 | AM CO |
ENG 5 | Rio Ferdinand | FERDINAND | 2000 | AM CO | RC
ITA 3 | Chiellini | CHIELLINI | 2000-10 | CO TR | RC
SRB 15 | Vidić | VIDIĆ | 2000 | CO TR | RC
ENG 6 | John Terry | TERRY | 2000 | CO TP | RC
NED 3 | Jaap Stam | STAM | 90-2000 | TR AM |
URU 3 | Diego Godín | GODÍN | 2010 | CO TR | RC
ESP 3 | Gerard Piqué | PIQUÉ | 2010 | CO AM | RC
FRA 5 | Laurent Blanc | BLANC | 90 | PF CO | LP
BRA 12 | Marcelo | MARCELO | 2010 | AD TP |
ENG 3 | Ashley Cole | ASHLEY COLE | 2000 | AD AM |
FRA 3 | Lizarazu | LIZARAZU | 90 | AD AM |
ITA 2 | Bergomi | BERGOMI | 80-90 | AM TR |
GER 2 | Berti Vogts | VOGTS | 70 | AM TR |
SCO 6 | Alan Hansen | HANSEN | 80 | AM AD |
ESP 3 | Camacho | CAMACHO | 70-80 | AM TR |
ESP 11 | Rafael Gordillo | GORDILLO | 80 | AD LD |
PRT 3 | Pepe | PEPE | 2000-10 | CO TR | RC
BEL 4 | Vincent Kompany | KOMPANY | 2010 | CO TP | RC
""", 'MED': """
ARG 10 | Maradona | MARADONA | 80 | TP AD LD | LF P3 V2
ARG 9 | Di Stéfano | DI STÉFANO | 50 | TP AD | V3
NED 14 | Johan Cruyff | CRUYFF | 70 | TP AD AM | V2 P1
FRA 10 | Zidane | ZIDANE | 90-2000 | TP AD PF | LP V2
ESP 8 | Xavi | XAVI | 2000-10 | AD AM PA | V3 P1
ESP 6 | Iniesta | INIESTA | 2000-10 | AD TP AM | P2 V1
FRA 10 | Platini | PLATINI | 80 | LD TP PF | LF P1
BRA 10 | Zico | ZICO | 80 | LD TP AD | LF
GER 10 | Lothar Matthäus | MATTHÄUS | 80-90 | TP PF LD | LP
BRA 10 | Ronaldinho | RONALDINHO | 2000 | AD LD TP | LF
CRO 10 | Luka Modrić | MODRIĆ | 2010 | AD AM TP | V1
ENG 9 | Bobby Charlton | BOBBY CHARLTON | 60 | TP LD |
ITA 21 | Andrea Pirlo | PIRLO | 2000 | AD LD AM | LF V1
NED 10 | Ruud Gullit | GULLIT | 80-90 | TP CO |
BRA 6 | Didí | DIDÍ | 50 | LD AD |
DEN 10 | Michael Laudrup | LAUDRUP | 90 | AD PA AM | P2
ESP 10 | Luis Suárez Miramontes | LUIS SUÁREZ | 60 | AD TP |
BRA 8 | Sócrates | SÓCRATES | 80 | AD PF PA |
BRA 11 | Rivelino | RIVELINO | 70 | LD TP | LF
BRA 8 | Kaká | KAKÁ | 2000 | TP AD |
NED 17 | Frank Rijkaard | RIJKAARD | 80-90 | AM CO |
NED 13 | Johan Neeskens | NEESKENS | 70 | PF TP | LP
BRA 15 | Falcão | FALCÃO | 80 | AD TP |
GER 8 | Toni Kroos | KROOS | 2010 | AD AM LD |
ENG 4 | Steven Gerrard | GERRARD | 2000 | TP LD |
CZE 11 | Pavel Nedvěd | NEDVĚD | 90-2000 | TP LD |
ESP 5 | Sergio Busquets | BUSQUETS | 2010 | AM PA AD |
ROU 10 | Gheorghe Hagi | HAGI | 90 | LD TP AD |
URU 10 | Schiaffino | SCHIAFFINO | 50 | TP AD |
ENG 8 | Frank Lampard | LAMPARD | 2000 | TP PF | LP
ENG 7 | David Beckham | BECKHAM | 90-2000 | LD AD | LF
TCH 6 | Josef Masopust | MASOPUST | 60 | AM TP |
ARG 10 | Riquelme | RIQUELME | 2000 | AD LD PA |
GER 10 | Günter Netzer | NETZER | 70 | AD LD |
ENG 8 | Paul Scholes | SCHOLES | 90-2000 | TP AM |
FRA 4 | Patrick Vieira | VIEIRA | 90-2000 | AM TR |
GER 8 | Bernd Schuster | SCHUSTER | 80 | LD AD |
GER 13 | Michael Ballack | BALLACK | 2000 | TP CO |
ESP 14 | Xabi Alonso | XABI ALONSO | 2000-10 | AM AD |
PRT 10 | Rui Costa | RUI COSTA | 90-2000 | AD PA |
PRT 20 | Deco | DECO | 2000 | AD LD |
COL 10 | Valderrama | VALDERRAMA | 90 | AD PA |
ESP 4 | Pep Guardiola | GUARDIOLA | 90 | AM PA |
URU 5 | Obdulio Varela | O. VARELA | 50 | AM TR |
NED 10 | Clarence Seedorf | SEEDORF | 90-2000 | TP AM |
IRL 6 | Roy Keane | ROY KEANE | 90-2000 | AM TR |
ARG 5 | Fernando Redondo | REDONDO | 90 | PA AM |
FRA 6 | Makélélé | MAKÉLÉLÉ | 2000 | AM PA |
GER 12 | Wolfgang Overath | OVERATH | 60-70 | AD PA |
""", 'DEL': """
BRA 10 | Pelé | PELÉ | 60 | TP CO PF | LP K3
ARG 10 | Leo Messi | MESSI | 2010 | TP LD AD | LF K3
PRT 7 | Cristiano Ronaldo | CRISTIANO | 2010 | TP PF CO | LP K3
BRA 9 | Ronaldo Nazário | RONALDO | 90-2000 | TP PF | K2
HUN 10 | Ferenc Puskás | PUSKÁS | 50 | TP LD PF | LF K2
GER 13 | Gerd Müller | G. MÜLLER | 70 | TP CO | RC K2
PRT 13 | Eusébio | EUSÉBIO | 60 | TP PF | LP K1
BRA 7 | Garrincha | GARRINCHA | 60 | AD LD TP |
NED 9 | Marco van Basten | VAN BASTEN | 80-90 | TP CO | RC K1
BRA 11 | Romário | ROMÁRIO | 90 | TP |
NIR 7 | George Best | BEST | 60-70 | TP AD PA |
FRA 12 | Thierry Henry | HENRY | 2000 | TP AD |
ESP 8 | Ladislao Kubala | KUBALA | 50 | LD PF TP | LF
ESP 11 | Paco Gento | GENTO | 50-60 | AD PA CO |
ITA 9 | Giuseppe Meazza | MEAZZA | 30 | TP PF |
HUN 8 | Sándor Kocsis | KOCSIS | 50 | CO TP | RC
ESP 7 | Raúl | RAÚL | 90-2000 | TP PA |
PRT 7 | Luís Figo | FIGO | 90-2000 | AD PA LD |
BRA 10 | Rivaldo | RIVALDO | 90-2000 | LD TP |
ITA 10 | Roberto Baggio | BAGGIO | 90 | LD PF PA | LF
GER 11 | Rummenigge | RUMMENIGGE | 80 | TP CO |
FRA 17 | Just Fontaine | FONTAINE | 50 | TP CO |
BUL 8 | Hristo Stoichkov | STOICHKOV | 90 | LD PF TP | LF
UKR 7 | Shevchenko | SHEVCHENKO | 90-2000 | TP PA |
CMR 9 | Samuel Eto'o | ETO'O | 2000 | TP PA |
LBR 9 | George Weah | WEAH | 90 | TP LD |
MEX 9 | Hugo Sánchez | HUGO SÁNCHEZ | 80-90 | PF CO TP | LP
ARG 10 | Mario Kempes | KEMPES | 70-80 | TP LD |
ESP 9 | Telmo Zarra | ZARRA | 40-50 | CO TP | RC
ARG 9 | Batistuta | BATISTUTA | 90 | LD TP |
NED 10 | Dennis Bergkamp | BERGKAMP | 90 | AD TP PA |
SWE 10 | Ibrahimović | IBRAHIMOVIĆ | 2000-10 | TP LD TR |
ESP 7 | David Villa | VILLA | 2000-10 | PF TP | LP
CIV 11 | Didier Drogba | DROGBA | 2000 | CO TP | RC
FRA 7 | Éric Cantona | CANTONA | 90 | PF TR TP | LP
ITA 11 | Gigi Riva | RIVA | 60-70 | TP LD |
ESP 7 | Butragueño | BUTRAGUEÑO | 80 | PA TP |
ITA 20 | Paolo Rossi | PAOLO ROSSI | 80 | TP CO |
ITA 10 | Francesco Totti | TOTTI | 90-2000 | LD PA PF |
ITA 7 | Del Piero | DEL PIERO | 90-2000 | LD PF | LF
FRA 18 | Raymond Kopa | KOPA | 50 | AD PA |
GER 18 | Jürgen Klinsmann | KLINSMANN | 90 | CO TP | RC
SCO 7 | Kenny Dalglish | DALGLISH | 70-80 | PA AD |
ESP 9 | Fernando Torres | TORRES | 2000 | TP PA |
"""}
r = lambda t: [int(p) for x in t.split() for p, n in [(x.split('x') + ['1'])[:2]] for _ in range(int(n))]
PRECIOS = {'POR': r('40 30x2 18x2 16x5 14x2 12 10x5 8x2'), 'DEF': r('36 30 22 20 16x2 14x5 12x3 10x12 8x15 6x6'),
           'MED': r('40 36x2 30 26x2 22 20x2 18 16x4 14x4 16x4 14x2 12x6 10x4 9 8x12 6x2'), 'DEL': r('40x2 36x2 30 26 24 22 20x7 18x2 16x4 14x7 12x6 10x7 8x3')}
for q in PRECIOS.values(): q.sort(reverse=True)
CLUBS = {k: dict(n=n, p=p, s=s, k=t, r=1) for k, n, p, s, t in (x.split('|') for x in """URS|Unión Soviética|#c8201c|#ffffff|s
ESP|España|#c4161c|#f3c13a|s
ITA|Italia|#1f5fae|#ffffff|s
ENG|Inglaterra|#ffffff|#1a2a55|s
GER|Alemania|#ffffff|#16181d|s
DEN|Dinamarca|#c8202f|#ffffff|s
NED|Países Bajos|#f06a12|#16181d|s
CZE|Rep. Checa|#c9202c|#1d3f86|s
TCH|Checoslovaquia|#c9202c|#ffffff|s
BRA|Brasil|#f7d117|#12834a|s
ARG|Argentina|#ffffff|#74b4e3|v
PRY|Paraguay|#ffffff|#c8202f|v
COL|Colombia|#f5cf1b|#1d3f86|s
BEL|Bélgica|#c0202a|#f3c13a|s
CMR|Camerún|#16794a|#e8c22c|s
CHI|Chile|#cc2128|#1d3f86|s
FRA|Francia|#1f4aa0|#ffffff|s
SCO|Escocia|#17264f|#ffffff|s
SRB|Serbia|#b9202e|#ffffff|s
URU|Uruguay|#6fb2e2|#16181d|s
PRT|Portugal|#a91824|#1a7a45|s
CRO|Croacia|#ffffff|#d01f2e|v
HUN|Hungría|#a81c2c|#ffffff|s
NIR|Irlanda del Norte|#17804b|#ffffff|s
IRL|Irlanda|#1c8a4c|#f0a12c|s
ROU|Rumanía|#f4cd1d|#1d3f86|s
BUL|Bulgaria|#ffffff|#17804b|s
UKR|Ucrania|#f6d02a|#2a63b4|s
LBR|Liberia|#c4202c|#ffffff|s
MEX|México|#14693f|#ffffff|s
SWE|Suecia|#f6cf1f|#1d58a0|s
CIV|Costa de Marfil|#f0801e|#ffffff|s""".splitlines())}
N = {'1': '1', '2': '1-2', '3': '1-2-3'}
HAB = {'RC': 'Remata-córners', 'LP': 'Lanzador de penaltis', 'LF': 'Especialista en libres directos', 'PP': 'Experto en penaltis'}
CRACK = {'S': 'Salvador', 'M': 'Muralla', 'V': 'Visión de juego', 'P': 'Pase de oro', 'K': 'Killer'}
hab = lambda x: HAB[x] if x in HAB else CRACK[x[0]] + ' ' + N[x[1]]
# mismos valores y límites que tools/reequilibrar.py
P = dict(PF=4, TP=3, LD=2, AD=2, CO=1, AM=1, PB=0, PA=0, TR=-1, PC=-4, GP=-6)
pts = lambda a, s: sum(P[x] for x in a) + (1 if any(h in s for h in ('Remata', 'Lanzador', 'libres')) else 0)
objetivo = lambda p, m: {'DEF': -4 + .40 * m, 'MED': .40 * m, 'DEL': 5 + .30 * m}[p]
def caras(pos, precio, estilo, skill, frec, rnd):
    if pos == 'POR':
        n = 4 if precio >= 24 else 3 if precio >= 14 else 2
        a = ['PAR'] * n + ['GOL'] * (6 - n); rnd.shuffle(a); return a
    t = objetivo(pos, precio); mejor = None
    W = {a: frec[a] + (22 if a in estilo else 0) for a in P if frec[a] >= 2 and not (pos == 'DEF' and a == 'PA')}
    for a in estilo: W.setdefault(a, 22)
    for _ in range(8000):
        a = rnd.choices(list(W), list(W.values()), k=6); c = C.Counter(a)
        if c['PB'] > 3 or c['GP'] > 1 or c['PC'] > 1 or c['TR'] > 1 or c['PF'] > 2 or c['TP'] > (4 if precio >= 30 else 3) or c['PA'] > 2 or max(c[x] for x in ('LD', 'CO', 'AM', 'AD')) > 2: continue
        if (c['GP'] or c['TR']) and precio >= 20 or c['GP'] + c['PC'] + c['TR'] > 2 or (c['PC'] and precio >= 24) or (pos == 'DEL' and (c['GP'] or c['PC'])) or not c['PB']: continue
        s = -2 * abs(pts(a, skill) - t) + .5 * len(c) + .5 * sum(min(c[x], 2) for x in estilo) + .5 * sum(1 for x in estilo if c[x])
        if mejor is None or s > mejor[0]: mejor = (s, a)
    return mejor[1]
if __name__ == '__main__':
    base = json.load(open(os.path.join(R, 'src/data/original.json'), encoding='utf-8')); O = base['jugadores']; J = []; rnd = random.Random('leyendas')
    for pos, txt in CARTAS.items():
        L = [[x.strip() for x in ln.split('|')] for ln in txt.strip().splitlines()]; pr = PRECIOS[pos]; q = [j['price'] for j in O if j['pos'] == pos]
        assert len(L) == len(pr) == len(q) and sum(pr) == sum(q), (pos, len(L), len(pr), len(q), sum(pr), sum(q))
        frec = C.Counter(a for j in O if j['pos'] == pos for a in j['acts'])
        for (cab, name, shirt, era, est, sk), m in zip(L, pr):
            club, num = cab.split(); skill = ' | '.join(hab(x) for x in sk.split())
            J.append(dict(id='p%d' % len(J), club=club, name=name, shirt=shirt, num=int(num), pos=pos, rar='g' if m >= 22 else 's' if m >= 14 else 'n', price=m,
                          acts=caras(pos, m, est.split(), skill, frec, rnd), skill=skill, era=era))
    assert len({j['name'] for j in J}) == 160 and {j['club'] for j in J} == set(CLUBS)
    mazo = dict(id='leyendas', nombre='Leyendas del fútbol', clubs=CLUBS, acts=base['acts'], jugadores=J, acciones=base['acciones'])
    open(os.path.join(R, 'src/data/leyendas.json'), 'w', encoding='utf-8').write(json.dumps(mazo, ensure_ascii=False, separators=(',', ':')))
    filas = json.dumps([[j[k] for k in ('id', 'club', 'name', 'shirt', 'num', 'pos', 'rar', 'price', 'acts', 'skill')] for j in J], ensure_ascii=False, separators=(',', ':'))
    assert '$j$' not in filas
    open(os.path.join(R, 'db/008_carga_leyendas.sql'), 'w', encoding='utf-8').write(
        "-- Baraja «Leyendas del fútbol» (generado por tools/mazo_leyendas.py). No pisa cartas ya cargadas.\n"
        "insert into public.lj_jugadores (mazo,id,ord,club,name,shirt,num,pos,rar,price,acts,skill)\n"
        "select 'leyendas', r->>0, n::int - 1, r->>1, r->>2, r->>3, (r->>4)::int, r->>5, r->>6, (r->>7)::int, array(select jsonb_array_elements_text(r->8)), r->>9\n"
        "from jsonb_array_elements($j$" + filas + "$j$::jsonb) with ordinality t(r, n)\non conflict (mazo, id) do nothing;\n")
    print('OK', len(J), dict(C.Counter(j['pos'] for j in J)), dict(C.Counter(j['rar'] for j in J)))
    for p in ('DEF', 'MED', 'DEL'): print(p, 'desvío medio de puntos %.2f' % (sum(abs(pts(j['acts'], j['skill']) - objetivo(p, j['price'])) for j in J if j['pos'] == p) / len(CARTAS[p].strip().splitlines())))
