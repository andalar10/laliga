"""Regresión de interfaz por resolución, teclado y ventanas propias. Uso: python3 tests/test_ux.py http://localhost:8765"""
import sys
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
TAM = [(360, 740), (820, 1180), (1180, 820), (1440, 900), (1920, 1080), (3840, 2160)]
MIDE = """() => { const v = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }; let cortadas = 0;
  document.querySelectorAll('.carta:not(.mini):not(.fila) .c-acts').forEach(e => { if (e.lastElementChild.getBoundingClientRect().bottom > e.closest('.in').getBoundingClientRect().bottom + 1) cortadas++; });
  const chicos = [...document.querySelectorAll('button,input,select,summary')].filter(v).filter(e => { const r = e.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; }).map(e => e.textContent.slice(0, 20) || e.id);
  const ring = document.querySelector('.ring'), barra = document.querySelector('.barra');
  return { ancho: document.documentElement.scrollWidth - innerWidth, chicos, cortadas, sinFoco: [...document.querySelectorAll('div[data-a]:not(.sheet)')].filter(e => v(e) && e.tabIndex < 0).length,
    cabe: !ring || !barra || ring.getBoundingClientRect().bottom <= barra.getBoundingClientRect().top + 1 }; }"""
errores = []
with sync_playwright() as p:
    b = p.chromium.launch()
    def nueva(w, h):
        c = b.new_context(bypass_csp=True, viewport={'width': w, 'height': h}); g = c.new_page(); g.on('pageerror', lambda e: errores.append(str(e)))
        g.on('dialog', lambda d: (errores.append('ventana del navegador: ' + d.message), d.dismiss())); g.goto(base + '/?red=local&rapido=1&cid=yo'); return c, g
    def revisa(g, donde, apaisado):
        g.wait_for_timeout(120); m = g.evaluate(MIDE)
        assert m['ancho'] <= 0 and not m['chicos'] and not m['cortadas'] and not m['sinFoco'], (donde, m)
        if apaisado: assert m['cabe'], (donde, 'el tablero no cabe entero')
    for w, h in TAM:
        ap = w > h; c, g = nueva(w, h); revisa(g, (w, 'inicio'), ap); g.fill('#i-nombre', 'Andrés'); g.click('[data-a=solo]'); g.wait_for_selector('#n-bots'); revisa(g, (w, 'sala'), ap)
        g.click('[data-a=iniciar]'); g.wait_for_selector('.tabs')
        for t in ('tablero', 'mercado', 'mesa', 'equipo', 'rivales', 'registro'): g.evaluate(f"LJ.ui.A.tab='{t}';LJ.ui.render();scrollTo(0,0)"); revisa(g, (w, t), ap)
        c.close(); c, g = nueva(w, h); g.click('[data-a=abrirEditor]'); revisa(g, (w, 'editor'), ap); assert g.evaluate("Math.min(...[...document.querySelectorAll('.ed-ctl select')].map(e=>e.offsetWidth))") >= 100, (w, 'filtros aplastados')
        g.click('.ed-it'); revisa(g, (w, 'editor/hoja'), ap); assert g.evaluate("(()=>{const a=document.querySelector('.ed-prev .carta').getBoundingClientRect(),f=document.querySelector('.ed-form').getBoundingClientRect();return a.right<=f.left+1||a.bottom<=f.top+1})()"), (w, 'la carta pisa el formulario')
        c.close(); c, g = nueva(w, h); g.click('[data-a=demo]'); g.wait_for_function("LJ.ui.A.E&&LJ.ui.A.E.partido", timeout=30000)
        for t in ('partido', 'liga', 'mesa', 'equipo', 'rivales'): g.evaluate(f"LJ.ui.A.tab='{t}';LJ.ui.render();scrollTo(0,0)"); revisa(g, (w, 'liga/' + t), ap)
        c.close()
    # teclado: jugar sin ratón, con el nombre pedido en una ventana propia
    c, g = nueva(1920, 1080); K = g.keyboard; act = lambda: g.evaluate("document.activeElement.dataset.a||document.activeElement.id||document.activeElement.tagName")
    K.press('ArrowDown'); assert act() == 'solo', act()
    K.press('Enter'); g.wait_for_selector('.dlg'); assert act() == 'dlg-in'; K.press('Escape'); assert not g.query_selector('.dlg') and act() == 'solo'
    K.press('Enter'); K.type('Dani'); K.press('Enter'); g.wait_for_selector('#n-bots'); g.focus('[data-a=iniciar]'); K.press('Enter'); g.wait_for_selector('.tabs')
    g.wait_for_function("LJ.ui.A.E.turno.j===LJ.ui.A.yo", timeout=30000)
    g.focus('[data-t=tablero]'); K.press('Enter'); assert act() == 'tab', 'el foco sobrevive al repintado'
    g.evaluate("LJ.ui.render()"); assert g.evaluate("document.activeElement.dataset.t") == 'tablero'
    vistos = set()
    for _ in range(14): K.press('ArrowDown'); vistos.add(act())
    assert 'verCasilla' in vistos and 'tirar' in vistos, vistos
    g.focus('.sq[data-i="3"]'); K.press('Enter'); g.wait_for_selector('.h-juego'); assert g.evaluate("document.querySelector('.h-juego').contains(document.activeElement)")
    for _ in range(6): K.press('Tab'); assert g.evaluate("document.querySelector('.h-juego').contains(document.activeElement)"), 'el tabulador no sale de la ventana'
    g.evaluate("LJ.ui.render()"); assert g.evaluate("document.querySelector('.h-juego').contains(document.activeElement)")
    K.press('Escape'); assert not g.query_selector('.sheet') and g.evaluate("document.activeElement.dataset.i") == '3', 'el foco vuelve a la casilla'
    n = g.evaluate("LJ.ui.A.E.dados.seq"); g.focus('.barra .pri'); K.press('Enter'); g.wait_for_function(f"LJ.ui.A.E.dados.seq>{n}")
    assert g.evaluate("!!document.activeElement.closest('.barra')"), 'tras tirar, el foco pasa a la siguiente acción'
    K.press('Escape'); c.close()
    # vender pide confirmación (se coloca un futbolista en el estado del anfitrión)
    c, g = nueva(360, 740); g.fill('#i-nombre', 'Ana'); g.click('[data-a=solo]'); g.wait_for_selector('#n-bots'); g.click('[data-a=iniciar]'); g.wait_for_function("LJ.ui.A.E.turno&&LJ.ui.A.E.turno.j===LJ.ui.A.yo", timeout=30000)
    ident = g.evaluate("""() => { const A=LJ.ui.A, e=A.host.e, p=e.jugadores.find(x=>x.id===A.yo); const id=e.mercado[0][0]; const s=p.slots.find(x=>x.pos===LJ.motor.carta(id).pos); s.carta=id; e.mercado[0].splice(0,1); A.E=LJ.motor.vistaPublica(e); A.hoja={t:'carta',id}; LJ.ui.render(); return id; }""")
    tiene = lambda: g.evaluate("(id) => LJ.motor.cartasDe(LJ.ui.A.E.jugadores.find(x=>x.id===LJ.ui.A.yo)).includes(id)", ident)
    g.click('[data-a=pedirVenta]'); g.click('#dlg-no'); assert tiene(), 'cancelar no vende'
    g.click('[data-a=pedirVenta]'); g.click('#dlg-ok'); g.wait_for_timeout(200); assert not tiene(), 'confirmar vende'
    c.close(); b.close()
assert not errores, errores[:5]
print('OK interfaz: 6 resoluciones, teclado, foco, ventanas propias y confirmación de venta')
