"""Con la app ya visitada: servidor apagado, sin red y permiso de sesión caducado. Debe abrir la copia, dejar apuntar y no echar a nadie.
Espera 40 s porque la librería tarda unos 30 en rendirse al renovar el permiso. Uso: python3 tests/test_sin_red.py"""
import functools, http.server, json, os, threading
from playwright.sync_api import sync_playwright, expect
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=R)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}'; YO = '00000000-0000-4000-8000-000000000001'
SES = {'access_token': 'x.e30.x', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 0, 'expires_at': 1000, 'user': {'id': YO, 'email': 'prueba@example.com'}}
LIGA = {'id': '00000000-0000-4000-9000-000000000001', 'codigo': 'ABCDEFG2', 'nombre': 'Liga guardada', 'creador': YO, 'creado': '2026-12-25T10:00:00Z', 'resultados': {},
        'equipos': [{'n': n, 'c': i} for i, n in enumerate(['Ana', 'Beto', 'Carla', 'Dani'])]}
with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    paginas = []
    for modo in ('sin red', 'con wifi pero sin internet'):
        ctx = nav.new_context(viewport={'width': 390, 'height': 844}, locale='es-ES'); ctx.route('https://*.supabase.co/**', lambda r: r.abort())
        pg = ctx.new_page(); pg.goto(URL); pg.evaluate('navigator.serviceWorker.ready.then(() => 1)')
        pg.evaluate('([s, k, l]) => { localStorage.setItem("pl-auth", s); localStorage.setItem(k, l); }', [json.dumps(SES), f'pl-copia|{YO}', json.dumps([LIGA])])
        paginas.append((modo, ctx, pg))
    srv.shutdown(); srv.server_close()
    for modo, ctx, pg in paginas:
        if modo == 'sin red': ctx.set_offline(True)
        pg.reload(); expect(pg.locator('.liga')).to_have_count(1, timeout=3000); pg.locator('.liga').click()
        pg.get_by_role('button', name='Ana contra Beto. Anotar resultado').click(); pg.get_by_role('button', name='Sumar un gol a Ana').click(); pg.get_by_role('button', name='Guardar resultado').click()
    paginas[0][2].wait_for_timeout(40000)
    for modo, ctx, pg in paginas:
        expect(pg.get_by_text('Hay resultados sin enviar')).to_be_visible(); expect(pg.get_by_role('button', name='Entrar con Google')).to_have_count(0)
        pg.reload(); expect(pg.get_by_role('button', name='Ana 1, Beto 0. Cambiar resultado')).to_be_visible(timeout=3000); pg.get_by_role('button', name='Mis ligas').click(); expect(pg.get_by_text('1 de 12 partidos jugados')).to_be_visible(timeout=3000)
        print('OK', modo)
    nav.close()
