"""Seguridad de las salas con navegador real: un tercero que conoce el código escucha y envía mensajes por el canal.
Comprueba que no puede leer manos, suplantar a nadie, mandar por las máquinas, falsear el estado, expulsar ni inyectar código.
Uso: python3 tests/test_seguridad.py http://localhost:8765"""
import sys, time
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
errores = []
MAL = 'x"><img src=x onerror="window.PWN=1">'
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context()
    def pagina(q, n):
        g = c.new_page(); g.on('pageerror', lambda e: errores.append(f'{n}: {e}')); g.goto(base + '/?red=local' + q); return g
    h = pagina('&cid=mesa1', 'mesa'); h.click('[data-a=crear]'); h.wait_for_function("()=>LJ.ui.A.host&&LJ.ui.A.host.huella")
    cod = h.evaluate("LJ.ui.A.codigo"); hu = h.evaluate("LJ.ui.A.host.huella"); assert len(cod) == 6 and len(hu) == 20
    x = c.new_page(); x.goto(base + '/manifest.webmanifest')
    x.evaluate("c=>{window.L=[];window.D=()=>L.filter(m=>m.k==='f').map(m=>JSON.parse(m.d));window.bc=new BroadcastChannel('lj-'+c);bc.onmessage=e=>L.push(e.data)}", cod)
    env = lambda m: (x.evaluate("m=>bc.postMessage(m)", m), time.sleep(.35))
    # entrada tecleando el código y con enlace
    a = pagina('&cid=ana1', 'Ana'); a.fill('#i-nombre', 'Ana'); a.fill('#i-codigo', cod); a.click('[data-a=unirse]'); a.wait_for_selector('text=Esperando a que la mesa')
    z = pagina('&cid=beto1#' + cod + '.' + hu, 'Beto'); assert z.input_value('#i-codigo') == cod; z.fill('#i-nombre', 'Beto'); z.click('[data-a=unirse]'); z.wait_for_selector('text=Esperando a que la mesa')
    f = pagina('&cid=caro1#' + cod + '.' + '0' * 20, 'Caro'); f.fill('#i-nombre', 'Caro'); f.click('[data-a=unirse]'); time.sleep(1)
    assert f.evaluate("LJ.ui.A.E") is None, 'con la huella equivocada no se acepta la mesa'; f.close()
    nombres = lambda: h.evaluate("LJ.ui.A.host.e.jugadores.map(p=>p.nombre)"); assert nombres() == ['Ana', 'Beto'], nombres()
    # órdenes falsas
    env({'k': 'accion', 'cid': 'mesa1', 'a': {'t': 'bots', 'n': 3}}); env({'k': 'accion', 'cid': 'ana1', 'c': 'AAAA.AAAA', 'r': 'z'})
    x.evaluate("()=>{const m=L.filter(m=>m.k==='hola'&&m.cid==='ana1').pop();bc.postMessage(m);bc.postMessage({...m,x:L.find(m=>m.cid==='beto1').x})}"); time.sleep(.5)
    assert nombres() == ['Ana', 'Beto'] and a.evaluate("LJ.ui.A.enSala"), 'ni órdenes sin clave ni expulsiones'
    for cid in ['bot1', 'sistema', 'mesa1', 'constructor', MAL]: env({'k': 'hola', 'cid': cid, 'x': x.evaluate("L.find(m=>m.cid==='beto1').x"), 'r': 'q', 'c': 'AAAA.AAAA'})
    assert len(nombres()) == 2
    # un jugador legítimo no puede configurar la partida, y una orden copiada no se repite
    a.evaluate("LJ.ui.A.cli.enviar({t:'bots',n:3})"); a.evaluate("LJ.ui.A.cli.enviar({t:'iniciar'})"); a.evaluate("LJ.ui.A.cli.enviar({t:'nombre',nombre:'Ana B'})"); time.sleep(.5)
    assert nombres() == ['Ana B', 'Beto'] and h.evaluate("LJ.ui.A.host.e.fase") == 'lobby'
    v = h.evaluate("LJ.ui.A.host.e.v"); x.evaluate("()=>L.filter(m=>m.k==='accion'&&m.cid==='ana1').forEach(m=>bc.postMessage(m))"); time.sleep(.5); assert h.evaluate("LJ.ui.A.host.e.v") == v, 'orden repetida'
    # manos cifradas
    h.evaluate("()=>{const H=LJ.ui.A.host;H.aplicar({t:'iniciar',j:'mesa1'});H.e.jugadores[0].mano=['a7'];H.publicar(true)}"); a.wait_for_function("()=>LJ.ui.A.P.mano[0]==='a7'")
    assert x.evaluate("D().filter(d=>d.k==='priv').length>0&&D().filter(d=>d.k==='priv').every(d=>typeof d.c==='string'&&!d.p)"), 'la mano viaja cifrada'
    assert 'a7' not in x.evaluate("JSON.stringify(D().filter(d=>d.k==='estado').pop().e.jugadores)")
    # estado falso: sin firma, con la firma de otro mensaje y con otra clave
    x.evaluate("""async M=>{const e=D().filter(d=>d.k==='estado').pop().e;e.v=1e6;e.opciones.mazo=M;const d=JSON.stringify({k:'estado',e});const m=L.filter(m=>m.k==='f').pop();
      bc.postMessage({k:'estado',e});bc.postMessage({...m,d});const k=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);const b=u=>btoa(String.fromCharCode(...new Uint8Array(u)));
      bc.postMessage({k:'f',d,h:b(await crypto.subtle.exportKey('raw',k.publicKey)),s:b(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},k.privateKey,new TextEncoder().encode(d)))})}""", MAL); time.sleep(.6)
    assert a.evaluate("LJ.ui.A.E.v") < 1e6 and a.evaluate("window.PWN||null") is None
    # aunque la mesa auténtica fuese maliciosa: el estado se limpia al recibirlo
    h.evaluate("M=>{const H=LJ.ui.A.host;H.e.jugadores[1].nombre=M;H.e.log.push({n:9999,tx:M});H.e.jugadores[1].id2=M;H.e.v++;H.publicar(true)}", MAL); time.sleep(.6)
    for t in ['rivales', 'registro', 'tablero']: a.evaluate("t=>{LJ.ui.A.tab=t;LJ.ui.render()}", t); time.sleep(.1)
    assert a.evaluate("LJ.ui.A.E.jugadores[1].id2") == 'x><img src=x onerror=window.PWN=1>'.replace('>', '').replace('<', '') and a.evaluate("window.PWN||null") is None
    # recarga de un móvil y de la mesa: la partida sigue
    a.reload(); a.click('[data-a=reanudar]'); a.wait_for_function("()=>LJ.ui.A.E&&LJ.ui.A.P.mano[0]==='a7'")
    h.reload(); h.evaluate("c=>LJ.red.LS.set('lj_sesion',{codigo:c,rol:'host'})", cod); h.reload(); h.click('[data-a=reanudar]'); h.wait_for_function("()=>LJ.ui.A.host&&LJ.ui.A.host.huella"); assert h.evaluate("LJ.ui.A.host.huella") == hu
    a.evaluate("()=>{const A=LJ.ui.A;A.P={mano:[]};A.cli.hola()}"); a.wait_for_function("()=>LJ.ui.A.P.mano[0]==='a7'")
    # CSP: ni scripts añadidos ni manejadores en línea; y la sesión no se guarda en el dispositivo
    assert a.evaluate("()=>{const s=document.createElement('script');s.textContent='window.PWN=2';document.body.appendChild(s);const d=document.createElement('div');d.innerHTML='<img src=x onerror=\"window.PWN=3\">';document.body.appendChild(d);return new Promise(r=>setTimeout(()=>r(window.PWN||null),500))}") is None, 'CSP'
    a.evaluate("localStorage.setItem('lj-editor-auth','vieja')"); a.reload(); assert a.evaluate("localStorage.getItem('lj-editor-auth')") is None
    b.close()
assert not errores, errores
print('OK seguridad: firma, cifrado, suplantación, repetición, expulsión, estado falso, inyección, CSP, enlace con huella y reanudación')
