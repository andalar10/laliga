"""Baraja de leyendas y tácticas de leyenda en la interfaz. Uso: python3 tests/test_leyendas.py http://localhost:8765 [carpeta de capturas]"""
import sys
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'; out = sys.argv[2] if len(sys.argv) > 2 else None
with sync_playwright() as p:
    b = p.chromium.launch(); errores = []
    for w, h in ((360, 740), (820, 1180), (1400, 900), (1920, 1080)):
        g = b.new_context(viewport={'width': w, 'height': h}).new_page(); g.on('pageerror', lambda e: errores.append(str(e)))
        g.goto(base + '/?red=local&rapido=1&cid=yo'); g.fill('#i-nombre', 'Ana'); g.click('[data-a=solo]'); g.wait_for_selector('#n-bots'); g.click('button[data-v=elegir]')
        ops = lambda: g.eval_on_selector_all('select[data-change=tactica] option', 'l=>l.map(o=>o.value)')
        assert 'la-wm' not in ops() and len(ops()) == 7, ops()
        g.click('[data-a=optMazoBtn][data-v=leyendas]'); g.wait_for_selector('option[value=la-wm]', state='attached'); assert len(ops()) == 9
        g.select_option('select[data-change=tactica]', 'la-wm'); g.wait_for_selector('.sala .placa'); assert 'La WM' in g.inner_text('.placa')
        ancho = lambda d: (lambda x: (_ for _ in ()).throw(AssertionError(f'scroll horizontal en {d} a {w}px: {x}')) if x > w else None)(g.evaluate('document.documentElement.scrollWidth'))
        ancho('sala'); g.click('[data-a=iniciar]'); g.wait_for_selector('.tabs'); assert 'th-leyendas' in g.get_attribute('body', 'class')
        # plantilla completa puesta a mano, para ver las cinco cartas de la delantera
        g.evaluate("""() => { const A = LJ.ui.A, J = Object.values(LJ.mazo.jug); const e = A.host.e, p = e.jugadores.find((x) => x.id === A.yo); const u = {};
          p.slots.forEach((s) => { u[s.pos] = (u[s.pos] || 0) + 1; s.carta = J.filter((c) => c.pos === s.pos)[u[s.pos] - 1].id; }); A.E = LJ.motor.vistaPublica(e); A.tab = 'equipo'; LJ.ui.render(); }""")
        g.wait_for_selector('.campo.pizarra'); assert g.locator('.campo .linea').first.locator('.slot').count() == 5, 'cinco delanteros'
        n = g.locator('.campo .carta.ley').count(); assert n == 11, n; ancho('equipo')
        if out: g.wait_for_timeout(2500); g.evaluate("document.querySelectorAll('.dado-ov,.toast').forEach(e=>e.remove())"); g.screenshot(path=f'{out}/equipo_{w}.png', full_page=True)
        for t in ('tablero', 'mercado', 'rivales', 'mesa'):
            g.evaluate("(t)=>{LJ.ui.A.tab=t;LJ.ui.render()}", t); g.wait_for_timeout(120); ancho(t)
        if out: g.wait_for_timeout(2500); g.evaluate("document.querySelectorAll('.dado-ov,.toast').forEach(e=>e.remove())"); g.screenshot(path=f'{out}/mesa_{w}.png')
        g.context.close()
    assert not errores, errores
    b.close()
print('OK leyendas')
