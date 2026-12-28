"""Narrador: pronunciación, prioridades, dado sin destripar, botones y voz en la nube simulada.
Uso: python3 tests/test_narrador.py http://localhost:8765"""
import subprocess, sys, json
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765'
# Voz falsa que apunta cuándo empieza y cómo acaba cada frase (el navegador de pruebas no trae voces).
FALSA = """(() => { const L = window.__voz = []; let act = null;
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  const s = { getVoices: () => [], speak(u) { const r = { tx: u.text, t: Date.now(), rate: u.rate }; L.push(r); act = { u, r, h: setTimeout(() => { r.fin = 'ok'; act = null; u.onend && u.onend({}); }, window.__dur || 1500) }; },
    cancel() { if (!act) return; clearTimeout(act.h); act.r.fin = 'corte'; const u = act.u; act = null; u.onerror && u.onerror({ error: 'canceled' }); } };
  Object.defineProperty(window, 'speechSynthesis', { value: s, configurable: true }); })()"""
AVANZA = """() => { const A=LJ.ui.A, H=A.host, e=H.e, Mo=LJ.motor, p=e.jugadores.find(x=>x.id===A.yo); clearTimeout(H.timerBot); H.timerBot=1; let n=0;
  while (n++<20000 && !(e.fase==='jornadas' && e.partido && Mo.pendientesPartido(e).some(x=>x.eq===A.yo))) { p.bot=e.fase!=='jornadas'; const a=LJ.bots.decidir(e); p.bot=false; Mo.aplicar(e,a); }
  H.publicar(); }"""
DI = "([tx,t])=>{const A=LJ.ui.A,e=A.host.e; e.radio=e.radio||[]; e.radio.push({n:e.radioN=(e.radioN||0)+1,tx,t}); A.host.publicar();}"
errores = []
def partida(b, init=''):
    pg = b.new_context(viewport={'width': 360, 'height': 740}, service_workers='block').new_page()
    pg.on('pageerror', lambda e: errores.append(str(e))); pg.on('console', lambda m: errores.append(m.text) if 'Content Security' in m.text else None)
    pg.add_init_script(FALSA + ';' + init)
    pg.goto(base + '/?red=local&cid=yo'); pg.fill('#i-nombre', 'Andrés'); pg.click('[data-a=solo]'); pg.wait_for_selector('#n-bots'); pg.click('[data-a=iniciar]'); pg.wait_for_selector('.tabs')
    pg.evaluate(AVANZA); pg.wait_for_selector('.dado-ov', state='detached'); pg.wait_for_timeout(500)
    pg.evaluate("()=>{const A=LJ.ui.A; clearTimeout(A.host.timerBot); A.host.timerBot=1; A.congela=0; A.frz=0; LJ.ui.ACC.tab({t:'partido'});}")
    return pg
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg = partida(b); voz = lambda: pg.evaluate('window.__voz')
    pg.evaluate("LJ.ui.A.voz=false;LJ.ui.ACC.voz()"); pg.wait_for_timeout(300); assert voz()[-1]['tx'].startswith('Radio conectada'), voz(); pg.wait_for_timeout(1500)
    pg.evaluate("window.__dur=4000"); pg.evaluate(DI, ['Kvaratskhelia abre el juego y el balón llega a Haaland. Sistema 3-3-1, van 2-1.', 'n']); pg.wait_for_timeout(400)
    v = voz()[-1]; assert 'tres tres uno' in v['tx'] and 'dos a uno' in v['tx'], v
    assert 'Kvaratskhelia' in pg.inner_text('.radio-now') and '3-3-1' in pg.inner_text('.radio-now')
    pg.evaluate(DI, ['⚽ ¡¡¡GOOOOOOOL de Andrés!!! Mbappé bate a Courtois.', 'gol']); pg.wait_for_timeout(500)
    a, g = voz()[-2:]; assert a['fin'] == 'corte' and g['tx'].startswith('¡Gooool de Andrés!'), voz()[-2:]; assert g['t'] - a['t'] < 1500
    # Con el dado rodando, el resultado espera
    pg.evaluate("LJ.narrador.callar(); LJ.narrador.decir({n:900,tx:'¡Paradón de Oblak!',t:'parada'},{noAntes:Date.now()+1200}); window.__ini=Date.now()"); pg.wait_for_timeout(600); assert 'Paradón' not in voz()[-1]['tx']; pg.wait_for_timeout(1000)
    assert 'Paradón' in voz()[-1]['tx'] and voz()[-1]['t'] - pg.evaluate('window.__ini') >= 1100
    pg.evaluate("LJ.ui.ACC.voz()"); assert voz()[-1]['fin'] == 'corte'; n = len(voz()); pg.evaluate(DI, ['Silencio', 'n']); pg.wait_for_timeout(300); assert len(voz()) == n
    # La baraja del juego trae su diccionario
    pg.evaluate("LJ.narrador.baraja('champions')"); pg.wait_for_timeout(400); assert pg.evaluate("LJ.narrador.vista('Kvaratskhelia y Østbø')") == 'Kvaratsjelia y Ostbe'
    # Voz en la nube con servidor simulado y la política de contenido real de la app
    mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=1', '-f', 'mp3', '-'], capture_output=True, check=True).stdout
    pg = b.new_context().new_page(); pet = []; pg.on('pageerror', lambda e: errores.append(str(e))); pg.on('console', lambda m: errores.append(m.text) if 'Content Security' in m.text else None)
    sb = 'https://fxgjzfpasyxwiegmiwzb.supabase.co/functions/v1/tts'
    def responde(r):
        if r.request.method == 'OPTIONS': return r.fulfill(status=204, headers={'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*'})
        pet.append(json.loads(r.request.post_data)); r.fulfill(status=503 if 'Fallo' in pet[-1]['text'] else 200, body=mp3, headers={'Access-Control-Allow-Origin': '*', 'Content-Type': 'audio/mpeg'})
    pg.route('**/functions/v1/tts', responde); pg.add_init_script(FALSA); pg.goto(base + '/?red=local&cid=yo')
    pg.evaluate("u=>{LJ.config.narrador={motor:'nube',endpoint:u,voz:'v',clave:'k'}}", sb); pg.mouse.click(5, 5)
    eq = {'local': 'Dani', 'visitante': 'Máquina 1', 'todos': ['Dani', 'Máquina 1']}; di = "([x,eq])=>LJ.narrador.decir(x,{equipos:eq})"
    x = {'n': 1, 'tx': '⚽ ¡¡¡GOOOOL de Dani!!! Dani 1, Máquina 1 0.', 't': 'gol'}
    pg.evaluate(di, [x, eq]); pg.wait_for_timeout(1700); pg.evaluate(di, [x, eq]); pg.wait_for_timeout(600)
    assert len(pet) == 1, pet; assert pet[0]['text'].startswith('[shouting] ¡Gooool del equipo local!') and 'Dani' not in pet[0]['text'] and 'Máquina' not in pet[0]['text'], pet
    assert not pg.evaluate('window.__voz'), 'no debe usar la voz local si la nube responde'
    pg.wait_for_timeout(800); pg.evaluate(di, [{'n': 3, 'tx': 'Fallo de Dani', 't': 'n'}, eq]); pg.wait_for_timeout(500); assert pg.evaluate('window.__voz')[-1]['tx'].startswith('Fallo'), 'sin nube, voz local'
    b.close()
assert not errores, errores
print('OK narrador')
