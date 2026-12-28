"""QR para unirse y varias partidas a la vez. Uso: python3 tests/test_partidas.py http://localhost:8765 [carpeta_capturas]
El QR se lee de la captura de pantalla con ZXing (pip install zxing-cpp opencv-python-headless); el lector de OpenCV falla a veces con códigos correctos."""
import os, sys
import cv2, numpy as np, zxingcpp
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
out = sys.argv[2] if len(sys.argv) > 2 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errores = []; U = base + '/?red=local'
def lee(img):
    im = cv2.imdecode(np.frombuffer(img, np.uint8), 1); r = zxingcpp.read_barcodes(im); return r[0].text if r else ''
with sync_playwright() as p:
    b = p.chromium.launch()
    def nueva(w=1366, h=768):
        c = b.new_context(bypass_csp=True, viewport={'width': w, 'height': h}); g = c.new_page(); g.on('pageerror', lambda e: errores.append(str(e))); return c, g
    def abre(g, u=U): g.goto('about:blank'); g.goto(u)
    sinscroll = lambda g: g.evaluate('document.documentElement.scrollWidth <= innerWidth')
    # QR en la sala (mesa) y en las hojas de compartir, legible en la captura en todos los tamaños
    for nom, w, h in (('movil', 360, 740), ('tableta', 820, 1180), ('pc', 1366, 768), ('tv', 1920, 1080)):
        c, g = nueva(w, h); abre(g); g.click('[data-a=crear]'); g.wait_for_selector('.sala-qr .qr'); g.wait_for_function('LJ.ui.A.host.huella'); g.wait_for_timeout(300)
        cod = g.inner_text('.codigo').strip(); hu = g.evaluate('LJ.ui.A.host.huella'); url = f'{base}/#{cod}.{hu}'
        assert lee(g.screenshot(path=f'{out}/qr_sala_{nom}.png')) == url, nom + ': QR de la sala'
        r = g.eval_on_selector('.sala-qr', 'e=>{const q=e.getBoundingClientRect();return [q.top,q.bottom]}'); assert r[0] >= 0 and r[1] <= h, nom + ': QR fuera de la primera pantalla'
        assert sinscroll(g), nom
        g.click('[data-a=compartirSala]'); assert lee(g.locator('.sheet .qr').screenshot()) == url; g.screenshot(path=f'{out}/qr_hoja_{nom}.png'); g.keyboard.press('Escape')
        # sala sin nadie: al salir no queda guardada
        g.evaluate('LJ.ui.ACC.salir()'); g.click('#dlg-ok'); g.wait_for_selector('[data-a=crear]'); assert g.locator('.pts li').count() == 0 and not g.evaluate("Object.keys(localStorage).some(k=>k.startsWith('lj_host_'))")
        g.click('[data-a=compartirJuego]'); assert lee(g.locator('.sheet .qr').screenshot()) == base + '/'; c.close()
    # quien llega por el QR: unirse es lo primero aunque tenga otra partida a medias
    c, m = nueva(1920, 1080); mov = c.new_page(); mov.on('pageerror', lambda e: errores.append(str(e))); mov.set_viewport_size({'width': 390, 'height': 844})
    def une(cod, hu, nombre, i=''):
        mov.goto('about:blank'); mov.goto(f'{base}/?red=local&cid=movil1#{cod}.{hu}'); mov.wait_for_selector('.ini-unir h2'); assert cod in mov.inner_text('.ini-unir h2') and mov.input_value('#i-codigo') == cod
        assert 'pri' in mov.get_attribute('[data-a=unirse]', 'class'); mov.screenshot(path=f'{out}/llegada_qr{i}.png'); mov.fill('#i-nombre', nombre); mov.click('[data-a=unirse]'); mov.wait_for_function('LJ.ui.A.E'); 
    def sala():
        abre(m) if not m.url.startswith(base) else None; m.click('[data-a=crear]'); m.wait_for_function('LJ.ui.A.host && LJ.ui.A.host.huella'); return m.evaluate('[LJ.ui.A.E.codigo, LJ.ui.A.host.huella]')
    def sal(g): g.evaluate('LJ.ui.ACC.salir()'); g.click('#dlg-ok'); g.wait_for_selector('.pts li')
    def estado(g): return g.evaluate('JSON.stringify(LJ.ui.A.host.e)')
    A = sala(); une(*A, 'Dani'); m.wait_for_function('LJ.ui.A.E.jugadores.length===1'); m.click('[data-a=optBots][data-n="1"]'); m.click('[data-a=iniciar]'); m.wait_for_function("LJ.ui.A.E.fase==='fichajes'"); m.wait_for_timeout(300)
    sal(m); ea = m.evaluate("(c)=>JSON.stringify(JSON.parse(localStorage['lj_host_'+c]).e)", A[0]); sal(mov)
    B = sala(); une(*B, 'Dani', '_2'); m.wait_for_function('LJ.ui.A.E.jugadores.length===1'); m.click('[data-a=optBots][data-n="1"]'); m.click('[data-a=optBots][data-n="2"]'); m.click('[data-a=iniciar]'); m.wait_for_function("LJ.ui.A.E.fase==='fichajes'"); m.wait_for_timeout(300)
    # la partida A no se ha movido mientras se jugaba la B
    assert m.evaluate("(c)=>JSON.stringify(JSON.parse(localStorage['lj_host_'+c]).e)", A[0]) == ea and A[0] != B[0]
    sal(m); sal(mov)
    for g, n in ((m, 'tv'), (mov, 'movil')):
        t = g.inner_text('.pts'); assert g.locator('.pts li').count() == 2 and A[0] in t and B[0] in t and 'Fichajes' in t, t
        assert sinscroll(g) and all(x >= 44 for x in g.evaluate("[...document.querySelectorAll('.pts button')].map(e=>e.getBoundingClientRect().height)")); g.screenshot(path=f'{out}/partidas_{n}.png')
    # se vuelve a la A en los dos dispositivos: mismo estado, misma mano y sin restos de la B
    for g in (m, mov): g.click(f'[data-a=reanudar][data-c={A[0]}]')
    mov.wait_for_function("(c)=>LJ.ui.A.E&&LJ.ui.A.E.codigo===c&&LJ.ui.A.E.fase==='fichajes'", arg=A[0]); m.wait_for_timeout(500)
    assert m.evaluate('LJ.ui.A.E.codigo') == A[0] and m.evaluate('LJ.ui.A.E.jugadores.length') == 2 and mov.evaluate('LJ.ui.A.yo') == 'movil1' and m.evaluate('LJ.ui.A.aterr') is None
    # y de la A a la B directamente, varias veces seguidas
    for x in (B, A, B):
        for g in (m, mov): sal(g); g.click(f'[data-a=reanudar][data-c={x[0]}]')
        mov.wait_for_function("(c)=>LJ.ui.A.E&&LJ.ui.A.E.codigo===c", arg=x[0]); m.wait_for_timeout(300); assert m.evaluate('[LJ.ui.A.E.codigo,LJ.ui.A.host.codigo,LJ.ui.A.E.jugadores.length]') == [x[0], x[0], 3 if x is B else 2]
    # enlace de una partida que ya se tiene: sale la primera y no pide unirse de nuevo
    mov.goto('about:blank'); mov.goto(f'{base}/?red=local&cid=movil1#{A[0]}.{A[1]}'); mov.wait_for_selector('.pts li'); assert A[0] in mov.inner_text('.pts li >> nth=0') and 'pri' in mov.get_attribute(f'[data-c={A[0]}]', 'class')
    # borrar una deja la otra intacta
    sal(m); m.click('[data-a=organizar]'); m.click(f'[data-bv={A[0]}]'); m.click('#bv-ok'); m.screenshot(path=f'{out}/borrar.png'); m.click('#dlg-no'); m.click('#bv-no'); assert m.locator('.pts li').count() == 2
    m.click('[data-a=organizar]'); m.click(f'[data-bv={A[0]}]'); m.click('#bv-ok'); m.click('#dlg-ok'); m.wait_for_function("document.querySelectorAll('.pts li').length===1"); m.reload(); assert B[0] in m.inner_text('.pts') and A[0] not in m.inner_text('.pts')
    # más de tres: el resto, plegado; la terminada, al final
    m.evaluate("(c)=>{const o=JSON.parse(localStorage['lj_host_'+c]);for(const [i,k] of ['BBBBBB','CCCCCC','DDDDDD','FFFFFF'].entries()){o.e.codigo=k;o.e.fase=i?'fichajes':'final';o.t=Date.now()-i*9e6;localStorage['lj_host_'+k]=JSON.stringify(o)}}", B[0]); m.reload()
    assert m.locator('.pts li').count() == 5 and m.locator('.ini-seguir>.pts li').count() == 3 and 'BBBBBB' in m.locator('.pts li').last.text_content()
    m.screenshot(path=f'{out}/partidas_muchas.png'); m.click('.ini-seguir summary'); assert sinscroll(m)
    print('tamaño de una partida guardada:', m.evaluate("(c)=>localStorage['lj_host_'+c].length", B[0]))
    # ?tele: si la última terminó pero hay otras a medias, deja elegir
    m.evaluate("localStorage.lj_sesion=JSON.stringify({codigo:'BBBBBB',rol:'host'})"); abre(m, base + '/?tele&red=local'); m.wait_for_selector('.pts li', timeout=9000); assert not m.evaluate('LJ.ui.A.enSala')
    b.close()
assert not errores, errores
print('OK QR y varias partidas')
