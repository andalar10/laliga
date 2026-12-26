# Partidos de liga

El calendario en papel del juego de mesa, en una app: se apuntan los goles y la clasificación se calcula sola. Es independiente del juego digital de `digital/` y no comparte código con él. HTML, CSS y JS sin compilación.

## Piezas
- `js/liga.js`: calendario impreso y clasificación (reglas puras, con tests). `js/app.js`: pantallas. `js/api.js`: sesión y datos. `js/pendientes.js`: resultados anotados sin conexión y choques entre personas. `js/copia.js`: última copia de las ligas. `js/instalar.js`: instalar la app. `js/flechas.js`: foco con flechas o mando. `js/ui.js`: elementos y ventanas.
- `sw.js`: guarda la app para abrirla sin conexión. Al añadir un fichero, sumarlo a `FICHEROS` y subir el número de `CACHE`.
- `db/`, en orden: tablas `pl_ligas`, `pl_miembros` y `pl_resultados` en el proyecto de Supabase `andalar-projects` (001, 002 y 003, las tres aplicadas). La 002 y la 003 se ejecutaron a mano en el editor SQL el 26-12-2026, así que no salen en el historial de migraciones de Supabase: no volver a aplicarlas. Los resultados se escriben solo con `pl_anotar`; la escritura directa que queda en `js/api.js` es para una base sin la 002 y ya no se usa.
- `js/vendor/supabase.js`: copia fija de supabase-js, la misma que usa `profe-aleman`. Fuentes Barlow y Big Shoulders Display, licencia OFL.

## Reglas
- El calendario copia la hoja del juego, pero gira la vuelta entera: quien jugó en casa en la ida juega fuera. La base de datos guarda siempre el orden de la hoja; `orden()` en `js/liga.js` lo traduce.
- 3 puntos por ganar y 1 por empatar. Desempata la diferencia de goles (manual) y después los goles a favor (añadido). Si todo coincide, comparten puesto.
- Cualquier cuenta de Google puede entrar (la base de datos exige que la sesión se haya abierto con Google, no con contraseña), pero solo ve las ligas que crea o a las que se une con su código de 8 caracteres. Quien se une puede apuntar resultados; solo quien la creó cambia nombres o la borra.

## Diseño
- La hoja impresa sobre tapete verde: papel claro, rótulos negros y fichas de colores. Los tamaños, espacios y colores comunes están en `:root` de `css/estilos.css`; en la tele crece todo porque van en `rem`.
- El móvil es para apuntar y la tele para mirar. Se prueba en 320, 390, 768, 1280, 1920 y 3840 px y con el móvil apaisado.
- Cada liga es un paso del historial (`/#liga=<id>`), así funcionan Atrás y recargar: ver «Botón Atrás» en `js/app.js`.
- Las revisiones de diseño y seguridad se anotan en `REVISIONES.md`.

## Publicación
https://partidos-laliga-sandy.vercel.app. Proyecto de Vercel `partidos-laliga` con directorio raíz `partidos`, publicado desde la rama `partidos-app` con un despliegue manual (no está enlazado al repositorio). Su dirección debe estar en Supabase › Authentication › URL Configuration › Redirect URLs, o Google devolverá a otra app.

## Antes de entregar
`npm test`, `npm run check` `python3 tests/test_ui.py` y `python3 tests/test_sin_red.py`. Si cambia la base de datos, `tests/test_rls.sql` en un Postgres local vacío. Actualizar `CHANGELOG.md`.
