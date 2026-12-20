/* Interfaz: pantallas de inicio, sala, partida (vista de jugador, mesa pública y registro). */
(function (G) {
  'use strict';
  const LJ = G.LJ, Mo = LJ.motor, TB = LJ.tablero, R = LJ.red;
  (G.LJ_MAZOS || []).forEach(Mo.cargarMazo);
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const M = Mo.M;
  const ET = (id) => LJ.formaciones.etiqueta(id);
  const GL = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  const cidGuardado = R.LS.get('lj_cid');
  const cidUrl = new URLSearchParams(location.search).get('cid'); // para probar varias pestañas en un mismo navegador
  const A = {
    enSala: false, rol: null, cid: cidUrl || cidGuardado || R.rid(10), nombre: R.LS.get('lj_nombre') || '', codigo: '', host: null, cli: null,
    E: null, P: { mano: [] }, yo: null, tab: null, hoja: null, vivo: true, red: '', dadoVisto: -1, turnoAnt: null, fase0: null, toastT: 0,
  };
  if (!cidGuardado && !cidUrl) R.LS.set('lj_cid', A.cid);

  /* ---------- utilidades de estado ---------- */
  const jugador = (id) => (A.E ? A.E.jugadores.find((p) => p.id === id) : null);
  const yo = () => (A.yo ? jugador(A.yo) : null);
  const nombreDe = (id) => { const p = jugador(id); return p ? p.nombre : '?'; };
  const colorDe = (p) => Mo.COLORES[p.color];
  const miTurno = () => A.E && A.E.turno && A.yo && A.E.turno.j === A.yo;
  function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
  function habilidades(c) {
    let h = String(c.skill || '').split('|').map((x) => x.trim()).filter(Boolean);
    if (A.E && !A.E.opciones.reglasPropias) h = h.filter((x) => !/^(Salvador|Killer|Visión de juego)/.test(x));
    return h;
  }
  function toast(m) {
    const t = $('#toast'); if (t) t.remove();
    const d = document.createElement('div'); d.id = 'toast'; d.className = 'toast'; d.textContent = m; $('#capas').appendChild(d);
    clearTimeout(A.toastT); A.toastT = setTimeout(() => d.remove(), 3200);
  }

  /* ---------- piezas visuales ---------- */
  function cartaHTML(id, o) {
    o = o || {}; const c = Mo.carta(id); const k = LJ.mazo.clubs[c.club] || { n: c.club, p: '#444', s: '#fff' };
    const txt = lum(k.p) > 0.62 ? '#111' : '#fff';
    const caras = c.acts.map((a, i) => { const d = LJ.mazo.acts[a] || { n: a, t: 'n' }; return '<div class="cara ' + d.t + '" title="' + esc(d.n) + '"><small>' + (i + 1) + '</small>' + a + '</div>'; }).join('');
    const hab = habilidades(c).map((x) => '★ ' + esc(x)).join(' · ');
    const precio = o.precio != null ? o.precio : c.price;
    return '<div class="carta r-' + c.rar + ' pos-' + c.pos + (o.mini ? ' mini' : '') + (o.sel ? ' sel' : '') + '" data-a="verCarta" data-id="' + id + '">' +
      '<div class="cab" style="background:' + k.p + ';color:' + txt + ';border-bottom:3px solid ' + k.s + '"><b class="num">' + esc(c.num) + '</b><span class="nm">' + esc(c.shirt || c.name) + '</span><span class="pr">' + M(precio) + '</span></div>' +
      '<div class="sub"><span class="pos">' + c.pos + '</span><span class="clb grow">' + esc(k.n) + '</span><span>' + (c.rar === 'g' ? '🥇' : c.rar === 's' ? '🥈' : '') + '</span></div>' +
      '<div class="caras">' + caras + '</div>' + (hab ? '<div class="hab">' + hab + '</div>' : '') + '</div>';
  }
  function accionHTML(id, extra) {
    const c = Mo.accion(id);
    return '<div class="carta act ' + (c.tono || '') + '"><div class="cab"><span style="font-size:1.4em">' + c.icono + '</span><span class="nm">' + esc(c.nombre) + '</span></div><div class="eff">' + esc(c.efecto) + '</div><p>' + esc(c.desc) + '</p>' + (extra || '') + '</div>';
  }
  const COL_POS = { POR: '#f1c40f', DEF: '#e67e22', MED: '#3498db', DEL: '#8e44ad' };
  function colorCasilla(c) {
    switch (c.tipo) {
      case 'ficha': return COL_POS[c.pos];
      case 'ficha_libre': case 'ficha_mitad': return '#2ecc71';
      case 'accion': return '#222';
      case 'sancion': case 'turno_sin_fichar': case 'cambio_fila': case 'actualizacion_mercado': return '#d64541';
      case 'ingresos': case 'clausulazo': return '#1f9d55';
      case 'bote': return '#aaa';
      default: return '#000';
    }
  }
  function anillo(centro) {
    const E = A.E; const toks = {}; E.jugadores.forEach((p) => { (toks[p.casilla] = toks[p.casilla] || []).push(p); });
    const cur = E.turno ? (jugador(E.turno.j) || {}).casilla : -1;
    let h = '<div class="ring">';
    TB.CASILLAS.forEach((c) => {
      const q = TB.celda(c.i);
      h += '<div class="sq conf-' + c.conf + (c.tipo === 'salida' ? ' salida' : '') + (c.i === cur ? ' now' : '') + '" style="grid-column:' + (q.x + 1) + ';grid-row:' + (q.y + 1) + ';--sc:' + colorCasilla(c) + '" data-a="verCasilla" data-i="' + c.i + '"><i>' + c.icono + '</i><em>' + esc(c.corto) + '</em><div class="toks">' +
        (toks[c.i] || []).map((p) => '<span class="tok" style="background:' + colorDe(p) + '"></span>').join('') + '</div></div>';
    });
    return h + '<div class="centro">' + centro + '</div></div>';
  }
  function marcador() {
    const E = A.E;
    return '<table class="score"><tr><th></th><th>Entrenador</th><th>Dinero</th><th>Vuelta</th><th>Plantilla</th></tr>' + E.jugadores.map((p) => {
      const n = Mo.cartasDe(p).length;
      return '<tr class="' + (E.turno && E.turno.j === p.id ? 'turno' : '') + '"><td><span class="dot" style="background:' + colorDe(p) + '"></span></td><td>' + esc(p.nombre) + (p.id === A.yo ? ' (tú)' : '') + '<div class="mut sm">' + ET(p.formacion) + (p.sinFichar > 0 ? ' · ⛔ sin fichar' : '') + '</div></td><td>' + M(p.dinero) + '</td><td>' + Math.min(p.vueltas, E.opciones.vueltas) + '/' + E.opciones.vueltas + '</td><td>' + n + '/11+</td></tr>';
    }).join('') + '</table>';
  }
  function dadoUltimo() {
    const d = A.E.dados; if (!d.seq) return '<span class="mut">Aún no se ha tirado el dado</span>';
    return '<span class="b">' + esc(nombreDe(d.quien)) + '</span> ' + d.valores.map((v) => '<span style="font-size:1.8em;vertical-align:middle">' + GL[v - 1] + '</span>').join(' ') + (d.valores.length > 1 ? ' = ' + d.valores.reduce((a, b) => a + b, 0) : '');
  }
  function centroTablero(conMercado) {
    const E = A.E; const t = E.turno;
    let h = '<div class="cent-top"><span class="pill">🏦 Bote ' + M(E.bote) + '</span><span class="pill">🗑️ Descartes ' + E.descartes.length + '</span><span class="pill">🃏 Acciones ' + E.accionMazoN + '</span></div>';
    if (t) { const p = jugador(t.j); h += '<div class="c"><span class="dot" style="background:' + colorDe(p) + '"></span> Turno de <b>' + esc(p.nombre) + '</b></div>'; }
    h += '<div class="c">' + dadoUltimo() + '</div>';
    if (conMercado) h += '<div class="mkt mkt-c">' + E.mercado.map((col) => '<div class="col">' + col.map((id) => cartaHTML(id, { mini: true })).join('') + '</div>').join('') + '</div>';
    return h;
  }

  /* ---------- pantallas ---------- */
  function vInicio() {
    const hash = (location.hash || '').replace('#', '').toUpperCase().slice(0, 4);
    const ses = R.LS.get('lj_sesion');
    const red = R.tipoPorDefecto() === 'supabase' ? 'Supabase Realtime' : 'solo este navegador (modo prueba: aún no hay Supabase configurado)';
    return '<div class="wrap"><div class="c"><div class="logo">LALIGA <span>EL JUEGO</span></div><div class="mut">Versión digital multijugador · Red: ' + red + '</div></div>' +
      (ses ? '<div class="card-box"><b>Partida en curso: ' + esc(ses.codigo) + '</b><div class="row" style="margin-top:8px"><button class="pri grow" data-a="reanudar">Volver a la partida</button><button data-a="olvidar">Olvidar</button></div></div>' : '') +
      '<div class="card-box"><h3>🤖 Jugar solo contra la máquina</h3><div class="mut sm">Tú contra 1 a 7 entrenadores simulados. Eliges cuántos al crear la partida.</div><div class="row" style="margin-top:10px"><button class="pri grow" data-a="solo">Jugar contra la máquina</button></div></div>' +
      '<div class="card-box"><h3>🖥️ Crear partida (la mesa)</h3><div class="mut sm">Este dispositivo guarda el tablero y las reglas. Los demás se unen con el código.</div><div class="row" style="margin-top:10px"><button class="pri grow" data-a="crear">Crear partida</button></div></div>' +
      '<div class="card-box"><h3>📱 Unirme como entrenador</h3><div class="row"><input id="i-nombre" class="grow" placeholder="Tu nombre" maxlength="16" value="' + esc(A.nombre) + '"><input id="i-codigo" style="width:7em;text-transform:uppercase;letter-spacing:.2em" placeholder="CÓDIGO" maxlength="4" value="' + esc(hash) + '"></div><div class="row" style="margin-top:10px"><button class="pri grow" data-a="unirse">Unirme</button></div></div>' +
      '<div class="card-box"><h3>📺 Solo ver (pantalla de la mesa)</h3><div class="row"><input id="i-codigo2" style="width:7em;text-transform:uppercase;letter-spacing:.2em" placeholder="CÓDIGO" maxlength="4" value="' + esc(hash) + '"><button class="grow" data-a="vermesa">Ver partida</button></div></div></div>';
  }
  function vLobby() {
    const E = A.E; const esHost = A.rol === 'host'; const yoP = yo();
    const link = location.origin + location.pathname + '#' + E.codigo;
    let h = '<div class="wrap"><div class="c mut">Código de la sala</div><div class="codigo">' + esc(E.codigo) + '</div>' +
      '<div class="c mut sm">Entra con este código o en <b>' + esc(link.replace(/^https?:\/\//, '')) + '</b></div><div class="row" style="justify-content:center;margin:8px 0"><button class="sm" data-a="copiarLink">📋 Copiar enlace</button></div>';
    h += '<div class="card-box"><h3>Entrenadores (' + E.jugadores.length + '/' + E.opciones.maxJugadores + ')</h3>' +
      (E.jugadores.length ? E.jugadores.map((p) => {
        const yoE = p.id === A.yo; const elegir = E.opciones.tacticas === 'elegir';
        let r = '<div class="row" style="padding:6px 0;flex-wrap:wrap"><span class="dot" style="background:' + colorDe(p) + '"></span><span class="grow b">' + esc(p.nombre) + (yoE ? ' (tú)' : '') + '</span>' + (p.id === E.hostId ? '<span class="pill">mesa</span>' : '');
        if (elegir) r += yoE ? '<select data-change="tactica" style="max-width:55%"><option value="">Sistema al azar</option>' + LJ.formaciones.DEFS.map((d) => '<option value="' + d.id + '"' + (d.id === p.formacion ? ' selected' : '') + '>' + esc(ET(d.id)) + '</option>').join('') + '</select>' : '<span class="pill">' + (p.formacion ? esc(ET(p.formacion)) : 'sistema al azar') + '</span>';
        if (yoE) r += '<div class="row" style="width:100%;margin-top:6px;gap:8px"><span class="mut sm">Tu ficha:</span>' + Mo.COLORES.map((c, k) => { const ocupado = E.jugadores.some((q) => q.id !== p.id && q.color === k); return '<button class="swatch' + (p.color === k ? ' sel' : '') + '" ' + (ocupado ? 'disabled ' : '') + 'data-a="color" data-c="' + k + '" style="background:' + c + '" aria-label="' + (Mo.NOM_COLOR[k] || 'color ' + k) + '"></button>'; }).join('') + '<button class="sm" data-a="renombrar">✏️ Nombre</button></div>';
        return r + '</div>';
      }).join('') : '<div class="mut">Todavía no se ha unido nadie</div>') + '</div>';
    if (esHost) {
      const o = E.opciones; const mazos = Object.values(LJ.mazos);
      h += '<div class="card-box"><h3>Opciones</h3>' +
        '<label class="mut sm">Mazo</label><select data-change="optMazo">' + mazos.map((m) => '<option value="' + m.id + '"' + (m.id === o.mazo ? ' selected' : '') + '>' + esc(m.nombre) + '</option>').join('') + '</select>' +
        '<div class="row" style="margin-top:10px"><span class="grow">Dados para mover la ficha</span><button class="sm' + (o.dados === 1 ? ' pri' : '') + '" data-a="optDados" data-n="1">1 dado</button><button class="sm' + (o.dados === 2 ? ' pri' : '') + '" data-a="optDados" data-n="2">2 dados</button></div>' +
        '<div class="row" style="margin-top:10px"><span class="grow">Rivales de la máquina 🤖</span><button class="sm" data-a="optBots" data-n="' + Math.max(0, o.bots - 1) + '"' + (o.bots <= 0 ? ' disabled' : '') + '>−</button><b id="n-bots" style="min-width:1.5em;text-align:center">' + o.bots + '</b><button class="sm" data-a="optBots" data-n="' + (o.bots + 1) + '"' + (o.bots >= 7 || E.jugadores.length >= o.maxJugadores ? ' disabled' : '') + '>+</button></div>' +
        '<div class="row" style="margin-top:10px"><span class="grow">Sistema de juego de cada entrenador</span><button class="sm' + (o.tacticas !== 'elegir' ? ' pri' : '') + '" data-a="optTacticas" data-v="azar">al azar</button><button class="sm' + (o.tacticas === 'elegir' ? ' pri' : '') + '" data-a="optTacticas" data-v="elegir">lo elige cada uno</button></div>' +
        '<div class="row" style="margin-top:10px"><span class="grow">Reglas propias (Salvador, Killer, Visión de juego)</span><button class="sm' + (o.reglasPropias ? ' pri' : '') + '" data-a="optReglas">' + (o.reglasPropias ? 'Activadas' : 'Desactivadas') + '</button></div>' +
        '<div class="row" style="margin-top:10px"><span class="grow">Al completar las vueltas…</span><button class="sm' + (o.finVueltas === 'detener' ? ' pri' : '') + '" data-a="optFin" data-v="detener">deja de jugar</button><button class="sm' + (o.finVueltas === 'seguir' ? ' pri' : '') + '" data-a="optFin" data-v="seguir">sigue hasta el final</button></div></div>';
      h += '<div class="row">' + (!yoP ? '<button class="grow" data-a="jugarAqui">🎮 Jugar también desde este dispositivo</button>' : '') + '<button class="pri grow" data-a="iniciar"' + (E.jugadores.length < 2 ? ' disabled' : '') + '>▶ Empezar partida</button></div>' + (E.jugadores.length < 2 ? '<div class="mut sm c" style="margin-top:6px">Hacen falta al menos 2 entrenadores</div>' : '');
    } else h += '<div class="card-box c">⏳ Esperando a que la mesa empiece la partida…</div>';
    h += '<div class="c" style="margin-top:14px"><button class="sm" data-a="salir">Salir</button></div></div>';
    return h;
  }
  function cabecera() {
    const E = A.E; const p = yo(); const t = E.turno; const tp = t ? jugador(t.j) : null;
    const col = tp ? colorDe(tp) : '#444';
    return '<div class="top" style="--tc:' + col + '"><div class="tit"><b>' + (p ? esc(p.nombre) + ' · ' + M(p.dinero) : 'Sala ' + esc(E.codigo)) + '</b><span class="mut sm">' +
      (E.fase === 'fichajes' ? (tp ? 'Turno de ' + esc(tp.nombre) : '') : E.fase === 'jornadas' ? 'Fichajes terminados' : '') +
      (p ? ' · vuelta ' + Math.min(p.vueltas, E.opciones.vueltas) + '/' + E.opciones.vueltas + ' · ' + ET(p.formacion) : '') + '</span></div>' +
      (!A.vivo ? '<span class="pill" style="color:var(--bad)">sin conexión con la mesa</span>' : '') +
      '<span class="pill">Sala ' + esc(E.codigo) + '</span><button class="sm" data-a="salir">⎋</button></div>';
  }
  function tabsDef() {
    const e = A.yo ? [['tablero', '🎲 Tablero'], ['mercado', '🛒 Mercado'], ['equipo', '⚽ Mi equipo'], ['rivales', '👥 Rivales'], ['registro', '📜 Registro']]
      : [['mesa', '📺 Mesa'], ['rivales', '👥 Equipos'], ['registro', '📜 Registro']];
    if (A.yo && A.rol === 'host') e.unshift(['mesa', '📺 Mesa']);
    return e;
  }
  function vJuego() {
    const E = A.E; const tabs = tabsDef();
    if (!A.tab || !tabs.some((t) => t[0] === A.tab)) A.tab = tabs[0][0];
    let cuerpo = '';
    if (E.fase === 'jornadas') cuerpo = vFin();
    else if (A.tab === 'mesa') cuerpo = vMesa();
    else if (A.tab === 'tablero') cuerpo = '<div class="wrap">' + anillo(centroTablero(false)) + '<div class="legend" style="margin-top:6px"><span>Toca una casilla para ver qué hace</span><span>· borde punteado: casilla por confirmar</span></div>' + marcador() + '</div>';
    else if (A.tab === 'mercado') cuerpo = vMercado();
    else if (A.tab === 'equipo') cuerpo = vEquipo();
    else if (A.tab === 'rivales') cuerpo = vRivales();
    else cuerpo = vRegistro();
    document.body.classList.toggle('mesa-on', A.tab === 'mesa');
    return cabecera() + '<div class="tabs">' + tabs.map((t) => '<button class="' + (A.tab === t[0] ? 'on' : '') + '" data-a="tab" data-t="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' + cuerpo + barra();
  }
  function vMesa() {
    const E = A.E;
    return '<div class="wrap"><div class="mesa"><div>' + anillo(centroTablero(true)) + '<div class="legend" style="margin-top:6px"><span>Toca una casilla para ver qué hace · borde punteado: por confirmar</span></div></div>' +
      '<div><div class="card-box">' + marcador() + '</div><div class="card-box"><h3>Últimas jugadas</h3><div class="log">' + E.log.slice(-8).reverse().map((l) => '<div>' + esc(l.tx) + '</div>').join('') + '</div></div></div></div></div>';
  }
  function vMercado() {
    const E = A.E; const p = yo(); const posibles = p ? Mo.fichajesPosibles(E, p) : [];
    let info = '';
    if (E.turno && p && E.turno.j === p.id) {
      const pm = E.turno.permiso; const bloq = Mo.puedeFicharAhora(E, p);
      info = bloq ? '<div class="aviso">' + esc(bloq) + '</div>' : pm && pm.restantes > 0 ? '<div class="aviso">Puedes fichar ' + (pm.restantes >= 99 ? 'los que quieras' : pm.restantes) + ' ' + (pm.pos ? TB.POSNP[pm.pos] : 'futbolista(s) de cualquier demarcación') + (pm.mitad ? ' a mitad de precio' : '') + '</div>' : '<div class="mut sm">' + (E.turno.paso === 'tirar' ? 'Tira el dado para ver dónde caes' : 'Esta casilla no permite fichar') + '</div>';
    }
    return '<div class="wrap">' + info + '<div class="mkt">' + E.mercado.map((col, c) => '<div class="col"><div class="mut sm c">Fila ' + (c + 1) + ' · pila ' + E.pilasN[c] + '</div>' + col.map((id) => {
      const ok = posibles.includes(id); const precio = p && E.turno && E.turno.permiso ? Mo.precioFichaje(E, p, id) : Mo.carta(id).price;
      return '<div>' + cartaHTML(id, { precio }) + (p && miTurno() ? '<div class="buy"><button class="pri sm" data-a="fichar" data-id="' + id + '"' + (ok ? '' : ' disabled') + '>Fichar ' + M(precio) + '</button></div>' : '') + '</div>';
    }).join('') + '</div>').join('') + '</div><div class="mut sm c" style="margin-top:10px">Descartes: ' + E.descartes.length + ' cartas</div></div>';
  }
  function campo(p) {
    return '<div class="campo">' + ['DEL', 'MED', 'DEF', 'POR'].map((pos) => {
      const ss = p.slots.filter((s) => s.pos === pos);
      return '<div class="linea" style="grid-template-columns:repeat(' + ss.length + ',1fr)">' + ss.map((s) => s.carta ? '<div class="slot on' + (s.cap ? ' cap' : '') + '">' + cartaHTML(s.carta, { mini: true }) + '</div>' : '<div class="slot' + (s.cap ? ' cap' : '') + '"><b>' + pos + '</b><span class="nums">🎲 ' + s.nums.join('·') + '</span></div>').join('') + '</div>';
    }).join('') + '</div>' + (p.suplentes.length ? '<div class="mut sm" style="margin:8px 0 4px">Suplentes</div><div class="mkt" style="grid-template-columns:repeat(3,1fr)">' + p.suplentes.map((id) => cartaHTML(id, { mini: true })).join('') + '</div>' : '');
  }
  function vEquipo() {
    const E = A.E; const p = yo(); if (!p) return '<div class="wrap">No juegas en esta partida</div>';
    let h = '<div class="wrap"><div class="row"><span class="pill">Sistema <b>' + ET(p.formacion) + '</b></span><span class="pill">💶 ' + M(p.dinero) + '</span><span class="pill">Valor ' + M(Mo.cartasDe(p).reduce((s, id) => s + Mo.carta(id).price, 0)) + '</span></div>';
    h += '<div style="margin-top:10px">' + campo(p) + '</div><div class="legend" style="margin-top:6px"><span>🎲 números del dado que activan esa casilla · C = capitán (protegido del clausulazo)</span></div>';
    h += '<div class="card-box"><h3>🃏 Mis cartas de acción <span class="pill">solo tú las ves</span></h3>';
    h += A.P.mano.length ? '<div class="mkt" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">' + A.P.mano.map((id) => {
      const c = Mo.accion(id); let btn = '';
      if (miTurno() && !E.turno.pendiente) {
        if (c.k === 'elim_fila') btn = '<div class="buy"><button class="sm" data-a="jugarCarta" data-id="' + id + '" data-fila="0">Fila 1</button><button class="sm" data-a="jugarCarta" data-id="' + id + '" data-fila="1">Fila 2</button></div>';
        else if (c.k === 'elim_mercado') btn = '<div class="buy"><button class="sm pri" data-a="jugarCarta" data-id="' + id + '">Jugar</button></div>';
        else if (c.k === 'ficha_descartes') btn = '<div class="buy"><button class="sm pri" data-a="elegirDescarte" data-id="' + id + '">Elegir del descarte</button></div>';
      }
      if (c.k === 'gol90' || c.k === 'var') btn = '<div class="mut sm" style="padding:0 8px 8px">Se usa en la fase de jornadas</div>';
      return '<div>' + accionHTML(id, btn) + '</div>';
    }).join('') + '</div>' : '<div class="mut">No tienes cartas guardadas</div>';
    h += '</div>';
    if (p.pendientes.length) h += '<div class="card-box"><h3>Para la próxima jornada</h3><div class="mkt" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">' + p.pendientes.map((id) => '<div>' + accionHTML(id) + '</div>').join('') + '</div></div>';
    return h + '</div>';
  }
  function vRivales() {
    const E = A.E; const pe = E.turno && E.turno.pendiente; const clau = miTurno() && pe && pe.tipo === 'clausulazo'; const mio = yo();
    const cand = clau ? Mo.candidatosClausulazo(E, mio) : [];
    return '<div class="wrap">' + (clau ? '<div class="aviso">Clausulazo: toca un futbolista que no sea capitán y págalo al doble de lo que pagó su dueño.</div>' : '') +
      E.jugadores.filter((p) => p.id !== A.yo).map((p) => '<div class="card-box rival"><div class="row"><span class="dot" style="background:' + colorDe(p) + '"></span><b class="grow">' + esc(p.nombre) + '</b><span class="pill">' + ET(p.formacion) + '</span><span class="pill">💶 ' + M(p.dinero) + '</span><span class="pill">🃏 ' + p.manoN + '</span></div><div style="margin-top:8px">' + campo(p) + '</div>' +
        (p.pendientes.length ? '<div class="mut sm" style="margin-top:6px">Pendiente: ' + p.pendientes.map((id) => esc(Mo.accion(id).nombre)).join(', ') + '</div>' : '') +
        (clau ? '<div class="mkt" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr));margin-top:8px">' + cand.filter((c) => c.j === p.id).map((c) => '<div>' + cartaHTML(c.carta, { mini: true }) + '<div class="buy"><button class="pri sm" data-a="clausulazo" data-j="' + p.id + '" data-id="' + c.carta + '">' + M(c.precio) + '</button></div></div>').join('') + '</div>' : '') + '</div>').join('') + '</div>';
  }
  function vRegistro() { return '<div class="wrap"><div class="log">' + A.E.log.slice().reverse().map((l) => '<div>' + esc(l.tx) + '</div>').join('') + '</div></div>'; }
  function vFin() {
    const E = A.E; const rs = Mo.resumen(E).sort((a, b) => b.valor - a.valor);
    return '<div class="wrap"><div class="card-box c"><h2>🏁 Fichajes terminados</h2><div class="mut">Todos han completado ' + E.opciones.vueltas + ' vueltas. La fase de jornadas (liga) se implementará en la siguiente versión.</div></div>' +
      '<div class="card-box"><table class="score"><tr><th></th><th>Entrenador</th><th>Sistema</th><th>Plantilla</th><th>Valor</th><th>Dinero</th></tr>' + rs.map((r) => '<tr><td><span class="dot" style="background:' + Mo.COLORES[r.color] + '"></span></td><td>' + esc(r.nombre) + '</td><td>' + ET(r.formacion) + '</td><td>' + r.n + '</td><td>' + M(r.valor) + '</td><td>' + M(r.dinero) + '</td></tr>').join('') + '</table></div>' +
      '<div class="card-box">' + E.jugadores.map((p) => '<h3>' + esc(p.nombre) + ' · ' + ET(p.formacion) + '</h3>' + campo(p)).join('') + '</div></div>';
  }
  function barra() {
    const E = A.E; if (E.fase !== 'fichajes') return '';
    const t = E.turno; const p = yo();
    if (!p || t.j !== p.id) return '<div class="barra"><div class="msg c">⏳ Turno de <b>' + esc(nombreDe(t.j)) + '</b></div></div>';
    let h = '<div class="barra mi">'; const pe = t.pendiente;
    if (pe && pe.tipo === 'fila') h += '<div class="msg">🔄 <b>Cambio de fila</b>: elige qué fila del mercado se renueva (4 nuevos)</div><button class="pri grow" data-a="fila" data-n="0">Fila 1</button><button class="pri grow" data-a="fila" data-n="1">Fila 2</button>';
    else if (pe && pe.tipo === 'clausulazo') h += '<div class="msg">📜 <b>Clausulazo</b>: elige un futbolista rival en la pestaña Rivales</div><button class="grow" data-a="tab" data-t="rivales">Ir a Rivales</button><button class="grow" data-a="renunciar">Renunciar</button>';
    else if (pe && pe.tipo === 'deuda') { h += '<div class="msg">💸 Debes pagar <b>' + M(pe.importe) + '</b> y tienes ' + M(p.dinero) + '. Vende futbolistas a la banca (mitad de lo que pagaste).</div><button class="grow" data-a="tab" data-t="equipo">Ir a Mi equipo</button>'; }
    else if (t.paso === 'tirar') h += '<button class="pri grow" data-a="tirar" style="font-size:1.15em">🎲 Tirar ' + (E.opciones.dados === 2 ? 'los dados' : 'el dado') + '</button>';
    else {
      const pm = t.permiso; const bloq = Mo.puedeFicharAhora(E, p);
      h += '<div class="msg">' + (bloq ? esc(bloq) : pm && pm.restantes > 0 ? '🛒 Puedes fichar ' + (pm.restantes >= 99 ? 'los que quieras' : pm.restantes) + ' ' + (pm.pos ? TB.POSNP[pm.pos] : '') + (pm.mitad ? ' a mitad de precio' : '') : 'Nada más que hacer en esta casilla') + '</div>';
      if (!bloq && pm && pm.restantes > 0) h += '<button class="grow" data-a="tab" data-t="mercado">Ir al Mercado</button>';
      h += '<button class="pri grow" data-a="terminar">Terminar turno ➜</button>';
    }
    return h + '</div>';
  }

  /* ---------- hojas (modales) ---------- */
  function hojaCasilla(i) {
    const c = TB.CASILLAS[i];
    const exp = { salida: 'Cada vez que pasas cobras 6M; si caes justo, 9M.', accion: 'Robas una carta de acción.', sancion: 'Pagas ' + c.importe + 'M al bote.', ingresos: 'Cobras ' + c.importe + 'M de la banca.', ficha: c.max === 1 ? 'Puedes fichar 1 ' + TB.POSN[c.pos] + ' del mercado.' : 'Puedes fichar todos los ' + TB.POSNP[c.pos] + ' que quieras del mercado.', ficha_libre: 'Puedes fichar 1 futbolista de cualquier demarcación.', ficha_mitad: 'Puedes fichar 1 futbolista de cualquier demarcación a mitad de precio.', turno_sin_fichar: 'No puedes fichar este turno ni el siguiente.', clausulazo: 'Puedes comprar un futbolista de un rival (no capitán) por el doble de lo que pagó.', bote: 'Te llevas todo el dinero acumulado por las sanciones.', cambio_fila: 'Se renuevan los 4 futbolistas de una fila del mercado. Ese turno no se ficha.', actualizacion_mercado: 'Se renuevan los 8 futbolistas del mercado. Ese turno no se ficha.' }[c.tipo];
    return '<div><h3>' + c.icono + ' ' + esc(c.nombre) + '</h3><p>' + exp + '</p><div class="mut sm">Casilla ' + i + ' · confianza de la lectura del tablero: ' + c.conf + '</div><div class="row" style="margin-top:10px"><button class="grow" data-a="cerrar">Cerrar</button></div></div>';
  }
  function hojaCarta(id) {
    const E = A.E; const c = Mo.carta(id); let dueño = null;
    E.jugadores.forEach((p) => { if (Mo.cartasDe(p).includes(id)) dueño = p; });
    const enMercado = E.mercado.flat().includes(id); const p = yo(); let acc = '';
    let h = '<div>' + cartaHTML(id, {}) + '<div class="mut sm" style="margin:8px 0">' + (dueño ? 'Jugador de <b>' + esc(dueño.nombre) + '</b>' + (Mo.esCapitan(dueño, id) ? ' · es el capitán' : ' · pagó ' + M(Mo.pagadoDe(E, id))) : enMercado ? 'En el mercado' : E.descartes.includes(id) ? 'En los descartes' : '') + '</div>';
    if (p && dueño && dueño.id === p.id) {
      const act = p.slots.find((s) => s.carta === id);
      const bloq = E.turno && E.turno.pendiente && E.turno.pendiente.tipo === 'clausulazo';
      const nombreSlot = (s) => TB.POSN[s.pos] + ' · 🎲 ' + s.nums.join('·') + (s.cap ? ' · C' : '');
      h += '<div class="mut sm" style="margin:0 0 6px">Ahora: <b>' + (act ? esc(nombreSlot(act)) : 'suplente') + '</b></div>';
      const slots = p.slots.filter((s) => s.pos === c.pos && s.carta !== id);
      if (slots.length || act) h += '<div class="mut sm" style="margin:6px 0 4px">Mover dentro de mi sistema (' + TB.POSNP[c.pos] + '):</div>';
      if (bloq && (slots.length || act)) h += '<div class="aviso">No se puede recolocar mientras se resuelve un clausulazo</div>';
      else {
        slots.forEach((s) => { acc += '<button class="grow" style="flex:1 1 100%!important" data-a="colocar" data-id="' + id + '" data-slot="' + s.id + '">➜ ' + esc(nombreSlot(s)) + (s.carta ? ' (cambia con ' + esc(Mo.carta(s.carta).shirt) + ')' : ' (libre)') + '</button>'; });
        if (act) acc += '<button class="grow" style="flex:1 1 100%!important" data-a="colocar" data-id="' + id + '" data-slot="sup">➜ A suplentes</button>';
      }
      if (miTurno()) acc += '<button class="bad grow" data-a="vender" data-id="' + id + '">Vender por ' + M(Mo.pagadoDe(E, id) / 2) + '</button>';
    }
    return h + '<div class="row">' + acc + '<button class="grow" data-a="cerrar">Cerrar</button></div></div>';
  }
  function hojaDescartes(idCarta) {
    const E = A.E; const p = yo();
    return '<div><h3>♻️ Elige un futbolista de los descartes</h3>' + (E.descartes.length ? '<div class="mkt" style="grid-template-columns:repeat(2,1fr)">' + E.descartes.map((id) => '<div>' + cartaHTML(id, {}) + '<div class="buy"><button class="pri sm" data-a="jugarCarta" data-id="' + idCarta + '" data-obj="' + id + '"' + (Mo.carta(id).price > p.dinero ? ' disabled' : '') + '>Fichar ' + M(Mo.carta(id).price) + '</button></div></div>').join('') + '</div>' : '<div class="mut">No hay descartes todavía</div>') + '<div class="row" style="margin-top:10px"><button class="grow" data-a="cerrar">Cerrar</button></div></div>';
  }
  function renderHoja() {
    const cap = $('#capas'); const prev = cap.querySelector('.sheet'); if (prev) prev.remove();
    if (!A.hoja || !A.E) return;
    let h = '';
    try {
      if (A.hoja.t === 'casilla') h = hojaCasilla(A.hoja.i); else if (A.hoja.t === 'carta') h = hojaCarta(A.hoja.id); else if (A.hoja.t === 'descartes') h = hojaDescartes(A.hoja.id);
    } catch (_) { A.hoja = null; return; }
    const d = document.createElement('div'); d.className = 'sheet'; d.setAttribute('data-a', 'cerrarFondo'); d.innerHTML = '<div>' + h + '</div>'; cap.appendChild(d);
  }

  /* ---------- dado ---------- */
  function mostrarDado(d) {
    const ov = document.createElement('div'); ov.className = 'dado-ov';
    ov.innerHTML = '<div class="dd">' + d.valores.map(() => '<div class="d roll">⚀</div>').join('') + '</div><div class="t">' + esc(nombreDe(d.quien)) + ' tira…</div>';
    $('#capas').appendChild(ov); let n = 0;
    const iv = setInterval(() => {
      ov.querySelectorAll('.d').forEach((x) => { x.textContent = GL[Math.floor(Math.random() * 6)]; });
      if (++n >= 6) {
        clearInterval(iv);
        ov.querySelectorAll('.d').forEach((x, i) => { x.classList.remove('roll'); x.textContent = GL[d.valores[i] - 1]; });
        ov.querySelector('.t').textContent = nombreDe(d.quien) + ' saca ' + d.valores.join(' + ') + (d.valores.length > 1 ? ' = ' + d.valores.reduce((a, b) => a + b, 0) : '');
        setTimeout(() => ov.remove(), 1700);
      }
    }, 120);
  }

  /* ---------- render ---------- */
  function render() {
    const app = $('#app');
    if (!A.enSala) { app.innerHTML = vInicio(); document.body.classList.remove('mesa-on'); return; }
    if (!A.E) { app.innerHTML = '<div class="wrap c" style="padding-top:30vh"><div class="logo">LALIGA</div><div class="mut">Conectando con la sala ' + esc(A.codigo) + '…</div><div class="mut sm" style="margin-top:8px">' + (A.rol === 'host' ? 'Recuperando la partida guardada…' : A.red === 'error' || A.red === 'cerrado' ? '⚠️ Sin conexión con el servidor de salas; reintentando…' : A.red === 'listo' ? 'Servidor conectado. Esperando a que responda la mesa que creó la partida (debe tener la partida abierta).' : 'Conectando con el servidor…') + '</div><div style="margin-top:20px"><button data-a="salir">Cancelar</button></div></div>'; return; }
    try { Mo.activarMazo(A.E.opciones.mazo); } catch (_) { /* mazo no cargado */ }
    app.innerHTML = A.E.fase === 'lobby' ? vLobby() : vJuego();
    const top = $('.top'); if (top) document.documentElement.style.setProperty('--toph', top.offsetHeight + 'px');
    renderHoja();
  }
  function alEstado() {
    const E = A.E; if (!E) return;
    if (A.dadoVisto < 0) A.dadoVisto = E.dados.seq;
    if (E.dados.seq > A.dadoVisto) { A.dadoVisto = E.dados.seq; mostrarDado(E.dados); }
    const tj = E.turno ? E.turno.j : null;
    if (tj !== A.turnoAnt) { A.turnoAnt = tj; if (tj && tj === A.yo) { toast('🎲 ¡Es tu turno!'); if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } }
    if (A.fase0 !== E.fase) { if (A.fase0 === 'lobby' && E.fase === 'fichajes') A.tab = null; A.fase0 = E.fase; }
    if (A.rol !== 'jugador' && 'wakeLock' in navigator && !A.wl && !A.wlProbado) { /* algunos navegadores de tele lo anuncian pero fallan: nunca debe romper la conexión */
      A.wlProbado = true;
      try { const r = navigator.wakeLock.request('screen'); if (r && r.then) r.then((w) => { A.wl = w; }).catch(() => {}); } catch (_) { /* sin wake lock */ }
    }
  }

  /* ---------- entrada/salida de sala ---------- */
  const sesion = (o) => (o ? R.LS.set('lj_sesion', o) : R.LS.del('lj_sesion'));
  function conectarHost(codigo, restaurado) {
    A.codigo = codigo; A.rol = 'host'; A.enSala = true; A.E = null; A.yo = restaurado && restaurado.e.jugadores.some((p) => p.id === A.cid) ? A.cid : null;
    A.host = new R.Host(codigo, A.cid, R.tipoPorDefecto(), (h) => { A.host = h; A.E = Mo.vistaPublica(h.e); A.P = A.yo ? Mo.vistaPrivada(h.e, A.yo) : { mano: [] }; try { alEstado(); } catch (_) { /* se pinta igualmente */ } render(); }, restaurado);
    sesion({ codigo, rol: 'host' });
  }
  function conectarCliente(codigo, nombre, rol) {
    A.codigo = codigo; A.rol = rol; A.enSala = true; A.E = null; A.yo = rol === 'jugador' ? A.cid : null; A.nombre = nombre;
    A.cli = new R.Cliente(codigo, A.cid, nombre, rol, R.tipoPorDefecto(), {
      estado: (e) => { A.E = e; try { alEstado(); } catch (_) { /* el estado se pinta igualmente */ } render(); }, priv: (p) => { A.P = p; render(); },
      error: (m, fatal) => { toast(m); if (fatal) { salirSala(true); } }, red: (s) => { A.red = s; if (!A.E) render(); }, vivo: (v) => { if (v !== A.vivo) { A.vivo = v; render(); } },
    });
    sesion({ codigo, rol, nombre });
  }
  function salirSala(olvidar) {
    if (A.host) { A.host.cerrar(); A.host = null; } if (A.cli) { A.cli.cerrar(); A.cli = null; }
    if (olvidar) sesion(null);
    Object.assign(A, { enSala: false, rol: null, E: null, yo: null, tab: null, hoja: null, dadoVisto: -1, turnoAnt: null, fase0: null, vivo: true });
    document.body.classList.remove('mesa-on'); render();
  }
  function enviar(a) {
    if (A.rol === 'host') { const r = A.host.aplicar(Object.assign({}, a, { j: A.cid })); if (!r.ok) toast(r.error); return r; }
    if (A.cli) A.cli.enviar(a);
  }

  /* ---------- eventos ---------- */
  const ACC = {
    crear() { const c = R.nuevoCodigo(); conectarHost(c, null); },
    unirse() {
      const n = ($('#i-nombre').value || '').trim(); const c = ($('#i-codigo').value || '').trim().toUpperCase();
      if (!n) return toast('Escribe tu nombre'); if (c.length !== 4) return toast('El código tiene 4 letras');
      A.nombre = n; R.LS.set('lj_nombre', n); conectarCliente(c, n, 'jugador'); render();
    },
    vermesa() { const c = ($('#i-codigo2').value || '').trim().toUpperCase(); if (c.length !== 4) return toast('El código tiene 4 letras'); conectarCliente(c, 'Mesa', 'mesa'); render(); },
    reanudar() {
      const s = R.LS.get('lj_sesion'); if (!s) return;
      if (s.rol === 'host') { const r = R.Host.restaurar(s.codigo); if (r) conectarHost(s.codigo, r); else { toast('No se encuentra la partida guardada'); sesion(null); render(); } }
      else { conectarCliente(s.codigo, s.nombre || A.nombre || 'Entrenador', s.rol); render(); }
    },
    olvidar() { sesion(null); render(); },
    salir() { if (confirm('¿Salir de la partida?' + (A.rol === 'host' ? ' Seguirá guardada en este dispositivo por si quieres volver.' : ''))) salirSala(A.rol !== 'host'); },
    copiarLink(d, el) { const l = location.origin + location.pathname + '#' + A.E.codigo; (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(() => toast('Enlace copiado'), () => toast(l)); },
    color(d) { enviar({ t: 'color', c: +d.c }); },
    renombrar() { const n = prompt('Tu nombre', (yo() || {}).nombre || ''); if (n) { A.nombre = n; R.LS.set('lj_nombre', n); enviar({ t: 'nombre', nombre: n }); } },
    optTacticas(d) { enviar({ t: 'opciones', opciones: { tacticas: d.v } }); },
    solo() {
      const n = prompt('Tu nombre', A.nombre || ''); if (!n) return; A.nombre = n; R.LS.set('lj_nombre', n);
      conectarHost(R.nuevoCodigo(), null);
      const r = A.host.unirseComoJugador(n);
      if (r.ok) { A.yo = A.cid; A.P = Mo.vistaPrivada(A.host.e, A.cid); const r2 = A.host.aplicar({ t: 'bots', j: A.cid, n: 3 }); if (!r2.ok) toast(r2.error); }
      render();
    },
    optBots(d) { const r = enviar({ t: 'bots', n: +d.n }); if (r && !r.ok) toast(r.error); },
    tactica(d, el) { enviar({ t: 'tactica', id: el.value }); },
    optMazo(d, el) { enviar({ t: 'opciones', opciones: { mazo: el.value } }); },
    optDados(d) { enviar({ t: 'opciones', opciones: { dados: +d.n } }); },
    optReglas() { enviar({ t: 'opciones', opciones: { reglasPropias: !A.E.opciones.reglasPropias } }); },
    optFin(d) { enviar({ t: 'opciones', opciones: { finVueltas: d.v } }); },
    jugarAqui() { const n = prompt('Tu nombre', A.nombre || ''); if (!n) return; A.nombre = n; R.LS.set('lj_nombre', n); const r = A.host.unirseComoJugador(n); if (r.ok) { A.yo = A.cid; A.P = Mo.vistaPrivada(A.host.e, A.cid); render(); } else toast(r.error); },
    iniciar() { enviar({ t: 'iniciar' }); },
    tab(d) { A.tab = d.t; render(); window.scrollTo(0, 0); },
    tirar() { enviar({ t: 'tirar' }); },
    terminar() { enviar({ t: 'terminar' }); },
    fichar(d) { const r = enviar({ t: 'fichar', carta: d.id }); if (!r || r.ok) A.hoja = null; },
    vender(d) { enviar({ t: 'vender', carta: d.id }); A.hoja = null; render(); },
    colocar(d) { enviar({ t: 'colocar', carta: d.id, slot: d.slot }); A.hoja = null; render(); },
    clausulazo(d) { enviar({ t: 'clausulazo', objetivo: d.j, carta: d.id }); },
    renunciar() { enviar({ t: 'renunciar' }); },
    fila(d) { enviar({ t: 'elegir_fila', fila: +d.n }); },
    jugarCarta(d) { const a = { t: 'jugar_carta', carta: d.id }; if (d.fila != null) a.fila = +d.fila; if (d.obj) a.objetivo = d.obj; const r = enviar(a); if (!r || r.ok) { A.hoja = null; render(); } },
    elegirDescarte(d) { A.hoja = { t: 'descartes', id: d.id }; renderHoja(); },
    verCarta(d) { A.hoja = { t: 'carta', id: d.id }; renderHoja(); },
    verCasilla(d) { A.hoja = { t: 'casilla', i: +d.i }; renderHoja(); },
    cerrar() { A.hoja = null; renderHoja(); },
    cerrarFondo(d, el, ev) { if (ev.target === el) { A.hoja = null; renderHoja(); } },
  };
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-a]'); if (!el) return;
    const f = ACC[el.dataset.a]; if (!f) return;
    if (el.tagName === 'SELECT') return;
    if (el.dataset.a !== 'cerrarFondo' && el.classList.contains('sheet')) return;
    f(el.dataset, el, ev);
  });
  document.addEventListener('change', (ev) => { const el = ev.target.closest('[data-change]'); if (el && ACC[el.dataset.change]) ACC[el.dataset.change](el.dataset, el, ev); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && A.cli) A.cli.hola(); });
  window.addEventListener('hashchange', () => { if (!A.enSala) render(); });

  LJ.ui = { A, render, ACC };
  render();
})(typeof globalThis !== 'undefined' ? globalThis : this);
