/* Pruebas del motor: partidas completas de la fase 1 con bots aleatorios + comprobaciones de invariantes.
 * Incluye la fase 2 (liga): calendarios, reglas de cada jugada y ligas completas jugadas por máquinas.
 * Uso: node tests/test_engine.js [nº de partidas] */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = path.join(__dirname, '..', 'src');
require(path.join(src, 'js/board.js')); require(path.join(src, 'js/formations.js')); require(path.join(src, 'js/liga.js'));
const Mo = require(path.join(src, 'js/engine.js'));
const LJ = globalThis.LJ;
['laliga', 'champions', 'original', 'leyendas'].forEach((id) => Mo.cargarMazo(JSON.parse(fs.readFileSync(path.join(src, 'data/' + id + '.json'), 'utf8'))));
const MAZOS = ['laliga', 'champions', 'original', 'leyendas']; // las simulaciones alternan los mazos

function mulberry(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---- comprobaciones estáticas ---- */
MAZOS.forEach((id) => Object.values(LJ.mazos[id].jug).filter((c) => c.pos === 'DEF').forEach((c) => assert(!c.acts.includes('PA'), 'los defensas no tienen pase atrás: ' + c.name + ' (' + id + ')')));
assert(!LJ.liga.GENERICAS.DEF.includes('PA'), 'caras genéricas de defensa sin pase atrás');
MAZOS.forEach((id) => Object.values(LJ.mazos[id].jug).forEach((c) => {
  assert(c.price >= 6 && c.price <= 40, 'precio entre 6 y 40: ' + c.name + ' (' + id + ')');
  const p = { 'Salvador': 'POR', 'Muralla': 'DEF', 'Visión de juego': 'MED', 'Pase de oro': 'MED', 'Killer': 'DEL' }; Object.keys(p).forEach((h) => assert(!c.skill.includes(h) || c.pos === p[h], h + ' en otra posición: ' + c.name));
  (c.skill || '').split(' | ').filter((t) => Object.keys(p).some((h) => t.startsWith(h))).forEach((t) => assert(/ (1|1-2|1-2-3)$/.test(t), 'habilidad de crack con nivel: ' + c.name + ' ' + t)); if (id === 'original') assert(!Object.keys(p).some((h) => c.skill.includes(h)), 'la original no lleva habilidades de crack');
  if (/Killer|Visión de juego/.test(c.skill)) assert(c.acts.includes('PB'), 'la habilidad necesita alguna cara mala: ' + c.name);
}));
['laliga', 'champions'].forEach((id) => { // jerarquía de cracks
  const J = Object.values(LJ.mazos[id].jug); const de = (n) => J.find((c) => c.name === n); const niv = (c) => ((/Salvador ([\d-]+)/.exec(c.skill) || [])[1] || '').split('-').filter(Boolean).length;
  assert(J.every((c) => c.pos !== 'POR' || c.name === 'Courtois' || (c.price < de('Courtois').price && niv(c) < niv(de('Courtois')))), 'Courtois, el mejor portero (' + id + ')');
  assert(!/Killer/.test(de('Vinícius Jr.').skill) && de('Raphinha').price > de('Vinícius Jr.').price, 'Raphinha por encima de Vinícius (' + id + ')');
});
{ // hojas reales: las seis acciones de una casilla sin futbolista son siempre las mismas
  const REAL = { POR: 'GOL GOL GOL GOL GOL PAR', DEF: 'CO GP GP PB PC PC', MED: 'GP GP LD PB PB PC', DEL: 'PB PB PB PB PC PF' };
  Object.keys(REAL).forEach((p) => { assert.strictEqual(LJ.liga.GENERICAS[p].slice().sort().join(' '), REAL[p], 'casilla vacía ' + p); assert.strictEqual(LJ.liga.carasSin(p, true), LJ.liga.GENERICAS[p]); assert.strictEqual(LJ.liga.carasSin(p, false), LJ.liga.RIVAL[p]); });
  const o = Object.values(LJ.mazos.original.jug); const n = {}; o.forEach((c) => { n[c.pos] = (n[c.pos] || 0) + 1; });
  assert.deepStrictEqual(n, { DEF: 47, DEL: 44, MED: 49, POR: 20 }, 'baraja original: reparto por posición');
  const par = (c) => c.acts.filter((a) => a === 'PAR').length; const co = o.find((c) => c.name === 'Courtois');
  assert(co.acts.every((a) => a === 'PAR' || a === 'GOL') && o.every((c) => c === co || par(c) < par(co)), 'Courtois es el mejor portero de la original');
}
{ // baraja de leyendas: mismo molde que la original y tácticas propias
  const L = Object.values(LJ.mazos.leyendas.jug), O = Object.values(LJ.mazos.original.jug); const F = LJ.formaciones;
  ['POR', 'DEF', 'MED', 'DEL'].forEach((p) => { const l = L.filter((c) => c.pos === p), o = O.filter((c) => c.pos === p); const s = (x) => x.reduce((a, c) => a + c.price, 0);
    assert.strictEqual(l.length, o.length, 'leyendas: mismos futbolistas por posición ' + p); assert.strictEqual(s(l), s(o), 'leyendas: mismo dinero por posición ' + p); });
  assert(L.every((c) => c.era && LJ.mazos.leyendas.clubs[c.club]), 'época y selección en todas');
  assert.deepStrictEqual(F.DEFS.filter((d) => d.leyenda).map((d) => d.esq), ['3-2-5', '4-2-4']); assert.strictEqual(F.paraMazo('leyendas').length, 8); ['laliga', 'champions', 'original'].forEach((m) => assert.strictEqual(F.paraMazo(m).length, 6));
  const rng = () => 0.5; const e = Mo.nuevaPartida('LEY', 'host', { mazo: 'laliga', tacticas: 'elegir' }); Mo.aplicar(e, { t: 'unirse', j: 'a', nombre: 'A' }, rng); Mo.aplicar(e, { t: 'unirse', j: 'b', nombre: 'B' }, rng);
  const tac = (id) => Mo.aplicar(e, { t: 'tactica', j: 'a', id }, rng).ok; const mz = (mazo) => assert(Mo.aplicar(e, { t: 'opciones', j: 'host', opciones: { mazo } }, rng).ok);
  assert(!tac('la-wm'), 'La WM no se usa en LaLiga'); mz('leyendas'); assert(tac('la-wm')); mz('champions'); assert.strictEqual(e.jugadores[0].formacion, null, 'al cambiar de baraja se suelta la táctica de leyenda');
  mz('leyendas'); assert(tac('la-wm')); assert(Mo.aplicar(e, { t: 'iniciar', j: 'host' }, rng).ok); assert.strictEqual(e.jugadores[0].slots.filter((s) => s.pos === 'DEL').length, 5);
  for (let s = 1; s <= 60; s++) { const m = MAZOS[s % 4]; const q = Mo.nuevaPartida('AZ', 'host', { mazo: m }); const r = mulberry(s); for (let i = 0; i < 8; i++) Mo.aplicar(q, { t: 'unirse', j: 'j' + i, nombre: 'N' + i }, r); assert(Mo.aplicar(q, { t: 'iniciar', j: 'host' }, r).ok);
    const u = new Set(q.jugadores.map((p) => p.formacion)); assert.strictEqual(u.size, m === 'leyendas' ? 8 : 6); assert(m === 'leyendas' || !u.has('la-wm') && !u.has('jogo-bonito'), 'al azar, las de leyenda solo con su baraja'); }
  console.log('OK: baraja de leyendas (reparto, precios y tácticas propias)'); Mo.activarMazo('laliga');
}
assert.strictEqual(LJ.tablero.N, 44, 'el tablero debe tener 44 casillas');
const celdas = new Set(LJ.tablero.CASILLAS.map((c) => { const q = LJ.tablero.celda(c.i); return q.x + ',' + q.y; }));
assert.strictEqual(celdas.size, 44, 'cada casilla ocupa una celda distinta');
LJ.formaciones.DEFS.forEach((d) => {
  const s = LJ.formaciones.slotsDe(d);
  assert.strictEqual(s.length, 11, d.id + ' debe tener 11 futbolistas');
  assert.strictEqual(s.filter((x) => x.cap).length, 1, d.id + ' un capitán');
  ['DEF', 'MED', 'DEL'].forEach((p) => {
    const nums = s.filter((x) => x.pos === p).flatMap((x) => x.nums).sort().join('');
    assert.strictEqual(nums, '123456', d.id + ' ' + p + ': las caras 1-6 deben repartirse exactamente una vez');
  });
});

/* ---- invariantes ---- */
function invariantes(e) {
  const vistos = new Map();
  const ver = (id, donde) => { assert(!vistos.has(id), 'carta duplicada ' + id + ' en ' + donde + ' y ' + vistos.get(id)); vistos.set(id, donde); };
  e.pilas.flat().forEach((i) => ver(i, 'pila')); e.mercado.flat().forEach((i) => ver(i, 'mercado')); e.descartes.forEach((i) => ver(i, 'descartes'));
  e.jugadores.forEach((p) => { Mo.cartasDe(p).forEach((i) => ver(i, 'equipo ' + p.nombre)); });
  assert.strictEqual(vistos.size, LJ.mazo.idsJ.length, 'deben existir todas las cartas de futbolista del mazo, hay ' + vistos.size);
  const va = new Map();
  const vera = (id, d) => { assert(!va.has(id), 'carta de acción duplicada ' + id + ' ' + d); va.set(id, d); };
  e.accionMazo.forEach((i) => vera(i, 'mazo')); e.accionDescartes.forEach((i) => vera(i, 'desc'));
  e.jugadores.forEach((p) => { p.mano.forEach((i) => vera(i, 'mano')); p.pendientes.forEach((i) => vera(i, 'pend')); });
  assert.strictEqual(va.size, 56, 'deben existir las 56 cartas de acción, hay ' + va.size);
  e.jugadores.forEach((p) => {
    assert(p.dinero >= 0, p.nombre + ' con dinero negativo: ' + p.dinero);
    p.slots.forEach((s) => { if (s.carta) assert.strictEqual(Mo.carta(s.carta).pos, s.pos, 'carta fuera de su demarcación'); });
    // si queda un hueco titular, no debe haber suplente de esa demarcación esperando
    p.slots.forEach((s) => { if (!s.carta) assert(!p.suplentes.some((x) => Mo.carta(x).pos === s.pos), 'suplente sin promocionar'); });
  });
  e.mercado.forEach((col) => assert(col.length <= 4));
}

/* ---- recolocar la plantilla (colocar): dentro de la misma demarcación y fuera de turno ---- */
(function () {
  const rng = mulberry(7); const e = Mo.nuevaPartida('COL', 'host', { mazo: 'laliga', tacticas: 'elegir' });
  ['A', 'B'].forEach((n, i) => Mo.aplicar(e, { t: 'unirse', j: 'j' + i, nombre: n }, rng));
  Mo.aplicar(e, { t: 'tactica', j: 'j0', id: 'tiki-taka' }, rng); Mo.aplicar(e, { t: 'tactica', j: 'j1', id: 'tiki-taka' }, rng);
  assert(Mo.aplicar(e, { t: 'iniciar', j: 'host' }, rng).ok);
  const quien = e.turno.j, otro = e.jugadores.find((p) => p.id !== quien);
  const meds = LJ.mazo.idsJ.filter((id) => LJ.mazo.jug[id].pos === 'MED').slice(0, 4);
  const delc = LJ.mazo.idsJ.find((id) => LJ.mazo.jug[id].pos === 'DEL');
  [meds[0], meds[1], meds[2], delc].forEach((id) => { e.pilas.forEach((q) => { const k = q.indexOf(id); if (k >= 0) q.splice(k, 1); }); e.mercado.forEach((q) => { const k = q.indexOf(id); if (k >= 0) q.splice(k, 1); }); });
  const meSl = otro.slots.filter((s) => s.pos === 'MED');
  meSl[0].carta = meds[0]; meSl[1].carta = meds[1]; otro.suplentes.push(meds[2], delc);
  const col = (carta, slot, j) => Mo.aplicar(e, { t: 'colocar', j: j || otro.id, carta, slot }, rng);
  // fuera de turno: un medio titular pasa a otra casilla de medios libre
  assert(col(meds[0], meSl[2].id).ok, 'un medio puede ir a cualquier casilla de medios, aunque no sea tu turno');
  assert.strictEqual(meSl[2].carta, meds[0]); assert.strictEqual(meSl[0].carta, null);
  // intercambio entre dos casillas ocupadas
  assert(col(meds[1], meSl[2].id).ok); assert.strictEqual(meSl[2].carta, meds[1]); assert.strictEqual(meSl[1].carta, meds[0]);
  // suplente a una casilla ocupada: el ocupante pasa a suplente
  assert(col(meds[2], meSl[0].id).ok && meSl[0].carta === meds[2]);
  // la casilla del capitán admite a cualquier medio
  const cap = meSl.find((s) => s.cap); assert(col(meds[1], cap.id).ok && cap.carta === meds[1] && Mo.esCapitan(otro, meds[1]));
  // otra demarcación, casilla inexistente, carta ajena y jugador ajeno: rechazados
  assert(!col(delc, meSl[0].id).ok, 'un delantero no puede jugar de medio');
  assert(!col(meds[0], 'XX9').ok); assert(!col(meds[3], meSl[0].id).ok, 'carta que no es tuya');
  assert(!col(meds[0], meSl[0].id, 'fantasma').ok, 'solo quien está en la partida');
  // no se puede recolocar mientras hay un clausulazo pendiente
  e.turno.pendiente = { tipo: 'clausulazo' }; assert(!col(meds[2], 'sup').ok, 'bloqueado con clausulazo pendiente'); e.turno.pendiente = null;
  assert(col(meds[2], 'sup').ok && otro.suplentes.includes(meds[2]));
  assert(col(meds[2], meSl[2].id).ok); assert(col(delc, otro.slots.find((s) => s.pos === 'DEL').id).ok);
  invariantes(e);
})();
console.log('OK: recolocar jugadores en cualquier casilla de su demarcación');

/* ---- una partida con bots ---- */
function partida(seed, nJug, opts, stats) {
  const rng = mulberry(seed);
  const e = Mo.nuevaPartida('TEST', 'host', opts);
  for (let i = 0; i < nJug; i++) assert(Mo.aplicar(e, { t: 'unirse', j: 'j' + i, nombre: 'Bot' + i }, rng).ok);
  assert(Mo.aplicar(e, { t: 'iniciar', j: 'host' }, rng).ok);
  let pasos = 0;
  while (e.fase === 'fichajes') {
    if (++pasos > 20000) throw new Error('la partida no termina (seed ' + seed + ')');
    const t = e.turno, p = Mo.jug(e, t.j); let a;
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    if (t.pendiente) {
      if (t.pendiente.tipo === 'fila') a = { t: 'elegir_fila', j: p.id, fila: Math.floor(rng() * 2) };
      else if (t.pendiente.tipo === 'clausulazo') {
        const c = Mo.candidatosClausulazo(e, p);
        if (c.length && rng() < 0.6) { const x = pick(c); a = { t: 'clausulazo', j: p.id, objetivo: x.j, carta: x.carta }; stats.clausulazos++; } else a = { t: 'renunciar', j: p.id };
      } else if (t.pendiente.tipo === 'deuda') { a = { t: 'vender', j: p.id, carta: pick(Mo.cartasDe(p)) }; stats.deudas++; }
    } else if (t.paso === 'tirar') {
      const mano = p.mano.filter((id) => ['elim_fila', 'elim_mercado', 'ficha_descartes'].includes(Mo.accion(id).k));
      if (mano.length && rng() < 0.5) {
        const id = pick(mano), k = Mo.accion(id).k;
        if (k === 'elim_fila') a = { t: 'jugar_carta', j: p.id, carta: id, fila: Math.floor(rng() * 2) };
        else if (k === 'elim_mercado') a = { t: 'jugar_carta', j: p.id, carta: id };
        else if (e.descartes.length) a = { t: 'jugar_carta', j: p.id, carta: id, objetivo: pick(e.descartes) };
      }
      if (!a && Mo.cartasDe(p).length && rng() < 0.1) a = { t: 'vender', j: p.id, carta: pick(Mo.cartasDe(p)) };
      if (!a) a = { t: 'tirar', j: p.id };
    } else {
      const f = Mo.fichajesPosibles(e, p);
      if (f.length && rng() < 0.75) a = { t: 'fichar', j: p.id, carta: pick(f) }; else a = { t: 'terminar', j: p.id };
    }
    if (!a) a = { t: 'terminar', j: p.id };
    const antes = e.v; const r = Mo.aplicar(e, a, rng);
    if (!r.ok) { // un bot torpe puede intentar algo inválido (p.ej. jugar una carta sin descartes): debe fallar limpio y no cambiar nada
      assert.strictEqual(e.v, antes); stats.rechazos++;
      if (t.paso === 'tirar' && !t.pendiente && a.t !== 'tirar') { assert(Mo.aplicar(e, { t: 'tirar', j: p.id }, rng).ok); }
      else if (t.pendiente) throw new Error('acción forzosa rechazada: ' + JSON.stringify(a) + ' -> ' + r.error);
      else assert(Mo.aplicar(e, { t: 'terminar', j: p.id }, rng).ok);
    }
    stats.acciones[a.t] = (stats.acciones[a.t] || 0) + 1;
    invariantes(e);
  }
  assert(['jornadas', 'extra'].includes(e.fase), 'tras los fichajes empieza la liga');
  e.jugadores.forEach((p) => assert(p.vueltas >= e.opciones.vueltas, p.nombre + ' no completó las vueltas'));
  stats.turnos += pasos; return e;
}

const N = parseInt(process.argv[2] || '120', 10);
const stats = { acciones: {}, clausulazos: 0, deudas: 0, rechazos: 0, turnos: 0 };
let k = 0;
assert.strictEqual(Mo.nuevaPartida('DEFECT', 'host').opciones.finVueltas, 'seguir', 'por defecto, quien acaba sigue hasta el final');
for (let s = 1; s <= N; s++) {
  const nJug = 2 + (s % 5); const dados = s % 2 ? 1 : 2; const finVueltas = s % 3 ? 'detener' : 'seguir';
  partida(s * 7919, nJug, { dados, finVueltas, mazo: MAZOS[s % MAZOS.length] }, stats); k++;
}
console.log('OK:', k, 'partidas completas de la fase 1 sin violar ningún invariante');
console.log('Acciones:', JSON.stringify(stats.acciones));
console.log('Clausulazos:', stats.clausulazos, '· Ventas forzadas por deuda:', stats.deudas, '· Intentos inválidos rechazados:', stats.rechazos);

/* ---- integridad de los mazos ---- */
MAZOS.forEach((id) => {
  const m = LJ.mazos[id]; const js = Object.values(m.jug);
  assert(js.length >= 160, id + ': al menos 160 futbolistas'); assert.strictEqual(m.idsA.length, 56, id + ': 56 cartas de acción');
  js.forEach((c) => { assert(m.clubs[c.club], id + ': club desconocido ' + c.club); assert.strictEqual(c.acts.length, 6); c.acts.forEach((a) => assert(m.acts[a], id + ': cara desconocida ' + a)); });
  ['POR', 'DEF', 'MED', 'DEL'].forEach((p) => assert(js.filter((c) => c.pos === p).length >= 20, id + ': pocos ' + p));
});
assert.strictEqual(Object.keys(LJ.mazos)[0], 'laliga');

/* ---- reglas concretas ---- */
{
  const rng = mulberry(5);
  const e = Mo.nuevaPartida('T2', 'host', { dados: 1 });
  Mo.aplicar(e, { t: 'unirse', j: 'a', nombre: 'Ana' }, rng); Mo.aplicar(e, { t: 'unirse', j: 'b', nombre: 'Ben' }, rng);
  assert(!Mo.aplicar(e, { t: 'iniciar', j: 'a' }, rng).ok, 'solo la mesa inicia');
  assert(Mo.aplicar(e, { t: 'iniciar', j: 'host' }, rng).ok);
  const t = e.turno, p = Mo.jug(e, t.j), otro = e.jugadores.find((x) => x.id !== t.j);
  assert(!Mo.aplicar(e, { t: 'tirar', j: otro.id }, rng).ok, 'no se puede tirar fuera de turno');
  assert(!Mo.aplicar(e, { t: 'terminar', j: p.id }, rng).ok, 'no se puede terminar sin tirar');
  assert(!Mo.aplicar(e, { t: 'fichar', j: p.id, carta: e.mercado[0][0] }, rng).ok, 'no se puede fichar sin casilla de fichaje');
  // SALIDA: pasar cobra 6M, caer justo cobra 9M
  p.casilla = 40; p.dinero = 100; const rng6 = () => 0.99; // dado = 6 → 40+6=46 → casilla 2, una pasada
  assert(Mo.aplicar(e, { t: 'tirar', j: p.id }, rng6).ok);
  assert.strictEqual(p.vueltas, 1); assert.strictEqual(p.casilla, 2);
  const q = otro; e.turno = { j: q.id, paso: 'tirar', permiso: null, pendiente: null, noFichar: false, n: 9 };
  q.casilla = 38; q.dinero = 100; const dinero0 = q.dinero; // 38+6=44 → casilla 0: cae justo
  assert(Mo.aplicar(e, { t: 'tirar', j: q.id }, rng6).ok);
  assert.strictEqual(q.casilla, 0); assert.strictEqual(q.vueltas, 1); assert.strictEqual(q.dinero, dinero0 + 9, 'caer justo en SALIDA cobra 9M');
  // vistas: la pública no filtra manos ni pilas
  const v = Mo.vistaPublica(e); assert(!('pilas' in v) && !('accionMazo' in v)); v.jugadores.forEach((x) => assert(!('mano' in x) && typeof x.manoN === 'number'));
  assert(!JSON.stringify(v).includes('"mano"'));
  console.log('OK: reglas concretas (turnos, SALIDA 6M/9M, permisos, vistas privadas)');
}

/* ---- sistemas repetidos: varios entrenadores pueden elegir el mismo ---- */
{
  const e = LJ.motor.nuevaPartida('TEST', 'a', { maxJugadores: 8 });
  ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].forEach((id) => assert(LJ.motor.aplicar(e, { t: 'unirse', j: id, nombre: id }).ok));
  assert(!LJ.motor.aplicar(e, { t: 'tactica', j: 'a', id: 'tiki-taka' }).ok, 'con sistema al azar no se puede elegir');
  assert(LJ.motor.aplicar(e, { t: 'opciones', j: 'a', opciones: { tacticas: 'elegir' } }).ok);
  ['a', 'b', 'c'].forEach((id) => assert(LJ.motor.aplicar(e, { t: 'tactica', j: id, id: 'tiki-taka' }).ok, 'elegir el mismo sistema'));
  assert(!LJ.motor.aplicar(e, { t: 'tactica', j: 'a', id: 'inventado' }).ok, 'sistema inexistente debe rechazarse');
  assert(!LJ.motor.aplicar(e, { t: 'color', j: 'a', c: 7 }).ok, 'color repetido rechazado (lo tiene el 8.º jugador)');
  assert(LJ.motor.aplicar(e, { t: 'color', j: 'h', c: 7 }).ok, 'volver a elegir el propio color es válido');
  assert(!LJ.motor.aplicar(e, { t: 'color', j: 'b', c: 9 }).ok, 'color fuera de rango rechazado');
  assert(LJ.motor.aplicar(e, { t: 'nombre', j: 'b', nombre: 'Beto' }).ok && !LJ.motor.aplicar(e, { t: 'nombre', j: 'c', nombre: 'beto' }).ok, 'nombres únicos');
  const r = LJ.motor.aplicar(e, { t: 'iniciar', j: 'a' }, Math.random); assert(r.ok, r.error);
  assert.strictEqual(e.jugadores.filter((p) => p.formacion === 'tiki-taka').length >= 3, true);
  assert(e.jugadores.every((p) => p.slots.length === 11), 'todos con 11 casillas');
  assert(e.jugadores.every((p) => p.formacion), 'todos con sistema (los que no eligieron, al azar)');
  assert.strictEqual(new Set(e.jugadores.map((p) => p.color)).size, 8, '8 colores distintos');
  console.log('OK: sistemas repetidos permitidos (8 jugadores)');
}

/* ---- máquinas: partidas completas jugadas solo por bots (1 humano simulado con la misma IA + 1..7 rivales) ---- */
{
  LJ.bots = require('../src/js/bots.js');
  let jugadas = 0, medias = [];
  for (let s = 1; s <= Math.max(10, Math.min(N, 40)); s++) {
    const rng = mulberry(s * 104729); const nb = 1 + (s % 7);
    const e = Mo.nuevaPartida('BOT' + s, 'host', { dados: s % 2 ? 1 : 2, mazo: MAZOS[(s >> 1) % MAZOS.length] });
    assert(Mo.aplicar(e, { t: 'unirse', j: 'h1', nombre: 'Humano' }, rng).ok);
    assert(Mo.aplicar(e, { t: 'bots', j: 'host', n: nb }, rng).ok, 'configurar ' + nb + ' bots');
    assert.strictEqual(e.jugadores.length, 1 + nb);
    assert(Mo.aplicar(e, { t: 'iniciar', j: 'host' }, rng).ok);
    e.jugadores.find((p) => p.id === 'h1').bot = true; // el «humano» también lo juega la IA en este test
    let pasos = 0;
    while (e.fase === 'fichajes') {
      if (++pasos > 30000) throw new Error('partida con bots sin terminar (seed ' + s + ')');
      const a = LJ.bots.decidir(e, rng); assert(a, 'el bot debe decidir algo');
      const antes = e.v; const r = Mo.aplicar(e, a, rng);
      assert(r.ok, 'acción de bot rechazada: ' + JSON.stringify(a) + ' → ' + r.error);
      invariantes(e);
    }
    assert(['jornadas', 'extra'].includes(e.fase), 'tras los fichajes empieza la liga');
    e.jugadores.forEach((p) => medias.push(p.slots.filter((x) => x.carta).length));
    jugadas++;
  }
  const media = medias.reduce((a, b) => a + b, 0) / medias.length;
  assert(media >= 7, 'los bots deberían completar casi todo su once titular (media ' + media.toFixed(1) + ')');
  console.log('OK: ' + jugadas + ' partidas solo con máquinas (1–7 rivales) · titulares medios al final: ' + media.toFixed(1) + '/11');
  // una persona que entra en sala llena desplaza a una máquina
  const e2 = Mo.nuevaPartida('B2', 'host', {});
  assert(Mo.aplicar(e2, { t: 'bots', j: 'host', n: 7 }).ok); assert(Mo.aplicar(e2, { t: 'unirse', j: 'x', nombre: 'X' }).ok); assert.strictEqual(e2.opciones.bots, 7);
  assert(Mo.aplicar(e2, { t: 'unirse', j: 'y', nombre: 'Y' }).ok);
  assert.strictEqual(e2.jugadores.length, 8); assert.strictEqual(e2.opciones.bots, 6);
  assert(!Mo.aplicar(e2, { t: 'bots', j: 'x', n: 1 }).ok, 'solo la mesa configura las máquinas');
  assert(!Mo.aplicar(e2, { t: 'bots', j: 'host', n: 8 }).ok, 'máximo 7 máquinas');
  console.log('OK: sala llena cede el sitio a una persona; solo la mesa configura las máquinas');
}


/* =====================  FASE 2: LIGA  ===================== */
{
  const Li = LJ.liga; LJ.bots = require('../src/js/bots.js');
  /* ---- calendarios: cada pareja se enfrenta 2 veces (una en casa y otra fuera) y nadie juega dos veces en una jornada ---- */
  for (let n = 2; n <= 8; n++) {
    const ids = Array.from({ length: n }, (_, i) => 't' + i); const cal = Li.calendario(ids);
    assert.strictEqual(cal.length, 2 * (n % 2 ? n : n - 1), 'jornadas con ' + n + ' equipos');
    const vistos = {};
    cal.forEach((j) => { const en = new Set(); j.forEach(([l, v]) => { assert(!en.has(l) && !en.has(v) && l !== v, 'equipo repetido en la jornada'); en.add(l); en.add(v); vistos[l + '>' + v] = (vistos[l + '>' + v] || 0) + 1; }); if (n % 2 === 0) assert.strictEqual(en.size, n, 'en cada jornada aparecen todos los equipos'); });
    ids.forEach((a) => ids.forEach((b) => { if (a !== b) assert.strictEqual(vistos[a + '>' + b], 1, a + ' recibe a ' + b + ' una vez'); }));
  }
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => Li.tamano(n, 'auto')), [4, 4, 4, 4, 6, 6, 8, 8]);
  assert.strictEqual(Li.tamano(3, 'no'), 3);
  const tb = Li.tablaVacia(['x', 'y', 'z']); tb.x.pts = 3; tb.y.pts = 3; tb.y.gf = 5; tb.y.gc = 1; tb.x.gf = 2; tb.x.gc = 1; tb.z.pts = 7;
  assert.deepStrictEqual(Li.ordenar(tb, ['x', 'y', 'z']), ['z', 'y', 'x'], 'desempate por diferencia de goles');
  console.log('OK: calendarios de 2 a 8 equipos (ida y vuelta), tamaño con relleno y desempate');

  /* ---- reglas de las jugadas, con dados guionizados ---- */
  const rv = (v) => (v - 0.5) / 6; // rng que produce exactamente la cara v
  const dados = (...vs) => { const q = vs.slice(); return () => { assert(q.length, 'faltan dados en el guion'); return rv(q.shift()); }; };
  let nid = 0;
  const crear = (pos, cara, skill) => { const id = 'zt' + (++nid); LJ.mazos.laliga.jug[id] = { id, club: 'RMA', name: 'T' + id, shirt: 'T', num: 1, pos, rar: 'n', price: 10, acts: [cara, cara, cara, cara, cara, cara], skill: skill || '' }; return id; };
  const accionId = (k) => LJ.mazos.laliga.idsA.find((id) => LJ.mazos.laliga.acc[id].k === k);
  const confirmar = (e) => { while (e.partido && e.partido.paso === 'alineacion') assert(Mo.aplicar(e, { t: 'listo', j: Mo.pendientesPartido(e)[0].eq }, mulberry(5)).ok); };
  function montar(opts, pend, sinConfirmar) {
    const rng = mulberry(11); const e = Mo.nuevaPartida('LG', 'host', Object.assign({ mazo: 'laliga', relleno: 'no' }, opts || {}));
    ['a', 'b'].forEach((id) => Mo.aplicar(e, { t: 'unirse', j: id, nombre: id.toUpperCase() }, rng));
    assert(Mo.aplicar(e, { t: 'iniciar', j: 'host' }, rng).ok);
    const usado = new Set();
    e.jugadores.forEach((p) => { p.slots.forEach((s) => { const id = LJ.mazo.idsJ.find((x) => LJ.mazo.jug[x].pos === s.pos && !usado.has(x)); usado.add(id); s.carta = id; }); p.vueltas = 3; });
    if (pend) Object.keys(pend).forEach((k) => pend[k].forEach((c) => Mo.jug(e, k).pendientes.push(accionId(c))));
    e.turno = { j: 'a', paso: 'cierre', permiso: null, pendiente: null, noFichar: false, n: 99 };
    assert(Mo.aplicar(e, { t: 'terminar', j: 'a' }, rng).ok);
    assert.strictEqual(e.fase, 'jornadas'); assert(e.partido, 'empieza el primer partido'); if (!sinConfirmar) confirmar(e);
    return e;
  }
  /* Pone en todas las casillas de cada línea la carta indicada y deja que «a» ataque primero con una jugada nueva. */
  function guion(e, cfg) {
    confirmar(e);
    const pt = e.partido; const neutra = { POR: crear('POR', 'GOL'), DEF: crear('DEF', 'PB'), MED: crear('MED', 'PB'), DEL: crear('DEL', 'PB') }; // sin habilidades que alteren la prueba
    ['a', 'b'].forEach((id) => { pt.al[id].forEach((s) => { s.carta = (cfg[id] && cfg[id][s.pos]) || neutra[s.pos]; }); });
    pt.orden = ['a', 'b']; pt.k = 0; pt.ronda = cfg.ronda || 0; pt.paso = 'jugada'; pt.listos = [];
    pt.jug = nueva('a', ['DEF', 'MED', 'DEL'][pt.ronda]);
    return pt;
  }
  const nueva = (eq, linea) => ({ eq, linea, paso: 'jugador', quien: eq, slot: null, carta: null, cara: null, pasos: 0, tipo: null, gol: null, salva: null });
  /* Cada valor es una tirada distinta (una acción «dado»); se detiene en la primera rechazada. */
  const dado = (e, j, ...vs) => { let r; for (const v of vs) { r = Mo.aplicar(e, { t: 'dado', j }, dados(v)); if (!r.ok) return r; } return r; };
  const saltarExtra = (e) => { // juega con la IA los fichajes extra; el último que mueve queda como «máquina» para que el siguiente partido no se simule
    let g = 0; while (e.fase === 'extra') { assert(++g < 5000); e.jugadores.forEach((p) => { p.bot = p.id === e.turno.j; }); const a = LJ.bots.decidir(e); assert(Mo.aplicar(e, a).ok); }
    e.jugadores.forEach((p) => { p.bot = false; });
  };

  { // cadena de balón: defensa AM → medio TP → portero rival falla (GOL) → gol y turno del rival
    const e = montar(); const pt = guion(e, { a: { DEF: crear('DEF', 'AM'), MED: crear('MED', 'TP') }, b: { POR: crear('POR', 'GOL') } });
    assert(!dado(e, 'b', 3).ok, 'solo tira quien tiene la jugada');
    assert(dado(e, 'a', 3).ok); assert.strictEqual(pt.jug.paso, 'accion');
    assert(dado(e, 'a', 4).ok); assert.strictEqual(pt.jug.linea, 'MED'); assert.strictEqual(pt.jug.paso, 'jugador', 'asistencia medio → nueva tirada para elegir al medio');
    assert(dado(e, 'a', 2, 5).ok); assert.strictEqual(pt.jug.paso, 'portero'); assert.strictEqual(pt.jug.quien, 'b');
    assert(!dado(e, 'a', 1).ok, 'el portero rival es quien tira');
    assert(dado(e, 'b', 1).ok); assert.strictEqual(pt.marcador.a, 1, 'gol de a');
    assert.strictEqual(pt.jug.eq, 'b'); assert.strictEqual(pt.jug.linea, 'DEF', 'tras la jugada de a, la defensa de b');
  }
  { // pase atrás y pérdida de balón; las jugadas alternan entre equipos
    const e = montar(); const pt = guion(e, { a: { MED: crear('MED', 'PA'), DEF: crear('DEF', 'PB') }, ronda: 1 });
    assert(dado(e, 'a', 2, 3).ok); assert.strictEqual(pt.jug.linea, 'DEF', 'pase atrás va a la defensa'); assert.strictEqual(pt.jug.paso, 'jugador');
    assert(dado(e, 'a', 1, 6).ok); assert.strictEqual(pt.jug.eq, 'b', 'pérdida de balón: pasa el turno'); assert.strictEqual(pt.jug.linea, 'MED'); assert.strictEqual(pt.ronda, 1);
  }
  { // penalti a favor: 3-6 gol, 2-6 con lanzador; libre directo 5-6 / 4-6; córner 6 / 5-6 con remata-córners
    const caso = (cara, skill, d, gol) => {
      const e = montar(); const pt = guion(e, { a: { DEL: crear('DEL', cara, skill) }, ronda: 2 });
      assert(dado(e, 'a', 1, 1).ok); assert.strictEqual(pt.jug.paso, 'extra'); assert(dado(e, 'a', d).ok);
      assert.strictEqual(pt.marcador.a, gol ? 1 : 0, cara + ' skill=' + skill + ' d=' + d);
    };
    caso('PF', '', 2, false); caso('PF', '', 3, true); caso('PF', 'Lanzador de penaltis', 2, true);
    caso('LD', '', 4, false); caso('LD', '', 5, true); caso('LD', 'Especialista en libres directos', 4, true);
    caso('CO', '', 5, false); caso('CO', '', 6, true);
    const e = montar(); const pt = guion(e, { a: { DEL: crear('DEL', 'CO'), MED: crear('MED', 'PB', 'Remata-córners') }, ronda: 2 });
    assert(dado(e, 'a', 1, 1, 5).ok); assert.strictEqual(pt.marcador.a, 1, 'un remata-córners del equipo basta para marcar con 5');
  }
  { // penalti en contra: lo para el portero propio con 1-2 (1-3 si es experto); sin parar es gol rival
    const caso = (skill, d, golRival) => {
      const e = montar(); const pt = guion(e, { a: { DEF: crear('DEF', 'PC'), POR: crear('POR', 'PAR', skill) } });
      assert(dado(e, 'a', 1, 1).ok); assert.strictEqual(pt.jug.paso, 'portero'); assert.strictEqual(pt.jug.quien, 'a', 'el portero propio tira'); assert(dado(e, 'a', d).ok);
      assert.strictEqual(pt.marcador.b, golRival ? 1 : 0, 'PC skill=' + skill + ' d=' + d);
    };
    caso('', 2, false); caso('', 3, true); caso('Experto en penaltis', 3, false); caso('Experto en penaltis', 4, true);
  }
  { // tiro a puerta: el portero rival para con su cara PAR
    const e = montar(); const pt = guion(e, { a: { DEF: crear('DEF', 'TP') }, b: { POR: crear('POR', 'PAR') } });
    assert(dado(e, 'a', 1, 1).ok && dado(e, 'b', 4).ok); assert.strictEqual(pt.marcador.a, 0); assert.strictEqual(pt.jug.eq, 'b');
  }
  { // tarjeta roja en jugada: sale del partido, se sanciona el siguiente y un expulsado no se sustituye
    const roja = crear('DEF', 'TR'); const e = montar(); const pt = guion(e, {}); pt.al.a.find((s) => s.pos === 'DEF' && s.nums.includes(1)).carta = roja;
    assert(dado(e, 'a', 1, 1).ok); assert(pt.al.a.every((s) => s.carta !== roja), 'su carta sale del sistema'); assert.deepStrictEqual(pt.exp.a, [roja]);
    // al terminar el partido, la sanción se guarda y en el siguiente partido no está alineado
    const pa = Mo.jug(e, 'a'); pa.slots.find((s) => s.pos === 'DEF').carta = roja; const sup = crear('DEF', 'PB'); pa.suplentes = [sup];
    pt.ronda = 2; pt.k = 1; pt.jug = nueva('b', 'DEL'); pt.al.b.filter((s) => s.pos === 'DEL').forEach((s) => { s.carta = crear('DEL', 'PB'); });
    assert(dado(e, 'b', 1, 1).ok); assert.strictEqual(e.partido.paso, 'fin', 'sin cartas +90 el partido se cierra solo'); assert.deepStrictEqual(e.liga.sanc.a, [roja]);
    ['a', 'b'].forEach((j) => assert(Mo.aplicar(e, { t: 'listo', j }, mulberry(5)).ok));
    assert.strictEqual(e.fase, 'extra', 'con 2 equipos y sin relleno la jornada es un solo partido: toca fichajes extra');
    saltarExtra(e); confirmar(e); const pt2 = e.partido; assert(pt2, 'empieza el segundo partido (vuelta)');
    assert(pt2.al.a.every((s) => s.carta !== roja), 'el sancionado no se alinea'); assert(pt2.al.a.some((s) => s.carta === sup), 'lo sustituye un suplente de su demarcación');
  }
  { // VAR: anula goles normales, no de penalti
    const e = montar(); const pt = guion(e, { a: { DEF: crear('DEF', 'TP') }, b: { POR: crear('POR', 'GOL') } }); const v = accionId('var'); Mo.jug(e, 'b').mano.push(v);
    assert(dado(e, 'a', 1, 1).ok && dado(e, 'b', 1).ok); assert.strictEqual(pt.jug.paso, 'var'); assert.strictEqual(pt.jug.quien, 'b'); assert.strictEqual(pt.marcador.a, 1);
    assert(!dado(e, 'b', 1).ok, 'hay que decidir el VAR primero');
    assert(Mo.aplicar(e, { t: 'var', j: 'b', usar: true }).ok); assert.strictEqual(pt.marcador.a, 0, 'gol anulado'); assert(!Mo.jug(e, 'b').mano.includes(v)); assert(e.accionDescartes.includes(v));
    const e2 = montar(); const pt2 = guion(e2, { a: { DEL: crear('DEL', 'PF') }, ronda: 2 }); Mo.jug(e2, 'b').mano.push(accionId('var'));
    assert(dado(e2, 'a', 1, 1, 6).ok); assert.strictEqual(pt2.marcador.a, 1); assert.notStrictEqual(pt2.jug && pt2.jug.paso, 'var', 'un gol de penalti no se puede anular');
    const e3 = montar(); const pt3 = guion(e3, { a: { DEF: crear('DEF', 'TP') }, b: { POR: crear('POR', 'GOL') } }); Mo.jug(e3, 'b').mano.push(accionId('var'));
    assert(dado(e3, 'a', 1, 1).ok && dado(e3, 'b', 1).ok && Mo.aplicar(e3, { t: 'var', j: 'b', usar: false }).ok); assert.strictEqual(pt3.marcador.a, 1, 'si no lo usa, el gol vale');
  }
  { // Salvador (regla propia): anula el gol con los números indicados
    const caso = (d, anula, reglas) => {
      const e = montar({ reglasPropias: reglas !== false }); const pt = guion(e, { a: { DEF: crear('DEF', 'TP') }, b: { POR: crear('POR', 'GOL', 'Salvador 1-2-3') } });
      assert(dado(e, 'a', 1, 1).ok && dado(e, 'b', 1).ok);
      if (reglas === false) { assert.strictEqual(pt.marcador.a, 1); return; }
      assert.strictEqual(pt.jug.paso, 'salvador'); assert.strictEqual(pt.marcador.a, 0, 'aún no es gol'); assert(!e.log.some((l) => /¡GOL/.test(l.tx)) && !e.radio.some((x) => x.t === 'gol'), 'no se canta antes de tirar'); assert(dado(e, 'b', d).ok); assert.strictEqual(e.radio.some((x) => x.t === 'gol'), !anula); assert.strictEqual(pt.marcador.a, anula ? 0 : 1, 'Salvador d=' + d);
    };
    caso(3, true); caso(4, false); caso(1, true); caso(1, true, false);
  }
  { // Salvador falla y entonces se ofrece el VAR; la narración se cambia a mitad de partida, el resto de opciones no
    const e = montar(); const pt = guion(e, { a: { DEF: crear('DEF', 'TP') }, b: { POR: crear('POR', 'GOL', 'Salvador 1') } }); Mo.jug(e, 'b').mano.push(accionId('var'));
    assert(dado(e, 'a', 1, 1).ok && dado(e, 'b', 1, 6).ok); assert.strictEqual(pt.marcador.a, 1); assert.strictEqual(pt.jug.paso, 'var');
    assert(Mo.aplicar(e, { t: 'opciones', j: 'host', opciones: { narracion: false } }).ok); assert.strictEqual(e.opciones.narracion, false);
    assert(!Mo.aplicar(e, { t: 'opciones', j: 'a', opciones: { narracion: true } }).ok); assert(!Mo.aplicar(e, { t: 'opciones', j: 'host', opciones: { dados: 2 } }).ok);
  }
  { // habilidades de crack por niveles: con los números de la carta actúan, con el resto no
    const DADOS = [1, 2, 3, 4, 5, 6]; const NIV = { '1': 1, '1-2': 2, '1-2-3': 3 };
    const caso = (cartas, ronda, reglas) => { const e = montar({ reglasPropias: reglas !== false }); return [e, guion(e, Object.assign({ ronda }, cartas))]; };
    Object.keys(NIV).forEach((n) => DADOS.forEach((d) => {
      const si = d <= NIV[n]; const q = n + ' d=' + d; let e, pt;
      // Killer: rechace tras la parada
      [e, pt] = caso({ a: { DEL: crear('DEL', 'TP', 'Killer ' + n) }, b: { POR: crear('POR', 'PAR') } }, 2);
      assert(dado(e, 'a', 1, 1).ok && dado(e, 'b', 1).ok); assert.strictEqual(pt.jug.paso, 'crack'); assert.strictEqual(pt.jug.quien, 'a'); assert(!dado(e, 'b', 1).ok, 'tira el dueño');
      assert(dado(e, 'a', d).ok); assert.strictEqual(pt.marcador.a, si ? 1 : 0, 'Killer rechace ' + q);
      // Killer y Visión de juego: repetir una acción mala
      [['DEL', 'Killer', 2], ['MED', 'Visión de juego', 1]].forEach(([pos, hab, r]) => {
        const [e2, p2] = caso({ a: { [pos]: crear(pos, 'PB', hab + ' ' + n) } }, r); assert(dado(e2, 'a', 1, 1).ok); assert.strictEqual(p2.jug.paso, 'crack', hab);
        assert(dado(e2, 'a', d).ok); if (si) { assert.strictEqual(p2.jug.paso, 'accion', hab + ' ' + q); assert(dado(e2, 'a', 1).ok); } assert(p2.jug.eq === 'b' || p2.k > 0, 'una sola vez por jugada: ' + hab + ' ' + q);
      });
      // Pase de oro: el delantero que recibe tira directo a puerta
      [e, pt] = caso({ a: { MED: crear('MED', 'AD', 'Pase de oro ' + n), DEL: crear('DEL', 'PB') }, b: { POR: crear('POR', 'GOL') } }, 1);
      assert(dado(e, 'a', 1, 1).ok); assert.strictEqual(pt.jug.paso, 'crack'); assert(dado(e, 'a', d, 1).ok); assert.strictEqual(pt.jug.paso, si ? 'portero' : 'accion', 'Pase de oro ' + q);
      // Muralla: tapa el tiro antes que el portero, en todos los tiros
      [e, pt] = caso({ a: { DEF: crear('DEF', 'TP') }, b: { DEF: crear('DEF', 'PB', 'Muralla ' + n), POR: crear('POR', 'GOL') } });
      assert(dado(e, 'a', 1, 1).ok); assert.strictEqual(pt.jug.paso, 'muralla'); assert.strictEqual(pt.jug.quien, 'b'); assert(dado(e, 'b', d).ok);
      if (si) assert.strictEqual(pt.marcador.a, 0); else { assert.strictEqual(pt.jug.paso, 'portero', 'Muralla ' + q); assert(dado(e, 'b', 1).ok); assert.strictEqual(pt.marcador.a, 1); }
    }));
    let [e, pt] = caso({ a: { DEL: crear('DEL', 'TP', 'Killer 1-2-3') }, b: { DEF: crear('DEF', 'PB', 'Muralla 1-2-3'), POR: crear('POR', 'PAR') } }, 2, false);
    assert(dado(e, 'a', 1, 1).ok); assert.strictEqual(pt.jug.paso, 'portero', 'desactivadas: sin Muralla'); assert(dado(e, 'b', 1).ok); assert.strictEqual(pt.jug.eq, 'b', 'desactivadas: sin Killer');
    [e, pt] = caso({ a: { DEL: crear('DEL', 'TP', 'Killer 1') }, b: { POR: crear('POR', 'PAR', 'Salvador 1') } }, 2); // un rechace también se puede salvar
    assert(dado(e, 'a', 1, 1).ok && dado(e, 'b', 1).ok && dado(e, 'a', 1).ok); assert.strictEqual(pt.jug.paso, 'salvador'); assert(dado(e, 'b', 1).ok); assert.strictEqual(pt.marcador.a, 0);
  }
  { // GOL +90': se juega al acabar el partido, antes del recuento
    const e = montar(); const g = accionId('gol90'); Mo.jug(e, 'a').mano.push(g); const pt = guion(e, { b: { DEL: crear('DEL', 'PB') }, ronda: 2 });
    pt.k = 1; pt.jug = nueva('b', 'DEL');
    assert(dado(e, 'b', 1, 1).ok); assert.strictEqual(pt.paso, 'mas90'); assert.strictEqual(e.partido, pt, 'espera a quien tiene la carta');
    assert(!Mo.aplicar(e, { t: 'jugar_gol90', j: 'b', carta: g }).ok, 'la carta no es de b');
    assert(Mo.aplicar(e, { t: 'jugar_gol90', j: 'a', carta: g }).ok); assert.strictEqual(pt.paso, 'fin', 'se cierra al quedarse sin cartas'); assert.strictEqual(e.partido, pt, 'el resultado espera en pantalla');
    assert.deepStrictEqual(pt.goles, [{ eq: 'a', tipo: 'gol90' }]); assert(!Mo.aplicar(e, { t: 'dado', j: 'a' }).ok); assert(!Mo.aplicar(e, { t: 'listo', j: 'zz' }).ok, 'un extraño no puede seguir');
    { const f = JSON.parse(JSON.stringify(e)); assert(Mo.aplicar(f, { t: 'listo', j: f.hostId }, mulberry(5)).ok, 'la mesa sigue por todos'); assert(!f.partido || f.partido.paso !== 'fin'); assert.strictEqual(f.liga.res.length, 1); }
    assert(Mo.aplicar(e, { t: 'listo', j: 'a' }, mulberry(5)).ok); assert.strictEqual(e.partido, pt, 'espera a la otra persona'); assert.deepStrictEqual(Mo.pendientesPartido(e), [{ eq: 'b', tipo: 'fin' }]);
    assert(Mo.aplicar(e, { t: 'listo', j: 'b' }, mulberry(5)).ok); assert(!e.partido || e.partido !== pt, 'y sigue'); assert.strictEqual(e.liga.res.length, 1, 'el partido cuenta una sola vez');
    assert.deepStrictEqual(e.liga.res[0], { j: 0, l: pt.l, v: pt.v, gl: pt.l === 'a' ? 1 : 0, gv: pt.v === 'a' ? 1 : 0, goles: [{ eq: 'a', tipo: 'gol90' }], exp: { a: [], b: [] } });
    assert.strictEqual(e.liga.tabla.a.pts, 3); assert.strictEqual(e.liga.tabla.b.pts, 0);
  }
  { // paso de alineación: se recoloca antes del partido, no durante; no se tira hasta que confirman los dos
    const e = montar({}, null, true); const pt = e.partido; const pa = Mo.jug(e, 'a'); assert.strictEqual(pt.paso, 'alineacion');
    assert.deepStrictEqual(Mo.pendientesPartido(e).map((x) => x.eq + x.tipo).sort(), ['aalineacion', 'balineacion']);
    const [d1, d2] = pa.slots.filter((s) => s.pos === 'DEF'); const c1 = d1.carta, c2 = d2.carta;
    assert(!Mo.aplicar(e, { t: 'dado', j: 'a' }).ok, 'aún no se tira');
    assert(Mo.aplicar(e, { t: 'listo', j: 'a' }, mulberry(5)).ok); assert.strictEqual(pt.paso, 'alineacion', 'espera al rival');
    assert(Mo.aplicar(e, { t: 'colocar', j: 'a', carta: c1, slot: d2.id }).ok, 'se recoloca antes del partido');
    assert(Mo.aplicar(e, { t: 'listo', j: 'b' }, mulberry(5)).ok); assert.strictEqual(pt.paso, 'jugada'); assert.deepStrictEqual(pt.listos, []);
    assert.strictEqual(pt.al.a.find((s) => s.id === d2.id).carta, c1, 'juega con la alineación ajustada'); assert.strictEqual(pt.al.a.find((s) => s.id === d1.id).carta, c2);
    assert(!Mo.aplicar(e, { t: 'colocar', j: 'a', carta: c2, slot: d2.id }).ok, 'durante el partido no');
  }
  { // cartas de acción pendientes: Baja forma (gol en contra al inicio) y Tarjeta roja (el mejor fuera, sustituido por suplente)
    const e = montar({}, { a: ['baja_forma', 'tarjeta_roja'] }); const pt = e.partido; const pa = Mo.jug(e, 'a');
    assert.strictEqual(pt.marcador.b, 1, 'baja forma: a encaja un gol al inicio'); assert.strictEqual(pt.marcador.a, 0); assert.strictEqual(pa.pendientes.length, 0);
    const mejor = pa.slots.map((s) => s.carta).sort((x, y) => LJ.mazo.jug[y].price - LJ.mazo.jug[x].price)[0];
    assert(pt.al.a.every((s) => s.carta !== mejor), 'el futbolista de mayor valor no juega'); assert(pa.slots.some((s) => s.carta === mejor), 'su plantilla real no cambia');
  }
  { // equipos sin entrenador: relleno hasta 4, juegan con acciones genéricas, sin tirada de futbolista, los mueve la mesa
    const e = montar({ relleno: 'auto' }); assert.strictEqual(e.liga.equipos.length, 4); assert.strictEqual(e.liga.cal.length, 6);
    assert.strictEqual(e.liga.equipos.filter((q) => q.relleno).length, 2);
    let guard = 0, vioSistema = false; const r = mulberry(3);
    while (e.partido && e.fase === 'jornadas' && guard++ < 4000) {
      const pend = Mo.pendientesPartido(e)[0]; if (!pend) break;
      if (pend.tipo === 'dado' && !Mo.jug(e, pend.eq)) { vioSistema = true; assert(!Mo.aplicar(e, { t: 'dado', j: 'a' }, r).ok, 'las personas no mueven a los rivales sin entrenador'); assert.strictEqual(e.partido.jug.paso === 'jugador', false, 'sin tirada de futbolista'); assert(Mo.aplicar(e, { t: 'dado', j: 'sistema' }, r).ok); continue; }
      assert(Mo.aplicar(e, pend.tipo === 'dado' ? { t: 'dado', j: pend.eq } : pend.tipo === 'var' ? { t: 'var', j: pend.eq, usar: true } : { t: 'listo', j: pend.eq }, r).ok);
    }
    assert(e.liga.res.length >= 2, 'se jugaron los dos partidos de la jornada (uno puede ser entre rivales sin entrenador)');
    assert(e.liga.res.some((x) => /^rival/.test(x.l) || /^rival/.test(x.v)), 'hay partidos con rivales sin entrenador'); assert(vioSistema || e.liga.res.every((x) => !/^rival/.test(x.l) || !/^[ab]$/.test(x.v)));
  }
  console.log('OK: reglas de la fase 2 (cadena de balón, penaltis, libres, córners, tarjetas, VAR, Salvador, Killer, GOL +90, rivales sin entrenador)');

  /* ---- ligas completas: entrenadores de la IA, 2 a 8 equipos, con y sin relleno, ambos mazos; en las impares h0 es «persona» (partidos paso a paso) ---- */
  let maxEstado = 0; const LIGAS = Math.max(8, Math.min(N, 24)); let nPart = 0, nExtra = 0, nPaso = 0;
  for (let s = 1; s <= LIGAS; s++) {
    const rng = mulberry(s * 15485863); const n = 2 + (s % 7); const relleno = s % 3 === 0 ? 'no' : 'auto';
    const e = Mo.nuevaPartida('LIG' + s, 'host', { dados: 1 + (s % 2), mazo: MAZOS[s % MAZOS.length], relleno, vueltas: 1 + (s % 2), reglasPropias: s % 4 !== 0, finVueltas: s % 3 ? 'detener' : 'seguir' });
    for (let i = 0; i < n; i++) assert(Mo.aplicar(e, { t: 'unirse', j: 'h' + i, nombre: 'H' + i }, rng).ok);
    assert(Mo.aplicar(e, { t: 'iniciar', j: 'host' }, rng).ok);
    e.jugadores.forEach((p) => { p.bot = !(s % 2 && p.id === 'h0'); });
    const accionPara = () => { // la IA mueve también a la «persona» h0 cuando le toca
      let a = LJ.bots.decidir(e, rng); if (a) return a;
      const quien = e.fase === 'jornadas' ? (Mo.pendientesPartido(e)[0] || {}).eq : e.turno && e.turno.j; const p = quien && Mo.jug(e, quien);
      assert(p && !p.bot, 'alguien tiene que poder actuar en la fase ' + e.fase + ' (seed ' + s + ')');
      p.bot = true; try { a = LJ.bots.decidir(e, rng); } finally { p.bot = false; } return a;
    };
    let nFin = 0; const vistas = new Set();
    let pasos = 0, extraN = 0; const fases = new Set();
    while (e.fase !== 'final') {
      if (++pasos > 300000) throw new Error('liga sin terminar (seed ' + s + ', fase ' + e.fase + ')');
      fases.add(e.fase); if (e.fase === 'extra') extraN++; if (e.fase === 'jornadas' && e.partido) nPaso++;
      const a = accionPara(); assert(a, 'sin acción (fase ' + e.fase + ')');
      if (e.partido && e.partido.paso === 'fin') { const q = e.partido; [q.l, q.v].forEach((id) => assert.strictEqual((q.goles || []).filter((g) => g.eq === id && !g.anulado).length, q.marcador[id], 'autores = marcador')); nFin++; }
      if (e.fase === 'extra') e.jugadores.forEach((p) => { const x = Mo.tiradasExtra(e, p.id); assert(x >= 0 && x <= 2); if (e.turno.j === p.id) vistas.add(x); });
      const r = Mo.aplicar(e, a, rng); assert(r.ok, 'acción rechazada ' + JSON.stringify(a) + ' → ' + r.error + ' (fase ' + e.fase + ', seed ' + s + ')');
      if (pasos % 9 === 0) invariantes(e);
    }
    invariantes(e);
    const L = e.liga; const ids = L.equipos.map((q) => q.id); const T = L.tabla;
    assert.strictEqual(L.equipos.length, LJ.liga.tamano(n, relleno)); assert(fases.has('extra'), 'hay fichajes extra entre jornadas');
    ids.forEach((id) => assert.strictEqual(T[id].pj, 2 * (ids.length - 1), id + ' juega 2·(N−1) partidos'));
    assert.strictEqual(L.res.length, ids.length * (ids.length - 1), 'todos los partidos de ida y vuelta');
    const gf = ids.reduce((a, id) => a + T[id].gf, 0), gc = ids.reduce((a, id) => a + T[id].gc, 0); assert.strictEqual(gf, gc, 'goles a favor = en contra');
    ids.forEach((id) => { assert.strictEqual(T[id].g + T[id].e + T[id].p, T[id].pj); assert.strictEqual(T[id].pts, 3 * T[id].g + T[id].e); });
    L.res.forEach((r) => { [[r.l, r.gl], [r.v, r.gv]].forEach(([id, n]) => assert.strictEqual(r.goles.filter((g) => g.eq === id && !g.anulado).length, n, 'el resumen guardado cuadra')); });
    { const G = L.res.flatMap((r) => r.goles).filter((g) => !g.anulado && g.c && ['tp', 'pf', 'ld', 'co'].includes(g.tipo)); const suma = (k) => Object.values(L.est).reduce((a, x) => a + x[k], 0);
      assert.strictEqual(suma('g'), G.length, 'goles de futbolistas'); assert.strictEqual(suma('as'), G.filter((g) => g.as && g.as.c).length, 'asistencias'); assert(suma('pos') > 0 && suma('neg') > 0 && suma('gr') <= suma('neg') && !L.estParcial);
      const s = Mo.estadisticas(e); assert(s.mejores.length && s.goles.length && s.mejores.every((x, i, a) => !i || a[i - 1].pts >= x.pts) && s.peores.every((x) => x.pts < 0 && !s.mejores.some((y) => y.id === x.id)) && s.goles[0].g === Math.max(...Object.values(L.est).map((x) => x.g)));
      assert(e.reloj && e.reloj.fichajes >= 0 && e.reloj.liga >= 0 && !e.reloj.parcial); if (s.goles[0]) maxEstado = Math.max(maxEstado, JSON.stringify(Mo.vistaPublica(e)).length); }
    assert.deepStrictEqual([...vistas].sort(), [0, 1, 2], 'tiradas 0, 1 y 2 en los fichajes extra'); if (s % 2) assert(nFin > 0, 'los partidos de personas paran en el resumen');
    assert.strictEqual(e.partido, null); assert.strictEqual(e.fase, 'final'); assert(e.log.some((l) => /gana LALIGA/.test(l.tx)));
    nPart += L.res.length; nExtra += extraN;
    e.jugadores.forEach((p) => { assert(p.mano.every((id) => ['elim_fila', 'elim_mercado', 'ficha_descartes', 'gol90', 'var'].includes(Mo.accion(id).k)), 'manos coherentes'); // con equipos impares y sin relleno, quien descansa en la última jornada puede quedarse con una carta sin partido en el que gastarla
      const descansa = !e.liga.cal[e.liga.cal.length - 1].some((m) => [].concat(Array.isArray(m) ? m : Object.values(m)).includes(p.id));
      if (p.pendientes.length) console.log('  (pendiente sin gastar: liga ' + s + ', ' + ids.length + ' equipos, descansaba: ' + descansa + ')'); assert(descansa || p.pendientes.length === 0, 'pendientes consumidos al jugar'); });
  }
  { // reloj: los parones largos no cuentan y una partida ya empezada se marca como parcial
    const real = Date.now; let ya = 1e12; Date.now = () => ya; try {
      const e = Mo.nuevaPartida('RELOJ', 'host'); ['a', 'b'].forEach((j) => Mo.aplicar(e, { t: 'unirse', j, nombre: j })); Mo.aplicar(e, { t: 'iniciar', j: 'host' }); const tira = () => { const t = e.turno; Mo.aplicar(e, { t: t.paso === 'tirar' ? 'tirar' : 'terminar', j: t.j }); };
      ya += 60000; Mo.aplicar(e, { t: 'tirar', j: e.turno.j }); assert.strictEqual(e.reloj.fichajes, 60000); ya += 3600000; e.turno.pendiente = null; e.turno.paso = 'cierre'; assert(Mo.aplicar(e, { t: 'terminar', j: e.turno.j }).ok); assert.strictEqual(e.reloj.fichajes, 60000, 'un parón no cuenta');
      delete e.reloj; ya += 1000; assert(Mo.aplicar(e, { t: 'tirar', j: e.turno.j }).ok); assert.strictEqual(e.reloj.parcial, true);
    } finally { Date.now = real; }
  }
  console.log('estado público más grande al terminar una liga:', Math.round(maxEstado / 1024) + ' KB'); assert(maxEstado < 150000, 'cabe en un mensaje de Realtime');
  console.log('OK: ' + LIGAS + ' ligas completas (2–8 equipos, con y sin relleno) · ' + nPart + ' partidos · ' + nPaso + ' pasos de partidos jugados uno a uno · ' + nExtra + ' pasos de fichajes extra');
}
