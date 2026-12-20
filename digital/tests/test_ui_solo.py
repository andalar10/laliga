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
    pg = b.new_context(viewport={'width': 1100, 'height': 900}).new_page()
    pg.on('pageerror', lambda e: errores.append(str(e)))
    pg.on('console', lambda m: errores.append(m.text) if m.type == 'error' else None)
    pg.on('dialog', lambda d: d.accept('Andrés'))
    pg.goto(base + '/?red=local&rapido=1&cid=yo')
    pg.click('[data-a=solo]'); pg.wait_for_selector('#n-bots')
    assert pg.inner_text('#n-bots') == '3', 'por defecto 3 rivales'
    for _ in range(3): pg.click('button[data-a=optBots]:has-text("+")'); pg.wait_for_timeout(50)
    assert pg.inner_text('#n-bots') == '6'
    pg.screenshot(path=f'{out}/8_solo_sala.png')
    pg.click('[data-a=iniciar]'); pg.wait_for_selector('.tabs')
    n_jug = pg.evaluate("LJ.ui.A.E.jugadores.length"); print('jugadores:', n_jug, pg.evaluate("LJ.ui.A.E.jugadores.map(p=>p.nombre+':'+p.formacion)"))
    assert n_jug == 7
    ACC = """() => { const A=LJ.ui.A, Mo=LJ.motor, E=A.E; if(!E||E.fase!=='fichajes'||!E.turno||E.turno.j!==A.yo) return null; const t=E.turno, p=E.jugadores.find(x=>x.id===A.yo);
      if(t.pendiente){ if(t.pendiente.tipo==='fila'){document.querySelector('[data-a=fila]').click();return 'fila';}
        if(t.pendiente.tipo==='clausulazo'){ const c=Mo.candidatosClausulazo(E,p); if(c.length&&Math.random()<.6){LJ.ui.ACC.clausulazo({j:c[0].j,id:c[0].carta});return 'clausulazo';} document.querySelector('[data-a=renunciar]').click();return 'renunciar';}
        if(t.pendiente.tipo==='deuda'){ const l=Mo.cartasDe(p); LJ.ui.ACC.vender({id:l[0]}); return 'vender'; } }
      if(t.paso==='tirar'){ document.querySelector('[data-a=tirar]').click(); return 'tirar'; }
      const f=Mo.fichajesPosibles(E,p); if(f.length&&Math.random()<.8){ A.tab='mercado'; LJ.ui.render(); const b=document.querySelector('[data-a=fichar][data-id="'+f[0]+'"]'); if(b){b.click();return 'fichar';} }
      document.querySelector('[data-a=terminar]').click(); return 'terminar'; }"""
    n = 0; vistos = set(); t0 = time.time()
    while time.time() - t0 < 120:
        r = pg.evaluate(ACC)
        if r: vistos.add(r); n += 1
        if n == 30: pg.screenshot(path=f'{out}/9_solo_juego.png')
        if 'Fichajes terminados' in pg.inner_text('body'): break
        pg.wait_for_timeout(15)
    print('acciones de la persona:', n, sorted(vistos))
    pg.wait_for_selector('text=Fichajes terminados', timeout=5000)
    pg.screenshot(path=f'{out}/10_solo_fin.png')
    E = pg.evaluate("LJ.ui.A.E.jugadores.map(p=>[p.nombre,p.vueltas,p.slots.filter(s=>s.carta).length,p.dinero])"); print(E)
    assert all(x[1] >= 3 for x in E), 'todos completan las vueltas'
    # Recolocar: abrir la hoja de un titular y mover a otra casilla de su demarcación (fuera de turno)
    pos = pg.evaluate("""() => { const A=LJ.ui.A, p=A.E.jugadores.find(x=>x.id===A.yo);
      for (const pp of ['MED','DEF','DEL']) { const ss=p.slots.filter(s=>s.pos===pp&&s.carta); const all=p.slots.filter(s=>s.pos===pp); if(ss.length&&all.length>1) return {id:ss[0].carta,pos:pp,slot:ss[0].id}; } return null; }""")
    assert pos, 'el jugador debe tener titulares en alguna línea'
    pg.evaluate("(id) => { LJ.ui.A.hoja={t:'carta',id}; LJ.ui.render(); }", pos['id'])
    pg.wait_for_selector('.sheet [data-a=colocar]')
    botones = pg.locator('.sheet [data-a=colocar]'); print('opciones de colocación:', botones.count(), botones.first.inner_text())
    destino = botones.first.get_attribute('data-slot'); botones.first.click(); pg.wait_for_timeout(200)
    donde = pg.evaluate("(id) => { const p=LJ.ui.A.E.jugadores.find(x=>x.id===LJ.ui.A.yo); const s=p.slots.find(x=>x.carta===id); return s?s.id:'sup'; }", pos['id'])
    assert donde == destino, f'el jugador debe haber ido a {destino}, está en {donde}'
    b.close()
if errores: print('ERRORES:', *errores[:10], sep='\n  '); sys.exit(1)
print('OK: partida en solitario contra 6 máquinas completada sin errores')
