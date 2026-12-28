#!/usr/bin/env python3
"""Compila el juego en dist/: index.html autocontenido (CSS, JS, mazos y librería de Supabase en línea)
+ sw.js, manifest.webmanifest e iconos PNG.  Uso:  python3 build.py
Para añadir un mazo (LaLiga, Premier...): python3 -I tools/extraer_mazo.py <index.html> src/data/<id>.json <id> "<nombre>"
y vuelve a ejecutar build.py: se incluyen todos los src/data/*.json."""
import base64, glob, hashlib, json, os, re, shutil
R = os.path.dirname(os.path.abspath(__file__))
S = lambda *p: os.path.join(R, 'src', *p)
rd = lambda p: open(p, encoding='utf-8').read()
safe = lambda t: t.replace('</script', '<\\/script')
mazos = [json.load(open(f, encoding='utf-8')) for f in glob.glob(S('data', '*.json'))]
mazos.sort(key=lambda m: (m['id'] != 'laliga', m['id']))  # LaLiga siempre la primera opción
orden = ['board', 'formations', 'liga', 'engine', 'bots', 'cripto', 'net', 'visual', 'audio', 'mazodb', 'narrador', 'ui', 'editor']
html = rd(S('index.template.html'))
html = html.replace('/*@CSS@*/', rd(S('app.css')))
html = html.replace('/*@CONFIG@*/', safe(rd(S('config.js'))))
html = html.replace('/*@SUPABASE@*/', safe(rd(S('vendor', 'supabase.js'))))
html = html.replace('/*@QR@*/', safe(rd(S('vendor', 'qrcode.js'))))
html = html.replace('/*@DECKS@*/', safe('window.LJ_MAZOS=' + json.dumps(mazos, ensure_ascii=False, separators=(',', ':')) + ';'))
html = html.replace('/*@JS@*/', safe('\n'.join(rd(S('js', n + '.js')) for n in orden)))
# Política de contenido: solo se ejecutan los <script> de esta compilación (por su hash) y solo se habla con la app y su Supabase.
sb = re.search(r"supabaseUrl: '(https://[^']*)'", rd(S('config.js')))
hashes = ' '.join("'sha256-" + base64.b64encode(hashlib.sha256(c.encode('utf-8')).digest()).decode() + "'" for c in re.findall(r'<script>(.*?)</script>', html, re.S))
con = " " + sb.group(1) + " " + sb.group(1).replace('https:', 'wss:') if sb else ''
html = html.replace('@CSP@', "default-src 'none'; script-src " + hashes + "; style-src 'unsafe-inline'; img-src 'self' data:; media-src 'self'; connect-src 'self'" + con + "; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'", 1)
os.makedirs(os.path.join(R, 'dist'), exist_ok=True)
open(os.path.join(R, 'dist', 'index.html'), 'w', encoding='utf-8', newline='\n').write(html)
for f in ('sw.js', 'manifest.webmanifest'):
    shutil.copy(S(f), os.path.join(R, 'dist', f))
for f in glob.glob(S('icons', '*.png')):
    shutil.copy(f, os.path.join(R, 'dist', os.path.basename(f)))
os.makedirs(os.path.join(R, 'dist', 'audio'), exist_ok=True)
for f in glob.glob(S('audio', '*.mp3')):
    shutil.copy(f, os.path.join(R, 'dist', 'audio', os.path.basename(f)))
os.makedirs(os.path.join(R, 'dist', 'narrador'), exist_ok=True)
for f in glob.glob(S('narrador', '*.json')):  # pronunciación de cada baraja
    shutil.copy(f, os.path.join(R, 'dist', 'narrador', os.path.basename(f)))
print('OK dist/index.html', round(len(html) / 1024), 'KB ·', len(mazos), 'mazo(s):', ', '.join(m['id'] for m in mazos))
