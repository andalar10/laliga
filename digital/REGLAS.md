# Reglas del juego (base para la versión digital)

Fuente: manual oficial de Educa Borrás, "El Juego de LALIGA" (19783_Manual_instrucciones.pdf).
Las reglas propias de Andrés van aparte, como módulo opcional. Lo marcado con ❓ son huecos que necesitan el tablero o los sistemas de juego físicos.

## 1. Resumen
- Objetivo: formar el mejor equipo fichando futbolistas y ganar la liga. Gana quien tiene más puntos; el desempate es la diferencia de goles.
- Caja: 2 dados, tablero, 160 cartas de futbolista, 56 de acción, 12 fichas (6 colores × 2), 6 sistemas de juego, calendario y billetes.
- Equipos: 4 o 6. Los equipos sin entrenador usan plantillas fijas, no fichan y no tienen turno propio.
- La versión digital admite hasta 8 dispositivos (decisión de Andrés). ❓ Hay que decidir si hay un máximo de entrenadores (6) y si el dispositivo "mesa" no cuenta como jugador.

## 2. Preparación
1. Calendario de 4 o 6 equipos.
2. Cada entrenador recibe un sistema de juego aleatorio (los sistemas son formaciones distintas).
3. Mercado: las cartas de futbolista se barajan en 2 pilas boca abajo y se descubren 8 (4 de cada pila), en 2 filas de 4. Plata y oro son estrellas con mejores acciones.
4. Cartas de acción boca abajo.
5. Cada entrenador empieza con 150M.
6. Cada entrenador tiene dos fichas: una para el tablero y otra para marcar goles.

## 3. Fase 1: periodo de fichajes (las 3 vueltas)
- Por turnos: tirar el dado y avanzar en sentido horario.
- Al caer en una casilla de fichaje se pueden fichar los futbolistas que permita, del mercado. Fichar es opcional.
- Precio: el impreso en la carta, pagado a la banca. Sin dinero no se ficha.
- Venta opcional a la banca por la mitad del precio de compra; la carta va a descartes.
- Colocación: cada futbolista va a su demarcación (POR, DEF, MED, DEL). No se cambia el sistema ni se coloca fuera de posición. Los sobrantes son suplentes.
- Cada casilla del sistema tiene números (probabilidad de participar). El portero es la excepción. La casilla marcada C es el capitán, protegido del Clausulazo.
- Tras cada fichaje se repone el hueco con una carta de la pila que corresponda.
- Fin de la fase: cuando todos los entrenadores han pasado 3 veces por SALIDA.

### Casillas del tablero
| Casilla | Efecto |
|---|---|
| SALIDA | Pasar: cobras 6M. Caer exactamente: cobras 9M |
| Carta de acción | Robas una carta de acción |
| 4 Millones sanción | Pagas 4M al bote |
| 6 Millones ingresos | Cobras 6M de la banca |
| Ficha 1 defensa / medio / delantero / portero | Puedes fichar 1 de esa demarcación |
| Ficha defensas / medios / delanteros / porteros | Puedes fichar cualquier número de esa demarcación |
| Ficha 1 futbolista libre | 1 de cualquier demarcación |
| Ficha 1 a mitad de precio | 1 de cualquier demarcación a mitad de precio |
| Turno sin fichar | No puedes fichar este turno ni el siguiente |
| Clausulazo | Compras un futbolista de otro entrenador por el doble de su precio de compra (cobra el otro). No vale con el capitán |
| Bote | Te llevas todo el dinero acumulado por sanciones |
| Cambio fila | Renuevas obligatoriamente una fila entera (4 nuevos). Ese turno no se ficha |
| Actualización mercado | Renuevas obligatoriamente los 8. Ese turno no se ficha |

Regla general: nunca se queda en negativo. Si no hay dinero para una sanción, hay que vender futbolistas a la banca por la mitad.

❓ Faltan el número de casillas, su orden exacto y cuántas hay de cada tipo.

### Cartas de acción (56)
- Los tipos y el número de copias de cada uno están en `champions/index.html` (ACTION_TYPES).
- Inmediatas: Finalización de contrato (el de mayor valor se va y la banca paga la mitad de su valor, o el valor completo si es el capitán), Sanción 7M / 4M, Ingresos 7M / 4M.
- Solo en turno propio: Eliminación de fila, Eliminación de mercado, Ficha un futbolista de descartes.
- Se guardan para la fase 2: GOL +90' (suma un gol al acabar un partido), VAR gol anulado (anula un gol rival, salvo de penalti o en propia puerta).
- Afectan al primer partido de la jornada: Baja forma física (encajas un gol al inicio), Tarjeta roja (el de mayor valor no juega y lo sustituye un suplente si lo hay).

## 4. Fase 2: jornadas
- Calendario con ida y vuelta: 2 partidos contra cada rival.
- Antes de cada partido se pueden reordenar los futbolistas dentro del sistema, sin alterarlo.
- Quién empieza: cada entrenador tira el dado y empieza el que saque más.
- Cada entrenador hace 3 jugadas por partido: defensas, medios y delanteros, alternando entre equipos. La primera siempre es de defensa.
- Cada jugada tiene dos tiradas: (1) qué futbolista de la línea actúa, según los números de su casilla; (2) qué acción, según su carta. Si el número no tiene carta, valen las acciones impresas en el sistema.
- Victoria 3 puntos, empate 1, derrota 0.
- Tras cada jornada hay 2 turnos extra de fichajes.
- Contra un rival sin entrenador se omite la tirada de futbolista (valores iguales en toda la línea).

### Acciones de las caras del dado
Pase atrás · Asistencia medio · Asistencia delantero · Tarjeta roja (sale del partido y no juega el siguiente) · Pérdida de balón (pasa el turno) · Gol en propia (gol rival, sin parada del portero) · Tiro a puerta (tira el portero rival) · Penalti · Libre directo · Córner.

### Tiradas de penaltis, libres y córners
| Situación | Resultado |
|---|---|
| Penalti a favor | Marca con 3-6 (con 2-6 si es lanzador de penaltis) |
| Penalti en contra | El portero para con 1-2 (con 1-3 si es especialista) |
| Libre directo | Gol con 5-6 (con 4-6 si es especialista). El portero no interviene |
| Córner a favor | Gol con 6 (con 5-6 si es rematador de córners) |

### 4b. Cómo lo implementa el juego digital (decisiones provisionales ❓)
- Termina la fase 1 cuando todos han pasado 3 veces por SALIDA; empieza la liga. Se completa con «rival sin entrenador 1, 2…» hasta 4, 6 u 8 equipos (opción de sala; también se puede jugar solo con entrenadores, y con un número impar uno descansa cada jornada).
- Calendario por el método del círculo; la vuelta repite la ida con la localía invertida.
- Cada entrenador tira desde su móvil: quien tiene la jugada tira el futbolista y luego la acción; contra un portero rival tira ese portero. Si ambos equipos son automáticos (máquina o rival sin entrenador) el partido se simula entero.
- El sorteo de quién empieza es automático (se repite en caso de empate).
- Casillas sin carta de un entrenador: las seis acciones impresas en las hojas reales, iguales en todos los sistemas (se puede variar el orden, no las acciones). Portero GOL×5, PAR; defensa PC×2, GP×2, PB, CO; medio GP×2, PB×2, PC, LD; delantero PB×4, PF, PC.
- Rivales sin entrenador (provisional ❓): portero GOL/PAR alternos; defensa AM,AD,AM,AM,PB,PB; medio PA,AM,AD,AM,PB,TP; delantero TP,TP,AM,PA,PB,CO.
- Pase atrás: retrocede una línea (delantero → medio, medio → defensa). Los defensas no tienen esta cara en sus cartas (se sustituyó por sus otras acciones), así que nunca la dan.
- Tras un gol, una parada o un fallo, la jugada acaba y pasa el turno (como la pérdida de balón).
- Salvador salva cualquier gol salvo en propia. VAR no se usa contra goles +90'. Baja forma y Tarjeta roja se aplican en el siguiente partido del entrenador. Killer y Visión de juego repiten solo una tirada mala (PB, PC, GP o TR).
- Antes de tu partido hay un paso de alineación: puedes recolocar la plantilla hasta que los dos entrenadores confirmen. Durante el partido ya no se puede.
- Entre jornadas hay 2 turnos de fichajes extra por entrenador. Campeón: más puntos, desempate por diferencia de goles y luego goles a favor.

## 5. Módulo opcional: reglas propias de Andrés
- **Salvador** (porteros): cuando el balón va dentro y antes de cantar gol, tira el dado; si sale uno de los números indicados lo salva in extremis y no llega a ser gol. Si falla, sube el gol al marcador (y entonces se puede usar el VAR). Salvador 1-2-3 salva con 1, 2 o 3; Salvador 1-2 con 1 o 2; Salvador 1 solo con 1.
- Todas las habilidades de crack van por niveles, igual que Salvador: cuando toca, su entrenador tira el dado y actúan con los números de la carta (1, 1-2 o 1-2-3).
- **Muralla** (defensas): si el rival tira a puerta y él está alineado, tapa el tiro antes de que llegue al portero. Con varios, actúa el de más nivel.
- **Visión de juego** (medios): si su acción sale mala, la repite. Una vez por jugada.
- **Pase de oro** (medios): si asiste a un delantero, lo deja solo: el que la reciba tira a puerta directamente.
- **Killer** (delanteros): si el portero para su tiro, marca de rechace; si su acción sale mala, la repite. Una vez por jugada.
- Se activan al crear la partida.

## 6. Huecos pendientes (necesito fotos o texto)
1. Tablero: número de casillas, orden y tipo de cada una.
2. Los 6 sistemas de juego: formación, números de probabilidad por casilla, posición de la C y acciones impresas.
3. Cómo se dividen las 2 pilas del mercado. ❓ ¿Por posición, por rareza o al azar?
4. Para qué sirven los 2 dados. El manual casi siempre dice "el dado". ❓ ¿Se tira uno o los dos, y se suman al mover?
5. Valores fijos de los equipos sin entrenador.
6. ✅ Fase 2 implementada (v0.9) con las decisiones provisionales de la sección 4b; falta confirmarlas.
7. Billetes: el digital puede llevar el saldo como un número.
8. "Turno sin fichar": el manual dice que afecta a este turno y al siguiente, caigas donde caigas. Lo implementaré tal cual.
