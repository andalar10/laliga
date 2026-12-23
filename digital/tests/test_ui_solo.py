"""Partida en solitario contra la máquina: una persona (este navegador) + N rivales simulados por la mesa.
Uso: python3 tests/test_ui_solo.py http://localhost:8765 [carpeta_capturas]"""
import sys, time, os
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
out = sys.argv[2] if len(sys.argv) > 2 else '/tmp/shots'
os.makedirs(out, exist_ok=True)
errores = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(bypass_csp=True, viewport={'width': 1100, 'height': 900}).new_page()
    pg.on('pageerror', lambda e: errores.append(str(e)))
    pg.on('console', lambda m: errores.append(m.text) if m.type == 'error' else None)
    pg.on('dialog', lambda d: d.accept('Andrés'))
    pg.goto(base + '/?red=local&rapido=1&cid=yo')
    pg.fill('#i-nombre', 'Andrés'); pg.click('[data-a=solo]'); pg.wait_for_selector('#n-bots')
    assert pg.inner_text('#n-bots') == '3', 'por defecto 3 rivales'
    for _ in range(3): pg.click('button[data-a=optBots]:has-text("+")'); pg.wait_for_timeout(50)
    assert pg.inner_text('#n-bots') == '6'
    pg.screenshot(path=f'{out}/8_solo_sala.png')
    pg.click('[data-a=iniciar]'); pg.wait_for_selector('.tabs')
    n_jug = pg.evaluate("LJ.ui.A.E.jugadores.length"); print('jugadores:', n_jug, pg.evaluate("LJ.ui.A.E.jugadores.map(p=>p.nombre+':'+p.formacion)"))
    assert n_jug == 7
    ACC = """() => { const A=LJ.ui.A, Mo=LJ.motor, E=A.E; if(!E||(E.fase!=='fichajes'&&E.fase!=='extra')||!E.turno||E.turno.j!==A.yo) return null; const t=E.turno, p=E.jugadores.find(x=>x.id===A.yo);
      if(t.pendiente){ if(t.pendiente.tipo==='fila'){document.querySelector('[data-a=fila]').click();return 'fila';}
        if(t.pendiente.tipo==='clausulazo'){ const c=Mo.candidatosClausulazo(E,p); if(c.length&&Math.random()<.6){LJ.ui.ACC.clausulazo({j:c[0].j,id:c[0].carta});return 'clausulazo';} document.querySelector('[data-a=renunciar]').click();return 'renunciar';}
        if(t.pendiente.tipo==='deuda'){ const l=Mo.cartasDe(p); LJ.ui.ACC.vender({id:l[0]}); return 'vender'; } }
      if(t.paso==='tirar'){ document.querySelector('[data-a=tirar]').click(); return 'tirar'; }
      const f=Mo.fichajesPosibles(E,p); if(f.length&&Math.random()<.8){ A.tab='mercado'; LJ.ui.render(); const b=document.querySelector('[data-a=fichar][data-id="'+f[0]+'"]'); if(b){b.click();return 'fichar';} }
      document.querySelector('[data-a=terminar]').click(); return 'terminar'; }"""
    pg_fase = lambda: pg.evaluate('LJ.ui.A.E.fase')
    n = 0; vistos = set(); t0 = time.time()
    while time.time() - t0 < 120:
        r = pg.evaluate(ACC)
        if r: vistos.add(r); n += 1
        if n == 30: pg.screenshot(path=f'{out}/9_solo_juego.png')
        if pg_fase() != 'fichajes': break
        pg.wait_for_timeout(15)
    print('acciones de la persona:', n, sorted(vistos))
    pg.wait_for_selector('text=Jornada 1 de', timeout=8000)
    pg.screenshot(path=f'{out}/10_solo_fin.png')
    E = pg.evaluate("LJ.ui.A.E.jugadores.map(p=>[p.nombre,p.vueltas,p.slots.filter(s=>s.carta).length,p.dinero])"); print(E)
    assert all(x[1] >= 3 for x in E), 'todos completan las vueltas'
    pg.evaluate("LJ.ui.ACC.cerrar()")  # puede quedar abierta la última carta de acción robada
    # Recolocar: abrir la hoja de un titular y mover a otra casilla de su demarcación (fuera de turno)
    pos = pg.evaluate("""() => { const A=LJ.ui.A, p=A.E.jugadores.find(x=>x.id===A.yo);
      for (const pp of ['MED','DEF','DEL']) { const ss=p.slots.filter(s=>s.pos===pp&&s.carta); const all=p.slots.filter(s=>s.pos===pp); if(ss.length&&all.length>1) return {id:ss[0].carta,pos:pp,slot:ss[0].id}; } return null; }""")
    assert pos, 'el jugador debe tener titulares en alguna línea'
    pg.evaluate("(id) => { LJ.ui.A.hoja={t:'carta',id}; LJ.ui.render(); }", pos['id'])
    pg.wait_for_selector('.sheet [data-a=colocar]')
    botones = pg.locator('.sheet [data-a=colocar]'); print('opciones de colocación:', botones.count(), botones.first.inner_text())
    destino = botones.first.get_attribute('data-slot'); botones.first.click(); pg.wait_for_timeout(200)
    donde = pg.evaluate("(id) => { const p=LJ.ui.A.E.jugadores.find(x=>x.id===LJ.ui.A.yo); const s=p.slots.find(x=>x.carta===id); return s?s.id:'sup'; }", pos['id'])
    en_partido = pg.evaluate("(() => { const E=LJ.ui.A.E, y=LJ.ui.A.yo; return !!E.partido && E.partido.paso!=='alineacion' && (E.partido.l===y || E.partido.v===y); })()")
    if en_partido: assert donde != destino, 'durante tu propio partido no se puede recolocar'
    else: assert donde == destino, f'el jugador debe haber ido a {destino}, está en {donde}'
    # Fase 2: la persona juega todos sus partidos desde la barra (dado, VAR, GOL+90); las máquinas, solas
    pg.evaluate("LJ.ui.A.tab=null; LJ.ui.render()")
    t1 = time.time(); acc2 = set()
    pg.wait_for_function("LJ.ui.A.E.fase==='final' || Mo_mio()".replace('Mo_mio()', "LJ.motor.pendientesPartido(LJ.ui.A.E).some(x=>x.eq===LJ.ui.A.yo)"), timeout=60000)
    assert pg.evaluate("LJ.ui.A.E.partido.paso") == 'alineacion', 'antes de mi partido puedo ajustar la alineación'
    pg.wait_for_selector('.prep .campo'); pg.wait_for_timeout(300); pg.screenshot(path=f'{out}/alineacion_1100.png')
    pg.set_viewport_size({'width': 360, 'height': 740}); pg.wait_for_timeout(200); assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth"); pg.screenshot(path=f'{out}/alineacion_360.png')
    pg.set_viewport_size({'width': 1100, 'height': 900})
    pg.locator('.prep .slot.on .carta').first.click(); pg.locator('.sheet [data-a=colocar]').first.click(); pg.wait_for_timeout(150)
    assert pg.evaluate("LJ.ui.A.E.partido.paso") == 'alineacion' and not pg.locator('.sheet').count()
    while time.time() - t1 < 420 and pg.evaluate("LJ.ui.A.E.fase") != 'final':
        if pg.locator('.sheet .robada').count(): pg.evaluate("LJ.ui.ACC.cerrar()")
        for sel in ('[data-a=dado]', '[data-a=var][data-u="0"]', '[data-a=listo]'):
            if pg.locator('.barra ' + sel).count():
                pg.locator('.barra ' + sel).first.click(); acc2.add(sel); break
        else:
            if pg.evaluate("LJ.ui.A.E.fase") == 'extra': pg.evaluate(ACC)
        pg.wait_for_timeout(10)
        if pg.evaluate("LJ.ui.A.E.fase") == 'jornadas' and len(acc2) == 1: pg.screenshot(path=f'{out}/11_solo_partido.png')
    if pg.evaluate("LJ.ui.A.E.fase") != 'final': print('ESTADO', pg.evaluate("JSON.stringify({f:LJ.ui.A.E.fase,t:LJ.ui.A.E.turno,j:LJ.ui.A.E.liga.j,res:LJ.ui.A.E.liga.res.length,pt:!!LJ.ui.A.E.partido,pend:LJ.motor.pendientesPartido(LJ.ui.A.E)})"), '| barra:', pg.inner_text('.barra')[:200], '| t', round(time.time()-t1))
    assert pg.evaluate("LJ.ui.A.E.fase") == 'final', 'la liga debe terminar'
    pg.evaluate("LJ.ui.A.tab='liga'; LJ.ui.render()"); pg.screenshot(path=f'{out}/12_solo_liga.png')
    print('acciones en partidos:', sorted(acc2)); assert 'LALIGA' in pg.inner_text('body') or 'gana' in pg.inner_text('body')
    b.close()
if errores: print('ERRORES:', *errores[:10], sep='\n  '); sys.exit(1)
print('OK: partida en solitario contra 6 máquinas completada sin errores')
