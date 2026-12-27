# Diseño técnico — Juego La Liga digital

## Estructura
- `src/js/board.js` tablero (44 casillas, campo `conf` por casilla), `formations.js` tácticas (datos), `engine.js` motor de reglas puro, `net.js` red, `visual.js` dibujo SVG (camisetas, escudos, dorsos, emblema del centro), `ui.js` interfaz.
- `src/data/*.json` mazos (se extraen con `tools/extraer_mazo.py` desde el `index.html` de cada baraja).
- `build.py` mete todo en un único `dist/index.html` (+ `sw.js`, manifest, icono). Sin framework.

## Arquitectura: anfitrión autoritativo
- El dispositivo **mesa** ejecuta el motor. Los móviles envían *acciones* (`tirar`, `fichar`, `vender`, …) y reciben el **estado público** (`estado`) y, aparte, su **información privada** (`priv`: mano de cartas de acción).
- El anfitrión guarda la partida en `localStorage` (`lj_host_<código>`); si recarga, continúa.
- Los clientes guardan `lj_cli_<código>_<cid>` (su clave, el último nº de orden y la clave de la mesa) para reconectar con `hola`. El anfitrión emite `ping` cada 5 s.

## Seguridad de las salas (v0.13)
- El canal de Realtime es público para quien tenga el código; la protección está en los mensajes (`cripto.js`, WebCrypto; exige https o localhost).
- **La mesa firma todo** (ECDSA P-256). El cliente fija la clave de la mesa: la del enlace (`#CÓDIGO.huella`) o, si se teclea el código, la primera que responde.
- **Cada jugador comparte una clave con la mesa** (ECDH + HKDF → AES-GCM). Sus órdenes van cifradas y numeradas (`n` creciente: no se pueden repetir) y su mano (`priv`) solo la lee él.
- La mesa solo admite de fuera las acciones de `REMOTAS` (net.js); una acción nueva para móviles hay que añadirla ahí. Ids reservados: `cidValido`.
- `limpiar` filtra el estado recibido: solo `nombre`, `tx`, `sig` y `nm` admiten texto libre. Un campo nuevo con texto de usuario debe añadirse a `LIBRES` **y** pintarse con `esc()`.
- **Relevo de la mesa (v0.26)**: una pantalla que mira envía su clave (`pantalla`); quien lleva la partida compara el número de 4 cifras y acepta. La partida y las claves de la mesa viajan firmadas y cifradas para esa pantalla (`cesion`). El contador `g` va en todo lo firmado: los clientes ignoran a una mesa con `g` menor y esta, al ver uno mayor, se retira y sigue como jugador.
- CSP: `build.py` calcula el hash de cada `<script>` y la escribe en un `<meta>`; no valen `onclick=` ni scripts añadidos. Las demás cabeceras están en `digital/vercel.json` (`digital` es la raíz del proyecto en Vercel; GitHub Pages no las admite).
- Riesgo residual: al teclear el código sin enlace, alguien que ya lo conozca podría responder antes que la mesa auténtica.

## Motor
- Estado serializable; cartas por id (`p12` jugador, `a3` acción); `rng` inyectable para tests.
- `aplicar(estado, accion, rng)` devuelve `{ok:true}` o `{ok:false,error}`; nunca lanza por una acción inválida.
- `vistaPublica` oculta mazos y manos; `vistaPrivada` devuelve la mano.

## Casillas por confirmar
Ninguna: la 15 y la 26 son «Ficha defensas». Corregir cualquier casilla es cambiar una línea en `board.js`.

## Sistemas de juego
`formations.js` contiene los 6 sistemas reales como datos (líneas de izquierda a derecha como en la hoja, números de dado y marca `'C'` del capitán). Los marcados con `leyenda: true` (La WM y Jogo Bonito) solo están disponibles con la baraja `leyendas`: usar siempre `paraMazo(mazo)` para ofrecer sistemas. Varios entrenadores pueden compartir sistema. La tabla de jugadas (penalti, libre directo, córner) y las consecuencias por cara de cada futbolista son de la fase 2 y aún no están modeladas.

## Decisiones provisionales (❓)
- Reparto de las dos pilas de mercado: mitades al azar.
- 1 dado por defecto (opción de 2).
- Los que completan 3 vueltas dejan de jugar (opción `seguir`).
- Clausulazo permitido aunque el jugador tenga «sin fichar».

## Máquinas (bots)
`bots.js`: `LJ.bots.decidir(estado)` es una función pura que devuelve la acción del bot al que le toca. El anfitrión (`net.js`, `programarBots`) la ejecuta con retardo y reintenta con una acción segura (tirar/terminar) si fuese rechazada, para no bloquear nunca la partida. Los bots son jugadores normales con `bot:true` e id `botN`; no reciben mensajes privados. `?rapido=1` reduce las pausas para los tests.

## Red
`?red=local` fuerza BroadcastChannel; `&cid=nombre` fija el id del dispositivo para probar varias pestañas en un mismo navegador. Con Supabase hay que rellenar `src/config.js` (URL + clave publicable). La partida va por Realtime Broadcast sin tablas; la única tabla es `lj_jugadores` (cartas, ver abajo).

## Fase 2: liga (v0.9)
- `src/js/liga.js` (`LJ.liga`): calendario por círculo, tamaño con relleno, orden de la tabla y caras sin futbolista: `GENERICAS` (casilla vacía de un entrenador, según las hojas reales) y `RIVAL` (equipo sin entrenador); se piden con `carasSin(linea, conEntrenador)`.
- Estado: `e.liga` {equipos, cal, j, m, tabla, res, sanc} y `e.partido` {l, v, al, marcador, ronda, k, paso, jug}. Fases: `fichajes → jornadas ⇄ extra → final`.
- Acciones nuevas: `dado`, `var`, `jugar_gol90`, `listo`. El actor `'sistema'` mueve a los rivales sin entrenador (solo la mesa; se rechaza de clientes remotos).
- `pendientesPartido(e)` dice quién debe actuar; `autoAccion(e)` lo resuelve para máquinas; si los dos equipos son automáticos, `simular` juega el partido sin registro (`e.mudo`).

## Cartas en la BBDD (v0.11)
- `db/001_esquema.sql` (tablas `lj_jugadores` y `lj_editores`, RLS, trigger de `updated_at`), `db/002_carga_laliga.sql` y `db/003_carga_champions.sql` (carga inicial desde los JSON). Los `src/data/*.json` siguen siendo el respaldo sin conexión y la fuente de la carga inicial.
- Baraja `original` (juego de mesa real): la fuente es `tools/mazo_original.py`, que genera `src/data/original.json` y `db/005_carga_original.sql`; ahí están anotadas las cartas impresas con error y cómo se han traducido. Comparte colores y música con `laliga`.
- Baraja `leyendas`: la fuente es `tools/mazo_leyendas.py`, que genera `src/data/leyendas.json` y `db/008_carga_leyendas.sql`. Sus cartas llevan además `era` (época), que no está en la BBDD, y sus selecciones `r:1` (camiseta de época). Las cartas se pintan con la clase `ley`.
- `db/006_reequilibrio.sql` sale de `tools/reequilibrar.py` (fórmula de puntos por cara y precio, documentada en el propio fichero) y `db/007_ajustes_cracks.sql` de `tools/ajustes_cracks.py` (retoques a mano de cracks, encima de lo anterior). `002` y `003` son la carga inicial histórica: en una BBDD nueva hay que ejecutar todos en orden.
- `mazodb.js`: `refrescar()` baja las filas por REST con la clave publicable, las guarda en `localStorage` (`lj_mazodb_v1`) y las aplica sobre `LJ_MAZOS` antes de `cargarMazo`; solo actualiza cartas existentes y descarta filas inválidas. `guardar()` usa el cliente de Supabase con sesión (`storageKey lj-editor-auth`, en `sessionStorage`: dura hasta cerrar la pestaña).
- `editor.js`: vista `LJ.ui.vistas.editor`; lista, filtros, hoja de edición con vista previa (carta temporal `__ed` en el mazo activo).
- Acceso: Google (OAuth con PKCE, vuelve a la misma página con `?code=`, sin tocar el hash de las salas) o invitado (`lj_invitado` en localStorage). Requiere el proveedor Google activado en Supabase Auth y la URL de la app en las URLs de redirección permitidas.
- Permisos (mínimos desde `db/004_seguridad.sql`): lectura `anon`, sin `updated_by`; `update` solo a usuarios en `lj_editores` y solo sobre las columnas de la carta.
- Para añadir otra cuenta editora: `insert into lj_editores values ('<uuid de auth.users>')`.

## Interfaz y resoluciones (v0.12)
- `app.css` empieza por los tokens (`--fs-*`, `--sp-*`, `--r-*`, `--tap`, colores por mazo) y acaba con las reglas por resolución. Todo se mide en `rem`, y `1rem` crece con la pantalla. `--acc` (amarillo) es solo para la acción principal; lo seleccionado usa `--th`.
- `medir()` publica las alturas reales de cabecera y barra (`--toph`, `--barh`); con ellas se calcula `--ringw` para que el tablero quepa entero en apaisado.
- La letra de las cartas usa consultas de contenedor (`cqw`). Los navegadores sin soporte (teles de antes de 2023, aprox.) usan `--cw`.
- `render()` repinta todo, así que guarda y recupera foco (`claveFoco`/`enfocar`), textos y desplegables. Todo `div` con `data-a` necesita `role="button"` y `tabindex="0"`.
- Preguntas al usuario: `LJ.ui.dialogo({...})`, nunca `prompt`/`confirm`.
