#!/usr/bin/env python3
"""Baraja «LALIGA 26-27 original»: transcripción de las 160 cartas del juego de mesa de Educa Borrás (fotos del 2026-12-25).
Genera src/data/original.json y db/005_carga_original.sql.  Uso: python3 -I tools/mazo_original.py
Formato: CLUB dorsal POS rareza precio | nombre | seis caras | habilidad.  Rareza: n blanca, s plata, g oro.
Habilidades: RC remata córners, LP lanza penalti, LF lanza faltas, PP para penaltis.
Traducción al motor: «Cesión medio» de un delantero y «Cesión defensa» de un medio = PA (retrocede una línea).
Casos especiales (la carta impresa no cabe en las reglas o está mal):
 - Courtois: impreso con caras de delantero (PF PB CO TP PB LD). Corregido por decisión de Andrés: el mejor portero, a 40 M (impreso 24).
 - A. Alti, cara 1: impreso «Córner en contra», que no existe en el reglamento ni en la tabla de jugadas. Se usa CO.
 - Take, cara 1: impreso «Cesión medio» siendo medio. Se usa AM (sigue en el medio).
 - Raphinha, cara 3: impreso «Cesión defensa» siendo delantero. Se usa PA (en el motor vuelve al medio)."""
import collections, json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARTAS = """
DEP 2 DEF n 8 | A. Alti | CO PF AM PB AM LD
VAL 5 DEF n 6 | Tárrega | PB PC GP TP PB AM
VAL 24 DEF n 14 | Maffeo | AM TR PF TP PB PB
OSA 22 DEF n 14 | Boyomo | AD AM PB AM GP PB
OSA 27 DEF n 8 | Arguibide | AM GP PB TR GP TP
OSA 5 DEF n 8 | Herrando | PC AD PF PC PB GP
RAC 6 DEF n 10 | Iñigo | GP PF AM PB PC LD
RAC 24 DEF n 8 | Belocian | PC AD PF PC PB GP
RAC 2 DEF n 10 | Mantilla | PC AD PF PC PB GP
VIL 12 DEF n 14 | Renato Veiga | AD PF PB GP AM PB
LEV 2 DEF n 8 | Mandi | PB PC GP TP PB AM
LEV 4 DEF n 6 | Dela | PB PC GP TP PB AM
CEL 5 DEF n 12 | Carreira | AD PF PB PB AM LD
CEL 20 DEF n 12 | Javi Rguez | PB AD PF TR PC AM
RAY 24 DEF n 8 | Lejeune | LD PF GP PB TR AM
RAY 20 DEF n 8 | Balliu | AD AM PB AM GP PB
RAY 2 DEF n 8 | Andrei | PC AD PF PC PB GP
ALA 14 DEF n 10 | N. Tenaglia | PC AD PF PC PB GP
VIL 22 DEL n 20 | Ayoze | LD PB LD CO TP PB | RC
LEV 21 DEL n 8 | Etta Eyong | PA CO TP PF PB TP
LEV 7 DEL n 10 | R. Brugué | PB CO TP LD PB TP
CEL 9 DEL n 8 | Jutgla | PB PB TP LD PB PF
MAL 11 DEL n 10 | Joaquín | PA CO TP CO PB PB
ALA 15 DEL n 20 | Lucas Boyé | PA CO TP CO PB LD | LF
GET 10 DEL n 10 | Satriano | PB CO TP PB PF TP
ELC 14 DEL n 12 | F. Niño | LD PB LD PB TP PB
RMA 15 MED n 20 | Arda Güler | PB TP PF PA TP AD
FCB 16 MED n 30 | Rodrigo | PB AD AD TP PF AD
ESP 10 MED n 8 | Pol Lozano | PB GP PB AD PB LD
ESP 8 MED n 6 | Edu Expósito | PB TP LD TP AD PB
ESP 28 MED n 8 | Javi H. | PB PA LD TP CO PB
RSO 18 MED n 18 | C. Soler | AD PB LD TP PB PF | LF
RMA 20 MED n 26 | Bernardo | TP PB AD TP PB PA
SEV 18 MED n 8 | Guridi | TP PB AD TP PB PA
SEV 24 MED n 18 | Fofana | PB LD AD TP PB PA
BET 17 MED n 12 | Riquelme | PA GP PB PB TP AD
BET 7 DEL s 20 | Antony | PB PF TP PB LD AD | LF
DEP 10 MED s 20 | Yeremay | LD TP PA PB AD PC | LF
ALA 11 DEL s 12 | T. Martínez | PB TP PF PB AD TP
RAC 20 MED s 16 | Canales | LD AD GP PB TP PB
SEV 9 DEL s 10 | Robbie Ure | PB TP PB LD PB TR
DEP 7 DEL s 18 | Aubameyang | PB CO TP PB PF PA | LP
VAL 14 DEF s 20 | Gayà | LD PC PB PC PB TP | LF
VIL 7 DEL s 20 | Gerard | TP PB TP PB PB LD
ATM 10 MED s 20 | Álex B. | AD TP CO LD TP PA
CEL 10 DEL s 18 | Iago Aspas | PF PA PB PB TP LD | LP
MAL 9 DEL s 14 | Chupe | PB PA PB PB TP LD
FCB 23 DEF s 24 | Kounde | GP AD PB TR TP AM
VIL 10 MED s 20 | A. Moleiro | CO LD AD TP PC PB | LF
GET 11 MED s 20 | R. Terrats | LD PC PB AD PB AD | LF
ESP 7 MED s 16 | Puado | AD PB PB PF PA CO
RAY 7 MED s 18 | Isi | TR TP PA PF PB LD | LP
LEV 9 DEL s 12 | I. Romero | PB PB TP PB TP PF
RSO 14 MED s 20 | Take | AM TP PB PF PB TP
OSA 7 MED n 8 | Moncayola | CO GP AD PA PB TR
RAC 8 MED n 8 | Almeida | PB PA TR LD PB TP
VIL 19 MED n 8 | Pepe | CO GP AD PA PB TR
RSO 11 MED n 12 | Guedes | PB TP TR LD PB PF
LEV 20 MED n 10 | O. Rey | CO GP AD PA PB TR
LEV 8 MED n 8 | Olasagasti | PB GP AD PA PB CO
CEL 23 MED n 8 | Hugo A. | LD PA AD GP PB PF
FCB 1 POR n 18 | Joan Garcia | PAR GOL GOL PAR GOL PAR
ESP 13 POR n 10 | Dmitrovic | PAR PAR GOL GOL GOL GOL
SEV 1 POR n 10 | Odysseas | GOL PAR GOL GOL PAR GOL
BET 1 POR n 16 | Á. Valles | PAR GOL GOL PAR GOL PAR | PP
RSO 1 POR n 16 | A. Remiro | PAR PAR PAR GOL GOL GOL | PP
VIL 25 POR n 16 | Gulácsi | GOL PAR PAR GOL GOL PAR
ELC 1 POR n 10 | M. Dituro | GOL GOL PAR GOL PAR GOL
DEP 13 POR n 12 | Leo Román | GOL PAR GOL GOL PAR GOL
VAL 1 POR n 14 | Dimitrievski | PAR PAR GOL PAR GOL GOL
OSA 1 POR n 16 | S. Herrera | GOL GOL GOL PAR PAR GOL | PP
RAC 13 POR n 14 | Agirrezabala | GOL GOL PAR PAR GOL GOL
MAL 1 POR n 16 | A. Herrero | PAR GOL PAR GOL PAR GOL
LEV 13 POR n 8 | Ryan | GOL PAR GOL GOL PAR GOL
CEL 13 POR n 8 | Radu | GOL GOL PAR PAR GOL GOL
RAY 13 POR n 10 | A. Batalla | GOL GOL GOL PAR PAR GOL
ALA 1 POR n 10 | Sivera | PAR GOL GOL GOL PAR GOL
GET 13 POR n 18 | David Soria | GOL PAR GOL PAR PAR GOL | PP
VAL 9 DEL s 14 | Hugo Duro | PF PB CO TP PB LD
RMA 1 POR s 40 | Courtois | PAR PAR GOL PAR PAR PAR | PP
RMA 17 DEF s 22 | Cucurella | CO PB AM TP AD LD
FCB 11 DEL s 24 | Raphinha | LD PF PA TP TP PB | LF
OSA 17 DEL s 14 | Budimir | PB PA TP PB LD PA | LP
RAY 10 DEL s 16 | Camello | PB PA TP PB LD PA
ATH 1 POR s 30 | Unai Simon | PAR GOL PAR PAR GOL PAR
ESP 9 DEL s 20 | Roberto | CO TP PB PF PB PB
SEV 6 MED s 20 | Agoumé | TP PB AD PB TP PF
ELC 6 DEF s 20 | R. P. Bigas | GP AD AM PB TP PF
BET 8 MED s 16 | P. Fornals | PB PB TP AD CO PA
OSA 24 DEF s 10 | Catena | AD PC PB TP PB CO
RMA 8 MED n 22 | Valverde | CO GP PB LD TP AD | LF
RSO 7 MED n 18 | Barrene | PA TP PB PA TP AD
ATH 16 MED n 8 | R. de Galarreta | PA TP PB PA TP AD
BET 21 MED n 12 | Marc Roca | PA GP PB PB TP AD
RAY 8 MED n 12 | Unai Lopez | PA GP PB PB TP AD
RAY 18 MED n 8 | Álvaro | PA GP PB PB TP AD
MAL 8 MED n 10 | Dotor | PB PF AD TP AD PA
MAL 10 MED n 8 | D. Larrubia | CO TR AD TP PB PA
ELC 11 MED n 8 | Germán V. | LD PA PB TP PB GP
ALA 4 MED n 14 | Denis Suárez | LD PA PB TP PB GP
ALA 8 MED n 10 | Blanco | LD PA PB TP PB GP
GET 6 MED n 10 | Mario Martín | LD PA PB TP PB GP
ELC 8 MED n 6 | M. Aguado | PA GP PF TP PB PA
CEL 8 MED n 16 | M. Román | PF GP PB PA PB LD
DEP 6 MED n 12 | M. Casadó | CO GP AD TP PB LD
GET 23 MED n 9 | Mangala | CO GP AD TP PB LD
VAL 18 MED n 12 | Pepelu | PB GP AD TP PB PF | LP
VAL 8 MED n 14 | Javi Guerra | LD PB AD TP PB PA
ATH 3 DEF n 10 | Vivian | PB GP CO PB PC TP | RC
ATH 14 DEF n 10 | Laporte | PB GP CO PB PC TP | RC
ATH 17 DEF n 10 | Yuri | PB GP CO PB PC TP
ESP 23 DEF n 8 | El Hilali | PB GP AM PB TR AM
VIL 8 DEF n 14 | Foyth | AD PF PB GP AM PB
SEV 17 DEF n 10 | Suazo | GP PF AM PB PC LD
ATM 22 DEF n 14 | Grimaldo | GP PF PB PB AM LD
ATM 17 DEF n 10 | Hancko | AD PF CO TR AM LD
BET 5 DEF n 10 | Bartra | AD PF AM PB AM PB
RSO 17 DEF n 12 | Sergio Gómez | AD PF PB GP AM PB
RSO 2 DEF n 8 | Aramburu | AD AM PB AM GP PB
MAL 3 DEF n 10 | C. Puga | LD PF GP PB TR AM
MAL 4 DEF n 8 | Einar | AM PC GP PB TR AD
ELC 23 DEF n 6 | Victor Chust | GP PF AM PB AM LD
ELC 2 DEF n 6 | B. Sangare | PB GP PB PB PC TP
ELC 26 DEF n 6 | M. Baržić | AM GP PB TR GP TP
DEP 20 DEF n 8 | J.M. Giménez | GP PF AM PB AM LD
DEP 17 DEF n 8 | Angeliño | AD TR PB PB AM AM
ALA 17 DEF n 8 | J. Otto | TR PF PB PB AM LD
ALA 16 DEF n 6 | Koski | TR CO PB PB AM LD
GET 5 DEF n 10 | A. Abqar | LD PF GP PB TR AM
GET 2 DEF n 8 | Djene | LD PF GP PB TR AM
ATH 7 DEL n 14 | Berenguer | TP PB TP LD TP PA
ATM 11 DEL n 16 | Lookman | TP PF LD PB TP CO
FCB 17 DEL n 20 | Anthony Gordon | PB LD LD TP TP PA
ESP 24 DEL n 10 | Dolan | PB PB LD TP TP PA
ATM 9 DEL n 16 | Sørloth | PB TP LD TP CO TP | RC
SEV 10 DEL n 16 | Peque | TP TP LD PA CO PB
SEV 11 DEL n 12 | Vargas | TR CO PF TP PB PF
BET 10 DEL n 8 | Ez Abde | PA CO TP LD PB PB
MAL 21 DEL n 12 | Niño | CO PB TP CO PB TP
DEP 24 DEL n 12 | Adama | PA CO TP CO PB PB
VAL 6 DEL n 10 | Sadiq | PB CO PF PB TP PB
OSA 14 DEL n 14 | Rubén García | PA CO TP CO PB PB
RAC 11 DEL n 14 | Andrés | PB CO TP PF PA TP
RAC 21 DEL n 10 | Zabiri | PA CO TP CO PB PB
VIL 9 DEL g 26 | Mikautadze | PA TP TP PF TP LD
CEL 7 DEL g 20 | B. Iglesias | PB TP CO PF PB PA | RC
RSO 10 DEL g 22 | Oyarzabal | LD TP PF PF PB PA | LP
ATH 10 DEL g 30 | Williams Jr | LD TP PB PF TP TP | LF
ATM 18 DEF g 24 | Marc Pubill | LD PC PB CO PB TP | RC
FCB 10 DEL g 40 | Lamine Yamal | TP PB CO TP TP PF | LP
BET 22 MED g 26 | Isco | AD PB TP PB PF AM | LP
RMA 7 DEL g 36 | Vini Jr. | PF PF CO TP TP CO | LP
ATM 13 POR g 30 | Oblak | GOL PAR PAR GOL PAR PAR | PP
RMA 10 DEL g 40 | Mbappé | TP PF LD CO TP PB | LP LF
FCB 5 DEF g 30 | Cubarsí | AM PF CO TP AD PB | RC
FCB 8 MED g 30 | Pedri | AD TP CO LD TP PA
RMA 5 MED g 30 | Bellingham | AD TP CO LD TP PA
GET 19 DEL s 14 | Enes Ünal | LD TP PB CO TP PB
ATH 8 MED s 18 | O. Sancet | LD TP PB CO TP PB
ATM 19 DEL g 36 | J. Alvarez | TP TP LD TP CO PB | RC
"""
HAB = {'RC': 'Remata-córners', 'LP': 'Lanzador de penaltis', 'LF': 'Especialista en libres directos', 'PP': 'Experto en penaltis'}
def leer():
    out = []
    for ln in CARTAS.strip().splitlines():
        t = [x.strip() for x in ln.split('|')]; club, num, pos, rar, precio = t[0].split()
        out.append(dict(id='p%d' % len(out), club=club, name=t[1], shirt=t[1].upper(), num=int(num), pos=pos, rar=rar, price=int(precio),
                        acts=t[2].split(), skill=' | '.join(HAB[h] for h in t[3].split()) if len(t) > 3 else ''))
    return out
if __name__ == '__main__':
    J = leer(); base = json.load(open(os.path.join(R, 'src/data/laliga.json'), encoding='utf-8'))
    por_club = collections.Counter(j['club'] for j in J)
    assert len(J) == 160 and set(por_club) == set(base['clubs']) and set(por_club.values()) == {8}, por_club
    assert len({(j['club'], j['num']) for j in J}) == 160, 'dorsal repetido'
    for j in J:
        ok = {'PAR', 'GOL'} if j['pos'] == 'POR' else set(base['acts']) - {'PAR', 'GOL'}
        assert len(j['acts']) == 6 and set(j['acts']) <= ok and not (j['pos'] == 'DEF' and 'PA' in j['acts']), j
    mazo = dict(id='original', nombre='LALIGA 26-27 original', clubs=base['clubs'], acts=base['acts'], jugadores=J, acciones=base['acciones'])
    open(os.path.join(R, 'src/data/original.json'), 'w', encoding='utf-8').write(json.dumps(mazo, ensure_ascii=False, separators=(',', ':')))
    filas = json.dumps([[j[k] for k in ('id', 'club', 'name', 'shirt', 'num', 'pos', 'rar', 'price', 'acts', 'skill')] for j in J], ensure_ascii=False, separators=(',', ':'))
    assert '$j$' not in filas
    open(os.path.join(R, 'db/005_carga_original.sql'), 'w', encoding='utf-8').write(
        "-- Baraja «LALIGA 26-27 original» (generado por tools/mazo_original.py). No pisa cartas ya cargadas.\n"
        "insert into public.lj_jugadores (mazo,id,ord,club,name,shirt,num,pos,rar,price,acts,skill)\n"
        "select 'original', r->>0, n::int - 1, r->>1, r->>2, r->>3, (r->>4)::int, r->>5, r->>6, (r->>7)::int, array(select jsonb_array_elements_text(r->8)), r->>9\n"
        "from jsonb_array_elements($j$" + filas + "$j$::jsonb) with ordinality t(r, n)\non conflict (mazo, id) do nothing;\n")
    print('OK', len(J), dict(collections.Counter(j['pos'] for j in J)), dict(collections.Counter(j['rar'] for j in J)))
