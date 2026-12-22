"""Simulación de la fase 2 con capturas de UX (móvil y mesa). Uso: python3 tests/shots_fase2.py http://localhost:8765 /tmp/f2"""
import sys, time, os
from playwright.sync_api import sync_playwright
base = sys.argv[1]; out = sys.argv[2]; os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2).new_page()
    pg.on('dialog', lambda d: d.accept('Andrés'))
    pg.goto(base + '/?red=local&rapido=1&cid=yo'); pg.fill('#i-nombre', 'Andrés'); pg.click('[data-a=solo]'); pg.wait_for_selector('#n-bots')
    pg.click('[data-a=iniciar]'); pg.wait_for_selector('.tabs')
    ACC = """() => { const A=LJ.ui.A, Mo=LJ.motor, E=A.E; if(!E||(E.fase!=='fichajes'&&E.fase!=='extra')||!E.turno||E.turno.j!==A.yo) return null; const t=E.turno, p=E.jugadores.find(x=>x.id===A.yo);
      if(t.pendiente){ if(t.pendiente.tipo==='fila'){document.querySelector('[data-a=fila]').click();return 'fila';}
        if(t.pendiente.tipo==='clausulazo'){ const c=Mo.candidatosClausulazo(E,p); if(c.length&&Math.random()<.6){LJ.ui.ACC.clausulazo({j:c[0].j,id:c[0].carta});return 'clausulazo';} document.querySelector('[data-a=renunciar]').click();return 'renunciar';}
        if(t.pendiente.tipo==='deuda'){ const l=Mo.cartasDe(p); LJ.ui.ACC.vender({id:l[0]}); return 'vender'; } }
      if(t.paso==='tirar'){ document.querySelector('[data-a=tirar]').click(); return 'tirar'; }
      const f=Mo.fichajesPosibles(E,p); if(f.length&&Math.random()<.8){ A.tab='mercado'; LJ.ui.render(); const b=document.querySelector('[data-a=fichar][data-id="'+f[0]+'"]'); if(b){b.click();return 'fichar';} }
      document.querySelector('[data-a=terminar]').click(); return 'terminar'; }"""
    F = lambda: pg.evaluate('LJ.ui.A.E.fase')
    t0 = time.time()
    while time.time() - t0 < 120 and F() == 'fichajes':
        pg.evaluate(ACC); pg.wait_for_timeout(15)
    pg.wait_for_selector('text=Jornada 1 de', timeout=8000); pg.wait_for_timeout(600)
    hide = "document.head.insertAdjacentHTML('beforeend','<style id=nohide>.dado-ov,.ov,[class*=overlay]{display:none!important}</style>')"
    pg.evaluate(hide); n = [0]
    def shot(nombre):
        n[0] += 1; pg.evaluate('window.scrollTo(0,0)'); pg.screenshot(path=f'{out}/{n[0]:02d}_{nombre}.png')
    pg.evaluate("LJ.ui.A.tab=null; LJ.ui.render()"); shot('inicio_jornada')
    pasos = {}; t1 = time.time()
    while time.time() - t1 < 400 and F() != 'final':
        paso = pg.evaluate("(()=>{const pt=LJ.ui.A.E.partido; return pt? (pt.paso==='mas90'?'mas90':(pt.jug&&pt.jug.paso)||''):'-'})()")
        for sel in ('[data-a=dado]', '[data-a=var][data-u="0"]', '[data-a=listo]'):
            if pg.locator('.barra ' + sel).count():
                if sel == '[data-a=dado]' and paso not in pasos and len(pasos) < 9:
                    pasos[paso] = 1; pg.wait_for_timeout(3500); shot('partido_paso_' + (paso or 'x'))
                pg.locator('.barra ' + sel).first.click(); break
        else:
            if F() == 'extra':
                if 'extra' not in pasos: pasos['extra'] = 1; pg.evaluate("LJ.ui.A.tab='mercado'; LJ.ui.render()"); shot('fichajes_extra')
                pg.evaluate(ACC)
        pg.wait_for_timeout(10)
    pg.wait_for_timeout(1500)
    for tab in ('liga', 'partido'):
        pg.evaluate(f"LJ.ui.A.tab='{tab}'; LJ.ui.render()"); pg.wait_for_timeout(300); shot('final_' + tab)
    pg.set_viewport_size({'width': 1600, 'height': 900}); pg.evaluate("LJ.ui.A.tab='mesa'; LJ.ui.render()"); pg.wait_for_timeout(400); shot('final_mesa')
    print('fase', F(), 'capturas', n[0]); b.close()
