// Mover el foco con las flechas del teclado o del mando de la tele: va al control más cercano en esa dirección.
const SENTIDO = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const centro = r => [r.left + r.width / 2, r.top + r.height / 2];

document.addEventListener('keydown', e => {
  const d = SENTIDO[e.key];
  if (!d || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
  const zona = [...document.querySelectorAll('dialog[open]')].pop() || document.getElementById('app');
  const desde = document.activeElement;
  if (desde.matches('input') && (desde.type === 'radio' ? d[0] : d[0] !== 0)) return; // el campo usa esas flechas
  const todos = [...zona.querySelectorAll('button:not(:disabled), input'), ...document.querySelectorAll('body > .globo.visible button')].filter(x => x.offsetParent !== null);
  if (!todos.length) return;
  let destino;
  if (!todos.includes(desde)) destino = zona.querySelector('.partido, .liga, .principal') || todos[0];
  else {
    const o = desde.getBoundingClientRect(), [ox, oy] = centro(o);
    let mejor = Infinity;
    for (const x of todos) {
      if (x === desde) continue;
      const r = x.getBoundingClientRect(), [cx, cy] = centro(r);
      const avance = d[0] ? (cx - ox) * d[0] : (cy - oy) * d[1];
      if (avance < 4) continue;
      // Separación de lado: cero si se solapan en el otro eje.
      const lado = d[0] ? Math.max(0, r.top - o.bottom, o.top - r.bottom) : Math.max(0, r.left - o.right, o.left - r.right);
      if (d[0] && lado > 0) continue; // a los lados, solo en la misma fila
      const coste = avance + lado * 2 + Math.abs(d[0] ? cy - oy : cx - ox) * 0.1;
      if (coste < mejor) { mejor = coste; destino = x; }
    }
  }
  if (!destino) return; // sin destino, la página se desplaza con normalidad
  e.preventDefault(); destino.focus({ preventScroll: true }); destino.scrollIntoView({ block: 'nearest' });
});
