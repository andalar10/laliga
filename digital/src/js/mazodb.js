/* Cartas de futbolistas en la BBDD (Supabase, tabla lj_jugadores).
 * - El juego trae los mazos de serie (src/data/*.json) y, si hay conexión, los sustituye por lo que haya en la BBDD.
 * - La última versión descargada se guarda en localStorage para arrancar ya con ella sin esperar a la red.
 * - Editar cartas exige iniciar sesión (Google o correo) con una cuenta que esté en la tabla lj_editores; el invitado solo mira.
 * Solo se actualizan cartas que ya existen en el mazo (mismo id); la BBDD no añade ni quita futbolistas. */
(function (G) {
  'use strict';
  const LJ = (G.LJ = G.LJ || {});
  const CLAVE = 'lj_mazodb_v1';
  const CAMPOS = ['club', 'name', 'shirt', 'num', 'pos', 'rar', 'price', 'acts', 'skill'];
  const POS = ['POR', 'DEF', 'MED', 'DEL'];
  const RAR = ['n', 's', 'g'];
  const ACCIONES_POR = ['GOL', 'PAR'];
  const cfg = () => LJ.config || {};
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* sin espacio */ } },
  };

  /* Reglas de una carta; devuelve el texto del problema o '' si es válida. */
  function validar(c, acts) {
    if (!String(c.name || '').trim()) return 'Falta el nombre';
    if (!String(c.shirt || '').trim()) return 'Falta el nombre de camiseta';
    if (String(c.name).length > 40 || String(c.shirt).length > 22 || String(c.skill || '').length > 200) return 'Hay un texto demasiado largo';
    if (/[<>]/.test([c.name, c.shirt, c.skill, c.club].join(''))) return 'Los signos < y > no están permitidos';
    if (!/^[A-Z]{3}$/.test(c.club)) return 'Club no válido';
    if (!POS.includes(c.pos)) return 'Posición no válida';
    if (!RAR.includes(c.rar)) return 'Rareza no válida';
    if (!Number.isInteger(c.num) || c.num < 0 || c.num > 99) return 'El dorsal debe estar entre 0 y 99';
    if (!Number.isInteger(c.price) || c.price < 0 || c.price > 200) return 'El precio debe estar entre 0 y 200';
    if (!Array.isArray(c.acts) || c.acts.length !== 6) return 'Hacen falta 6 caras';
    if (c.acts.some((a) => !acts[a])) return 'Hay una acción desconocida';
    if (c.pos === 'DEF' && c.acts.includes('PA')) return 'Los defensas no tienen «pase atrás»';
    if (c.pos === 'POR' ? c.acts.some((a) => !ACCIONES_POR.includes(a)) : c.acts.some((a) => ACCIONES_POR.includes(a))) return c.pos === 'POR' ? 'El portero solo tiene PARADA y GOL ENCAJADO' : 'PARADA y GOL ENCAJADO son solo del portero';
    return '';
  }

  /* Pasa los cambios {mazo: {id: campos}} a los mazos de serie (G.LJ_MAZOS). Devuelve cuántas cartas cambian. */
  function aplicar(cambios) {
    let n = 0;
    (G.LJ_MAZOS || []).forEach((m) => {
      const mc = cambios && cambios[m.id]; if (!mc) return;
      m.jugadores.forEach((j) => {
        const nuevo = mc[j.id]; if (!nuevo) return;
        if (validar(Object.assign({}, j, nuevo), m.acts)) return; // una fila corrupta no rompe el juego
        const antes = JSON.stringify(CAMPOS.map((k) => j[k]));
        CAMPOS.forEach((k) => { if (nuevo[k] !== undefined) j[k] = nuevo[k]; });
        if (JSON.stringify(CAMPOS.map((k) => j[k])) !== antes) n++;
      });
    });
    return n;
  }
  const delCache = () => ls.get(CLAVE) || {};
  function aplicarCache() { try { return aplicar(delCache()); } catch (_) { return 0; } }

  function cabeceras() { return { apikey: cfg().supabaseKey, Authorization: 'Bearer ' + cfg().supabaseKey }; }
  /* Descarga las cartas de la BBDD. Devuelve una promesa con {ok, cambios} (cambios = nº de cartas distintas de las que había). */
  function refrescar() {
    const local = typeof location !== 'undefined' && /[?&]red=local\b/.test(location.search); // modo prueba: sin red
    if (local || !cfg().supabaseUrl || !cfg().supabaseKey || typeof fetch !== 'function') return Promise.resolve({ ok: false, error: 'sin BBDD', cambios: 0 });
    const url = cfg().supabaseUrl + '/rest/v1/lj_jugadores?select=mazo,id,' + CAMPOS.join(',') + '&order=mazo,ord&limit=2000';
    return fetch(url, { headers: cabeceras() }).then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status)))).then((filas) => {
      if (!Array.isArray(filas)) throw new Error('respuesta inesperada');
      const c = {}; filas.forEach((f) => { (c[f.mazo] = c[f.mazo] || {})[f.id] = f; });
      ls.set(CLAVE, c);
      return { ok: true, cambios: aplicar(c), filas: filas.length };
    }).catch((e) => ({ ok: false, error: String(e && e.message || e), cambios: 0 }));
  }

  /* ---------- sesión de editor ----------
   * Vive en sessionStorage: dura hasta cerrar la pestaña y no queda guardada en el dispositivo (la cuenta es la de todas las apps Andalar). */
  try { ['', '-code-verifier', '-user'].forEach((s) => localStorage.removeItem('lj-editor-auth' + s)); } catch (_) { /* sesiones guardadas por versiones anteriores */ }
  let sb = null;
  function cliente() {
    if (sb) return sb;
    if (!G.supabase || !cfg().supabaseUrl) throw new Error('Sin conexión con Supabase');
    sb = G.supabase.createClient(cfg().supabaseUrl, cfg().supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, storage: G.sessionStorage, storageKey: 'lj-editor-auth', flowType: 'pkce' } });
    return sb;
  }
  const S = { usuario: null, editor: false };
  function comprobarEditor() {
    return cliente().auth.getSession().then((r) => {
      const u = r.data && r.data.session ? r.data.session.user : null; S.usuario = u; S.editor = false;
      if (!u) return S;
      return cliente().from('lj_editores').select('user_id').eq('user_id', u.id).then((q) => { S.editor = !!(q.data && q.data.length); return S; });
    }).catch(() => S);
  }
  function entrar(email, clave) {
    return cliente().auth.signInWithPassword({ email, password: clave }).then((r) => {
      if (r.error) throw new Error(/invalid/i.test(r.error.message) ? 'Correo o contraseña incorrectos' : r.error.message);
      return comprobarEditor();
    });
  }
  /* Acceso con Google (redirige a Google y vuelve a esta misma página con ?code=…; el hash #CODIGO de las salas no se toca). */
  function entrarGoogle() {
    return cliente().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } }).then((r) => {
      if (r.error) throw new Error(r.error.message);
      ls.set('lj_invitado', false); return true;
    });
  }
  const esInvitado = () => !!ls.get('lj_invitado');
  function invitado(v) { ls.set('lj_invitado', !!v); }
  /* Al arrancar: recupera la sesión (o la que acaba de devolver Google) sin pedir nada al usuario. */
  function iniciar() {
    const local = typeof location !== 'undefined' && /[?&]red=local\b/.test(location.search);
    if (local || !G.supabase || !cfg().supabaseUrl) return Promise.resolve(S);
    return comprobarEditor();
  }
  function salir() { return cliente().auth.signOut().then(() => { S.usuario = null; S.editor = false; return S; }); }

  /* Guarda una carta en la BBDD y en los mazos locales. campos = {club,name,shirt,num,pos,rar,price,acts,skill}. */
  function guardar(mazo, id, campos) {
    const m = (G.LJ_MAZOS || []).find((x) => x.id === mazo); if (!m) return Promise.reject(new Error('Mazo desconocido'));
    const err = validar(campos, m.acts); if (err) return Promise.reject(new Error(err));
    const fila = {}; CAMPOS.forEach((k) => { fila[k] = campos[k]; });
    return cliente().from('lj_jugadores').update(fila).eq('mazo', mazo).eq('id', id).select('id').then((r) => {
      if (r.error) throw new Error(r.error.message);
      if (!r.data || !r.data.length) throw new Error('No se ha guardado: tu usuario no tiene permiso para editar (o la carta no existe en la BBDD)');
      const c = delCache(); (c[mazo] = c[mazo] || {})[id] = Object.assign({ mazo, id }, fila); ls.set(CLAVE, c);
      aplicar({ [mazo]: { [id]: fila } });
      return true;
    });
  }

  LJ.mazodb = { CAMPOS, validar, aplicar, aplicarCache, refrescar, entrar, entrarGoogle, esInvitado, invitado, iniciar, salir, comprobarEditor, guardar, estado: S };
  aplicarCache();
})(typeof globalThis !== 'undefined' ? globalThis : this);
