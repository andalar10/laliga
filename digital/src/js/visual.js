/* Piezas visuales en SVG/HTML (sin imágenes externas): camisetas, escudos, cartas, dorsos y emblemas del centro del tablero.
 * Cada mazo (laliga, champions…) tiene su propia identidad: el dorso y el centro del tablero cambian según el mazo activo. */
(function (G) {
  'use strict';
  const LJ = (G.LJ = G.LJ || {});
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lum = (hex) => { const n = parseInt(String(hex).slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
  let uid = 0;

  /* Camiseta del club: k = 's' lisa con cuello y mangas del color secundario, 'v' rayas verticales. */
  function camiseta(club, num, o) {
    o = o || {}; const p = club.p || '#555', s = club.s || '#fff'; const id = 'cm' + (++uid);
    const body = 'M34 8 L9 25 L1 54 L23 60 L29 46 L29 104 L91 104 L91 46 L97 60 L119 54 L111 25 L86 8 Q60 26 34 8Z';
    const clar = lum(p) > 0.6; const nc = clar ? (lum(s) < 0.55 ? s : '#14213d') : '#fff'; const ns = clar ? '#fff' : '#0008';
    let rayas = '';
    if (club.k === 'v') for (let x = 29; x < 91; x += 16) rayas += '<rect x="' + x + '" y="0" width="8" height="110" fill="' + s + '"/>';
    else rayas = '<path d="M9 25 L1 54 L23 60 L29 46 L29 30Z M111 25 L119 54 L97 60 L91 46 L91 30Z" fill="' + s + '" opacity=".9"/>';
    return '<svg class="shirt" viewBox="0 0 120 110" aria-hidden="true"><defs><clipPath id="' + id + '"><path d="' + body + '"/></clipPath></defs>' +
      '<path d="' + body + '" fill="' + p + '"/><g clip-path="url(#' + id + ')">' + rayas + '<path d="M0 0H120V12Q60 34 0 12Z" fill="#fff" opacity=".06"/></g>' +
      '<path d="M34 8 Q60 26 86 8" fill="none" stroke="' + s + '" stroke-width="5"/><path d="' + body + '" fill="none" stroke="#0007" stroke-width="2"/>' +
      (num != null ? '<text x="60" y="' + (o.ny || 78) + '" text-anchor="middle" font-family="Arial Black,Impact,system-ui,sans-serif" font-weight="900" font-size="' + (String(num).length > 1 ? 40 : 46) + '" fill="' + nc + '" stroke="' + ns + '" stroke-width="2" paint-order="stroke">' + esc(num) + '</text>' : '') + '</svg>';
  }
  /* Escudo sencillo con los colores del club y sus siglas. */
  function escudo(club, cod) {
    const p = club.p || '#555', s = club.s || '#fff'; const t = lum(p) > 0.6 ? '#111' : '#fff';
    return '<svg class="crest" viewBox="0 0 30 36" aria-hidden="true"><path d="M2 3 H28 V18 Q28 30 15 34 Q2 30 2 18Z" fill="' + p + '" stroke="' + s + '" stroke-width="2.4"/><path d="M2 12 H28" stroke="' + s + '" stroke-width="2" opacity=".7"/>' +
      '<text x="15" y="25" text-anchor="middle" font-family="Arial Black,system-ui,sans-serif" font-weight="900" font-size="9" fill="' + t + '">' + esc(String(cod || '').slice(0, 3)) + '</text></svg>';
  }
  /* Estrellas (anillo de la Champions) */
  function estrella(cx, cy, R, r) { let pts = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const q = i % 2 ? r : R; pts += (cx + q * Math.cos(a)).toFixed(1) + ',' + (cy + q * Math.sin(a)).toFixed(1) + ' '; } return '<polygon points="' + pts + '"/>'; }
  function anilloEstrellas(w, h, rx, ry, n, R) {
    let s = ''; for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n - Math.PI / 2; s += estrella(w / 2 + rx * Math.cos(a), h / 2 + ry * Math.sin(a), R, R * 0.42); }
    return '<svg class="estrellas" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid meet" fill="#fff" aria-hidden="true">' + s + '</svg>';
  }

  /* Dorso de carta, distinto por mazo. */
  function dorso(mazo, o) {
    o = o || {}; const tema = mazo || 'laliga';
    let m;
    if (o.cls === 'acc') {
      m = '<svg class="d-bg" viewBox="0 0 60 84" preserveAspectRatio="none" aria-hidden="true"><rect width="60" height="84" fill="#10131c"/><polygon points="0,0 60,0 0,40" fill="#d4a017" opacity=".35"/><polygon points="60,84 0,84 60,44" fill="#d4a017" opacity=".35"/><rect x="4" y="4" width="52" height="76" rx="3" fill="none" stroke="#f2c14e" stroke-width=".8" opacity=".8"/></svg><div class="d-ico">🃏</div><div class="d-logo">ACCIÓN</div><div class="d-line"></div>';
    } else if (tema === 'champions') {
      m = '<svg class="d-bg" viewBox="0 0 60 84" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,0 60,0 0,38" fill="#2a5bff" opacity=".55"/><polygon points="60,84 0,84 60,46" fill="#2a5bff" opacity=".55"/><polygon points="0,0 26,0 0,17" fill="#fff" opacity=".13"/><polygon points="60,84 34,84 60,67" fill="#fff" opacity=".13"/><circle cx="30" cy="42" r="26" fill="none" stroke="#9db9ff" stroke-width=".5" stroke-dasharray="2 2" opacity=".6"/></svg>' +
        anilloEstrellas(60, 84, 22, 31, 12, 2.7) + '<div class="d-ico">🏆</div><div class="d-logo">CHAMPIONS<small>26-27</small></div><div class="d-line"></div>';
    } else if (tema === 'original') { // verde césped con el rótulo a lo largo, para distinguirla de LaLiga (roja) y Champions (azul)
      let siega = ''; for (let y = 0; y < 84; y += 14) siega += '<rect y="' + y + '" width="60" height="7" fill="#fff" opacity=".07"/>';
      const rotulo = (x, tam, largo, txt, col) => '<text transform="translate(' + x + ' 42) rotate(90)" text-anchor="middle" font-family="Arial Black,Roboto,system-ui,sans-serif" font-weight="900" font-size="' + tam + '" textLength="' + largo + '" lengthAdjust="spacingAndGlyphs" fill="' + col + '">' + txt + '</text>';
      m = '<svg class="d-bg" viewBox="0 0 60 84" preserveAspectRatio="none" aria-hidden="true">' + siega +
        '<g fill="none" stroke="#fff" stroke-width=".7" opacity=".5"><rect x="3.5" y="3.5" width="53" height="77" rx="2"/><path d="M3.5 42H56.5"/><circle cx="30" cy="42" r="13"/><path d="M17 3.5V13H43V3.5M17 80.5V71H43V80.5"/></g>' +
        '<rect x="19" y="6" width="22" height="72" rx="3" fill="#0d5c2b"/>' + rotulo(27.2, 11, 66, 'FUTBOLISTAS', '#fff') + rotulo(22, 4, 44, 'ORIGINAL · 26-27', '#d8f7a8') + '</svg>';
    } else {
      m = '<svg class="d-bg" viewBox="0 0 60 84" preserveAspectRatio="none" aria-hidden="true"><polygon points="-5,60 40,-5 62,-5 62,8 8,84 -5,84" fill="#e8112d" opacity=".9"/><polygon points="22,84 62,28 62,50 40,84" fill="#e8112d" opacity=".75"/><polygon points="-5,30 22,-5 34,-5 -5,48" fill="#fff" opacity=".1"/><circle cx="30" cy="40" r="25" fill="none" stroke="#f2c14e" stroke-width=".7" opacity=".7"/><circle cx="30" cy="40" r="21" fill="none" stroke="#fff" stroke-width=".3" stroke-dasharray="1.5 1.5" opacity=".5"/></svg>' +
        '<div class="d-ico">⚽</div><div class="d-logo">LALIGA<small>EL JUEGO · 26-27</small></div><div class="d-line"></div>';
    }
    return '<div class="carta dorso th-' + esc(tema) + (o.cls ? ' ' + o.cls : '') + '"' + (o.attr ? ' ' + o.attr : '') + '><div class="in">' + m + '</div></div>';
  }

  /* Centro del tablero: pintado de fondo (campo con logo en LaLiga, noche europea con estrellas en la Champions). */
  function emblema(mazo, icono) {
    if (mazo === 'champions') {
      return '<div class="emb emb-champions">' + anilloEstrellas(100, 70, 40, 27, 18, 2.6) + '<div class="emb-ball">🏆</div><div class="emb-txt">CHAMPIONS<small>26-27</small></div></div>';
    }
    return '<div class="emb emb-laliga"><svg class="emb-campo" viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true"><rect x="3" y="3" width="94" height="64" rx="1" fill="none" stroke="#ffffff55" stroke-width=".6"/><line x1="50" y1="3" x2="50" y2="67" stroke="#ffffff55" stroke-width=".6"/><circle cx="50" cy="35" r="11" fill="none" stroke="#ffffff55" stroke-width=".6"/><rect x="3" y="20" width="12" height="30" fill="none" stroke="#ffffff55" stroke-width=".6"/><rect x="85" y="20" width="12" height="30" fill="none" stroke="#ffffff55" stroke-width=".6"/></svg>' +
      '<img class="emb-logo" src="' + (icono || 'icon-512.png') + '" alt="LALIGA DE DANI"></div>';
  }

  LJ.vis = { camiseta, escudo, dorso, emblema, anilloEstrellas, lum, esc };
  if (typeof module !== 'undefined') module.exports = LJ.vis;
})(typeof globalThis !== 'undefined' ? globalThis : this);
