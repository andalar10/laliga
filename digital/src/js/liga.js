/* Datos y utilidades puras de la fase 2 (liga): calendario ida y vuelta, clasificación y acciones «impresas en el
 * sistema de juego» que usan los casilleros vacíos y los rivales sin entrenador.
 * Las acciones genéricas son una decisión provisional (el manual no las detalla): se editan en GENERICAS.
 */
(function (G) {
  'use strict';
  const LJ = (G.LJ = G.LJ || {});
  const LINEAS = ['DEF', 'MED', 'DEL'];
  const NOM_LINEA = { DEF: 'defensas', MED: 'medios', DEL: 'delanteros', POR: 'portero' };
  /* Caras 1-6 que se usan cuando no hay carta de futbolista (casilla vacía o rival sin entrenador). */
  const GENERICAS = {
    POR: ['GOL', 'PAR', 'GOL', 'PAR', 'GOL', 'PAR'],
    DEF: ['PA', 'PA', 'AM', 'AM', 'PB', 'PB'],
    MED: ['PA', 'AM', 'AD', 'AM', 'PB', 'TP'],
    DEL: ['TP', 'TP', 'AM', 'PA', 'PB', 'CO'],
  };
  /* Nº de equipos de la competición: con relleno 'auto' se completa hasta 4, 6 u 8; con 'no' solo juegan los entrenadores. */
  function tamano(n, relleno) { if (relleno === 'no') return n; return n <= 4 ? 4 : n <= 6 ? 6 : 8; }
  /* Todos contra todos, ida y vuelta (método del círculo). Devuelve jornadas: [[[local, visitante], …], …]. */
  function calendario(ids) {
    const t = ids.slice(); if (t.length % 2) t.push(null);
    const n = t.length; const ida = [];
    for (let r = 0; r < n - 1; r++) {
      const par = [];
      for (let i = 0; i < n / 2; i++) {
        const a = t[i], b = t[n - 1 - i]; if (a === null || b === null) continue;
        par.push((r + i) % 2 === 0 ? [a, b] : [b, a]);
      }
      ida.push(par); t.splice(1, 0, t.pop());
    }
    const vuelta = ida.map((j) => j.map((m) => [m[1], m[0]]));
    return ida.concat(vuelta);
  }
  const tablaVacia = (ids) => { const t = {}; ids.forEach((id) => { t[id] = { pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0 }; }); return t; };
  /* Clasificación: puntos, luego diferencia de goles (regla del manual), luego goles a favor. */
  function ordenar(tabla, ids) {
    return ids.slice().sort((a, b) => {
      const x = tabla[a], y = tabla[b];
      return (y.pts - x.pts) || ((y.gf - y.gc) - (x.gf - x.gc)) || (y.gf - x.gf) || (ids.indexOf(a) - ids.indexOf(b));
    });
  }
  LJ.liga = { LINEAS, NOM_LINEA, GENERICAS, tamano, calendario, tablaVacia, ordenar };
  if (typeof module !== 'undefined') module.exports = LJ.liga;
})(typeof globalThis !== 'undefined' ? globalThis : this);
