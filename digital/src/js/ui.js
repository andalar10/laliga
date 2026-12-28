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
    voz: !!R.LS.get('lj_voz'), enSala: false, rol: null, cid: cidUrl || cidGuardado || R.rid(10), nombre: R.LS.get('lj_nombre') || '', codigo: '', host: null, cli: null,
    E: null, P: { mano: [] }, yo: null, tab: null, hoja: null, vivo: true, red: '', dadoVisto: -1, turnoAnt: null, fase0: null, toastT: 0,
  };
  if (!cidGuardado && !cidUrl) R.LS.set('lj_cid', A.cid);

  /* ---------- utilidades de estado ---------- */
  const jugador = (id) => (A.E ? A.E.jugadores.find((p) => p.id === id) : null);
  const yo = () => (A.yo ? jugador(A.yo) : null);
  const equipoDe = (id) => (A.E && A.E.liga ? A.E.liga.equipos.find((q) => q.id === id) : null);
  const nombreDe = (id) => { const p = jugador(id); if (p) return p.nombre; const q = equipoDe(id); return q ? q.nombre : '?'; };
  const colorEq = (id) => { const q = equipoDe(id); return q && q.color != null ? Mo.COLORES[q.color] : '#7f8c8d'; };
  const colorDe = (p) => Mo.COLORES[p.color];
  const miTurno = () => A.E && A.E.turno && A.yo && A.E.turno.j === A.yo;
  function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
  function habilidades(c) {
    let h = String(c.skill || '').split('|').map((x) => x.trim()).filter(Boolean);
    if (A.E && !A.E.opciones.reglasPropias) h = h.filter((x) => !/^(Salvador|Killer|Visión de juego|Muralla|Pase de oro)/.test(x));
    return h;
  }
  function toast(m) {
    const t = $('#toast'); if (t) t.remove();
    const d = document.createElement('div'); d.id = 'toast'; d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = m; $('#capas').appendChild(d);
    clearTimeout(A.toastT); A.toastT = setTimeout(() => d.remove(), 3200);
  }

  /* Ventana propia (sustituye a prompt/confirm, que no se manejan bien con el mando de la tele).
   * o = {titulo, texto, valor (si pide un texto), ok, no, peligro}. Resuelve con el texto / true, o null si se cancela. */
  function dialogo(o) {
    return new Promise((fin) => {
      const antes = document.activeElement; const pide = o.valor != null; const d = document.createElement('div'); d.className = 'sheet dlg';
      d.innerHTML = '<form role="dialog" aria-modal="true" aria-labelledby="dlg-t"><h2 id="dlg-t">' + esc(o.titulo) + '</h2>' + (o.texto ? '<p class="mut">' + esc(o.texto) + '</p>' : '') +
        (pide ? '<input id="dlg-in" maxlength="16" autocomplete="off" aria-labelledby="dlg-t" value="' + esc(o.valor) + '">' : '') +
        '<div class="row dlg-b"><button type="button" class="grow" id="dlg-no">' + esc(o.no || 'Cancelar') + '</button><button type="submit" class="grow ' + (o.peligro ? 'bad' : 'pri') + '" id="dlg-ok">' + esc(o.ok || 'Aceptar') + '</button></div></form>';
      const cerrar = (v) => { d.remove(); if (antes && antes.isConnected) antes.focus({ preventScroll: true }); fin(v); };
      d.cancelar = () => cerrar(null);
      d.querySelector('form').addEventListener('submit', (ev) => { ev.preventDefault(); const v = pide ? $('#dlg-in').value.trim() : true; if (v) cerrar(v); else $('#dlg-in').focus(); });
      d.querySelector('#dlg-no').addEventListener('click', d.cancelar);
      d.addEventListener('click', (ev) => { if (ev.target === d) d.cancelar(); });
      $('#capas').appendChild(d); const f = $(pide ? '#dlg-in' : o.peligro ? '#dlg-no' : '#dlg-ok'); f.focus(); if (pide) f.select();
    });
  }
  /* Enlace de sala: #CODIGO o #CODIGO.huella (la huella identifica a la mesa auténtica). */
  const deHash = () => { const m = /^#([a-z]{6})(?:\.([0-9a-f]{20}))?$/i.exec(location.hash || ''); return m ? { codigo: m[1].toUpperCase(), huella: (m[2] || '').toLowerCase() } : { codigo: '', huella: '' }; };
  const enlaceSala = () => { const hu = (A.host || A.cli || {}).huella; return location.origin + location.pathname + '#' + A.E.codigo + (hu ? '.' + hu : ''); };
  const enlaceJuego = () => location.origin + location.pathname;
  const copiar = (l) => (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(() => toast('Enlace copiado'), () => toast(l));
  /* Código QR en SVG, generado en el propio dispositivo. Siempre oscuro sobre blanco y con su margen: así lo leen todas las cámaras. */
  let qrAnt = { url: '', svg: '' };
  function qrHTML(url) {
    if (qrAnt.url === url) return qrAnt.svg;
    let svg = '';
    try {
      const q = G.qrcode(0, 'M'); q.addData(url, 'Byte'); q.make(); const n = q.getModuleCount(); let d = '';
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) { let w = 1; while (x + w < n && q.isDark(y, x + w)) w++; d += 'M' + (x + 4) + ' ' + (y + 4) + 'h' + w + 'v1h-' + w + 'z'; x += w; }
      svg = '<svg class="qr" viewBox="0 0 ' + (n + 8) + ' ' + (n + 8) + '" role="img" aria-label="Código QR del enlace" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h' + (n + 8) + 'v' + (n + 8) + 'H0z"/><path fill="#000" d="' + d + '"/></svg>';
    } catch (_) { /* sin QR quedan el código y el enlace */ }
    qrAnt = { url, svg }; return svg;
  }
  /* Hoja para compartir: QR, enlace a la vista, copiar, WhatsApp y, si el dispositivo lo admite, su menú de compartir. */
  function compartir(titulo, sub, texto, url) {
    const antes = document.activeElement; const d = document.createElement('div'); d.className = 'sheet dlg';
    d.innerHTML = '<form role="dialog" aria-modal="true" aria-labelledby="cmp-t"><h2 id="cmp-t">' + esc(titulo) + '</h2><p class="mut">' + esc(sub) + '</p>' + qrHTML(url) +
      '<input id="cmp-url" class="cmp-url" readonly aria-label="Enlace" value="' + esc(url) + '">' +
      '<div class="cmp-b"><button type="submit" class="pri" id="cmp-copiar">📋 Copiar enlace</button>' +
      '<a class="btn-a" id="cmp-wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=' + encodeURIComponent(texto + ' ' + url) + '">💬 WhatsApp</a>' +
      (navigator.share ? '<button type="button" id="cmp-mas">📤 Más opciones…</button>' : '') + '<button type="button" id="cmp-no">Cerrar</button></div></form>';
    d.cancelar = () => { d.remove(); if (antes && antes.isConnected) antes.focus({ preventScroll: true }); };
    d.querySelector('form').addEventListener('submit', (ev) => { ev.preventDefault(); const b = $('#cmp-copiar');
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => { b.textContent = '✅ Enlace copiado'; }, () => { $('#cmp-url').focus(); b.textContent = 'Cópialo a mano: ya está seleccionado'; }); });
    d.querySelector('#cmp-url').addEventListener('focus', (ev) => ev.target.select()); d.querySelector('#cmp-url').addEventListener('click', (ev) => ev.target.select());
    d.querySelector('#cmp-no').addEventListener('click', d.cancelar);
    if (navigator.share) d.querySelector('#cmp-mas').addEventListener('click', () => { navigator.share({ title: titulo, text: texto, url }).catch(() => { /* cancelado */ }); });
    d.addEventListener('click', (ev) => { if (ev.target === d) d.cancelar(); });
    $('#capas').appendChild(d); $('#cmp-copiar').focus();
  }
  /* ---------- descargar (instalar) la aplicación ---------- */
  /* Chrome, Edge y Samsung Internet avisan de que se puede instalar y dejan abrir su ventana desde el botón; en el resto se explican los pasos. */
  const UA = navigator.userAgent; const esTele = /Tizen|SMART-?TV|Web0S|webOS|AFT[A-Z]|GoogleTV|Android TV|BRAVIA/i.test(UA);
  const esIOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  const yaInstalada = () => navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some((m) => window.matchMedia('(display-mode:' + m + ')').matches);
  const enInicio = () => !A.enSala && !A.vista;
  let avisoInst = null, recienInst = false;
  const instalable = () => !esTele && !recienInst && !yaInstalada() && /^http/.test(location.protocol);
  window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); avisoInst = ev; });
  window.addEventListener('appinstalled', () => { avisoInst = null; recienInst = true; toast('✅ Aplicación instalada'); if (enInicio()) render(); });
  function pasosInstalar() {
    const [pasos, nota] = esIOS ? [['Pulsa <b>Compartir</b> (el cuadrado con la flecha hacia arriba). Si no lo ves, está en el menú <b>•••</b>.', 'Elige <b>Añadir a pantalla de inicio</b>.', 'Pulsa <b>Añadir</b>.'], 'Si has abierto el juego desde WhatsApp u otra app, ábrelo antes en Safari. La app instalada empieza con su propia lista: las partidas que tengas aquí se siguen desde el navegador.']
      : /Android/i.test(UA) ? [['Abre el menú del navegador (<b>⋮</b> o <b>☰</b>).', 'Elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.', 'Confirma con <b>Instalar</b> o <b>Añadir</b>.'], 'Si no aparece, mira si ya la tienes instalada o abre el juego en Chrome.']
        : [['En Chrome o Edge: pulsa el icono de instalar de la barra de direcciones, o búscalo en el menú del navegador.', 'En Safari para Mac: <b>Archivo</b> y <b>Añadir al Dock</b>.'], 'Si no aparece, mira si ya la tienes instalada. No todos los navegadores lo permiten.'];
    const antes = document.activeElement; const d = document.createElement('div'); d.className = 'sheet dlg';
    d.innerHTML = '<div role="dialog" aria-modal="true" aria-labelledby="ins-t"><h2 id="ins-t">Descargar la app</h2><ol class="pasos">' + pasos.map((x) => '<li>' + x + '</li>').join('') + '</ol><p class="mut sm" style="margin-top:.8em">' + nota + '</p><button class="pri ancho" id="ins-ok">Entendido</button></div>';
    d.cancelar = () => { d.remove(); if (antes && antes.isConnected) antes.focus({ preventScroll: true }); };
    d.querySelector('#ins-ok').addEventListener('click', d.cancelar); d.addEventListener('click', (ev) => { if (ev.target === d) d.cancelar(); });
    $('#capas').appendChild(d); $('#ins-ok').focus();
  }
  const guardaNombre = (n) => { A.nombre = n; R.LS.set('lj_nombre', n); return n; };
  const pideNombre = () => dialogo({ titulo: '¿Cómo te llamas?', texto: 'Es el nombre que verán los demás entrenadores.', valor: (yo() || {}).nombre || A.nombre || '', ok: 'Continuar' }).then((n) => (n ? guardaNombre(n) : null));
  const vacio = (ico, t, sub) => '<div class="vacio-box"><span aria-hidden="true">' + ico + '</span><b>' + t + '</b>' + (sub ? '<div class="mut sm">' + sub + '</div>' : '') + '</div>';
  /* Formato de las cartas del mercado: tira legible en móvil y tableta, carta completa en pantallas anchas. */
  const mqAncha = window.matchMedia('(min-width:1100px)');

  /* ---------- piezas visuales ---------- */
  const ICO_ACC = { TP: '🥅', AD: '👟', AM: '🎯', PA: '↩️', PF: '⚽', PC: '⚠️', LD: '🧱', CO: '🚩', GP: '🙈', PB: '💨', TR: '🟥', PAR: '🧤', GOL: '💥' };
  const nmCls = (c) => { const l = String(c.shirt || c.name).length; return l > 14 ? ' xs' : l > 10 ? ' s' : ''; };
  const NOM_POS = { POR: 'PORTERO', DEF: 'DEFENSA', MED: 'MEDIO', DEL: 'DELANTERO' };
  const tema = () => (LJ.mazo.id === 'leyendas' ? ' ley' : ''); // cromo antiguo
  /* Carta de futbolista. o.med = formato medio (campo), o.mini = tira compacta (centro del tablero). */
  function cartaHTML(id, o) {
    o = o || {}; const c = Mo.carta(id); const k = LJ.mazo.clubs[c.club] || { n: c.club, p: '#444', s: '#fff' };
    const hab = habilidades(c); const precio = o.precio != null ? o.precio : c.price; const V = LJ.vis;
    const cls = 'carta r-' + c.rar + ' pos-' + c.pos + (o.mini ? ' mini' : o.med ? ' med' : '') + (o.sel ? ' sel' : '') + tema(); const epoca = c.era ? 'Años ' + c.era : '';
    const ata = o.plano ? '' : ' data-a="verCarta" data-id="' + esc(id) + '" role="button" tabindex="0" aria-label="' + esc(c.name) + ', ' + NOM_POS[c.pos].toLowerCase() + ', ' + M(precio) + '"';
    if (o.fila) {
      return '<div class="' + cls + ' fila"' + ata + '><div class="in"><div class="f-cab"><span class="m-sh">' + V.camiseta(k, c.num, { ny: 80 }) + '</span><span class="f-nm"><b>' + esc(c.shirt || c.name) + '</b><small>' + c.pos + ' · ' + esc(k.n) + (epoca ? ' · ' + esc(epoca) : c.rar === 'g' ? ' · <u>GOLD</u>' : c.rar === 's' ? ' · <u>SILVER</u>' : '') + '</small></span><span class="m-pr">' + M(precio) + '</span></div>' +
        '<div class="f-caras">' + c.acts.map((a, i) => { const d = LJ.mazo.acts[a] || { n: a, t: 'n' }; return '<span class="' + d.t + '"><em>' + (i + 1) + '</em>' + esc(d.n) + '</span>'; }).join('') + '</div>' +
        (hab.length ? '<div class="f-hab">' + hab.map((x) => '★ ' + esc(x)).join(' · ') + '</div>' : '') + '</div></div>';
    }
    if (o.mini) {
      return '<div class="' + cls + '"' + ata + '><div class="in"><span class="m-sh">' + V.camiseta(k, c.num, { ny: 80 }) + '</span><span class="m-nm"><b>' + esc(c.shirt || c.name) + '</b><small>' + c.pos + ' · ' + esc(c.club) + '</small></span><span class="m-dots">' + c.acts.map((a) => '<i class="' + ((LJ.mazo.acts[a] || {}).t || 'n') + '"></i>').join('') + '</span><span class="m-pr">' + M(precio) + '</span></div></div>';
    }
    if (o.med) {
      return '<div class="' + cls + '"' + ata + '><div class="in"><div class="c-top"><span class="c-pr"><b>' + precio + '</b><small>M</small></span><span class="c-pos">' + c.pos + '</span></div><div class="c-art">' + V.camiseta(k, c.num) + '</div><div class="c-nm' + nmCls(c) + '">' + esc(c.shirt || c.name) + '</div>' +
        '<div class="c-chips">' + c.acts.map((a) => '<i class="' + ((LJ.mazo.acts[a] || {}).t || 'n') + '">' + a + '</i>').join('') + '</div>' + (hab.length ? '<span class="c-star">★</span>' : '') + '</div></div>';
    }
    const caras = c.acts.map((a, i) => { const d = LJ.mazo.acts[a] || { n: a, t: 'n' }; return '<div class="af ' + d.t + '"><em>' + (i + 1) + '</em><b>' + (ICO_ACC[a] || '') + '</b><span>' + esc(d.n) + '</span></div>'; }).join('');
    return '<div class="' + cls + '"' + ata + '><div class="in"><div class="c-top"><span class="c-pr"><b>' + precio + '</b><small>M</small></span><span class="c-ptag"><b>' + c.pos + '</b><i>' + NOM_POS[c.pos] + '</i></span>' + V.escudo(k, c.club) + '</div>' +
      '<div class="c-art">' + V.camiseta(k, c.num) + '</div><div class="c-nm' + nmCls(c) + '">' + esc(c.shirt || c.name) + '</div><div class="c-cl">' + esc(k.n) + (epoca ? ' · <u>' + esc(epoca) + '</u>' : c.rar === 'g' ? ' · <u>GOLD</u>' : c.rar === 's' ? ' · <u>SILVER</u>' : '') + '</div>' +
      '<div class="c-sk">' + hab.map((x) => '<span>★ ' + esc(x) + '</span>').join('') + '</div><div class="c-acts">' + caras + '</div></div></div>';
  }
  function accionHTML(id, extra) {
    const c = Mo.accion(id);
    return '<div class="carta act ' + (c.tono || '') + tema() + '"><div class="in"><div class="a-tag">CARTA DE ACCIÓN</div><div class="a-ico">' + c.icono + '</div><div class="a-nm">' + esc(c.nombre) + '</div><div class="a-eff">' + esc(c.efecto) + '</div><p>' + esc(c.desc) + '</p>' + (extra ? '<div class="a-extra">' + extra + '</div>' : '') + '</div></div>';
  }
  const dorsoHTML = (o) => LJ.vis.dorso(A.E ? A.E.opciones.mazo : 'laliga', o);
  /* Dado dibujado con puntos (no depende de la fuente del dispositivo). */
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function dadoHTML(v, cls) { let p = ''; for (let i = 0; i < 9; i++) p += '<b' + (PIPS[v].includes(i) ? ' class="on"' : '') + '></b>'; return '<span class="die ' + (cls || '') + '" data-v="' + v + '">' + p + '</span>'; }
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
  const tinta = (hex) => (hex.length === 7 && lum(hex) > 0.42 ? '#10201a' : '#fff'); // número legible sobre el color de la casilla
  const estiloCas = (c) => { const k = colorCasilla(c); return '--sc:' + k + ';--sn:' + tinta(k.length === 4 ? '#' + k.slice(1).replace(/./g, '$&$&') : k); };
  /* Casillas a las que puedes llegar con la próxima tirada: en el móvil el tablero entero es demasiado pequeño para leerlas. */
  function proximas() {
    const E = A.E; const p = yo() || (E.turno && jugador(E.turno.j)); if (!p || p.casilla == null) return '';
    const dos = E.opciones.dados === 2; const N = TB.CASILLAS.length; let h = '';
    for (let d = dos ? 2 : 1; d <= (dos ? 12 : 6); d++) {
      const c = TB.CASILLAS[(p.casilla + d) % N];
      h += '<button class="prox" data-a="verCasilla" data-i="' + c.i + '" style="' + estiloCas(c) + '" aria-label="Con un ' + d + ': ' + esc(c.nombre) + '"><em>' + (dos ? d : dadoHTML(d)) + '</em><i>' + c.icono + '</i><b>' + esc(c.corto) + '</b></button>';
    }
    return '<section class="card-box prox-box"><h3>' + (p.id === A.yo ? 'Tu próxima tirada' : 'Próxima tirada de ' + esc(p.nombre)) + '</h3><div class="mut sm">' + (p.casilla ? 'Estás en la casilla ' + p.casilla + ' · ' + esc(TB.CASILLAS[p.casilla].nombre) : 'En la SALIDA') + '</div><div class="prox-l">' + h + '</div></section>';
  }
  function anillo(centro) {
    const E = A.E; const toks = {}; E.jugadores.forEach((p) => { (toks[p.casilla] = toks[p.casilla] || []).push(p); });
    const cur = E.turno ? (jugador(E.turno.j) || {}).casilla : -1; const ag = aterrizaje();
    let h = '<div class="ring th-' + esc(E.opciones.mazo) + (String(centro).indexOf('mkt-c') >= 0 ? ' mk' : '') + '">';
    TB.CASILLAS.forEach((c) => {
      const q = TB.celda(c.i);
      h += '<div class="sq t-' + c.tipo + ' conf-' + c.conf + (c.tipo === 'salida' ? ' salida' : '') + (c.i === cur ? ' now' : '') + (ag && ag.i === c.i ? ' hit' : '') + '" style="grid-column:' + (q.x + 1) + ';grid-row:' + (q.y + 1) + ';' + estiloCas(c) + '" data-a="verCasilla" data-i="' + c.i + '" role="button" tabindex="0" aria-label="Casilla ' + (c.i || 'de salida') + ': ' + esc(c.nombre) + '"><u>' + (c.tipo === 'salida' ? '' : c.i) + '</u><i>' + c.icono + '</i><em>' + esc(c.corto) + '</em><div class="toks">' +
        (toks[c.i] || []).map((p) => '<span class="tok' + (E.turno && E.turno.j === p.id ? ' on' : '') + '" style="background:' + colorDe(p) + ';color:' + (lum(colorDe(p)) > 0.6 ? '#111' : '#fff') + '">' + esc(String(p.nombre).replace(/^🤖\s*/, '').charAt(0).toUpperCase()) + '</span>').join('') + '</div></div>';
    });
    return h + '<div class="centro">' + LJ.vis.emblema(E.opciones.mazo) + '<div class="centro-in' + (ag ? ' con-ag' : '') + '">' + centro + '</div>' + (ag ? panelCasilla(ag) : '') + '</div></div>';
  }
  /* Casilla en la que acaba de caer alguien: se enseña en grande en el centro unos segundos. */
  function aterrizaje() { const g = A.aterr; return g && Date.now() >= g.desde && Date.now() < g.hasta ? g : null; }
  function panelCasilla(g) {
    const c = TB.CASILLAS[g.i]; const p = jugador(g.quien); const nuevo = !g.visto; g.visto = true;
    return '<div class="casilla-big t-' + c.tipo + (nuevo ? ' pop' : '') + '" style="' + estiloCas(c) + '"><div class="cb-who">' + (p ? '<span class="dot" style="background:' + colorDe(p) + '"></span> <b>' + esc(p.nombre) + '</b> cae en la casilla ' + (c.i || 'de SALIDA') : '') + '</div>' +
      '<div class="cb-ico">' + c.icono + '</div><div class="cb-nm">' + esc(c.nombre) + '</div><div class="cb-ds">' + esc(c.desc) + '</div></div>';
  }
  const pila = (n, etiqueta, o) => '<div class="pila' + (n ? '' : ' vacia') + '">' + (n ? dorsoHTML(o) : '<div class="carta vacio"></div>') + '<span class="pn">' + n + '</span><small>' + etiqueta + '</small></div>';
  function marcador() {
    const E = A.E;
    return '<table class="score"><tr><th></th><th>Entrenador</th><th>Dinero</th><th>' + (E.fase === 'extra' ? 'Tirada' : 'Vuelta') + '</th><th>Plantilla</th></tr>' + E.jugadores.map((p) => {
      const n = Mo.cartasDe(p).length;
      return '<tr class="' + (E.turno && E.turno.j === p.id ? 'turno' : '') + '"><td><span class="dot" style="background:' + colorDe(p) + '"></span></td><td>' + esc(p.nombre) + (p.id === A.yo ? ' (tú)' : '') + '<div class="mut sm">' + ET(p.formacion) + (p.sinFichar > 0 ? ' · ⛔ sin fichar' : '') + '</div></td><td>' + M(p.dinero) + '</td><td>' + (E.fase === 'extra' ? Mo.tiradasExtra(E, p.id) + '/2' : Math.min(p.vueltas, E.opciones.vueltas) + '/' + E.opciones.vueltas) + '</td><td>' + n + '/11+</td></tr>';
    }).join('') + '</table>';
  }
  function dadoUltimo() {
    const d = A.E.dados; if (!d.seq) return '<span class="mut">Aún no se ha tirado el dado</span>';
    return '<span class="b">' + esc(nombreDe(d.quien)) + '</span> ' + d.valores.map((v) => dadoHTML(v, 's')).join(' ') + (d.valores.length > 1 && d.motivo === 'mover' ? ' = ' + d.valores.reduce((a, b) => a + b, 0) : '');
  }
  function centroTablero(conMercado) {
    const E = A.E; const t = E.turno;
    let h = '<div class="cent-top"><div class="pilas">' + (E.pilasN || []).map((n, k) => pila(n, 'Pila ' + (k + 1))).join('') + pila(E.accionMazoN, 'Acciones', { cls: 'acc' }) + descarteTop() + '</div><span class="pill bote">🏦 Bote ' + M(E.bote) + '</span></div>';
    if (t) { const p = jugador(t.j); h += '<div class="turno-c" style="--tc:' + colorDe(p) + '"><span class="dot" style="background:' + colorDe(p) + '"></span> Turno de <b>' + esc(p.nombre) + '</b></div>'; }
    h += '<div class="c ult-dado">' + dadoUltimo() + '</div>';
    if (conMercado) h += '<div class="mkt-c">' + E.mercado.map((col) => '<div class="col">' + col.map((id) => cartaHTML(id, { mini: true })).join('') + '</div>').join('') + '</div>';
    return h;
  }
  function descarteTop() {
    const E = A.E; const n = E.descartes.length; const top = n ? E.descartes[n - 1] : null;
    return '<div class="pila descarte' + (n ? '' : ' vacia') + '">' + (top ? cartaHTML(top, { med: true }) : '<div class="carta vacio"></div>') + '<span class="pn">' + n + '</span><small>Descartes</small></div>';
  }

  /* ---------- pantallas ---------- */
  function sesionCard() {
    const Mo = LJ.mazodb; if (!Mo) return '';
    const S = Mo.estado;
    if (S.usuario) return '<div class="ses"><span class="grow">👤 <b>' + esc(S.usuario.email || 'Sesión iniciada') + '</b> · ' + (S.editor ? 'puedes editar cartas' : 'sin permiso para editar') + '</span><button class="sm" data-a="cerrarSesion">Cerrar sesión</button></div>';
    if (Mo.esInvitado()) return '<div class="ses"><span class="grow">👤 Invitado · solo puedes ver las cartas</span><button class="sm" data-a="entrarGoogle">Entrar con Google</button></div>';
    return '<div class="ses"><span class="grow"><b>¿Quién eres?</b> <span class="mut">Para jugar basta con ser invitado; la cuenta es para editar cartas.</span></span><button class="sm" data-a="entrarGoogle">Entrar con Google</button><button class="sm" data-a="soyInvitado">Continuar como invitado</button></div>';
  }
  /* ---------- mis partidas ---------- */
  /* Este dispositivo puede llevar varias a la vez. Donde es la mesa salen de lo guardado (lj_host_CODIGO); donde es jugador o segunda pantalla, de «lj_partidas». */
  const resumen = (e) => {
    const o = e.opciones || {}; const hu = e.jugadores.filter((p) => !p.bot).map((p) => String(p.nombre)); const nb = e.jugadores.length - hu.length; const vs = e.jugadores.map((p) => Math.min((p.vueltas || 0) + 1, o.vueltas));
    const et = e.fase === 'lobby' ? 'Sin empezar' : e.fase === 'fichajes' ? 'Fichajes · vuelta ' + (vs.length ? Math.min.apply(null, vs) : 1) + ' de ' + o.vueltas : e.fase === 'extra' ? 'Fichajes extra' : e.fase === 'jornadas' && e.liga ? 'Jornada ' + (e.liga.j + 1) + ' de ' + e.liga.cal.length : e.fase === 'final' ? 'Terminada' : '';
    return { quienes: hu.concat(nb ? [nb === 1 ? '1 máquina' : nb + ' máquinas'] : []).join(', '), et, mazo: o.mazo, fin: e.fase === 'final', sala: e.fase === 'lobby' };
  };
  const idxCli = () => { const x = R.LS.get('lj_partidas'); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; };
  const claveCli = (codigo) => codigo + '_' + A.cid;
  function apuntarCli(datos) { const x = idxCli(); const k = claveCli(A.codigo); x[k] = Object.assign({}, x[k], { codigo: A.codigo, cid: A.cid, rol: A.rol, nombre: A.nombre, t: Date.now() }, datos); R.LS.set('lj_partidas', x); }
  function quitarCli(codigo) { const x = idxCli(); delete x[claveCli(codigo)]; R.LS.set('lj_partidas', x); R.LS.del('lj_foto_' + claveCli(codigo)); }
  /* Última imagen pública de una partida ajena: permite consultarla después aunque su mesa esté apagada. */
  function guardarFoto() { if (A.cli && A.E && A.E.fase !== 'lobby') R.LS.set('lj_foto_' + claveCli(A.codigo), A.E); }
  const fotoDe = (codigo) => { const e = R.LS.get('lj_foto_' + claveCli(codigo)); return e && e.opciones && LJ.mazos[e.opciones.mazo] ? e : null; };
  /* Archivadas: siguen guardadas igual, pero en su propio apartado. */
  const idxArch = () => { const x = R.LS.get('lj_archivadas'); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; };
  function archivar(codigos, si) {
    const x = idxArch(); codigos.forEach((c) => { if (si) x[claveCli(c)] = Date.now(); else delete x[claveCli(c)]; }); R.LS.set('lj_archivadas', x);
    const s = R.LS.get('lj_sesion'); if (si && s && codigos.includes(s.codigo)) sesion(null); // la tele no debe reabrirla sola
  }
  function partidas() {
    const ses = R.LS.get('lj_sesion'); const l = [];
    R.Host.guardadas().forEach((s) => {
      if (s.cid && s.cid !== A.cid) return; // de otra pestaña de prueba (?cid=)
      if (s.e.fase === 'lobby' && !s.e.jugadores.length && !(ses && ses.codigo === s.e.codigo)) return; // sala abierta y abandonada sin nadie
      try { l.push(Object.assign({ codigo: s.e.codigo, rol: 'host', t: s.t || 0 }, resumen(s.e))); } catch (_) { /* guardado de una versión incompatible */ }
    });
    Object.values(idxCli()).forEach((x) => { if (x && x.cid === A.cid && x.codigo && !l.some((y) => y.codigo === x.codigo)) l.push(x); });
    if (ses && ses.rol !== 'host' && ses.codigo && !l.some((y) => y.codigo === ses.codigo)) l.push({ codigo: ses.codigo, rol: ses.rol, nombre: ses.nombre, t: 0 }); // guardada por una versión anterior
    const arch = idxArch(); l.forEach((x) => { x.arch = !!arch[claveCli(x.codigo)]; });
    return l.sort((a, b) => a.arch - b.arch || !!a.fin - !!b.fin || b.t - a.t);
  }
  const hace = (t) => { if (!t) return ''; const m = Math.floor((Date.now() - t) / 60000); return m < 2 ? 'ahora mismo' : m < 60 ? 'hace ' + m + ' min' : m < 1440 ? 'hace ' + Math.floor(m / 60) + ' h' : m < 2880 ? 'ayer' : 'hace ' + Math.floor(m / 1440) + ' días'; };
  const textoPartida = (x) => '<div class="pt-tx"><b>' + (esc(x.quienes) || 'Sala ' + esc(x.codigo)) + '</b><div class="mut sm">' + [x.et, (LJ.mazos[x.mazo] || {}).nombre, 'sala ' + x.codigo, x.rol === 'host' ? '' : x.rol === 'mesa' ? 'solo mirar' : 'juegas como ' + (x.nombre || '?'), hace(x.t)].filter(Boolean).map(esc).join(' · ') + '</div></div>';
  /* Quita partidas de este dispositivo: donde es la mesa se borran del todo; en las demás solo salen de su lista. */
  function borrarPartidas(l) {
    l.forEach((x) => { if (x.rol === 'host') R.Host.borrar(x.codigo); else quitarCli(x.codigo); });
    archivar(l.map((x) => x.codigo), false);
    const s = R.LS.get('lj_sesion'); if (s && l.some((x) => x.codigo === s.codigo)) sesion(null);
  }
  /* Hoja para archivar o borrar varias de una vez: se marcan (o todas, o las terminadas). Borrar pide confirmación. */
  function hojaOrganizar() {
    const l = partidas(); if (!l.length) return; const sel = new Set(); const antes = document.activeElement; const term = l.filter((x) => x.fin);
    const d = document.createElement('div'); d.className = 'sheet dlg'; const n = (k) => (k === 1 ? '1 partida' : k + ' partidas');
    d.innerHTML = '<div role="dialog" aria-modal="true" aria-labelledby="bv-t"><h2 id="bv-t">Organizar partidas</h2><p class="mut sm">Archivar las aparta sin perder nada; borrar las elimina.</p><div class="row"><button class="sm" id="bv-todas"></button>' + (term.length ? '<button class="sm" id="bv-term">Marcar las terminadas (' + term.length + ')</button>' : '') + '</div>' +
      '<div class="bv-l">' + l.map((x) => '<button role="checkbox" aria-checked="false" data-bv="' + esc(x.codigo) + '"><span class="bv-c" aria-hidden="true"></span>' + textoPartida(x) + (x.arch ? '<span class="pill">archivada</span>' : '') + '</button>').join('') + '</div>' +
      '<div class="row dlg-b"><button class="grow" id="bv-no">Cancelar</button><button class="grow" id="bv-arch"></button><button class="bad grow" id="bv-ok"></button></div></div>';
    const pinta = () => {
      d.querySelectorAll('[data-bv]').forEach((b) => { const on = sel.has(b.dataset.bv); b.setAttribute('aria-checked', String(on)); b.firstChild.textContent = on ? '✓' : ''; });
      $('#bv-todas').textContent = sel.size === l.length ? 'Desmarcar todas' : 'Marcar todas'; const ok = $('#bv-ok'); ok.disabled = !sel.size; ok.textContent = 'Borrar' + (sel.size ? ' (' + sel.size + ')' : '');
      const na = l.filter((x) => sel.has(x.codigo) && !x.arch).length; $('#bv-arch').disabled = !na; $('#bv-arch').textContent = 'Archivar' + (na ? ' (' + na + ')' : '');
    };
    d.cancelar = () => { d.remove(); if (antes && antes.isConnected) antes.focus({ preventScroll: true }); };
    d.addEventListener('click', (ev) => {
      if (ev.target === d) return d.cancelar(); const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.bv) { if (!sel.delete(b.dataset.bv)) sel.add(b.dataset.bv); return pinta(); }
      if (b.id === 'bv-todas') { const todas = sel.size === l.length; sel.clear(); if (!todas) l.forEach((x) => sel.add(x.codigo)); return pinta(); }
      if (b.id === 'bv-term') { sel.clear(); term.forEach((x) => sel.add(x.codigo)); return pinta(); }
      if (b.id === 'bv-no') return d.cancelar();
      if (b.id === 'bv-arch') { const c = l.filter((x) => sel.has(x.codigo) && !x.arch).map((x) => x.codigo); archivar(c, true); d.cancelar(); render(); toast(c.length === 1 ? '📥 1 partida archivada' : '📥 ' + c.length + ' partidas archivadas'); return; }
      const van = l.filter((x) => sel.has(x.codigo)); const mesa = van.filter((x) => x.rol === 'host').length; const otras = van.length - mesa;
      dialogo({ titulo: '¿Borrar ' + n(van.length) + '?', texto: [mesa ? (mesa === 1 ? 'En una' : 'En ' + mesa) + ' este dispositivo es la mesa: se borra' + (mesa === 1 ? '' : 'n') + ' para todos y no se puede' + (mesa === 1 ? '' : 'n') + ' recuperar.' : '', otras ? (otras === 1 ? 'Una solo se quita' : otras + ' solo se quitan') + ' de tu lista: sigue' + (otras === 1 ? '' : 'n') + ' en su mesa.' : ''].filter(Boolean).join(' '), ok: 'Borrar', peligro: true }).then((si) => {
        if (!si) return; borrarPartidas(van); d.cancelar(); render(); toast(van.length === 1 ? '1 partida borrada' : van.length + ' partidas borradas');
      });
    });
    $('#capas').appendChild(d); pinta(); $('#bv-todas').focus();
  }
  function listaPartidas(l, pri) {
    const act = l.filter((x) => !x.arch), arch = l.filter((x) => x.arch); if (!l.length) return '';
    const fila = (x, i) => '<li>' + textoPartida(x) +
      '<button class="' + (pri && !i ? 'pri' : '') + '" data-a="reanudar" data-c="' + esc(x.codigo) + '" aria-label="' + (x.fin ? 'Ver' : 'Seguir') + ' la partida ' + esc(x.codigo) + '">' + (x.fin ? 'Ver' : 'Seguir') + '</button><button class="ico" data-a="archivar" data-c="' + esc(x.codigo) + '" aria-label="Archivar la partida ' + esc(x.codigo) + '" title="Archivar">📥</button></li>';
    const filaA = (x) => '<li>' + textoPartida(x) + (x.sala || (x.rol !== 'host' && !fotoDe(x.codigo)) ? '' : '<button data-a="consultar" data-c="' + esc(x.codigo) + '" aria-label="Ver cómo está la partida ' + esc(x.codigo) + '">Ver</button>') +
      '<button class="ico" data-a="recuperar" data-c="' + esc(x.codigo) + '" aria-label="Recuperar la partida ' + esc(x.codigo) + '" title="Recuperar">↩️</button></li>';
    const f = act.map(fila); const N = 3;
    return '<section class="ini-seguir"><div class="pts-cab"><h2>' + (act.length === 1 ? 'Tu partida' : 'Tus partidas' + (act.length ? ' (' + act.length + ')' : '')) + '</h2><button class="sm" data-a="organizar">Organizar</button></div>' + (f.length ? '<ul class="pts">' + f.slice(0, N).join('') + '</ul>' : '') + (f.length > N ? '<details><summary>Ver ' + (f.length - N === 1 ? 'una más' : 'otras ' + (f.length - N)) + '</summary><ul class="pts">' + f.slice(N).join('') + '</ul></details>' : '') + (arch.length ? '<details><summary>📥 Archivadas (' + arch.length + ')</summary><ul class="pts">' + arch.map(filaA).join('') + '</ul></details>' : '') + '</section>';
  }
  function vInicio() {
    if (A.arrancando) return '<div class="wrap c" style="padding-top:20vh"><img class="hero-img sm" src="icon-512.png" alt="LALIGA DE DANI"><div class="espera"><span class="giro" aria-hidden="true"></span> Preparando la mesa…</div></div>';
    const hash = deHash().codigo; const pts = partidas(); const mia = pts.find((x) => x.codigo === hash);
    if (mia) { mia.arch = false; pts.splice(pts.indexOf(mia), 1); pts.unshift(mia); } // se llega con el enlace de una partida que ya se tiene
    /* Una sola acción principal (amarilla): unirse si se llega con el enlace o el QR de una sala nueva > seguir la última partida > jugar solo. */
    const princ = hash && !mia ? 'unirse' : pts.length && (mia || (!pts[0].fin && !pts[0].arch)) ? 'reanudar' : 'solo'; const pri = (k) => (princ === k ? 'pri ' : '');
    const cod = (id) => '<input id="' + id + '" class="cod" aria-label="Código de la sala" placeholder="CÓDIGO" maxlength="' + R.LARGO + '" autocomplete="off" autocapitalize="characters" value="' + esc(hash) + '">';
    const unirse = '<section class="ini-unir card-box"><h2>' + (princ === 'unirse' ? 'Unirme a la sala ' + esc(hash) : 'Unirme a una partida') + '</h2><div class="mut sm">' + (princ === 'unirse' ? 'Pon tu nombre y ya estás dentro.' : 'Escanea con la cámara el QR de la mesa o escribe su código.') + '</div><div class="row"><input id="i-nombre" class="grow" aria-label="Tu nombre" placeholder="Tu nombre" maxlength="16" value="' + esc(A.nombre) + '">' + cod('i-codigo') + '</div><button class="' + pri('unirse') + 'ancho" data-a="unirse">Unirme</button></section>';
    return '<div class="wrap inicio"><header class="hero"><img class="hero-img" src="icon-512.png" alt="LALIGA DE DANI · Andalar Soft"><p>Ficha a tu once, da tres vueltas al tablero y gana la liga.</p>' + (R.tipoPorDefecto() === 'supabase' ? '' : '<p class="mut sm">Modo de prueba: solo funciona en este navegador</p>') + '</header>' +
      '<div class="ini-acc">' + sesionCard() +
      (princ === 'unirse' ? unirse : '') + listaPartidas(pts, princ === 'reanudar') +
      '<button class="' + pri('solo') + 'ini-solo" data-a="solo"><b>Jugar contra la máquina</b><span>De 1 a 7 rivales, tú solo</span></button>' +
      '<section class="ini-crear card-box"><h2>Crear partida para varios</h2><div class="mut sm">Los demás se unen con su móvil. Si empiezas en el tuyo, la tele puede hacer de mesa después.</div><div class="row"><button data-a="crearJugar">🎮 Jugar desde aquí</button><button data-a="crear">📺 Esta pantalla es la mesa</button></div></section>' +
      (princ === 'unirse' ? '' : unirse) +
      '<div class="ini-mas"><section><h3>Ver la mesa en esta pantalla</h3><div class="row">' + cod('i-codigo2') + '<button class="grow" data-a="vermesa">Ver partida</button></div></section>' +
      '<div class="ini-links">' + (instalable() ? '<button data-a="instalar">📲 Descargar la app</button>' : '') + '<button data-a="compartirJuego">📤 Compartir el juego</button><button data-a="abrirEditor">Editor de jugadores</button><button data-a="demo">Demo de la liga</button></div></div></div></div>';
  }
  function vLobby() {
    const E = A.E; const esHost = A.rol === 'host'; const yoP = yo();
    const link = location.origin + location.pathname + '#' + E.codigo;
    const qr = yoP && !(esHost && E.varios) ? '' : qrHTML(enlaceSala()); // en la mesa, a la vista; en el móvil de un jugador está en «Compartir»
    let h = '<div class="wrap sala"><div class="sala-inv' + (qr ? ' con-qr' : '') + '">' + (qr ? '<div class="sala-qr">' + qr + '<b>Escanéame para unirte</b></div>' : '') + '<div><div class="c mut">Código de la sala</div><div class="codigo">' + esc(E.codigo) + '</div>' +
      '<div class="c mut sm">' + (qr ? 'Apunta con la cámara del móvil o la tableta. También puedes entrar' : 'Entra') + ' con este código o en <b>' + esc(link.replace(/^https?:\/\//, '')) + '</b></div><div class="row" style="justify-content:center;margin:8px 0"><button class="sm" data-a="copiarLink">📋 Copiar enlace</button><button class="sm" data-a="compartirSala">📤 ' + (qr ? 'Compartir' : 'Compartir o ver QR') + '</button>' + btnSonido() + '</div></div></div>';
    if (esHost && !yoP && !E.jugadores.length) h += '<div class="card-box"><h3>¿La partida ya está creada en un móvil?</h3><div class="row"><span class="grow mut sm">Escribe su código y esta pantalla podrá hacer de mesa.</span><input id="i-codigo3" class="cod" aria-label="Código de la partida del móvil" placeholder="CÓDIGO" maxlength="' + R.LARGO + '" autocomplete="off" autocapitalize="characters"><button data-a="traer">Traerla aquí</button></div></div>';
    if (esHost && yoP && E.varios) h += '<div class="card-box row"><span class="grow mut sm">La partida la lleva este dispositivo. Si tenéis una tele, puede hacer de mesa ahora o más tarde.</span><button class="sm" data-a="conectarTele">📺 Conectar una tele</button></div>';
    if (A.rol === 'mesa') h += avisoPantalla();
    h += '<div class="card-box"><h3>Entrenadores (' + E.jugadores.length + '/' + E.opciones.maxJugadores + ')</h3>' +
      (E.jugadores.length ? E.jugadores.map((p) => {
        const yoE = p.id === A.yo; const elegir = E.opciones.tacticas === 'elegir';
        let r = '<div class="row" style="padding:6px 0;flex-wrap:wrap"><span class="dot" style="background:' + colorDe(p) + '"></span><span class="grow b">' + esc(p.nombre) + (yoE ? ' (tú)' : '') + '</span>' + (p.id === E.hostId ? '<span class="pill">mesa</span>' : '');
        if (elegir) r += yoE ? '<select data-change="tactica" style="max-width:55%"><option value="">Sistema al azar</option>' + LJ.formaciones.paraMazo(E.opciones.mazo).map((d) => '<option value="' + d.id + '"' + (d.id === p.formacion ? ' selected' : '') + '>' + (d.leyenda ? '★ ' : '') + esc(ET(d.id)) + '</option>').join('') + '</select>' : '<span class="pill">' + (p.formacion ? esc(ET(p.formacion)) : 'sistema al azar') + '</span>';
        if (yoE) r += '<div class="row" style="width:100%;margin-top:6px;gap:8px"><span class="mut sm">Tu ficha:</span>' + Mo.COLORES.map((c, k) => { const ocupado = E.jugadores.some((q) => q.id !== p.id && q.color === k); return '<button class="swatch' + (p.color === k ? ' sel' : '') + '" ' + (ocupado ? 'disabled ' : '') + 'data-a="color" data-c="' + k + '" style="background:' + c + '" aria-label="' + (Mo.NOM_COLOR[k] || 'color ' + k) + '"></button>'; }).join('') + '<button class="sm" data-a="renombrar">✏️ Nombre</button></div>';
        return r + (elegir && yoE ? LJ.vis.placaTactica(p.formacion) : '') + '</div>';
      }).join('') : vacio('📱', 'Todavía no se ha unido nadie', qr ? 'Que escaneen el QR con la cámara' : 'Pasa el código o el enlace a los demás')) + '</div>';
    if (esHost) {
      const o = E.opciones; const mazos = Object.values(LJ.mazos);
      h += '<div class="card-box"><h3>Opciones</h3>' +
        '<label class="mut sm">Mazo (así se ve el dorso de sus cartas)</label><div class="mazos">' + mazos.map((m) => '<button class="mazo-op' + (m.id === o.mazo ? ' sel' : '') + '" data-a="optMazoBtn" data-v="' + m.id + '">' + LJ.vis.dorso(m.id) + '<b>' + esc(m.nombre) + '</b></button>').join('') + '</div>' + (o.mazo === 'leyendas' ? '<div class="mut sm c">160 futbolistas históricos y dos tácticas propias: La WM (3-2-5) y Jogo Bonito (4-2-4)</div>' : '') +
        '<div class="row" style="margin-top:10px"><span class="grow">Dados para mover la ficha</span><button class="sm' + (o.dados === 1 ? ' on' : '') + '" data-a="optDados" data-n="1">1 dado</button><button class="sm' + (o.dados === 2 ? ' on' : '') + '" data-a="optDados" data-n="2">2 dados</button></div>' +
        '<div class="row" style="margin-top:10px"><span class="grow">Rivales de la máquina 🤖</span><button class="sm" data-a="optBots" data-n="' + Math.max(0, o.bots - 1) + '"' + (o.bots <= 0 ? ' disabled' : '') + '>−</button><b id="n-bots" style="min-width:1.5em;text-align:center">' + o.bots + '</b><button class="sm" data-a="optBots" data-n="' + (o.bots + 1) + '"' + (o.bots >= 7 || E.jugadores.length >= o.maxJugadores ? ' disabled' : '') + '>+</button></div>' +
        '<div class="row" style="margin-top:10px"><span class="grow">Sistema de juego de cada entrenador</span><button class="sm' + (o.tacticas !== 'elegir' ? ' on' : '') + '" data-a="optTacticas" data-v="azar">al azar</button><button class="sm' + (o.tacticas === 'elegir' ? ' on' : '') + '" data-a="optTacticas" data-v="elegir">lo elige cada uno</button></div>' +
        '<div class="row" style="margin-top:10px"><span class="grow">Liga: rivales sin entrenador</span><button class="sm' + (o.relleno !== 'no' ? ' on' : '') + '" data-a="optRelleno" data-v="auto">completar a 4, 6 u 8</button><button class="sm' + (o.relleno === 'no' ? ' on' : '') + '" data-a="optRelleno" data-v="no">solo entrenadores</button></div>' +
        '<div class="row" style="margin-top:10px"><span class="grow">Habilidades de crack</span><button class="sm' + (o.reglasPropias ? ' on' : '') + '" data-a="optReglas">' + (o.reglasPropias ? 'Activadas' : 'Desactivadas') + '</button></div>' +
        '<details class="mut sm" style="margin-top:6px"><summary>¿Qué hace cada una?</summary>' + '<div style="margin-top:4px">Van por niveles: cuando toca, se tira el dado y actúan con los números de la carta. <b>1</b> es buena, <b>1-2</b> muy buena y <b>1-2-3</b> la mejor.</div>' + HAB_CRACK.map((x) => '<div style="margin-top:4px"><b>' + x[0] + '</b> (' + x[1] + '): ' + x[2] + '</div>').join('') + '</details>' +
        '<div class="row" style="margin-top:10px"><span class="grow">Narración de los partidos</span><button class="sm' + (narra() ? ' on' : '') + '" data-a="narrar">' + (narra() ? 'Con narración' : 'Sin narración (más rápido)') + '</button></div>' +
        '<div class="row" style="margin-top:10px"><span class="grow">Al completar las vueltas…</span><button class="sm' + (o.finVueltas === 'detener' ? ' on' : '') + '" data-a="optFin" data-v="detener">deja de jugar</button><button class="sm' + (o.finVueltas === 'seguir' ? ' on' : '') + '" data-a="optFin" data-v="seguir">sigue hasta el final</button></div></div>';
      h += '<div class="row">' + (!yoP ? '<button class="grow" data-a="jugarAqui">🎮 Jugar también desde este dispositivo</button>' : '') + '<button class="pri grow" data-a="iniciar"' + (E.jugadores.length < 2 ? ' disabled' : '') + '>▶ Empezar partida</button></div>' + (E.jugadores.length < 2 ? '<div class="mut sm c" style="margin-top:6px">Hacen falta al menos 2 entrenadores</div>' : '');
    } else h += '<div class="card-box c mazo-info">' + dorsoHTML() + '<div><div class="b">' + esc((LJ.mazos[E.opciones.mazo] || {}).nombre || '') + '</div><div class="mut sm">Este es el mazo con el que se juega</div></div></div><div class="card-box c espera"><span class="giro" aria-hidden="true"></span> Esperando a que la mesa empiece la partida…</div>';
    h += '<div class="c" style="margin-top:14px"><button class="sm" data-a="salir">Salir</button></div></div>';
    return h;
  }
  const btnSonido = () => '<button class="sm ico" data-a="mezcla" aria-label="Sonido" title="Sonido">' + icoSonido() + '</button>';
  const icoSonido = () => (LJ.audio.cfg.musica || LJ.audio.cfg.efectos || A.voz ? '🎵' : '🔇');
  function cabecera(tabs) {
    const E = A.E; const p = yo(); const t = E.turno; const tp = t ? jugador(t.j) : null;
    const col = tp ? colorDe(tp) : '#444';
    return '<div class="top" style="--tc:' + col + '"><img class="top-logo" src="icon-192.png" alt="LALIGA DE DANI"><div class="tit"><b>' + (p ? '<span class="nm">' + esc(p.nombre) + '</span><span class="din">💶 ' + M(p.dinero) + '</span>' : 'Sala ' + esc(E.codigo)) + '</b><span class="mut sm">' +
      (E.fase === 'fichajes' ? (tp ? 'Turno de ' + esc(tp.nombre) : '') : E.fase === 'extra' ? (tp ? (p ? 'Turno de ' : 'Fichajes extra · turno de ') + esc(tp.nombre) : '') : E.fase === 'jornadas' ? 'Jornada ' + (E.liga.j + 1) + ' de ' + E.liga.cal.length : E.fase === 'final' ? 'Liga terminada' : '') +
      (p ? (E.fase === 'extra' ? ' · tirada ' + Mo.tiradasExtra(E, p.id) + '/2' : E.fase === 'fichajes' ? ' · vuelta ' + Math.min(p.vueltas, E.opciones.vueltas) + '/' + E.opciones.vueltas : '') + ' · ' + ET(p.formacion) : '') + '</span></div>' +
      (!A.vivo ? '<span class="pill" style="color:var(--bad)">sin conexión con la mesa</span>' : '') +
      '<span class="pill mazo-pill extra" title="Mazo en juego">' + dorsoHTML({ cls: 'chip' }) + '<b>' + esc((LJ.mazos[E.opciones.mazo] || {}).nombre || '') + '</b></span><span class="pill extra">Sala ' + esc(E.codigo) + '</span>' + btnSonido() + '<button class="sm ico" data-a="salir" aria-label="Salir de la partida" title="Salir">⎋</button>' + tabs + '</div>';
  }
  function tabsDef() {
    const E = A.E;
    if (E.fase === 'jornadas' || E.fase === 'final') {
      const fin = E.fase === 'final';
      const t = A.yo ? [fin ? ['liga', '🏆 Liga'] : ['partido', '⚽ Partido'], fin ? ['equipo', '⚽ Mi equipo'] : ['liga', '🏆 Liga'], fin ? ['rivales', '👥 Rivales'] : ['equipo', '⚽ Mi equipo'], fin ? ['registro', '📜 Registro'] : ['rivales', '👥 Rivales']]
        : [fin ? ['liga', '🏆 Liga'] : ['mesa', '📺 Mesa'], fin ? ['rivales', '👥 Equipos'] : ['liga', '🏆 Liga'], fin ? ['registro', '📜 Registro'] : ['rivales', '👥 Equipos']];
      if (!fin) t.push(['registro', '📜 Registro']);
      if (A.yo && A.rol === 'host' && !fin) t.unshift(['mesa', '📺 Mesa']);
      return t;
    }
    const e = A.yo ? [['tablero', '🎲 Tablero'], ['mercado', '🛒 Mercado'], ['equipo', '⚽ Mi equipo'], ['rivales', '👥 Rivales'], ['registro', '📜 Registro']]
      : [['mesa', '📺 Mesa'], ['rivales', '👥 Equipos'], ['registro', '📜 Registro']];
    if (A.yo && A.rol === 'host') e.unshift(['mesa', '📺 Mesa']);
    if (E.fase === 'extra') e.splice(e.length - 1, 0, ['liga', '🏆 Liga']);
    return e;
  }
  function vJuego() {
    const E = A.E; const tabs = tabsDef();
    if (!A.tab || !tabs.some((t) => t[0] === A.tab)) A.tab = tabs[0][0];
    const filaPend = pidoFila();
    if (filaPend && !A.filaVista) { A.tab = 'mercado'; A.filaVista = true; window.scrollTo(0, 0); } else if (!filaPend) A.filaVista = false;
    let cuerpo = '';
    if (A.tab === 'mesa') cuerpo = vMesa();
    else if (A.tab === 'partido') cuerpo = '<div class="wrap">' + panelPartido() + '</div>';
    else if (A.tab === 'liga') cuerpo = vLiga();
    else if (A.tab === 'tablero') cuerpo = '<div class="wrap tab-g"><div>' + anillo(centroTablero(false)) + '</div><div>' + proximas() + '<div class="card-box">' + marcador() + '</div></div></div>';
    else if (A.tab === 'mercado') cuerpo = vMercado();
    else if (A.tab === 'equipo') cuerpo = vEquipo();
    else if (A.tab === 'rivales') cuerpo = vRivales();
    else cuerpo = vRegistro();
    document.body.classList.toggle('mesa-on', A.tab === 'mesa');
    const nav = '<nav class="tabs" aria-label="Secciones">' + tabs.map((t) => { const k = t[1].indexOf(' '); return '<button class="' + (A.tab === t[0] ? 'on' : '') + '"' + (A.tab === t[0] ? ' aria-current="page"' : '') + ' data-a="tab" data-t="' + t[0] + '"><i aria-hidden="true">' + t[1].slice(0, k) + '</i> <span>' + t[1].slice(k + 1) + '</span>' + (t[0] === 'equipo' && A.P.mano.length ? '<u class="nb" aria-label="' + A.P.mano.length + ' cartas de acción guardadas" title="Cartas de acción guardadas">🃏' + A.P.mano.length + '</u>' : '') + '</button>'; }).join('') + '</nav>';
    return cabecera(nav) + '<main class="v-' + A.tab + '">' + cuerpo + '</main>' + barra();
  }
  /* Noticias de la Mesa: sin las líneas de trámite (están en Registro) y con los fichajes y ventas destacados. */
  const TRAMITE = /^Turno (extra )?de | termina su turno$| puede fichar | recoloca a /; const TRASPASO = / ficha (a|por clausulazo a) |»: ficha a | vende a | abandona a /;
  function noticias(n) {
    return A.E.log.filter((l) => !TRAMITE.test(l.tx)).slice(-n).reverse().map((l) => {
      if (!TRASPASO.test(l.tx)) return '<div>' + esc(l.tx) + '</div>';
      const p = jugador(l.j); return '<div class="fichaje"' + (p ? ' style="--tc:' + colorDe(p) + '"' : '') + '>' + (/ vende a | abandona a /.test(l.tx) ? '💰 ' : '✍️ ') + esc(l.tx) + '</div>';
    }).join('');
  }
  /* En una pantalla que mira la partida de un móvil: su número, para reconocerla, y pedir llevar la mesa. */
  function avisoPantalla() {
    const E = A.E; if (A.rol !== 'mesa' || !A.numPant || !E.jugadores.some((p) => p.id === E.hostId)) return '';
    return '<div class="aviso row"><span class="grow">📺 Pantalla <b>' + esc(A.numPant) + '</b>. La partida la lleva el dispositivo de <b>' + esc(nombreDe(E.hostId)) + '</b>: acepta allí para que esta pantalla sea la mesa.</span><button class="sm" data-a="pedirMesa">Volver a pedirlo</button></div>';
  }
  function vMesa() { // pasar la mesa a una tele no hace falta durante la partida: al final del todo
    const pasar = A.rol === 'host' && A.yo && A.E.fase !== 'final' ? '<div class="wrap c pasar-tele"><button class="sm" data-a="conectarTele">📺 Pasar la mesa a una tele</button></div>' : '';
    return vMesaCuerpo(A.rol === 'mesa' ? avisoPantalla() : '') + pasar;
  }
  function vMesaCuerpo(av) { // `av` va en la columna lateral: el tablero tiene que caber entero
    const cerrado = !!R.LS.get('lj_marcador_cerrado'); // el bloque de entrenadores se puede contraer para ver más jugadas
    const E = A.E; const log = (n) => '<div class="card-box mesa-log"><h3>Últimas jugadas</h3><div class="log">' + noticias(n) + '</div></div>';
    const clas = '<div class="card-box"><h3>Clasificación</h3>' + tablaLiga(true) + '</div>';
    if (E.fase === 'jornadas' && E.partido) {
      const q = partesPartido(); /* lo que hay que decidir y lo que se narra, siempre a la vista; el resto, debajo */
      return '<div class="wrap"><div class="mesa mesa-p"><div>' + q.marc + q.paso + '</div><div>' + av + q.radio + clas + '</div></div>' + q.resto + '</div>';
    }
    if (E.fase === 'jornadas' || E.fase === 'final') return '<div class="wrap"><div class="mesa mesa-p"><div>' + panelPartido() + '</div><div>' + av + clas + log(6) + '</div></div></div>';
    return '<div class="wrap"><div class="mesa"><div>' + anillo(centroTablero(true)) + '</div>' +
      '<div>' + av + '<div class="card-box plega"><button class="plega-b" data-a="plegarMarcador" aria-expanded="' + !cerrado + '"><span>👥 Entrenadores</span><i aria-hidden="true">' + (cerrado ? '▼' : '▲') + '</i></button>' + (cerrado ? '' : marcador()) + '</div>' + (E.liga ? clas : '') + log(cerrado ? 24 : 12) + '</div></div></div>';
  }
  function pidoFila() { const E = A.E; const p = yo(); const t = E && E.turno; return !!(p && t && t.j === p.id && t.pendiente && t.pendiente.tipo === 'fila'); }
  /* Dinero disponible, siempre a la vista mientras se recorre el mercado. */
  const saldoHTML = (p) => (p ? '<div class="saldo"><span>Tienes</span> <b>💶 ' + M(p.dinero) + '</b></div>' : '');
  /* Las dos filas del mercado, una al lado de la otra, para elegir cuál se renueva. ata(c) = atributos del botón de la fila c. */
  const filasHTML = (ata, plano) => '<div class="mkt fila-pick">' + A.E.mercado.map((col, c) =>
    '<div class="col"><button class="pri grow" ' + ata(c) + '>🔄 Renovar fila ' + (c + 1) + '</button>' + col.map((id) => '<div>' + cartaHTML(id, { mini: true, plano }) + '</div>').join('') + '</div>').join('') + '</div>';
  function vMercado() {
    const E = A.E; const p = yo(); const posibles = p ? Mo.fichajesPosibles(E, p) : [];
    if (pidoFila()) {
      return '<div class="wrap">' + saldoHTML(p) + '<div class="aviso">🔄 <b>Cambio de fila</b>: compara las dos filas y toca la que quieres renovar (se sustituyen sus 4 cartas)</div>' + filasHTML((c) => 'data-a="fila" data-n="' + c + '"') + '</div>';
    }
    let info = '';
    if (E.turno && p && E.turno.j === p.id) {
      const pm = E.turno.permiso; const bloq = Mo.puedeFicharAhora(E, p);
      info = bloq ? '<div class="aviso">' + esc(bloq) + '</div>' : pm && pm.restantes > 0 ? '<div class="aviso">Puedes fichar ' + (pm.restantes >= 99 ? 'los que quieras' : pm.restantes) + ' ' + (pm.pos ? TB.POSNP[pm.pos] : 'futbolista(s) de cualquier demarcación') + (pm.mitad ? ' a mitad de precio' : '') + '</div>' : '<div class="mut sm">' + (E.turno.paso === 'tirar' ? 'Tira el dado para ver dónde caes' : 'Esta casilla no permite fichar') + '</div>';
    }
    return '<div class="wrap">' + saldoHTML(p) + info + '<div class="mercado">' + E.mercado.map((col, c) => '<section><h3>Fila ' + (c + 1) + ' <small class="mut">quedan ' + E.pilasN[c] + ' en la pila</small></h3><div class="cartas">' + col.map((id) => {
      const ok = posibles.includes(id); const precio = p && E.turno && E.turno.permiso ? Mo.precioFichaje(E, p, id) : Mo.carta(id).price;
      return '<div class="' + (ok ? 'ok' : '') + '">' + cartaHTML(id, { precio, fila: !mqAncha.matches }) + (p && miTurno() && E.turno.permiso ? '<div class="buy"><button class="pri sm" data-a="fichar" data-id="' + esc(id) + '"' + (ok ? '' : ' disabled') + '>Fichar ' + M(precio) + '</button></div>' + (ok || precio > p.dinero ? '<div class="queda sm' + (ok ? '' : ' no') + '">' + (ok ? 'Te quedarían ' + M(p.dinero - precio) : 'Te faltan ' + M(precio - p.dinero)) + '</div>' : '') : '') + '</div>';
    }).join('') + '</div></section>').join('') + '</div><div class="mut sm c" style="margin-top:10px">Descartes: ' + E.descartes.length + ' cartas</div></div>';
  }
  function campo(p, sel) {
    const placa = LJ.vis.placaTactica(p.formacion);
    return placa + '<div class="campo' + (placa ? ' pizarra' : '') + '">' + ['DEL', 'MED', 'DEF', 'POR'].map((pos) => {
      const ss = p.slots.filter((s) => s.pos === pos);
      return '<div class="linea" style="--n:' + Math.max(3, ss.length) + ';--k:' + ss.length + '">' + ss.map((s) => s.carta ? '<div class="slot on' + (s.cap ? ' cap' : '') + (s.id === sel ? ' now' : '') + '">' + cartaHTML(s.carta, { med: true }) + '</div>' : '<div class="slot' + (s.cap ? ' cap' : '') + (s.id === sel ? ' now' : '') + '"><b>' + pos + '</b><span class="nums">🎲 ' + s.nums.join('·') + '</span></div>').join('') + '</div>';
    }).join('') + '</div>' + (p.suplentes.length ? '<div class="mut sm" style="margin:8px 0 4px">Suplentes</div><div class="mkt s3" style="grid-template-columns:repeat(4,1fr)">' + p.suplentes.map((id) => cartaHTML(id, { med: true })).join('') + '</div>' : '');
  }
  /* Botones (o aviso) para usar una carta de acción que tengo guardada. */
  function usoAccion(id) {
    const E = A.E; if (!A.P.mano.includes(id)) return '';
    const c = Mo.accion(id); let btn = '';
    if (miTurno() && !E.turno.pendiente) {
      if (c.k === 'elim_fila') btn = '<div class="buy"><button class="sm pri" data-a="elegirFila" data-id="' + esc(id) + '">Ver las filas y elegir</button></div>';
      else if (c.k === 'elim_mercado') btn = '<div class="buy"><button class="sm pri" data-a="jugarCarta" data-id="' + esc(id) + '">Jugar</button></div>';
      else if (c.k === 'ficha_descartes') btn = '<div class="buy"><button class="sm pri" data-a="elegirDescarte" data-id="' + esc(id) + '">Elegir del descarte</button></div>';
    }
    if (c.k === 'gol90' || c.k === 'var') btn = '<div class="mut sm" style="padding:0 8px 8px">' + (c.k === 'var' ? 'Se te ofrecerá al encajar un gol que se pueda anular' : 'Se juega al terminar un partido') + '</div>';
    return btn;
  }
  function vEquipo() {
    const E = A.E; const p = yo(); if (!p) return '<div class="wrap">No juegas en esta partida</div>';
    let h = '<div class="wrap"><div class="row"><span class="pill">Sistema <b>' + ET(p.formacion) + '</b></span><span class="pill">💶 ' + M(p.dinero) + '</span><span class="pill">Valor ' + M(Mo.cartasDe(p).reduce((s, id) => s + Mo.carta(id).price, 0)) + '</span>' + (A.P.mano.length ? '<button class="sm" data-a="irCartas">🃏 Mis cartas de acción (' + A.P.mano.length + ')</button>' : '') + '</div>';
    h += '<div class="eq-g"><div>' + campo(p) + '<div class="legend" style="margin-top:6px"><span>🎲 números del dado que activan esa casilla · C = capitán (protegido del clausulazo)</span></div></div>';
    h += '<div><div class="card-box" id="mis-cartas"><h3>🃏 Mis cartas de acción <span class="pill">solo tú las ves</span></h3>';
    h += A.P.mano.length ? '<div class="mkt" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">' + A.P.mano.map((id) => {
      return '<div>' + accionHTML(id, usoAccion(id)) + '</div>';
    }).join('') + '</div>' : vacio('🃏', 'No tienes cartas guardadas', 'Las consigues al caer en una casilla de acción');
    h += '</div>';
    if (p.pendientes.length) h += '<div class="card-box"><h3>Para la próxima jornada</h3><div class="mkt" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">' + p.pendientes.map((id) => '<div>' + accionHTML(id) + '</div>').join('') + '</div></div>';
    return h + '</div></div></div>';
  }
  function vRivales() {
    const E = A.E; const pe = E.turno && E.turno.pendiente; const clau = miTurno() && pe && pe.tipo === 'clausulazo'; const mio = yo();
    const cand = clau ? Mo.candidatosClausulazo(E, mio) : [];
    return '<div class="wrap">' + (clau ? '<div class="aviso">Clausulazo: toca un futbolista que no sea capitán y págalo al doble de lo que pagó su dueño.</div>' : '') +
      '<div class="rivs">' + E.jugadores.filter((p) => p.id !== A.yo).map((p) => '<div class="card-box rival"><div class="row"><span class="dot" style="background:' + colorDe(p) + '"></span><b class="grow">' + esc(p.nombre) + '</b><span class="pill">' + ET(p.formacion) + '</span><span class="pill">💶 ' + M(p.dinero) + '</span><span class="pill">🃏 ' + p.manoN + '</span></div><div style="margin-top:8px">' + campo(p) + '</div>' +
        (p.pendientes.length ? '<div class="mut sm" style="margin-top:6px">Pendiente: ' + p.pendientes.map((id) => esc(Mo.accion(id).nombre)).join(', ') + '</div>' : '') +
        (clau ? '<div class="mkt s3" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr));margin-top:8px">' + cand.filter((c) => c.j === p.id).map((c) => '<div>' + cartaHTML(c.carta, { med: true }) + '<div class="buy"><button class="pri sm" data-a="clausulazo" data-j="' + esc(p.id) + '" data-id="' + esc(c.carta) + '">' + M(c.precio) + '</button></div></div>').join('') + '</div>' : '') + '</div>').join('') + '</div></div>';
  }
  function vRegistro() { return '<div class="wrap"><div class="log">' + A.E.log.slice().reverse().map((l) => '<div>' + esc(l.tx) + '</div>').join('') + '</div></div>'; }
  /* ---------- fase 2: liga y partidos ---------- */
  function tablaLiga(mini) {
    const L = A.E.liga; if (!L) return '';
    const ids = L.equipos.map((q) => q.id); const ord = LJ.liga.ordenar(L.tabla, ids);
    return '<table class="score liga"><tr><th>#</th><th>Equipo</th><th>PJ</th>' + (mini ? '' : '<th>G</th><th>E</th><th>P</th><th>GF</th><th>GC</th>') + '<th>DG</th><th>Pts</th></tr>' + ord.map((id, i) => {
      const t = L.tabla[id];
      return '<tr class="' + (id === A.yo ? 'turno' : '') + '"><td>' + (['🥇', '🥈', '🥉'][i] && A.E.fase === 'final' ? ['🥇', '🥈', '🥉'][i] : i + 1) + '</td><td class="eq"><span class="dot" style="background:' + colorEq(id) + '"></span> ' + esc(nombreDe(id)) + (id === A.yo ? ' (tú)' : '') + '</td><td>' + t.pj + '</td>' + (mini ? '' : '<td>' + t.g + '</td><td>' + t.e + '</td><td>' + t.p + '</td><td>' + t.gf + '</td><td>' + t.gc + '</td>') + '<td>' + (t.gf - t.gc) + '</td><td><b>' + t.pts + '</b></td></tr>';
    }).join('') + '</table>';
  }
  /* Duración en minutos u horas, para leer de un vistazo. */
  const dura = (ms) => { const m = Math.round(ms / 60000); return m < 1 ? 'menos de 1 min' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); };
  function duracionHTML() {
    const r = A.E.reloj; if (!r) return ''; const tot = r.fichajes + r.liga;
    return '<div class="card-box"><h3>⏱️ Duración</h3><dl class="cuenta">' + [['Fichajes iniciales', dura(r.fichajes)], ['Liga', dura(r.liga)], ['Total', dura(tot)]].map((x) => '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>').join('') + '</dl><div class="mut sm">Tiempo de juego, sin contar parones de más de 10 minutos.' + (r.parcial ? ' La partida ya estaba empezada: cuenta desde la actualización del juego.' : '') + '</div></div>';
  }
  /* Los mejores y los peores de la liga. */
  function statsLiga() {
    const s = Mo.estadisticas(A.E); if (!s) return '';
    const n = (k, uno, var_) => k + ' ' + (k === 1 ? uno : var_);
    const caja = (tit, l, val, vacio) => '<div class="card-box"><h3>' + tit + '</h3>' + (l.length ? '<ol class="rank">' + l.map((x) => '<li><button data-a="verCarta" data-id="' + esc(x.id) + '"><span class="rk-n"><b>' + esc(Mo.carta(x.id).name) + '</b><span class="mut sm">' + esc(nombreDe(x.eq)) + ' · ' + M(x.precio) + '</span></span><span class="rk-v">' + val(x) + '</span></button></li>').join('') + '</ol>' : '<div class="mut sm">' + vacio + '</div>') + '</div>';
    const sg = (k) => (k > 0 ? '+' : k < 0 ? '−' : '') + Math.abs(k);
    return '<h2 class="st-t">Estadísticas de la liga</h2><div class="stats">' +
      caja('🌟 Más valiosos', s.mejores, (x) => sg(x.pts) + ' pts', 'Aún no destaca nadie') + caja('⚽ Goleadores', s.goles, (x) => n(x.g, 'gol', 'goles'), 'Todavía no hay goles con autor') +
      caja('👍 Más acciones buenas', s.buenas, (x) => String(x.pos), 'Todavía no hay acciones') + caja('👎 Los peores', s.peores, (x) => sg(x.pts) + ' pts', 'Nadie está en negativo') + '</div>' +
      '<div class="mut sm st-n">Puntos: gol +3, asistencia de gol +2, acción buena +1, acción mala −1, y −2 más por roja o gol en propia puerta. Las paradas cuentan como buenas y los goles encajados, como malas.' + (s.parcial ? ' La liga ya estaba empezada: solo cuentan los partidos jugados desde la actualización del juego.' : '') + '</div>';
  }
  /* Resumen de un partido ya jugado (al pulsarlo en el calendario). */
  function hojaPartido(k) {
    const r = A.E.liga.res[k]; const pt = { l: r.l, v: r.v, marcador: { [r.l]: r.gl, [r.v]: r.gv }, goles: r.goles, exp: r.exp };
    return '<div class="c mut">Jornada ' + (r.j + 1) + '</div>' + marcadorHTML(pt) + resumenPartido(pt, true) + '<button class="pri ancho" data-a="cerrar">Cerrar</button>';
  }
  function listaJornada(k) {
    const E = A.E; const L = E.liga; const pt = E.partido;
    return L.cal[k].map((par) => {
      const l = par[0], v = par[1]; const r = L.res.find((x) => x.j === k && x.l === l && x.v === v); const en = pt && pt.l === l && pt.v === v;
      const tag = r ? ['button data-a="verPartido" data-k="' + L.res.indexOf(r) + '" title="Ver el resumen"', 'button'] : ['div', 'div'];
      return '<' + tag[0] + ' class="part' + (en ? ' now' : '') + '"><span>' + esc(nombreDe(l)) + '</span><b>' + (r ? r.gl + ' – ' + r.gv : en ? pt.marcador[l] + ' – ' + pt.marcador[v] + ' ⏱️' : 'vs') + '</b><span>' + esc(nombreDe(v)) + '</span></' + tag[1] + '>';
    }).join('');
  }
  const HAB_CRACK = [
    ['🧤 Salvador', 'porteros', 'si el balón va dentro, lo salva in extremis.'],
    ['🧱 Muralla', 'defensas', 'si el rival tira a puerta, tapa el tiro antes de que llegue al portero.'],
    ['👁️ Visión de juego', 'medios', 'si su acción sale mala, la repite.'],
    ['✨ Pase de oro', 'medios', 'si asiste a un delantero, lo deja solo: tiro a puerta directo.'],
    ['🎯 Killer', 'delanteros', 'si el portero para su tiro, marca de rechace; si su acción sale mala, la repite.'],
  ];
  const nums = (n) => (n || [1]).join(', ');
  function textoPaso(pt) {
    if (pt.paso === 'alineacion') { const f = Mo.pendientesPartido(A.E).map((x) => nombreDe(x.eq)); return '📋 ' + f.join(' y ') + (f.length > 1 ? ' preparan' : ' prepara') + ' la alineación'; }
    if (pt.paso === 'fin') { const f = Mo.pendientesPartido(A.E).map((x) => nombreDe(x.eq)); return '🏁 Final del partido' + (f.length ? ' · falta que ' + (f.length > 1 ? 'sigan ' : 'siga ') + f.join(' y ') : ''); }
    if (pt.paso === 'mas90') return "⏱️ Fin del partido: se pueden jugar cartas «GOL +90'»";
    const j = pt.jug; const nom = nombreDe(j.quien); const lin = LJ.liga.NOM_LINEA[j.linea];
    switch (j.paso) {
      case 'jugador': return '🎲 ' + nom + ' tira el dado: ¿qué futbolista de sus ' + lin + ' actúa?';
      case 'accion': return '🎲 ' + nom + ' tira el dado: acción ' + (j.carta ? 'de ' + Mo.carta(j.carta).name : 'del sistema (' + (j.slot ? 'casilla sin futbolista' : 'sin entrenador') + ')');
      case 'extra': return '🎯 ' + nom + ' tira el dado para ' + ({ pf: 'el penalti', ld: 'el libre directo', co: 'el córner' })[j.tipo];
      case 'portero': return '🧤 ' + nom + ' tira con su portero (' + (j.tipo === 'pc' ? 'penalti en contra' : 'tiro a puerta') + ')';
      case 'crack': return ({ killer: '🎯 ', vision: '👁️ ', oro: '✨ ' })[j.hab] + nom + ' tira el dado: ' + ({ killer: '¿actúa el «Killer» de ', vision: '¿actúa la «Visión de juego» de ', oro: '¿sale el «Pase de oro» de ' })[j.hab] + Mo.carta(j.carta).name + '?';
      case 'muralla': return '🧱 ' + nom + ' tira el dado: ¿tapa el tiro ' + Mo.carta(j.muralla).name + '?';
      case 'salvador': return '🧤 ¡Va dentro! ' + nom + ' tira el dado: ¿lo salva in extremis?';
      case 'var': return '📺 ' + nom + ' puede usar el VAR';
      default: return '';
    }
  }
  /* ---------- retransmisión de radio ---------- */
  const rapido = /[?&]rapido=1/.test(location.search);
  const limpiaVoz = (t) => t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/\s+/g, ' ').trim();
  const narra = () => !A.E || A.E.opciones.narracion !== false; // sin narración: dado breve, sin esperas ni radio
  const dadoMs = () => (narra() ? 3500 : 1700); // lo que dura el dado rodando + el mensaje del número
  const pausaRadio = (x) => (rapido || !narra() ? 0 : Math.max(2500, Math.min(7500, 1800 + x.tx.length * 32)));
  function hablar(x) {
    if (!A.voz || !narra() || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    try {
      const u = new SpeechSynthesisUtterance(limpiaVoz(x.tx)); u.lang = 'es-ES';
      const v = (speechSynthesis.getVoices() || []).find((w) => /^es[-_]ES/i.test(w.lang)) || (speechSynthesis.getVoices() || []).find((w) => /^es/i.test(w.lang)); if (v) u.voice = v;
      u.rate = x.t === 'gol' ? 1.18 : 1.05; u.pitch = x.t === 'gol' ? 1.3 : 1;
      speechSynthesis.speak(u);
    } catch (_) { /* sin voz */ }
  }
  const btnNarrar = () => (A.rol === 'host' ? '<button class="sm" data-a="narrar">' + (narra() ? '⏩ Quitar narración' : '📻 Poner narración') + '</button>' : '');
  function radioHTML() {
    if (!narra()) return '<div class="card-box mesa-log"><h3>Últimas jugadas</h3><div class="log">' + noticias(6) + '</div><div class="row narrar">' + btnNarrar() + '</div></div>';
    const rd = (A.E.radio || []).slice(-4); if (!rd.length) return '';
    const last = rd[rd.length - 1]; const nuevo = last.n > (A.radioVisto || 0); A.radioVisto = last.n;
    return '<div class="radio-box t-' + esc(last.t) + (nuevo ? ' nuevo' : '') + '"><div class="radio-h"><span class="live">● EN DIRECTO</span><b>📻 LALIGA Radio</b>' + (window.speechSynthesis ? '<button class="sm" data-a="voz" title="Voz del comentarista">' + (A.voz ? '🔊 Voz' : '🔇 Voz') + '</button>' : '') + '</div>' +
      '<div class="radio-now">' + (last.t === 'gol' ? '<div class="gol-big">¡GOOOOL!</div>' : '') + esc(last.tx) + '</div>' +
      rd.slice(0, -1).reverse().map((x) => '<div class="radio-prev t-' + esc(x.t) + '">' + esc(x.tx) + '</div>').join('') + (A.rol === 'host' ? '<div class="row narrar">' + btnNarrar() + '</div>' : '') + '</div>';
  }
  /* Detalle del paso de un partido: qué futbolista toca con cada número, o qué acción da cada número. */
  function carasHTML(caras) {
    return '<div class="caras">' + caras.map((a, i) => { const d = LJ.mazo.acts[a] || { n: a, t: 'n' }; return '<div class="cara ' + d.t + '"><em>' + (i + 1) + '</em><b>' + (ICO_ACC[a] || '') + '</b><span>' + esc(d.n) + '</span></div>'; }).join('') + '</div>';
  }
  /* Antes del partido: mi campo con las bajas avisadas; se toca un futbolista para cambiarlo de sitio. */
  function prepararAlineacion(pt) {
    const E = A.E; const p = yo(); if (!p || (pt.l !== p.id && pt.v !== p.id)) return '';
    const san = ((E.liga.sanc || {})[p.id] || []).filter((id) => Mo.cartasDe(p).includes(id)); const hay = (k) => p.pendientes.filter((x) => Mo.accion(x).k === k).length;
    let av = '';
    if (san.length) av += '<div class="aviso">⛔ <b>' + san.map((id) => esc(Mo.carta(id).name)).join(', ') + '</b> no puede jugar (expulsión en el partido anterior). Si es titular, entra solo el suplente más caro de su demarcación.</div>';
    if (hay('tarjeta_roja')) av += '<div class="aviso">🟥 «Tarjeta roja»: tu titular más caro se perderá este partido.</div>';
    if (hay('baja_forma')) av += '<div class="aviso">🤕 «Baja forma física»: empiezas con ' + hay('baja_forma') + ' gol(es) en contra.</div>';
    const vac = p.slots.filter((s) => !s.carta).length;
    return '<div class="prep"><div class="mut sm c" style="margin:6px 0">' + (pt.listos.includes(p.id) ? 'Ya has confirmado; puedes seguir cambiando hasta que confirme el rival.' : 'Toca un futbolista para cambiarlo de casilla o por un suplente.') + (vac ? ' Tienes ' + vac + (vac > 1 ? ' casillas vacías.' : ' casilla vacía.') : '') + '</div>' + av + campo(p) + '</div>';
  }
  /* Final del partido: quién gana, autores de los goles, expulsados y la última jugada. */
  const marcadorHTML = (pt) => '<div class="mpart-score"><span style="border-bottom:3px solid ' + colorEq(pt.l) + '">' + esc(nombreDe(pt.l)) + '</span><b>' + pt.marcador[pt.l] + '</b><i>–</i><b>' + pt.marcador[pt.v] + '</b><span style="border-bottom:3px solid ' + colorEq(pt.v) + '">' + esc(nombreDe(pt.v)) + '</span></div>';
  function resumenPartido(pt, pasado) {
    const gl = pt.marcador[pt.l], gv = pt.marcador[pt.v]; const gana = gl === gv ? null : gl > gv ? pt.l : pt.v; const may = (x) => String(x || '').replace(/^./, (c) => c.toUpperCase());
    const gol = (g) => {
      const [quien, det] = g.tipo === 'gp' ? [may(g.nm), 'en propia puerta'] : g.tipo === 'pc' ? ['Penalti', 'cometido por ' + g.nm] : g.tipo === 'baja' ? ['Gol inicial', 'carta «Baja forma física»'] : g.tipo === 'gol90' ? ["Gol +90'", 'carta de acción']
        : [may(g.nm) || 'Gol', ({ pf: 'de penalti', ld: 'de libre directo', co: 'de córner' })[g.tipo] || (g.as ? 'asistencia de ' + g.as.nm : '')];
      return '<li' + (g.anulado ? ' class="anul"' : '') + '><span aria-hidden="true">' + (g.anulado ? '📺' : '⚽') + '</span><div><b>' + esc(quien) + '</b>' + (g.anulado ? '<div class="mut sm">anulado por el VAR</div>' : det ? '<div class="mut sm">' + esc(det) + '</div>' : '') + '</div></li>';
    };
    const col = (id) => { const gs = (pt.goles || []).filter((g) => g.eq === id); const ex = (pt.exp && pt.exp[id]) || [];
      return '<div><h3><span class="dot" style="background:' + colorEq(id) + '"></span> ' + esc(nombreDe(id)) + '</h3><ul class="goles">' + (gs.map(gol).join('') || (pt.marcador[id] ? '' : '<li class="mut">Sin goles</li>')) + ex.map((c) => '<li><span aria-hidden="true">🟥</span><div><b>' + esc(Mo.carta(c).name) + '</b><div class="mut sm">expulsado, no juega el próximo partido</div></div></li>').join('') + '</ul></div>'; };
    const ult = pasado ? null : (A.E.radio || []).filter((x) => x.t !== 'fin').pop(); const sin = gl + gv > (pt.goles || []).filter((g) => !g.anulado).length;
    return '<div class="card-box fin-p"><h2 class="c">' + (gana ? '🏆 Gana ' + esc(nombreDe(gana)) : '🤝 Empate') + '</h2><div class="c mut sm">' + (gana ? '3 puntos para ' + esc(nombreDe(gana)) : '1 punto para cada uno') + '</div><div class="fin-g">' + col(pt.l) + col(pt.v) + '</div>' + (ult ? '<div class="fin-u"><span class="mut sm">Última jugada</span><div>' + esc(ult.tx) + '</div></div>' : '') + (sin ? '<div class="mut sm fin-u">Hay goles sin autor: se marcaron con una versión anterior del juego.</div>' : '') + '</div>';
  }
  function detallePaso(pt) {
    if (pt.paso === 'alineacion') return prepararAlineacion(pt);
    const j = pt.jug; if (!j || pt.paso === 'mas90') return '';
    const al = pt.al[j.eq]; const k = LJ.mazo;
    if (j.paso === 'jugador' && al) {
      const ss = al.filter((x) => x.pos === j.linea);
      return '<div class="mut sm c" style="margin:8px 0 4px">Número del dado → futbolista de ' + LJ.liga.NOM_LINEA[j.linea] + ' de ' + esc(nombreDe(j.eq)) + '</div><div class="lin-jug">' + ss.map((x) =>
        '<div class="fila-j' + (x.carta ? '' : ' vacio') + '"><span class="nums">' + x.nums.map((n) => '<i>' + n + '</i>').join('') + '</span>' + (x.carta ? cartaHTML(x.carta, { mini: true }) : '<span class="sin">Sin futbolista · valen las acciones del sistema</span>') + '</div>').join('') + '</div>';
    }
    if (j.paso === 'crack') return '<div class="act-mini" style="margin-top:8px">' + cartaHTML(j.carta, { mini: true }) + '</div><div class="mut sm c" style="margin:6px 0">Con <b>' + nums(j.nums) + '</b> ' + (j.hab === 'oro' ? 'deja solo al delantero: tiro a puerta directo. Con otro número es una asistencia normal.' : j.motivo === 'mala' ? 'repite la acción. Con otro número vale «' + esc((LJ.mazo.acts[j.cara] || {}).n || '') + '».' : 'marca de rechace. Con otro número acaba la jugada.') + '</div>';
    if (j.paso === 'muralla') return '<div class="act-mini" style="margin-top:8px">' + cartaHTML(j.muralla, { mini: true }) + '</div><div class="mut sm c" style="margin:6px 0">Con <b>' + nums(j.nums) + '</b> tapa el tiro; con otro número tiene que responder su portero.</div>';
    if (j.paso === 'portero' || j.paso === 'salvador') {
      const al2 = pt.al[j.quien]; const sl = al2 && al2.find((x) => x.pos === 'POR'); const gk = sl && sl.carta ? Mo.carta(sl.carta) : null;
      const hab = gk && gk.skill ? '<div class="mut sm c">Habilidad: <b>' + esc(gk.skill) + '</b></div>' : '';
      const cab = '<div class="mut sm c" style="margin:8px 0 4px">🧤 Portero de ' + esc(nombreDe(j.quien)) + (gk ? ': ' + esc(gk.name) : ' (sin portero: acciones del sistema)') + '</div>' + (gk ? '<div class="act-mini">' + cartaHTML(sl.carta, { mini: true }) + '</div>' : '') + hab;
      if (j.paso === 'salvador') return cab + '<div class="mut sm c" style="margin:6px 0">Con ' + (j.salva || []).join(', ') + ' lo salva in extremis; con cualquier otro número es gol.</div>';
      if (j.tipo === 'pc') { const lim = gk && /Experto en penaltis/.test(gk.skill || '') ? 3 : 2; return cab + '<div class="mut sm c" style="margin:6px 0">Penalti: lo para con <b>1' + (lim > 1 ? '–' + lim : '') + '</b>; con ' + (lim + 1) + '–6 es gol.</div>'; }
      return cab + '<div class="mut sm c" style="margin:6px 0 4px">Número del dado → acción del portero</div>' + carasHTML(gk ? gk.acts : LJ.liga.carasSin('POR', !!pt.al[j.quien]));
    }
    if (j.paso === 'extra') {
      const c0 = j.carta ? Mo.carta(j.carta) : null; const al3 = pt.al[j.eq]; let lim;
      if (j.tipo === 'pf') lim = c0 && /Lanzador de penaltis/.test(c0.skill || '') ? 2 : 3;
      else if (j.tipo === 'ld') lim = c0 && /libres directos/.test(c0.skill || '') ? 4 : 5;
      else lim = al3 && al3.some((x) => x.carta && /Remata-córners/.test(Mo.carta(x.carta).skill || '')) ? 5 : 6;
      return '<div class="mut sm c" style="margin:8px 0 4px">' + ({ pf: 'Penalti a favor', ld: 'Libre directo', co: 'Córner' })[j.tipo] + (c0 ? ' · ' + esc(c0.name) : '') + '</div>' + (c0 ? '<div class="act-mini">' + cartaHTML(j.carta, { mini: true }) + '</div>' : '') + '<div class="mut sm c" style="margin:6px 0">Es gol con <b>' + lim + (lim < 6 ? '–6' : '') + '</b>.</div>';
    }
    if (j.paso === 'accion') {
      const c = j.carta ? Mo.carta(j.carta) : null;
      return '<div class="mut sm c" style="margin:8px 0 4px">' + (c ? 'Número del dado → acción de ' + esc(c.name) : 'Acciones del sistema (casilla sin futbolista)') + '</div>' + (c ? '<div class="act-mini">' + cartaHTML(j.carta, { mini: true }) + '</div>' : '') + carasHTML(c ? c.acts : LJ.liga.carasSin(j.linea, !!pt.al[j.eq]));
    }
    return '';
  }
  function panelPartido() {
    const q = partesPartido(); if (q.fin) return q.marc + '<div class="pp"><div>' + q.paso + '</div><div><div class="card-box"><h3>Clasificación</h3>' + tablaLiga(true) + '</div></div></div>' + q.resto; return q.solo != null ? q.solo : q.marc + '<div class="pp"><div>' + q.paso + '</div><div>' + q.radio + '</div></div>' + q.resto;
  }
  function partesPartido() {
    const E = A.E; const L = E.liga; const pt = E.partido;
    if (!L) return { solo: '' };
    if (!pt) {
      if (E.fase === 'final') { const ord = LJ.liga.ordenar(L.tabla, L.equipos.map((q) => q.id)); return { solo: '<div class="card-box c campeon"><h2>🏆 ¡' + esc(nombreDe(ord[0])) + ' gana LALIGA!</h2><div class="mut">' + L.tabla[ord[0]].pts + ' puntos · diferencia de goles ' + (L.tabla[ord[0]].gf - L.tabla[ord[0]].gc) + '</div></div>' }; }
      return { solo: '<div class="card-box c espera"><span class="giro" aria-hidden="true"></span> Preparando el siguiente partido…</div>' };
    }
    const cols = [pt.l, pt.v];
    let h = '<div class="c mut">Jornada ' + (L.j + 1) + ' de ' + L.cal.length + ' · ' + (L.j < L.cal.length / 2 ? '1ª' : '2ª') + ' vuelta</div>';
    h += marcadorHTML(pt);
    h += '<div class="c mut sm">' + (pt.paso === 'fin' ? 'Final del partido' : pt.paso === 'alineacion' ? 'Antes del partido' : 'Jugada ' + Math.min(pt.ronda * 2 + pt.k + 1, 6) + ' de 6 · ' + (pt.jug ? 'línea de ' + LJ.liga.NOM_LINEA[pt.jug.linea] : 'cierre')) + '</div>';
    const marc = '<div class="marc">' + h + '</div>';
    const fin = pt.paso === 'fin'; const paso = fin ? resumenPartido(pt) : '<div class="card-box paso-box"><div class="c b">' + esc(textoPaso(pt)) + '</div>' + detallePaso(pt) + '</div>';
    h = '<details class="card-box"><summary><b>Alineaciones</b></summary>' + cols.map((id) => pt.al[id] || (pt.paso === 'alineacion' && jugador(id)) ? '<h3>' + esc(nombreDe(id)) + '</h3>' + campo({ formacion: (jugador(id) || {}).formacion, slots: pt.al[id] || jugador(id).slots, suplentes: [] }, pt.jug && pt.jug.eq === id ? pt.jug.slot : null) : '<div class="mut" style="margin:6px 0">' + esc(nombreDe(id)) + ': rival sin entrenador (mismos valores en las tres líneas)</div>').join('') + '</details>';
    h += '<div class="card-box"><h3>Jornada ' + (L.j + 1) + '</h3>' + listaJornada(L.j) + '</div>';
    return { marc, paso, fin, radio: fin ? '' : radioHTML(), resto: h };
  }
  function vLiga() {
    const E = A.E; const L = E.liga; if (!L) return '<div class="wrap mut">La liga aún no ha empezado</div>';
    return '<div class="wrap">' + (E.fase === 'final' ? panelPartido() : '') + '<div class="card-box"><h3>Clasificación</h3>' + tablaLiga(false) + '</div>' + (E.fase === 'final' ? statsLiga() + duracionHTML() : '') + '<div class="card-box"><h3>Calendario</h3><div class="mut sm">Toca un partido jugado para ver su resumen.</div>' +
      L.cal.map((jor, k) => '<details' + (k === L.j && E.fase !== 'final' ? ' open' : '') + '><summary><b>Jornada ' + (k + 1) + '</b> <span class="mut sm">' + (k < L.cal.length / 2 ? '1ª vuelta' : '2ª vuelta') + '</span></summary>' + listaJornada(k) + '</details>').join('') + '</div>' + (E.fase === 'final' ? '' : statsLiga() + duracionHTML()) + '</div>';
  }
  function barraPartido() {
    const E = A.E; const pt = E.partido; const p = yo(); if (!pt) return '';
    if (pt.paso === 'fin') { // el botón ocupa el sitio del dado: se activa un momento después para no saltarse el resumen con un toque de más
      const mio = p && Mo.pendientesPartido(E).some((x) => x.eq === p.id); const mesa = A.rol === 'host' && !p; const q = (A.finDesde || 0) - Date.now();
      if (!mio && !mesa) return '<div class="barra"><div class="msg c">' + esc(textoPaso(pt)) + '</div></div>';
      if (q > 0) { clearTimeout(A.radioT); A.radioT = setTimeout(render, q + 30); }
      const ver = A.tab === 'partido' || A.tab === 'mesa' ? '' : '<button class="grow" data-a="tab" data-t="' + (p ? 'partido' : 'mesa') + '">Ver el resumen</button>';
      return '<div class="barra mi">' + (mesa ? '<div class="msg">' + esc(textoPaso(pt)) + '</div>' : '') + ver + '<button class="pri grow" data-a="listo"' + (q > 0 ? ' disabled' : '') + ' style="font-size:1.15em">Seguir ➜</button></div>';
    }
    const msg = A.tab === 'partido' || A.tab === 'mesa' ? '' : '<div class="msg">' + esc(textoPaso(pt)) + '</div>';
    const mias = p ? Mo.pendientesPartido(E).filter((x) => x.eq === p.id) : [];
    if (!mias.length) return '<div class="barra"><div class="msg c">' + esc(textoPaso(pt)) + '</div></div>';
    const x = mias[0];
    if (x.tipo === 'alineacion') return '<div class="barra mi"><div class="msg">📋 <b>' + esc(nombreDe(pt.l)) + ' – ' + esc(nombreDe(pt.v)) + '</b>: ajusta tu alineación antes de empezar</div>' + (msg ? '<button class="grow" data-a="tab" data-t="partido">Ver mi alineación</button>' : '') + '<button class="pri grow" data-a="listo">✅ Alineación lista</button></div>';
    if (x.tipo === 'var') return '<div class="barra mi"><div class="msg">📺 Te han marcado (' + pt.marcador[pt.l] + '-' + pt.marcador[pt.v] + '). ¿Usas la carta VAR para anular el gol?</div><button class="pri grow" data-a="var" data-u="1">📺 Usar VAR</button><button class="grow" data-a="var" data-u="0">No</button></div>';
    if (x.tipo === 'mas90') {
      const cs = (A.P.mano || []).filter((id) => Mo.accion(id).k === 'gol90');
      return '<div class="barra mi"><div class="msg">⏱️ Fin del partido (' + pt.marcador[pt.l] + '-' + pt.marcador[pt.v] + '). Puedes jugar tus cartas «GOL +90\'».</div>' + cs.map((id) => '<button class="pri grow" data-a="gol90" data-id="' + esc(id) + '">⏱️ Sumar gol</button>').join('') + '<button class="grow" data-a="listo">Terminar partido ➜</button></div>';
    }
    const espera = (A.radioHasta || 0) - Date.now();
    if (espera > 0) { clearTimeout(A.radioT); A.radioT = setTimeout(render, espera + 30); return '<div class="barra mi">' + msg + '<button class="grow" disabled style="font-size:1.05em">📻 Escucha la jugada…</button></div>'; }
    return '<div class="barra mi">' + msg + '<button class="pri grow" data-a="dado" style="font-size:1.15em">🎲 Tirar el dado</button></div>';
  }
  function barra() {
    if (A.rol === 'consulta') return '<div class="barra"><div class="msg">👁 <b>Solo consulta</b>: ' + (A.E.fase === 'final' ? 'así quedó la partida' : 'así está la partida; no avanza') + '</div>' + (A.E.fase === 'final' ? '' : '<button class="grow" data-a="recuperarYSeguir">↩️ Recuperar y seguir</button>') + '<button class="pri grow" data-a="salir">Volver al inicio</button></div>';
    const E = A.E; if (E.fase === 'jornadas') return barraPartido(); if (E.fase !== 'fichajes' && E.fase !== 'extra') return '';
    const t = E.turno; const p = yo();
    if (!p || t.j !== p.id) return '<div class="barra"><div class="msg c">⏳ Turno de <b>' + esc(nombreDe(t.j)) + '</b></div></div>';
    let h = '<div class="barra mi">'; const pe = t.pendiente;
    const rob = t.paso !== 'tirar' && A.P.robada ? '<button class="grow" data-a="verRobada">🃏 Ver carta</button>' : ''; // carta de acción robada en este turno
    if (pe && pe.tipo === 'fila') h += '<div class="msg">🔄 <b>Cambio de fila</b>: elige qué fila del mercado se renueva (4 nuevos)</div><button class="pri grow" data-a="fila" data-n="0">Fila 1</button><button class="pri grow" data-a="fila" data-n="1">Fila 2</button>';
    else if (pe && pe.tipo === 'clausulazo') h += '<div class="msg">📜 <b>Clausulazo</b>: elige un futbolista rival en la pestaña Rivales</div><button class="grow" data-a="tab" data-t="rivales">Ir a Rivales</button><button class="grow" data-a="renunciar">Renunciar</button>';
    else if (pe && pe.tipo === 'deuda') { h += '<div class="msg">💸 Debes pagar <b>' + M(pe.importe) + '</b> y tienes ' + M(p.dinero) + '. Vende futbolistas a la banca (mitad de lo que pagaste).</div><button class="grow" data-a="tab" data-t="equipo">Ir a Mi equipo</button>' + rob; }
    else if (t.paso === 'tirar') h += '<button class="pri grow" data-a="tirar" style="font-size:1.15em">🎲 Tirar ' + (E.opciones.dados === 2 ? 'los dados' : 'el dado') + '</button>';
    else {
      const pm = t.permiso; const bloq = Mo.puedeFicharAhora(E, p);
      h += '<div class="msg">' + (bloq ? esc(bloq) : pm && pm.restantes > 0 ? '🛒 Puedes fichar ' + (pm.restantes >= 99 ? 'los que quieras' : pm.restantes) + ' ' + (pm.pos ? TB.POSNP[pm.pos] : '') + (pm.mitad ? ' a mitad de precio' : '') : rob ? '🃏 Has robado una carta de acción' : 'Nada más que hacer en esta casilla') + '</div>' + rob;
      const ficha = !bloq && pm && pm.restantes > 0; // mientras se pueda fichar, eso es lo principal
      if (ficha && A.tab !== 'mercado') h += '<button class="pri grow" data-a="tab" data-t="mercado">Ir al Mercado</button>';
      h += '<button class="' + (ficha ? '' : 'pri ') + 'grow" data-a="terminar">Terminar turno ➜</button>';
    }
    return h + '</div>';
  }

  /* ---------- hojas (modales) ---------- */
  function hojaCasilla(i) {
    const c = TB.CASILLAS[i];
    const N = TB.CASILLAS.length; const ir = (k, t, tx) => '<button class="ico" data-a="verCasilla" data-i="' + ((i + k + N) % N) + '" aria-label="' + tx + '">' + t + '</button>';
    return '<div class="hoja-cas t-' + c.tipo + '" style="' + estiloCas(c) + '"><div class="cb-ico">' + c.icono + '</div><h3>' + esc(c.nombre) + '</h3><p>' + esc(c.desc) + '</p><div class="mut sm">' + (i ? 'Casilla ' + i : 'Casilla de SALIDA') + (c.conf !== 'alta' ? ' · lectura del tablero: ' + c.conf : '') + '</div><div class="row" style="margin-top:10px">' + ir(-1, '◀', 'Casilla anterior') + '<button class="grow" data-a="cerrar">Cerrar</button>' + ir(1, '▶', 'Casilla siguiente') + '</div></div>';
  }
  function hojaCarta(id) {
    const E = A.E; const c = Mo.carta(id); let dueño = null;
    E.jugadores.forEach((p) => { if (Mo.cartasDe(p).includes(id)) dueño = p; });
    const enMercado = E.mercado.flat().includes(id); const p = yo(); let acc = '';
    let h = '<div>' + cartaHTML(id, { plano: true }) + '<div class="mut sm" style="margin:8px 0">' + (dueño ? 'Jugador de <b>' + esc(dueño.nombre) + '</b>' + (Mo.esCapitan(dueño, id) ? ' · es el capitán' : ' · pagó ' + M(Mo.pagadoDe(E, id))) : enMercado ? 'En el mercado' : E.descartes.includes(id) ? 'En los descartes' : '') + '</div>';
    if (p && dueño && dueño.id === p.id) {
      const act = p.slots.find((s) => s.carta === id);
      const bloq = E.turno && E.turno.pendiente && E.turno.pendiente.tipo === 'clausulazo';
      const nombreSlot = (s) => TB.POSN[s.pos] + ' · 🎲 ' + s.nums.join('·') + (s.cap ? ' · C' : '');
      h += '<div class="mut sm" style="margin:0 0 6px">Ahora: <b>' + (act ? esc(nombreSlot(act)) : 'suplente') + '</b></div>';
      const slots = p.slots.filter((s) => s.pos === c.pos && s.carta !== id);
      if (slots.length || act) h += '<div class="mut sm" style="margin:6px 0 4px">Mover dentro de mi sistema (' + TB.POSNP[c.pos] + '):</div>';
      if (bloq && (slots.length || act)) h += '<div class="aviso">No se puede recolocar mientras se resuelve un clausulazo</div>';
      else {
        slots.forEach((s) => { acc += '<button class="grow" style="flex:1 1 100%!important" data-a="colocar" data-id="' + esc(id) + '" data-slot="' + esc(s.id) + '">➜ ' + esc(nombreSlot(s)) + (s.carta ? ' (cambia con ' + esc(Mo.carta(s.carta).shirt) + ')' : ' (libre)') + '</button>'; });
        if (act) acc += '<button class="grow" style="flex:1 1 100%!important" data-a="colocar" data-id="' + esc(id) + '" data-slot="sup">➜ A suplentes</button>';
      }
      if (miTurno()) acc += '<button class="bad grow" data-a="pedirVenta" data-id="' + esc(id) + '">Vender por ' + M(Mo.pagadoDe(E, id) / 2) + '</button>';
    }
    return h + '<div class="row">' + acc + '<button class="grow" data-a="cerrar">Cerrar</button></div></div>';
  }
  /* La cuenta de la tirada: lo que se tenía, lo cobrado al pasar por SALIDA, la carta y lo que queda. */
  function cuentaRobada(r, c, p) {
    const d = r.din; if (!d || !p) return ''; const sg = (n) => (n < 0 ? '−' : '+') + M(Math.abs(n)); const pe = A.E.turno && A.E.turno.j === p.id && A.E.turno.pendiente;
    const fin = !d.debe ? [p.dinero === d.queda ? 'Te quedan' : 'Te quedaron', M(d.queda)] : pe && pe.tipo === 'deuda' ? ['Te faltan (vende futbolistas)', M(Math.max(0, pe.importe - p.dinero))] : ['Vendiste futbolistas', 'pagada'];
    return '<dl class="cuenta">' + [['Tenías', M(d.antes)]].concat(d.salida ? [['Paso por SALIDA', sg(d.salida)]] : [], [[c.nombre, sg(d.carta)], fin]).map((x) => '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>').join('') + '</dl>';
  }
  /* Carta de acción recién robada: se enseña en grande con lo que ha provocado y dónde queda. */
  function hojaRobada() {
    const r = A.P.robada; const c = Mo.accion(r.id); const p = yo();
    const guardada = A.P.mano.includes(r.id); const espera = c.k === 'baja_forma' || c.k === 'tarjeta_roja';
    const li = (r.tx || []).map((x) => '<div>' + esc(x) + '</div>').join('');
    return '<div class="robada"><h3 class="c">🃏 Has robado una carta de acción</h3>' + accionHTML(r.id, usoAccion(r.id)) + cuentaRobada(r, c, p) +
      '<div class="aviso">' + (guardada ? 'Guardada en <b>Mi equipo</b>. Solo tú la ves.' : espera ? 'Se aplicará en tu próxima jornada. La tienes en <b>Mi equipo</b>.' : (li || 'Carta ya utilizada.')) + '</div>' +
      '<div class="c">Tienes <b>💶 ' + M(p.dinero) + '</b></div><div class="row" style="margin-top:10px"><button class="pri grow" data-a="cerrar">Entendido</button></div></div>';
  }
  /* Carta «Eliminación de fila»: se ven los futbolistas de las dos filas antes de elegir. */
  function hojaFilas(idCarta) {
    if (!A.P.mano.includes(idCarta)) throw new Error('carta ya jugada');
    return '<div><h3>🔄 ¿Qué fila quieres eliminar?</h3><p class="mut sm">Sus futbolistas van a los descartes y salen 4 nuevos.</p>' + filasHTML((c) => 'data-a="jugarCarta" data-id="' + esc(idCarta) + '" data-fila="' + c + '"', true) +
      '<div class="row" style="margin-top:10px"><button class="grow" data-a="cerrar">Ahora no</button></div></div>';
  }
  function hojaDescartes(idCarta) {
    const E = A.E; const p = yo();
    return '<div><h3>♻️ Elige un futbolista de los descartes</h3>' + (E.descartes.length ? '<div class="mkt" style="grid-template-columns:repeat(2,1fr)">' + E.descartes.map((id) => '<div>' + cartaHTML(id, {}) + '<div class="buy"><button class="pri sm" data-a="jugarCarta" data-id="' + esc(idCarta) + '" data-obj="' + esc(id) + '"' + (Mo.carta(id).price > p.dinero ? ' disabled' : '') + '>Fichar ' + M(Mo.carta(id).price) + '</button></div></div>').join('') + '</div>' : vacio('♻️', 'No hay descartes todavía')) + '<div class="row" style="margin-top:10px"><button class="grow" data-a="cerrar">Cerrar</button></div></div>';
  }
  function renderHoja() {
    const cap = $('#capas'); let d = cap.querySelector('.h-juego');
    const quitar = () => { if (d) { d.remove(); if (A.focoHoja && !document.querySelector('.sheet')) enfocar(A.focoHoja); A.focoHoja = null; } };
    if (!A.hoja || !A.E) return quitar();
    let h = '';
    try {
      if (A.hoja.t === 'casilla') h = hojaCasilla(A.hoja.i); else if (A.hoja.t === 'carta') h = hojaCarta(A.hoja.id); else if (A.hoja.t === 'descartes') h = hojaDescartes(A.hoja.id); else if (A.hoja.t === 'filas') h = hojaFilas(A.hoja.id); else if (A.hoja.t === 'robada') h = hojaRobada(); else if (A.hoja.t === 'partido') h = hojaPartido(A.hoja.k);
    } catch (_) { A.hoja = null; return quitar(); }
    const firma = JSON.stringify(A.hoja) + h.replace(/cm\d+/g, ''); if (d && d.firma === firma) return; // sin cambios: no se pierde ni el foco ni el desplazamiento
    const nueva = !d; const clave = nueva ? null : claveFoco();
    if (nueva) { A.focoHoja = claveFoco(); d = document.createElement('div'); d.className = 'sheet h-juego'; d.setAttribute('data-a', 'cerrarFondo'); d.innerHTML = '<div role="dialog" aria-modal="true" tabindex="-1"></div>'; cap.appendChild(d); }
    d.firma = firma; const caja = d.firstChild; const y = caja.scrollTop; caja.innerHTML = h; caja.scrollTop = nueva ? 0 : y;
    const t = caja.querySelector('h3, .c-nm'); caja.setAttribute('aria-label', t ? t.textContent : 'Detalle');
    if (nueva || !enfocar(clave)) caja.focus({ preventScroll: true });
    tamDado();
  }

  /* ---------- foco (teclado y mando de la tele) ---------- */
  /* La pantalla se repinta entera con cada jugada: el foco se recuerda por lo que hace el control, no por el nodo. */
  function claveFoco() {
    const el = document.activeElement; if (!el || el === document.body) return null;
    if (el.id) return '#' + el.id; if (!el.dataset || !(el.dataset.a || el.dataset.change)) return null;
    const enBarra = el.closest('.barra') ? '.barra ' : '';
    return enBarra + Object.keys(el.dataset).map((k) => '[data-' + k + '="' + String(el.dataset[k]).replace(/["\\]/g, '\\$&') + '"]').join('');
  }
  function enfocar(sel) {
    if (!sel) return false; let el = null; try { el = $(sel); } catch (_) { /* selector no válido */ }
    if ((!el || el.disabled) && sel.indexOf('.barra') === 0) el = $('.barra .pri') || $('.barra button'); // la acción cambió: se pasa a la siguiente
    if (!el) return false; el.focus({ preventScroll: true }); return document.activeElement === el;
  }
  const capaActiva = () => { const c = document.querySelectorAll('.sheet'); return c.length ? c[c.length - 1] : null; };
  const alcanzables = () => Array.from((capaActiva() || document).querySelectorAll('button:not(:disabled),a[href],input,select,summary,[tabindex="0"]')).filter((e) => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0; });
  function moverFoco(dir) {
    const l = alcanzables(); if (!l.length) return; const act = document.activeElement;
    if (l.indexOf(act) < 0) { const i = capaActiva() ? l[0] : $('.barra .pri') || $('#app .pri') || l[0]; i.focus(); i.scrollIntoView({ block: 'nearest' }); return; }
    const a = act.getBoundingClientRect(); const ax = a.left + a.width / 2, ay = a.top + a.height / 2; let mejor = null, min = Infinity;
    l.forEach((e) => {
      if (e === act) return; const q = e.getBoundingClientRect(); const dx = q.left + q.width / 2 - ax, dy = q.top + q.height / 2 - ay;
      const hor = dir === 'ArrowLeft' || dir === 'ArrowRight'; const av = hor ? (dir === 'ArrowRight' ? dx : -dx) : (dir === 'ArrowDown' ? dy : -dy); if (av < 4) return;
      const lado = hor ? Math.max(0, q.top - a.bottom, a.top - q.bottom) : Math.max(0, q.left - a.right, a.left - q.right); // separación fuera del «pasillo»
      const p = av + lado * 4 + Math.abs(hor ? dy : dx) * 0.3; if (p < min) { min = p; mejor = e; }
    });
    if (mejor) { mejor.focus({ preventScroll: true }); mejor.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  function atras() { // Esc y tecla «volver» del mando
    const c = capaActiva();
    if (c && c.cancelar) c.cancelar(); else if (c && c.classList.contains('ed-sheet')) ACC.edCerrar(); else if (c) ACC.cerrar();
    else if (A.mezclaAbierta) ACC.mezcla(); else return false;
    return true;
  }
  document.addEventListener('keydown', (ev) => {
    const el = ev.target; const tag = el.tagName; const k = ev.key;
    if (k === 'Escape' || k === 'XF86Back' || k === 'GoBack' || ev.keyCode === 10009) { if (atras()) ev.preventDefault(); return; }
    if ((k === 'Enter' || k === ' ') && el.getAttribute && el.getAttribute('role') === 'button') { ev.preventDefault(); el.click(); return; }
    if (k === 'Tab' && capaActiva()) { // el tabulador no sale de la ventana abierta
      const l = alcanzables(); const i = l.indexOf(el); if (!l.length) return;
      if (i < 0 || (ev.shiftKey && i === 0) || (!ev.shiftKey && i === l.length - 1)) { ev.preventDefault(); l[ev.shiftKey ? l.length - 1 : 0].focus(); }
      return;
    }
    if (!/^Arrow/.test(k) || ev.altKey || ev.ctrlKey || ev.metaKey || tag === 'SELECT') return;
    if (tag === 'INPUT' && (el.type === 'number' || k === 'ArrowLeft' || k === 'ArrowRight')) return;
    ev.preventDefault(); moverFoco(k);
  });

  /* ---------- dado ---------- */
  /* En grande solo donde se sigue la partida (Tablero, Mesa, Partido); en el resto, o con una ficha abierta, en una esquina. */
  function tamDado() {
    const peq = !['tablero', 'mesa', 'partido'].includes(A.tab || (tabsDef()[0] || [])[0]) || !!document.querySelector('.sheet');
    document.querySelectorAll('.dado-ov').forEach((x) => x.classList.toggle('peq', peq));
  }
  function mostrarDado(d) {
    try { LJ.audio.sfx('dado'); } catch (_) { /* sin audio */ }
    document.querySelectorAll('.dado-ov').forEach((x) => x.remove()); // nunca dos dados superpuestos
    const ov = document.createElement('div'); ov.className = 'dado-ov';
    ov.innerHTML = '<div class="dd">' + d.valores.map(() => '<div class="d roll">' + dadoHTML(1, 'xl') + '</div>').join('') + '</div><div class="t">' + esc(nombreDe(d.quien)) + ' tira…</div><div class="sig"></div>';
    $('#capas').appendChild(ov); tamDado(); let n = 0;
    const iv = setInterval(() => {
      ov.querySelectorAll('.d').forEach((x) => { x.innerHTML = dadoHTML(1 + Math.floor(Math.random() * 6), 'xl'); });
      if (++n >= 6) {
        clearInterval(iv);
        ov.querySelectorAll('.d').forEach((x, i) => { x.classList.remove('roll'); x.classList.add('stop'); x.innerHTML = dadoHTML(d.valores[i], 'xl'); });
        ov.querySelector('.t').textContent = nombreDe(d.quien) + ' saca ' + d.valores.join(d.motivo === 'mover' ? ' + ' : ' y ') + (d.valores.length > 1 && d.motivo === 'mover' ? ' = ' + d.valores.reduce((a, b) => a + b, 0) : '');
        if (d.sig) { const sg = ov.querySelector('.sig'); sg.textContent = d.valores[d.valores.length - 1] + ' → ' + d.sig; sg.classList.add('on'); }
        setTimeout(() => ov.remove(), d.motivo === 'partido' && !narra() ? 950 : d.sig ? 2600 : 1700);
      }
    }, 120);
  }

  /* ---------- render ---------- */
  function render() {
    const app = $('#app'); const sitio = () => [A.enSala, A.vista, A.tab].join();
    const clave = app.contains(document.activeElement) ? claveFoco() : null; const antes = A.sitio; const escrito = {};
    app.querySelectorAll('input[id^="i-"]').forEach((i) => { escrito[i.id] = i.value; });
    const abiertos = {}; app.querySelectorAll('details').forEach((d) => { if (d.tocado) abiertos[d.textContent.slice(0, 12)] = d.open; });
    pintar();
    const ov = capaActiva();
    Object.keys(escrito).forEach((id) => { const i = document.getElementById(id); if (i && escrito[id]) i.value = escrito[id]; });
    A.sitio = sitio();
    if (antes === A.sitio) app.querySelectorAll('details').forEach((d) => { const v = abiertos[d.textContent.slice(0, 12)]; if (v != null) { d.open = v; d.tocado = true; } });
    if (clave && !ov) enfocar(clave);
    medir(); if (A.enSala && A.E) tamDado();
  }
  /* Alturas reales de la cabecera y la barra: el tablero, los avisos y la mesa se ajustan a lo que queda libre. */
  function medir() {
    const st = document.documentElement.style; const alto = (q) => { const e = $(q); return (e ? e.offsetHeight : 0) + 'px'; };
    st.setProperty('--toph', alto('.top')); st.setProperty('--barh', alto('.barra'));
  }
  function pintar() {
    if (A.congela > Date.now() && A.enSala && A.E && A.E.fase === 'jornadas') { clearTimeout(A.congT); A.congT = setTimeout(render, A.congela - Date.now() + 30); return; } // se acaba de ver el dado antes de mostrar el resultado
    const app = $('#app'); document.body.classList.toggle('en-juego', !!(A.enSala && A.E && A.E.fase !== 'lobby'));
    if (!A.enSala) { pintarMezcla(); try { LJ.audio.pista(null); } catch (_) { /* nada */ } app.innerHTML = A.vista && LJ.ui.vistas[A.vista] ? LJ.ui.vistas[A.vista]() : vInicio(); document.body.className = document.body.className.replace(/\bth-\S+/g, '').trim(); document.body.classList.remove('mesa-on'); return; }
    if (!A.E) { app.innerHTML = '<div class="wrap c" style="padding-top:20vh"><img class="hero-img sm" src="icon-512.png" alt="LALIGA DE DANI"><div class="espera"><span class="giro" aria-hidden="true"></span> Conectando con la sala ' + esc(A.codigo) + '…</div><div class="mut sm" style="margin-top:8px">' + (A.rol === 'host' ? 'Recuperando la partida guardada…' : A.red === 'error' || A.red === 'cerrado' ? '⚠️ Sin conexión con el servidor de salas; reintentando…' : A.red === 'listo' ? 'Servidor conectado. Esperando a que responda la mesa que creó la partida (debe tener la partida abierta).' : 'Conectando con el servidor…') + '</div><div style="margin-top:20px"><button data-a="salir">Cancelar</button></div></div>'; return; }
    try { Mo.activarMazo(A.E.opciones.mazo); } catch (_) { /* mazo no cargado */ }
    document.body.className = document.body.className.replace(/\bth-\S+/g, '').trim() + ' th-' + A.E.opciones.mazo;
    app.innerHTML = A.E.fase === 'lobby' ? vLobby() : vJuego();
    try { LJ.audio.pista((A.E.fase === 'lobby' ? 'lobby-' : A.E.fase === 'fichajes' ? 'juego-' : 'liga-') + (A.E.opciones.mazo === 'champions' ? 'champions' : 'laliga')); } catch (_) { /* sin audio */ }
    renderHoja(); pintarMezcla();
  }
  function pintarMezcla() {
    let m = $('#mezcla'); if (!A.enSala) { if (m) m.remove(); return; }
    if (!m) { m = document.createElement('div'); m.id = 'mezcla'; $('#capas').appendChild(m); }
    const au = LJ.audio.cfg; const sw = (k, on, ic, tx) => '<button class="mz' + (on ? ' on' : '') + '" data-a="' + k + '"><span>' + ic + ' ' + tx + '</span><b>' + (on ? 'Sí' : 'No') + '</b></button>';
    m.innerHTML = (A.mezclaAbierta ? '<div class="mz-panel"><div class="mut sm" style="margin-bottom:6px">Sonido</div>' + sw('mus', au.musica, '🎵', 'Música') + sw('fx', au.efectos, '🔊', 'Efectos') + (A.rol === 'host' && A.E ? sw('narrar', narra(), '📻', 'Narración de los partidos') : '') + (window.speechSynthesis && narra() ? sw('voz', A.voz, '🎙️', 'Voz del comentarista') : '') + '</div>' : '');
    document.querySelectorAll('[data-a="mezcla"]').forEach((x) => { x.textContent = icoSonido(); x.setAttribute('aria-expanded', String(!!A.mezclaAbierta)); });
  }
  /* Enseña una sola vez cada carta de acción robada, cuando el dado ya se ha parado. */
  function avisarRobada() {
    const r = A.P && A.P.robada; if (!r || !A.E || !A.yo) return;
    const clave = A.E.codigo + ':' + r.n; if (A.robVista === clave || R.LS.get('lj_robada') === clave || (R.LS.get('lj_robadas') || {})[A.E.codigo] === r.n) return;
    A.robVista = clave;
    clearTimeout(A.robT); A.robT = setTimeout(() => {
      if (!A.enSala || !A.E || !A.P.robada || A.E.codigo + ':' + A.P.robada.n !== clave) return;
      R.LS.set('lj_robadas', Object.assign({}, R.LS.get('lj_robadas'), { [A.E.codigo]: r.n })); // una por partida: se puede ir de una a otra
      const otros = A.E.jugadores.some((p) => !p.bot && p.id !== A.yo);
      if (A.tab === 'mesa' && otros) { toast('🃏 Has robado una carta de acción: pulsa «Ver carta»'); return; } // la mesa puede estar a la vista de todos
      A.hoja = { t: 'robada' }; renderHoja();
    }, rapido ? 0 : 2600);
  }
  function alEstado() {
    const E = A.E; if (!E) return;
    if (A.dadoVisto < 0) A.dadoVisto = E.dados.seq;
    A.frz = 0;
    if (E.dados.seq > A.dadoVisto) { A.dadoVisto = E.dados.seq; mostrarDado(E.dados); if (E.dados.motivo === 'partido' && E.fase === 'jornadas' && !rapido) { A.frz = dadoMs(); A.congela = Date.now() + A.frz; } }
    const pos = {}; E.jugadores.forEach((p) => { pos[p.id] = p.casilla; });
    if (A.posAnt && E.fase !== 'lobby') {
      const mov = E.jugadores.filter((p) => A.posAnt[p.id] != null && A.posAnt[p.id] !== p.casilla).pop();
      if (mov) {
        const desde = Date.now() + 2300; A.aterr = { i: mov.casilla, quien: mov.id, desde, hasta: desde + 6500 };
        clearTimeout(A.aterrT1); clearTimeout(A.aterrT2); A.aterrT1 = setTimeout(render, 2400); A.aterrT2 = setTimeout(() => { A.aterr = null; render(); }, 2400 + 6500);
      }
    }
    A.posAnt = pos;
    const tj = E.turno ? E.turno.j : null;
    if (tj !== A.turnoAnt) { A.turnoAnt = tj; if (tj && tj === A.yo) { toast('🎲 ¡Es tu turno!'); if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } }
    if (A.fase0 !== E.fase) { if (A.fase0 === 'lobby' || ['jornadas', 'extra', 'final'].includes(E.fase)) A.tab = null; A.fase0 = E.fase; }
    const rd = E.radio || []; if (A.radioHablado == null) A.radioHablado = rd.length ? rd[rd.length - 1].n : 0;
    rd.filter((x) => x.n > A.radioHablado).forEach((x) => { A.radioHablado = x.n; setTimeout(() => { hablar(x); try { LJ.audio.sfx({ ini: 'silbato', fin: 'silbato', gol: 'gol', parada: 'parada', roja: 'roja', tiro: 'tiro' }[x.t]); } catch (_) { /* sin audio */ } }, A.frz || 0); A.radioHasta = Math.max(A.radioHasta || 0, Date.now() + (A.frz || 0) + pausaRadio(x)); });
    const enFin = !!(E.partido && E.partido.paso === 'fin'); if (enFin && !A.enFin) { A.finDesde = Date.now() + (A.frz || 0) + (rapido ? 0 : 1500); if (A.yo && A.tab !== 'mesa') A.tab = 'partido'; } A.enFin = enFin;
    const mi = !enFin && !!A.yo && Mo.pendientesPartido(E).some((x) => x.eq === A.yo);
    if (mi && !A.miTirada) { toast(E.partido.paso === 'alineacion' ? '📋 Ajusta tu alineación: empieza tu partido' : '🎲 ¡Te toca en el partido!'); if (navigator.vibrate) navigator.vibrate([120, 60, 120]); }
    A.miTirada = mi;
    if (A.rol !== 'jugador' && 'wakeLock' in navigator && !A.wl && !A.wlProbado) { /* algunos navegadores de tele lo anuncian pero fallan: nunca debe romper la conexión */
      A.wlProbado = true;
      try { const r = navigator.wakeLock.request('screen'); if (r && r.then) r.then((w) => { A.wl = w; }).catch(() => {}); } catch (_) { /* sin wake lock */ }
    }
  }

  /* ---------- entrada/salida de sala ---------- */
  const sesion = (o) => (o ? R.LS.set('lj_sesion', o) : R.LS.del('lj_sesion'));
  function conectarHost(codigo, restaurado) {
    archivar([codigo], false); // seguir una partida la saca del archivo
    let avisado = false;
    A.codigo = codigo; A.rol = 'host'; A.enSala = true; A.E = null; A.yo = restaurado && restaurado.e.jugadores.some((p) => p.id === A.cid) ? A.cid : null;
    A.host = new R.Host(codigo, A.cid, R.tipoPorDefecto(), (h) => { if (h.cerrado) return; /* aviso tardío de una partida que ya se dejó */ A.host = h; if (h.guardada === false && !avisado) { avisado = true; toast('⚠️ No queda sitio para guardar la partida: borra alguna antigua en el inicio'); } A.E = Mo.vistaPublica(h.e); A.P = A.yo ? Mo.vistaPrivada(h.e, A.yo) : { mano: [] }; try { alEstado(); avisarRobada(); } catch (_) { /* se pinta igualmente */ } render(); }, restaurado);
    A.numPant = ''; const h = A.host; const vistas = {}; let abierta = false;
    h.alPantalla = async (x, n) => {
      const num = await LJ.cripto.numero(x); const v = vistas[num]; // un número repetido con otra clave es un impostor; la misma petición solo se atiende una vez
      if ((v && (v.x !== x || n <= v.n)) || (!v && Object.keys(vistas).length > 7)) return; if (abierta || A.host !== h) return; vistas[num] = { x, n }; abierta = true;
      const si = await dialogo({ titulo: '¿Que la pantalla ' + num + ' sea la mesa?', texto: 'Comprueba que es el número que sale en ella. Llevará la partida y tú seguirás jugando desde aquí, aunque bloquees el móvil. Si no, solo podrá mirar.', ok: 'Sí, que sea la mesa', no: 'Solo mirar' });
      abierta = false; if (!si || A.host !== h) return;
      toast('Pasando la mesa a la pantalla ' + num + '…'); if (!(await h.ceder(x)) && A.host === h) toast('La otra pantalla no responde: la partida sigue aquí');
    };
    h.alRelevo = () => {
      if (A.host !== h) return; const n = (yo() || {}).nombre || A.nombre; const juega = !!A.yo; h.cerrar(); A.host = null; const s = R.Host.restaurar(codigo); if (s && !((s.g || 0) > h.g)) R.Host.borrar(codigo); // solo su copia, no la de la mesa nueva
      if (A.wl) { try { A.wl.release().catch(() => {}); } catch (_) { /* nada */ } A.wl = null; } A.wlProbado = false; // este móvil ya se puede bloquear
      conectarCliente(codigo, juega ? n : 'Mesa', juega ? 'jugador' : 'mesa'); render(); toast('📺 La otra pantalla ya es la mesa');
    };
    sesion({ codigo, rol: 'host' });
  }
  function conectarCliente(codigo, nombre, rol) {
    archivar([codigo], false); A.numPant = '';
    A.codigo = codigo; A.rol = rol; A.enSala = true; A.E = null; A.yo = rol === 'jugador' ? A.cid : null; A.nombre = nombre;
    let ult = ''; const c = new R.Cliente(codigo, A.cid, nombre, rol, R.tipoPorDefecto(), {
      estado: (e) => { if (A.cli !== c) return; A.E = e; try { const r = resumen(e); const s = JSON.stringify(r); if (s !== ult) { ult = s; apuntarCli(r); guardarFoto(); } } catch (_) { /* la lista no es imprescindible */ } try { alEstado(); } catch (_) { /* el estado se pinta igualmente */ } render(); }, priv: (p) => { if (A.cli !== c) return; A.P = p; avisarRobada(); render(); },
      error: (m, fatal) => { if (A.cli !== c) return; toast(m); if (fatal) { quitarCli(codigo); salirSala(true); } }, red: (s) => { if (A.cli && A.cli !== c) return; A.red = s; if (!A.E) render(); }, pantalla: (num) => { if (A.cli !== c) return; A.numPant = num; if (A.E) render(); },
      cesion: (p) => { // esta pantalla pasa a llevar la partida
        if (A.cli !== c) return; c.cerrar(); A.cli = null; quitarCli(codigo); p.e.hostId = A.cid; delete p.claves[A.cid]; conectarHost(codigo, p); render(); toast('📺 Esta pantalla es ahora la mesa');
      },
      vivo: (v) => { if (A.cli === c && v !== A.vivo) { A.vivo = v; render(); } },
    }, deHash().codigo === codigo ? deHash().huella : ''); A.cli = c;
    sesion({ codigo, rol, nombre });
  }
  /* Enseña una partida guardada sin abrir su sala: no avanza, no juegan las máquinas y no se conecta con nadie. */
  function consultar(codigo) {
    const x = partidas().find((y) => y.codigo === codigo); if (!x) return; const g = x.rol === 'host' ? R.Host.restaurar(codigo) : null;
    const e = g ? Mo.vistaPublica(g.e) : fotoDe(codigo); if (!e || e.fase === 'lobby') return toast('No hay nada que ver todavía en esta partida');
    Object.assign(A, { codigo, rol: 'consulta', enSala: true, E: e, yo: null, tab: null, P: { mano: [] } }); render(); window.scrollTo(0, 0);
  }
  function salirSala(olvidar) {
    guardarFoto();
    const sinNadie = A.host && A.host.e.fase === 'lobby' && !A.host.e.jugadores.length && A.host.codigo;
    if (A.host) { A.host.cerrar(); A.host = null; } if (A.cli) { A.cli.cerrar(); A.cli = null; }
    if (sinNadie) R.Host.borrar(sinNadie); // una sala en la que no llegó a entrar nadie no se guarda
    if (olvidar || sinNadie) sesion(null);
    /* Nada de esta partida debe pasar a la siguiente: fichas, narración, dado congelado, mano y avisos en marcha. */
    [A.aterrT1, A.aterrT2, A.robT, A.congT].forEach(clearTimeout); try { speechSynthesis.cancel(); } catch (_) { /* sin voz */ }
    Object.assign(A, { posAnt: null, aterr: null, radioHablado: null, radioHasta: 0, congela: 0, frz: 0, robVista: null, P: { mano: [] }, red: '' });
    Object.assign(A, { enSala: false, rol: null, E: null, yo: null, tab: null, hoja: null, dadoVisto: -1, turnoAnt: null, fase0: null, miTirada: false, vivo: true });
    document.body.classList.remove('mesa-on'); render();
  }
  function enviar(a) {
    if (A.rol === 'host') { const r = A.host.aplicar(Object.assign({}, a, { j: A.cid })); if (!r.ok) toast(r.error); return r; }
    if (A.cli) A.cli.enviar(a);
  }

  /* ---------- eventos ---------- */
  const ACC = {
    entrarGoogle() { LJ.mazodb.entrarGoogle().catch((e) => toast('No se pudo entrar con Google: ' + e.message)); },
    soyInvitado() { LJ.mazodb.invitado(true); render(); },
    cerrarSesion() { LJ.mazodb.salir().then(() => { LJ.mazodb.invitado(false); render(); }, () => render()); },
    abrirEditor() { A.vista = 'editor'; render(); window.scrollTo(0, 0); },
    crear() { const c = R.nuevoCodigo(); conectarHost(c, null); },
    /* Crear y jugar desde el mismo dispositivo, con o sin tele. */
    crearJugar() {
      const n = (($('#i-nombre') || {}).value || A.nombre || '').trim(); if (!n) { pideNombre().then((x) => { if (x) ACC.crearJugar(); }); return; }
      guardaNombre(n); conectarHost(R.nuevoCodigo(), null); A.host.e.varios = true; const r = A.host.unirseComoJugador(n);
      if (r.ok) { A.yo = A.cid; A.P = Mo.vistaPrivada(A.host.e, A.cid); A.E = Mo.vistaPublica(A.host.e); } render(); window.scrollTo(0, 0);
    },
    conectarTele() { dialogo({ titulo: 'Conectar una tele · ' + A.E.codigo, texto: '1. En la tele abre ' + (location.host + location.pathname).replace(/\/$/, '') + '. 2. En «Ver la mesa en esta pantalla» escribe el código ' + A.E.codigo + '. 3. Aquí te saldrá un aviso para que sea la mesa: acéptalo.', ok: 'Entendido', no: 'Cerrar' }); },
    pedirMesa() { if (A.cli) { A.cli.pedirMesa(); toast('Pedido: acéptalo en el otro dispositivo'); } },
    traer() {
      const c = ($('#i-codigo3').value || '').trim().toUpperCase(); if (c.length !== R.LARGO) return toast('El código tiene ' + R.LARGO + ' letras'); if (c === A.codigo) return toast('Ese es el código de esta sala');
      salirSala(true); conectarCliente(c, 'Mesa', 'mesa'); render();
    },
    unirse() {
      const n = ($('#i-nombre').value || '').trim(); const c = ($('#i-codigo').value || '').trim().toUpperCase();
      if (!n) return toast('Escribe tu nombre'); if (c.length !== R.LARGO) return toast('El código tiene ' + R.LARGO + ' letras');
      A.nombre = n; R.LS.set('lj_nombre', n); conectarCliente(c, n, 'jugador'); render();
    },
    vermesa() { const c = ($('#i-codigo2').value || '').trim().toUpperCase(); if (c.length !== R.LARGO) return toast('El código tiene ' + R.LARGO + ' letras'); conectarCliente(c, 'Mesa', 'mesa'); render(); },
    reanudar(d) {
      const s = d && d.c ? partidas().find((x) => x.codigo === d.c) : R.LS.get('lj_sesion'); if (!s) return;
      if (s.fin && s.rol !== 'host' && fotoDe(s.codigo)) return consultar(s.codigo); // terminada: no hace falta que su mesa esté abierta
      if (s.rol === 'host') { const r = R.Host.restaurar(s.codigo); if (r) conectarHost(s.codigo, r); else { toast('No se encuentra la partida guardada'); sesion(null); render(); } }
      else { conectarCliente(s.codigo, s.nombre || A.nombre || 'Entrenador', s.rol); render(); }
    },
    organizar() { hojaOrganizar(); },
    archivar(d) { archivar([d.c], true); render(); toast('📥 Archivada: la tienes en «Archivadas»'); },
    recuperar(d) { archivar([d.c], false); render(); toast('Vuelve a estar en «Tus partidas»'); },
    consultar(d) { consultar(d.c); },
    recuperarYSeguir() { const c = A.codigo; salirSala(false); ACC.reanudar({ c }); },
    salir() { if (A.rol === 'consulta') return salirSala(false); dialogo({ titulo: '¿Salir de la partida?', texto: A.rol === 'host' ? 'Se queda en pausa y guardada en «Tus partidas», para seguirla cuando quieras.' : 'La tendrás en «Tus partidas» para volver cuando quieras.', ok: 'Salir' }).then((si) => { if (si) salirSala(A.rol !== 'host'); }); },
    pedirVenta(d) {
      const p = yo(); if (!p) return; const c = Mo.carta(d.id);
      dialogo({ titulo: '¿Vender a ' + c.name + '?', texto: 'La banca te paga ' + M(Mo.pagadoDe(A.E, d.id) / 2) + '. No se puede deshacer.', ok: 'Vender', peligro: true }).then((si) => { if (si) ACC.vender(d); });
    },
    copiarLink() { copiar(enlaceSala()); },
    compartirSala() { compartir('Invitar a la partida', 'Escanea el QR con la cámara o abre este enlace para entrar en la sala ' + A.E.codigo + '.', '⚽ Únete a mi partida de LALIGA, sala ' + A.E.codigo + ':', enlaceSala()); },
    instalar() {
      const av = avisoInst; if (!av) return pasosInstalar(); avisoInst = null; // cada aviso del navegador sirve una sola vez
      Promise.resolve().then(() => av.prompt()).catch(pasosInstalar);
    },
    compartirJuego() { compartir('Compartir el juego', 'Escanea el QR o abre esta dirección en cualquier navegador, sin instalar nada.', '⚽ Juega a LALIGA, el juego digital:', enlaceJuego()); },
    color(d) { enviar({ t: 'color', c: +d.c }); },
    renombrar() { pideNombre().then((n) => { if (n) enviar({ t: 'nombre', nombre: n }); }); },
    optTacticas(d) { enviar({ t: 'opciones', opciones: { tacticas: d.v } }); },
    solo() {
      const n = (($('#i-nombre') || {}).value || A.nombre || '').trim(); if (!n) { pideNombre().then((x) => { if (x) ACC.solo(); }); return; }
      guardaNombre(n);
      conectarHost(R.nuevoCodigo(), null);
      const r = A.host.unirseComoJugador(n);
      if (r.ok) { A.yo = A.cid; A.P = Mo.vistaPrivada(A.host.e, A.cid); const r2 = A.host.aplicar({ t: 'bots', j: A.cid, n: 3 }); if (!r2.ok) toast(r2.error); }
      render();
    },
    demo() {
      conectarHost(R.nuevoCodigo(), null);
      const r = A.host.unirseComoJugador(A.nombre || 'Tú');
      if (r.ok) {
        A.yo = A.cid; A.P = Mo.vistaPrivada(A.host.e, A.cid);
        A.host.aplicar({ t: 'bots', j: A.cid, n: 3 }); A.host.e.demo = A.cid;
        const r2 = A.host.aplicar({ t: 'iniciar', j: A.cid }); if (!r2.ok) toast(r2.error);
      }
      render();
    },
    narrar() { A.radioHasta = 0; try { speechSynthesis.cancel(); } catch (_) { /* sin voz */ } enviar({ t: 'opciones', opciones: { narracion: !narra() } }); render(); },
    voz() {
      A.voz = !A.voz; R.LS.set('lj_voz', A.voz);
      if (A.voz) { try { speechSynthesis.cancel(); } catch (_) { /* nada */ } hablar({ tx: 'Radio conectada. Que ruede el balón.', t: 'n' }); }
      else { try { speechSynthesis.cancel(); } catch (_) { /* nada */ } }
      render(); pintarMezcla();
    },
    mezcla() { A.mezclaAbierta = !A.mezclaAbierta; pintarMezcla(); },
    mus() { LJ.audio.ajustar('musica', !LJ.audio.cfg.musica); pintarMezcla(); },
    fx() { LJ.audio.ajustar('efectos', !LJ.audio.cfg.efectos); LJ.audio.sfx('click'); pintarMezcla(); },
    optBots(d) { const r = enviar({ t: 'bots', n: +d.n }); if (r && !r.ok) toast(r.error); },
    tactica(d, el) { enviar({ t: 'tactica', id: el.value }); },
    optMazoBtn(d) { enviar({ t: 'opciones', opciones: { mazo: d.v } }); },
    optMazo(d, el) { enviar({ t: 'opciones', opciones: { mazo: el.value } }); },
    optDados(d) { enviar({ t: 'opciones', opciones: { dados: +d.n } }); },
    optReglas() { enviar({ t: 'opciones', opciones: { reglasPropias: !A.E.opciones.reglasPropias } }); },
    optFin(d) { enviar({ t: 'opciones', opciones: { finVueltas: d.v } }); },
    jugarAqui() { pideNombre().then((n) => { if (!n || !A.host) return; const r = A.host.unirseComoJugador(n); if (r.ok) { A.yo = A.cid; A.P = Mo.vistaPrivada(A.host.e, A.cid); render(); } else toast(r.error); }); },
    iniciar() { enviar({ t: 'iniciar' }); },
    tab(d) { A.tab = d.t; render(); window.scrollTo(0, 0); },
    tirar() { enviar({ t: 'tirar' }); },
    dado() { if (A.congela > Date.now()) return; enviar({ t: 'dado' }); },
    var(d) { enviar({ t: 'var', usar: d.u === '1' }); },
    gol90(d) { enviar({ t: 'jugar_gol90', carta: d.id }); },
    listo() { enviar({ t: 'listo' }); },
    optRelleno(d) { enviar({ t: 'opciones', opciones: { relleno: d.v } }); },
    terminar() { enviar({ t: 'terminar' }); },
    fichar(d) { const r = enviar({ t: 'fichar', carta: d.id }); if (!r || r.ok) A.hoja = null; },
    vender(d) { enviar({ t: 'vender', carta: d.id }); A.hoja = null; render(); },
    colocar(d) { enviar({ t: 'colocar', carta: d.id, slot: d.slot }); A.hoja = null; render(); },
    clausulazo(d) { enviar({ t: 'clausulazo', objetivo: d.j, carta: d.id }); },
    renunciar() { enviar({ t: 'renunciar' }); },
    fila(d) { enviar({ t: 'elegir_fila', fila: +d.n }); },
    jugarCarta(d) { const a = { t: 'jugar_carta', carta: d.id }; if (d.fila != null) a.fila = +d.fila; if (d.obj) a.objetivo = d.obj; const r = enviar(a); if (!r || r.ok) { A.hoja = null; render(); } },
    elegirFila(d) { A.hoja = { t: 'filas', id: d.id }; renderHoja(); },
    elegirDescarte(d) { A.hoja = { t: 'descartes', id: d.id }; renderHoja(); },
    verPartido(d) { A.hoja = { t: 'partido', k: +d.k }; renderHoja(); },
    verCarta(d) { A.hoja = { t: 'carta', id: d.id }; renderHoja(); },
    verCasilla(d) { A.hoja = { t: 'casilla', i: +d.i }; renderHoja(); },
    verRobada() { A.hoja = { t: 'robada' }; renderHoja(); },
    plegarMarcador() { if (R.LS.get('lj_marcador_cerrado')) R.LS.del('lj_marcador_cerrado'); else R.LS.set('lj_marcador_cerrado', 1); render(); },
    irCartas() { const x = $('#mis-cartas'); if (x) x.scrollIntoView({ block: 'center' }); },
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
  document.addEventListener('click', (ev) => { const m = ev.target.closest && ev.target.closest('summary'); if (m) m.parentElement.tocado = true; });
  window.addEventListener('resize', medir);
  (mqAncha.addEventListener ? mqAncha.addEventListener.bind(mqAncha, 'change') : mqAncha.addListener.bind(mqAncha))(() => { if (A.enSala) render(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) guardarFoto(); else if (A.cli) A.cli.hola(); });
  window.addEventListener('hashchange', () => { if (!A.enSala) render(); });

  /* Acceso directo de la tele (?tele): entra en la Mesa sin pasar por el inicio. Sigue la partida que llevaba esta pantalla
   * si no ha terminado; si no hay ninguna, abre una sala nueva; si la última terminó pero hay otras a medias, enseña el inicio para elegir. Con un enlace de sala, o si este dispositivo iba en la partida de otro, manda el inicio. */
  const modoTele = /[?&]tele(?:[=&]|$)/.test(location.search);
  function entrarTele() {
    A.arrancando = false; if (A.enSala) return;
    const s = R.LS.get('lj_sesion'); if (s && s.rol !== 'host') return render();
    const g = s && R.Host.restaurar(s.codigo);
    if (g && g.e.fase !== 'final') conectarHost(s.codigo, g); else if (partidas().some((x) => x.rol === 'host' && !x.fin && !x.arch)) render(); else ACC.crear();
  }

  LJ.ui = { A, render, ACC, cartaHTML, esc, toast, dialogo, vacio, vistas: {} };
  A.arrancando = modoTele && !deHash().codigo;
  render();
  /* Cartas al día desde la BBDD: si algo ha cambiado y no hay partida en pantalla, se recargan los mazos. */
  if (LJ.mazodb) LJ.mazodb.iniciar().then((S) => { if (S.usuario && !A.enSala && !A.vista) render(); });
  const cartas = !LJ.mazodb ? Promise.resolve() : LJ.mazodb.refrescar().then((r) => { if (r.ok && r.cambios && !A.enSala) { (G.LJ_MAZOS || []).forEach(Mo.cargarMazo); render(); } });
  /* La tele espera a las cartas al día (4 s como mucho) antes de abrir la sala. */
  if (A.arrancando) Promise.race([cartas, new Promise((f) => setTimeout(f, 4000))]).then(entrarTele, entrarTele);
})(typeof globalThis !== 'undefined' ? globalThis : this);
