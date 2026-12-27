/* Red: sala por código. La "mesa" (host) ejecuta el motor; el resto de dispositivos envían acciones
 * y reciben el estado público (broadcast) y su información privada (mensaje 'priv' dirigido y cifrado).
 * Transportes: 'supabase' (Realtime Broadcast, sin tablas) o 'local' (BroadcastChannel: pestañas del
 * mismo navegador, para probar sin Supabase).
 * El canal es público para quien tenga el código, así que nada se da por bueno sin comprobarlo (ver cripto.js):
 *   mesa → todos      {k:'f', h: clave de firma, d: JSON, s: firma}; d = estado | mesa | ping | err | priv (con la mano cifrada)
 * Relevo: la mesa puede pasar a otra pantalla. {k:'pantalla', x} la pide; quien lleva la partida la acepta y manda 'cesion' (la partida y sus
 *   claves, cifradas para esa pantalla). `g` cuenta los relevos y va en todo lo firmado: si hay dos mesas, la del número menor se retira.
 *   cliente → mesa    {k:'quien'} pide la clave de la mesa · {k:'hola'|'accion', cid, x, r, c: cifrado con la clave común}
 */
(function (G) {
  'use strict';
  const LJ = (G.LJ = G.LJ || {});
  const Mo = () => LJ.motor;
  const Cr = () => LJ.cripto;
  const rid = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n))).map((b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
  const LETRAS = 'BCDFGHJKLMNPRSTVXZ';
  const LARGO = 6; // 18^6 = 34 millones de códigos
  const nuevoCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(LARGO))).map((b) => LETRAS[b % LETRAS.length]).join('');
  const LS = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; /* sin almacenamiento o lleno */ } },
    del(k) { try { localStorage.removeItem(k); } catch (_) { /* nada */ } },
    claves(pre) { try { return Object.keys(localStorage).filter((k) => k.indexOf(pre) === 0); } catch (_) { return []; } },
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
    const sb = G.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { realtime: { params: { eventsPerSecond: 20 } }, auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'lj-sala' } });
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

  /* Lo único que puede pedir un dispositivo remoto. Configurar y empezar la partida es solo de la mesa. */
  const REMOTAS = ['color', 'nombre', 'tactica', 'salir', 'tirar', 'fichar', 'vender', 'colocar', 'elegir_fila', 'clausulazo', 'renunciar', 'jugar_carta', 'terminar', 'dado', 'var', 'jugar_gol90', 'listo'];
  const MAX_MSG = 4000; // caracteres de una orden remota
  const ctx = (codigo, cid, h) => codigo + '|' + cid + '|' + h;

  /* ---------- host (mesa) ---------- */
  class Host {
    constructor(codigo, cid, tipo, onCambio, restaurado) {
      this.codigo = codigo; this.cid = cid; this.onCambio = onCambio;
      this.e = restaurado ? restaurado.e : Mo().nuevaPartida(codigo, cid);
      this.claves = (restaurado && restaurado.claves) || {}; // cid → clave pública del dispositivo que se unió con ese id
      this.ult = (restaurado && restaurado.ult) || {}; // cid → último nº de orden aceptado (evita repeticiones)
      this.jwk = (restaurado && restaurado.jwk) || null; this.comunes = {}; this.enCola = 0; this.huella = '';
      this.g = (restaurado && restaurado.g) || 0; this.ultPriv = {}; this.estadoRed = 'conectando';
      this.sale = this.prepararClaves(); this.entra = this.sale;
      this.t = transporte(tipo, codigo, (m) => this.recibir(m), (s) => { this.estadoRed = s; if (s === 'listo') this.publicar(true); onCambio(this); });
      this.ping = setInterval(() => this.emitir({ k: 'ping', v: this.e.v }), 5000);
      this.publicar(true);
      this.programarBots();
    }
    async prepararClaves() {
      try {
        const j = this.jwk || {}; this.kf = await Cr().pareja('ECDSA', j.f); this.kx = await Cr().pareja('ECDH', j.x);
        this.jwk = { f: this.kf.jwk, x: this.kx.jwk }; this.huella = await Cr().huella(this.kf.pub); this.guardar(); this.onCambio(this); // ya hay huella: el QR y el enlace la llevan
       
      } catch (_) { this.estadoRed = 'error'; } // sin claves no hay sala, pero se puede jugar contra la máquina
    }
    guardar() { if (!this.cerrado) this.guardada = LS.set('lj_host_' + this.codigo, { e: this.e, claves: this.claves, ult: this.ult, jwk: this.jwk, cid: this.cid, g: this.g, t: Date.now() }); }
    /* Firma y envía, siempre en orden. Con `secreto`, su contenido solo lo puede leer el jugador `cid`. */
    emitir(o, cid, secreto) {
      const d = JSON.stringify(this.g ? Object.assign({ g: this.g }, o) : o); const s = secreto && JSON.stringify(secreto); // foto de este momento
      this.sale = this.sale.then(async () => {
        if (!this.kf || this.cerrado) return; let tx = d;
        if (s) tx = JSON.stringify(Object.assign(JSON.parse(d), { c: await Cr().sellar(await this.comun(cid), 'h>c|' + cid, JSON.parse(s)) }));
        this.t.enviar({ k: 'f', h: this.kf.pub, d: tx, s: await Cr().firmar(this.kf, tx) });
      }).catch(() => { /* canal aún cerrado */ });
    }
    comun(cid, pub) {
      const x = pub || this.claves[cid]; const g = this.comunes[cid]; if (g && g.x === x) return g.k;
      const k = Cr().comun(this.kx, x, ctx(this.codigo, cid, this.kf.pub)); if (this.claves[cid] === x) this.comunes[cid] = { x, k }; return k;
    }
    emitirEstado() { this.emitir({ k: 'estado', e: Mo().vistaPublica(this.e) }); }
    publicar(forzar) {
      this.guardar();
      this.emitirEstado();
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
      if (this.timerBot || this.cerrado || this.pausa) return;
      const e = this.e; if (!LJ.bots.decidir(e)) return; // ¿le toca a una máquina o a un rival sin entrenador?
      const esc = /[?&]rapido=1/.test(location.search) ? 0.02 : 1;
      let espJ = null;
      if (e.fase === 'jornadas') { const rd = e.radio || []; const lr = rd[rd.length - 1]; if (lr && lr.n !== this.radioVista) { this.radioVista = lr.n; espJ = Math.max(3200, Math.min(8000, 2300 + lr.tx.length * 30)); } else espJ = 1500; espJ = Math.max(espJ, 3700); if (e.opciones.narracion === false) espJ = 1900; }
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
    enviarPriv(cid) { if (this.claves[cid]) this.emitir({ k: 'priv', para: cid, v: this.e.v }, cid, Mo().vistaPrivada(this.e, cid)); }
    aplicar(a) { if (this.pausa) return { ok: false, error: 'Pasando la mesa a la otra pantalla…' }; this.ultAcc = a.t; const r = Mo().aplicar(this.e, a); if (r.ok) this.publicar(); return r; }
    /* Pasa la mesa a la pantalla de clave `x`. La partida queda quieta hasta que responda; si no lo hace, sigue aquí. Resuelve true si se ha pasado. */
    async ceder(x) {
      if (this.pausa || this.cerrado || !this.kx) return false;
      this.pausa = true; clearTimeout(this.timerBot); this.timerBot = null;
      try {
        const claves = Object.assign({}, this.claves), ult = Object.assign({}, this.ult);
        if (this.e.jugadores.some((p) => p.id === this.cid)) { // quien la llevaba sigue como un jugador más, con su propia clave
          const kc = 'lj_cli_' + this.codigo + '_' + this.cid; const k = await Cr().pareja('ECDH', (LS.get(kc) || {}).jwk);
          LS.set(kc, { cid: this.cid, jwk: k.jwk, n: 0, mesa: this.kf.pub, huella: this.huella }); claves[this.cid] = k.pub; delete ult[this.cid];
        }
        const k = await Cr().comun(this.kx, x, ctx(this.codigo, 'pantalla', this.kf.pub));
        const c = await Cr().sellar(k, 'cesion|' + x, { e: this.e, claves, ult, jwk: this.jwk, g: this.g + 1 });
        for (let i = 0; i < 30 && !this.cerrado; i++) { if (i % 8 === 0) this.emitir({ k: 'cesion', para: x, x: this.kx.pub, c }); await new Promise((f) => setTimeout(f, 500)); }
      } catch (_) { /* no se ha podido: sigue aquí */ }
      if (this.relevada) return true;
      this.pausa = false; if (!this.cerrado) this.publicar(true); return false;
    }
    /* Otra pantalla firma con la clave de esta mesa y un relevo posterior: ahora la partida la lleva ella. */
    async otraMesa(m) {
      if (!this.kf || this.cerrado || m.h !== this.kf.pub || typeof m.d !== 'string' || typeof m.s !== 'string') return;
      if (!(await Cr().verificar(m.h, m.d, m.s)) || this.cerrado || !(JSON.parse(m.d).g > this.g)) return;
      this.relevada = true; if (this.alRelevo) this.alRelevo();
    }
    recibir(m) {
      if (!m || typeof m !== 'object') return;
      if (m.k === 'f') { this.otraMesa(m).catch(() => { /* mensaje falso */ }); return; }
      if (m.k === 'pantalla') { if (typeof m.x === 'string' && m.x.length <= 120 && !this.pausa && this.alPantalla && this.e.jugadores.some((p) => p.id === this.cid)) this.alPantalla(m.x, Number(m.n) || 0); return; }
      if (m.k === 'quien') { // presentación: clave de la mesa y estado público (como mucho cada 150 ms, pregunten los que pregunten)
        if (!this.tQuien) this.tQuien = setTimeout(() => { this.tQuien = null; if (this.kx) { this.emitir({ k: 'mesa', x: this.kx.pub }); this.emitirEstado(); } }, 150);
        return;
      }
      if ((m.k !== 'hola' && m.k !== 'accion') || !Cr().cidValido(m.cid) || typeof m.c !== 'string' || m.c.length > MAX_MSG || this.enCola > 100) return;
      this.enCola++;
      this.entra = this.entra.then(() => this.procesar(m)).catch(() => { /* mensaje falso o corrupto: se ignora */ }).then(() => { this.enCola--; });
    }
    async procesar(m) {
      if (!this.kx || this.cerrado || this.pausa) return; const cid = m.cid; const r = String(m.r || '').slice(0, 24);
      const err = (msg, fatal) => this.emitir({ k: 'err', para: cid, x: String(m.x || '').slice(0, 120), r, msg, fatal: !!fatal });
      const p = this.e.jugadores.find((x) => x.id === cid); const suya = this.claves[cid];
      if (m.k === 'hola') {
        if (typeof m.x !== 'string' || m.x.length > 120) return;
        if (cid === this.e.hostId || cid === this.cid || (p && suya !== m.x)) return err('Ese dispositivo ya está en la partida', true);
      } else if (!p || p.bot || !suya) return err('Sesión no válida: vuelve a unirte');
      const o = await Cr().abrir(await this.comun(cid, p ? suya : m.x), 'c>h|' + m.k + '|' + cid, m.c); // si no tiene la clave, falla aquí
      if (this.pausa || this.cerrado) return;
      if (!Number.isSafeInteger(o.n) || (p && o.n <= (this.ult[cid] || 0))) return; // orden repetida
      if (m.k === 'hola') {
        if (p) { this.ult[cid] = o.n; p.conectado = true; this.emitirEstado(); this.enviarPriv(cid); return; }
        const q = Mo().aplicar(this.e, { t: 'unirse', j: cid, nombre: o.nombre });
        if (!q.ok) return err(q.error, true);
        this.claves[cid] = m.x; this.ult[cid] = o.n; this.publicar(true); return;
      }
      this.ult[cid] = o.n;
      if (!o.a || typeof o.a !== 'object' || !REMOTAS.includes(o.a.t)) return err('Solo la mesa puede hacer eso');
      const a = Object.assign({}, o.a, { j: cid });
      this.ultAcc = a.t; const q = Mo().aplicar(this.e, a);
      if (!q.ok) return err(q.error);
      if (a.t === 'salir') { delete this.claves[cid]; delete this.ult[cid]; delete this.comunes[cid]; }
      this.publicar();
    }
    /* el dispositivo host también puede ser jugador */
    unirseComoJugador(nombre) { return this.aplicar({ t: 'unirse', j: this.cid, nombre }); }
    cerrar() { this.cerrado = true; clearTimeout(this.timerBot); clearTimeout(this.tQuien); clearInterval(this.ping); this.t.cerrar(); }
    /* Todas las partidas de las que este dispositivo es la mesa: cada una se guarda aparte, con su código. */
    static guardadas() { return LS.claves('lj_host_').map((k) => LS.get(k)).filter((s) => s && s.e && s.e.codigo && Array.isArray(s.e.jugadores)); }
    static borrar(codigo) { LS.del('lj_host_' + codigo); }
    static restaurar(codigo) { const s = LS.get('lj_host_' + codigo); return s && s.e ? s : null; }
  }

  /* ---------- cliente (jugador o mesa solo-lectura) ---------- */
  class Cliente {
    /* huella: la que trae el enlace de la sala. Si se entra tecleando el código, vale la primera mesa que responda y ya no se cambia. */
    constructor(codigo, cid, nombre, rol, tipo, handlers, huella) {
      this.codigo = codigo; this.cid = cid; this.nombre = nombre; this.rol = rol; this.h = handlers;
      this.clave = 'lj_cli_' + codigo + '_' + cid; const s = LS.get(this.clave) || {};
      this.jwk = s.jwk || null; this.n = s.n || 0; this.mesa = s.mesa || null; this.g = 0; this.huella = huella || s.huella || '';
      if (this.mesa && huella && s.huella !== huella) this.mesa = null; // el enlace manda
      this.v = -1; this.recibido = false; this.dentro = rol !== 'jugador'; this.visto = Date.now(); this.rs = [];
      this.entra = Cr().pareja('ECDH', this.jwk).then((k) => { this.kx = k; this.jwk = k.jwk; this.guardar(); }).catch(() => { this.h.error('Este navegador no permite salas seguras', true); });
      this.sale = this.entra;
      this.t = transporte(tipo, codigo, (m) => this.recibir(m), (s2) => { this.h.red && this.h.red(s2); if (s2 === 'listo') this.hola(); });
      this.timer = setInterval(() => { if (!this.recibido || !this.dentro) this.hola(); this.h.vivo && this.h.vivo(Date.now() - this.visto < 16000); }, 2500);
    }
    guardar() { if (!this.cerrado) LS.set(this.clave, { cid: this.cid, jwk: this.jwk, n: this.n, mesa: this.mesa, huella: this.huella }); }
    pedir(m) { try { this.t.enviar(m); } catch (_) { /* nada */ } }
    /* Cifra y envía una orden con número creciente. */
    mandar(k, o) {
      this.sale = this.sale.then(async () => {
        if (!this.comun || this.cerrado) return;
        this.n = Math.max(this.n + 1, Date.now()); this.guardar(); const r = rid(12); this.rs.push(r); if (this.rs.length > 20) this.rs.shift();
        this.t.enviar({ k, cid: this.cid, x: this.kx.pub, r, c: await Cr().sellar(this.comun, 'c>h|' + k + '|' + this.cid, Object.assign({ n: this.n }, o)) });
      }).catch(() => { /* canal cerrado */ });
    }
    hola() { if (this.rol === 'jugador' && this.comun) this.mandar('hola', { nombre: this.nombre }); else this.pedir({ k: 'quien' }); }
    recibir(m) {
      if (!m || m.k !== 'f' || typeof m.d !== 'string' || typeof m.h !== 'string' || typeof m.s !== 'string') return;
      this.entra = this.entra.then(() => this.procesar(m)).catch(() => { /* mensaje falso o corrupto: se ignora */ });
    }
    async procesar(m) {
      if (this.cerrado || (this.mesa && m.h !== this.mesa)) return;
      const hu = this.mesa ? this.huella : await Cr().huella(m.h); if (!this.mesa && this.huella && hu !== this.huella) return;
      if (!(await Cr().verificar(m.h, m.d, m.s)) || this.cerrado) return;
      if (!this.mesa) { this.mesa = m.h; this.huella = hu; this.guardar(); }
      const d = JSON.parse(m.d); if ((d.g || 0) < this.g) return; /* mesa ya relevada */ this.g = d.g || 0; this.visto = Date.now();
      if (d.k === 'mesa') {
        if (this.rol !== 'jugador' || this.comun) return;
        this.comun = await Cr().comun(this.kx, d.x, ctx(this.codigo, this.cid, this.mesa)); this.hola();
      } else if (d.k === 'estado') {
        const e = Cr().limpiar(d.e); if (!e || !e.opciones || !LJ.mazos[e.opciones.mazo] || !(e.v >= this.v)) return;
        this.v = e.v; this.recibido = true; if (this.dentro) this.h.estado(e); else this.espera = e;
        const lleva = e.jugadores.some((p) => p.id === e.hostId); // la lleva el dispositivo de un jugador: esta pantalla puede relevarlo
        if (this.rol === 'mesa' && lleva && !this.nPide) this.pedirMesa();
      } else if (d.k === 'cesion' && this.rol === 'mesa' && this.nPide && d.para === this.kx.pub) {
        const k = await Cr().comun(this.kx, d.x, ctx(this.codigo, 'pantalla', this.mesa));
        const p = Cr().limpiar(await Cr().abrir(k, 'cesion|' + this.kx.pub, d.c));
        if (p && p.e && p.e.codigo === this.codigo && p.g > this.g && !this.cerrado) this.h.cesion(p);
      } else if (d.k === 'priv' && d.para === this.cid && this.comun) {
        if (d.v < (this.vPriv || 0)) return;
        const p = Cr().limpiar(await Cr().abrir(this.comun, 'h>c|' + this.cid, d.c)); this.vPriv = d.v;
        if (!this.dentro) { this.dentro = true; if (this.espera) this.h.estado(this.espera); this.espera = null; }
        this.h.priv(p);
      } else if (d.k === 'err' && d.para === this.cid && d.x === this.kx.pub && this.rs.includes(d.r)) this.h.error(String(d.msg), !!d.fatal);
      else if (d.k === 'ping' && d.v > this.v) this.hola();
    }
    /* Pide llevar la partida. Decide quien la lleva, comparando el número de 4 cifras que enseñan las dos pantallas. */
    pedirMesa() {
      this.nPide = (this.nPide || 0) + 1; const n = this.nPide;
      this.entra.then(async () => { this.num = await Cr().numero(this.kx.pub); this.pedir({ k: 'pantalla', x: this.kx.pub, n }); if (this.h.pantalla) this.h.pantalla(this.num); });
    }
    enviar(a) { this.mandar('accion', { a }); }
    cerrar() { this.cerrado = true; clearInterval(this.timer); this.t.cerrar(); }
  }

  LJ.red = { Host, Cliente, nuevoCodigo, LARGO, rid, LS, tipoPorDefecto };
  if (typeof module !== 'undefined') module.exports = LJ.red;
})(typeof globalThis !== 'undefined' ? globalThis : this);
