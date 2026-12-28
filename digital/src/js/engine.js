/* Motor de reglas de LALIGA digital. Código puro, sin DOM ni red: lo ejecuta el dispositivo
 * "mesa" (host) y lo prueban los tests de Node. Todas las tiradas usan el `rng` que se le pasa.
 * Estado: objeto JSON serializable. Las cartas se referencian por id (p12 = futbolista, a3 = acción).
 * Fase 1 (fichajes, 3 vueltas) y fase 2 (liga de jornadas con partidos, fichajes extra y clasificación).
 */
(function (G) {
  'use strict';
  const LJ = (G.LJ = G.LJ || {});
  const TB = () => LJ.tablero;
  const FM = () => LJ.formaciones;

  const COLORES = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6', '#e67e22', '#1abc9c', '#ff6fa5'];
  const NOM_COLOR = ['Rojo', 'Azul', 'Verde', 'Amarillo', 'Morado', 'Naranja', 'Turquesa', 'Rosa'];
  const OPCIONES = { mazo: 'laliga', dados: 1, reglasPropias: true, vueltas: 3, dineroInicial: 150, finVueltas: 'seguir', tacticas: 'azar', bots: 0, maxJugadores: 8, relleno: 'auto', narracion: true };
  const KEYS = {
    'Baja forma física': 'baja_forma', 'Tarjeta roja': 'tarjeta_roja', 'Finalización de contrato': 'contrato',
    'Sanción 7M': 'sancion7', 'Sanción 4M': 'sancion4', 'Eliminación de fila': 'elim_fila',
    'Eliminación de mercado': 'elim_mercado', 'Ficha de los descartes': 'ficha_descartes',
    "GOL +90'": 'gol90', 'VAR gol anulado': 'var', 'Ingresos 7M': 'ingreso7', 'Ingresos 4M': 'ingreso4',
  };

  /* ---------- utilidades ---------- */
  class Fallo extends Error {}
  const fallo = (m) => { throw new Fallo(m); };
  const M = (n) => (Math.round(n * 10) / 10).toString().replace('.', ',') + 'M';
  const jug = (e, id) => e.jugadores.find((p) => p.id === id);
  const carta = (id) => LJ.mazo.jug[id];
  const accion = (id) => LJ.mazo.acc[id];
  function barajar(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const dado = (rng) => 1 + Math.floor(rng() * 6);
  /* Narración de «radio»: frases con los nombres de los futbolistas (la UI las muestra y puede leerlas en voz alta). */
  function radio(e, tx, t) { if (e.mudo) return; if (!e.radio) { e.radio = []; e.radioN = 0; } tx = tx.replace(/🤖\s?/g, '').replace(/^(\W*)([a-záéíóúñ])/, (m, x, c) => x + c.toUpperCase()); e.radio.push({ n: ++e.radioN, tx, t: t || 'n' }); if (e.radio.length > 40) e.radio.splice(0, e.radio.length - 40); }
  function var3(e, arr) { return arr[(e.logN + (e.radioN || 0)) % arr.length]; }
  function log(e, tx, j) { if (e.mudo) return; e.log.push({ n: ++e.logN, j: j || null, tx }); if (e.log.length > 150) e.log.splice(0, e.log.length - 150); }

  /* ---------- mazos ---------- */
  LJ.mazos = LJ.mazos || {};
  function cargarMazo(m) {
    const jugd = {}; m.jugadores.forEach((j) => (jugd[j.id] = j));
    const acc = {}; let k = 0;
    m.acciones.forEach((t) => { for (let i = 0; i < t.copias; i++) { const id = 'a' + k++; acc[id] = { id, k: KEYS[t.nombre], nombre: t.nombre, icono: t.icono, efecto: t.efecto, desc: t.desc, tono: t.tono }; } });
    Object.values(acc).forEach((c) => { if (!c.k) throw new Error('Carta de acción sin clave: ' + c.nombre); });
    LJ.mazos[m.id] = { id: m.id, nombre: m.nombre, clubs: m.clubs, acts: m.acts, jug: jugd, acc, idsJ: m.jugadores.map((j) => j.id), idsA: Object.keys(acc) };
    if (!LJ.mazo) LJ.mazo = LJ.mazos[m.id];
  }
  function activarMazo(id) { if (!LJ.mazos[id]) fallo('Mazo no disponible: ' + id); LJ.mazo = LJ.mazos[id]; }

  /* ---------- plantilla de cada entrenador ---------- */
  const cartasDe = (p) => p.slots.filter((s) => s.carta).map((s) => s.carta).concat(p.suplentes);
  const esCapitan = (p, id) => p.slots.some((s) => s.cap && s.carta === id);
  function ubicar(p, id) {
    const c = carta(id); const s = p.slots.find((x) => x.pos === c.pos && !x.carta);
    if (s) { s.carta = id; return 'titular'; }
    p.suplentes.push(id); return 'suplente';
  }
  function quitar(p, id) {
    const s = p.slots.find((x) => x.carta === id);
    if (s) {
      s.carta = null;
      const cand = p.suplentes.filter((x) => carta(x).pos === s.pos).sort((a, b) => carta(b).price - carta(a).price);
      if (cand.length) { p.suplentes.splice(p.suplentes.indexOf(cand[0]), 1); s.carta = cand[0]; }
      return true;
    }
    const k = p.suplentes.indexOf(id);
    if (k >= 0) { p.suplentes.splice(k, 1); return true; }
    return false;
  }
  const pagadoDe = (e, id) => (e.pagado[id] != null ? e.pagado[id] : carta(id).price);

  /* ---------- partida ---------- */
  function nuevaPartida(codigo, hostId, opciones) {
    return {
      v: 0, codigo, hostId, fase: 'lobby', opciones: Object.assign({}, OPCIONES, opciones || {}),
      jugadores: [], orden: [], mercado: [[], []], pilas: [[], []], descartes: [], accionMazo: [], accionDescartes: [],
      pagado: {}, bote: 0, radio: [], radioN: 0, turno: null, dados: { seq: 0, valores: [], quien: null, motivo: '' }, log: [], logN: 0,
    };
  }
  function quitarBot(e) {
    for (let i = e.jugadores.length - 1; i >= 0; i--) if (e.jugadores[i].bot) { e.jugadores.splice(i, 1); e.opciones.bots = Math.max(0, e.opciones.bots - 1); return; }
  }
  function fijarBots(e, n) { // deja exactamente n rivales de la máquina en la sala
    const humanos = e.jugadores.filter((q) => !q.bot).length;
    if (humanos + n > e.opciones.maxJugadores) fallo('Máximo ' + e.opciones.maxJugadores + ' entrenadores en total (hay ' + humanos + ' personas)');
    e.jugadores = e.jugadores.filter((q) => !q.bot);
    for (let k = 1; k <= n; k++) {
      const usados = e.jugadores.map((q) => q.color); const color = COLORES.findIndex((_, i) => !usados.includes(i));
      e.jugadores.push({ id: 'bot' + k, bot: true, nombre: '🤖 Máquina ' + k, color, conectado: true, formacion: null, slots: [], suplentes: [], dinero: 0, casilla: 0, vueltas: 0, sinFichar: 0, mano: [], pendientes: [] });
    }
    e.opciones.bots = n;
  }
  function unirse(e, id, nombre) {
    if (e.fase !== 'lobby') fallo('La partida ya ha empezado');
    if (jug(e, id)) return;
    if (e.jugadores.length >= e.opciones.maxJugadores && e.jugadores.some((q) => q.bot)) quitarBot(e); // una máquina cede su sitio
    if (e.jugadores.length >= e.opciones.maxJugadores) fallo('Partida llena (máximo ' + e.opciones.maxJugadores + ' entrenadores)');
    nombre = String(nombre || '').trim().slice(0, 16) || 'Entrenador';
    if (e.jugadores.some((p) => p.nombre.toLowerCase() === nombre.toLowerCase())) nombre += ' ' + (e.jugadores.length + 1);
    const usados = e.jugadores.map((p) => p.color);
    const color = COLORES.findIndex((_, i) => !usados.includes(i));
    e.jugadores.push({ id, nombre, color, conectado: true, formacion: null, slots: [], suplentes: [], dinero: 0, casilla: 0, vueltas: 0, sinFichar: 0, mano: [], pendientes: [] });
    log(e, nombre + ' se une a la partida', id);
  }
  function iniciar(e, rng) {
    if (e.jugadores.length < 2) fallo('Hacen falta al menos 2 entrenadores');
    activarMazo(e.opciones.mazo);
    // Quien no haya elegido sistema recibe uno al azar: primero los que nadie usa, luego cualquiera (se pueden repetir).
    const libres = () => { const u = e.jugadores.map((p) => p.formacion); const T = FM().paraMazo(e.opciones.mazo); const l = T.filter((d) => !u.includes(d.id)); return l.length ? l : T; };
    e.jugadores.forEach((p) => { if (!p.formacion) p.formacion = barajar(libres().slice(), rng)[0].id; });
    e.jugadores.forEach((p) => {
      const d = FM().porId(p.formacion);
      p.slots = FM().slotsDe(d).map((s) => Object.assign({}, s, { carta: null }));
      p.suplentes = []; p.dinero = e.opciones.dineroInicial; p.casilla = 0; p.vueltas = 0; p.sinFichar = 0; p.mano = []; p.pendientes = [];
    });
    const todos = barajar(LJ.mazo.idsJ.slice(), rng); const h = Math.ceil(todos.length / 2);
    e.pilas = [todos.slice(0, h), todos.slice(h)];
    e.mercado = [[], []];
    for (let c = 0; c < 2; c++) for (let k = 0; k < 4; k++) e.mercado[c].push(e.pilas[c].pop());
    e.descartes = []; e.accionMazo = barajar(LJ.mazo.idsA.slice(), rng); e.accionDescartes = []; e.pagado = {}; e.bote = 0;
    e.orden = e.jugadores.map((p) => p.id);
    const first = e.orden[Math.floor(rng() * e.orden.length)];
    e.fase = 'fichajes';
    e.turno = { j: first, paso: 'tirar', permiso: null, pendiente: null, noFichar: false, n: 1 };
    log(e, 'Empieza el periodo de fichajes: ' + e.opciones.vueltas + ' vueltas al tablero. Sale ' + jug(e, first).nombre);
    e.jugadores.forEach((p) => log(e, p.nombre + ' juega con el sistema ' + FM().etiqueta(p.formacion) + ' y ' + M(p.dinero), p.id));
  }

  /* ---------- mercado ---------- */
  function robarPila(e, col, rng) {
    const p = e.pilas[col];
    if (!p.length && e.descartes.length) { p.push(...barajar(e.descartes.splice(0), rng)); log(e, 'Se rebarajan los descartes en la pila ' + (col + 1)); }
    return p.length ? p.pop() : null;
  }
  function renovarFila(e, col, rng) {
    const nuevos = []; const viejos = e.mercado[col].slice();
    for (let i = 0; i < 4; i++) { const n = robarPila(e, col, rng); if (n) nuevos.push(n); }
    e.mercado[col] = nuevos; e.descartes.push(...viejos);
  }
  function renovarMercado(e, rng) { renovarFila(e, 0, rng); renovarFila(e, 1, rng); }
  function ubicacionMercado(e, id) {
    for (let c = 0; c < 2; c++) { const i = e.mercado[c].indexOf(id); if (i >= 0) return { c, i }; }
    return null;
  }

  /* ---------- dinero ---------- */
  function cobrar(e, p, importe, destino) {
    if (importe <= 0) return;
    if (p.dinero >= importe) { p.dinero -= importe; if (destino === 'bote') e.bote += importe; log(e, p.nombre + ' paga ' + M(importe) + (destino === 'bote' ? ' al bote' : ''), p.id); return; }
    if (cartasDe(p).length === 0) { const x = p.dinero; p.dinero = 0; if (destino === 'bote') e.bote += x; log(e, p.nombre + ' solo puede pagar ' + M(x), p.id); return; }
    e.turno.pendiente = { tipo: 'deuda', importe, destino };
    log(e, p.nombre + ' debe pagar ' + M(importe) + ' y no tiene saldo: tiene que vender futbolistas', p.id);
  }
  function revisarDeuda(e, p) {
    const d = e.turno && e.turno.pendiente; if (!d || d.tipo !== 'deuda') return;
    if (p.dinero >= d.importe) { e.turno.pendiente = null; cobrar(e, p, d.importe, d.destino); }
    else if (cartasDe(p).length === 0) { e.turno.pendiente = null; const x = p.dinero; p.dinero = 0; if (d.destino === 'bote') e.bote += x; log(e, p.nombre + ' paga todo lo que tiene (' + M(x) + ')', p.id); }
  }

  /* ---------- cartas de acción ---------- */
  function descartarAccion(e, id) { e.accionDescartes.push(id); }
  function contrato(e, p) {
    const l = cartasDe(p); if (!l.length) { log(e, p.nombre + ' no tiene futbolistas que perder', p.id); return; }
    let best = l[0]; l.forEach((id) => { if (carta(id).price > carta(best).price) best = id; });
    const cap = esCapitan(p, best); const v = carta(best).price; const cobro = cap ? v : v / 2;
    p.dinero += cobro; quitar(p, best); e.descartes.push(best); delete e.pagado[best];
    log(e, carta(best).name + ' abandona a ' + p.nombre + (cap ? ' (capitán)' : '') + ' y la banca le paga ' + M(cobro), p.id);
  }
  function robarAccion(e, p, rng) {
    if (!e.accionMazo.length) e.accionMazo = barajar(e.accionDescartes.splice(0), rng);
    if (!e.accionMazo.length) { log(e, 'No quedan cartas de acción'); return; }
    const id = e.accionMazo.pop(); const c = accion(id); const n0 = e.logN; const d0 = p.dinero; const sal = e.turno.salida || 0;
    const secreta = !['contrato', 'sancion7', 'sancion4', 'ingreso7', 'ingreso4'].includes(c.k); // las que se guardan son secretas: solo las ve quien las roba
    log(e, p.nombre + ' roba ' + (secreta ? 'una carta de acción' : '«' + c.nombre + '»'), p.id);
    switch (c.k) {
      case 'baja_forma': case 'tarjeta_roja': p.pendientes.push(id); break;
      case 'contrato': contrato(e, p); descartarAccion(e, id); break;
      case 'sancion7': cobrar(e, p, 7, 'bote'); descartarAccion(e, id); break;
      case 'sancion4': cobrar(e, p, 4, 'bote'); descartarAccion(e, id); break;
      case 'ingreso7': p.dinero += 7; log(e, p.nombre + ' cobra 7M', p.id); descartarAccion(e, id); break;
      case 'ingreso4': p.dinero += 4; log(e, p.nombre + ' cobra 4M', p.id); descartarAccion(e, id); break;
      default: p.mano.push(id); // elim_fila, elim_mercado, ficha_descartes, gol90, var: se guardan (privadas)
    }
    p.robada = { n: e.logN, id, tx: e.log.filter((l) => l.n > n0 + 1).map((l) => l.tx) }; // privada: su dueño la ve en grande con lo que ha provocado
    const deu = e.turno.pendiente && e.turno.pendiente.tipo === 'deuda' ? e.turno.pendiente.importe : 0;
    if (deu || p.dinero !== d0) p.robada.din = { antes: d0 - sal, salida: sal, carta: deu ? -deu : p.dinero - d0, queda: p.dinero, debe: !!deu }; // la cuenta de esta tirada, con lo cobrado en SALIDA
  }

  /* ---------- clausulazo ---------- */
  function candidatosClausulazo(e, p) {
    const r = [];
    e.jugadores.forEach((o) => {
      if (o.id === p.id) return;
      cartasDe(o).forEach((id) => { if (!esCapitan(o, id)) { const precio = pagadoDe(e, id) * 2; if (precio <= p.dinero) r.push({ j: o.id, carta: id, precio }); } });
    });
    return r;
  }

  /* ---------- permisos de fichaje ---------- */
  function setPermiso(e, p, perm) {
    if (p.sinFichar > 0) { log(e, p.nombre + ' no puede fichar este turno', p.id); return; }
    e.turno.permiso = perm;
    const q = perm.restantes >= 99 ? 'los que quiera' : perm.restantes;
    log(e, p.nombre + ' puede fichar ' + q + (perm.pos ? ' (' + TB().POSNP[perm.pos] + ')' : '') + (perm.mitad ? ' a mitad de precio' : ''), p.id);
  }
  function puedeFicharAhora(e, p) {
    const t = e.turno;
    if ((e.fase !== 'fichajes' && e.fase !== 'extra') || !t || t.j !== p.id) return 'No es tu turno';
    if (t.pendiente) return 'Resuelve primero lo pendiente';
    if (p.sinFichar > 0 || t.noFichar) return 'No puedes fichar este turno';
    return null;
  }
  function precioFichaje(e, p, id) { const pr = carta(id).price; return e.turno && e.turno.permiso && e.turno.permiso.mitad ? pr / 2 : pr; }
  function fichajesPosibles(e, p) { // ids del mercado que p puede fichar ahora
    if (puedeFicharAhora(e, p) || !e.turno.permiso || e.turno.permiso.restantes <= 0) return [];
    const pm = e.turno.permiso;
    return e.mercado.flat().filter((id) => (!pm.pos || carta(id).pos === pm.pos) && precioFichaje(e, p, id) <= p.dinero);
  }

  /* ---------- casilla ---------- */
  function resolver(e, p, rng) {
    const sq = TB().CASILLAS[p.casilla]; const t = e.turno;
    switch (sq.tipo) {
      case 'salida': break;
      case 'accion': robarAccion(e, p, rng); break;
      case 'sancion': cobrar(e, p, sq.importe, 'bote'); break;
      case 'ingresos': p.dinero += sq.importe; log(e, p.nombre + ' cobra ' + M(sq.importe), p.id); break;
      case 'ficha': setPermiso(e, p, { pos: sq.pos, restantes: sq.max, mitad: false }); break;
      case 'ficha_libre': setPermiso(e, p, { pos: null, restantes: 1, mitad: false }); break;
      case 'ficha_mitad': setPermiso(e, p, { pos: null, restantes: 1, mitad: true }); break;
      case 'turno_sin_fichar': p.sinFichar = 2; log(e, p.nombre + ' pierde el derecho a fichar este turno y el siguiente', p.id); break;
      case 'clausulazo':
        if (candidatosClausulazo(e, p).length) { t.pendiente = { tipo: 'clausulazo' }; log(e, p.nombre + ' puede hacer un clausulazo', p.id); }
        else log(e, p.nombre + ' cae en Clausulazo pero no hay futbolistas a su alcance', p.id);
        break;
      case 'bote': p.dinero += e.bote; log(e, p.nombre + ' se lleva el bote: ' + M(e.bote), p.id); e.bote = 0; break;
      case 'cambio_fila': t.noFichar = true; t.pendiente = { tipo: 'fila' }; log(e, p.nombre + ' debe renovar una fila del mercado', p.id); break;
      case 'actualizacion_mercado': t.noFichar = true; renovarMercado(e, rng); log(e, 'Se renueva todo el mercado (' + p.nombre + ' no ficha este turno)', p.id); break;
      default: fallo('Casilla desconocida');
    }
  }
  function mover(e, p, rng) {
    const n = e.opciones.dados; const vals = []; for (let i = 0; i < n; i++) vals.push(dado(rng));
    const total = vals.reduce((a, b) => a + b, 0);
    e.dados = { seq: e.dados.seq + 1, valores: vals, quien: p.id, motivo: 'mover' };
    const N = TB().N; const bruto = p.casilla + total; const pasadas = Math.floor(bruto / N); const hasta = bruto % N;
    p.casilla = hasta; delete p.robada; e.turno.salida = 0;
    for (let k = 1; k <= pasadas; k++) {
      p.vueltas++; const exacto = k === pasadas && hasta === 0; const cobro = exacto ? 9 : 6; p.dinero += cobro; e.turno.salida += cobro;
      log(e, p.nombre + (exacto ? ' cae justo en SALIDA' : ' pasa por SALIDA') + ' (vuelta ' + p.vueltas + ') y cobra ' + M(cobro), p.id);
    }
    log(e, p.nombre + ' saca ' + vals.join(' + ') + (n > 1 ? ' = ' + total : '') + ' → ' + TB().CASILLAS[hasta].nombre, p.id);
    resolver(e, p, rng);
    e.turno.paso = 'cierre';
  }

  /* ---------- turnos ---------- */
  function finFichajes(e, rng) {
    e.fase = 'jornadas'; e.turno = null;
    log(e, 'Termina el periodo de fichajes. Empieza la fase de jornadas.');
    iniciarLiga(e, rng);
  }
  /* Tiempo de juego en ms: fichajes iniciales y liga por separado. Los parones de más de 10 minutos no cuentan. */
  const PARON = 600000;
  function cronometrar(e, fase) {
    const ya = Date.now(); if (!e.reloj) { e.reloj = { ult: ya, fichajes: 0, liga: 0, parcial: fase !== 'lobby' }; return; }
    const d = ya - e.reloj.ult; e.reloj.ult = ya; if (d > 0 && d < PARON) e.reloj[fase === 'fichajes' ? 'fichajes' : 'liga'] += d;
  }
  /* Tiradas ya hechas (0-2) por un entrenador en los fichajes entre jornadas. */
  function tiradasExtra(e, id) {
    if (e.fase !== 'extra' || !e.extra) return 0; const n = e.orden.length, i = e.orden.indexOf(id); let c = 0;
    for (let r = 0; r < 2; r++) { const k = r * n + i; if (k < e.extra.k || (k === e.extra.k && e.turno && e.turno.paso !== 'tirar')) c++; }
    return c;
  }
  function avanzarTurno(e, rng) {
    const p = jug(e, e.turno.j);
    if (p.sinFichar > 0) p.sinFichar--;
    if (e.fase === 'extra') { // dos turnos extra para cada entrenador entre jornadas
      e.extra.k++;
      if (e.extra.k >= 2 * e.orden.length) { e.turno = null; e.extra = null; e.fase = 'jornadas'; log(e, 'Termina el periodo de fichajes extra'); siguientePartido(e, rng); return; }
      const q = jug(e, e.orden[e.extra.k % e.orden.length]);
      e.turno = { j: q.id, paso: 'tirar', permiso: null, pendiente: null, noFichar: false, n: e.extra.k + 1 };
      log(e, 'Turno extra de ' + q.nombre, q.id); return;
    }
    if (e.jugadores.every((x) => x.vueltas >= e.opciones.vueltas)) { finFichajes(e, rng); return; }
    const i = e.orden.indexOf(p.id);
    for (let k = 1; k <= e.orden.length; k++) {
      const q = jug(e, e.orden[(i + k) % e.orden.length]);
      if (e.opciones.finVueltas === 'seguir' || q.vueltas < e.opciones.vueltas) {
        e.turno = { j: q.id, paso: 'tirar', permiso: null, pendiente: null, noFichar: false, n: e.turno.n + 1 };
        log(e, 'Turno de ' + q.nombre, q.id); return;
      }
    }
    finFichajes(e, rng);
  }

  /* ====================== FASE 2: LIGA ======================
   * e.liga = { equipos[{id,nombre,color,relleno}], cal (jornadas), j, m, tabla, res[], sanc{} }
   * e.partido = { l, v, orden, marcador, al (alineaciones), exp, ronda 0-2, k 0/1, paso 'jugada'|'mas90', jug, listos }
   * jug (una jugada) = { eq, linea, paso 'jugador'|'accion'|'extra'|'crack'|'muralla'|'portero'|'salvador'|'var', quien, slot, carta, cara, pasos, tipo, gol, salva }
   * Quien tira el dado en cada momento es siempre j.quien. Los equipos sin entrenador (rellenos) y las máquinas
   * los mueve la mesa con autoAccion().
   */
  const LI = () => LJ.liga;
  const MALAS = ['PB', 'PC', 'GP', 'TR'];
  const NOMTIPO = { tp: 'tiro a puerta', pf: 'penalti', pc: 'penalti en contra', ld: 'libre directo', co: 'córner', gp: 'gol en propia' };
  const equipo = (e, id) => e.liga.equipos.find((q) => q.id === id);
  const nomEq = (e, id) => (equipo(e, id) || { nombre: id }).nombre;
  const esAuto = (e, id) => { const p = jug(e, id); return !p || !!p.bot; };
  const rivalDe = (pt, id) => (id === pt.l ? pt.v : pt.l);
  const skillDe = (id) => (id ? carta(id).skill || '' : '');
  function portero(pt, id) { const al = pt.al[id]; const s = al && al.find((x) => x.pos === 'POR'); return s && s.carta ? carta(s.carta) : null; }

  function iniciarLiga(e, rng) {
    const ent = e.orden.slice(); const tam = LI().tamano(ent.length, e.opciones.relleno);
    const equipos = ent.map((id) => { const p = jug(e, id); return { id, nombre: p.nombre, color: p.color, relleno: false }; });
    for (let k = 1; equipos.length < tam; k++) equipos.push({ id: 'rival' + k, nombre: 'Rival sin entrenador ' + k, color: null, relleno: true });
    const cal = LI().calendario(barajar(equipos.map((q) => q.id), rng));
    e.liga = { equipos, cal, j: 0, m: 0, tabla: LI().tablaVacia(equipos.map((q) => q.id)), res: [], sanc: {}, est: {} };
    e.partido = null;
    log(e, 'Empieza LALIGA: ' + equipos.length + ' equipos, ' + cal.length + ' jornadas (ida y vuelta)' + (tam > ent.length ? ' con ' + (tam - ent.length) + ' rival(es) sin entrenador' : ''));
    siguientePartido(e, rng);
  }
  /* Alineación de un entrenador para un partido: copia de sus casillas sin las bajas (sancionados y tarjeta roja). */
  function alinear(p, sancionados, nRojas) {
    const slots = p.slots.map((s) => Object.assign({}, s, { nums: s.nums.slice() }));
    const prohibidos = new Set(sancionados);
    const sup = p.suplentes.filter((id) => !prohibidos.has(id)).sort((a, b) => carta(b).price - carta(a).price);
    const fuera = [];
    const sacar = (id) => {
      const s = slots.find((x) => x.carta === id); if (!s) return; fuera.push(id); s.carta = null;
      const k = sup.findIndex((x) => carta(x).pos === s.pos); if (k >= 0) s.carta = sup.splice(k, 1)[0];
    };
    sancionados.forEach(sacar);
    for (let i = 0; i < nRojas; i++) {
      const tit = slots.filter((s) => s.carta).sort((a, b) => carta(b.carta).price - carta(a.carta).price);
      if (tit.length) sacar(tit[0].carta);
    }
    return { slots, fuera };
  }
  function nuevaJugada(e, pt) {
    const eq = pt.orden[pt.k]; const linea = LI().LINEAS[pt.ronda];
    log(e, '▶ Jugada de ' + LI().NOM_LINEA[linea] + ' de ' + nomEq(e, eq));
    return { eq, linea, paso: pt.al[eq] ? 'jugador' : 'accion', quien: eq, slot: null, carta: null, cara: null, pasos: 0, tipo: null, gol: null, salva: null };
  }
  function empezarPartido(e, l, v, rng) {
    const pt = { l, v, orden: [l, v], marcador: {}, al: {}, exp: {}, ronda: 0, k: 0, jug: null, listos: [l, v].filter((id) => esAuto(e, id)), paso: 'alineacion' };
    pt.marcador[l] = 0; pt.marcador[v] = 0; pt.exp[l] = []; pt.exp[v] = [];
    log(e, '🏟️ ' + nomEq(e, l) + ' – ' + nomEq(e, v) + ' (jornada ' + (e.liga.j + 1) + ')');
    e.partido = pt; if (pt.listos.length >= 2) saque(e, pt, rng); // las personas ajustan antes su alineación
  }
  /* Los dos equipos están listos: se fijan las alineaciones y se sortea quién empieza. */
  function saque(e, pt, rng) {
    const l = pt.l, v = pt.v; pt.paso = 'jugada'; pt.listos = [];
    radio(e, '📻 ¡Muy buenas, amigos del fútbol! Arranca la jornada ' + (e.liga.j + 1) + ': ' + nomEq(e, l) + ' contra ' + nomEq(e, v) + '. Rueda el balón.', 'ini');
    [l, v].forEach((id) => {
      const p = jug(e, id);
      if (!p) { pt.al[id] = null; return; }
      const rojas = p.pendientes.filter((x) => accion(x).k === 'tarjeta_roja').length;
      const bajas = p.pendientes.filter((x) => accion(x).k === 'baja_forma').length;
      const r = alinear(p, e.liga.sanc[id] || [], rojas); pt.al[id] = r.slots;
      if ((e.liga.sanc[id] || []).length) log(e, p.nombre + ' no puede alinear a ' + e.liga.sanc[id].map((x) => carta(x).name).join(', ') + ' (sancionado)', id);
      if (rojas) log(e, '🟥 «Tarjeta roja»: ' + p.nombre + ' pierde a ' + r.fuera.slice(-rojas).map((x) => carta(x).name).join(', ') + ' en este partido', id);
      for (let i = 0; i < bajas; i++) apuntarGol(pt, { eq: rivalDe(pt, id), tipo: 'baja' });
      if (bajas) { pt.marcador[rivalDe(pt, id)] += bajas; log(e, '🤕 «Baja forma física»: ' + p.nombre + ' encaja ' + bajas + ' gol(es) al inicio', id); }
      p.pendientes.forEach((x) => descartarAccion(e, x)); p.pendientes = [];
    });
    let a, b; do { a = dado(rng); b = dado(rng); } while (a === b);
    pt.orden = a > b ? [l, v] : [v, l];
    log(e, 'Sorteo: ' + nomEq(e, l) + ' ' + a + ' · ' + nomEq(e, v) + ' ' + b + ' → empieza ' + nomEq(e, pt.orden[0]));
    pt.jug = nuevaJugada(e, pt);
  }
  function siguientePartido(e, rng) {
    const L = e.liga;
    for (;;) {
      const jor = L.cal[L.j];
      if (L.m >= jor.length) { finJornada(e); return; }
      const par = jor[L.m]; empezarPartido(e, par[0], par[1], rng);
      if (esAuto(e, par[0]) && esAuto(e, par[1])) { simular(e, rng); continue; }
      return;
    }
  }
  function simular(e, rng) { // partido entre equipos que mueve la mesa: se juega entero de golpe
    const pt = e.partido; let n = 0; e.mudo = true;
    try { while (e.partido === pt) { if (++n > 3000) fallo('partido simulado sin fin'); const a = autoAccion(e); if (!a) fallo('partido simulado atascado'); ejecutarPartido(e, a, rng); } }
    finally { delete e.mudo; }
    const r = e.liga.res[e.liga.res.length - 1]; log(e, '🤖 ' + nomEq(e, r.l) + ' ' + r.gl + ' – ' + r.gv + ' ' + nomEq(e, r.v));
  }
  function finJornada(e) {
    const L = e.liga; const ids = L.equipos.map((q) => q.id); const ord = LI().ordenar(L.tabla, ids);
    log(e, '🏁 Fin de la jornada ' + (L.j + 1) + '. Líder: ' + nomEq(e, ord[0]) + ' (' + L.tabla[ord[0]].pts + ' pts)');
    L.j++; L.m = 0;
    if (L.j >= L.cal.length) {
      e.fase = 'final'; e.turno = null; e.partido = null;
      log(e, '🏆 ¡' + nomEq(e, ord[0]) + ' gana LALIGA con ' + L.tabla[ord[0]].pts + ' puntos!'); return;
    }
    e.fase = 'extra'; e.extra = { k: 0 }; e.partido = null;
    e.turno = { j: e.orden[0], paso: 'tirar', permiso: null, pendiente: null, noFichar: false, n: 1 };
    log(e, 'Periodo de fichajes extra: dos turnos para cada entrenador. Empieza ' + jug(e, e.orden[0]).nombre);
  }
  function terminarJugada(e, pt) {
    pt.jug = null; pt.k++; if (pt.k >= 2) { pt.k = 0; pt.ronda++; }
    if (pt.ronda >= 3) { pt.paso = 'mas90'; log(e, 'Fin de las jugadas. Marcador: ' + pt.marcador[pt.l] + '-' + pt.marcador[pt.v]); revisarListos(e, pt); return; }
    pt.jug = nuevaJugada(e, pt);
  }
  /* Goles del partido, en orden, para el resumen final: {eq, tipo, nm, as (asistencia), anulado}. */
  /* Estadísticas de la liga por futbolista: g goles, as asistencias, pos/neg acciones buenas/malas, gr graves (roja o propia puerta), eq último equipo. */
  function ficha(e, id, eq) {
    const L = e.liga; if (!L.est) { L.est = {}; if (L.res.length) L.estParcial = true; }
    const x = L.est[id] = L.est[id] || { g: 0, as: 0, pos: 0, neg: 0, gr: 0 }; x.eq = eq; return x;
  }
  const BUENAS = ['TP', 'AD', 'AM', 'PF', 'LD', 'CO'];
  function apuntarAccion(e, id, eq, cara) {
    if (!id) return; if (BUENAS.includes(cara) || cara === 'PAR') ficha(e, id, eq).pos++; else if (MALAS.includes(cara) || cara === 'GOL') { const x = ficha(e, id, eq); x.neg++; if (cara === 'GP' || cara === 'TR') x.gr++; }
  }
  const idPortero = (pt, eq) => { const s = (pt.al[eq] || []).find((x) => x.pos === 'POR'); return s ? s.carta : null; };
  /* Valoración: gol +3, asistencia de gol +2, acción buena +1, acción mala −1, roja o gol en propia −2 más. */
  const valorar = (x) => 3 * x.g + 2 * x.as + x.pos - x.neg - 2 * x.gr;
  function estadisticas(e, n) {
    const L = e.liga; if (!L || !L.est) return null; n = n || 5;
    const l = Object.keys(L.est).filter((id) => LJ.mazo.jug[id]).map((id) => { const d = e.jugadores.find((p) => cartasDe(p).includes(id)); return Object.assign({ id }, L.est[id], { eq: d ? d.id : L.est[id].eq, pts: valorar(L.est[id]), precio: carta(id).price }); });
    const por = (f) => (a, b) => f(b) - f(a) || b.pts - a.pts || b.precio - a.precio || (a.id < b.id ? -1 : 1);
    const top = (f, si) => l.filter(si).sort(por(f)).slice(0, n); const mejores = top((x) => x.pts, (x) => x.pts > 0);
    return { mejores, goles: top((x) => x.g, (x) => x.g > 0), buenas: top((x) => x.pos, (x) => x.pos > 0), peores: l.filter((x) => x.pts < 0).sort((a, b) => a.pts - b.pts || b.precio - a.precio || (a.id < b.id ? -1 : 1)).slice(0, n), parcial: !!L.estParcial };
  }
  function apuntarGol(pt, g) { (pt.goles = pt.goles || []).push(g); }
  function revisarListos(e, pt) { // quien no tiene cartas «GOL +90'» no tiene nada que hacer
    [pt.l, pt.v].forEach((id) => { if (pt.listos.includes(id)) return; const p = jug(e, id); if (!p || !p.mano.some((c) => accion(c).k === 'gol90')) pt.listos.push(id); });
    if (pt.listos.length >= 2) cerrarPartido(e, pt);
  }
  function cerrarPartido(e, pt) {
    const L = e.liga; const gl = pt.marcador[pt.l], gv = pt.marcador[pt.v];
    const tl = L.tabla[pt.l], tv = L.tabla[pt.v];
    tl.pj++; tv.pj++; tl.gf += gl; tl.gc += gv; tv.gf += gv; tv.gc += gl;
    if (gl > gv) { tl.g++; tv.p++; tl.pts += 3; } else if (gl < gv) { tv.g++; tl.p++; tv.pts += 3; } else { tl.e++; tv.e++; tl.pts++; tv.pts++; }
    const goles = pt.goles || []; goles.forEach((g) => { if (g.anulado || !['tp', 'pf', 'ld', 'co'].includes(g.tipo)) return; if (g.c) ficha(e, g.c, g.eq).g++; if (g.as && g.as.c) ficha(e, g.as.c, g.eq).as++; });
    L.res.push({ j: L.j, l: pt.l, v: pt.v, gl, gv, goles, exp: { [pt.l]: pt.exp[pt.l].slice(), [pt.v]: pt.exp[pt.v].slice() } }); // con esto se puede volver a ver el resumen
    L.sanc[pt.l] = pt.exp[pt.l]; L.sanc[pt.v] = pt.exp[pt.v]; // los expulsados no juegan el siguiente partido
    log(e, '⏱️ Final: ' + nomEq(e, pt.l) + ' ' + gl + ' – ' + gv + ' ' + nomEq(e, pt.v) + (gl === gv ? ' (empate)' : ' · gana ' + nomEq(e, gl > gv ? pt.l : pt.v)));
    radio(e, '🏁 ¡Final del partido! ' + nomEq(e, pt.l) + ' ' + gl + ', ' + nomEq(e, pt.v) + ' ' + gv + (gl === gv ? '. Reparto de puntos.' : '. Victoria de ' + nomEq(e, gl > gv ? pt.l : pt.v) + '.'), 'fin');
    /* El resultado se queda en pantalla hasta que las personas que lo han jugado pulsan «Seguir» (o lo hace la mesa). */
    pt.paso = 'fin'; pt.jug = null; pt.listos = [pt.l, pt.v].filter((id) => esAuto(e, id)); if (pt.listos.length >= 2) dejarPartido(e);
  }
  function dejarPartido(e) {
    e.partido = null; e.liga.m++;
  }
  /* Habilidades de crack. Todas van por niveles, como «Salvador»: «Killer 1-2» actúa si en la tirada de habilidad sale 1 o 2.
     Devuelve los números de la carta o null. Sin números escritos vale solo el 1. */
  function nivel(e, id, hab) {
    if (!e.opciones.reglasPropias) return null;
    const m = new RegExp(hab + '(?:\\s+([1-6](?:-[1-6])*))?').exec(skillDe(id)); return m ? (m[1] || '1').split('-').map(Number) : null;
  }
  const HAB = { killer: '🎯 Killer', vision: '👁️ Visión de juego', oro: '✨ Pase de oro' };
  const lista = (n) => (n.length > 1 ? n.slice(0, -1).join(', ') + ' o ' + n[n.length - 1] : String(n[0]));
  /* Abre la tirada de habilidad del atacante (paso 'crack'). Una vez por jugada cada habilidad. */
  function pideCrack(e, j, hab, nums, texto) {
    j.usadas = (j.usadas || []).concat(hab); j.hab = hab; j.nums = nums; j.paso = 'crack'; j.quien = j.eq;
    log(e, HAB[hab] + ': ' + texto + ' si saca ' + lista(nums));
  }
  /* Defensa alineado con la mejor «Muralla», o null. */
  function murallaDe(e, pt, eq) {
    return (pt.al[eq] || []).filter((x) => x.pos === 'DEF').map((x) => ({ id: x.carta, n: nivel(e, x.carta, 'Muralla') })).filter((x) => x.n).sort((a, b) => b.n.length - a.n.length)[0] || null;
  }
  /* «Salvador» del portero que va a encajar: números con los que lo salva, o null. No sirve para goles en propia. */
  function salvadorDe(e, pt, contra) {
    const sl = (pt.al[contra] || []).find((x) => x.pos === 'POR'); return sl ? nivel(e, sl.carta, 'Salvador') : null;
  }
  /* El balón va dentro: si el portero tiene «Salvador», antes de cantar gol tira el dado para salvarlo in extremis. */
  function marcar(e, pt, j, anotador, contra, tipo) {
    j.gol = { anotador, contra, tipo };
    const sv = tipo !== 'gp' && salvadorDe(e, pt, contra);
    if (sv) {
      const g = portero(pt, contra); j.salva = sv; j.paso = 'salvador'; j.quien = contra; e.dados.sig = '¡aún puede salvarlo!';
      radio(e, '🧤 El balón va hacia dentro… ¡pero ' + g.name + ' se estira! ¿Llegará?', 'tiro');
      log(e, '🧤 ' + g.name + ' tiene «Salvador»: tira el dado para salvarlo in extremis'); return;
    }
    cantarGol(e, pt, j);
  }
  function cantarGol(e, pt, j) {
    const { anotador, contra, tipo } = j.gol; pt.marcador[anotador]++;
    apuntarGol(pt, { eq: anotador, tipo, c: j.carta || null, nm: j.nm || '', as: tipo === 'tp' && j.prev && j.prev.cara !== 'PA' && j.prev.nm !== j.nm ? { nm: j.prev.nm, c: j.prev.c || null } : null });
    { const gp = tipo === 'gp'; const tir = tipo === 'pc' ? 'El lanzador' : gp ? 'En propia puerta' : j.nm || 'El equipo'; const gk = portero(pt, contra); const asis = !gp && tipo === 'tp' && j.prev && j.prev.cara !== 'PA' ? ' tras el pase de ' + j.prev.nm : '';
      radio(e, '⚽ ¡¡¡GOOOOOOOL de ' + nomEq(e, anotador) + '!!! ' + (gp ? 'Gol en propia meta de ' + (j.nm || '') + '.' : tir + (gk ? ' bate a ' + gk.name : ' marca') + asis + '.') + ' ' + nomEq(e, pt.l) + ' ' + pt.marcador[pt.l] + ', ' + nomEq(e, pt.v) + ' ' + pt.marcador[pt.v] + '.', 'gol'); }
    log(e, '⚽ ¡GOL de ' + nomEq(e, anotador) + '! (' + NOMTIPO[tipo] + ') ' + pt.marcador[pt.l] + '-' + pt.marcador[pt.v]);
    revisarVar(e, pt, j);
  }
  function revisarVar(e, pt, j) {
    if (['tp', 'ld', 'co'].includes(j.gol.tipo)) {
      const p = jug(e, j.gol.contra);
      if (p && p.mano.some((c) => accion(c).k === 'var')) { j.paso = 'var'; j.quien = j.gol.contra; log(e, '📺 ' + p.nombre + ' puede usar el VAR'); return; }
    }
    terminarJugada(e, pt);
  }
  function redirigir(e, pt, j, linea, texto) {
    log(e, texto);
    if (++j.pasos > 40) { log(e, 'La jugada se diluye'); terminarJugada(e, pt); return; }
    j.linea = linea; j.slot = null; j.carta = null; j.paso = pt.al[j.eq] ? 'jugador' : 'accion';
  }
  function radioCara(e, pt, j, cara) {
    const nm = j.nm; const eq = nomEq(e, j.eq); const rv = nomEq(e, rivalDe(pt, j.eq)); const g = portero(pt, rivalDe(pt, j.eq));
    switch (cara) {
      case 'PA': if (j.linea === 'DEF') { radio(e, nm + ' se la cede al portero' + (portero(pt, j.eq) ? ' ' + portero(pt, j.eq).name : '') + ' y el equipo se reorganiza atrás.', 'n'); break; } j.prev = { nm, cara, c: j.carta }; break;
      case 'AM': case 'AD': j.prev = { nm, cara, c: j.carta }; break;
      case 'PB': radio(e, var3(e, ['¡Pérdida! ' + nm + ' pierde el balón y ' + rv + ' lo recupera.', nm + ' se complica, pierde la pelota y se corta la jugada.']), 'n'); break;
      case 'TP': radio(e, var3(e, ['¡' + nm + ' arma la pierna y dispara a puerta!' + (g ? ' Bajo palos, ' + g.name + '…' : ''), 'Remate de ' + nm + ' ¡directo a portería!' + (g ? ' Responde ' + g.name + '…' : '')]), 'tiro'); break;
      case 'PC': radio(e, '¡Penalti en contra de ' + eq + '! ' + nm + ' derriba dentro del área. Silencio en la grada…', 'tiro'); break;
      case 'PF': radio(e, '¡Penalti a favor de ' + eq + '! ' + nm + ' cae en el área. ¡El árbitro señala los once metros!', 'tiro'); break;
      case 'LD': radio(e, 'Falta peligrosa para ' + eq + ' al borde del área. ' + nm + ' coloca el balón…', 'tiro'); break;
      case 'CO': radio(e, 'Córner a favor de ' + eq + '. ' + nm + ' va a sacar, todos al área…', 'tiro'); break;
      case 'TR': radio(e, '🟥 ¡Roja directa para ' + nm + '! ' + eq + ' se queda con uno menos y ese jugador se pierde el siguiente partido.', 'roja'); break;
      case 'GP': radio(e, '¡Ay, qué desgracia! ' + nm + ' desvía el balón a su propia portería…', 'tiro'); break;
      default: break;
    }
  }
  function resolverCara(e, pt, j, cara) {
    const rv = rivalDe(pt, j.eq); if (!(cara === 'PA')) apuntarAccion(e, j.carta, j.eq, cara);
    switch (cara) {
      case 'PA': // un pase atrás retrocede una línea (delantero → medio → defensa). Los defensas no tienen esta cara
        if (j.linea === 'DEF') { log(e, 'Sin efecto'); terminarJugada(e, pt); }
        else redirigir(e, pt, j, j.linea === 'DEL' ? 'MED' : 'DEF', j.linea === 'DEL' ? 'Pase atrás: la pelota vuelve al medio' : 'Pase atrás: la pelota vuelve a la defensa');
        break;
      case 'AM': redirigir(e, pt, j, 'MED', 'Asistencia: pase al medio'); break;
      case 'AD':
        {
          const n = j.linea === 'MED' && !(j.usadas || []).includes('oro') && nivel(e, j.carta, 'Pase de oro');
          if (n) { pideCrack(e, j, 'oro', n, j.nm + ' deja solo al delantero ante el portero'); break; }
        }
        redirigir(e, pt, j, 'DEL', 'Asistencia: pase al delantero'); break;
      case 'PB': log(e, '❌ Pérdida de balón: pasa el turno'); terminarJugada(e, pt); break;
      case 'TR':
        log(e, '🟥 ¡Tarjeta roja' + (j.carta ? ' a ' + carta(j.carta).name : '') + '! No podrá jugar el siguiente partido');
        if (j.carta) { const s = pt.al[j.eq].find((x) => x.id === j.slot); if (s) s.carta = null; pt.exp[j.eq].push(j.carta); }
        terminarJugada(e, pt); break;
      case 'GP': log(e, '🙈 Gol en propia puerta'); marcar(e, pt, j, rv, j.eq, 'gp'); break;
      case 'TP': {
        j.tipo = 'tp'; j.quien = rv; const m = murallaDe(e, pt, rv);
        if (m) { j.muralla = m.id; j.nums = m.n; j.paso = 'muralla'; log(e, '🧱 Tiro a puerta, pero se cruza ' + carta(m.id).name + ' («Muralla»): lo tapa si saca ' + lista(m.n)); radio(e, '🧱 ¡Se lanza al suelo ' + carta(m.id).name + ' para tapar el disparo!', 'tiro'); }
        else { j.paso = 'portero'; log(e, '🥅 Tiro a puerta: tira el portero de ' + nomEq(e, rv)); }
        break;
      }
      case 'PC': j.tipo = 'pc'; j.paso = 'portero'; j.quien = j.eq; log(e, '⚠️ Penalti en contra: tiene que pararlo el portero de ' + nomEq(e, j.eq)); break;
      case 'PF': case 'LD': case 'CO': j.tipo = cara.toLowerCase(); j.paso = 'extra'; log(e, ({ pf: '🎯 Penalti a favor', ld: '🎯 Libre directo', co: '🚩 Córner a favor' })[j.tipo] + ': vuelve a tirar el dado'); break;
      default: log(e, 'Sin efecto'); terminarJugada(e, pt);
    }
  }
  function tirada(e, pt, j, rng) {
    const d = dado(rng); const quien = j.quien; const nom = nomEq(e, quien);
    e.dados = { seq: e.dados.seq + 1, valores: [d], quien, motivo: 'partido' };
    const al = pt.al[j.eq];
    switch (j.paso) {
      case 'jugador': {
        const s = al.find((x) => x.pos === j.linea && x.nums.includes(d));
        j.slot = s ? s.id : null; j.carta = s ? s.carta : null;
        e.dados.sig = s && s.carta ? carta(s.carta).name : 'sin futbolista';
        log(e, nom + ' saca ' + d + ' → ' + (j.carta ? carta(j.carta).name + ' (' + j.linea + ')' : 'casilla sin futbolista: valen las acciones del sistema')); j.paso = 'accion';
        j.nm = j.carta ? carta(j.carta).name : ({ DEF: 'un defensa', MED: 'un centrocampista', DEL: 'un delantero' })[j.linea] || 'un jugador'; const pv = j.prev;
        radio(e, pv && pv.nm === j.nm ? j.nm + ' sigue con el balón, lo protege y mira a ver qué hace.' : pv ? (pv.cara === 'PA' ? var3(e, [pv.nm + ' retrasa el balón y lo recibe ' + j.nm + '.', pv.nm + ' se la devuelve atrás a ' + j.nm + '.']) : pv.cara === 'AM' ? var3(e, [pv.nm + ' abre el juego y el balón llega a ' + j.nm + ' en el medio campo.', pv.nm + ' toca en corto para ' + j.nm + '.']) : var3(e, [pv.nm + ' filtra un pase al ataque y lo recibe ' + j.nm + '.', 'Gran pase de ' + pv.nm + ' que deja a ' + j.nm + ' con espacio.'])) : var3(e, ['Saca ' + nomEq(e, j.eq) + ': ' + j.nm + ' controla el balón.', 'Toca ' + nomEq(e, j.eq) + '. ' + j.nm + ' tiene el balón.']));
        if (j.oro) { j.oro = 0; j.cara = 'TP'; log(e, '✨ ' + j.nm + ' se queda solo: tiro a puerta directo'); resolverCara(e, pt, j, 'TP'); }
        break;
      }
      case 'accion': {
        const c = j.carta ? carta(j.carta) : null; const caras = c ? c.acts : LI().carasSin(j.linea, !!al);
        let cara = caras[d - 1]; let txt = nom + ' saca ' + d + (c ? ' con ' + c.name : '') + ' → ' + (LJ.mazo.acts[cara] ? LJ.mazo.acts[cara].n : cara);
        j.cara = cara; e.dados.sig = LJ.mazo.acts[cara] ? LJ.mazo.acts[cara].n : cara; log(e, txt); if (!j.nm) j.nm = c ? c.name : ({ DEF: 'un defensa', MED: 'un centrocampista', DEL: 'un delantero' })[j.linea] || 'un jugador'; 
        const hab = j.linea === 'DEL' ? 'killer' : j.linea === 'MED' ? 'vision' : null;
        const n = hab && MALAS.includes(cara) && !(j.usadas || []).includes(hab) && nivel(e, j.carta, hab === 'killer' ? 'Killer' : 'Visión de juego');
        if (n) { j.motivo = 'mala'; pideCrack(e, j, hab, n, j.nm + ' repite la acción'); break; }
        radioCara(e, pt, j, cara); resolverCara(e, pt, j, cara); break;
      }
      case 'crack': { // tirada de habilidad del atacante
        const si = j.nums.includes(d); const h = HAB[j.hab]; e.dados.sig = si ? '¡' + h.replace(/^\S+ /, '') + '!' : 'no sale';
        log(e, nom + ' saca ' + d + ': ' + (si ? '¡' + h + '!' : h + ' no actúa'));
        if (j.hab === 'oro') {
          j.prev = { nm: j.nm, cara: 'AD', c: j.carta }; apuntarAccion(e, j.carta, j.eq, 'AD');
          if (si) { j.oro = 1; radio(e, '✨ ¡Pase de oro de ' + j.nm + '! Deja al delantero solo ante el portero.', 'tiro'); }
          redirigir(e, pt, j, 'DEL', si ? 'Asistencia de lujo: el delantero que la reciba tira a puerta' : 'Asistencia: pase al delantero');
        } else if (j.motivo === 'mala') {
          if (si) { j.paso = 'accion'; radio(e, h + ': ' + j.nm + ' se rehace y vuelve a intentarlo.', 'n'); } else { radioCara(e, pt, j, j.cara); resolverCara(e, pt, j, j.cara); }
        } else if (si) { radio(e, '🎯 ¡' + j.nm + ' caza el rechace como un auténtico killer!', 'tiro'); marcar(e, pt, j, j.eq, rivalDe(pt, j.eq), 'tp'); }
        else { log(e, 'El rechace se pierde'); terminarJugada(e, pt); }
        break;
      }
      case 'extra': {
        const c = j.carta ? carta(j.carta) : null; let lim;
        if (j.tipo === 'pf') lim = c && /Lanzador de penaltis/.test(c.skill || '') ? 2 : 3;
        else if (j.tipo === 'ld') lim = c && /libres directos/.test(c.skill || '') ? 4 : 5;
        else lim = al && al.some((s) => s.carta && /Remata-córners/.test(skillDe(s.carta))) ? 5 : 6;
        e.dados.sig = d >= lim ? '¡gol!' : 'falla'; if (d >= lim) { log(e, nom + ' saca ' + d + (salvadorDe(e, pt, rivalDe(pt, j.eq)) ? ': el ' + NOMTIPO[j.tipo] + ' va dentro…' : ': ¡' + NOMTIPO[j.tipo] + ' convertido!')); marcar(e, pt, j, j.eq, rivalDe(pt, j.eq), j.tipo); }
        else { radio(e, (j.nm || 'El lanzador') + ' ' + var3(e, ['la manda fuera, ¡no puede ser!', 'falla, el balón se marcha lejos de la portería.']) + ' (' + NOMTIPO[j.tipo] + ')', 'n'); log(e, nom + ' saca ' + d + ': no entra (' + NOMTIPO[j.tipo] + ')'); terminarJugada(e, pt); }
        break;
      }
      case 'muralla': {
        const df = carta(j.muralla).name;
        if ((j.nums || [1]).includes(d)) { apuntarAccion(e, j.muralla, quien, 'PAR'); e.dados.sig = '¡tapado!'; radio(e, '🧱 ¡Muralla! ' + df + ' tapa el disparo de ' + (j.nm || 'su rival') + '.', 'parada'); log(e, '🧱 ' + nom + ' saca ' + d + ': ' + df + ' tapa el tiro'); terminarJugada(e, pt); }
        else { e.dados.sig = 'el tiro pasa'; j.paso = 'portero'; log(e, nom + ' saca ' + d + ': el tiro supera a ' + df + ' y tiene que responder el portero'); }
        break;
      }
      case 'portero': {
        const g = portero(pt, quien);
        if (j.tipo === 'tp') {
          const cara = (g ? g.acts : LI().carasSin('POR', !!pt.al[quien]))[d - 1];
          apuntarAccion(e, idPortero(pt, quien), quien, cara); e.dados.sig = LJ.mazo.acts[cara] ? LJ.mazo.acts[cara].n : cara; const kn = cara === 'PAR' && j.linea === 'DEL' && !(j.usadas || []).includes('killer') && nivel(e, j.carta, 'Killer');
          if (kn) { radio(e, '🧤 ¡Para ' + (g ? g.name : 'el portero') + ', pero deja el balón suelto y llega ' + j.nm + '…!', 'tiro'); log(e, '🧤 ' + nom + ' saca ' + d + ': ¡parada' + (g ? ' de ' + g.name : '') + '! Pero hay rechace'); j.motivo = 'rechace'; pideCrack(e, j, 'killer', kn, j.nm + ' marca de rechace'); }
          else if (cara === 'PAR') { radio(e, '🧤 ¡Paradón de ' + (g ? g.name : 'el portero') + '! Le niega el gol a ' + (j.nm || 'su rival') + '.', 'parada'); log(e, '🧤 ' + nom + ' saca ' + d + ': ¡parada' + (g ? ' de ' + g.name : '') + '!'); terminarJugada(e, pt); }
          else { log(e, nom + ' saca ' + d + ': el portero no llega'); marcar(e, pt, j, j.eq, quien, 'tp'); }
        } else {
          const lim = g && /Experto en penaltis/.test(g.skill || '') ? 3 : 2;
          if (d <= lim) apuntarAccion(e, idPortero(pt, quien), quien, 'PAR'); e.dados.sig = d <= lim ? 'penalti parado' : 'penalti marcado'; if (d <= lim) { radio(e, '🧤 ¡Penalti parado! ' + (g ? g.name : 'El portero') + ' adivina el lado y salva a ' + nomEq(e, quien) + '.', 'parada'); log(e, '🧤 ' + nom + ' saca ' + d + ': ¡penalti parado!'); terminarJugada(e, pt); }
          else { log(e, nom + ' saca ' + d + (salvadorDe(e, pt, j.eq) ? ': el penalti va dentro…' : ': penalti marcado')); marcar(e, pt, j, rivalDe(pt, j.eq), j.eq, 'pc'); }
        }
        break;
      }
      case 'salvador': {
        e.dados.sig = j.salva.includes(d) ? '¡salvado in extremis!' : '¡gol!'; if (j.salva.includes(d)) { apuntarAccion(e, idPortero(pt, quien), quien, 'PAR'); radio(e, '🧤 ¡Increíble! ' + (portero(pt, quien) || { name: 'El portero' }).name + ' lo salva in extremis, sobre la misma línea.', 'parada'); log(e, '🧤 ' + nom + ' saca ' + d + ': ¡Salvador! Lo salva in extremis'); terminarJugada(e, pt); }
        else { log(e, nom + ' saca ' + d + ': no llega'); cantarGol(e, pt, j); }
        break;
      }
      default: fallo('Paso desconocido');
    }
  }
  function exigirEq(e, a, eq) { const p = jug(e, eq); if (p ? a.j !== p.id : a.j !== 'sistema') fallo('No te toca'); return p; }
  function ejecutarPartido(e, a, rng) {
    const pt = e.partido; if (e.fase !== 'jornadas' || !pt) fallo('No hay ningún partido en juego');
    switch (a.t) {
      case 'dado': {
        const j = pt.jug; if (pt.paso !== 'jugada' || !j) fallo('Ahora no se tira el dado');
        if (j.paso === 'var') fallo('Primero decide si usas el VAR');
        exigirEq(e, a, j.quien); tirada(e, pt, j, rng); break;
      }
      case 'var': {
        const j = pt.jug; if (pt.paso !== 'jugada' || !j || j.paso !== 'var') fallo('No hay ningún gol que anular');
        const p = exigirEq(e, a, j.quien); const id = p.mano.find((c) => accion(c).k === 'var'); if (!id) fallo('No tienes la carta VAR');
        if (a.usar) { p.mano.splice(p.mano.indexOf(id), 1); descartarAccion(e, id); pt.marcador[j.gol.anotador]--; if (pt.goles && pt.goles.length) pt.goles[pt.goles.length - 1].anulado = true; radio(e, '📺 ¡El VAR interviene y anula el gol!', 'parada'); log(e, '📺 VAR: ' + p.nombre + ' anula el gol ' + pt.marcador[pt.l] + '-' + pt.marcador[pt.v], p.id); }
        else log(e, p.nombre + ' no usa el VAR', p.id);
        terminarJugada(e, pt); break;
      }
      case 'jugar_gol90': {
        if (pt.paso !== 'mas90') fallo('Solo se usa al terminar el partido');
        const p = jug(e, a.j); if (!p || (p.id !== pt.l && p.id !== pt.v)) fallo('No juegas este partido');
        if (pt.listos.includes(p.id)) fallo('Ya has terminado');
        const k = p.mano.indexOf(a.carta); if (k < 0 || accion(a.carta).k !== 'gol90') fallo('No tienes esa carta');
        p.mano.splice(k, 1); descartarAccion(e, a.carta); pt.marcador[p.id]++; apuntarGol(pt, { eq: p.id, tipo: 'gol90' });
        log(e, "⏱️ GOL +90': " + p.nombre + ' suma un gol ' + pt.marcador[pt.l] + '-' + pt.marcador[pt.v], p.id);
        revisarListos(e, pt); break;
      }
      case 'listo': {
        if (pt.paso !== 'mas90' && pt.paso !== 'alineacion' && pt.paso !== 'fin') fallo('El partido sigue en juego');
        const p = jug(e, a.j); if (pt.paso === 'fin' && !p && a.j === e.hostId) { dejarPartido(e); break; } /* la mesa puede seguir por todos */
        if (!p || (p.id !== pt.l && p.id !== pt.v)) fallo('No juegas este partido');
        if (!pt.listos.includes(p.id)) pt.listos.push(p.id);
        if (pt.paso === 'alineacion') { log(e, '📋 ' + p.nombre + ' tiene lista su alineación', p.id); if (pt.listos.length >= 2) saque(e, pt, rng); break; }
        if (pt.paso === 'fin') { if (pt.listos.length >= 2) dejarPartido(e); break; }
        revisarListos(e, pt); break;
      }
      default: fallo('Acción desconocida: ' + a.t);
    }
  }
  /* Quién tiene que hacer algo ahora en el partido: [{eq, tipo:'dado'|'var'|'mas90'|'alineacion'|'fin'}] */
  function pendientesPartido(e) {
    const pt = e.partido; if (e.fase !== 'jornadas' || !pt) return [];
    if (pt.paso === 'mas90' || pt.paso === 'alineacion' || pt.paso === 'fin') return [pt.l, pt.v].filter((id) => !pt.listos.includes(id)).map((eq) => ({ eq, tipo: pt.paso }));
    const j = pt.jug; if (!j) return [];
    return [{ eq: j.quien, tipo: j.paso === 'var' ? 'var' : 'dado' }];
  }
  /* Acción que debe ejecutar la mesa por un equipo sin entrenador o una máquina (o null si le toca a una persona). */
  function autoAccion(e) {
    const L = pendientesPartido(e);
    for (let i = 0; i < L.length; i++) {
      const x = L[i]; const p = jug(e, x.eq); if (p && !p.bot) continue;
      const j = p ? p.id : 'sistema';
      if (x.tipo === 'dado') return { t: 'dado', j };
      if (x.tipo === 'var') return { t: 'var', j, usar: true };
      if (x.tipo === 'alineacion' || x.tipo === 'fin') return { t: 'listo', j };
      const c = p && p.mano.find((id) => accion(id).k === 'gol90');
      return c ? { t: 'jugar_gol90', j, carta: c } : { t: 'listo', j };
    }
    return null;
  }

  /* ---------- acciones ---------- */
  function exigirTurno(e, a) {
    if (e.fase !== 'fichajes' && e.fase !== 'extra') fallo('No estamos en el periodo de fichajes');
    if (!e.turno || e.turno.j !== a.j) fallo('No es tu turno');
    return jug(e, a.j);
  }
  function aplicar(e, a, rng) {
    rng = rng || Math.random; const faseAntes = e.fase;
    try {
      if (e.fase !== 'lobby') activarMazo(e.opciones.mazo);
      switch (a.t) {
        case 'unirse': unirse(e, a.j, a.nombre); break;
        case 'color': {
          if (e.fase !== 'lobby') fallo('La partida ya ha empezado');
          const p = jug(e, a.j); if (!p) fallo('No estás en la partida');
          const c = a.c | 0; if (c < 0 || c >= COLORES.length) fallo('Color no válido');
          if (e.jugadores.some((q) => q.id !== p.id && q.color === c)) fallo('Ese color ya lo usa otro entrenador');
          p.color = c; break;
        }
        case 'nombre': {
          if (e.fase !== 'lobby') fallo('La partida ya ha empezado');
          const p = jug(e, a.j); if (!p) fallo('No estás en la partida');
          const n = String(a.nombre || '').trim().slice(0, 16); if (!n) fallo('Escribe un nombre');
          if (e.jugadores.some((q) => q.id !== p.id && q.nombre.toLowerCase() === n.toLowerCase())) fallo('Ese nombre ya está cogido');
          p.nombre = n; break;
        }
        case 'bots': {
          if (a.j !== e.hostId) fallo('Solo la mesa puede configurar las máquinas');
          if (e.fase !== 'lobby') fallo('La partida ya ha empezado');
          const n = a.n | 0; if (n < 0 || n > 7) fallo('Entre 0 y 7 rivales de la máquina');
          fijarBots(e, n); break;
        }
        case 'tactica': {
          if (e.fase !== 'lobby') fallo('La partida ya ha empezado');
          if (e.opciones.tacticas !== 'elegir') fallo('En esta partida el sistema se asigna al azar');
          const p = jug(e, a.j); if (!p) fallo('No estás en la partida');
          if (a.id !== '' && a.id != null && !FM().paraMazo(e.opciones.mazo).some((d) => d.id === a.id)) fallo(FM().porId(a.id) ? 'Ese sistema solo se usa con la baraja de leyendas' : 'Sistema desconocido');
          p.formacion = a.id || null; break; // varios entrenadores pueden elegir el mismo sistema
        }
        case 'salir': {
          if (e.fase !== 'lobby') fallo('La partida ya ha empezado');
          const k = e.jugadores.findIndex((p) => p.id === a.j); if (k < 0) fallo('No estás en la partida');
          log(e, e.jugadores[k].nombre + ' abandona la partida'); e.jugadores.splice(k, 1); break;
        }
        case 'opciones': {
          if (a.j !== e.hostId) fallo('Solo la mesa puede cambiar las opciones');
          const o = a.opciones || {};
          if (o.narracion != null) e.opciones.narracion = !!o.narracion; // se puede cambiar en cualquier momento
          if (e.fase !== 'lobby') { if (Object.keys(o).some((k) => k !== 'narracion')) fallo('La partida ya ha empezado'); break; }
          if (o.mazo != null) { if (!LJ.mazos[o.mazo]) fallo('Mazo no disponible'); e.opciones.mazo = o.mazo; const T = FM().paraMazo(o.mazo); e.jugadores.forEach((q) => { if (q.formacion && !T.some((d) => d.id === q.formacion)) q.formacion = null; }); } // las tácticas de leyenda se quedan en su baraja
          if (o.dados != null) e.opciones.dados = o.dados === 2 ? 2 : 1;
          if (o.reglasPropias != null) e.opciones.reglasPropias = !!o.reglasPropias;
          if (o.tacticas != null) { e.opciones.tacticas = o.tacticas === 'elegir' ? 'elegir' : 'azar'; if (e.opciones.tacticas === 'azar') e.jugadores.forEach((q) => { q.formacion = null; }); }
          if (o.finVueltas != null) e.opciones.finVueltas = o.finVueltas === 'seguir' ? 'seguir' : 'detener';
          if (o.relleno != null) e.opciones.relleno = o.relleno === 'no' ? 'no' : 'auto';
          break;
        }
        case 'iniciar': if (a.j !== e.hostId) fallo('Solo la mesa puede empezar la partida'); if (e.fase !== 'lobby') fallo('Ya ha empezado'); iniciar(e, rng); break;
        case 'tirar': {
          const p = exigirTurno(e, a);
          if (e.turno.paso !== 'tirar') fallo('Ya has tirado el dado en este turno');
          if (e.turno.pendiente) fallo('Resuelve primero lo pendiente');
          mover(e, p, rng); break;
        }
        case 'fichar': {
          const p = exigirTurno(e, a); const err = puedeFicharAhora(e, p); if (err) fallo(err);
          const pm = e.turno.permiso; if (!pm || pm.restantes <= 0) fallo('Esta casilla no te permite fichar (más)');
          const u = ubicacionMercado(e, a.carta); if (!u) fallo('Ese futbolista no está en el mercado');
          const c = carta(a.carta); if (pm.pos && c.pos !== pm.pos) fallo('Solo puedes fichar ' + TB().POSNP[pm.pos]);
          const precio = precioFichaje(e, p, a.carta); if (precio > p.dinero) fallo('No tienes dinero suficiente (' + M(precio) + ')');
          p.dinero -= precio; e.pagado[a.carta] = precio;
          const donde = ubicar(p, a.carta); pm.restantes--;
          const nuevo = robarPila(e, u.c, rng); if (nuevo) e.mercado[u.c].splice(u.i, 1, nuevo); else e.mercado[u.c].splice(u.i, 1);
          log(e, p.nombre + ' ficha a ' + c.name + ' (' + c.pos + ') por ' + M(precio) + ' como ' + donde, p.id); break;
        }
        case 'vender': {
          const p = exigirTurno(e, a); const id = a.carta;
          if (!cartasDe(p).includes(id)) fallo('Ese futbolista no es tuyo');
          if (e.turno.pendiente && e.turno.pendiente.tipo !== 'deuda') fallo('Resuelve primero lo pendiente');
          const cobro = pagadoDe(e, id) / 2; p.dinero += cobro; quitar(p, id); e.descartes.push(id); delete e.pagado[id];
          log(e, p.nombre + ' vende a ' + carta(id).name + ' a la banca por ' + M(cobro), p.id); revisarDeuda(e, p); break;
        }
        case 'colocar': { // recolocar la plantilla: en cualquier momento (no hace falta tener el turno) y solo dentro de la misma demarcación
          if (e.fase === 'lobby') fallo('La partida aún no ha empezado');
          const p = jug(e, a.j); if (!p) fallo('No estás en la partida');
          if (e.turno && e.turno.pendiente && e.turno.pendiente.tipo === 'clausulazo') fallo('No se puede recolocar mientras se resuelve un clausulazo');
          if (e.partido && e.partido.paso !== 'alineacion' && (e.partido.l === p.id || e.partido.v === p.id)) fallo('No se puede recolocar durante tu partido');
          const id = a.carta;
          if (!cartasDe(p).includes(id)) fallo('Ese futbolista no es tuyo');
          const c = carta(id); const origen = p.slots.find((s) => s.carta === id);
          if (a.slot === 'sup') { if (!origen) fallo('Ya es suplente'); origen.carta = null; p.suplentes.push(id); }
          else {
            const dest = p.slots.find((s) => s.id === a.slot); if (!dest) fallo('Casilla inexistente'); if (dest.pos !== c.pos) fallo('No puede jugar en esa demarcación');
            const ocupante = dest.carta; if (ocupante === id) fallo('Ya está ahí');
            if (origen) origen.carta = ocupante; else { p.suplentes.splice(p.suplentes.indexOf(id), 1); if (ocupante) p.suplentes.push(ocupante); }
            dest.carta = id;
          }
          log(e, p.nombre + ' recoloca a ' + c.name, p.id); break;
        }
        case 'elegir_fila': {
          const p = exigirTurno(e, a); const pe = e.turno.pendiente; if (!pe || pe.tipo !== 'fila') fallo('No hay que elegir fila');
          if (a.fila !== 0 && a.fila !== 1) fallo('Fila no válida');
          renovarFila(e, a.fila, rng); e.turno.pendiente = null; log(e, p.nombre + ' renueva la fila ' + (a.fila + 1) + ' del mercado', p.id); break;
        }
        case 'clausulazo': {
          const p = exigirTurno(e, a); const pe = e.turno.pendiente; if (!pe || pe.tipo !== 'clausulazo') fallo('No puedes hacer clausulazo ahora');
          const o = jug(e, a.objetivo); if (!o || o.id === p.id) fallo('Rival no válido');
          if (!cartasDe(o).includes(a.carta)) fallo('Ese futbolista no es de ese rival');
          if (esCapitan(o, a.carta)) fallo('No se puede robar al capitán');
          const precio = pagadoDe(e, a.carta) * 2; if (precio > p.dinero) fallo('No tienes ' + M(precio));
          p.dinero -= precio; o.dinero += precio; quitar(o, a.carta); const donde = ubicar(p, a.carta); e.pagado[a.carta] = precio;
          e.turno.pendiente = null;
          log(e, p.nombre + ' ficha por clausulazo a ' + carta(a.carta).name + ' de ' + o.nombre + ' por ' + M(precio) + ' (' + donde + ')', p.id); break;
        }
        case 'renunciar': {
          const p = exigirTurno(e, a); const pe = e.turno.pendiente; if (!pe || pe.tipo !== 'clausulazo') fallo('Nada a lo que renunciar');
          e.turno.pendiente = null; log(e, p.nombre + ' renuncia al clausulazo', p.id); break;
        }
        case 'jugar_carta': {
          const p = exigirTurno(e, a); if (e.turno.pendiente) fallo('Resuelve primero lo pendiente');
          const k = p.mano.indexOf(a.carta); if (k < 0) fallo('No tienes esa carta'); const c = accion(a.carta);
          if (c.k === 'elim_fila') { if (a.fila !== 0 && a.fila !== 1) fallo('Elige una fila'); renovarFila(e, a.fila, rng); log(e, p.nombre + ' juega «' + c.nombre + '»: renueva la fila ' + (a.fila + 1), p.id); }
          else if (c.k === 'elim_mercado') { renovarMercado(e, rng); log(e, p.nombre + ' juega «' + c.nombre + '»: se renueva todo el mercado', p.id); }
          else if (c.k === 'ficha_descartes') {
            if (p.sinFichar > 0 || e.turno.noFichar) fallo('No puedes fichar este turno');
            const i = e.descartes.indexOf(a.objetivo); if (i < 0) fallo('Ese futbolista no está en los descartes');
            const pr = carta(a.objetivo).price; if (pr > p.dinero) fallo('No tienes ' + M(pr));
            p.dinero -= pr; e.pagado[a.objetivo] = pr; e.descartes.splice(i, 1); const d = ubicar(p, a.objetivo);
            log(e, p.nombre + ' juega «' + c.nombre + '»: ficha a ' + carta(a.objetivo).name + ' por ' + M(pr) + ' (' + d + ')', p.id);
          } else fallo('Esta carta se guarda para la fase de jornadas');
          p.mano.splice(k, 1); descartarAccion(e, a.carta); break;
        }
        case 'terminar': {
          const p = exigirTurno(e, a);
          if (e.turno.pendiente) fallo(e.turno.pendiente.tipo === 'deuda' ? 'Debes vender futbolistas para pagar' : 'Resuelve primero lo pendiente');
          if (e.turno.paso === 'tirar') fallo('Tira el dado antes de terminar el turno');
          log(e, p.nombre + ' termina su turno', p.id); avanzarTurno(e, rng); break;
        }
        case 'dado': case 'var': case 'jugar_gol90': case 'listo':
          ejecutarPartido(e, a, rng);
          if (!e.partido && e.fase === 'jornadas') siguientePartido(e, rng);
          break;
        default: fallo('Acción desconocida: ' + a.t);
      }
      e.v++; if (e.fase !== 'lobby') cronometrar(e, faseAntes);
      return { ok: true };
    } catch (x) {
      if (x instanceof Fallo) return { ok: false, error: x.message };
      throw x;
    }
  }

  /* ---------- vistas ---------- */
  function vistaPublica(e) {
    const v = JSON.parse(JSON.stringify(e));
    v.pilasN = e.pilas.map((p) => p.length); delete v.pilas;
    v.accionMazoN = e.accionMazo.length; delete v.accionMazo;
    v.jugadores.forEach((p) => { p.manoN = p.mano.length; delete p.mano; delete p.robada; });
    return v;
  }
  function vistaPrivada(e, id) { const p = jug(e, id); const v = { mano: p ? p.mano.slice() : [] }; if (p && p.robada) v.robada = p.robada; return v; }
  function resumen(e) {
    return e.jugadores.map((p) => ({ id: p.id, nombre: p.nombre, color: p.color, formacion: p.formacion, n: cartasDe(p).length, valor: cartasDe(p).reduce((s, id) => s + carta(id).price, 0), dinero: p.dinero, vueltas: p.vueltas }));
  }

  LJ.motor = { OPCIONES, COLORES, NOM_COLOR, cargarMazo, activarMazo, nuevaPartida, aplicar, vistaPublica, vistaPrivada, resumen, cartasDe, tiradasExtra, estadisticas, esCapitan, pagadoDe, precioFichaje, fichajesPosibles, puedeFicharAhora, candidatosClausulazo, pendientesPartido, autoAccion, M, jug, carta, accion };
  if (typeof module !== 'undefined') module.exports = LJ.motor;
})(typeof globalThis !== 'undefined' ? globalThis : this);
