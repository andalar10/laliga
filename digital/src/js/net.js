/* Red: sala por código. La "mesa" (host) ejecuta el motor; el resto de dispositivos envían acciones
 * y reciben el estado público (broadcast) y su información privada (mensaje 'priv' dirigido).
 * Transportes: 'supabase' (Realtime Broadcast, sin tablas) o 'local' (BroadcastChannel: pestañas del
 * mismo navegador, para probar sin Supabase). Aviso: los mensajes 'priv' van por el mismo canal y
 * solo se filtran en el cliente; vale para jugar en familia, no para evitar trampas.
 */
(function (G) {
  'use strict';
  const LJ = (G.LJ = G.LJ || {});
  const Mo = () => LJ.motor;
  const rid = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n))).map((b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
  const LETRAS = 'BCDFGHJKLMNPRSTVXZ';
  const nuevoCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(4))).map((b) => LETRAS[b % LETRAS.length]).join('');
  const LS = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* sin almacenamiento */ } },
    del(k) { try { localStorage.removeItem(k); } catch (_) { /* nada */ } },
  };

  /* ---------- transportes ---------- */
  function transporte(tipo, codigo, onMsg, onEstado) {
    if (tipo === 'local') {
      const bc = new BroadcastChannel('lj-' + codigo);
      bc.onmessage = (ev) => onMsg(ev.data);
      setTimeout(() => onEstado && onEstado('listo'), 0);
      return { enviar: (m) => bc.postMessage(m), cerrar: () => bc.close(), tipo };
    }
    const cfg = LJ.config || {};
    if (!G.supabase || !cfg.supabaseUrl || !cfg.supabaseKey) throw new Error('Supabase no está configurado');
    const sb = G.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { realtime: { params: { eventsPerSecond: 20 } }, auth: { persistSession: false } });
    const ch = sb.channel('lj-' + codigo, { config: { broadcast: { self: false, ack: false } } });
    ch.on('broadcast', { event: 'm' }, (x) => onMsg(x.payload));
    ch.subscribe((st) => { if (onEstado) onEstado(st === 'SUBSCRIBED' ? 'listo' : st === 'CLOSED' ? 'cerrado' : st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' ? 'error' : st); });
    return { enviar: (m) => ch.send({ type: 'broadcast', event: 'm', payload: m }), cerrar: () => sb.removeChannel(ch), tipo };
  }
  const tipoPorDefecto = () => {
    const q = new URLSearchParams(location.search).get('red');
    if (q === 'local') return 'local';
    const c = LJ.config || {};
    return G.supabase && c.supabaseUrl && c.supabaseKey ? 'supabase' : 'local';
  };

  /* ---------- host (mesa) ---------- */
  class Host {
    constructor(codigo, cid, tipo, onCambio, restaurado) {
      this.codigo = codigo; this.cid = cid; this.onCambio = onCambio;
      this.e = restaurado ? restaurado.e : Mo().nuevaPartida(codigo, cid);
      this.tokens = restaurado ? restaurado.tokens : {};
      this.ultPriv = {}; this.estadoRed = 'conectando';
      this.t = transporte(tipo, codigo, (m) => this.recibir(m), (s) => { this.estadoRed = s; if (s === 'listo') this.publicar(true); onCambio(this); });
      this.ping = setInterval(() => this.t.enviar({ k: 'ping', v: this.e.v }), 5000);
      this.publicar(true);
      this.programarBots();
    }
    guardar() { LS.set('lj_host_' + this.codigo, { e: this.e, tokens: this.tokens, cid: this.cid }); }
    publicar(forzar) {
      this.guardar();
      try { this.t.enviar({ k: 'estado', e: Mo().vistaPublica(this.e) }); } catch (_) { /* canal aún cerrado */ }
      this.e.jugadores.forEach((p) => {
        const priv = JSON.stringify(Mo().vistaPrivada(this.e, p.id));
        if (p.bot) return;
        if (forzar || this.ultPriv[p.id] !== priv) { this.ultPriv[p.id] = priv; if (p.id !== this.cid) this.enviarPriv(p.id); }
      });
      this.onCambio(this);
      this.programarBots();
    }
    /* Las máquinas juegan desde el anfitrión, con retardo para que los demás vean qué hacen. */
    programarBots() {
      if (this.timerBot || this.cerrado) return;
      const e = this.e; if (!LJ.bots.decidir(e)) return; // ¿le toca a una máquina o a un rival sin entrenador?
      const esc = /[?&]rapido=1/.test(location.search) ? 0.02 : 1;
      let espJ = null;
      if (e.fase === 'jornadas') { const rd = e.radio || []; const lr = rd[rd.length - 1]; if (lr && lr.n !== this.radioVista) { this.radioVista = lr.n; espJ = Math.max(3200, Math.min(8000, 2300 + lr.tx.length * 30)); } else espJ = 1500; espJ = Math.max(espJ, 3700); }
      const demoRapida = e.demo && (e.fase === 'fichajes' || e.fase === 'extra') && !(this.e.turno && this.e.turno.j !== e.demo && false);
      const espera = espJ != null ? espJ * esc : demoRapida ? 40 : (this.ultAcc === 'tirar' || this.ultAcc === 'dado' ? 2800 : this.ultAcc === 'terminar' ? 1400 : 1000) * esc;
      this.timerBot = setTimeout(() => {
        this.timerBot = null;
        const a = LJ.bots.decidir(this.e); if (!a) return;
        this.ultAcc = a.t; let r = this.aplicar(a);
        if (!r.ok) { // red de seguridad: nunca debe bloquear la partida
          const t = this.e.turno; const b = this.e.fase === 'jornadas' ? (a.t === 'var' ? { t: 'var', j: a.j, usar: false } : a.t === 'dado' ? { t: 'dado', j: a.j } : { t: 'listo', j: a.j }) : t && t.paso === 'tirar' && !t.pendiente ? { t: 'tirar', j: a.j } : { t: 'terminar', j: a.j };
          this.ultAcc = b.t; r = this.aplicar(b); if (!r.ok) this.programarBots(); return;
        }
      }, espera);
    }
    enviarPriv(cid) { try { this.t.enviar({ k: 'priv', para: cid, p: Mo().vistaPrivada(this.e, cid), v: this.e.v }); } catch (_) { /* nada */ } }
    aplicar(a) { this.ultAcc = a.t; const r = Mo().aplicar(this.e, a); if (r.ok) this.publicar(); return r; }
    recibir(m) {
      if (!m || !m.k) return;
      if (m.k === 'hola') {
        if (m.rol === 'mesa') { this.t.enviar({ k: 'estado', e: Mo().vistaPublica(this.e) }); return; }
        const p = this.e.jugadores.find((x) => x.id === m.cid);
        if (p) {
          if (this.tokens[m.cid] !== m.token) { this.t.enviar({ k: 'err', para: m.cid, msg: 'Ese nombre ya está en la partida' }); return; }
          p.conectado = true; this.t.enviar({ k: 'estado', e: Mo().vistaPublica(this.e) }); this.enviarPriv(m.cid); return;
        }
        const r = Mo().aplicar(this.e, { t: 'unirse', j: m.cid, nombre: m.nombre });
        if (!r.ok) { this.t.enviar({ k: 'err', para: m.cid, msg: r.error, fatal: true }); return; }
        this.tokens[m.cid] = m.token; this.publicar(true); return;
      }
      if (m.k === 'accion') {
        if (!m.cid || m.cid === 'sistema' || this.tokens[m.cid] !== m.token) { this.t.enviar({ k: 'err', para: m.cid, msg: 'Sesión no válida: vuelve a unirte' }); return; }
        const a = Object.assign({}, m.a, { j: m.cid });
        if (a.t === 'opciones' || a.t === 'iniciar') { this.t.enviar({ k: 'err', para: m.cid, msg: 'Solo la mesa puede hacer eso' }); return; }
        this.ultAcc = a.t; const r = Mo().aplicar(this.e, a);
        if (r.ok) this.publicar(); else this.t.enviar({ k: 'err', para: m.cid, msg: r.error });
      }
    }
    /* el dispositivo host también puede ser jugador */
    unirseComoJugador(nombre) { const tok = rid(10); this.tokens[this.cid] = tok; return this.aplicar({ t: 'unirse', j: this.cid, nombre }); }
    cerrar() { this.cerrado = true; clearTimeout(this.timerBot); clearInterval(this.ping); this.t.cerrar(); }
    static restaurar(codigo) { const s = LS.get('lj_host_' + codigo); return s && s.e ? s : null; }
  }

  /* ---------- cliente (jugador o mesa solo-lectura) ---------- */
  class Cliente {
    constructor(codigo, cid, nombre, rol, tipo, handlers) {
      this.codigo = codigo; this.cid = cid; this.nombre = nombre; this.rol = rol; this.h = handlers;
      const s = LS.get('lj_cli_' + codigo); this.token = s && s.cid === cid && s.token ? s.token : rid(12);
      LS.set('lj_cli_' + codigo, { cid, token: this.token, nombre, rol });
      this.v = -1; this.recibido = false; this.visto = Date.now();
      this.t = transporte(tipo, codigo, (m) => this.recibir(m), (s2) => { this.h.red && this.h.red(s2); if (s2 === 'listo') this.hola(); });
      this.timer = setInterval(() => { if (!this.recibido) this.hola(); this.h.vivo && this.h.vivo(Date.now() - this.visto < 16000); }, 2500);
    }
    hola() { try { this.t.enviar({ k: 'hola', cid: this.cid, nombre: this.nombre, token: this.token, rol: this.rol }); } catch (_) { /* nada */ } }
    recibir(m) {
      if (!m || !m.k) return; this.visto = Date.now();
      if (m.k === 'estado') { if (m.e.v >= this.v) { this.v = m.e.v; this.recibido = true; this.h.estado(m.e); } }
      else if (m.k === 'priv' && m.para === this.cid) this.h.priv(m.p);
      else if (m.k === 'err' && m.para === this.cid) this.h.error(m.msg, !!m.fatal);
      else if (m.k === 'ping' && m.v > this.v) this.hola();
    }
    enviar(a) { this.t.enviar({ k: 'accion', cid: this.cid, token: this.token, a }); }
    cerrar() { clearInterval(this.timer); this.t.cerrar(); }
  }

  LJ.red = { Host, Cliente, nuevoCodigo, rid, LS, tipoPorDefecto };
  if (typeof module !== 'undefined') module.exports = LJ.red;
})(typeof globalThis !== 'undefined' ? globalThis : this);
