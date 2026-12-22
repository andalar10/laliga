"""Prueba de interfaz con navegador real: 1 mesa + 3 jugadores (pestañas del mismo navegador, transporte local).
Uso: python3 tests/test_ui.py http://localhost:8765  [carpeta_capturas]"""
import sys, re, time
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
out = sys.argv[2] if len(sys.argv) > 2 else '/tmp/shots'
import os; os.makedirs(out, exist_ok=True)
errores = []
def vigila(pg, nombre):
    pg.on('pageerror', lambda e: errores.append(f'{nombre}: {e}'))
    pg.on('console', lambda m: errores.append(f'{nombre}: {m.text}') if m.type == 'error' else None)
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(bypass_csp=True, viewport={'width': 1440, 'height': 900})
    host = ctx.new_page(); vigila(host, 'mesa')
    host.goto(base + '/?red=local&cid=mesa'); host.click('[data-a=crear]')
    host.wait_for_selector('.codigo'); codigo = host.inner_text('.codigo').strip()
    print('código de sala:', codigo)
    jug = []
    for i, n in enumerate(['Ana', 'Beto', 'Carla']):
        pg = ctx.new_page(); pg.set_viewport_size({'width': 390, 'height': 844}); vigila(pg, n)
        pg.goto(base + '/?red=local&cid=' + n.lower()); pg.fill('#i-nombre', n); pg.fill('#i-codigo', codigo); pg.click('[data-a=unirse]')
        pg.wait_for_selector('text=Esperando a que la mesa empiece'); jug.append(pg)
    host.wait_for_function("document.querySelectorAll('.codigo ~ .card-box .dot').length>=3", timeout=8000)
    assert 'Ana' in host.inner_text('body') and 'Carla' in host.inner_text('body')
    host.screenshot(path=f'{out}/1_lobby_mesa.png'); jug[0].screenshot(path=f'{out}/1_lobby_movil.png')
    host.click('button[data-v=elegir]'); jug[0].wait_for_selector('select[data-change=tactica]')
    jug[2].click('button.swatch[data-c="5"]'); host.wait_for_function("LJ.ui.A.E.jugadores[2].color===5", timeout=8000)
    jug[0].select_option('select[data-change=tactica]', 'tiki-taka'); jug[1].select_option('select[data-change=tactica]', 'tiki-taka')
    host.wait_for_function("LJ.ui.A.E.jugadores.filter(p=>p.formacion==='tiki-taka').length===2", timeout=8000)
    host.click('button:has-text("2 dados")'); host.wait_for_selector('button.on:has-text("2 dados")')
    host.click('[data-a=iniciar]'); host.wait_for_selector('.tabs')
    for pg in jug: pg.wait_for_selector('.tabs')
    print('partida iniciada; sistemas:', host.evaluate("LJ.ui.A.E.jugadores.map(p=>p.formacion)"))
    assert host.evaluate("LJ.ui.A.E.jugadores.filter(p=>p.formacion==='tiki-taka').length")==2, 'dos jugadores con el mismo sistema'
    jug[0].evaluate("()=>{LJ.ui.A.tab='equipo';LJ.ui.render()}"); jug[0].screenshot(path=f'{out}/7_equipo_tiki.png')
    ACC = """() => { const A=LJ.ui.A, Mo=LJ.motor, E=A.E; if(!E||E.fase!=='fichajes'||!E.turno||E.turno.j!==A.yo) return null; const t=E.turno, p=E.jugadores.find(x=>x.id===A.yo);
      if(t.pendiente){ if(t.pendiente.tipo==='fila'){document.querySelector('[data-a=fila]').click();return 'fila';}
        if(t.pendiente.tipo==='clausulazo'){ const c=Mo.candidatosClausulazo(E,p); if(c.length&&Math.random()<.6){LJ.ui.ACC.clausulazo({j:c[0].j,id:c[0].carta});return 'clausulazo';} document.querySelector('[data-a=renunciar]').click();return 'renunciar';}
        if(t.pendiente.tipo==='deuda'){ const l=Mo.cartasDe(p); LJ.ui.ACC.vender({id:l[0]}); return 'vender'; } }
      if(t.paso==='tirar'){ document.querySelector('[data-a=tirar]').click(); return 'tirar'; }
      const f=Mo.fichajesPosibles(E,p); if(f.length&&Math.random()<.8){ A.tab='mercado'; LJ.ui.render(); const b=document.querySelector('[data-a=fichar][data-id="'+f[0]+'"]'); if(b){b.click();return 'fichar';} }
      document.querySelector('[data-a=terminar]').click(); return 'terminar'; }"""
    n = 0; vistos = set(); inicio = time.time(); capt = {}
    while n < 4000 and time.time() - inicio < 150:
        fin = False
        for pg in jug:
            r = pg.evaluate(ACC)
            if r: vistos.add(r); n += 1; time.sleep(0.02)
            if n in (6, 40) and n not in capt:
                capt[n] = 1
                for k, q in zip('abc', jug): pass
        if host.evaluate("LJ.ui.A.E.fase") != 'fichajes': fin = True
        if fin: break
        if n == 14 and 'a' not in capt:
            capt['a'] = 1; host.wait_for_timeout(3000)
            jug[0].evaluate("()=>{LJ.ui.A.tab='tablero';LJ.ui.render()}"); jug[0].screenshot(path=f'{out}/2_tablero_movil.png')
            jug[1].evaluate("()=>{LJ.ui.A.tab='mercado';LJ.ui.render()}"); jug[1].screenshot(path=f'{out}/3_mercado_movil.png')
            jug[2].evaluate("()=>{LJ.ui.A.tab='equipo';LJ.ui.render()}"); jug[2].screenshot(path=f'{out}/4_equipo_movil.png')
            host.screenshot(path=f'{out}/5_mesa.png')
    print('acciones ejecutadas:', n, '· tipos:', sorted(vistos))
    host.wait_for_function("LJ.ui.A.E.fase!=='fichajes'", timeout=20000); host.wait_for_timeout(2800)
    host.screenshot(path=f'{out}/6_fin_mesa.png'); jug[0].screenshot(path=f'{out}/6_fin_movil.png')
    # coherencia: todos ven la misma versión del estado
    vs = [pg.evaluate('LJ.ui.A.E.v') for pg in jug] + [host.evaluate('LJ.ui.A.E.v')]
    print('versiones de estado:', vs); assert len(set(vs)) == 1, 'dispositivos desincronizados'
    # privacidad: ningún cliente recibe la mano de otro
    priv = jug[0].evaluate("()=>JSON.stringify(LJ.ui.A.E).includes('\"mano\"')"); assert not priv
    b.close()
if errores: print('ERRORES:', *errores[:10], sep='\n  '); sys.exit(1)
print('OK: la interfaz completó la fase 1 con mesa + 3 móviles, sin errores de consola')
