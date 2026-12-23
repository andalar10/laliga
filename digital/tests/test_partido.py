"""Partido a velocidad real: alineación previa, narración que se quita y se pone, y «Salvador» antes de cantar gol.
Uso: python3 tests/test_partido.py http://localhost:8765 [carpeta_capturas]"""
import sys, os, time
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
out = sys.argv[2] if len(sys.argv) > 2 else '/tmp/shots'
os.makedirs(out, exist_ok=True)
errores = []
# La IA juega los fichajes de golpe hasta que me toca preparar la alineación.
AVANZA = """() => { const A=LJ.ui.A, H=A.host, e=H.e, Mo=LJ.motor, p=e.jugadores.find(x=>x.id===A.yo); clearTimeout(H.timerBot); H.timerBot=1; let n=0;
  while (n++<20000 && !(e.fase==='jornadas' && e.partido && Mo.pendientesPartido(e).some(x=>x.eq===A.yo))) { p.bot=e.fase!=='jornadas'; const a=LJ.bots.decidir(e); p.bot=false; if(!a) throw new Error("sin acción "+JSON.stringify([e.fase,e.turno,Mo.pendientesPartido(e)])); const r=Mo.aplicar(e,a); if(!r.ok) throw new Error(r.error); p.bot=false; }
  H.timerBot=null; H.publicar(); }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(bypass_csp=True, viewport={'width': 360, 'height': 740}).new_page()
    pg.on('pageerror', lambda e: errores.append(str(e)))
    pg.goto(base + '/?red=local&cid=yo'); pg.fill('#i-nombre', 'Andrés'); pg.click('[data-a=solo]'); pg.wait_for_selector('#n-bots')
    pg.click('.sala [data-a=narrar]'); assert pg.evaluate('LJ.ui.A.E.opciones.narracion') is False; pg.click('.sala [data-a=narrar]')
    pg.click('[data-a=iniciar]'); pg.wait_for_selector('.tabs'); pg.evaluate(AVANZA)
    pg.wait_for_selector('.dado-ov', state='detached'); pg.evaluate("LJ.ui.A.congela=0;LJ.ui.ACC.tab({t:'partido'})"); pg.wait_for_selector('.prep .campo'); pg.wait_for_timeout(3500)
    pg.screenshot(path=f'{out}/prep_360.png')
    pg.evaluate("LJ.ui.ACC.tab({t:'registro'})"); assert pg.locator('.barra [data-a=listo]').count() and pg.locator('.barra [data-a=tab]').count(); pg.click('.barra [data-a=tab]')
    pg.click('.barra [data-a=listo]'); assert pg.evaluate("LJ.ui.A.E.partido.paso") == 'jugada'
    # Fuerzo que ataque la máquina y que mi portero tenga «Salvador»
    LANCE = """() => { const A=LJ.ui.A,H=A.host,e=H.e,pt=e.partido,yo=A.yo,ri=pt.l===yo?pt.v:pt.l; clearTimeout(H.timerBot); H.timerBot=1; const Mo=LJ.motor;
      const gk=LJ.mazo.idsJ.find(i=>/Salvador 1-2-3/.test(Mo.carta(i).skill||'')); pt.al[yo].find(s=>s.pos==='POR').carta=gk; pt.jug={eq:ri,linea:'DEF',paso:'portero',quien:yo,slot:null,carta:null,cara:'TP',pasos:0,tipo:'tp',nm:'Un defensa',gol:null,salva:null};
      const c=Mo.carta(gk).acts.indexOf('GOL'); Math.random=()=>(c+.5)/6; A.congela=0; A.radioHasta=0; H.publicar(); return pt.marcador[ri]; }"""
    pg.evaluate("Math.r0=Math.random"); antes = pg.evaluate(LANCE)
    pg.wait_for_selector('.barra [data-a=dado]'); pg.click('.barra [data-a=dado]')
    m = lambda: pg.evaluate("(()=>{const pt=LJ.ui.A.E.partido;return [pt.marcador[pt.l===LJ.ui.A.yo?pt.v:pt.l],(pt.jug||{}).paso]})()")
    assert m() == [antes, 'salvador'], m(); assert not pg.locator('.gol-big').count()
    t0 = time.time(); pg.wait_for_function("()=>/in extremis/.test((document.querySelector('.paso-box')||{}).innerText||'')&&document.querySelector('.barra [data-a=dado]')", timeout=15000); con = time.time() - t0
    assert 'in extremis' in pg.inner_text('.paso-box'); pg.screenshot(path=f'{out}/salvador_360.png')
    pg.evaluate("Math.random=()=>.99"); pg.click('.barra [data-a=dado]'); assert m()[0] == antes + 1, 'si falla, ahora sí es gol'
    # Sin narración: mismo lance, sin esperas de radio
    pg.click('.top [data-a=mezcla]'); pg.click('#mezcla [data-a=narrar]'); pg.click('.top [data-a=mezcla]')
    assert pg.evaluate('LJ.ui.A.E.opciones.narracion') is False
    antes = pg.evaluate(LANCE); pg.wait_for_selector('.barra [data-a=dado]'); pg.click('.barra [data-a=dado]')
    t0 = time.time(); pg.wait_for_function("()=>/in extremis/.test((document.querySelector('.paso-box')||{}).innerText||'')&&document.querySelector('.barra [data-a=dado]')", timeout=15000); sin = time.time() - t0
    assert not pg.locator('.radio-box').count(); assert sin < con - 1.5, (con, sin); pg.screenshot(path=f'{out}/sin_narracion_360.png')
    pg.evaluate("Math.random=()=>0"); pg.click('.barra [data-a=dado]'); assert m()[0] == antes, 'salvado: el marcador no se mueve'
    print(f'espera entre tiradas: con narración {con:.1f} s · sin narración {sin:.1f} s'); b.close()
assert not errores, errores
print('OK partido: alineación, Salvador in extremis y narración opcional')
