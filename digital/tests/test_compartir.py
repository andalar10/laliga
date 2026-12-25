"""Compartir el juego y la sala. Uso: python3 tests/test_compartir.py http://localhost:8765 [carpeta_capturas]"""
import sys, os, re
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
out = sys.argv[2] if len(sys.argv) > 2 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errores = []
with sync_playwright() as p:
    br = p.chromium.launch()
    for nom, w, h in (('movil', 360, 740), ('tableta', 820, 1180), ('pc', 1366, 768), ('tv', 1920, 1080)):
        ctx = br.new_context(viewport={'width': w, 'height': h}); ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=base)
        ctx.add_init_script("navigator.share = (o) => { window.__comp = o; return Promise.resolve(); }")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errores.append(str(e)))
        pg.goto(base + '/?red=local'); pg.click('[data-a=compartirJuego]')
        url = pg.input_value('#cmp-url'); assert url == base + '/', url
        assert unquote(pg.get_attribute('#cmp-wa', 'href')).startswith('https://wa.me/?text=') and unquote(pg.get_attribute('#cmp-wa', 'href')).endswith(' ' + url)
        assert pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), nom + ': scroll horizontal'
        assert all(b >= 44 for b in pg.evaluate("[...document.querySelectorAll('.cmp-b>*')].map(e=>e.getBoundingClientRect().height)"))
        pg.screenshot(path=f'{out}/compartir_{nom}.png')
        pg.click('#cmp-copiar'); pg.wait_for_function("document.querySelector('#cmp-copiar').textContent.includes('copiado')")
        assert pg.evaluate('navigator.clipboard.readText()') == url
        pg.click('#cmp-mas'); assert pg.evaluate('__comp.url') == url
        pg.focus('#cmp-copiar'); pg.keyboard.press('ArrowDown'); assert pg.evaluate('document.activeElement.id') == 'cmp-wa', 'WhatsApp alcanzable con el mando'
        pg.keyboard.press('Escape'); assert pg.locator('#cmp-url').count() == 0
        pg.click('[data-a=crear]'); pg.wait_for_selector('[data-a=compartirSala]'); pg.wait_for_timeout(300)
        pg.click('[data-a=compartirSala]'); s = pg.input_value('#cmp-url')
        assert re.fullmatch(re.escape(base) + r'/#[A-Z]{6}(\.[0-9a-f]{20})?', s), s
        pg.keyboard.press('Escape'); pg.click('[data-a=copiarLink]'); pg.wait_for_timeout(200)
        assert pg.evaluate('navigator.clipboard.readText()') == s, 'copiar enlace de sala'
        ctx.close()
    br.close()
assert not errores, errores
print('OK compartir')
