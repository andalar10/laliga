"""Dorsos de las cartas: cada mazo tiene el suyo. Uso: python3 tests/test_dorso.py http://localhost:8765"""
import sys
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
with sync_playwright() as p:
    b = p.chromium.launch(); errores = []
    g = b.new_context(bypass_csp=True).new_page(); g.on('pageerror', lambda e: errores.append(str(e))); g.goto(base + '/?red=local')
    d = lambda m, o='{}': g.evaluate("([m,o])=>LJ.vis.dorso(m,JSON.parse(o))", [m, o])
    ori, liga, champ, ley = d('original'), d('laliga'), d('champions'), d('leyendas')
    assert 'LEYENDAS' in ley and 'th-leyendas' in ley
    assert 'FUTBOLISTAS' in ori and 'ORIGINAL' in ori and 'th-original' in ori
    assert 'LALIGA' in liga and 'EL JUEGO · 26-27' in liga and 'FUTBOLISTAS' not in liga
    assert 'CHAMPIONS' in champ and 'estrellas' in champ
    for m in ('original', 'laliga', 'champions', 'leyendas'):
        assert 'ACCIÓN' in d(m, '{"cls":"acc"}') and 'FUTBOLISTAS' not in d(m, '{"cls":"acc"}')
    fondo = lambda h: g.evaluate("(h)=>{const e=document.createElement('div');e.innerHTML=h;document.body.append(e);const s=getComputedStyle(e.querySelector('.in')).backgroundImage+getComputedStyle(e.firstChild).backgroundImage;e.remove();return s}", h)
    assert len({fondo(x) for x in (ori, liga, champ, ley)}) == 4, 'cada mazo, su color'
    assert fondo(d('original', '{"cls":"acc"}')) == fondo(d('laliga', '{"cls":"acc"}')), 'el dorso de acción no cambia'
    assert not errores, errores
    b.close()
print('OK dorsos')
