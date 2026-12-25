// Reglas puras: calendario impreso y clasificación. Sin pantalla ni red, con tests en tests/liga.test.mjs.

// Copia literal de la hoja «Calendario» del juego (EP750/01/20693). Cada par es [local, visitante], numerados desde 1.
// La hoja repite local y visitante en parte de la vuelta (toda con 4 jugadores, la 6.ª jornada con 6). La app los gira en
// jornadas(): quien jugó en casa en la ida juega fuera en la vuelta.
export const CALENDARIO = {
  4: [
    [[1, 2], [3, 4]], [[3, 1], [4, 2]], [[1, 4], [2, 3]],
    [[1, 2], [3, 4]], [[3, 1], [4, 2]], [[1, 4], [2, 3]],
  ],
  6: [
    [[1, 2], [3, 4], [5, 6]], [[4, 5], [6, 1], [2, 3]], [[3, 6], [4, 2], [5, 1]], [[5, 2], [1, 3], [6, 4]], [[4, 1], [3, 5], [2, 6]],
    [[1, 2], [3, 4], [5, 6]], [[5, 4], [1, 6], [3, 2]], [[6, 3], [2, 4], [1, 5]], [[2, 5], [3, 1], [4, 6]], [[1, 4], [5, 3], [6, 2]],
  ],
};

// Jornadas con el número de partido que se guarda: [{ num, vuelta, partidos: [{ id, l, v, girado }] }], con l y v desde 0.
// Los resultados se guardan siempre en el orden de la hoja. En un partido girado hay que pasarlos por orden() al leer y al escribir:
// así valen los que se apuntaron antes de girar la vuelta, estén en el servidor o en un móvil.
export function jornadas(n) {
  let id = 0;
  const enIda = new Set(CALENDARIO[n].slice(0, n - 1).map(j => j.map(p => p.join('-'))).flat());
  return CALENDARIO[n].map((pares, i, todas) => ({
    num: i + 1, vuelta: i >= todas.length / 2,
    partidos: pares.map(([l, v]) => {
      const girado = i >= todas.length / 2 && enIda.has(`${l}-${v}`);
      return { id: id++, l: (girado ? v : l) - 1, v: (girado ? l : v) - 1, girado };
    }),
  }));
}
// Pasa un resultado del orden guardado al que se ve, o al revés: es la misma vuelta.
export const orden = (m, r) => (r && m.girado ? { gl: r.gv, gv: r.gl } : r);

const dif = t => t.gf - t.gc;
const comparar = (a, b) => b.pts - a.pts || dif(b) - dif(a) || b.gf - a.gf;

// resultados: { [idPartido]: { gl, gv } }. Manual: 3 puntos ganar, 1 empatar; desempata la diferencia de goles.
// Los goles a favor son un segundo desempate propio. Si todo coincide, comparten puesto.
export function clasificacion(n, resultados, js = jornadas(n)) {
  const t = Array.from({ length: n }, (_, i) => ({ i, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0 }));
  for (const j of js) for (const m of j.partidos) {
    const r = orden(m, resultados[m.id]);
    if (!r) continue;
    for (const [yo, mios, suyos] of [[t[m.l], r.gl, r.gv], [t[m.v], r.gv, r.gl]]) {
      yo.pj++; yo.gf += mios; yo.gc += suyos;
      if (mios > suyos) { yo.g++; yo.pts += 3; } else if (mios === suyos) { yo.e++; yo.pts++; } else yo.p++;
    }
  }
  t.sort((a, b) => comparar(a, b) || a.i - b.i);
  t.forEach((x, k) => { x.dg = dif(x); x.puesto = k && comparar(t[k - 1], x) === 0 ? t[k - 1].puesto : k + 1; });
  return t;
}

export const completa = (j, resultados) => j.partidos.every(m => resultados[m.id]);

// Los tres recuadros de la hoja. Cada uno es null hasta que se sabe, y una lista por si hay empate total.
export function palmares(n, resultados) {
  const js = jornadas(n), ida = js.filter(j => !j.vuelta);
  const en = (tabla, puesto) => tabla.filter(x => x.puesto === puesto).map(x => x.i);
  const fin = js.every(j => completa(j, resultados)) ? clasificacion(n, resultados, js) : null;
  return {
    invierno: ida.every(j => completa(j, resultados)) ? en(clasificacion(n, resultados, ida), 1) : null,
    campeon: fin && en(fin, 1),
    subcampeon: fin && en(fin, 2), // vacía si hay empate en cabeza
  };
}

// Primera jornada con partidos por jugar; si no queda ninguna, la última.
export function jornadaActual(n, resultados) {
  const js = jornadas(n), k = js.findIndex(j => !completa(j, resultados));
  return k < 0 ? js.length - 1 : k;
}

export function barajar(lista, azar = Math.random) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
