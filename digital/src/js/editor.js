/* Editor de jugadores: ver todas las cartas de una baraja, ordenarlas por precio o valoración y editarlas.
 * Los cambios se guardan en la BBDD (tabla lj_jugadores) con una cuenta Andalar autorizada (tabla lj_editores). */
(function (G) {
  'use strict';
  const LJ = G.LJ, Mo = LJ.motor, UI = LJ.ui, A = UI.A, esc = UI.esc, toast = UI.toast;
  const $ = (s) => document.querySelector(s);
  const RANGO = { n: 1, s: 2, g: 3 }; // valoración: Gold > Silver > Estándar
  const NOM_RAR = { n: 'Estándar', s: 'Silver', g: 'Gold' };
  const POSORD = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
  const NOM_POS = { POR: 'Porteros', DEF: 'Defensas', MED: 'Medios', DEL: 'Delanteros' };
  const ORDENES = [['precio', '💶 Precio'], ['valoracion', '⭐ Valoración'], ['nombre', '🔤 Nombre'], ['club', '🛡️ Club'], ['pos', '🎽 Posición']];
  const E = { mazo: 'laliga', orden: 'precio', dir: 'desc', pos: '', club: '', q: '', edit: null, draft: null, aviso: '' };

  const mazos = () => Object.values(LJ.mazos);
  const activar = () => { if (!LJ.mazos[E.mazo]) E.mazo = (mazos()[0] || {}).id; Mo.activarMazo(E.mazo); return LJ.mazos[E.mazo]; };
  const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  /* ---------- lista ---------- */
  function ordenar(lista) {
    const k = E.orden; const sg = E.dir === 'asc' ? 1 : -1; const club = (c) => (LJ.mazo.clubs[c.club] || { n: c.club }).n;
    const cmpN = (a, b) => a.name.localeCompare(b.name, 'es');
    const por = {
      precio: (a, b) => a.price - b.price || RANGO[a.rar] - RANGO[b.rar] || cmpN(b, a),
      valoracion: (a, b) => RANGO[a.rar] - RANGO[b.rar] || a.price - b.price || cmpN(b, a),
      nombre: (a, b) => cmpN(a, b),
      club: (a, b) => club(a).localeCompare(club(b), 'es') || POSORD[a.pos] - POSORD[b.pos] || cmpN(a, b),
      pos: (a, b) => POSORD[a.pos] - POSORD[b.pos] || a.price - b.price || cmpN(b, a),
    }[k];
    return lista.slice().sort((a, b) => sg * por(a, b));
  }
  function visibles() {
    const m = activar(); const q = norm(E.q);
    return ordenar(m.idsJ.map((id) => m.jug[id]).filter((c) => (!E.pos || c.pos === E.pos) && (!E.club || c.club === E.club) && (!q || norm(c.name + ' ' + c.shirt + ' ' + c.skill + ' ' + (m.clubs[c.club] || {}).n).includes(q))));
  }
  function listaHTML() {
    const todos = LJ.mazos[E.mazo].idsJ.length; const l = visibles();
    const cuentan = (r) => l.filter((c) => c.rar === r).length;
    return '<div class="mut sm" style="margin:2px 0 8px">' + l.length + (l.length === todos ? ' jugadores' : ' de ' + todos + ' jugadores') + ' · ' + cuentan('g') + ' Gold · ' + cuentan('s') + ' Silver · ' + cuentan('n') + ' Estándar · toca una carta para editarla</div>' +
      '<div class="ed-grid">' + l.map((c) => '<div class="ed-it" data-a="edEditar" data-id="' + c.id + '" role="button" tabindex="0" aria-label="Editar a ' + esc(c.name) + '">' + UI.cartaHTML(c.id, { plano: true }) + '</div>').join('') + '</div>' + (l.length ? '' : UI.vacio('🔎', 'Ningún jugador con ese filtro', 'Prueba con otra posición, otro club u otra búsqueda'));
  }
  function pintarLista() { activar(); const el = $('#ed-lista'); if (el) el.innerHTML = listaHTML(); }

  /* ---------- sesión ---------- */
  function sesionHTML() {
    const S = LJ.mazodb.estado;
    if (!S.usuario) return '<div class="ed-ses"><b>🔒 Para guardar cambios inicia sesión</b> con tu cuenta Andalar<div class="row" style="margin-top:8px"><input id="ed-mail" type="email" autocomplete="username" placeholder="Correo" class="grow"><input id="ed-clave" type="password" autocomplete="current-password" placeholder="Contraseña" class="grow"><button class="pri" data-a="edEntrar">Entrar</button></div><div class="row" style="margin-top:8px"><button class="grow" data-a="entrarGoogle">Entrar con Google</button></div></div>';
    return '<div class="ed-ses row"><span class="grow">' + (S.editor ? '✅ Sesión de ' + esc(S.usuario.email || 'editor') + ' · puedes editar' : '⚠️ ' + esc(S.usuario.email || 'Este usuario') + ' no tiene permiso para editar cartas') + '</span><button class="sm" data-a="edSalir">Cerrar sesión</button></div>';
  }
  function pintarSesion() { const el = $('#ed-ses'); if (el) el.innerHTML = sesionHTML(); }

  /* ---------- vista principal ---------- */
  function vista() {
    activar();
    const m = LJ.mazos[E.mazo]; const clubs = Object.keys(m.clubs).sort((a, b) => m.clubs[a].n.localeCompare(m.clubs[b].n, 'es'));
    setTimeout(() => { if (LJ.mazodb && !LJ.mazodb.estado.usuario) LJ.mazodb.comprobarEditor().then(pintarSesion); }, 0);
    return '<div class="wrap ed"><div class="row" style="margin-bottom:6px"><button data-a="edVolver">← Inicio</button><h2 class="grow" style="margin:0">🃏 Editor de jugadores</h2></div>' +
      '<div class="card-box" id="ed-ses">' + sesionHTML() + '</div>' +
      '<div class="card-box ed-ctl"><div class="row"><label class="grow">Baraja<select data-change="edMazo">' + mazos().map((x) => '<option value="' + x.id + '"' + (x.id === E.mazo ? ' selected' : '') + '>' + esc(x.nombre) + '</option>').join('') + '</select></label>' +
      '<label class="grow">Ordenar por<select data-change="edOrden">' + ORDENES.map((o) => '<option value="' + o[0] + '"' + (o[0] === E.orden ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label>' +
      '<button data-a="edDir" id="ed-dir" title="Cambiar el sentido del orden">' + (E.dir === 'desc' ? '⬇️ De más a menos' : '⬆️ De menos a más') + '</button></div>' +
      '<div class="row" style="margin-top:8px"><label class="grow">Posición<select data-change="edPos"><option value="">Todas</option>' + Object.keys(NOM_POS).map((p) => '<option value="' + p + '"' + (p === E.pos ? ' selected' : '') + '>' + NOM_POS[p] + '</option>').join('') + '</select></label>' +
      '<label class="grow">Club<select data-change="edClub"><option value="">Todos</option>' + clubs.map((c) => '<option value="' + c + '"' + (c === E.club ? ' selected' : '') + '>' + esc(m.clubs[c].n) + '</option>').join('') + '</select></label>' +
      '<label class="grow">Buscar<input id="ed-q" type="search" placeholder="Nombre, club o habilidad" value="' + esc(E.q) + '"></label></div></div>' +
      '<div id="ed-lista">' + listaHTML() + '</div></div>';
  }

  /* ---------- hoja de edición ---------- */
  const caras = (pos) => { const k = Object.keys(LJ.mazo.acts); return pos === 'POR' ? ['PAR', 'GOL'] : k.filter((a) => a !== 'PAR' && a !== 'GOL' && !(pos === 'DEF' && a === 'PA')); };
  const CRACK = { POR: ['Salvador'], DEF: ['Muralla'], MED: ['Visión de juego', 'Pase de oro'], DEL: ['Killer'] }; // van por niveles
  const esCrack = (t) => { const h = Object.values(CRACK).flat().find((x) => t.startsWith(x)); return h || null; };
  function habilidadesDelMazo(pos) {
    const s = new Set(); mazos().forEach((m) => m.idsJ.forEach((id) => String(m.jug[id].skill || '').split('|').forEach((t) => { t = t.trim(); if (t) s.add(t); })));
    return Array.from(s).filter((t) => !esCrack(t)).sort((a, b) => a.localeCompare(b, 'es')).concat((CRACK[pos] || []).flatMap((h) => ['1', '1-2', '1-2-3'].map((n) => h + ' ' + n)));
  }
  const tokens = (s) => String(s || '').split('|').map((x) => x.trim()).filter(Boolean);
  function hojaHTML() {
    const d = E.draft; const S = LJ.mazodb.estado; const m = LJ.mazos[E.mazo]; const ok = S.editor;
    m.jug.__ed = Object.assign({ id: '__ed' }, d); // vista previa en vivo
    const op = (arr, sel) => arr.map((x) => '<option value="' + x[0] + '"' + (x[0] === sel ? ' selected' : '') + '>' + esc(x[1]) + '</option>').join('');
    const fld = (t, h) => '<label class="ed-f"><span>' + t + '</span>' + h + '</label>';
    const permitidas = caras(d.pos);
    const habs = habilidadesDelMazo(d.pos); const mias = tokens(d.skill);
    return '<div class="ed-hoja"><div class="ed-prev" id="ed-prev">' + UI.cartaHTML('__ed', { plano: true }) + '</div><div class="ed-form">' +
      '<h3 style="margin:0 0 6px">✏️ ' + esc(m.jug[E.edit].name) + ' <small class="mut">· ' + esc(m.nombre) + ' · ' + E.edit + '</small></h3>' +
      '<div class="ed-g">' + fld('Nombre', '<input data-ed="name" value="' + esc(d.name) + '" maxlength="40">') + fld('Camiseta', '<input data-ed="shirt" value="' + esc(d.shirt) + '" maxlength="22">') +
      fld('Dorsal', '<input data-ed="num" type="number" min="0" max="99" value="' + d.num + '">') + fld('Precio (M)', '<input data-ed="price" type="number" min="0" max="200" value="' + d.price + '">') +
      fld('Posición', '<select data-ed="pos">' + op(Object.keys(NOM_POS).map((p) => [p, NOM_POS[p].replace(/s$/, '')]), d.pos) + '</select>') + fld('Valoración', '<select data-ed="rar">' + op([['n', 'Estándar'], ['s', 'Silver'], ['g', 'Gold']], d.rar) + '</select>') +
      fld('Club', '<select data-ed="club">' + op(Object.keys(m.clubs).sort((a, b) => m.clubs[a].n.localeCompare(m.clubs[b].n, 'es')).map((c) => [c, m.clubs[c].n]), d.club) + '</select>') + '</div>' +
      '<div class="mut sm" style="margin:8px 0 4px">Caras del dado' + (d.pos === 'DEF' ? ' · los defensas no tienen «pase atrás»' : '') + '</div><div class="ed-caras">' +
      d.acts.map((a, i) => '<label class="ed-f"><span>🎲 ' + (i + 1) + '</span><select data-ed="cara" data-i="' + i + '">' + op(permitidas.map((k) => [k, LJ.mazo.acts[k].n]), a) + '</select></label>').join('') + '</div>' +
      '<div class="mut sm" style="margin:8px 0 4px">Habilidades</div><div class="ed-hab">' + habs.map((h) => '<button type="button" class="sm' + (mias.includes(h) ? ' on' : '') + '" data-a="edHab" data-h="' + esc(h) + '">' + esc(h) + '</button>').join('') + '</div>' +
      '<input data-ed="skill" id="ed-skill" maxlength="200" style="margin-top:6px" placeholder="Otras habilidades, separadas por |" value="' + esc(d.skill) + '">' +
      '<div class="aviso" id="ed-err" style="margin-top:8px;' + (E.aviso ? '' : 'display:none') + '">' + esc(E.aviso) + '</div>' +
      (ok ? '' : '<div class="mut sm" style="margin-top:8px">🔒 Inicia sesión con una cuenta autorizada para guardar.</div>') +
      '<div class="row" style="margin-top:10px"><button class="pri grow" data-a="edGuardar" id="ed-guardar"' + (ok ? '' : ' disabled') + '>💾 Guardar</button><button class="grow" data-a="edRestablecer">↩️ Deshacer</button><button class="grow" data-a="edCerrar">Cerrar</button></div></div></div>';
  }
  function abrirHoja() {
    const cap = $('#capas'); const prev = cap.querySelector('.ed-sheet'); if (prev) prev.remove();
    if (!E.edit) { delete (LJ.mazos[E.mazo] || { jug: {} }).jug.__ed; return; }
    const d = document.createElement('div'); d.className = 'sheet ed-sheet'; d.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Editar carta" tabindex="-1">' + hojaHTML() + '</div>'; cap.appendChild(d); d.firstChild.focus({ preventScroll: true });
    if (!LJ.mazodb.estado.usuario) LJ.mazodb.comprobarEditor().then(() => { if (E.edit) { const h = $('.ed-sheet > div'); if (h) h.innerHTML = hojaHTML(); } });
  }
  const copia = (c) => ({ club: c.club, name: c.name, shirt: c.shirt, num: c.num, pos: c.pos, rar: c.rar, price: c.price, acts: c.acts.slice(), skill: c.skill || '' });
  function pintarPrevia() { const el = $('#ed-prev'); if (!el) return; LJ.mazos[E.mazo].jug.__ed = Object.assign({ id: '__ed' }, E.draft); el.innerHTML = UI.cartaHTML('__ed', { plano: true }); }
  function aviso(t) { E.aviso = t; const el = $('#ed-err'); if (el) { el.textContent = t; el.style.display = t ? '' : 'none'; } }
  function cerrarHoja() { const id = E.edit; E.edit = null; E.draft = null; E.aviso = ''; abrirHoja(); const el = id && $('.ed-it[data-id="' + id + '"]'); if (el) el.focus({ preventScroll: true }); }
  function pasaAcciones(d) { // al cambiar de posición las caras deben seguir siendo válidas
    const ok = caras(d.pos); const base = d.pos === 'POR' ? ['PAR', 'PAR', 'GOL', 'PAR', 'GOL', 'PAR'] : null;
    if (base && d.acts.some((a) => !ok.includes(a))) d.acts = base;
    else if (!base) d.acts = d.acts.map((a) => (ok.includes(a) ? a : 'AM'));
  }

  const ACC = {
    edVolver() { A.vista = null; cerrarHoja(); UI.render(); },
    edMazo(d, el) { E.mazo = el.value; E.club = ''; UI.render(); },
    edOrden(d, el) { E.orden = el.value; E.dir = el.value === 'nombre' || el.value === 'club' || el.value === 'pos' ? 'asc' : 'desc'; UI.render(); },
    edDir() { E.dir = E.dir === 'desc' ? 'asc' : 'desc'; UI.render(); },
    edPos(d, el) { E.pos = el.value; pintarLista(); },
    edClub(d, el) { E.club = el.value; pintarLista(); },
    edEditar(d) { activar(); E.edit = d.id; E.draft = copia(LJ.mazos[E.mazo].jug[d.id]); E.aviso = ''; abrirHoja(); },
    edCerrar() { cerrarHoja(); },
    edRestablecer() { E.draft = copia(LJ.mazos[E.mazo].jug[E.edit]); E.aviso = ''; abrirHoja(); },
    edHab(d, el) {
      let t = tokens(E.draft.skill); const h = esCrack(d.h); // un solo nivel de cada habilidad de crack
      if (t.includes(d.h)) t = t.filter((x) => x !== d.h); else { if (h) t = t.filter((x) => esCrack(x) !== h); t.push(d.h); }
      E.draft.skill = t.join(' | '); document.querySelectorAll('.ed-hab button').forEach((b) => b.classList.toggle('on', t.includes(b.dataset.h))); const inp = $('#ed-skill'); if (inp) inp.value = E.draft.skill; pintarPrevia();
    },
    edEntrar() {
      const mail = ($('#ed-mail') || {}).value, clave = ($('#ed-clave') || {}).value; if (!mail || !clave) return toast('Escribe el correo y la contraseña');
      LJ.mazodb.entrar(mail.trim(), clave).then((S) => { toast(S.editor ? 'Sesión iniciada' : 'Ese usuario no puede editar cartas'); pintarSesion(); }, (e) => toast(e.message));
    },
    edSalir() { LJ.mazodb.salir().then(pintarSesion, () => pintarSesion()); },
    edGuardar() {
      const b = $('#ed-guardar'); const tx = b ? b.textContent : ''; if (b) { b.disabled = true; b.innerHTML = '<span class="giro" aria-hidden="true"></span> Guardando…'; }
      LJ.mazodb.guardar(E.mazo, E.edit, E.draft).then(() => { toast('Carta guardada'); cerrarHoja(); pintarLista(); }, (e) => { aviso(e.message); if (b) { b.disabled = !LJ.mazodb.estado.editor; b.textContent = tx; } });
    },
  };
  Object.assign(UI.ACC, ACC);
  /* Campos del formulario (se actualizan al escribir, sin repintar la hoja entera) */
  function campo(ev) {
    const el = ev.target.closest && ev.target.closest('[data-ed]'); if (!el || !E.draft) return;
    const d = E.draft; const k = el.dataset.ed;
    if (k === 'cara') d.acts[+el.dataset.i] = el.value;
    else if (k === 'num' || k === 'price') d[k] = el.value === '' ? NaN : parseInt(el.value, 10);
    else d[k] = el.value;
    if (k === 'pos' && ev.type === 'change') { pasaAcciones(d); aviso(''); const h = $('.ed-sheet > div'); if (h) h.innerHTML = hojaHTML(); return; }
    if (k === 'skill') { document.querySelectorAll('.ed-hab button').forEach((b) => b.classList.toggle('on', tokens(d.skill).includes(b.dataset.h))); }
    aviso(LJ.mazodb.validar(d, LJ.mazo.acts)); pintarPrevia();
  }
  document.addEventListener('input', (ev) => { if (ev.target.id === 'ed-q') { E.q = ev.target.value; pintarLista(); } else campo(ev); });
  document.addEventListener('change', campo);
  document.addEventListener('click', (ev) => { if (ev.target.classList && ev.target.classList.contains('ed-sheet')) cerrarHoja(); });
  UI.vistas.editor = vista;
  LJ.editor = { E, ordenar, visibles };
  if (typeof module !== 'undefined') module.exports = LJ.editor;
})(typeof globalThis !== 'undefined' ? globalThis : this);
