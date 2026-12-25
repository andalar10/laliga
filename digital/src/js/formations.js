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
    /* Tácticas de leyenda: solo con la baraja «leyendas» (paraMazo). Mismo reparto que las demás: cada línea suma las seis caras del dado y hay un capitán. */
    { id: 'la-wm', nombre: 'La WM', esq: '3-2-5', leyenda: true, historia: 'La hizo famosa Herbert Chapman en el Arsenal de los años 20: cinco delanteros en línea y dos medios para todo.',
      DEL: [[1], [2], [3, 4, 'C'], [5], [6]], MED: [[1, 2, 3], [4, 5, 6]], DEF: [[1, 2], [3, 4], [5, 6]] },
    { id: 'jogo-bonito', nombre: 'Jogo Bonito', esq: '4-2-4', leyenda: true, historia: 'Con ella ganó Brasil el Mundial de 1958: Garrincha, Vavá, Pelé y Zagallo arriba, y Didí al mando.',
      DEL: [[1], [2, 3], [4, 5], [6]], MED: [[1, 2, 3, 'C'], [4, 5, 6]], DEF: [[1], [2, 3], [4, 5], [6]] },
  ];
  /* Sistemas disponibles con cada baraja. */
  const paraMazo = (mazo) => DEFS.filter((d) => !d.leyenda || mazo === 'leyendas');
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
  LJ.formaciones = { DEFS, paraMazo, slotsDe, porId, etiqueta };
  if (typeof module !== 'undefined') module.exports = LJ.formaciones;
})(typeof globalThis !== 'undefined' ? globalThis : this);
