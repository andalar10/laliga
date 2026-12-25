"""Música de cada fase: sala y partidos con la canción de la baraja, fase 1 con audio/fase1.mp3 en bucle.
Uso: python3 tests/test_musica.py http://localhost:8765"""
import sys
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
ESPIA = """window.__a=[];window.__s=[];
const play=HTMLMediaElement.prototype.play, pause=HTMLMediaElement.prototype.pause;
HTMLMediaElement.prototype.play=function(){__a.push(this);this.__on=true;return play.call(this);};
HTMLMediaElement.prototype.pause=function(){this.__on=false;return pause.call(this);};
const st=AudioBufferSourceNode.prototype.start, sp=AudioBufferSourceNode.prototype.stop;
AudioBufferSourceNode.prototype.start=function(...x){if(this.loop&&this.buffer.duration>30){__s.push(this);this.__on=true;}return st.apply(this,x);};
AudioBufferSourceNode.prototype.stop=function(...x){this.__on=false;return sp.apply(this,x);};
window.__osc=0;const os=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(...x){__osc++;return os.apply(this,x);};
window.suena=()=>({fich:__a.filter(x=>x.__on).map(x=>x.src.split('/').pop()),f1:__s.filter(x=>x.__on).length});"""
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=user-gesture-required'])
    def abrir(sin=False):
        pg = b.new_context().new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e))); pg.add_init_script(ESPIA)
        if sin: pg.route('**/audio/fase1.mp3', lambda r: r.abort())
        pg.goto(base + '/?red=local&rapido=1&cid=yo'); pg.mouse.click(3, 3); pg.wait_for_timeout(200); return pg
    pg = abrir()
    def pista(n, ms=900): pg.evaluate('n => LJ.audio.pista(n)', n); pg.wait_for_timeout(ms); return pg.evaluate('suena()')
    for m in ('laliga', 'champions'):
        mp3 = 'default-' + m + '.mp3'
        assert pista('lobby-' + m) == {'fich': [mp3], 'f1': 0}
        assert pista('juego-' + m) == {'fich': [], 'f1': 1}, 'fase 1: solo su música'
        assert pista('liga-' + m) == {'fich': [mp3], 'f1': 0}
    pista('juego-laliga')
    d = pg.evaluate('(()=>{const s=__s[__s.length-1];return [s.buffer.duration,s.loopStart,s.loopEnd]})()'); print('bucle:', d)
    assert abs((d[2] - d[1]) - 32 * 4 * 60 / 116) < 0.002, 'bucle exacto'
    pg.evaluate("LJ.audio.ajustar('musica', false)"); assert pg.evaluate('suena()') == {'fich': [], 'f1': 0}, 'silenciada'
    pg.evaluate("LJ.audio.ajustar('musica', true)"); pg.wait_for_timeout(300); assert pg.evaluate('suena().f1') == 1, 'reactivada'
    pg.evaluate("LJ.audio.pista(null);LJ.audio.pista('juego-laliga');LJ.audio.pista('liga-laliga')"); pg.wait_for_timeout(500)
    assert pg.evaluate('suena()') == {'fich': ['default-laliga.mp3'], 'f1': 0}, 'cambio rápido: no se solapan'
    assert not pg.errs, pg.errs
    # Partida real: de la sala a la fase 1 con la propia app
    pg = abrir(); pg.fill('#i-nombre', 'Prueba'); pg.click('[data-a=solo]'); pg.wait_for_selector('#n-bots'); pg.wait_for_timeout(500)
    assert pg.evaluate('suena()') == {'fich': ['default-laliga.mp3'], 'f1': 0}, pg.evaluate('suena()')
    pg.click('[data-a=iniciar]'); pg.wait_for_selector('.tabs'); pg.wait_for_timeout(1000)
    assert pg.evaluate('suena()') == {'fich': [], 'f1': 1}, pg.evaluate('suena()'); assert not pg.errs, pg.errs
    # Sin fichero: música sintetizada
    pg = abrir(True); pg.evaluate("LJ.audio.pista('juego-laliga')"); pg.wait_for_timeout(1200)
    assert pg.evaluate('suena().f1') == 0 and pg.evaluate('__osc') > 0 and not pg.errs, pg.errs
    b.close()
print('OK música')
