"""Carta de acción robada (se enseña a su dueño, y solo a él) y dinero visible en el mercado.
Uso: python3 tests/test_carta_accion.py http://localhost:8765 [carpeta_capturas]"""
import sys, os
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
out = sys.argv[2] if len(sys.argv) > 2 else '/tmp/shots'
os.makedirs(out, exist_ok=True)
errores = []
# Pone mi ficha a un paso de una casilla de acción, la carta pedida encima del mazo y un dado que siempre saca 1.
PREP = """(k) => { const A=LJ.ui.A, e=A.host.e, Mo=LJ.motor, p=e.jugadores.find(x=>x.id===A.yo); clearTimeout(A.host.timerBot); A.host.timerBot=1;
  const todas=LJ.mazo.idsA, id=todas.find(i=>Mo.accion(i).k===k); p.mano=[]; p.pendientes=[]; p.sinFichar=0; p.dinero=60; e.accionMazo=todas.filter(i=>i!==id).concat(id); e.accionDescartes=[];
  p.casilla=LJ.tablero.CASILLAS.find(c=>c.tipo==='accion').i-1; e.turno={j:p.id,paso:'tirar',permiso:null,pendiente:null,noFichar:false,n:e.turno.n+1}; A.hoja=null; A.host.publicar(); Math.random=()=>0; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(bypass_csp=True, viewport={'width': 360, 'height': 740}, has_touch=True).new_page()
    pg.on('pageerror', lambda e: errores.append(str(e)))
    pg.goto(base + '/?red=local&rapido=1&cid=yo')
    pg.fill('#i-nombre', 'Maximiliano Andr'); pg.click('[data-a=solo]'); pg.wait_for_selector('#n-bots')
    pg.click('[data-a=iniciar]'); pg.wait_for_selector('.tabs')
    for k in ['var', 'elim_fila', 'elim_mercado', 'ficha_descartes', 'gol90', 'tarjeta_roja', 'baja_forma', 'contrato', 'sancion7', 'sancion4', 'ingreso7', 'ingreso4']:
        pg.evaluate(PREP, k); pg.evaluate("LJ.ui.ACC.tab({t:'tablero'})"); pg.click('.barra [data-a=tirar]')
        pg.wait_for_selector('.sheet .robada .carta.act', timeout=3000)
        nom = pg.evaluate("LJ.motor.accion(LJ.ui.A.P.robada.id).nombre"); tx = pg.inner_text('.sheet .robada')
        assert nom.lower() in tx.lower(), (k, tx)
        assert not pg.evaluate("JSON.stringify(LJ.ui.A.E).includes('robada')"), 'la carta no viaja en el estado público'
        pg.wait_for_selector('.dado-ov', state='detached')
        pg.screenshot(path=f'{out}/robada_{k}.png')
        print(k, '→', pg.inner_text('.robada .aviso').replace('\n', ' / '))
        pg.click('.sheet [data-a=cerrar]'); pg.evaluate('LJ.ui.A.host.publicar()'); pg.wait_for_timeout(60)
        assert not pg.query_selector('.sheet'), 'se enseña una sola vez'
        pg.click('.barra [data-a=verRobada]'); pg.wait_for_selector('.sheet .robada'); pg.click('.sheet [data-a=cerrar]')
    # La cuenta de la tirada: con SALIDA, sin ella, con deuda y tras vender; y nada si la carta no mueve dinero
    def cuenta(k, din, salida, ficha=False):
        pg.evaluate(PREP, k); pg.evaluate("""([din,salida,ficha])=>{const A=LJ.ui.A,e=A.host.e,p=e.jugadores.find(x=>x.id===A.yo);p.dinero=din;p.slots.forEach(s=>{s.carta=null});p.suplentes=[];
          if(ficha){const s=p.slots[1],s2=p.slots[2];for(const x of [s,s2]){const id=LJ.mazo.idsJ.find(i=>LJ.mazo.jug[i].pos===x.pos&&!p.slots.some(y=>y.carta===i));x.carta=id;e.pagado[id]=6}}
          const C=LJ.tablero.CASILLAS;if(salida){p.casilla=C.length-1;const i=C.findIndex((c,n)=>n>0&&n<6&&c.tipo==='accion');Math.random=()=>i/6+.01}A.host.publicar()}""", [din, salida, ficha])
        pg.evaluate("LJ.ui.ACC.tab({t:'tablero'})"); pg.click('.barra [data-a=tirar]'); pg.wait_for_selector('.sheet .robada'); pg.wait_for_selector('.dado-ov', state='detached')
        return pg.evaluate("[...document.querySelectorAll('.cuenta div')].map(d=>d.querySelector('dt').textContent+' '+d.querySelector('dd').textContent)")
    r = cuenta('sancion7', 3, True) ; print(r); pg.screenshot(path=f'{out}/cuenta_salida.png'); assert r == ['Tenías 3M', 'Paso por SALIDA +6M', 'Sanción 7M −7M', 'Te quedan 2M'], r; pg.click('.sheet [data-a=cerrar]')
    r = cuenta('ingreso4', 10, False); assert r == ['Tenías 10M', 'Ingresos 4M +4M', 'Te quedan 14M'], r; pg.click('.sheet [data-a=cerrar]')
    r = cuenta('sancion7', 3, False); assert r == ['Tenías 3M', 'Sanción 7M −3M', 'Te quedan 0M'], r; pg.click('.sheet [data-a=cerrar]')
    r = cuenta('sancion7', 3, False, True); pg.screenshot(path=f'{out}/cuenta_deuda.png'); assert r == ['Tenías 3M', 'Sanción 7M −7M', 'Te faltan (vende futbolistas) 4M'], r
    ven = "()=>{const A=LJ.ui.A;const id=A.host.e.jugadores.find(x=>x.id===A.yo).slots.find(s=>s.carta).carta;return A.host.aplicar({t:'vender',j:A.yo,carta:id})}"
    fin = "[...document.querySelectorAll('.cuenta dd')].pop().textContent"
    assert pg.evaluate(ven)['ok']; pg.evaluate("LJ.ui.ACC.verRobada()"); assert pg.evaluate(fin) == '1M'; assert pg.evaluate(ven)['ok']; pg.evaluate("LJ.ui.ACC.verRobada()"); assert pg.evaluate(fin) == 'pagada' and pg.evaluate("LJ.ui.A.host.e.jugadores.find(x=>x.id===LJ.ui.A.yo).dinero") == 2; pg.click('.sheet [data-a=cerrar]')
    assert cuenta('var', 10, True) == []; pg.click('.sheet [data-a=cerrar]')
    # Jugarla desde la propia ventana
    pg.evaluate(PREP, 'elim_fila'); pg.click('.barra [data-a=tirar]'); pg.click('.sheet .robada [data-a=elegirFila]')
    antes = pg.evaluate("LJ.ui.A.E.mercado"); vis = pg.inner_text('.sheet .fila-pick').lower()
    assert pg.locator('.sheet .fila-pick .carta').count() == 8 and all(pg.evaluate("i=>{const c=LJ.motor.carta(i);return (c.shirt||c.name).toLowerCase()}", i) in vis for f in antes for i in f)
    pg.wait_for_selector('.dado-ov', state='detached'); pg.screenshot(path=f'{out}/elegir_fila.png')
    pg.click('.sheet [data-a=jugarCarta][data-fila="1"]'); desp = pg.evaluate("LJ.ui.A.E.mercado"); assert desp[0] == antes[0] and not set(desp[1]) & set(antes[1])
    assert pg.evaluate('LJ.ui.A.P.mano.length') == 0 and not pg.query_selector('.sheet')
    # Mesa compartida con otra persona: no se abre sola
    pg.evaluate("LJ.ui.A.host.e.jugadores.find(x=>x.bot).bot=false"); pg.evaluate(PREP, 'var'); pg.evaluate("LJ.ui.ACC.tab({t:'mesa'})")
    pg.click('.barra [data-a=tirar]'); pg.wait_for_timeout(300); assert not pg.query_selector('.sheet'), 'secreta en la Mesa'
    pg.wait_for_selector('.barra [data-a=verRobada]')
    # Aviso en Mi equipo
    assert pg.inner_text('.tabs .nb') == '🃏1'; pg.evaluate("LJ.ui.ACC.tab({t:'equipo'})"); pg.click('[data-a=irCartas]')
    assert pg.evaluate("(()=>{const r=document.querySelector('#mis-cartas').getBoundingClientRect();return r.top<innerHeight&&r.bottom>0})()")
    # Dinero en el mercado
    pg.evaluate("""()=>{const A=LJ.ui.A,e=A.host.e,p=e.jugadores.find(x=>x.id===A.yo);p.dinero=9.5;e.turno.permiso={pos:null,restantes:1,mitad:false};A.host.publicar();LJ.ui.ACC.tab({t:'mercado'})}""")
    pg.wait_for_selector('.dado-ov', state='detached')
    for w, h in ((360, 740), (820, 1180), (1440, 900), (1920, 1080)):
        pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(120)
        for y in (0, 500):
            pg.evaluate(f'scrollTo(0,{y})'); pg.wait_for_timeout(60)
            r = pg.evaluate("""()=>{const v=q=>{const x=document.querySelector(q),r=x.getBoundingClientRect();(x.closest('.saldo')||x).style.pointerEvents='auto';const t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return x===t||x.contains(t)};return [v('.saldo b'),v('.top .din'),document.documentElement.scrollWidth-innerWidth]}""")
            assert r[0] and r[1] and r[2] <= 0, (w, y, r)
            pg.screenshot(path=f'{out}/mercado_{w}_{y}.png')
    assert '9,5M' in pg.inner_text('.saldo') and pg.query_selector('.queda')
    # Noticias: el fichaje se ve destacado en la Mesa, sin líneas de trámite
    pg.evaluate("LJ.ui.ACC.tab({t:'mercado'})"); pg.click('.ok [data-a=fichar]'); pg.evaluate("LJ.ui.ACC.tab({t:'mesa'})")
    assert ' ficha a ' in pg.inner_text('.mesa-log .fichaje >> nth=0') and 'puede fichar' not in pg.inner_text('.mesa-log')
    # Mesa: contraer el bloque de entrenadores
    for w, h in ((360, 740), (1440, 900)):
        pg.set_viewport_size({'width': w, 'height': h}); pg.evaluate("LJ.ui.ACC.tab({t:'mesa'})")
        y = lambda: pg.evaluate("document.querySelector('.mesa-log').getBoundingClientRect().top+scrollY")
        y0 = y(); pg.screenshot(path=f'{out}/mesa_{w}_abierta.png', full_page=True); pg.click('[data-a=plegarMarcador]'); assert not pg.query_selector('.plega .score') and y() < y0 - 80
        pg.evaluate('LJ.ui.A.host.publicar()'); assert not pg.query_selector('.plega .score'), 'sigue contraído tras una jugada'
        pg.screenshot(path=f'{out}/mesa_{w}.png', full_page=True)
        pg.click('[data-a=plegarMarcador]'); assert pg.query_selector('.plega .score')
    # Dado: grande en Tablero y Mesa; pequeño, en una esquina, en el resto
    DADO = "(()=>{const A=LJ.ui.A,e=A.host.e;e.dados={seq:e.dados.seq+1,valores:[4],quien:e.jugadores[1].id,motivo:'mover'};A.host.publicar();const r=document.querySelector('.dado-ov').getBoundingClientRect();return r.width*r.height/(innerWidth*innerHeight)})()"
    pg.evaluate("LJ.ui.ACC.cerrar()")
    for w, h in ((360, 740), (820, 1180), (1440, 900), (1920, 1080)):
        pg.set_viewport_size({'width': w, 'height': h})
        for t in ('tablero', 'mesa', 'mercado', 'equipo', 'rivales', 'registro'):
            pg.evaluate("t=>LJ.ui.ACC.tab({t})", t); s = pg.evaluate(DADO); assert (s > .9) if t in ('tablero', 'mesa') else (s < .1), (w, t, s)
            r = pg.evaluate("(()=>{const r=document.querySelector('.dado-ov').getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()"); assert r, (w, t)
            if t in ('equipo', 'registro'): pg.wait_for_timeout(900); pg.screenshot(path=f'{out}/dado_{t}_{w}.png')
        pg.evaluate("LJ.ui.ACC.tab({t:'tablero'})"); assert not pg.query_selector('.dado-ov.peq'), 'al volver al tablero crece'
    b.close()
assert not errores, errores
print('OK carta de acción y dinero en el mercado')
