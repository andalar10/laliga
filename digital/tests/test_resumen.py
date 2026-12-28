"""Final del partido (resumen con goles y «Seguir»), contador de tiradas, calendario pulsable, estadísticas y duración de la liga. Uso: python3 tests/test_resumen.py http://localhost:8765 [carpeta_capturas]"""
import os, sys
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
out = sys.argv[2] if len(sys.argv) > 2 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errores = []
# La IA juega hasta que las personas llegan a preparar la alineación
AVANZA = """() => { const H=LJ.ui.A.host, e=H.e, Mo=LJ.motor; clearTimeout(H.timerBot); H.timerBot=1; const per=e.jugadores.filter(p=>!p.bot); let n=0;
  while (n++<30000 && !(e.fase==='jornadas' && e.partido && Mo.pendientesPartido(e).some(x=>per.some(p=>p.id===x.eq)))) { per.forEach(p=>{p.bot=e.fase!=='jornadas'}); const a=LJ.bots.decidir(e); per.forEach(p=>{p.bot=false}); const r=Mo.aplicar(e,a); if(!r.ok) throw new Error(r.error); }
  e.jugadores.forEach(p=>{delete p.robada}); H.timerBot=null; H.publicar(); }"""
# Última jugada del partido: penalti en contra ya dentro, con goles, un VAR y un expulsado apuntados antes
ULTIMA = """(vs) => { const H=LJ.ui.A.host, e=H.e, Mo=LJ.motor; clearTimeout(H.timerBot); H.timerBot=1; const pt=e.partido; pt.listos=[]; [pt.l,pt.v].forEach(j=>{ const p=Mo.jug(e,j); if(p){p.mano=[]; if(!pt.listos.includes(j)) Mo.aplicar(e,{t:'listo',j})} else pt.listos.push(j)});
  const yo=vs, ri=pt.l===yo?pt.v:pt.l; const dl=LJ.mazo.idsJ.find(i=>Mo.carta(i).pos==='DEL'), df=LJ.mazo.idsJ.find(i=>Mo.carta(i).pos==='DEF'); (pt.al[yo]||[]).forEach(s=>{if(s.pos==='POR')s.carta=null}); (pt.al[ri]||[]).forEach(s=>{if(s.pos==='POR')s.carta=null});
  pt.goles=[{eq:yo,tipo:'tp',nm:'Robert Lewandowski',as:{nm:'Pedri'}},{eq:yo,tipo:'ld',nm:'Raphinha',as:null},{eq:ri,tipo:'co',nm:'un delantero',as:null},{eq:yo,tipo:'tp',nm:'Lamine Yamal',as:null,anulado:true},{eq:ri,tipo:'gp',nm:Mo.carta(df).name,as:null},{eq:yo,tipo:'gol90'}]; pt.marcador[yo]=3; pt.marcador[ri]=2; pt.exp[ri]=[dl];
  pt.paso='jugada'; pt.ronda=2; pt.k=1; pt.jug={eq:yo,linea:'DEL',paso:'extra',quien:yo,slot:null,carta:null,cara:'PF',pasos:0,tipo:'pf',nm:'Robert Lewandowski',gol:null,salva:null}; Math.r0=Math.r0||Math.random; Math.random=()=>.99; LJ.ui.A.congela=0; LJ.ui.A.radioHasta=0; H.publicar(); return Mo.carta(dl).name; }"""
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(bypass_csp=True)
    def nueva(cid, w, h, q=''):
        g = c.new_page(); g.set_viewport_size({'width': w, 'height': h}); g.on('pageerror', lambda e: errores.append(cid + ': ' + str(e))); g.goto(f'{base}/?red=local&cid={cid}{q}'); return g
    sinscroll = lambda g: g.evaluate('document.documentElement.scrollWidth<=innerWidth')
    # 1. jugando contra la máquina, a velocidad real
    m = nueva('yo', 360, 740); m.fill('#i-nombre', 'Andrés'); m.click('[data-a=solo]'); m.wait_for_selector('#n-bots'); m.click('[data-a=iniciar]'); m.wait_for_selector('.tabs'); m.evaluate(AVANZA); m.wait_for_selector('.dado-ov', state='detached')
    rojo = m.evaluate(ULTIMA, 'yo'); m.evaluate("LJ.ui.ACC.tab({t:'liga'})"); n = m.evaluate('LJ.ui.A.E.liga.res.length'); m.evaluate("LJ.ui.ACC.dado()"); assert m.evaluate('LJ.ui.A.E.partido.paso') == 'fin'
    m.evaluate("LJ.ui.A.frz=0"); m.wait_for_selector('.fin-p'); assert m.evaluate('LJ.ui.A.tab') == 'partido'
    assert m.is_disabled('.barra [data-a=listo]'), 'al principio no se puede saltar de un toque'; m.wait_for_function("(b=>b&&!b.disabled)(document.querySelector('.barra [data-a=listo]'))", timeout=15000); m.wait_for_selector('.dado-ov', state='detached')
    t = m.inner_text('.fin-p'); print(t.replace('\n', ' | '))
    for x in ('Gana Andrés', 'Robert Lewandowski', 'asistencia de Pedri', 'de libre directo', 'Un delantero', 'de córner', 'anulado por el VAR', 'en propia puerta', "Gol +90'", 'de penalti', rojo, 'Última jugada'): assert x in t, (x, t)
    assert m.evaluate("[...document.querySelectorAll('.mpart-score b')].map(e=>+e.textContent).sort().join()") == '2,4' and 'Final del partido' in m.inner_text('.marc')
    m.wait_for_timeout(6000); assert m.locator('.fin-p').count() == 1 and m.evaluate('LJ.ui.A.E.liga.res.length') == n + 1, 'espera lo que haga falta y cuenta una vez'
    for nom, w, h in (('movil', 360, 740), ('tableta', 820, 1180), ('pc', 1366, 768), ('tv', 1920, 1080)):
        m.set_viewport_size({'width': w, 'height': h}); m.wait_for_timeout(150); assert sinscroll(m), nom; m.evaluate('scrollTo(0,0)'); m.screenshot(path=f'{out}/fin_{nom}.png')
        r = m.locator('.barra [data-a=listo]').bounding_box(); assert r['y'] + r['height'] <= h and r['height'] >= 44, nom
    m.set_viewport_size({'width': 360, 'height': 740}); m.evaluate("Math.random=Math.r0"); m.click('.barra [data-a=listo]'); assert m.locator('.fin-p').count() == 0 and m.evaluate("(LJ.ui.A.E.partido||{}).paso") != 'fin'
    # fichajes entre jornadas: tirada 0/2, 1/2, 2/2 en vez de la vuelta
    m.evaluate("""()=>{const H=LJ.ui.A.host,e=H.e,Mo=LJ.motor;clearTimeout(H.timerBot);H.timerBot=1;const yo=Mo.jug(e,'yo');let n=0;while(n++<9000&&e.fase!=='extra'){yo.bot=true;const a=LJ.bots.decidir(e);yo.bot=false;Mo.aplicar(e,a)}
      while(e.turno.j!=='yo')Mo.aplicar(e,LJ.bots.decidir(e));e.jugadores.forEach(p=>{delete p.robada});H.publicar();LJ.ui.ACC.tab({t:'mesa'})}"""); vistos = []
    cab = lambda: m.inner_text('.top .tit'); fila = lambda: m.evaluate("(r=>r.cells[3].textContent)(document.querySelector('.score tr:nth-child(2)'))")
    paso = "(t)=>{const H=LJ.ui.A.host,e=H.e,Mo=LJ.motor;const yo=Mo.jug(e,'yo');const fin=()=>t==='tirar'?e.turno.paso!=='tirar':e.turno.j==='yo'&&e.turno.paso==='tirar'||e.fase!=='extra';let n=0;do{yo.bot=true;const a=LJ.bots.decidir(e);yo.bot=false;const r=Mo.aplicar(e,a);if(!r.ok)throw new Error(r.error)}while(!fin()&&n++<500);H.timerBot=1;e.jugadores.forEach(p=>{delete p.robada});H.publicar()}"
    for i, tt in enumerate(('', 'tirar', 'sig', 'tirar')):
        if tt: m.evaluate(paso, tt)
        assert f'tirada {(i + 1) // 2}/2' in cab() and 'vuelta' not in cab() and fila() == f'{(i + 1) // 2}/2', (i, cab(), fila()); vistos.append(fila())
        if i == 1: m.wait_for_selector('.dado-ov', state='detached'); m.screenshot(path=f'{out}/tirada_movil.png', full_page=True)
    print(vistos)
    # calendario: cada partido jugado abre su resumen, también los de las máquinas
    m.evaluate("LJ.ui.ACC.tab({t:'liga'})"); m.evaluate("document.querySelectorAll('main details').forEach(d=>d.open=true)"); assert m.locator('button.part').count() == m.evaluate('LJ.ui.A.E.liga.res.length')
    for i in range(min(3, m.locator('button.part').count())): m.locator('button.part').nth(i).click(); m.wait_for_selector('.sheet .fin-p'); assert 'Última jugada' not in m.inner_text('.sheet'); m.click('.sheet [data-a=cerrar]')
    # final de la liga: campeón, estadísticas, duración y calendario
    m.evaluate("""()=>{const H=LJ.ui.A.host,e=H.e,Mo=LJ.motor;clearTimeout(H.timerBot);H.timerBot=1;const yo=Mo.jug(e,'yo');let n=0;while(n++<90000&&e.fase!=='final'){yo.bot=true;const a=LJ.bots.decidir(e);yo.bot=false;const r=Mo.aplicar(e,a);if(!r.ok)throw new Error(r.error)}
      e.reloj={ult:Date.now(),fichajes:47*6e4,liga:78*6e4,parcial:false};e.jugadores.forEach(p=>{delete p.robada});H.publicar()}"""); m.wait_for_selector('.stats')
    t = m.inner_text('main'); assert all(x in t for x in ('gana LALIGA', 'Más valiosos', 'Goleadores', 'Más acciones buenas', 'Los peores', 'Duración', '1 h 18 min', '47 min', '2 h 5 min')), t[:900]; assert m.locator('.rank li').count() >= 12
    m.wait_for_selector('.dado-ov', state='detached')
    for nom, w, h in (('movil', 360, 740), ('tableta', 820, 1180), ('tv', 1920, 1080)):
        m.set_viewport_size({'width': w, 'height': h}); m.wait_for_timeout(200); assert sinscroll(m), nom; m.screenshot(path=f'{out}/liga_{nom}.png', full_page=True)
    m.set_viewport_size({'width': 360, 'height': 740}); m.locator('.rank button').first.click(); m.wait_for_selector('.sheet .carta'); m.keyboard.press('Escape'); m.evaluate("document.querySelectorAll('main details').forEach(d=>d.open=true)")
    m.locator('button.part').last.click(); m.wait_for_selector('.sheet .fin-p'); m.wait_for_timeout(400); m.screenshot(path=f'{out}/partido_pulsado.png'); m.close()
    # 2. dos personas y una tele: cada una sigue cuando quiere y la tele puede seguir por todos
    t = nueva('tele', 1920, 1080, '&rapido=1'); t.click('[data-a=crear]'); cod = t.inner_text('.codigo').strip(); js = []
    for cid, nom in (('a1', 'Dani'), ('b1', 'Ling')):
        j = nueva(cid, 390, 844, '&rapido=1'); j.fill('#i-nombre', nom); j.fill('#i-codigo', cod); j.click('[data-a=unirse]'); j.wait_for_function('LJ.ui.A.E'); js.append(j)
    t.wait_for_function('LJ.ui.A.E.jugadores.length===2'); t.evaluate("LJ.ui.A.host.e.opciones.relleno='no'"); t.click('[data-a=iniciar]'); t.evaluate(AVANZA); t.evaluate(ULTIMA, 'a1'); t.evaluate("LJ.motor.aplicar(LJ.ui.A.host.e,{t:'dado',j:'a1'});LJ.ui.A.host.publicar()")
    for g in [t] + js: g.wait_for_selector('.fin-p'); assert sinscroll(g)
    t.wait_for_selector('.dado-ov', state='detached'); t.screenshot(path=f'{out}/fin_tele.png'); assert 'Dani y Ling' in t.inner_text('.barra') or 'Ling y Dani' in t.inner_text('.barra')
    js[0].click('.barra [data-a=listo]'); js[0].wait_for_function("/siga Ling/.test(document.querySelector('.barra').innerText)"); assert js[1].locator('.barra [data-a=listo]').count() == 1 and js[1].locator('.fin-p').count() == 1, 'Ling sigue viendo el resumen'
    t.click('.barra [data-a=listo]'); js[1].wait_for_selector('.fin-p', state='detached'); assert t.locator('.fin-p').count() == 0 and t.evaluate('LJ.ui.A.E.liga.res.length') >= 1
    b.close()
assert not errores, errores
print('OK resumen del partido y tiradas')
