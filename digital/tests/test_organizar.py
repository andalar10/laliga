"""Archivar, consultar y borrar partidas. Uso: python3 tests/test_organizar.py http://localhost:8765 [carpeta_capturas]"""
import os, sys
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
out = sys.argv[2] if len(sys.argv) > 2 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errores = []
# 6 partidas donde este dispositivo es la mesa (2 terminadas) y 2 en las que es jugador
SIEMBRA = """() => { const cid = LJ.ui.A.cid; ['BBBBBB','CCCCCC','DDDDDD','FFFFFF','GGGGGG','HHHHHH'].forEach((c, i) => { const e = LJ.motor.nuevaPartida(c, cid); LJ.motor.aplicar(e, {t:'unirse', j:cid, nombre:'Dani'}); LJ.motor.aplicar(e, {t:'bots', j:cid, n:i+1}); LJ.motor.aplicar(e, {t:'iniciar', j:cid}); if (i > 3) e.fase = 'final'; localStorage['lj_host_'+c] = JSON.stringify({e, cid, t: Date.now()-i*9e6}); });
  const x = {}; ['JJJJJJ','KKKKKK'].forEach((c) => { x[c+'_'+cid] = {codigo:c, cid, rol:'jugador', nombre:'Dani', t:Date.now()-2e8, quienes:'Ling, Dani', et:'Fichajes extra', mazo:'laliga'}; }); localStorage.lj_partidas = JSON.stringify(x); localStorage.lj_sesion = JSON.stringify({codigo:'BBBBBB', rol:'host'}); localStorage.otra = '1'; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for nom, w, h in (('movil', 360, 740), ('tableta', 820, 1180), ('pc', 1366, 768), ('tv', 1920, 1080)):
        c = b.new_context(bypass_csp=True, viewport={'width': w, 'height': h}); g = c.new_page(); g.on('pageerror', lambda e: errores.append(str(e)))
        g.goto(base + '/?red=local'); assert g.locator('[data-a=organizar]').count() == 0; g.evaluate(SIEMBRA); g.reload()
        quedan = lambda: sorted(g.evaluate("[...document.querySelectorAll('.pts [data-a=reanudar]')].map(e=>e.dataset.c)")); marcadas = lambda: g.locator('[data-bv][aria-checked=true]').count()
        assert len(quedan()) == 8, quedan(); g.screenshot(path=f'{out}/bv_inicio_{nom}.png'); g.click('[data-a=organizar]'); assert g.is_disabled('#bv-ok')
        g.click('#bv-term'); assert marcadas() == 2; g.click('#bv-todas'); assert marcadas() == 8 and 'Desmarcar' in g.inner_text('#bv-todas'); g.click('#bv-todas'); assert marcadas() == 0
        g.click('[data-bv=CCCCCC]'); g.click('[data-bv=JJJJJJ]'); g.click('[data-bv=BBBBBB]'); assert g.inner_text('#bv-ok') == 'Borrar (3)'; g.screenshot(path=f'{out}/bv_hoja_{nom}.png')
        assert g.evaluate('document.documentElement.scrollWidth<=innerWidth') and g.evaluate("[...document.querySelectorAll('.sheet button')].every(e=>e.getBoundingClientRect().height>=44)")
        r = g.locator('#bv-ok').bounding_box(); assert r['y'] + r['height'] <= h, 'el botón de borrar, siempre a la vista'
        # cancelar la confirmación o la hoja no borra nada
        g.click('#bv-ok'); t = g.inner_text('.dlg >> nth=1'); assert 'En 2 este dispositivo es la mesa' in t and 'Una solo se quita' in t, t; g.click('#dlg-no'); assert marcadas() == 3; g.click('#bv-no'); assert len(quedan()) == 8
        # con teclado, como el mando de la tele
        g.focus('[data-a=organizar]'); K = g.keyboard; K.press('Enter'); assert g.evaluate('document.activeElement.id') == 'bv-todas'
        K.press('ArrowDown'); assert g.evaluate('!!document.activeElement.dataset.bv'); K.press('Enter'); assert marcadas() == 1; K.press('Enter'); assert marcadas() == 0; K.press('Escape'); assert g.locator('.sheet').count() == 0
        g.click('[data-a=organizar]')
        for x in ('CCCCCC', 'JJJJJJ', 'BBBBBB'): g.click(f'[data-bv={x}]')
        g.click('#bv-ok'); g.click('#dlg-ok'); g.wait_for_function("document.querySelectorAll('.pts li').length===5"); esp = ['DDDDDD', 'FFFFFF', 'GGGGGG', 'HHHHHH', 'KKKKKK']
        assert quedan() == esp and g.locator('.sheet').count() == 0 and g.evaluate('localStorage.lj_sesion') is None; g.reload(); assert quedan() == esp
        g.click('[data-a=reanudar][data-c=DDDDDD]'); g.wait_for_function("LJ.ui.A.E&&LJ.ui.A.E.codigo==='DDDDDD'"); g.evaluate('LJ.ui.ACC.salir()'); g.click('#dlg-ok')
        # archivar: sale de la lista, se consulta sin que cambie nada guardado, y se recupera
        g.click('[data-a=archivar][data-c=DDDDDD]'); act = lambda: g.locator('.ini-seguir>.pts li').count(); assert act() == 3 and 'Archivadas (1)' in g.inner_text('.ini-seguir') and g.evaluate('localStorage.lj_sesion') is None
        antes = g.evaluate("localStorage.lj_host_DDDDDD"); g.click('summary:has-text("Archivadas")'); g.click('[data-a=consultar][data-c=DDDDDD]'); g.wait_for_selector('.barra:has-text("Solo consulta")')
        for x in g.evaluate("[...document.querySelectorAll('.tabs button')].map(b=>b.dataset.t)"):
            g.click(f'.tabs [data-t={x}]'); assert g.evaluate('document.documentElement.scrollWidth<=innerWidth'), (nom, x)
        g.click('.tabs button >> nth=0'); g.screenshot(path=f'{out}/consulta_{nom}.png'); g.wait_for_timeout(3500); assert g.evaluate("localStorage.lj_host_DDDDDD") == antes and g.evaluate('LJ.ui.A.host') is None, 'consultar no mueve la partida'
        g.click('.barra [data-a=salir]'); assert not g.locator('.dlg').count() and g.locator('[data-a=recuperar]').count() == 1
        g.locator('summary:has-text("Archivadas")').scroll_into_view_if_needed(); g.evaluate("document.querySelectorAll('.ini-seguir details').forEach(d=>d.open=true)"); g.screenshot(path=f'{out}/archivadas_{nom}.png')
        g.click('[data-a=recuperar][data-c=DDDDDD]'); assert g.locator('[data-a=recuperar]').count() == 0 and quedan() == esp
        # archivar varias a la vez; recuperar y seguir; una terminada no ofrece seguir
        g.click('[data-a=organizar]'); g.click('#bv-todas'); assert g.inner_text('#bv-arch') == 'Archivar (5)'; g.click('#bv-arch'); assert quedan() == [] and 'Archivadas (5)' in g.inner_text('.ini-seguir') and 'pri' in g.get_attribute('[data-a=solo]', 'class')
        g.reload(); assert g.locator('[data-a=consultar]').count() == 4, 'la ajena sin imagen guardada solo se puede recuperar'
        g.click('summary:has-text("Archivadas")'); g.click('[data-a=consultar][data-c=GGGGGG]'); assert g.locator('[data-a=recuperarYSeguir]').count() == 0; g.click('.barra [data-a=salir]')
        g.evaluate("document.querySelectorAll('.ini-seguir details').forEach(d=>d.open=true)"); g.click('[data-a=consultar][data-c=FFFFFF]'); g.click('[data-a=recuperarYSeguir]'); g.wait_for_function("LJ.ui.A.host&&LJ.ui.A.E.codigo==='FFFFFF'"); g.evaluate('LJ.ui.ACC.salir()'); g.click('#dlg-ok'); assert quedan() == ['FFFFFF']
        g.click('[data-a=organizar]'); g.click('#bv-todas'); g.click('#bv-ok'); g.click('#dlg-ok'); g.wait_for_function("!document.querySelector('.pts')"); assert g.evaluate("localStorage.otra==='1'&&!!localStorage.lj_cid&&!Object.keys(localStorage).some(k=>k.startsWith('lj_host_'))"); c.close()
    # el móvil consulta una partida con la mesa apagada y ve lo último que vio
    c = b.new_context(bypass_csp=True, viewport={'width': 390, 'height': 844}); m = c.new_page(); j = c.new_page(); [x.on('pageerror', lambda e: errores.append(str(e))) for x in (m, j)]
    m.goto(base + '/?red=local&cid=mesa1'); m.click('[data-a=crear]'); cod = m.inner_text('.codigo').strip(); j.goto(base + '/?red=local&cid=movil1'); j.fill('#i-nombre', 'Dani'); j.fill('#i-codigo', cod); j.click('[data-a=unirse]'); j.wait_for_function('LJ.ui.A.E')
    m.click('[data-a=optBots][data-n="1"]'); m.click('[data-a=iniciar]'); j.wait_for_function("LJ.ui.A.E.fase==='fichajes'"); j.wait_for_timeout(300); m.close()
    j.evaluate('LJ.ui.ACC.salir()'); j.click('#dlg-ok'); j.click(f'[data-a=archivar][data-c={cod}]'); j.click('summary:has-text("Archivadas")'); j.click(f'[data-a=consultar][data-c={cod}]'); j.wait_for_selector('.barra:has-text("Solo consulta")'); assert j.evaluate('LJ.ui.A.E.jugadores.length') == 2 and j.evaluate('LJ.ui.A.cli') is None
    b.close()
assert not errores, errores
print('OK organizar partidas')
