/* Sistemas de juego reales del juego de mesa (transcritos de las hojas físicas).
 * Cada línea se lista de izquierda a derecha tal como aparece en la hoja; cada casilla lleva los números
 * de dado (1-6) que la activan y, en una sola casilla por sistema, la marca de capitán (c:1).
 * El portero usa siempre todas las caras. Varios entrenadores PUEDEN usar el mismo sistema en la versión digital.
 */
(function (G) {
  'use strict';
  const LJ = (G.LJ = G.LJ || {});
  const DEFS = [
    { id: 'amarrategui', nombre: 'Amarrategui', esq: '5-4-1',
      DEL: [[1, 2, 3, 4, 5, 6]], MED: [[1], [2, 3, 'C'], [4, 5], [6]], DEF: [[1], [2], [3, 4], [5], [6]] },
    { id: 'catenaccio', nombre: 'Catenaccio', esq: '5-3-2',
      DEL: [[1, 2, 3], [4, 5, 6]], MED: [[1, 2], [3, 4], [5, 6]], DEF: [[1], [2], [3, 4, 'C'], [5], [6]] },
    { id: 'tiki-taka', nombre: 'Tiki-Taka', esq: '4-3-3',
      DEL: [[1, 2], [3, 4], [5, 6]], MED: [[1, 2, 'C'], [3, 4], [5, 6]], DEF: [[1], [2, 3], [4, 5], [6]] },
    { id: 'por-las-bandas', nombre: 'Por las bandas', esq: '4-4-2',
      DEL: [[1, 2, 3], [4, 5, 6]], MED: [[1], [2, 3], [4, 5], [6, 'C']], DEF: [[1, 2], [3], [4], [5, 6]] },
    { id: 'futbol-control', nombre: 'Fútbol Control', esq: '3-5-2',
      DEL: [[1, 2, 3], [4, 5, 6]], MED: [[1], [2], [3, 4, 'C'], [5], [6]], DEF: [[1, 2], [3, 4], [5, 6]] },
    { id: 'al-ataque', nombre: '¡Al ataque!', esq: '3-4-3',
      DEL: [[1, 2], [3, 4, 'C'], [5, 6]], MED: [[1], [2, 3], [4, 5], [6]], DEF: [[1, 2], [3, 4], [5, 6]] },
  ];
  function slotsDe(def) {
    const slots = [{ id: 'POR1', pos: 'POR', nums: [1, 2, 3, 4, 5, 6], cap: false }];
    ['DEF', 'MED', 'DEL'].forEach((pos) => {
      def[pos].forEach((n, k) => {
        const cap = n.includes('C');
        slots.push({ id: pos + (k + 1), pos, nums: n.filter((x) => x !== 'C'), cap });
      });
    });
    return slots;
  }
  const porId = (id) => DEFS.find((d) => d.id === id);
  const etiqueta = (id) => { const d = porId(id); return d ? d.nombre + ' (' + d.esq + ')' : (id || '—'); };
  LJ.formaciones = { DEFS, slotsDe, porId, etiqueta };
  if (typeof module !== 'undefined') module.exports = LJ.formaciones;
})(typeof globalThis !== 'undefined' ? globalThis : this);
