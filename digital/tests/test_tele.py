"""Acceso directo de la tele (?tele). Uso: python3 tests/test_tele.py http://localhost:8765 [captura.png]"""
import sys
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
U = base + '/?tele&red=local'; errores = []
with sync_playwright() as p:
    b = p.chromium.launch()
    def nueva():
        c = b.new_context(bypass_csp=True, viewport={'width': 1920, 'height': 1080}); g = c.new_page(); g.on('pageerror', lambda e: errores.append(str(e))); return c, g
    def abre(g, u=U):
        g.goto('about:blank'); g.goto(u)
    def sala(g):
        g.wait_for_selector('.sala .codigo'); return g.inner_text('.sala .codigo').strip()
    c, g = nueva(); abre(g); s1 = sala(g); assert len(s1) == 6 and g.evaluate("LJ.ui.A.rol") == 'host'
    if len(sys.argv) > 2: g.screenshot(path=sys.argv[2])
    g.click('[data-a=compartirSala]'); assert 'tele' not in g.input_value('#cmp-url'), 'el enlace de los jugadores no lleva ?tele'
    abre(g); assert sala(g) == s1, 'misma sala al volver a abrir'
    # partida empezada: se retoma en la misma fase
    g.evaluate("""() => { const h = LJ.ui.A.host; for (let i = 0; i < 2; i++) LJ.motor.aplicar(h.e, { t: 'unirse', j: 'jugador' + i, nombre: 'J' + i }); h.publicar(true); }""")
    g.click('[data-a=iniciar]'); g.wait_for_function("LJ.ui.A.E.fase === 'fichajes'"); g.wait_for_timeout(500)
    abre(g); g.wait_for_function("LJ.ui.A.E && LJ.ui.A.E.fase === 'fichajes'"); assert g.evaluate('LJ.ui.A.E.codigo') == s1
    # salir lleva al inicio y no vuelve a entrar sola
    g.evaluate("LJ.ui.ACC.salir()"); g.click('#dlg-ok'); g.wait_for_selector('[data-a=reanudar]'); g.wait_for_timeout(4500); assert not g.evaluate('LJ.ui.A.enSala')
    # terminada: sala nueva
    g.evaluate("(s) => { const k = 'lj_host_' + s, o = JSON.parse(localStorage[k]); o.e.fase = 'final'; localStorage[k] = JSON.stringify(o); }", s1)
    abre(g); assert sala(g) != s1; c.close()
    # el enlace de sala y la sesión de jugador tienen preferencia
    c, g = nueva(); abre(g, U + '#ABCDEF'); g.wait_for_selector('#i-codigo'); g.wait_for_timeout(300); assert g.input_value('#i-codigo') == 'ABCDEF' and not g.evaluate('LJ.ui.A.enSala')
    g.evaluate("localStorage.lj_sesion = JSON.stringify({codigo:'ABCDEF',rol:'jugador',nombre:'Dani'})"); abre(g); g.wait_for_selector('[data-a=reanudar]'); assert not g.evaluate('LJ.ui.A.enSala')
    c.close()
    # sin ?tele, el inicio de siempre
    c, g = nueva(); abre(g, base + '/?red=local'); g.wait_for_selector('[data-a=crear]'); g.wait_for_timeout(300); assert not g.evaluate('LJ.ui.A.enSala'); c.close()
    # BBDD que no contesta: entra igualmente a los 4 s
    c, g = nueva(); c.route('**/rest/v1/**', lambda r: None); abre(g, base + '/?tele'); g.wait_for_selector('.espera'); assert 'Preparando' in g.inner_text('.espera'); g.wait_for_function('LJ.ui.A.enSala', timeout=8000)
    b.close()
assert not errores, errores
print('OK tele')
