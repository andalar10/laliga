# LALIGA · El juego (digital)

Versión digital multijugador (PWA) del juego de mesa LALIGA de Educa Borrás. Código en [`digital/`](digital/).

- **Probar:** https://andalar10.github.io/laliga/ (se publica solo al hacer push a `main`).
- **Cómo se juega:** un dispositivo crea la partida, como «mesa» (pantalla pública) o jugando desde él (la tele puede pasar a ser la mesa más tarde), y los demás entran escaneando su QR, con el código de 6 letras o con el enlace de la sala desde el móvil.
- **En la tele:** https://laliga-one.vercel.app/?tele abre directamente la Mesa y retoma la partida que hubiera en esa pantalla.
- **Documentación:** [`digital/REGLAS.md`](digital/REGLAS.md), [`digital/DISENO.md`](digital/DISENO.md), [`digital/CHANGELOG.md`](digital/CHANGELOG.md).
- **Compilar en local:** `python3 digital/build.py` y servir `digital/dist/` (p. ej. `python3 -m http.server --directory digital/dist`).
- **Tests:** `node digital/tests/test_engine.js 150` y `python3 digital/tests/test_ui.py http://localhost:8000`, `python3 digital/tests/test_editor.py http://localhost:8000`, `python3 digital/tests/test_seguridad.py http://localhost:8000`, `python3 digital/tests/test_musica.py http://localhost:8000`, `python3 digital/tests/test_partidas.py http://localhost:8000`, `python3 digital/tests/test_instalar.py http://localhost:8000`, `python3 digital/tests/test_organizar.py http://localhost:8000`, `python3 digital/tests/test_relevo.py http://localhost:8000`, `python3 digital/tests/test_resumen.py http://localhost:8000`.
