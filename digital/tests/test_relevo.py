"""Crear la partida en el móvil y pasar la mesa a otra pantalla. Uso: python3 tests/test_relevo.py http://localhost:8765 [carpeta_capturas]"""
import os, sys
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
out = sys.argv[2] if len(sys.argv) > 2 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errores = []
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(bypass_csp=True)
    def nueva(cid, w=390, h=844, q=''):
        g = c.new_page(); g.set_viewport_size({'width': w, 'height': h}); g.on('pageerror', lambda e: errores.append(cid + ': ' + str(e))); g.goto(f'{base}/?red=local&cid={cid}{q}'); return g
    sinscroll = lambda g: g.evaluate('document.documentElement.scrollWidth<=innerWidth')
    def crea(m, nombre='Andres'):
        m.fill('#i-nombre', nombre); m.click('[data-a=crearJugar]'); m.wait_for_selector('.sala-qr .qr'); assert m.evaluate('LJ.ui.A.rol') == 'host' and m.evaluate('LJ.ui.A.yo') == m.evaluate('LJ.ui.A.cid'); return m.inner_text('.codigo').strip()
    def une(j, cod, n): j.fill('#i-nombre', n); j.fill('#i-codigo', cod); j.click('[data-a=unirse]'); j.wait_for_function('LJ.ui.A.E')
    def mira(t, cod): t.fill('#i-codigo2', cod); t.click('[data-a=vermesa]'); t.wait_for_function('LJ.ui.A.E&&LJ.ui.A.numPant')
    def acepta(m, t):
        m.wait_for_selector('#dlg-ok'); assert t.evaluate('LJ.ui.A.numPant') in m.inner_text('.dlg h2'), 'el mismo número en las dos pantallas'; m.click('#dlg-ok')
        t.wait_for_function("LJ.ui.A.rol==='host'"); m.wait_for_function("LJ.ui.A.rol==='jugador'&&LJ.ui.A.E&&LJ.ui.A.cli.dentro")
    # 1. a mitad de partida
    m = nueva('movil'); m.screenshot(path=f'{out}/rel_inicio.png'); cod = crea(m); assert sinscroll(m); m.screenshot(path=f'{out}/rel_sala.png', full_page=True)
    j = nueva('otro'); une(j, cod, 'Ling'); m.wait_for_function('LJ.ui.A.E.jugadores.length===2'); assert m.locator('.sala-qr').count() == 1
    m.click('[data-a=iniciar]'); j.wait_for_function("LJ.ui.A.E.fase==='fichajes'")
    m.evaluate("()=>{const h=LJ.ui.A.host;h.e.jugadores.forEach(p=>{p.mano.push(h.e.accionMazo.pop())});h.publicar(true)}"); j.wait_for_function('LJ.ui.A.P.mano.length===1'); antes = m.evaluate('JSON.stringify([LJ.ui.A.host.e.jugadores,LJ.ui.A.host.e.pilas,LJ.ui.A.host.e.turno])'); manos = [g.evaluate('LJ.ui.A.P.mano.join()') for g in (m, j)]; cli = j.evaluate("window.__cli=LJ.ui.A.cli,LJ.ui.A.cli.mesa")
    m.evaluate("LJ.ui.ACC.tab({t:'mesa'})"); assert m.evaluate("(()=>{const b=document.querySelector('[data-a=conectarTele]').getBoundingClientRect();return [...document.querySelectorAll('main .card-box')].every(x=>x.getBoundingClientRect().bottom<=b.top)})()"), 'pasar la mesa, al final del todo'; m.locator('[data-a=conectarTele]').scroll_into_view_if_needed(); m.screenshot(path=f'{out}/rel_abajo.png'); m.click('[data-a=conectarTele]'); m.click('#dlg-ok')
    t = nueva('tele', 1920, 1080); mira(t, cod); m.wait_for_selector('#dlg-no'); t.screenshot(path=f'{out}/rel_tele_pide.png'); m.screenshot(path=f'{out}/rel_movil_pregunta.png'); assert sinscroll(t) and sinscroll(m)
    # «solo mirar»: no cambia nada y no insiste sola; se puede volver a pedir
    m.click('#dlg-no'); m.wait_for_timeout(3000); assert m.locator('.dlg').count() == 0 and t.evaluate('LJ.ui.A.rol') == 'mesa' and m.evaluate('LJ.ui.A.rol') == 'host'
    # un intruso sin permiso no consigue la partida, ni imitando el número con otra clave
    t.click('[data-a=pedirMesa]'); acepta(m, t); m.wait_for_timeout(600)
    assert t.evaluate('JSON.stringify([LJ.ui.A.host.e.jugadores,LJ.ui.A.host.e.pilas,LJ.ui.A.host.e.turno])') == antes, 'la partida llega entera'
    assert [g.evaluate('LJ.ui.A.P.mano.join()') for g in (m, j)] == manos and t.evaluate('LJ.ui.A.yo') is None and t.evaluate("LJ.ui.A.host.e.hostId") == 'tele'
    assert m.evaluate("(c)=>localStorage['lj_host_'+c]", cod) and t.evaluate('LJ.ui.A.E.codigo') == cod  # mismo navegador de prueba: el guardado es el de la tele
    assert j.evaluate('LJ.ui.A.cli===window.__cli&&LJ.ui.A.vivo') and j.evaluate('LJ.ui.A.cli.mesa') == cli, 'los demás ni se reconectan'
    t.wait_for_timeout(3300); t.screenshot(path=f'{out}/rel_tele_mesa.png'); assert t.locator('.aviso').count() == 0
    # los dos móviles siguen jugando, ahora contra la tele
    for _ in range(4):
        n = t.evaluate('LJ.ui.A.E.v'); q = t.evaluate('LJ.ui.A.E.turno.j'); g = m if q == 'movil' else j
        g.evaluate("()=>{const A=LJ.ui.A,t=A.E.turno;if(t.pendiente)A.cli.enviar(t.pendiente.tipo==='fila'?{t:'elegir_fila',fila:0}:{t:'renunciar'});else A.cli.enviar({t:t.paso==='tirar'?'tirar':'terminar'})}"); t.wait_for_function('(n)=>LJ.ui.A.E.v>n', arg=n)
        for x in (m, j): x.wait_for_function('(v)=>LJ.ui.A.E.v>=v', arg=t.evaluate('LJ.ui.A.E.v'))
    # móvil cerrado: la partida sigue en la tele; al volver, entra en su sitio
    m.close(); assert j.evaluate('LJ.ui.A.vivo'); m = nueva('movil'); m.click(f'[data-a=reanudar][data-c={cod}]'); m.wait_for_function("LJ.ui.A.cli&&LJ.ui.A.cli.dentro&&LJ.ui.A.E"); assert m.evaluate('LJ.ui.A.rol') == 'jugador'
    # recargar la tele: continúa siendo la mesa
    t.goto(f'{base}/?red=local&cid=tele'); t.click(f'[data-a=reanudar][data-c={cod}]'); t.wait_for_function("LJ.ui.A.host&&LJ.ui.A.host.g===1"); [x.close() for x in (m, j, t)]
    # 2. en la sala, desde la que abre ?tele
    m = nueva('movil2'); cod = crea(m); m.evaluate("localStorage.removeItem('lj_sesion')"); t = nueva('tele2', 1920, 1080, '&tele'); t.wait_for_selector('#i-codigo3', timeout=9000); t.screenshot(path=f'{out}/rel_tele_sala.png'); t.fill('#i-codigo3', cod); t.click('[data-a=traer]'); acepta(m, t)
    assert t.evaluate('LJ.ui.A.E.codigo') == cod; m.wait_for_selector('text=Esperando a que la mesa empiece'); t.click('[data-a=optBots][data-n="1"]'); t.click('[data-a=iniciar]'); m.wait_for_function("LJ.ui.A.E.fase==='fichajes'"); [x.close() for x in (m, t)]
    # 3. la pantalla se apaga justo al aceptar: la partida sigue en el móvil
    m = nueva('movil3'); cod = crea(m); m.click('[data-a=optBots][data-n="1"]'); m.click('[data-a=iniciar]'); m.wait_for_function("LJ.ui.A.E.fase==='fichajes'"); t = nueva('tele3', 1280, 720); mira(t, cod); m.wait_for_selector('#dlg-ok'); t.close(); m.click('#dlg-ok'); m.wait_for_timeout(1000); assert m.evaluate('LJ.ui.A.host.pausa'); m.wait_for_function("LJ.ui.A.host&&!LJ.ui.A.host.pausa", timeout=20000); v = m.evaluate('LJ.ui.A.E.v')
    m.wait_for_timeout(300); assert m.evaluate('LJ.ui.A.rol') == 'host' and 'sigue aquí' in m.inner_text('#toast')
    # 4. impostor: mismo número con otra clave no llega a preguntar; quien no ha sido aceptado no puede leer la cesión
    r = m.evaluate("""async()=>{const C=LJ.cripto,h=LJ.ui.A.host;const a=await C.pareja('ECDH');const n=await C.numero(a.pub);const o=C.numero;let veces=0;const d=document.querySelector('#capas');h.recibir({k:'pantalla',x:a.pub,n:1});await new Promise(f=>setTimeout(f,200));const uno=document.querySelectorAll('.dlg').length;document.querySelector('#dlg-no').click();await new Promise(f=>setTimeout(f,100));
      C.numero=async()=>n;const b=await C.pareja('ECDH');h.recibir({k:'pantalla',x:b.pub,n:9});await new Promise(f=>setTimeout(f,200));C.numero=o;return [uno,document.querySelectorAll('.dlg').length]}"""); assert r == [1, 0], r
    # 5. una copia antigua de la mesa se retira al oír a la nueva (dos navegadores no comparten guardado: se simula con su copia)
    m.evaluate("()=>{const h=LJ.ui.A.host;window.__r=0;h.alRelevo=()=>{window.__r++}}")
    m.evaluate("async()=>{const h=LJ.ui.A.host;const f=async(g)=>{const d=JSON.stringify({k:'ping',v:1,g});await h.otraMesa({k:'f',h:h.kf.pub,d,s:await LJ.cripto.firmar(h.kf,d)})};await f(0);window.__a=window.__r;await h.otraMesa({k:'f',h:h.kf.pub,d:JSON.stringify({g:9}),s:'AAAA'});window.__b=window.__r;await f(1)}"); assert m.evaluate('[__a,__b,__r]') == [0, 0, 1]
    b.close()
assert not errores, errores
print('OK relevo de la mesa')
