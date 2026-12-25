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
    const retro = !!club.r; // camiseta de época: cuello con cordones, tela con textura y sin mangas de contraste
    const clar = lum(p) > 0.6; const nc = clar ? (lum(s) < 0.55 ? s : '#14213d') : '#fff'; const ns = clar ? '#fff' : '#0008';
    let rayas = '';
    if (club.k === 'v') for (let x = 29; x < 91; x += 16) rayas += '<rect x="' + x + '" y="0" width="8" height="110" fill="' + s + '"/>';
    else rayas = '<path d="M9 25 L1 54 L23 60 L29 46 L29 30Z M111 25 L119 54 L97 60 L91 46 L91 30Z" fill="' + s + '" opacity=".9"/>';
if (retro && club.k !== 'v') rayas = '<path d="M1 54 L23 60 L26 53 L4 45Z M119 54 L97 60 L94 53 L116 45Z M29 97H91V104H29Z" fill="' + s + '"/>';
    const tela = retro ? '<path d="M44 0 L38 110 M76 0 L82 110" stroke="#0002" stroke-width="3" fill="none"/>' : '';
    const cuello = retro ? '<path d="M34 8 L47 6 L60 22 L73 6 L86 8 L76 26 L60 23 L44 26Z" fill="' + s + '" stroke="#0005" stroke-width="1.2"/><path d="M60 23V39" stroke="#0007" stroke-width="2"/><path d="M55 27l10 4M65 27l-10 4M55 33l10 4M65 33l-10 4" stroke="#f3e6c8" stroke-width="1.7"/>'
      : '<path d="M34 8 Q60 26 86 8" fill="none" stroke="' + s + '" stroke-width="5"/>';
    return '<svg class="shirt" viewBox="0 0 120 110" aria-hidden="true"><defs><clipPath id="' + id + '"><path d="' + body + '"/></clipPath></defs>' +
      '<path d="' + body + '" fill="' + p + '"/><g clip-path="url(#' + id + ')">' + rayas + '<path d="M0 0H120V12Q60 34 0 12Z" fill="#fff" opacity=".06"/>' + tela + '</g>' + cuello +
      '<path d="' + body + '" fill="none" stroke="#0007" stroke-width="2"/>' +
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

  /* Leyendas: balón de cuero con costuras, corona de laurel y rayos de cartel antiguo (dibujo propio). */
  function balonCuero(cx, cy, r) {
    const id = 'bl' + (++uid);
    return '<defs><radialGradient id="' + id + '" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#d9924c"/><stop offset=".55" stop-color="#9a5423"/><stop offset="1" stop-color="#4c230d"/></radialGradient></defs><g transform="translate(' + cx + ' ' + cy + ') scale(' + r / 20 + ')"><circle r="20" fill="url(#' + id + ')" stroke="#33170a" stroke-width="1"/>' +
      '<g fill="none" stroke="#3d1b0b" stroke-width="1.1"><path d="M-18.6 -7.2Q0 -11.5 18.6 -7.2M-18.6 7.2Q0 11.5 18.6 7.2"/><path d="M-7 -18.7Q-9.5 -13 -8.5 -9.2M7 -18.7Q9.5 -13 8.5 -9.2M-7 18.7Q-9.5 13 -8.5 9.2M7 18.7Q9.5 13 8.5 9.2M-10.5 -8.7Q-12.5 0 -10.5 8.7M10.5 -8.7Q12.5 0 10.5 8.7"/><path d="M-6 0H6" stroke-width="1.6"/></g>' +
      '<path d="M-5 -2.4V2.4M-2.5 -2.4V2.4M0 -2.4V2.4M2.5 -2.4V2.4M5 -2.4V2.4" stroke="#f0dcb4" stroke-width="1.1" stroke-linecap="round"/></g>';
  }
  function laurel(cx, cy, r, col) {
    let s = ''; for (const lado of [-1, 1]) for (let i = 0; i < 9; i++) {
      const a = (100 + i * 17) * Math.PI / 180; const x = cx + lado * -r * Math.cos(a), y = cy + r * Math.sin(a); const g = lado * (100 + i * 17 - 205);
      [1, -1].forEach((d) => { s += '<ellipse cx="' + (r * 0.13).toFixed(2) + '" rx="' + (r * 0.15).toFixed(2) + '" ry="' + (r * 0.055).toFixed(2) + '" transform="translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ') rotate(' + (-90 - g + d * 32).toFixed(1) + ')"/>'; });
    }
    return '<g fill="' + (col || '#d9ae4f') + '">' + s + '</g>';
  }
  function rayos(cx, cy, R, n, col, op) { let d = ''; for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n, b = a + Math.PI / n; d += 'M' + cx + ' ' + cy + 'L' + (cx + R * Math.cos(a)).toFixed(1) + ' ' + (cy + R * Math.sin(a)).toFixed(1) + 'L' + (cx + R * Math.cos(b)).toFixed(1) + ' ' + (cy + R * Math.sin(b)).toFixed(1) + 'Z'; } return '<path d="' + d + '" fill="' + col + '" opacity="' + op + '"/>'; }
  /* Placa de una táctica de leyenda: pizarra con el dibujo a tiza, su nombre y su historia. */
  function placaTactica(id) {
    const F = LJ.formaciones; const d = F && F.porId(id); if (!d || !d.leyenda) return '';
    const Y = { DEL: 13, MED: 33, DEF: 52 }; const pt = {}; let puntos = '';
    ['DEL', 'MED', 'DEF'].forEach((l) => { const n = d[l].length; pt[l] = d[l].map((nums, k) => {
      const x = 50 + (k - (n - 1) / 2) * (n > 3 ? 84 / (n - 1) : n === 3 ? 32 : 34); const y = Y[l] + (l === 'DEL' && n === 5 && k % 2 ? 6 : 0);
      puntos += '<circle cx="' + x.toFixed(1) + '" cy="' + y + '" r="4" fill="' + (nums.includes('C') ? '#e9bd55' : '#f4ecd8') + '" stroke="#1d2a22" stroke-width="1"/>' + (nums.includes('C') ? '<text x="' + x.toFixed(1) + '" y="' + (y + 2) + '" font-size="5.6" font-weight="900" text-anchor="middle" fill="#2a1a08">C</text>' : ''); return x.toFixed(1) + ' ' + y; }); });
    const unir = d.id === 'la-wm' ? 'M' + pt.DEL.join('L') + 'M' + [pt.DEF[0], pt.MED[0], pt.DEF[1], pt.MED[1], pt.DEF[2]].join('L') : 'M' + pt.DEL.join('L') + 'M' + pt.MED.join('L') + 'M' + pt.DEF.join('L') + 'M' + pt.DEF[0] + 'L' + pt.DEL[0] + 'M' + pt.DEF[3] + 'L' + pt.DEL[3];
    return '<div class="placa"><svg class="pl-piz" viewBox="0 0 100 74" aria-hidden="true"><rect x="1" y="1" width="98" height="72" rx="3" fill="#24382d" stroke="#8a5a2b" stroke-width="2"/><g fill="none" stroke="#f4ecd8" stroke-width=".6" opacity=".4"><path d="M4 42H96M34 71V62H66V71M34 3V8H66V3"/><circle cx="50" cy="42" r="8"/></g>' +
      '<path d="' + unir + '" fill="none" stroke="#f4ecd8" stroke-width="1.3" stroke-dasharray="3 1.6" stroke-linejoin="round" opacity=".85"/>' + puntos + '<circle cx="50" cy="66" r="4" fill="#d98a4a" stroke="#1d2a22"/></svg>' +
      '<div class="pl-tx"><small>★ Táctica de leyenda</small><b>' + esc(d.nombre) + ' <i>' + esc(d.esq) + '</i></b><span>' + esc(d.historia) + '</span></div></div>';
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
    } else if (tema === 'leyendas') { // cartel de estadio antiguo: cuero, rayos y laurel
      m = '<svg class="d-bg" viewBox="0 0 60 84" preserveAspectRatio="none" aria-hidden="true">' + rayos(30, 37, 70, 20, '#d9ae4f', .16) + '<g fill="none" stroke="#d9ae4f"><rect x="3" y="3" width="54" height="78" rx="2" stroke-width=".9"/><rect x="4.8" y="4.8" width="50.4" height="74.4" rx="1.4" stroke-width=".35"/></g>' +
        laurel(30, 34, 18) + balonCuero(30, 34, 11.5) + '<g text-anchor="middle" font-family="Rockwell,Roboto Slab,Georgia,serif" font-weight="900"><text x="30" y="66" font-size="8.4" textLength="46" lengthAdjust="spacingAndGlyphs" fill="#f3e2b8">LEYENDAS</text><text x="30" y="73" font-size="3.6" letter-spacing=".8" fill="#d9ae4f">DEL FÚTBOL</text></g></svg>';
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
    if (mazo === 'leyendas') {
      return '<div class="emb emb-leyendas"><svg class="emb-campo" viewBox="0 0 100 70" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + rayos(50, 32, 90, 28, '#7a4a1e', .13) +
        '<g fill="none" stroke="#6b421d" stroke-width=".5" opacity=".55"><rect x="3" y="3" width="94" height="64"/><path d="M50 3V67M3 20H15V50H3M97 20H85V50H97"/><circle cx="50" cy="35" r="24"/></g></svg><svg class="emb-ley" viewBox="0 0 100 70" aria-hidden="true">' + laurel(50, 29, 20, '#8a5f1d') + balonCuero(50, 29, 13) +
        '<g text-anchor="middle" font-family="Rockwell,Roboto Slab,Georgia,serif" font-weight="900"><text x="50" y="61" font-size="10" textLength="58" lengthAdjust="spacingAndGlyphs" fill="#5a2413">LEYENDAS</text><text x="50" y="66.5" font-size="3.6" letter-spacing="1.4" fill="#7a4a1e">DEL FÚTBOL</text></g></svg></div>';
    }
    return '<div class="emb emb-laliga"><svg class="emb-campo" viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true"><rect x="3" y="3" width="94" height="64" rx="1" fill="none" stroke="#ffffff55" stroke-width=".6"/><line x1="50" y1="3" x2="50" y2="67" stroke="#ffffff55" stroke-width=".6"/><circle cx="50" cy="35" r="11" fill="none" stroke="#ffffff55" stroke-width=".6"/><rect x="3" y="20" width="12" height="30" fill="none" stroke="#ffffff55" stroke-width=".6"/><rect x="85" y="20" width="12" height="30" fill="none" stroke="#ffffff55" stroke-width=".6"/></svg>' +
      '<img class="emb-logo" src="' + (icono || 'icon-512.png') + '" alt="LALIGA DE DANI"></div>';
  }

  LJ.vis = { camiseta, escudo, dorso, emblema, anilloEstrellas, placaTactica, lum, esc };
  if (typeof module !== 'undefined') module.exports = LJ.vis;
})(typeof globalThis !== 'undefined' ? globalThis : this);
