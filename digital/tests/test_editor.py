"""Editor de jugadores con navegador real y la BBDD simulada (sin tocar Supabase).
Comprueba: lista de la baraja elegida, orden por precio y por valoración, filtros, defensas sin «pase atrás»,
acceso inicial (Google o invitado), inicio de sesión, edición con vista previa, guardado (PATCH) y rechazo si el usuario no es editor.
Uso: python3 tests/test_editor.py http://localhost:8765 [carpeta_capturas]"""
import sys, json, os, base64, time
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
out = sys.argv[2] if len(sys.argv) > 2 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errores = []; parches = []; oauth = []
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
JWT = b64({'alg': 'HS256'}) + '.' + b64({'sub': 'u1', 'role': 'authenticated', 'exp': int(time.time()) + 3600}) + '.firma'
USUARIO = {'id': '00000000-0000-0000-0000-000000000001', 'aud': 'authenticated', 'role': 'authenticated', 'email': 'andres@example.com', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-01-01T00:00:00Z'}
es_editor = {'v': True}
def ruta(r):
    u, m = r.request.url, r.request.method
    j = lambda o, s=200: r.fulfill(status=s, content_type='application/json', body=json.dumps(o), headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
    if m == 'OPTIONS': return r.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
    if '/auth/v1/authorize' in u: oauth.append(u); return r.fulfill(status=200, content_type='text/html', body='<html>google</html>')
    if '/auth/v1/token' in u: return j({'access_token': JWT, 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600, 'refresh_token': 'r', 'user': USUARIO})
    if '/auth/v1/user' in u: return j(USUARIO)
    if '/rest/v1/lj_editores' in u: return j([{'user_id': USUARIO['id']}] if es_editor['v'] else [])
    if '/rest/v1/lj_jugadores' in u and m == 'PATCH':
        if not es_editor['v']: return j([])
        parches.append((u, json.loads(r.request.post_data))); return j([{'id': 'x'}])
    if '/rest/v1/lj_jugadores' in u: return j([], 200)   # la BBDD aún no tiene filas: se usan los mazos de serie
    return r.continue_()
with sync_playwright() as p:
    br = p.chromium.launch(); ctx = br.new_context(bypass_csp=True, viewport={'width': 1200, 'height': 900})
    ctx.route('**/*supabase.co/**', ruta)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errores.append(str(e)))
    pg.on('console', lambda m: errores.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    # acceso inicial: Google o invitado
    pg.goto(base + '/?red=local'); pg.evaluate("localStorage.clear()"); pg.reload()
    t = pg.inner_text('.ses'); assert 'Entrar con Google' in t and 'Continuar como invitado' in t, 'pantalla de acceso al inicio'
    pg.click('[data-a=soyInvitado]'); assert 'Invitado' in pg.inner_text('.ses') and pg.locator('[data-a=soyInvitado]').count() == 0
    pg.reload(); assert 'Invitado' in pg.inner_text('.ses'), 'el invitado se recuerda'
    pg.click('[data-a=entrarGoogle]'); pg.wait_for_url('**/auth/v1/authorize**')
    assert oauth and 'provider=google' in oauth[0] and 'code_challenge' in oauth[0], 'OAuth Google con PKCE'
    pg.goto(base + '/?red=local')
    pg.screenshot(path=f'{out}/inicio_acceso.png')
    pg.click('[data-a=abrirEditor]'); pg.wait_for_selector('.ed-grid .ed-it')
    n = pg.locator('.ed-it').count(); assert n == 170, f'LaLiga debe tener 170 cartas y hay {n}'
    pre = lambda: pg.evaluate("[...document.querySelectorAll('.ed-it')].map(e=>e.dataset.id).map(id=>LJ.mazo.jug[id])")
    # orden por precio (de más a menos) y por valoración
    precios = [c['price'] for c in pre()]; assert precios == sorted(precios, reverse=True), 'precio descendente'
    pg.select_option('[data-change=edOrden]', 'valoracion'); pg.wait_for_selector('.ed-it')
    rk = {'g': 3, 's': 2, 'n': 1}; v = [(rk[c['rar']], c['price']) for c in pre()]; assert v == sorted(v, reverse=True), 'valoración descendente (Gold>Silver>Estándar, luego precio)'
    pg.click('#ed-dir'); v = [(rk[c['rar']], c['price']) for c in pre()]; assert v == sorted(v), 'valoración ascendente'
    pg.screenshot(path=f'{out}/ed_lista.png')
    pg.select_option('[data-change=edMazo]', 'original'); pg.wait_for_function("document.querySelectorAll('.ed-it').length===160 && LJ.mazo.id==='original'")
    # baraja Champions + filtros
    pg.select_option('[data-change=edMazo]', 'champions'); pg.wait_for_function("document.querySelectorAll('.ed-it').length===160")
    pg.select_option('[data-change=edPos]', 'DEF'); cs = pre(); assert cs and all(c['pos'] == 'DEF' for c in cs)
    assert all('PA' not in c['acts'] for c in cs), 'ningún defensa con pase atrás'
    pg.fill('#ed-q', 'huijsen'); assert pg.locator('.ed-it').count() == 1
    pg.fill('#ed-q', ''); pg.select_option('[data-change=edPos]', ''); pg.select_option('[data-change=edMazo]', 'laliga')
    # editar sin sesión: no se puede guardar
    pg.select_option('[data-change=edOrden]', 'precio'); pg.select_option('[data-change=edPos]', 'DEL'); pg.locator('.ed-it').first.click(); pg.wait_for_selector('.ed-sheet .ed-hoja')  # un delantero: el más caro es portero
    assert pg.is_disabled('#ed-guardar'), 'sin sesión no se guarda'
    nom = pg.input_value('[data-ed=name]'); pg.fill('[data-ed=price]', '61'); pg.select_option('[data-ed=cara][data-i="0"]', 'PB' if nom else 'AM')
    assert '61' in pg.inner_text('#ed-prev'), 'la vista previa se actualiza'
    pg.screenshot(path=f'{out}/ed_hoja_sin_sesion.png')
    pg.click('[data-a=edCerrar]')
    # habilidades de crack: tres niveles por posición y solo uno a la vez
    pg.locator('.ed-it').first.click(); pg.wait_for_selector('.ed-hoja'); assert pg.locator('.ed-hab [data-h^="Killer"]').count() == 3 and pg.locator('.ed-hab [data-h^="Salvador"]').count() == 0
    for n in ('Killer 1', 'Killer 1-2'):
        if 'on' not in (pg.get_attribute(f'.ed-hab [data-h="{n}"]', 'class') or '').split(): pg.click(f'.ed-hab [data-h="{n}"]')
    assert pg.locator('.ed-hab [data-h^="Killer"].on').count() == 1 and pg.input_value('#ed-skill').count('Killer') == 1; pg.click('[data-a=edCerrar]')
    # el defensa no ofrece «pase atrás»
    pg.select_option('[data-change=edPos]', 'DEF'); pg.locator('.ed-it').first.click(); pg.wait_for_selector('.ed-hoja')
    ops = pg.eval_on_selector_all('[data-ed=cara][data-i="0"] option', 'o=>o.map(x=>x.value)'); assert 'PA' not in ops and 'PAR' not in ops and 'GOL' not in ops, ops
    pg.click('[data-a=edCerrar]'); pg.select_option('[data-change=edPos]', '')
    # sesión de editor y guardado
    pg.fill('#ed-mail', 'andres@example.com'); pg.fill('#ed-clave', 'x'); pg.click('[data-a=edEntrar]'); pg.wait_for_selector('text=puedes editar')
    pg.locator('.ed-it').first.click(); pg.wait_for_selector('.ed-hoja'); pg.fill('[data-ed=price]', '99'); pg.fill('[data-ed=name]', 'Nombre editado')
    pg.click('#ed-guardar'); pg.wait_for_function("document.querySelector('.ed-sheet')===null", timeout=8000)
    assert len(parches) == 1 and parches[0][1]['price'] == 99 and parches[0][1]['name'] == 'Nombre editado', parches
    assert 'mazo=eq.laliga' in parches[0][0], parches[0][0]
    assert pg.evaluate("Object.values(LJ.mazos.laliga.jug).some(c=>c.name==='Nombre editado'&&c.price===99)"), 'el cambio llega al mazo en uso'
    # validación: un defensa con pase atrás se rechaza antes de ir a la BBDD
    assert pg.evaluate("LJ.mazodb.validar(Object.assign({},LJ.mazos.laliga.jug.p1,{acts:['PA','AM','AM','AM','AM','AM']}),LJ.mazos.laliga.acts)") != ''
    # usuario sin permiso
    es_editor['v'] = False; pg.click('[data-a=edSalir]'); pg.wait_for_selector('#ed-mail')
    pg.fill('#ed-mail', 'otro@example.com'); pg.fill('#ed-clave', 'x'); pg.click('[data-a=edEntrar]'); pg.wait_for_selector('text=no tiene permiso')
    pg.locator('.ed-it').nth(2).click(); pg.wait_for_selector('.ed-hoja'); assert pg.is_disabled('#ed-guardar')
    pg.screenshot(path=f'{out}/ed_sin_permiso.png'); pg.click('[data-a=edCerrar]')
    # móvil
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.locator('.ed-it').first.click(); pg.wait_for_selector('.ed-hoja'); pg.screenshot(path=f'{out}/ed_movil.png')
    br.close()
assert not errores, errores
print('OK editor: 170/160/160 cartas, orden por precio y valoración, filtros, defensas sin pase atrás, sesión, guardado y permisos')
