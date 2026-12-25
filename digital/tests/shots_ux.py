"""Capturas de la interfaz para revisar el aspecto (no es un test). Uso: python3 tests/shots_ux.py http://localhost:8765 /tmp/ux [laliga|champions|original|leyendas]"""
import sys, os
from playwright.sync_api import sync_playwright
base = sys.argv[1]; out = sys.argv[2]; mazo = sys.argv[3] if len(sys.argv) > 3 else 'laliga'
os.makedirs(out, exist_ok=True); errores = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errores.append(str(e))); pg.on('console', lambda m: errores.append(m.text) if m.type == 'error' else None)
    pg.on('dialog', lambda d: d.accept('Andrés'))
    pg.goto(base + '/?red=local&rapido=1&cid=yo'); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{out}/{mazo}_01_inicio.png')
    pg.fill('#i-nombre', 'Andrés'); pg.click('[data-a=solo]'); pg.wait_for_selector('#n-bots')
    if mazo != 'laliga': pg.click(f'[data-a=optMazoBtn][data-v={mazo}]'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{out}/{mazo}_02_lobby.png', full_page=True)
    pg.click('[data-a=iniciar]'); pg.wait_for_selector('.tabs')
    pg.evaluate("LJ.ui.A.tab='tablero'; LJ.ui.render()"); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{out}/{mazo}_03_tablero.png')
    # tirar el dado y capturar el panel de casilla
    pg.click('[data-a=tirar]'); pg.wait_for_timeout(2900)
    pg.screenshot(path=f'{out}/{mazo}_04_casilla.png')
    pg.wait_for_timeout(1500)
    pg.evaluate("LJ.ui.A.tab='mercado'; LJ.ui.render()"); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{out}/{mazo}_05_mercado.png')
    # fichar uno para ver el equipo
    pg.evaluate("""() => { const A=LJ.ui.A, Mo=LJ.motor, E=A.E, p=E.jugadores.find(x=>x.id===A.yo); const f=Mo.fichajesPosibles(E,p); if(f.length) LJ.ui.ACC.fichar({id:f[0]}); }""")
    pg.evaluate("LJ.ui.A.tab='equipo'; LJ.ui.render()"); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{out}/{mazo}_06_equipo.png', full_page=True)
    pg.evaluate("""() => { const A=LJ.ui.A, p=A.E.jugadores.find(x=>x.id===A.yo); const id=LJ.motor.cartasDe(p)[0]||A.E.mercado[0][0]; A.hoja={t:'carta',id}; LJ.ui.render(); }"""); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{out}/{mazo}_07_carta.png')
    pg.evaluate("LJ.ui.A.hoja=null; LJ.ui.render()")
    # mesa en pantalla grande
    pg.set_viewport_size({'width': 1600, 'height': 900}); pg.evaluate("LJ.ui.A.tab='mesa'; LJ.ui.render()"); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{out}/{mazo}_08_mesa.png')
    b.close()
print('errores:', errores[:5] or 'ninguno')
