-- Ajustes de cracks (tools/ajustes_cracks.py). No toca cartas editadas a mano desde la app.
update public.lj_jugadores set rar='g', price=40, acts='{PAR,PAR,GOL,PAR,PAR,PAR}', skill='Experto en penaltis | Salvador 1-2' where mazo='laliga' and id='p0' and updated_by is null; -- Courtois
update public.lj_jugadores set rar='g', price=30, acts='{PAR,PAR,PAR,PAR,GOL,GOL}', skill='Experto en penaltis | Salvador 1' where mazo='laliga' and id='p16' and updated_by is null; -- Oblak
update public.lj_jugadores set rar='g', price=26, acts='{PAR,PAR,GOL,PAR,PAR,GOL}', skill='Experto en penaltis' where mazo='laliga' and id='p24' and updated_by is null; -- Unai Simón
update public.lj_jugadores set rar='g', price=26, acts='{TP,LD,AD,PF,PB,CO}', skill='Lanzador de penaltis' where mazo='laliga' and id='p6' and updated_by is null; -- Vinícius Jr.
update public.lj_jugadores set rar='g', price=36, acts='{LD,TP,PB,TP,PF,TP}', skill='Lanzador de penaltis | Killer' where mazo='laliga' and id='p15' and updated_by is null; -- Raphinha
update public.lj_jugadores set rar='g', price=40, acts='{PAR,PAR,PAR,GOL,PAR,PAR}', skill='Experto en penaltis | Salvador 1-2' where mazo='champions' and id='p0' and updated_by is null; -- Courtois
update public.lj_jugadores set rar='g', price=30, acts='{GOL,GOL,PAR,PAR,PAR,PAR}', skill='Experto en penaltis | Salvador 1' where mazo='champions' and id='p48' and updated_by is null; -- Oblak
update public.lj_jugadores set rar='g', price=30, acts='{PAR,PAR,PAR,GOL,GOL,PAR}', skill='Experto en penaltis | Salvador 1' where mazo='champions' and id='p24' and updated_by is null; -- Donnarumma
update public.lj_jugadores set rar='s', price=22, acts='{PAR,GOL,GOL,PAR,PAR,GOL}', skill='Experto en penaltis | Salvador 1' where mazo='champions' and id='p18' and updated_by is null; -- Neuer
update public.lj_jugadores set rar='g', price=26, acts='{TP,LD,AD,PF,PB,CO}', skill='Lanzador de penaltis' where mazo='champions' and id='p4' and updated_by is null; -- Vinícius Jr.
update public.lj_jugadores set rar='g', price=36, acts='{LD,TP,PB,TP,PF,TP}', skill='Lanzador de penaltis | Killer' where mazo='champions' and id='p11' and updated_by is null; -- Raphinha
update public.lj_jugadores set rar='g', price=32, acts='{TP,PF,TP,PB,TP,CO}', skill='Lanzador de penaltis | Killer' where mazo='champions' and id='p29' and updated_by is null; -- Haaland
update public.lj_jugadores set rar='g', price=40, acts='{PB,AD,TP,PF,TP,PF}', skill='Lanzador de penaltis | Killer' where mazo='champions' and id='p5' and updated_by is null; -- Mbappé
