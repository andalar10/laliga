-- Ajustes de cracks (tools/ajustes_cracks.py). No toca cartas editadas a mano desde la app.
update public.lj_jugadores set rar='g', price=40, acts='{PAR,PAR,GOL,PAR,GOL,PAR}', skill='Experto en penaltis | Salvador 1-2-3' where mazo='laliga' and id='p0' and updated_by is null; -- Courtois
update public.lj_jugadores set rar='g', price=24, acts='{PB,AD,PB,LD,AM,PB}', skill='Remata-córners | Muralla 1' where mazo='laliga' and id='p2' and updated_by is null; -- Rüdiger
update public.lj_jugadores set rar='g', price=26, acts='{PB,CO,AD,LD,AM,TP}', skill='Lanzador de penaltis | Visión de juego 1' where mazo='laliga' and id='p4' and updated_by is null; -- Valverde
update public.lj_jugadores set rar='g', price=30, acts='{PF,CO,AM,AD,PB,TP}', skill='Lanzador de penaltis | Visión de juego 1-2' where mazo='laliga' and id='p5' and updated_by is null; -- Bellingham
update public.lj_jugadores set rar='g', price=26, acts='{TP,LD,AD,PF,PB,CO}', skill='Lanzador de penaltis' where mazo='laliga' and id='p6' and updated_by is null; -- Vinícius Jr.
update public.lj_jugadores set rar='g', price=40, acts='{PF,TP,TP,PB,AD,PF}', skill='Lanzador de penaltis | Killer 1-2-3' where mazo='laliga' and id='p7' and updated_by is null; -- Mbappé
update public.lj_jugadores set rar='g', price=30, acts='{AD,CO,AM,LD,PB,AM}', skill='Especialista en libres directos | Muralla 1-2' where mazo='laliga' and id='p9' and updated_by is null; -- Cubarsí
update public.lj_jugadores set rar='g', price=26, acts='{AM,CO,AD,PB,TP,LD}', skill='Especialista en libres directos | Pase de oro 1' where mazo='laliga' and id='p12' and updated_by is null; -- De Jong
update public.lj_jugadores set rar='g', price=30, acts='{AM,PB,TP,CO,PF,AD}', skill='Lanzador de penaltis | Visión de juego 1-2-3 | Pase de oro 1-2' where mazo='laliga' and id='p13' and updated_by is null; -- Pedri
update public.lj_jugadores set rar='g', price=36, acts='{LD,PF,TP,AD,PF,PB}', skill='Lanzador de penaltis | Killer 1-2' where mazo='laliga' and id='p14' and updated_by is null; -- Lamine Yamal
update public.lj_jugadores set rar='g', price=36, acts='{LD,TP,PB,TP,PF,TP}', skill='Lanzador de penaltis | Killer 1-2' where mazo='laliga' and id='p15' and updated_by is null; -- Raphinha
update public.lj_jugadores set rar='g', price=30, acts='{PAR,PAR,PAR,PAR,GOL,GOL}', skill='Experto en penaltis | Salvador 1-2' where mazo='laliga' and id='p16' and updated_by is null; -- Oblak
update public.lj_jugadores set rar='g', price=30, acts='{AM,CO,AM,PB,AD,LD}', skill='Especialista en libres directos | Muralla 1-2' where mazo='laliga' and id='p19' and updated_by is null; -- Cuti Romero
update public.lj_jugadores set rar='g', price=30, acts='{CO,PF,TP,PB,AD,TP}', skill='Lanzador de penaltis | Killer 1' where mazo='laliga' and id='p22' and updated_by is null; -- Julián Álvarez
update public.lj_jugadores set rar='g', price=26, acts='{PAR,PAR,GOL,PAR,PAR,GOL}', skill='Experto en penaltis' where mazo='laliga' and id='p24' and updated_by is null; -- Unai Simón
update public.lj_jugadores set rar='g', price=20, acts='{AM,PB,CO,TP,LD,PA}', skill='Especialista en libres directos | Pase de oro 1' where mazo='laliga' and id='p53' and updated_by is null; -- Isco
update public.lj_jugadores set rar='g', price=22, acts='{PA,TP,CO,TP,PB,PF}', skill='Lanzador de penaltis | Killer 1' where mazo='laliga' and id='p78' and updated_by is null; -- Iago Aspas
update public.lj_jugadores set rar='g', price=30, acts='{LD,AD,PF,TP,AM,PB}', skill='Visión de juego 1-2-3' where mazo='laliga' and id='p161' and updated_by is null; -- Rodri
update public.lj_jugadores set rar='g', price=40, acts='{PAR,PAR,GOL,PAR,GOL,PAR}', skill='Experto en penaltis | Salvador 1-2-3' where mazo='champions' and id='p0' and updated_by is null; -- Courtois
update public.lj_jugadores set rar='g', price=30, acts='{PB,AD,CO,PF,TP,AM}', skill='Lanzador de penaltis | Visión de juego 1-2' where mazo='champions' and id='p3' and updated_by is null; -- Bellingham
update public.lj_jugadores set rar='g', price=26, acts='{TP,LD,AD,PF,PB,CO}', skill='Lanzador de penaltis' where mazo='champions' and id='p4' and updated_by is null; -- Vinícius Jr.
update public.lj_jugadores set rar='g', price=40, acts='{PB,AD,TP,PF,TP,PF}', skill='Lanzador de penaltis | Killer 1-2-3' where mazo='champions' and id='p5' and updated_by is null; -- Mbappé
update public.lj_jugadores set rar='s', price=14, acts='{CO,PB,TP,AD,GP,AM}', skill='Remata-córners | Muralla 1' where mazo='champions' and id='p7' and updated_by is null; -- Cubarsí
update public.lj_jugadores set rar='g', price=30, acts='{LD,PF,PB,AM,TP,AD}', skill='Visión de juego 1-2-3' where mazo='champions' and id='p8' and updated_by is null; -- Rodri
update public.lj_jugadores set rar='g', price=30, acts='{PA,LD,AD,PF,PB,TP}', skill='Lanzador de penaltis | Visión de juego 1-2-3 | Pase de oro 1-2' where mazo='champions' and id='p9' and updated_by is null; -- Pedri
update public.lj_jugadores set rar='g', price=36, acts='{AD,PF,PF,LD,PB,TP}', skill='Lanzador de penaltis | Killer 1-2' where mazo='champions' and id='p10' and updated_by is null; -- Lamine Yamal
update public.lj_jugadores set rar='g', price=36, acts='{LD,TP,PB,TP,PF,TP}', skill='Lanzador de penaltis | Killer 1-2' where mazo='champions' and id='p11' and updated_by is null; -- Raphinha
update public.lj_jugadores set rar='s', price=14, acts='{PB,GP,AD,AM,TP,CO}', skill='Remata-córners | Muralla 1' where mazo='champions' and id='p14' and updated_by is null; -- Marquinhos
update public.lj_jugadores set rar='g', price=26, acts='{PB,TP,LD,PA,AM,PF}', skill='Visión de juego 1-2 | Pase de oro 1' where mazo='champions' and id='p15' and updated_by is null; -- Vitinha
update public.lj_jugadores set rar='g', price=36, acts='{TP,PF,PB,AD,LD,PF}', skill='Lanzador de penaltis | Killer 1-2' where mazo='champions' and id='p17' and updated_by is null; -- Dembélé
update public.lj_jugadores set rar='s', price=22, acts='{PAR,GOL,GOL,PAR,PAR,GOL}', skill='Experto en penaltis | Salvador 1' where mazo='champions' and id='p18' and updated_by is null; -- Neuer
update public.lj_jugadores set rar='s', price=20, acts='{AD,CO,TP,PA,PB,AM}', skill='Especialista en libres directos | Pase de oro 1' where mazo='champions' and id='p20' and updated_by is null; -- Kimmich
update public.lj_jugadores set rar='g', price=26, acts='{PB,AD,TP,PA,PF,AM}', skill='Visión de juego 1' where mazo='champions' and id='p21' and updated_by is null; -- Musiala
update public.lj_jugadores set rar='g', price=30, acts='{TP,TP,PF,CO,PB,AD}', skill='Lanzador de penaltis | Killer 1-2' where mazo='champions' and id='p23' and updated_by is null; -- Harry Kane
update public.lj_jugadores set rar='g', price=30, acts='{PAR,PAR,PAR,GOL,GOL,PAR}', skill='Experto en penaltis | Salvador 1-2' where mazo='champions' and id='p24' and updated_by is null; -- Donnarumma
update public.lj_jugadores set rar='g', price=32, acts='{TP,PF,TP,PB,TP,CO}', skill='Lanzador de penaltis | Killer 1-2-3' where mazo='champions' and id='p29' and updated_by is null; -- Haaland
update public.lj_jugadores set rar='g', price=24, acts='{PB,LD,AD,PB,PB,AM}', skill='Especialista en libres directos | Muralla 1-2' where mazo='champions' and id='p31' and updated_by is null; -- Saliba
update public.lj_jugadores set rar='g', price=20, acts='{PA,AD,TP,PB,AM,LD}', skill='Visión de juego 1' where mazo='champions' and id='p32' and updated_by is null; -- Declan Rice
update public.lj_jugadores set rar='g', price=30, acts='{PAR,GOL,PAR,PAR,PAR,GOL}', skill='Experto en penaltis | Salvador 1' where mazo='champions' and id='p36' and updated_by is null; -- Alisson
update public.lj_jugadores set rar='g', price=22, acts='{AM,LD,PB,TP,PC,AD}', skill='Especialista en libres directos | Muralla 1-2-3' where mazo='champions' and id='p37' and updated_by is null; -- Van Dijk
update public.lj_jugadores set rar='g', price=22, acts='{AM,PB,AD,PF,LD,PA}', skill='Visión de juego 1' where mazo='champions' and id='p39' and updated_by is null; -- Wirtz
update public.lj_jugadores set rar='g', price=22, acts='{LD,PA,PF,TP,AD,PB}', skill='Lanzador de penaltis | Killer 1' where mazo='champions' and id='p40' and updated_by is null; -- Isak
update public.lj_jugadores set rar='g', price=20, acts='{TP,PF,PB,LD,CO,PA}', skill='Lanzador de penaltis | Killer 1' where mazo='champions' and id='p46' and updated_by is null; -- Lautaro Martínez
update public.lj_jugadores set rar='g', price=30, acts='{GOL,GOL,PAR,PAR,PAR,PAR}', skill='Experto en penaltis | Salvador 1-2' where mazo='champions' and id='p48' and updated_by is null; -- Oblak
update public.lj_jugadores set rar='g', price=20, acts='{PB,PA,CO,TP,AD,AM}', skill='Lanzador de penaltis | Pase de oro 1-2' where mazo='champions' and id='p54' and updated_by is null; -- Bruno Fernandes
update public.lj_jugadores set rar='g', price=20, acts='{AD,PB,TP,AD,PA,CO}', skill='Especialista en libres directos | Visión de juego 1-2 | Pase de oro 1-2-3' where mazo='champions' and id='p66' and updated_by is null; -- De Bruyne
