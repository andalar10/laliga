/* Tablero: anillo de 44 casillas en el sentido de la marcha (0 = SALIDA).
 * Transcrita de la foto del tablero (2.ª foto, 20-12-2026). Todas las casillas confirmadas (las 15 y 26 son «Ficha defensas»).
 * Tipos: salida, accion, sancion{importe}, ingresos{importe}, ficha{pos,max}, ficha_libre,
 *        ficha_mitad, turno_sin_fichar, clausulazo, bote, cambio_fila, actualizacion_mercado.
 */
(function (G) {
  'use strict';
  const LJ = (G.LJ = G.LJ || {});
  const C = { A: 'alta', M: 'media', B: 'baja' };
  const f = (pos, max, conf) => ({ tipo: 'ficha', pos, max, conf: conf || 'alta' });
  const INF = 99;
  const RAW = [
    { tipo: 'salida' },                                              // 0
    { tipo: 'cambio_fila' },                                         // 1
    { tipo: 'accion' },                                              // 2
    { tipo: 'sancion', importe: 4 },                                 // 3
    f('DEF', INF),                                                   // 4
    { tipo: 'accion' },                                              // 5
    f('MED', 1),                                                     // 6
    { tipo: 'ficha_libre' },                                         // 7
    f('DEL', 1),                                                     // 8
    { tipo: 'ingresos', importe: 6 },                                // 9
    { tipo: 'accion' },                                              // 10
    f('POR', INF),                                                   // 11  ("Ficha porteros")
    { tipo: 'turno_sin_fichar' },                                    // 12
    { tipo: 'ficha_libre' },                                          // 13
    { tipo: 'accion' },                                              // 14
    f('DEF', INF),                                                   // 15 «Ficha defensas»
    { tipo: 'sancion', importe: 4 },                                 // 16
    f('MED', 1),                                                     // 17
    { tipo: 'clausulazo' },                                          // 18
    f('DEL', INF),                                                   // 19
    { tipo: 'accion' },                                              // 20
    { tipo: 'ingresos', importe: 6 },                                // 21
    { tipo: 'bote' },                                                // 22
    { tipo: 'cambio_fila' },                                         // 23
    { tipo: 'accion' },                                              // 24
    { tipo: 'ingresos', importe: 6 },                                // 25
    f('DEF', INF),                                                   // 26 «Ficha defensas»
    { tipo: 'ficha_libre' },                                          // 27
    f('MED', 1),                                                     // 28
    { tipo: 'sancion', importe: 4 },                                 // 29
    { tipo: 'ingresos', importe: 6 },                                // 30 (ingresos derechos TV)
    f('DEL', 1),                                                     // 31
    { tipo: 'accion' },                                              // 32
    f('POR', 1),                                                     // 33
    { tipo: 'actualizacion_mercado' },                              // 34
    { tipo: 'sancion', importe: 4 },                                 // 35
    { tipo: 'clausulazo' },                                          // 36
    f('DEF', INF),                                                   // 37
    { tipo: 'ingresos', importe: 6 },                                // 38
    f('MED', INF),                                                   // 39
    { tipo: 'ficha_libre' },                                          // 40
    f('DEL', INF),                                                   // 41
    { tipo: 'ficha_mitad' },                                         // 42
    f('POR', 1),                                                     // 43
  ];
  const POSN = { POR: 'portero', DEF: 'defensa', MED: 'medio', DEL: 'delantero' };
  const POSNP = { POR: 'porteros', DEF: 'defensas', MED: 'medios', DEL: 'delanteros' };
  /* Qué hace cada casilla (se usa en la ficha de la casilla y en el panel grande del centro del tablero). */
  const DESC = {
    salida: () => 'Cada vez que pasas por aquí cobras 6M; si caes justo, 9M.',
    accion: () => 'Robas una carta de acción.',
    sancion: (o) => 'Pagas ' + o.importe + 'M al bote.',
    ingresos: (o) => 'Cobras ' + o.importe + 'M de la banca.',
    ficha: (o) => (o.max === 1 ? 'Puedes fichar 1 ' + POSN[o.pos] + ' del mercado.' : 'Puedes fichar todos los ' + POSNP[o.pos] + ' que quieras del mercado.'),
    ficha_libre: () => 'Puedes fichar 1 futbolista de cualquier demarcación.',
    ficha_mitad: () => 'Puedes fichar 1 futbolista de cualquier demarcación a mitad de precio.',
    turno_sin_fichar: () => 'No puedes fichar este turno ni el siguiente.',
    clausulazo: () => 'Puedes comprar un futbolista de un rival (no capitán) por el doble de lo que pagó.',
    bote: () => 'Te llevas todo el dinero acumulado por las sanciones.',
    cambio_fila: () => 'Se renuevan los 4 futbolistas de una fila del mercado. Ese turno no se ficha.',
    actualizacion_mercado: () => 'Se renuevan los 8 futbolistas del mercado. Ese turno no se ficha.',
  };
  const CASILLAS = RAW.map((c, i) => {
    const o = Object.assign({ i, conf: 'alta' }, c);
    switch (o.tipo) {
      case 'salida': o.nombre = 'SALIDA'; o.icono = '🏁'; o.corto = 'SALIDA'; break;
      case 'accion': o.nombre = 'Coge 1 carta de acción'; o.icono = '🃏'; o.corto = 'Acción'; break;
      case 'sancion': o.nombre = o.importe + ' millones sanción'; o.icono = '🔨'; o.corto = '−' + o.importe + 'M'; break;
      case 'ingresos': o.nombre = o.importe + ' millones ingresos'; o.icono = '💶'; o.corto = '+' + o.importe + 'M'; break;
      case 'ficha':
        o.nombre = o.max === 1 ? 'Ficha 1 ' + POSN[o.pos] : 'Ficha ' + POSNP[o.pos];
        o.icono = o.pos === 'POR' ? '🧤' : o.pos === 'DEF' ? '🛡️' : o.pos === 'MED' ? '🎯' : '⚡';
        o.corto = (o.max === 1 ? '1 ' : '') + o.pos; break;
      case 'ficha_libre': o.nombre = 'Ficha 1 futbolista libre'; o.icono = '⚽'; o.corto = 'Libre'; break;
      case 'ficha_mitad': o.nombre = 'Ficha 1 futbolista a mitad de precio'; o.icono = '½'; o.corto = '½ precio'; break;
      case 'turno_sin_fichar': o.nombre = 'Turno sin fichar'; o.icono = '⛔'; o.corto = 'Sin fichar'; break;
      case 'clausulazo': o.nombre = 'Clausulazo'; o.icono = '📜'; o.corto = 'Clausula'; break;
      case 'bote': o.nombre = 'Bote'; o.icono = '🏦'; o.corto = 'Bote'; break;
      case 'cambio_fila': o.nombre = 'Cambio de fila'; o.icono = '🔄'; o.corto = 'Cambio fila'; break;
      case 'actualizacion_mercado': o.nombre = 'Actualización de mercado'; o.icono = '🔁'; o.corto = 'Actualiz.'; break;
      default: throw new Error('casilla desconocida ' + o.tipo);
    }
    o.desc = DESC[o.tipo](o);
    o.tono = { salida: 'dorado', accion: 'oscuro', sancion: 'rojo', ingresos: 'verde', ficha: 'pos', ficha_libre: 'verde', ficha_mitad: 'verde', turno_sin_fichar: 'rojo', clausulazo: 'verde', bote: 'dorado', cambio_fila: 'azul', actualizacion_mercado: 'azul' }[o.tipo];
    return o;
  });
  /* Posición en la rejilla 13 columnas × 11 filas (SALIDA abajo a la derecha, avance en sentido horario). */
  const COLS = 13, FILAS = 11;
  function celda(i) {
    if (i <= 12) return { x: 12 - i, y: 10 };         // fila inferior, hacia la izquierda
    if (i <= 22) return { x: 0, y: 10 - (i - 12) };   // columna izquierda, hacia arriba
    if (i <= 34) return { x: i - 22, y: 0 };          // fila superior, hacia la derecha
    return { x: 12, y: i - 34 };                      // columna derecha, hacia abajo
  }
  LJ.tablero = { CASILLAS, N: CASILLAS.length, COLS, FILAS, celda, POSN, POSNP };
  if (typeof module !== 'undefined') module.exports = LJ.tablero;
})(typeof globalThis !== 'undefined' ? globalThis : this);
