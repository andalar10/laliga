/* Pruebas del motor: partidas completas de la fase 1 con bots aleatorios + comprobaciones de invariantes.
 * Uso: node tests/test_engine.js [nº de partidas] */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = path.join(__dirname, '..', 'src');
require(path.join(src, 'js/board.js')); require(path.join(src, 'js/formations.js'));
const Mo = require(path.join(src, 'js/engine.js'));
const LJ = globalThis.LJ;
['laliga', 'champions'].forEach((id) => Mo.cargarMazo(JSON.parse(fs.readFileSync(path.join(src, 'data/' + id + '.json'), 'utf8'))));
const MAZOS = ['laliga', 'champions']; // las simulaciones alternan los dos mazos

function mulberry(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---- comprobaciones estáticas ---- */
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
  assert.strictEqual(e.fase, 'jornadas');
  e.jugadores.forEach((p) => assert(p.vueltas >= e.opciones.vueltas, p.nombre + ' no completó las vueltas'));
  stats.turnos += pasos; return e;
}

const N = parseInt(process.argv[2] || '120', 10);
const stats = { acciones: {}, clausulazos: 0, deudas: 0, rechazos: 0, turnos: 0 };
let k = 0;
for (let s = 1; s <= N; s++) {
  const nJug = 2 + (s % 5); const dados = s % 2 ? 1 : 2; const finVueltas = s % 3 ? 'detener' : 'seguir';
  partida(s * 7919, nJug, { dados, finVueltas, mazo: MAZOS[s % 2] }, stats); k++;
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
    const e = Mo.nuevaPartida('BOT' + s, 'host', { dados: s % 2 ? 1 : 2, mazo: MAZOS[(s >> 1) % 2] });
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
    assert.strictEqual(e.fase, 'jornadas');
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
