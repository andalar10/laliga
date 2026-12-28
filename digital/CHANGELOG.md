# CHANGELOG — Juego La Liga digital (PWA multijugador)

Registro de **funcionalidades** (no de commits técnicos). Cada entrada lleva su lista de comprobaciones anti-regresión.

## v0.30 — Narrador con mejor pronunciación y prioridades · 2026-12-28

- La voz de **LALIGA Radio** pronuncia los nombres extranjeros con un diccionario por baraja (`src/narrador/*.json`) y lee bien marcadores, formaciones, minutos y dinero. En pantalla no cambia nada.
- **Los goles, penaltis, rojas y el VAR tienen prioridad**: cortan el comentario que esté sonando en lugar de esperar detrás de él. Lo que se queda viejo ya no se lee.
- La voz sigue siendo la del dispositivo. Queda preparada, y apagada, una voz en la nube (`narrador` en `config.js`), que no envía los nombres de los entrenadores.
- `src/js/narrador.js` es un fichero compilado: se genera desde el proyecto `narrador` y no se edita a mano. La caché de la app pasa a `lj-v31`.

### Comprobaciones anti-regresión (añadidas)
68. `tests/test_narrador.py`: el texto en pantalla no lleva fonética, un gol corta el comentario, el resultado no suena antes de que pare el dado, y los botones de voz y narración callan al instante.
69. `grep`: `LJ.narrador` en `ui.js` (`decir`, `callar`, `disponible`, `baraja`); `narrador` en `build.py`.

## v0.29 — Resumen al terminar cada partido y contador de tiradas · 2026-12-28

- Tras la última tirada ya no se salta al tablero: sale el **final del partido**, con el resultado, quién gana, los **autores de los goles** (y asistencias, penaltis, propia puerta, VAR y cartas), los expulsados, la última jugada y la clasificación.
- Se queda en pantalla hasta pulsar **Seguir**. Si jugaban dos personas, espera a las dos; la mesa puede seguir por todos. Los partidos entre máquinas no paran.
- En los fichajes entre jornadas, la cabecera y la tabla de entrenadores enseñan la **tirada (0/2, 1/2, 2/2)** en lugar de «vuelta 3/3». Durante los partidos, la vuelta ya no sale.
- «Pasar la mesa a una tele» baja al final de la Mesa, para no quitar sitio durante la partida.
- El botón se activa un momento después, para no saltarse el resumen con un toque de más al dado.
- **Partidos pulsables**: en el calendario de la Liga, cada partido jugado abre su resumen, también los de las máquinas.
- **Estadísticas de la liga**: más valiosos, goleadores, más acciones buenas y los peores, con su equipo y precio. Al tocar un futbolista se ve su carta. Están en la pestaña Liga durante toda la liga y destacadas al terminar.
- **Duración**: tiempo de juego de los fichajes, de la liga y total, sin contar parones de más de 10 minutos.
- Corregido: en los penaltis en contra, la radio daba como goleador al defensa que había hecho la falta.
- La caché de la app pasa a `lj-v30`.

### Comprobaciones anti-regresión (añadidas)
66. `tests/test_engine.js`: estadísticas iguales a la suma de los resúmenes, reloj con parones y tamaño del estado; paso `fin` (espera a las personas, la mesa puede seguir, no cuenta dos veces) y goles anotados iguales al marcador en ligas completas.
67. `tests/test_resumen.py`: resumen en móvil, tableta, ordenador y tele; autores, VAR y expulsados; botón retardado; dos personas; «Seguir» desde la mesa y paso al tablero.

## v0.28 — La carta robada enseña la cuenta · 2026-12-28

- Las cartas de acción que mueven dinero (sanciones, ingresos y fin de contrato) enseñan **la cuenta de la tirada**: lo que tenías, lo cobrado al pasar por SALIDA si pasaste, la carta y lo que te queda.
- Si no llega para pagar, dice cuánto falta y que hay que vender futbolistas; se actualiza con cada venta.
- Las reglas no cambian: SALIDA se cobra antes de resolver la casilla. La caché de la app pasa a `lj-v29`.

### Comprobaciones anti-regresión (añadidas)
65. `tests/test_carta_accion.py`: la cuenta con SALIDA (3 + 6 − 7 = 2), sin SALIDA, con deuda y tras vender; sin cuenta en las cartas que no mueven dinero.

## v0.27 — «Sigue hasta el final» por defecto · 2026-12-28

- En las partidas nuevas, «Al completar las vueltas…» viene marcado en **«sigue hasta el final»**: quien acaba sus vueltas sigue jugando turnos hasta que las completan todos. «Deja de jugar» se puede elegir igual que antes.
- Las partidas ya creadas conservan la opción que tenían. La caché de la app pasa a `lj-v28`.

### Comprobaciones anti-regresión (añadidas)
64. `tests/test_engine.js`: el valor por defecto de `finVueltas` es `seguir`.

## v0.26 — Crear la partida en el móvil y pasar la mesa a la tele después · 2026-12-27

- **Crear partida para varios** ofrece dos caminos: «Jugar desde aquí» (creas la partida y juegas en el mismo dispositivo) o «Esta pantalla es la mesa» (como hasta ahora).
- **La tele es opcional y puede llegar tarde**: escribe en ella el código, en «Ver la mesa en esta pantalla» o en la propia sala que abre `?tele`. El móvil que lleva la partida pregunta si esa pantalla debe ser la mesa.
- Al aceptar, **la partida pasa entera a la tele**, en la sala o ya empezada: mismo código, mismas cartas y mismos jugadores. El móvil sigue como un jugador más y se puede bloquear sin parar a los demás.
- Las dos pantallas enseñan un número de 4 cifras para comprobar que se le pasa a la correcta. La partida viaja cifrada. Si la tele no responde, sigue en el móvil.
- Si se elige «Solo mirar», la tele queda de segunda pantalla y puede volver a pedirlo.
- La caché de la app pasa a `lj-v27`.

### Comprobaciones anti-regresión (añadidas)
62. `tests/test_relevo.py`: crear y jugar desde el móvil; relevo en la sala y a mitad de partida; mismo estado y misma mano; el móvil sigue jugando; tercer jugador sin reconectar; rechazo y nueva petición; pantalla que no responde; copia antigua que se retira; intruso sin permiso; y diseño en móvil y tele.
63. `grep`: `ceder`, `otraMesa`, `pedirMesa` en `net.js`; `crearJugar`, `alRelevo`, `avisoPantalla`, `traer` en `ui.js`.

## v0.25 — Archivar partidas y borrar varias a la vez · 2026-12-27

- **Archivar** (📥) aparta una partida de «Tus partidas» sin perder nada. Queda en «Archivadas», desde donde se recupera o se consulta.
- **Ver una archivada** enseña cómo quedó o cómo está (tablero, equipos, liga y registro) en modo **solo consulta**: no avanza ni juegan las máquinas. Desde ahí se puede recuperar y seguir.
- Los móviles guardan la última imagen pública de cada partida: se puede consultar aunque la mesa esté apagada, también cuando ya ha terminado.
- **Organizar**: se marcan las que se quieran, todas o las terminadas, y se archivan o se borran juntas. Borrar pide confirmación y distingue las que se borran para todos (este dispositivo es la mesa) de las que solo salen de la lista. Sustituye a la papelera de cada fila.
- `?tele` no reabre sola una partida archivada. La caché de la app pasa a `lj-v26`.

### Comprobaciones anti-regresión (añadidas)
60. `tests/test_organizar.py`: marcar sueltas, todas y terminadas; cancelar no borra nada; solo desaparecen las marcadas; archivar, consultar sin que cambie lo guardado, recuperar y seguir; consulta en el móvil con la mesa apagada; teclado; y diseño en todos los tamaños.
61. `grep` en `ui.js`: `hojaOrganizar`, `borrarPartidas`, `archivar`, `consultar`, `guardarFoto`. (`olvidar` desaparece.)

## v0.24 — Botón para descargar la app · 2026-12-27

- **«Descargar la app»** en el inicio, junto a «Compartir el juego». Deja el juego instalado con su icono y a pantalla completa, sin tienda.
- Donde el navegador lo permite (Chrome, Edge…), abre directamente su ventana de instalación. En iPhone, iPad y los demás navegadores explica los pasos.
- No sale si ya se está usando la app instalada ni en los navegadores de tele, que no pueden instalarla.
- La caché de la app pasa a `lj-v25`.

### Comprobaciones anti-regresión (añadidas)
58. `tests/test_instalar.py`: manifiesto válido, ventana del navegador, rechazo e intento posterior, pasos en iPhone, iPad, Android y ordenador, oculto en la app instalada y en la tele, y diseño en todos los tamaños.
59. `grep` en `ui.js`: `beforeinstallprompt`, `instalable`, `pasosInstalar`.

## v0.23 — QR para unirse y varias partidas a la vez · 2026-12-27

- **QR en la mesa**: la sala enseña un código QR grande junto al código de 6 letras. Se apunta con la cámara del móvil o la tableta y se abre la sala; solo queda poner el nombre. También está en «Compartir» (de la sala y del juego).
- El QR se genera en el propio dispositivo, sin servicios externos, y lleva la huella de la mesa, como el enlace.
- Quien llega por el QR ve primero «Unirme a la sala…», aunque tenga otras partidas a medias.
- **Tus partidas**: el inicio lista todas las partidas del dispositivo, como mesa, jugador o segunda pantalla, con quién juega, por dónde van y cuándo se tocaron. Se sigue cualquiera, se crean más y se borran de una en una, con confirmación.
- Al salir, la partida queda en pausa y guardada; los móviles la conservan también en su lista. Cada partida avanza solo mientras su mesa la tiene abierta.
- Reaparecen las partidas antiguas que seguían guardadas en el dispositivo. Una sala en la que no entró nadie no se guarda.
- `?tele` sigue abriendo la última partida sin terminar; si la última acabó pero hay otras a medias, enseña la lista.
- Si no queda sitio para guardar, se avisa. La caché de la app pasa a `lj-v24`.

### Comprobaciones anti-regresión (añadidas)
56. `tests/test_partidas.py`: QR leído de la captura en móvil, tableta, ordenador y TV; llegada por QR; dos partidas alternadas en mesa y móvil sin mezclarse; borrar una sin tocar la otra; lista larga; `?tele` con varias.
57. `grep`: `qrHTML`, `listaPartidas`, `partidas()`, `apuntarCli` en `ui.js`; `guardadas`, `borrar` en `net.js`; `vendor/qrcode.js` en `build.py`.

## v0.22 — Baraja «Leyendas del fútbol» y tácticas de leyenda · 2026-12-25

- **Cuarta baraja: «Leyendas del fútbol»**, con 160 futbolistas históricos de 32 selecciones (de Zamora y Meazza a Messi y Modrić). Cada carta lleva su selección y su época.
- **Mismo equilibrio que la original**: 20 porteros, 47 defensas, 49 medios y 44 delanteros, la misma suma de precios en cada posición y la misma fórmula de acciones por precio. Maradona, Di Stéfano, Cruyff, Zico y otros organizadores van de medios.
- **Habilidades de crack por niveles**, como en LaLiga y Champions: Yashin, Salvador 1-2-3; Maldini, Muralla 1-2-3; Pelé, Messi y Cristiano, Killer 1-2-3.
- **Dos tácticas de leyenda**, solo con esta baraja: **La WM (3-2-5)** y **Jogo Bonito (4-2-4)**. Salen al azar o se eligen, como las demás. Si se cambia de baraja en la sala, se sueltan.
- **Aspecto propio**: cromos de papel crema con camisetas de cordones, dorso de cuero con laurel, tablero de madera con casillas de papel y balón antiguo en el centro. Las tácticas de leyenda se enseñan en una pizarra con su dibujo a tiza y su historia.
- La música es la de LaLiga. Las otras tres barajas y los seis sistemas de siempre no cambian. La caché de la app pasa a `lj-v23`.

### Comprobaciones anti-regresión (añadidas)
53. `tests/test_engine.js`: reparto y dinero por posición iguales a los de la original, tácticas de leyenda solo con su baraja (elegidas y al azar), y partidas y ligas completas también con ella.
54. `tests/test_leyendas.py`: elegir la baraja y La WM, pizarra en la sala y en «Mi equipo», cinco delanteros, y sin scroll horizontal en móvil, tableta, ordenador y TV.
55. `grep`: `paraMazo` en `formations.js` y `engine.js`; `placaTactica`, `balonCuero` en `visual.js`; `.carta.ley` y `.placa` en `app.css`.

## v0.21 — Dorso propio para la baraja original · 2026-12-25

- **La baraja «26-27 original» estrena dorso**: verde césped, con líneas de campo y el rótulo «FUTBOLISTAS» a lo largo, en la línea de las cartas del juego de mesa. Antes era igual que el de LaLiga salvo una palabra.
- Se ve al elegir mazo, en la sala, en las pilas de la mesa y en la etiqueta del mazo en juego.
- Los dorsos de LaLiga, de Champions y de las cartas de acción no cambian.
- La caché de la app pasa a `lj-v22`.

### Comprobaciones anti-regresión (añadidas)
51. `tests/test_dorso.py`: un dorso distinto por mazo y el de acción igual en todos.
52. `grep`: `tema === 'original'` en `visual.js`; `.dorso.th-original` en `app.css`.

## v0.20 — Acceso directo para la tele · 2026-12-25

- **Dirección directa a la Mesa**: `https://laliga-one.vercel.app/?tele` abre la Mesa sin pasar por el inicio, para ponerla como página de inicio del navegador de la tele.
- **Sigue donde estaba**: si esa pantalla llevaba una partida sin terminar, vuelve a ella con el mismo código; si no hay ninguna o ya acabó, abre una sala nueva.
- «Salir» lleva al inicio de siempre. Un enlace de sala, o una partida en la que el dispositivo iba como jugador o como segunda pantalla, tienen preferencia y muestran el inicio.
- Antes de abrir la sala se ponen al día las cartas (4 segundos de espera como mucho).
- La caché de la app pasa a `lj-v21`.

### Comprobaciones anti-regresión (añadidas)
49. `tests/test_tele.py`: sala nueva, misma sala y partida al recargar, sala nueva si terminó, salir, preferencia del enlace y de la sesión de jugador, espera máxima sin red, y el inicio normal sin `?tele`.
50. `grep` en `ui.js`: `modoTele`, `entrarTele`, `arrancando`.

## v0.19 — Habilidades de crack por niveles · 2026-12-25

- **Killer, Muralla, Visión de juego y Pase de oro van por niveles**, como Salvador: 1, 1-2 o 1-2-3. Cuando toca, se tira el dado y actúan si sale uno de sus números.
- **Killer** marca de rechace si el portero para el tiro, o repite una acción mala. **Pase de oro** deja al delantero solo ante el portero. **Muralla** puede actuar en todos los tiros, no solo en uno por partido.
- **Niveles según lo determinante que es cada uno**: Courtois recupera Salvador 1-2-3 y tiene las mismas paradas que Oblak y Donnarumma (Salvador 1-2); Mbappé y Haaland, Killer 1-2-3; Van Dijk, Muralla 1-2-3.
- El **editor** ofrece los tres niveles de las habilidades de cada posición y no deja mezclar dos niveles de la misma.
- La baraja original sigue sin habilidades de crack. La caché de la app pasa a `lj-v20`.

### Comprobaciones anti-regresión (añadidas)
47. `tests/test_engine.js`: cada habilidad, en cada nivel y con cada número del dado; todas las cartas con habilidad de crack llevan nivel.
48. `grep`: `nivel(`, `pideCrack`, `murallaDe` en `engine.js`; `case 'crack'` en `engine.js` y `ui.js`. (Sustituye a `rechace` de la comprobación 40.)

## v0.18 — Compartir el juego · 2026-12-25

- **Compartir el juego** desde la pantalla de inicio: muestra la dirección de la app (también si está instalada), y permite copiarla, enviarla por WhatsApp o abrir el menú de compartir del dispositivo.
- **Compartir la sala**: las mismas opciones con el enlace de la partida, junto a «Copiar enlace», que sigue igual.
- La caché de la app pasa a `lj-v19`.

### Comprobaciones anti-regresión (añadidas)
45. `tests/test_compartir.py`: enlace del juego y de la sala (con código y huella), copiar, WhatsApp, menú del dispositivo, Escape y sin scroll horizontal en móvil, tableta, ordenador y TV.
46. `grep` en `ui.js`: `compartir`, `compartirJuego`, `compartirSala`, `copiarLink`, `enlaceSala`.

## v0.17 — Música propia para la fase 1 · 2026-12-25

- **Música de fondo en la fase 1**: mientras se forman los equipos suena «Funked Up», de Joth (funk instrumental, licencia CC0, [OpenGameArt](https://opengameart.org/content/funked-up)), con las tres barajas. Suena más baja que las otras, para oír bien el dado y los efectos, y se repite sin corte.
- **La sala y los partidos no cambian**: siguen con la canción de LaLiga o la de Champions, según la baraja.
- Se silencia con el mismo botón 🎵. Si el fichero no carga, suena la música sintetizada.
- La caché de la app pasa a `lj-v18`.

### Comprobaciones anti-regresión (añadidas)
43. `tests/test_musica.py`: qué pista suena en sala, fase 1 y liga con cada baraja, bucle exacto de 32 compases, silenciar y reactivar, y música sintetizada si falta el fichero.
44. `grep` en `audio.js`: `sonarFase1`, `cargarFase1`, `sintetizar`, `default-laliga`, `default-champions`.

## v0.16.2 — Haaland, más goleador · 2026-12-25

- **Haaland** (Champions) pasa de 26 a 32 M, con tres caras de tiro a puerta en lugar de una. Conserva «Killer».
- La caché de la app pasa a `lj-v17`.

## v0.16.1 — Cracks mejor diferenciados · 2026-12-25

- **Raphinha muy por encima de Vinícius** en LaLiga y Champions: Raphinha a 36 M con «Killer»; Vinícius a 26 M y sin «Killer».
- **Porteros escalonados**: Courtois sigue siendo el mejor, pero equilibrado con los grandes cracks de campo («Salvador 1-2»). Oblak y Donnarumma bajan a «Salvador 1»; Unai Simón, sin «Salvador» y a 26 M; Neuer sube a 22 M.
- La baraja original no cambia. La caché de la app pasa a `lj-v16`.

### Comprobaciones anti-regresión (añadidas)
42. `tests/test_engine.js`: Courtois es el portero más caro y con mejor «Salvador»; Vinícius no tiene «Killer» y Raphinha cuesta más que él.

## v0.16 — Baraja «LALIGA 26-27 original» y casillas vacías como en el juego real · 2026-12-25

- **Nueva baraja «LALIGA 26-27 original»**: los 160 futbolistas del juego de mesa (8 por equipo) con su precio, acciones y habilidades reales. Se elige al crear la partida, junto a las otras dos.
- **Courtois corregido**: su carta impresa trae acciones de delantero; aquí es el mejor portero de la baraja (5 paradas y experto en penaltis) y cuesta 40 M.
- **LaLiga y Champions reequilibradas** con la original como referencia: precios de 6 a 40 M (antes hasta 60), más variedad de acciones, sobre todo en defensas, y mejores cartas cuanto más cuestan.
- **Habilidades de crack nuevas**: «Muralla» (defensas) tapa un tiro por partido y «Pase de oro» (medios) da otra oportunidad al delantero que asiste. «Killer» caza además un rechace por partido. Más cracks y veteranos ilustres las tienen. La sala explica qué hace cada una y permite quitarlas todas.
- **Casillas sin futbolista mucho más flojas**: usan las seis acciones impresas en las hojas de sistemas de juego. Antes eran mejores que muchos fichajes.
- Los rivales sin entrenador juegan como hasta ahora.
- La caché de la app pasa a `lj-v15`.

### Comprobaciones anti-regresión (añadidas)
38. `tests/test_engine.js`: las seis acciones de cada casilla vacía, el reparto 20/47/49/44 de la original y Courtois como mejor portero; las simulaciones alternan las tres barajas.
39. `python3 -I tools/mazo_original.py`: 160 cartas, 8 por club, sin dorsales repetidos y sin pase atrás en defensas.
40. `grep`: `carasSin` en `liga.js`, `engine.js` y `ui.js`; `murallaDe`, `rechace` y `Pase de oro` en `engine.js`; `HAB_CRACK` en `ui.js`.
41. `tests/test_engine.js`: Muralla, Pase de oro y rechace de Killer; precios de 6 a 40 M y cada habilidad de crack en su posición.

## v0.15 — Alineación antes del partido, fichajes en las noticias y filas a la vista · 2026-12-23

- **Alineación antes de cada partido**: el partido no arranca hasta que cada entrenador pulsa «Alineación lista». Mientras, ve su campo y sus suplentes, los cambia de sitio tocándolos y recibe aviso de sancionados, «Tarjeta roja» y «Baja forma física». Las máquinas confirman solas.
- **Salvador, como debe ser**: el portero tira *antes* de cantar gol. Si acierta, lo salva in extremis y el marcador no se mueve; si falla, se canta el gol y ya se puede usar el VAR. Antes se cantaba el gol y luego se anulaba.
- **Narración opcional**: la mesa puede quitarla o ponerla en las opciones de la sala, en 🎵 o en el propio partido. Sin ella no hay esperas de radio, el dado es más breve y se ven las últimas jugadas en su lugar.
- **Últimas jugadas de la Mesa**: los fichajes, clausulazos y ventas salen destacados con el color de cada entrenador. Las líneas de trámite (de quién es el turno, fin de turno, permiso para fichar) solo quedan en Registro, y se ven 12 jugadas (24 con los entrenadores contraídos).
- **Eliminación de fila**: antes de jugar la carta se ven los futbolistas de las dos filas, una al lado de la otra.
- **Mi equipo**: el número de la pestaña lleva ahora el dibujo de una carta (🃏1), porque cuenta las cartas de acción guardadas.
- **Dado discreto**: en Tablero, Mesa y Partido se ve en grande; en Mercado, Mi equipo, Rivales, Liga y Registro, o con una ficha abierta, sale pequeño en una esquina y deja ver y tocar la pantalla.
- La caché de la app pasa a `lj-v14`.

### Comprobaciones anti-regresión (añadidas)
34. `tests/test_carta_accion.py`: la carta de fila enseña los 8 futbolistas y renueva la fila elegida; el fichaje sale destacado en la Mesa y sin líneas de trámite; el dado es grande en Tablero y pequeño en el resto.
35. `tests/test_engine.js`: paso `alineacion` (se recoloca antes, no durante; no se tira hasta que confirman los dos). `tests/test_ui_solo.py` lo recorre en pantalla. Salvador no toca el marcador hasta fallar; `narracion` se cambia a mitad de partida y el resto de opciones no.
36. `tests/test_partido.py`: a velocidad real, alineación previa, Salvador antes del gol y tiempos con y sin narración.
37. `grep` en `ui.js`: `prepararAlineacion`, `filasHTML`, `hojaFilas`, `noticias`, `tamDado`; `narra`, `btnNarrar`; `saque`, `salvadorDe`, `cantarGol` en `engine.js`.

## v0.14 — Dinero siempre visible en el mercado y cartas de acción a la vista · 2026-12-23

- **Mesa: bloque de entrenadores contraíble** (dinero, vuelta y plantilla). Al contraerlo suben las últimas jugadas y se ven hasta 20 en lugar de 8. El dispositivo recuerda la elección.
- **Dinero en el mercado**: «Tienes X M» queda fijo arriba mientras se recorren las cartas. Bajo cada botón «Fichar» se lee cuánto te quedaría o cuánto te falta. En la cabecera, un nombre largo ya no tapa el dinero.
- **Carta de acción robada**: al pararse el dado se abre en grande, con su efecto, lo que ha provocado y dónde queda. Se puede jugar desde ahí si procede, y volver a verla con «🃏 Ver carta» hasta terminar el turno.
- **Sigue siendo secreta**: solo la recibe quien la roba. Si juegas desde la pestaña Mesa con más personas, no se abre sola.
- **Mi equipo** muestra en su pestaña cuántas cartas de acción tienes guardadas, y un botón que lleva hasta ellas.
- La caché de la app pasa a `lj-v13`.

### Comprobaciones anti-regresión (añadidas)
32. `tests/test_carta_accion.py`: cada tipo de carta se enseña una vez, no viaja en el estado público, no se abre sola en la Mesa compartida, y el dinero sigue visible al bajar por el mercado en móvil; el bloque de entrenadores de la Mesa se contrae, se recuerda y se vuelve a abrir.
33. `grep` en `ui.js`: `saldoHTML`, `usoAccion`, `hojaRobada`, `avisarRobada`, `plegarMarcador`; `robada` en `engine.js`.

## v0.13 — Seguridad de las salas y del editor · 2026-12-22

- **Salas protegidas**: nadie puede hacerse pasar por la mesa ni por otro entrenador, mover a las máquinas, repetir una jugada ajena ni leer las cartas de acción de otro, aunque conozca el código.
- **Código de sala de 6 letras** (antes 4). El enlace que se copia incluye además una huella que identifica a la mesa auténtica.
- **Corregida la inyección de código** a través de los datos de la sala, y política de contenido (CSP) que impide ejecutar scripts ajenos.
- **Sesión del editor solo hasta cerrar la pestaña**; se borran las que hubieran quedado guardadas en el dispositivo.
- **BBDD**: permisos mínimos sobre `lj_jugadores` y `lj_editores`, límites de longitud en los textos y se deja de publicar quién editó cada carta (`db/004_seguridad.sql`).
- Cabeceras de seguridad en Vercel y acciones de GitHub fijadas por commit.
- Las partidas con varios móviles empezadas en versiones anteriores no se pueden continuar; las de un solo jugador, sí. Todos los dispositivos deben tener esta versión.
- La caché de la app pasa a `lj-v12`.

### Comprobaciones anti-regresión (añadidas)
30. `tests/test_seguridad.py`: suplantación, órdenes sin clave o repetidas, expulsión, manos cifradas, estado falso, inyección, CSP, enlace con huella y reanudación de móvil y mesa.
31. `grep`: `cidValido`, `limpiar`, `verificar` en `cripto.js`; `REMOTAS`, `procesar` en `net.js`; `deHash`, `enlaceSala` en `ui.js`; `sessionStorage` en `mazodb.js`; `@CSP@` en `index.template.html`.

## v0.12 — Rediseño multirresolución (móvil, tableta, ordenador y tele) · 2026-12-22

- **Inicio con una sola acción principal**: «Jugar contra la máquina» (o «Volver a la partida» / «Unirme» si vienes de una partida o de un enlace). El resto queda en segundo plano y se quitan los textos técnicos.
- **Móvil**: secciones en una barra inferior, cabecera de una línea, y botones de 44 px como mínimo. El sonido pasa a la cabecera y ya no tapa contenido.
- **Tu próxima tirada**: bajo el tablero se ve en grande dónde caerías con cada número del dado (2 a 12 si se juega con dos dados). La ficha de cada casilla permite pasar a la anterior y la siguiente.
- **Mercado legible**: en móvil y tableta, tiras con las 6 caras del dado, club y habilidades; en ordenador y tele, cartas completas de cuatro en cuatro. El botón «Fichar» solo aparece cuando la casilla da permiso para fichar.
- **Cartas sin cortes**: la letra depende del ancho real de la carta (antes en el móvil se perdía la sexta cara).
- **Apaisado y tele**: el tablero cabe entero con el resto al lado; en el partido, la decisión y la radio van en paralelo. En pantallas de 1800 px o más, margen de seguridad del 5 %, y la letra crece con la pantalla.
- **Teclado y mando**: flechas para moverse, Intro para pulsar, Esc o «volver» para cerrar; foco muy visible que no se pierde cuando la partida avanza.
- **Vender pide confirmación.** El nombre y la salida de la partida usan ventanas propias en lugar de las del navegador.
- **Estados**: indicador de espera, «Guardando…» en el editor y avisos cuando no hay cartas, descartes o resultados.
- **Color**: el amarillo queda para la acción principal; lo seleccionado usa el color del mazo. Los números de las casillas tienen contraste suficiente. Se respeta «reducir movimiento».
- Los desplegables abiertos (alineaciones, calendario) y el texto a medio escribir se conservan cuando la pantalla se actualiza.
- La caché de la app pasa a `lj-v11`.

### Comprobaciones anti-regresión (añadidas)
28. `tests/test_ux.py`: a 360, 820, 1180, 1440, 1920 y 3840 px no hay desplazamiento horizontal, controles de menos de 44 px ni cartas cortadas; tablero entero en apaisado; teclado, foco, Esc y confirmación de venta.
29. `grep` en `ui.js`: `dialogo`, `proximas`, `claveFoco`, `moverFoco`, `atras`, `medir`, `partesPartido`, `pedirVenta`. No debe haber `prompt(` ni `confirm(`.

## v0.11 — Editor de jugadores y defensas sin pase atrás · 2026-12-21

- **🃏 Editor de jugadores** (botón en la pantalla de inicio): se ve la carta completa de todos los futbolistas de la baraja elegida (LaLiga o Champions), con orden por **precio**, **valoración** (Gold > Silver > Estándar y, a igualdad, por precio), nombre, club o posición, en ambos sentidos; filtros por posición, club y búsqueda por nombre/habilidad.
- **Editar una carta**: al tocarla se abre una hoja con vista previa en vivo y campos para nombre, camiseta, dorsal, precio, posición, valoración, club, las 6 caras del dado y las habilidades. Las caras ofrecidas dependen de la posición (el portero solo PARADA/GOL ENCAJADO; el defensa nunca PASE ATRÁS).
- **Jugadores en la BBDD**: tabla `lj_jugadores` (una fila por carta y baraja, con las caras y habilidades) en Supabase `andalar-projects`; lectura pública y edición solo para las cuentas Andalar de `lj_editores` (inicio de sesión dentro del editor). La BBDD rechaza además un defensa con pase atrás. Scripts SQL en `db/`.
- **Acceso al abrir la app**: tarjeta inicial «¿Quién eres?» con *Entrar con Google* o *Continuar como invitado* (se recuerda). Con sesión se ve el correo y si tiene permiso de edición; el invitado puede jugar y ver las cartas, pero no guardar cambios. Solo las cuentas de `lj_editores` (Andres Alarcon y andalar.soft, por ahora) pueden editar. El editor también admite correo y contraseña.
- **El juego usa la BBDD**: al abrir, descarga las cartas, las guarda en el dispositivo y las usa en lugar de las de serie; sin conexión o sin datos se usan los mazos incluidos en la app. Una partida en curso no cambia de cartas.
- **Los defensas no tienen «pase atrás»**: se quitó de las cartas de defensa (66 en LaLiga y 33 en Champions; cada cara PA pasó a otra de las acciones que esa carta ya tenía, con `tools/quitar_pa_defensas.py`) y de las caras genéricas de defensa (ahora AM, AD, AM, AM, PB, PB). Los medios y delanteros lo conservan. Efecto: los defensas pierden algo más el balón (más PB); se puede afinar desde el editor.
- Nombres corregidos desde el artefacto de revisión: Raţiu, Raúl de Tomás, Ruiz de Galarreta.
- La caché de la app pasa a `lj-v9`.

### Comprobaciones anti-regresión (añadidas)
25. `tests/test_editor.py` (BBDD simulada): acceso inicial (Google con PKCE e invitado recordado), 170/160 cartas, orden por precio y por valoración en ambos sentidos, filtros, ningún defensa con pase atrás, inicio de sesión, vista previa, guardado (PATCH con precio y nombre) y bloqueo para un usuario sin permiso.
26. `tests/test_engine.js`: ninguna carta de defensa (ni caras genéricas) contiene `PA`.
27. `grep`: `LJ.mazodb` (`refrescar`, `guardar`, `validar`, `entrar`, `entrarGoogle`, `invitado`, `iniciar`) y `sesionCard` en `ui.js` en `mazodb.js`; `LJ.editor` y `UI.vistas.editor` en `editor.js`; `abrirEditor` en `ui.js`. Siguen las anteriores y pasan `test_engine.js` (30 y 150), `test_ui.py`, `test_ui_solo.py`.

## v0.10 — Repaso visual (UX) · 2026-12-20

- **Cartas nuevas**: marco por rareza, camiseta y escudo dibujados con los colores del club, precio, posición, 6 caras de dado y habilidades con iconos. Tres tamaños (completa, media en el campo/suplentes, tira en el centro de la mesa).
- **Dorso por mazo** para saber siempre con qué cartas se juega: LaLiga (rojo con ⚽) y Champions (azul con estrellas y 🏆), más un dorso dorado para las cartas de acción. Se ve en la sala (selector de mazo con los dorsos), en la cabecera y en las pilas del tablero.
- **Tablero con tema**: el centro cambia según el mazo (campo de césped con el logo del juego en LaLiga; noche azul con estrellas y copa en Champions). Casillas con color por tipo, número, icono y fichas con la inicial de cada entrenador.
- **Casilla en grande**: al caer en una casilla, el centro del tablero muestra su icono, nombre y qué significa, y la casilla queda resaltada.
- **Pilas en el centro** (pila 1, pila 2, acciones, descartes), bote y turno visibles; **dado con puntos** y animación de tirada; logo en la cabecera y en la pantalla de inicio.
- La caché de la app pasa a `lj-v4`.
- **Cambio de fila**: al caer en la casilla se abre solo el Mercado con las dos filas a la vez (nombre, posición, club y precio de cada futbolista) y un botón «Renovar fila» encima de cada una, para decidir cuál renovar.
- **Cartas de acción secretas**: en «Últimas jugadas» y en el Registro ya no se ve qué carta de acción roba un rival (solo «roba una carta de acción»); quien la roba la ve en su mano. Las de efecto inmediato (contrato, sanciones, ingresos) siguen siendo públicas.
- **Fase 2 (partidos)**: en el panel del partido se ve la carta del futbolista que actúa junto al texto del paso; la clasificación cabe en el móvil y muestra 🥇🥈🥉 al acabar, con el campeón destacado en dorado. `tests/shots_fase2.py` simula una liga y saca capturas de cada paso.
- **Partido más claro**: al tirar para elegir futbolista se ven los de esa línea con el número (o números) del dado que les toca; al tirar la acción se ven las 6 caras con su número, icono y texto completo (también las acciones del sistema si la casilla está vacía). «Últimas jugadas» se reduce a 4 líneas pequeñas.
- **📻 Radio en directo (fase 2)**: cada jugada se narra con los nombres de los futbolistas («Fran Beltrán abre el juego y el balón llega a André Silva…», «¡¡¡GOOOOOL de Máquina 3!!! Julián Álvarez bate a Courtois tras el pase de Sancet»), con recuadro dorado y «¡GOOOOL!» grande en los goles. Opción 🎙️ de voz (síntesis de voz del dispositivo en español). El ritmo se frena: las máquinas esperan según lo largo de la narración y el botón del dado se bloquea unos segundos («Escucha la jugada…»).
- **🎵 Música y efectos**: música de fondo distinta para la sala de LaLiga y la de Champions, para la fase 1 y para la liga (con ambiente de estadio), y efectos (dado, silbato, gol, parada, roja). Botón 🎵 flotante para silenciar música, efectos y voz por separado (se recuerda). Las pistas son composiciones propias sintetizadas; con `audioFicheros: true` en `config.js` y un `audio/<pista>.mp3` en la carpeta de la app se usa en su lugar (pistas: lobby-laliga, lobby-champions, juego-laliga, juego-champions, liga-laliga, liga-champions).
- **Dado con significado**: al tirar en un partido, junto al número se muestra lo que significa (el futbolista, la acción, «parada», «gol»…), p. ej. «2 → Pase atrás».
- **Música propia**: se usan `audio/default-laliga.mp3` y `audio/default-champions.mp3` (en sala, fase 1 y liga de cada mazo). Si falla la carga, suena la música sintetizada. Silenciable con 🎵.
- **Jugadas más ágiles**: el pase atrás ahora retrocede una sola línea (delantero → medio → defensa) y, si lo da un defensa, cede al portero y acaba la jugada. Antes volvía siempre a la defensa y encadenaba muchas tiradas (media ~5,9 → ~4,5 por jugada).
- **Portero a la vista**: antes de tirar con el portero (tiro a puerta, penalti, Salvador) se ve su carta, su habilidad y sus 6 caras o los números que lo salvan. También se ve el umbral de gol en penaltis, libres y córners.
- **Orden de la tirada**: se ven los futbolistas elegibles → rueda el dado → el número indica el futbolista → solo entonces sale su carta con sus acciones. La pantalla (y la voz/efectos de la radio) esperan a que acabe el dado, y el botón del dado no se puede pulsar mientras tanto.
- **Demo de la fase 2**: botón «Ver demo de la fase 2» en el menú principal. Crea una partida contra 3 máquinas, hace los fichajes solo (unos 20 s) y te deja en la liga para jugar tus partidos tirando el dado.
- **Corrección**: en móviles con otra fuente el nombre del futbolista quedaba tapado en el mercado; las cartas ya reservan siempre su espacio (nombre, club y habilidades nunca se encogen) y se comprueba con una fuente más ancha.

### Comprobaciones anti-regresión (añadidas)
23. `tests/shots_ux.py` genera capturas (móvil y mesa, LaLiga y Champions) para revisar el aspecto a ojo.
24. `grep`: `LJ.vis` (`camiseta`, `escudo`, `dorso`, `emblema`) en `visual.js`; `cartaHTML`, `accionHTML`, `dorsoHTML`, `dadoHTML`, `panelCasilla`, `aterrizaje`, `centroTablero`, `optMazoBtn` en `ui.js`; `desc` por casilla en `board.js`. Siguen todas las de la v0.9 y pasan `test_engine.js` (30 y 150), `test_ui.py` y `test_ui_solo.py`.

## v0.9 — Fase 2: liga de jornadas · 2026-12-20

- **Al acabar los fichajes empieza la liga**: calendario de ida y vuelta (2 partidos contra cada rival), con rivales sin entrenador hasta 4, 6 u 8 equipos (opción en la sala).
- **Partidos jugados desde cada móvil**: 3 jugadas por equipo (defensas, medios, delanteros), con tirada de futbolista y de acción, pases, penaltis, libres, córners, tiros a puerta, tarjetas rojas y goles en propia.
- **Cartas de acción en partido**: VAR (te lo ofrece al encajar), GOL +90' (al acabar), Baja forma y Tarjeta roja (en el siguiente partido). Habilidades Salvador, Killer, Visión de juego, lanzador de penaltis, experto, libres y remata-córners.
- **Pestañas Partido y Liga**: marcador, paso actual, alineaciones, clasificación y calendario con resultados; campeón al final.
- **Fichajes extra** de 2 turnos por entrenador tras cada jornada. Los partidos entre máquinas se simulan al instante.
- La mesa muestra el partido y la clasificación; el móvil avisa (vibración) cuando te toca tirar.

### Comprobaciones anti-regresión (añadidas)
20. `tests/test_engine.js`: calendarios 2-8 equipos, reglas con dados guionizados (cadena de balón, penaltis, libres, córners, PC, TR+sanción, VAR, Salvador, Killer, GOL+90, Baja forma, rivales sin entrenador) y ligas completas con tabla coherente.
21. `tests/test_ui_solo.py`: la persona juega la liga completa desde la barra hasta el campeón.
22. `grep`: `iniciarLiga`, `ejecutarPartido`, `autoAccion`, `pendientesPartido` en `engine.js`; `LJ.liga` en `liga.js`; `panelPartido`, `vLiga`, `barraPartido` en `ui.js`; y siguen `nuevaPartida`, `aplicar`, `vistaPublica`, `vistaPrivada`, `fichajesPosibles`, `candidatosClausulazo`, `Host`, `Cliente`, `render`, `ACC`.

## v0.8 — Mover futbolistas dentro de mi sistema · 2026-12-20

- **Un futbolista puede ir a cualquier casilla de su demarcación en tu sistema** (un medio a cualquiera de las casillas de medios, incluida la del capitán; igual con defensas y delanteros) y también a/desde suplentes. Si la casilla está ocupada, se intercambian; si está libre, simplemente se mueve.
- **Se puede hacer en cualquier momento**, no solo en tu turno (la colocación no afecta a nadie más). Única excepción: mientras hay un clausulazo pendiente, para que nadie esquive un robo cambiando de capitán.
- En «Mi equipo», toca a un futbolista (titular o suplente): la hoja muestra **dónde está ahora** y una lista de **casillas destino con sus números de dado** (🎲), la marca de capitán (C) y con quién se intercambia. Vender sigue siendo solo en tu turno.

### Comprobaciones anti-regresión (añadidas)
19. `tests/test_engine.js`: «recolocar jugadores» — movimiento a casilla libre, intercambio, suplente↔titular, casilla del capitán (cambia quién es capitán), rechazo de otra demarcación / carta ajena / jugador ajeno, bloqueo con clausulazo pendiente, funciona fuera de turno.

## v0.6 — Mazo LaLiga 26-27 como primera opción · 2026-12-20

- **Nuevo mazo «LALIGA 26-27»**: 170 futbolistas de 20 clubes (incluye Deportivo, Racing y Málaga) con sus 6 caras, rarezas, precios y habilidades, extraídos del PDF imprimible de cartas. Las 56 cartas de acción son las mismas que las de Champions.
- **Es la primera opción del selector de mazo y el mazo por defecto** al crear partida (también en «Jugar solo contra la máquina»). Champions sigue disponible.
- Los dorsales y nombres salen tal cual de las cartas (nombre de camiseta en capitalizado). El nombre completo de cada futbolista no está en el PDF.

### Comprobaciones anti-regresión (añadidas)
14. El selector de mazo lista LaLiga primero y Champions después; el motor se prueba con los dos (las simulaciones alternan mazo).
15. Integridad de mazos: ≥160 futbolistas, 56 acciones, todos los clubes y caras definidos, ≥20 por posición.
16. `tools/extraer_laliga_pdf.py` regenera `src/data/laliga.json` desde el PDF.

## v0.7.1 — Reconexión más robusta de la mesa · 2026-12-20

- Si el navegador (p. ej. el de una tele) anuncia el bloqueo de pantalla pero falla al pedirlo, ya no se queda la pantalla en «Conectando…»: el estado de la partida se pinta igualmente.
- La pantalla «Conectando con la sala» explica en qué punto está: conectando al servidor, esperando a la mesa, o sin conexión (reintenta sola).

### Comprobaciones anti-regresión (añadidas)
19. Con `navigator.wakeLock.request` lanzando excepción, la mesa entra igualmente en la partida.
20. Recargar la mesa de solo lectura y pulsar «Volver a la partida» reconecta (`tests` manuales con `BroadcastChannel`).

## v0.7 — Mesa que se adapta a la resolución (portátil y tele) · 2026-12-20

- **La vista «Mesa» escala sola con la pantalla** en horizontal (≥ 900 px): tamaño de letra, tablero, cartas, marcador y dado crecen o se reducen según ancho y alto, y el tablero cabe siempre entero en alto (de 1280×720 a 4K). Sin modos ni parámetros nuevos; en móvil y vertical no cambia nada.

### Comprobaciones anti-regresión (añadidas)
17. Mesa en 1920×1080, 1280×720, 1366×768 y 3840×2160: el tablero termina por encima de la barra inferior y no hay errores de consola.
18. `grep -c "mesa-on" src/app.css` ≥ 1 (bloque `@media(min-width:900px) and (orientation:landscape)`).

## v0.5 — Jugar contra la máquina · 2026-12-20

- **Botón «Jugar solo contra la máquina»** en la pantalla de inicio: crea la partida, te mete como entrenador y añade 3 rivales simulados (se pueden cambiar).
- **Rivales de la máquina configurables de 1 a 7** al crear la partida (selector − / + en las opciones de la sala; máximo 8 entrenadores entre personas y máquinas). Se pueden mezclar con personas: si la sala está llena y entra una persona, una máquina cede su sitio.
- **Las máquinas juegan desde la mesa**, con una pausa para que se vea qué hacen (se espera a que acabe la animación del dado). Comportamiento: tiran, compran para completar los once huecos titulares gastando con cabeza (cada máquina tiene su «carácter»: más prudente o más lanzada), dan clausulazos solo si les compensa y tienen hueco, renuevan filas del mercado, usan «ficha de los descartes» y venden lo más barato cuando hay deudas. Cada máquina recibe sistema de juego al azar y su color.
- Si se recarga la mesa durante una partida, las máquinas continúan.

### Comprobaciones anti-regresión (añadidas)
11. `tests/test_engine.js`: 40 partidas completas solo con máquinas (1–7 rivales) sin romper invariantes y sin que ninguna acción de máquina sea rechazada; titulares medios ≥ 7/11.
12. Sala llena cede sitio a una persona; solo la mesa configura las máquinas; máximo 7.
13. `tests/test_ui_solo.py`: una persona contra 6 máquinas completa la fase 1 en el navegador (modo rápido `?rapido=1` acorta las pausas).

## v0.4 — Icono de la aplicación · 2026-12-20

- Nuevo icono «LALIGA de Dani · Andalar Soft» como icono de la PWA (192, 512, maskable, Apple y favicon). Sustituye al icono provisional.
- Anti-regresión: `python3 build.py` debe dejar en `dist/` los 4 PNG, `manifest.webmanifest` y `sw.js`; el manifiesto referencia los 3 iconos que existen.

## v0.3 — Sistema al azar u opcional, color de ficha y nombre · 2026-12-20

### Qué cambia
- **Por defecto el sistema de cada entrenador se asigna al azar al empezar.** La mesa puede cambiar la opción «Sistema de juego»: *al azar* para todos o *lo elige cada uno* (entonces cada jugador lo escoge en la sala, pudiendo repetirse).
- **Cada jugador elige el color de su ficha** (8 colores, no se pueden repetir) y puede cambiar su nombre desde la sala de espera.
- **Hasta 8 entrenadores** por defecto.
- Casillas 15 y 26 confirmadas como «Ficha defensas»; ya no queda ninguna casilla por confirmar.

### Comprobaciones anti-regresión (añadidas)
8. Con sistema «al azar» no se puede elegir sistema; con «elegir» sí. Todos acaban con sistema aunque no elijan.
9. Colores únicos (8 distintos con 8 jugadores), color repetido o fuera de rango rechazado, nombres únicos.
10. `tests/test_ui.py`: la mesa activa «lo elige cada uno», un móvil cambia de color y dos eligen el mismo sistema.

## v0.2 — Tablero y sistemas de juego reales · 2026-12-20

### Qué cambia
- **Los 6 sistemas reales con su nombre**, con los números de dado y el capitán de cada casilla transcritos de las hojas físicas: Amarrategui (5-4-1), Catenaccio (5-3-2), Tiki-Taka (4-3-3), Por las bandas (4-4-2), Fútbol Control (3-5-2) y ¡Al ataque! (3-4-3). Se retiran los provisionales (4-5-1 no existe en el juego).
- **El capitán ya no siempre es un medio**: en Catenaccio es un defensa y en ¡Al ataque! un delantero.
- **Cada entrenador elige su sistema en la sala de espera, y puede repetirse** entre jugadores (el juego de mesa no lo permite, el digital sí). Quien no elige recibe uno al azar, intentando no repetir mientras haya libres. Hasta 8 jugadores.
- **Tablero corregido con la foto buena**: las casillas 23 y 34 estaban cambiadas (23 = Cambio de fila, 34 = Actualización de mercado), la 11 es «Ficha porteros» (varios). Todas las casillas pasan a confianza alta salvo la 15 y la 26.

### Comprobaciones anti-regresión (añadidas a las de v0.1)
5. Cada sistema: 11 casillas, 1 capitán, caras 1-6 repartidas exactamente una vez por línea (`tests/test_engine.js`).
6. 8 jugadores con sistemas repetidos inician partida; un sistema inexistente se rechaza.
7. `tests/test_ui.py`: dos móviles eligen el mismo sistema en la sala y la partida llega al final.

## v0.1 — Prototipo de la fase 1 (fichajes) · 2026-12-20

### Qué hace
- **Partida multidispositivo por código de sala** (4 letras). Un dispositivo hace de **mesa** (pantalla pública + anfitrión) y hasta 6 jugadores entran desde su móvil (el límite técnico puede subirse a 8).
- **Elección de mazo al crear la partida** (de momento solo Champions 26-27; el selector está listo para añadir LaLiga).
- **Opciones de partida**: 1 o 2 dados, reglas propias (Salvador, Killer, Visión de juego), vueltas (3), dinero inicial (150M), qué hacer al completar las vueltas.
- **Vistas**: mesa (tablero + marcador + registro + equipos de todos) y móvil de jugador (Tablero, Mercado, Mi equipo con su táctica, Rivales, Registro). Las cartas de acción en mano solo las ve su dueño.
- **Tablero de 44 casillas** con peones, casillas por confirmar marcadas con borde punteado.
- **Dados públicos** con animación visible en todos los dispositivos.
- **Fase 1 completa**: mover, cobrar SALIDA (+6M / +9M exacto), comprar en los 2 mercados, vender (mitad), clausulazo (2×, el capitán es intocable), turno sin fichar, cambio de fila, actualización de mercado, sanciones al bote, cartas de acción, ventas forzadas por deuda, fin de fase al completar las vueltas.
- **6 tácticas** como datos: 4-4-2, 4-3-3, 5-4-1, 3-4-3, 4-5-1, 3-5-2 (números de dado por casilla provisionales).
- **Reconexión** con token, persistencia del anfitrión en el dispositivo, PWA instalable y con caché offline.
- Transporte **Supabase Realtime Broadcast** (sin tablas) o **local** (`?red=local`, pestañas del mismo navegador, para pruebas).

### Comprobaciones anti-regresión (ejecutar antes de entregar cualquier cambio)
1. `node tests/test_engine.js 150` → 150 partidas completas sin violar invariantes (dinero ≥ 0, cartas únicas, ≤ 11 por equipo, etc.).
2. `python3 tests/test_ui.py http://localhost:8765` (con `dist/` servido) → mesa + 3 móviles terminan la fase 1, mismo número de versión de estado en todos, sin errores de consola, sin manos ajenas en el estado público.
3. `grep` de funciones clave que no deben desaparecer: en `engine.js` → `nuevaPartida`, `aplicar`, `vistaPublica`, `vistaPrivada`, `fichajesPosibles`, `candidatosClausulazo`; en `net.js` → `Host`, `Cliente`; en `ui.js` → `render`, `ACC`.
4. `python3 build.py` genera `dist/index.html` con el mazo incluido.

### Pendiente / por confirmar
- Sentido de giro del tablero (la flecha de SALIDA apunta hacia CAMBIO FILA): confirmado por la foto, pendiente solo de jugar una partida real.
- Supabase (andalar-projects) configurado en `src/config.js`; no se ha podido probar la red real desde el entorno de desarrollo (sin acceso a websockets): probar con 2 dispositivos.
- Fase 2: implementada en v0.9; sus decisiones provisionales están en REGLAS.md §4b.
- Mazo LaLiga: falta el `index.html` original de las cartas.
