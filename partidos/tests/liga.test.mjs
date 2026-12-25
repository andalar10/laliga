import test from 'node:test';
import assert from 'node:assert/strict';
import { jornadas, orden, clasificacion, palmares, jornadaActual, barajar } from '../js/liga.js';

for (const n of [4, 6]) test(`calendario de ${n}: todos juegan cada jornada y cada pareja se ve una vez por vuelta`, () => {
  const js = jornadas(n);
  assert.equal(js.length, (n - 1) * 2);
  const ids = js.flatMap(j => j.partidos.map(p => p.id));
  assert.deepEqual(ids, ids.map((_, i) => i));
  for (const j of js) assert.equal(new Set(j.partidos.flatMap(p => [p.l, p.v])).size, n);
  for (const vuelta of [false, true]) {
    const parejas = js.filter(j => j.vuelta === vuelta).flatMap(j => j.partidos.map(p => [p.l, p.v].sort().join('-')));
    assert.equal(new Set(parejas).size, n * (n - 1) / 2);
  }
});
for (const n of [4, 6]) test(`vuelta de ${n}: quien jugó en casa juega fuera`, () => {
  const js = jornadas(n), pares = v => js.filter(j => j.vuelta === v).flatMap(j => j.partidos.map(p => (v ? [p.v, p.l] : [p.l, p.v]).join('-'))).sort();
  assert.deepEqual(pares(true), pares(false));
});
test('un resultado apuntado antes de girar la vuelta sigue siendo de los mismos equipos', () => {
  // Partido 6 con 4 equipos: en la hoja, jugador 1 en casa contra el 2, y ganó 3-1.
  const m = jornadas(4)[3].partidos[0], r = { 6: { gl: 3, gv: 1 } };
  assert.deepEqual([m.l, m.v, orden(m, r[6])], [1, 0, { gl: 1, gv: 3 }]);
  assert.deepEqual(clasificacion(4, r).slice(0, 1).map(x => [x.i, x.pts, x.gf, x.gc]), [[0, 3, 3, 1]]);
});
test('puntos, goles y desempate por diferencia', () => {
  const t = clasificacion(4, { 0: { gl: 2, gv: 0 }, 1: { gl: 5, gv: 1 } });
  assert.deepEqual(t.map(x => x.i), [2, 0, 1, 3]);
  assert.deepEqual([t[0].pts, t[0].dg, t[0].g, t[3].p, t[3].dg], [3, 4, 1, 1, -4]);
  const e = clasificacion(4, { 0: { gl: 1, gv: 1 } });
  assert.deepEqual([e[0].pts, e[1].pts, e[0].puesto, e[1].puesto, e[2].puesto], [1, 1, 1, 1, 3]);
});
test('a igual diferencia deciden los goles a favor', () => {
  const t = clasificacion(4, { 0: { gl: 1, gv: 0 }, 1: { gl: 3, gv: 2 } });
  assert.deepEqual([t[0].i, t[1].i, t[1].puesto], [2, 0, 2]);
});
test('campeón de invierno al acabar la ida, campeón y subcampeón al final', () => {
  const r = {};
  const js = jornadas(6);
  assert.equal(palmares(6, r).invierno, null);
  js.filter(j => !j.vuelta).forEach(j => j.partidos.forEach(p => { r[p.id] = p.l < p.v ? { gl: 1, gv: 0 } : { gl: 0, gv: 1 }; }));
  assert.deepEqual(palmares(6, r).invierno, [0]);
  assert.equal(palmares(6, r).campeon, null);
  assert.equal(jornadaActual(6, r), 5);
  js.filter(j => j.vuelta).forEach(j => j.partidos.forEach(p => { r[p.id] = orden(p, p.l > p.v ? { gl: 9, gv: 0 } : { gl: 0, gv: 9 }); }));
  const p = palmares(6, r);
  assert.deepEqual([p.invierno, p.campeon, p.subcampeon], [[0], [5], [4]]);
  assert.equal(jornadaActual(6, r), 9);
});
test('empate total en cabeza: comparten título y no hay subcampeón', () => {
  const r = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i, { gl: 1, gv: 1 }]));
  assert.deepEqual([palmares(4, r).campeon.length, palmares(4, r).subcampeon.length], [4, 0]);
});
test('sortear conserva a todos', () => assert.deepEqual(barajar([1, 2, 3, 4, 5, 6]).sort(), [1, 2, 3, 4, 5, 6]));
