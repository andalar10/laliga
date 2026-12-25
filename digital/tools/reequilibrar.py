#!/usr/bin/env python3
"""Reequilibrio de las barajas laliga y champions con la baraja original como referencia (v0.16).
 - Precio: cada futbolista conserva su puesto dentro de su posición y toma el precio que ese puesto tiene en la original (6-40 M).
 - Acciones: suma de puntos de sus caras según el precio (tabla P y función objetivo); se mantienen sus caras de siempre si caben.
 - Habilidades de crack: van aparte, como extra de los mejores (EXTRA).
Escribe src/data/*.json y db/006_reequilibrio.sql. Uso: python3 -I tools/reequilibrar.py  (una sola vez: si ya está aplicado, no hace nada)"""
import collections as C, json, os, random, sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));D=os.path.join(R,'src/data/')
EXTRA={'laliga':{'Muralla':['Cubarsí','Cuti Romero','Rüdiger'],'Visión de juego':['Valverde'],'Pase de oro':['Pedri','De Jong','Isco'],'Killer':['Vinícius Jr.','Julián Álvarez','Iago Aspas']},
 'champions':{'Salvador 1':['Neuer'],'Muralla':['Van Dijk','Saliba','Marquinhos','Cubarsí'],'Pase de oro':['Pedri','De Bruyne','Vitinha','Kimmich','Bruno Fernandes']}}
P=dict(PF=4,TP=3,LD=2,AD=2,CO=1,AM=1,PB=0,PA=0,TR=-1,PC=-4,GP=-6)
pts=lambda j:sum(P[a] for a in j['acts'])+(1 if any(h in j['skill'] for h in('Remata','Lanzador','libres')) else 0)
O=json.load(open(D+'original.json'))['jugadores'];POS=('DEF','MED','DEL')
FR={p:C.Counter(a for j in O if j['pos']==p for a in j['acts']) for p in POS}
def objetivo(p,pr): # puntos que le tocan por su precio
    return {'DEF':-4+.40*pr,'MED':0+.40*pr,'DEL':5+.30*pr}[p]
SQL=[]
for f in('laliga','champions'):
    d=json.load(open(D+f+'.json'));J=d['jugadores']
    if max(j['price'] for j in J)<=40: sys.exit(f+': ya está reequilibrada')
    rnd=random.Random(f)
    for p in('POR',)+POS:
        S=sorted((j for j in J if j['pos']==p),key=lambda j:-j['price']);q=sorted((j['price'] for j in O if j['pos']==p and not(p=='POR' and j['name']=='Courtois')),reverse=True)
        for i,j in enumerate(S):
            j['old']=(j['price'],j['acts']);j['price']=q[min(len(q)-1,int(i*len(q)/len(S)))]
            if p=='POR':
                if j['name']=='Courtois': j['price']=40
                n=5 if j['name']=='Courtois' else 4 if j['price']>=24 else 3 if j['price']>=14 else 2
                a=['PAR']*n+['GOL']*(6-n);rnd.shuffle(a);j['acts']=a;continue
            pr=j['price'];t=objetivo(p,pr);best=None;old=C.Counter(j['old'][1]);W={a:FR[p][a]+(4 if old[a] else 0) for a in P if FR[p][a]>=2 and not(p=='DEF' and a=='PA')}
            for _ in range(6000):
                a=rnd.choices(list(W),list(W.values()),k=6);c=C.Counter(a)
                if c['PB']>3 or c['GP']>1 or c['PC']>1 or c['TR']>1 or c['PF']>2 or c['TP']>(4 if pr>=30 else 3) or c['PA']>2 or max(c[x] for x in('LD','CO','AM','AD'))>2:continue
                if (c['GP'] or c['TR']) and pr>=20 or c['GP']+c['PC']+c['TR']>2 or (c['PC'] and pr>=24) or (p=='DEL' and (c['GP'] or c['PC'])) or not c['PB']: continue
                j['acts']=a;s=-2*abs(pts(j)-t)+.5*len(c)+.3*sum(min(c[x],old[x]) for x in c if x!='PB')
                if best is None or s>best[0]:best=(s,a)
            j['acts']=best[1]
    print(f,'precio medio %.1f -> %.1f'%(sum(j['old'][0] for j in J)/len(J),sum(j['price'] for j in J)/len(J)))
    for h,ns in EXTRA[f].items():
        for n in ns:
            q=[j for j in J if j['name']==n];assert len(q)==1,(f,n,len(q))
            if h not in q[0]['skill']:q[0]['skill']=' | '.join(x for x in(q[0]['skill'],h) if x)
    for j in J:
        j.pop('old');assert len(j['acts'])==6 and not(j['pos']=='DEF' and 'PA' in j['acts'])
    open(D+f+'.json','w',encoding='utf-8').write(json.dumps(d,ensure_ascii=False,separators=(',',':')))
    SQL.append((f,json.dumps([[j['id'],j['price'],j['acts'],j['skill']] for j in J],ensure_ascii=False,separators=(',',':'))))
open(os.path.join(R,'db/006_reequilibrio.sql'),'w',encoding='utf-8').write("-- Precios, acciones y habilidades reequilibrados (tools/reequilibrar.py). No toca las cartas editadas a mano desde la app.\n"+''.join(
 "update public.lj_jugadores t set price=(r->>1)::int, acts=array(select jsonb_array_elements_text(r->2)), skill=r->>3\nfrom jsonb_array_elements($j$"+q+"$j$::jsonb) r where t.mazo='"+f+"' and t.id=r->>0 and t.updated_by is null;\n" for f,q in SQL))
