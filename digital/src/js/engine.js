/* Motor de reglas de LALIGA digital. Código puro, sin DOM ni red: lo ejecuta el dispositivo
 * "mesa" (host) y lo prueban los tests de Node. Todas las tiradas usan el `rng` que se le pasa.
 * Estado: objeto JSON serializable. Las cartas se referencian por id (p12 = futbolista, a3 = acción).
 * Fase 1 (fichajes, 3 vueltas) completa; fase 2 (jornadas) pendiente: aquí solo está el cierre de fase.
 */
(function (G) {
  'use strict';
  const LJ = (G.LJ = G.LJ || {});
  const TB = () => LJ.tablero;
  const FM = () => LJ.formaciones;

  const COLORES = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6', '#e67e22', '#1abc9c', '#ff6fa5'];
  const NOM_COLOR = ['Rojo', 'Azul', 'Verde', 'Amarillo', 'Morado', 'Naranja', 'Turquesa', 'Rosa'];
  const OPCIONES = { mazo: 'laliga', dados: 1, reglasPropias: true, vueltas: 3, dineroInicial: 150, finVueltas: 'detener', tacticas: 'azar', bots: 0, maxJugadores: 8 };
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
  function log(e, tx, j) { e.log.push({ n: ++e.logN, j: j || null, tx }); if (e.log.length > 150) e.log.splice(0, e.log.length - 150); }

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
      pagado: {}, bote: 0, turno: null, dados: { seq: 0, valores: [], quien: null, motivo: '' }, log: [], logN: 0,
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
    const libres = () => { const u = e.jugadores.map((p) => p.formacion); const l = FM().DEFS.filter((d) => !u.includes(d.id)); return l.length ? l : FM().DEFS; };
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
    const id = e.accionMazo.pop(); const c = accion(id);
    log(e, p.nombre + ' roba «' + c.nombre + '»', p.id);
    switch (c.k) {
      case 'baja_forma': case 'tarjeta_roja': p.pendientes.push(id); break;
      case 'contrato': contrato(e, p); descartarAccion(e, id); break;
      case 'sancion7': cobrar(e, p, 7, 'bote'); descartarAccion(e, id); break;
      case 'sancion4': cobrar(e, p, 4, 'bote'); descartarAccion(e, id); break;
      case 'ingreso7': p.dinero += 7; log(e, p.nombre + ' cobra 7M', p.id); descartarAccion(e, id); break;
      case 'ingreso4': p.dinero += 4; log(e, p.nombre + ' cobra 4M', p.id); descartarAccion(e, id); break;
      default: p.mano.push(id); // elim_fila, elim_mercado, ficha_descartes, gol90, var: se guardan (privadas)
    }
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
    if (e.fase !== 'fichajes' || !t || t.j !== p.id) return 'No es tu turno';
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
    p.casilla = hasta;
    for (let k = 1; k <= pasadas; k++) {
      p.vueltas++; const exacto = k === pasadas && hasta === 0; const cobro = exacto ? 9 : 6; p.dinero += cobro;
      log(e, p.nombre + (exacto ? ' cae justo en SALIDA' : ' pasa por SALIDA') + ' (vuelta ' + p.vueltas + ') y cobra ' + M(cobro), p.id);
    }
    log(e, p.nombre + ' saca ' + vals.join(' + ') + (n > 1 ? ' = ' + total : '') + ' → ' + TB().CASILLAS[hasta].nombre, p.id);
    resolver(e, p, rng);
    e.turno.paso = 'cierre';
  }

  /* ---------- turnos ---------- */
  function finFichajes(e) {
    e.fase = 'jornadas'; e.turno = null;
    log(e, 'Termina el periodo de fichajes. Empieza la fase de jornadas (pendiente de implementar).');
  }
  function avanzarTurno(e) {
    const p = jug(e, e.turno.j);
    if (p.sinFichar > 0) p.sinFichar--;
    if (e.jugadores.every((x) => x.vueltas >= e.opciones.vueltas)) { finFichajes(e); return; }
    const i = e.orden.indexOf(p.id);
    for (let k = 1; k <= e.orden.length; k++) {
      const q = jug(e, e.orden[(i + k) % e.orden.length]);
      if (e.opciones.finVueltas === 'seguir' || q.vueltas < e.opciones.vueltas) {
        e.turno = { j: q.id, paso: 'tirar', permiso: null, pendiente: null, noFichar: false, n: e.turno.n + 1 };
        log(e, 'Turno de ' + q.nombre, q.id); return;
      }
    }
    finFichajes(e);
  }

  /* ---------- acciones ---------- */
  function exigirTurno(e, a) {
    if (e.fase !== 'fichajes') fallo('No estamos en el periodo de fichajes');
    if (!e.turno || e.turno.j !== a.j) fallo('No es tu turno');
    return jug(e, a.j);
  }
  function aplicar(e, a, rng) {
    rng = rng || Math.random;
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
          if (a.id !== '' && a.id != null && !FM().porId(a.id)) fallo('Sistema desconocido');
          p.formacion = a.id || null; break; // varios entrenadores pueden elegir el mismo sistema
        }
        case 'salir': {
          if (e.fase !== 'lobby') fallo('La partida ya ha empezado');
          const k = e.jugadores.findIndex((p) => p.id === a.j); if (k < 0) fallo('No estás en la partida');
          log(e, e.jugadores[k].nombre + ' abandona la partida'); e.jugadores.splice(k, 1); break;
        }
        case 'opciones': {
          if (a.j !== e.hostId) fallo('Solo la mesa puede cambiar las opciones');
          if (e.fase !== 'lobby') fallo('La partida ya ha empezado');
          const o = a.opciones || {};
          if (o.mazo != null) { if (!LJ.mazos[o.mazo]) fallo('Mazo no disponible'); e.opciones.mazo = o.mazo; }
          if (o.dados != null) e.opciones.dados = o.dados === 2 ? 2 : 1;
          if (o.reglasPropias != null) e.opciones.reglasPropias = !!o.reglasPropias;
          if (o.tacticas != null) { e.opciones.tacticas = o.tacticas === 'elegir' ? 'elegir' : 'azar'; if (e.opciones.tacticas === 'azar') e.jugadores.forEach((q) => { q.formacion = null; }); }
          if (o.finVueltas != null) e.opciones.finVueltas = o.finVueltas === 'seguir' ? 'seguir' : 'detener';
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
          log(e, p.nombre + ' termina su turno', p.id); avanzarTurno(e); break;
        }
        default: fallo('Acción desconocida: ' + a.t);
      }
      e.v++;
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
    v.jugadores.forEach((p) => { p.manoN = p.mano.length; delete p.mano; });
    return v;
  }
  function vistaPrivada(e, id) { const p = jug(e, id); return { mano: p ? p.mano.slice() : [] }; }
  function resumen(e) {
    return e.jugadores.map((p) => ({ id: p.id, nombre: p.nombre, color: p.color, formacion: p.formacion, n: cartasDe(p).length, valor: cartasDe(p).reduce((s, id) => s + carta(id).price, 0), dinero: p.dinero, vueltas: p.vueltas }));
  }

  LJ.motor = { OPCIONES, COLORES, NOM_COLOR, cargarMazo, activarMazo, nuevaPartida, aplicar, vistaPublica, vistaPrivada, resumen, cartasDe, esCapitan, pagadoDe, precioFichaje, fichajesPosibles, puedeFicharAhora, candidatosClausulazo, M, jug, carta, accion };
  if (typeof module !== 'undefined') module.exports = LJ.motor;
})(typeof globalThis !== 'undefined' ? globalThis : this);
