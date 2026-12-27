"""Botón «Descargar la app». Uso: python3 tests/test_instalar.py http://localhost:8765 [carpeta_capturas]"""
import os, sys
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
out = sys.argv[2] if len(sys.argv) > 2 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
IPH = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
AND = 'Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0'
TV = 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 7.0) AppleWebKit/537.36 (KHTML, like Gecko) 94.0.4606.31/7.0 TV Safari/537.36'
AVISO = "(falla)=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=()=>{window.__n=(window.__n||0)+1;return falla?Promise.reject(new Error('x')):Promise.resolve({outcome:'dismissed'})};window.dispatchEvent(e);return e.defaultPrevented}"
errores = []; B = '[data-a=instalar]'
with sync_playwright() as p:
    b = p.chromium.launch()
    def nueva(w, h, ua=None, ini=None, **k):
        c = b.new_context(viewport={'width': w, 'height': h}, **({'user_agent': ua} if ua else {}), **k); g = c.new_page(); g.on('pageerror', lambda e: errores.append(str(e)))
        if ini: g.add_init_script(ini)
        g.goto(base + '/?red=local'); g.wait_for_selector('[data-a=compartirJuego]'); return c, g
    # el navegador acepta el manifiesto (sin errores de instalación propios de la app)
    c, g = nueva(1366, 768); s = c.new_cdp_session(g); m = s.send('Page.getAppManifest'); assert not m['errors'] and m['url'], m
    malos = [x['errorId'] for x in s.send('Page.getInstallabilityErrors')['installabilityErrors'] if x['errorId'] != 'in-incognito']; assert not malos, malos
    # con aviso del navegador: se abre su ventana; usado el aviso, el siguiente toque explica los pasos; si falla, también
    assert g.evaluate(AVISO, False); g.click(B); g.wait_for_timeout(100); assert g.evaluate('__n') == 1 and g.locator('.pasos').count() == 0
    g.click(B); assert 'Chrome o Edge' in g.inner_text('.pasos'); g.keyboard.press('Escape'); assert g.locator('.pasos').count() == 0 and g.evaluate('document.activeElement.dataset.a') == 'instalar'
    g.evaluate(AVISO, True); g.click(B); g.wait_for_selector('.pasos'); g.click('#ins-ok')
    g.evaluate("window.dispatchEvent(new Event('appinstalled'))"); assert g.locator(B).count() == 0 and 'instalada' in g.inner_text('#toast'); c.close()
    for nom, w, h, ua, k, tx in (('iphone', 390, 844, IPH, {}, 'Añadir a pantalla de inicio'), ('ipad', 820, 1180, IPAD, {'ini': "Object.defineProperty(navigator,'maxTouchPoints',{value:5})"}, 'Añadir a pantalla de inicio'), ('android', 360, 740, AND, {}, 'Instalar aplicación'), ('pc', 1366, 768, None, {}, 'Añadir al Dock')):
        c, g = nueva(w, h, ua, **k); assert g.evaluate("[...document.querySelectorAll('.ini-links button')].every(e=>e.getBoundingClientRect().height>=44&&e.scrollWidth<=e.clientWidth)"), nom
        g.locator(B).scroll_into_view_if_needed(); g.screenshot(path=f'{out}/inst_{nom}.png'); g.click(B); assert tx in g.inner_text('.pasos'), nom; g.screenshot(path=f'{out}/inst_{nom}_pasos.png')
        assert g.evaluate('document.documentElement.scrollWidth<=innerWidth'), nom; c.close()
    # oculto donde no procede; compartir ocupa entonces todo el ancho
    for w, h, ua, ini in ((1920, 1080, TV, None), (390, 844, IPH, "Object.defineProperty(navigator,'standalone',{value:true})"), (390, 844, None, "const o=matchMedia;window.matchMedia=(q)=>q.includes('display-mode:standalone')?{matches:true}:o.call(window,q)")):
        c, g = nueva(w, h, ua, ini); assert g.locator(B).count() == 0 and g.evaluate("document.querySelector('[data-a=compartirJuego]').offsetWidth>=document.querySelector('.ini-links').offsetWidth-1"); c.close()
    b.close()
assert not errores, errores
print('OK descargar la app')
