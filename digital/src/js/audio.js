/* Audio del juego: música de fondo, efectos y mezclador (todo se puede silenciar).
 * La música y los efectos se sintetizan aquí (composiciones originales, sin ficheros). Con audioFicheros: true en config.js y un fichero
 * audio/default-laliga.mp3 / default-champions.mp3 (sala y partidos de cada mazo) y audio/fase1.mp3 (fase 1, todos los mazos); si no cargan, suena la versión sintetizada.
 * Pistas: lobby-laliga, lobby-champions, juego-laliga, juego-champions, liga-laliga, liga-champions. */
(function (G) {
  'use strict';
  const LJ = G.LJ = G.LJ || {};
  const ls = { g(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } }, s(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* sin almacenamiento */ } } };
  const cfg = { musica: ls.g('lj_mus', true), efectos: ls.g('lj_fx', true) };
  let ctx = null, mus = null, fx = null, actual = null, parar = null, el = null, pedida = null;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function iniciar() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = G.AudioContext || G.webkitAudioContext; if (!AC) return null;
    try { ctx = new AC(); mus = ctx.createGain(); mus.gain.value = 0.32; mus.connect(ctx.destination); fx = ctx.createGain(); fx.gain.value = 0.7; fx.connect(ctx.destination); } catch (_) { ctx = null; }
    return ctx;
  }
  function ruido(dur) { const n = Math.floor(ctx.sampleRate * dur); const b = ctx.createBuffer(1, n, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; }
  function nota(dest, t, f, dur, tipo, vol, ataque) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (ataque || 0.02)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  function golpe(dest, t, f0, f1, dur, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  function soplo(dest, t, dur, vol, fc, q, tipo) {
    const s = ctx.createBufferSource(); s.buffer = ruido(dur + 0.1); const f = ctx.createBiquadFilter(); f.type = tipo || 'bandpass'; f.frequency.value = fc; f.Q.value = q || 1;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.1);
  }

  /* ---------- pistas sintetizadas ---------- */
  const A_ = [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]]; // La menor · Fa · Do · Sol
  const D_ = [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]]; // Re menor · Si♭ · Sol menor · La
  const SPEC = {
    'lobby-laliga': { bpm: 126, ac: A_, arp: 'sawtooth', bajo: 1, kick: 1, hat: 1, vol: 1 },
    'lobby-champions': { bpm: 70, ac: D_, pad: 1, timp: 1, coro: 1, vol: 1 },
    'juego-laliga': { bpm: 98, ac: A_, arp: 'triangle', bajo: 1, hat: 1, vol: 0.6 },
    'juego-champions': { bpm: 64, ac: D_, pad: 1, arp: 'sine', vol: 0.6 },
    'liga-laliga': { bpm: 90, ac: A_, pad: 1, multitud: 1, vol: 0.5 },
    'liga-champions': { bpm: 60, ac: D_, pad: 1, multitud: 1, timp: 1, vol: 0.5 },
  };
  function sintetizar(spec) {
    const paso = 30 / spec.bpm; let i = 0; let t0 = ctx.currentTime + 0.1; const salida = ctx.createGain(); salida.gain.value = spec.vol; salida.connect(mus); let multitud = null;
    if (spec.multitud) { const s = ctx.createBufferSource(); s.buffer = ruido(4); s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.6; const g = ctx.createGain(); g.gain.value = 0.28; const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 0.15; lg.gain.value = 0.1; l.connect(lg); lg.connect(g.gain); l.start(); s.connect(f); f.connect(g); g.connect(salida); s.start(); multitud = [s, l]; }
    function programa(n) {
      const t = t0 + n * paso; const bar = Math.floor(n / 8); const ch = spec.ac[bar % spec.ac.length]; const pos = n % 8;
      if (spec.kick && pos % 2 === 0) golpe(salida, t, 140, 45, 0.18, 0.9);
      if (spec.hat && pos % 2 === 1) soplo(salida, t, 0.05, 0.25, 7000, 1, 'highpass');
      if (spec.bajo && pos % 2 === 0) nota(salida, t, mtof(ch[0] - 24), paso * 1.8, 'sawtooth', 0.22, 0.01);
      if (spec.arp) { const k = [0, 1, 2, 1, 2, 1, 0, 1][pos]; nota(salida, t, mtof(ch[k % 3] + (pos > 3 ? 12 : 0)), paso * 1.4, spec.arp, spec.arp === 'sawtooth' ? 0.13 : 0.18, 0.01); }
      if (spec.pad && pos === 0) ch.forEach((m) => { nota(salida, t, mtof(m), paso * 8, 'triangle', 0.16, 1.2); nota(salida, t, mtof(m) * 1.004, paso * 8, 'sine', 0.12, 1.2); });
      if (spec.coro && pos === 0) ch.forEach((m) => nota(salida, t, mtof(m + 12), paso * 8, 'sine', 0.09, 2));
      if (spec.timp && pos === 0) { golpe(salida, t, 95, 50, 0.7, 0.9); if (bar % 2) golpe(salida, t + paso * 6, 95, 50, 0.5, 0.5); }
    }
    const iv = setInterval(() => { while (t0 + i * paso < ctx.currentTime + 0.8) programa(i++); }, 250);
    return () => { clearInterval(iv); try { salida.gain.cancelScheduledValues(ctx.currentTime); salida.gain.setValueAtTime(salida.gain.value, ctx.currentTime); salida.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.6); } catch (_) { /* nada */ } setTimeout(() => { try { salida.disconnect(); if (multitud) { multitud[0].stop(); multitud[1].stop(); } } catch (_) { /* nada */ } }, 800); };
  }
  /* Fase 1: «Funked Up» (Joth, CC0), bucle exacto de 32 compases a 116 ppm. Va por Web Audio y no por <audio> porque así
   * el bucle no tiene corte y el volumen bajo también se respeta en iPhone (allí <audio>.volume no hace nada). */
  const F1 = { url: 'audio/fase1.mp3', dur: 32 * 4 * 60 / 116, vol: 0.27 };
  let f1buf = null;
  function cargarFase1() {
    if (!f1buf) {
      f1buf = fetch(F1.url).then((r) => { if (!r.ok) throw new Error('audio ' + r.status); return r.arrayBuffer(); }).then((d) => new Promise((ok, mal) => { ctx.decodeAudioData(d, ok, mal); }));
      f1buf.catch(() => { f1buf = null; }); // si falla, se reintenta la próxima vez
    }
    return f1buf;
  }
  function sonarFase1(nombre) {
    let vivo = true, s = null, g = null;
    parar = () => { vivo = false; if (!s) return; const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.5); s.stop(t + 0.6); };
    cargarFase1().then((b) => {
      if (!vivo) return; // se cambió de pista o se silenció mientras cargaba
      const ini = b.duration > F1.dur + 0.01 ? 1105 / 44100 : 0; // navegadores que no recortan el relleno del MP3
      s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = ini; s.loopEnd = Math.min(b.duration, ini + F1.dur);
      g = ctx.createGain(); g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(F1.vol, ctx.currentTime + 1);
      s.connect(g); g.connect(ctx.destination); s.start(0, ini);
    }).catch(() => { if (vivo) parar = sintetizar(SPEC[nombre]); });
  }
  function detener() {
    if (parar) { try { parar(); } catch (_) { /* nada */ } parar = null; }
    if (el) { try { el.pause(); } catch (_) { /* nada */ } el = null; }
    actual = null;
  }
  function arrancar(nombre) {
    if (!cfg.musica || !iniciar()) return;
    actual = nombre;
    // 1º: fichero propio (audio/<pista>.mp3); si no existe, la versión sintetizada
    if (!(LJ.config && LJ.config.audioFicheros)) { parar = sintetizar(SPEC[nombre]); return; } // ficheros propios: poner audioFicheros: true en config.js
    if (nombre.indexOf('juego-') === 0) { sonarFase1(nombre); return; }
    const a = new Audio('audio/' + (nombre.indexOf('champions') > 0 ? 'default-champions' : 'default-laliga') + '.mp3'); a.loop = true; a.volume = 0.5; let ok = false;
    a.addEventListener('error', () => { if (actual === nombre && !ok && !parar) parar = sintetizar(SPEC[nombre]); }, { once: true });
    a.addEventListener('playing', () => { ok = true; }, { once: true });
    el = a; try { const p = a.play(); if (p && p.catch) p.catch(() => { if (actual === nombre && !ok && !parar) parar = sintetizar(SPEC[nombre]); }); } catch (_) { /* nada */ }
  }
  function pista(nombre) {
    pedida = nombre; if (nombre === actual) return;
    detener(); if (!nombre || !SPEC[nombre]) return;
    if (ctx && ctx.state === 'running') arrancar(nombre); else actual = null; // sin gesto del usuario aún: se arranca al primer toque
  }

  /* ---------- efectos ---------- */
  const SFX = {
    click: (t) => nota(fx, t, 880, 0.08, 'square', 0.12, 0.005),
    dado: (t) => { for (let k = 0; k < 7; k++) soplo(fx, t + k * 0.11, 0.06, 0.5, 1800 + k * 150, 3); },
    silbato: (t) => { [0, 0.28].forEach((d) => { const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 2900; l.frequency.value = 38; lg.gain.value = 90; l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0.0001, t + d); g.gain.linearRampToValueAtTime(0.35, t + d + 0.02); g.gain.setValueAtTime(0.35, t + d + 0.22); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.3); o.connect(g); g.connect(fx); o.start(t + d); l.start(t + d); o.stop(t + d + 0.35); l.stop(t + d + 0.35); }); },
    gol: (t) => { const s = ctx.createBufferSource(); s.buffer = ruido(4.2); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1500, t + 1.2); f.Q.value = 0.5; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.9, t + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 4); s.connect(f); f.connect(g); g.connect(fx); s.start(t); s.stop(t + 4.2); [0, 0.35].forEach((d, k) => nota(fx, t + d, k ? 440 : 330, 0.7, 'sawtooth', 0.25, 0.03)); },
    parada: (t) => { golpe(fx, t, 220, 70, 0.25, 0.9); soplo(fx, t, 0.15, 0.4, 900, 1); },
    roja: (t) => { nota(fx, t, 110, 0.7, 'sawtooth', 0.35, 0.02); nota(fx, t, 117, 0.7, 'sawtooth', 0.3, 0.02); },
    tiro: (t) => { golpe(fx, t, 180, 60, 0.15, 0.7); },
  };
  function sfx(nombre) { if (!cfg.efectos || !iniciar() || !SFX[nombre] || ctx.state !== 'running') return; try { SFX[nombre](ctx.currentTime + 0.02); } catch (_) { /* nada */ } }
  function ajustar(k, v) {
    cfg[k] = v; ls.s(k === 'musica' ? 'lj_mus' : 'lj_fx', v);
    if (k === 'musica') { if (!v) { detener(); } else if (pedida) { const n = pedida; actual = null; pista(n); } }
  }

  // El navegador solo permite sonido tras un gesto: al primer toque se desbloquea y arranca la pista pedida
  const desbloquear = () => { if (!iniciar()) return; if (pedida && !actual && cfg.musica) { const n = pedida; pista(n); } };
  if (typeof document !== 'undefined') { document.addEventListener('pointerdown', desbloquear); document.addEventListener('keydown', desbloquear); }

  LJ.audio = { cfg, pista, sfx, ajustar, PISTAS: Object.keys(SPEC) };
})(typeof globalThis !== 'undefined' ? globalThis : this);
