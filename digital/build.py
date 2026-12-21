#!/usr/bin/env python3
"""Compila el juego en dist/: index.html autocontenido (CSS, JS, mazos y librería de Supabase en línea)
+ sw.js, manifest.webmanifest e iconos PNG.  Uso:  python3 build.py
Para añadir un mazo (LaLiga, Premier...): python3 -I tools/extraer_mazo.py <index.html> src/data/<id>.json <id> "<nombre>"
y vuelve a ejecutar build.py: se incluyen todos los src/data/*.json."""
import glob, json, os, shutil
R = os.path.dirname(os.path.abspath(__file__))
S = lambda *p: os.path.join(R, 'src', *p)
rd = lambda p: open(p, encoding='utf-8').read()
safe = lambda t: t.replace('</script', '<\\/script')
mazos = [json.load(open(f, encoding='utf-8')) for f in glob.glob(S('data', '*.json'))]
mazos.sort(key=lambda m: (m['id'] != 'laliga', m['id']))  # LaLiga siempre la primera opción
orden = ['board', 'formations', 'liga', 'engine', 'bots', 'net', 'visual', 'audio', 'mazodb', 'ui', 'editor']
html = rd(S('index.template.html'))
html = html.replace('/*@CSS@*/', rd(S('app.css')))
html = html.replace('/*@CONFIG@*/', safe(rd(S('config.js'))))
html = html.replace('/*@SUPABASE@*/', safe(rd(S('vendor', 'supabase.js'))))
html = html.replace('/*@DECKS@*/', safe('window.LJ_MAZOS=' + json.dumps(mazos, ensure_ascii=False, separators=(',', ':')) + ';'))
html = html.replace('/*@JS@*/', safe('\n'.join(rd(S('js', n + '.js')) for n in orden)))
os.makedirs(os.path.join(R, 'dist'), exist_ok=True)
open(os.path.join(R, 'dist', 'index.html'), 'w', encoding='utf-8').write(html)
for f in ('sw.js', 'manifest.webmanifest'):
    shutil.copy(S(f), os.path.join(R, 'dist', f))
for f in glob.glob(S('icons', '*.png')):
    shutil.copy(f, os.path.join(R, 'dist', os.path.basename(f)))
os.makedirs(os.path.join(R, 'dist', 'audio'), exist_ok=True)
for f in glob.glob(S('audio', '*.mp3')):
    shutil.copy(f, os.path.join(R, 'dist', 'audio', os.path.basename(f)))
print('OK dist/index.html', round(len(html) / 1024), 'KB ·', len(mazos), 'mazo(s):', ', '.join(m['id'] for m in mazos))
