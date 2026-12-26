"""Recorrido completo en un móvil con un Supabase simulado (sesión falsa y datos en memoria).
Uso: python3 tests/test_ui.py [carpeta_capturas]. Necesita playwright.
Con SIN_002=1 imita una base de datos sin db/002: debe funcionar todo menos «Personas y código»."""
import functools, http.server, json, os, sys, threading, time, urllib.parse as up
from playwright.sync_api import sync_playwright, expect
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAP = sys.argv[1] if len(sys.argv) > 1 else None
SIN_002 = bool(os.environ.get('SIN_002'))
CSP = json.load(open(f'{R}/vercel.json'))['headers'][0]['headers'][0]['value']

class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self): self.send_header('Content-Security-Policy', CSP); super().end_headers()
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=R))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}'
YO = '00000000-0000-4000-8000-000000000001'
ligas, estado, miembro, gente = {}, {'red': True}, set(), {'00000000-0000-4000-8000-000000000002': 'Beto García'}

def api(route):
    q = route.request; u = up.urlparse(q.url); p = {k: v[0] for k, v in up.parse_qs(u.query).items()}
    ok = lambda b=None, s=200: route.fulfill(status=s, content_type='application/json', headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}, body='' if b is None else json.dumps(b))
    if q.method == 'OPTIONS': return ok()
    if not estado['red']: return route.abort()
    d = q.post_data_json if q.post_data else None; f = u.path.rsplit('/', 1)[1]
    sal = lambda l: {**l, 'pl_resultados': [{'partido': k, **v} for k, v in l['r'].items()]}
    if f == 'pl_crear':
        i = f'00000000-0000-4000-9000-{len(ligas):012d}'
        ligas[i] = {'id': i, 'codigo': f'ABCDEFG{len(ligas) + 2}', 'nombre': d['p_nombre'], 'equipos': d['p_equipos'], 'creador': YO, 'creado_en': f'2026-12-25T10:00:{len(ligas):02d}Z', 'r': {}}
        miembro.add(i); return ok(i)
    if f == 'logout': return ok(s=204)
    if SIN_002 and f in ('pl_anotar', 'pl_ver_invitacion', 'pl_personas', 'pl_expulsar', 'pl_cambiar_codigo'):
        return ok({'code': 'PGRST202', 'message': f'Could not find the function public.{f} in the schema cache'}, 404)
    if f == 'pl_resultados' and SIN_002:
        if q.method == 'POST': ligas[d['liga_id']]['r'][d['partido']] = {'gl': d['gl'], 'gv': d['gv']}; return ok(s=201)
        r, k = ligas[p['liga_id'][3:]]['r'], int(p['partido'][3:])
        if q.method == 'DELETE': r.pop(k, None); return ok(s=204)
        return ok([r[k]] if k in r else [])
    if f == 'pl_ver_invitacion': return ok([{'id': l['id'], 'nombre': l['nombre'], 'miembro': l['id'] in miembro} for l in ligas.values() if l['codigo'] == d['p_codigo'].upper()])
    if f == 'pl_personas': return ok([{'id': YO, 'nombre': 'Andrea', 'creador': True}] + [{'id': k, 'nombre': v, 'creador': False} for k, v in gente.items()])
    if f in ('pl_expulsar', 'pl_cambiar_codigo'):
        if f == 'pl_expulsar': gente.pop(d['p_persona'])
        ligas[d['p_liga']]['codigo'] = 'NEWCDE23'; return ok('NEWCDE23')
    if f == 'pl_anotar':
        r = ligas[d['p_liga']]['r']; par = lambda a: None if d[f'p_{a}gl'] is None else {'gl': d[f'p_{a}gl'], 'gv': d[f'p_{a}gv']}
        hay, nuevo = r.get(d['p_partido']), par('')
        if hay != nuevo and hay != par('base_'): return ok({'ok': False, 'gl': (hay or {}).get('gl'), 'gv': (hay or {}).get('gv')})
        if nuevo: r[d['p_partido']] = nuevo
        else: r.pop(d['p_partido'], None)
        return ok({'ok': True})
    if f == 'pl_unirse': return ok(next((l['id'] for l in ligas.values() if l['codigo'] == d['p_codigo'].upper()), None))
    if f == 'pl_ligas':
        i = p.get('id', '')[3:]
        if q.method == 'PATCH': ligas[i].update(d); return ok(s=204)
        if q.method == 'DELETE': ligas.pop(i); return ok(s=204)
        return ok([sal(l) for l in ligas.values() if not i or l['id'] == i][::-1])
    ok({}, 404)

with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = nav.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, locale='es-ES', service_workers='block')
    ctx.route('https://fxgjzfpasyxwiegmiwzb.supabase.co/**', api)
    pg = ctx.new_page(); fallos = []
    pg.on('pageerror', lambda e: fallos.append(str(e)))
    pg.on('console', lambda m: fallos.append(m.text) if m.type == 'error' and 'net::ERR_FAILED' not in m.text and not (SIN_002 and '404' in m.text) else None)
    n = [0]
    def foto(nombre):
        assert pg.get_by_text('false', exact=True).count() == 0 and pg.get_by_text('undefined').count() == 0
        n[0] += 1
        if CAP: pg.wait_for_timeout(250); pg.screenshot(path=f'{CAP}/{n[0]:02d}-{nombre}.png')
        sobra = pg.evaluate('document.documentElement.scrollWidth - innerWidth')
        assert sobra <= 0, f'{nombre}: se desborda {sobra}px'
    b = lambda t: pg.get_by_role('button', name=t, exact=True)
    def anota(l, gl, v, gv):
        pg.get_by_role('button', name=f'{l} contra {v}. Anotar resultado').click()
        for q, g in ((l, gl), (v, gv)):
            for _ in range(g): b(f'Sumar un gol a {q}').click()
        b('Guardar resultado').click()

    pg.goto(URL); expect(b('Entrar con Google')).to_be_visible(); foto('acceso')
    ses = {'access_token': 'x.' + 'e30' + '.x', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 9999999, 'expires_at': int(time.time()) + 9999999, 'user': {'id': YO, 'email': 'prueba@example.com', 'aud': 'authenticated'}}
    pg.evaluate('s => localStorage.setItem("pl-auth", s)', json.dumps(ses)); pg.reload()
    expect(pg.get_by_text('Aún no tienes ninguna')).to_be_visible()

    # Liga de 4 completa
    b('Nueva liga').click()
    for i, x in enumerate(['Ana', 'Beto', 'Ana', 'Dani']): pg.get_by_label(f'Nombre del jugador {i + 1}').fill(x)
    b('Empezar la liga').click(); expect(pg.get_by_text('Hay dos equipos con el mismo nombre')).to_be_visible()
    pg.get_by_label('Nombre del jugador 3').fill('Carla'); expect(pg.get_by_text('Hay dos equipos con el mismo nombre')).to_have_count(0); foto('nueva')
    b('Empezar la liga').click(); expect(pg.get_by_text('1ª jornada')).to_be_visible(); foto('liga-vacia')
    pg.get_by_role('button', name='Ana contra Beto. Anotar resultado').click(); b('Sumar un gol a Ana').click(); foto('marcador')
    pg.keyboard.press('Escape'); pg.get_by_role('button', name='Ana contra Beto. Anotar resultado').click()
    expect(pg.get_by_label('Goles de Ana')).to_have_text('1'); b('Sumar un gol a Ana').click(); b('Guardar resultado').click()
    # Sin red: se guarda en el dispositivo, aguanta una recarga de datos y se envía al volver
    estado['red'] = False; anota('Carla', 1, 'Dani', 1)
    expect(pg.get_by_text('Hay resultados sin enviar')).to_be_visible(); foto('sin-red')
    assert 1 not in next(iter(ligas.values()))['r']
    estado['red'] = True; pg.evaluate('dispatchEvent(new Event("online"))')
    expect(pg.get_by_text('Hay resultados sin enviar')).to_have_count(0)
    assert next(iter(ligas.values()))['r'] == {0: {'gl': 2, 'gv': 0}, 1: {'gl': 1, 'gv': 1}}
    fila = lambda i: pg.locator('tbody tr').nth(i).inner_text().split()
    assert fila(0) == ['1', 'Ana', '1', '0', '0', '2', '+2', '3'], fila(0)
    b('Ir a la 2ª jornada').click()
    # Otra persona apunta desde su móvil
    next(iter(ligas.values()))['r'][2] = {'gl': 0, 'gv': 4}; pg.evaluate('dispatchEvent(new Event("online"))')
    expect(pg.get_by_role('button', name='Carla 0, Ana 4. Cambiar resultado')).to_be_visible()
    anota('Dani', 1, 'Beto', 0); b('Ir a la 3ª jornada').click(); anota('Ana', 1, 'Dani', 0); anota('Beto', 2, 'Carla', 2)
    expect(pg.locator('dd').nth(0)).to_have_text('Ana')
    # Corregir y borrar un resultado
    pg.get_by_role('button', name='Beto 2, Carla 2. Cambiar resultado').click(); b('Borrar resultado').click()
    expect(pg.locator('dd').nth(0)).to_have_text('Al acabar la ida'); foto('deshacer'); b('Deshacer').click(); expect(pg.get_by_role('button', name='Beto 2, Carla 2. Cambiar resultado')).to_be_visible(); expect(b('Deshacer')).to_have_count(0)
    pg.wait_for_timeout(200); assert next(iter(ligas.values()))['r'][5] == {'gl': 2, 'gv': 2}
    # Sin nada pendiente, avisa de que la liga puede estar desfasada
    estado['red'] = False; pg.evaluate('dispatchEvent(new Event("online"))'); expect(pg.get_by_text('Puede que falten resultados')).to_be_visible(timeout=20000) # la librería reintenta unos segundos
    estado['red'] = True; pg.evaluate('dispatchEvent(new Event("online"))'); expect(pg.get_by_text('Puede que falten resultados')).to_have_count(0)
    # Atrás vuelve a «Mis ligas», adelante a la liga, y al recargar se sigue en ella
    pg.go_back(); expect(pg.get_by_role('heading', name='Mis ligas')).to_be_visible(); pg.go_forward(); expect(pg.locator('table')).to_be_visible(); pg.reload(); expect(pg.locator('table')).to_be_visible()
    b('Opciones').click(); b('Cambiar nombres o colores').click(); b('Guardar cambios').click(); expect(pg.locator('table')).to_be_visible(); pg.wait_for_timeout(200)
    pg.go_back(); expect(pg.get_by_role('heading', name='Mis ligas')).to_be_visible(); pg.locator('.liga').click(); b('Mis ligas').click(); expect(pg.locator('.liga')).to_have_count(1); pg.wait_for_timeout(200); assert pg.url == URL + '/', pg.url
    pg.locator('.liga').click(); b('Jornada 3, completa').click()
    for j, (x, y) in {4: (('Ana', 'Beto'), ('Carla', 'Dani')), 5: (('Carla', 'Ana'), ('Dani', 'Beto')), 6: (('Ana', 'Dani'), ('Beto', 'Carla'))}.items():
        b(f'Ir a la {j}ª jornada').click(); anota(x[1], 0, x[0], 1); anota(y[1], 1, y[0], 0) # la vuelta, girada
    expect(pg.get_by_role('heading', name='Ana', exact=True)).to_be_visible(); foto('campeon')
    b('Ver la clasificación').click(); foto('final')
    # Choque: sin red se corrige un partido que otra persona ha cambiado mientras tanto
    liga = next(iter(ligas.values())); estado['red'] = False
    pg.get_by_role('button', name='Dani 0, Ana 1. Cambiar resultado').click(); b('Sumar un gol a Ana').click(); b('Guardar resultado').click()
    expect(pg.get_by_text('Hay resultados sin enviar')).to_be_visible(); liga['r'][10] = {'gl': 5, 'gv': 0}
    estado['red'] = True; pg.evaluate('dispatchEvent(new Event("online"))')
    expect(pg.get_by_text('Dani 0 – 5 Ana')).to_be_visible(); expect(pg.get_by_text('Dani 0 – 2 Ana')).to_be_visible(); foto('choque'); assert liga['r'][10]['gl'] == 5
    b('Poner el mío').click(); expect(pg.get_by_role('button', name='Dani 0, Ana 2. Cambiar resultado')).to_be_visible(); pg.wait_for_timeout(200); assert liga['r'][10] == {'gl': 2, 'gv': 0}
    # Quién ha entrado y código
    b('Opciones').click(); b('Personas y código').click(); expect(pg.get_by_text('necesita una actualización' if SIN_002 else 'Beto García')).to_be_visible(); foto('personas')
    if not SIN_002: b('Quitar a Beto García').click(); b('Quitar').click(); expect(pg.get_by_text('NEWCDE23')).to_be_visible(); expect(pg.get_by_text('Beto García')).to_have_count(0)
    if not SIN_002: # el aviso se ve por encima de la ventana y el foco no se pierde
        b('Cambiar el código').click(); expect(pg.locator('dialog .globo.visible')).to_have_text('Código cambiado'); foto('aviso'); assert pg.evaluate('document.activeElement.textContent') == 'Cambiar el código'
    b('Volver').click()
    # Repetir con los mismos y borrar
    b('Opciones').click(); foto('opciones'); b('Otra liga con los mismos').click()
    expect(pg.get_by_label('Nombre del jugador 4')).to_have_value('Dani'); b('Cancelar').click()
    expect(pg.get_by_text('Campeón: Ana')).to_be_visible()

    # Liga de 6 con nombres largos
    b('Nueva liga').click(); pg.get_by_label('6 equipos').check()
    for i, x in enumerate(['Maximiliano José A.', 'Papá', 'Mamá', 'Rival sin entrenador', 'Lucía', 'Abuelo']): pg.get_by_label(f'Nombre del jugador {i + 1}').fill(x)
    foto('nueva-6'); b('Empezar la liga').click(); anota('Maximiliano José A.', 12, 'Papá', 10); anota('Mamá', 1, 'Rival sin entrenador', 0); anota('Lucía', 2, 'Abuelo', 2); foto('liga-6')
    if CAP: pg.screenshot(path=f'{CAP}/liga-6-entera.png', full_page=True)
    pg.set_viewport_size({'width': 320, 'height': 640}); foto('320'); 
    for w, h, nom in ((768, 1024, 'tableta'), (1280, 800, 'escritorio'), (1920, 1080, 'tele'), (3840, 2160, 'tele-4k'), (844, 390, 'apaisado')): pg.set_viewport_size({'width': w, 'height': h}); foto(nom)
    pg.get_by_role('button', name='Mamá 1, Rival sin entrenador 0. Cambiar resultado').click(); foto('apaisado-marcador')
    for w, h in ((844, 390), (667, 375), (568, 320)):
        pg.set_viewport_size({'width': w, 'height': h})
        for t in ('Guardar resultado', 'Cancelar', 'Borrar resultado', 'Sumar un gol a Mamá', 'Quitar un gol a Rival sin entrenador'):
            c = b(t).bounding_box(); assert c['y'] >= 0 and c['y'] + c['height'] <= h and c['height'] >= 40, (w, h, t, c)
    b('Cancelar').click()
    # Mando de la tele: flechas y Aceptar bastan para apuntar
    pg.set_viewport_size({'width': 1920, 'height': 1080}); pg.evaluate('document.activeElement.blur()'); pg.keyboard.press('ArrowDown')
    foco = lambda: pg.evaluate('document.activeElement.getAttribute("aria-label") || document.activeElement.textContent')
    assert foco().startswith('Maximiliano'), foco()
    pg.keyboard.press('ArrowDown'); pg.keyboard.press('ArrowDown'); assert foco().startswith('Lucía 2'), foco()
    pg.keyboard.press('Enter'); b('Sumar un gol a Lucía').focus(); pg.keyboard.press('Enter'); pg.keyboard.press('ArrowRight'); assert foco() == 'Sumar un gol a Abuelo', foco()
    for _ in range(5):
        if foco() == 'Guardar resultado': break
        pg.keyboard.press('ArrowDown')
    assert foco() == 'Guardar resultado', foco(); foto('tele-marcador'); pg.keyboard.press('Enter'); expect(pg.get_by_role('button', name='Lucía 3, Abuelo 2. Cambiar resultado')).to_be_visible()
    pg.set_viewport_size({'width': 390, 'height': 844}); b('Mis ligas').click(); expect(pg.locator('.liga')).to_have_count(2); foto('mis-ligas')
    assert len(set(l['nombre'] for l in ligas.values())) == 2
    # Instalar: explicación si el navegador no ofrece instalador; instalador propio si lo ofrece
    b('Instalar app').click(); expect(pg.get_by_role('heading', name='Instalar la app')).to_be_visible(); foto('instalar'); b('Entendido').click()
    pg.evaluate('() => { const e = new Event("beforeinstallprompt"); e.prompt = async () => { window.ofrecido = true; }; dispatchEvent(e); }'); b('Instalar app').click(); assert pg.evaluate('window.ofrecido')
    pg.evaluate('dispatchEvent(new Event("appinstalled"))'); expect(b('Instalar app')).to_have_count(0)
    # Enlace de invitación: pregunta antes de unir; si ya estás dentro, abre
    x = next(iter(ligas.values())); cod = x['codigo']; miembro.discard(x['id']); pg.goto(f'{URL}/?liga={cod}'); expect(pg.get_by_role('heading', name='¿Unirte a')).to_be_visible(); foto('invitacion'); b('Unirme').click(); expect(pg.get_by_role('heading', name='Clasificación')).to_be_visible(); assert pg.url.startswith(URL + '/#liga='), pg.url
    b('Opciones').click(); b('Borrar la liga').click(); b('Borrar la liga').click(); expect(pg.locator('.liga')).to_have_count(1)
    b('Unirme con un código').click(); pg.get_by_label('Código de la liga').fill('zzzzzzzz'); b('Unirme').click(); expect(pg.get_by_text('No hay ninguna liga con ese código')).to_be_visible()
    b('Cancelar').click(); b('Cuenta').click(); b('Cerrar sesión').click(); expect(b('Entrar con Google')).to_be_visible()
    assert not fallos, fallos
    nav.close()
print('OK recorrido completo')
