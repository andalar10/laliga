// Sesión y datos. Nada de aquí toca la pantalla.
import { CONFIG } from './config.js';

const sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY, {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'pl-auth' },
});

const MENSAJES = {
  sin_red: 'No hay conexión. Comprueba internet y vuelve a intentarlo.',
  sin_google: 'Para usar la app hay que entrar con una cuenta de Google.',
  limite_ligas: 'Has llegado a 30 ligas. Borra alguna antigua para crear otra.',
  sin_funcion: 'Esta opción necesita una actualización de la base de datos que aún no se ha hecho.',
  liga_llena: 'Esta liga ya tiene 20 personas conectadas.',
};
export class ErrorApp extends Error {
  constructor(codigo) { super(MENSAJES[codigo] || 'No se han podido leer o guardar los datos. Vuelve a intentarlo.'); this.codigo = codigo; }
}
function dato({ data, error }) {
  if (!error) return data;
  if (error.code === 'PGRST202') throw new ErrorApp('sin_funcion'); // falta db/002 en Supabase
  throw new ErrorApp(/fetch|network|load failed/i.test(error.message || '') ? 'sin_red' : error.message);
}

// Sin red no se espera a los reintentos de la librería, que tardan medio minuto.
const conRed = fn => async (...a) => { if (navigator.onLine === false) throw new ErrorApp('sin_red'); return fn(...a); };

// Usuario de la sesión guardada en el dispositivo, aunque su permiso haya caducado y no haya red para renovarlo.
export function usuarioGuardado() { try { return JSON.parse(localStorage.getItem('pl-auth'))?.user || null; } catch { return null; } }
export const alCambiarSesion = fn => sb.auth.onAuthStateChange((_e, s) => setTimeout(() => fn(s?.user || null)));
export const entrar = conRed(async () => dato(await sb.auth.signInWithOAuth({
  provider: 'google', options: { redirectTo: location.origin, queryParams: { prompt: 'select_account' } },
})));
export const salir = () => sb.auth.signOut({ scope: 'local' });

const CAMPOS = 'id,codigo,nombre,equipos,creador,creado_en,pl_resultados(partido,gl,gv)';
const armar = l => l && {
  id: l.id, codigo: l.codigo, nombre: l.nombre, equipos: l.equipos, creador: l.creador, creado: l.creado_en,
  resultados: Object.fromEntries(l.pl_resultados.map(r => [r.partido, { gl: r.gl, gv: r.gv }])),
};
export const listar = conRed(async () => dato(await sb.from('pl_ligas').select(CAMPOS).order('creado_en', { ascending: false })).map(armar));
export const leer = conRed(async id => armar(dato(await sb.from('pl_ligas').select(CAMPOS).eq('id', id).maybeSingle())));
export const crear = conRed(async (nombre, equipos) => dato(await sb.rpc('pl_crear', { p_nombre: nombre, p_equipos: equipos })));
export const unirse = conRed(async codigo => dato(await sb.rpc('pl_unirse', { p_codigo: codigo })));
export const verInvitacion = conRed(async codigo => {
  try { return dato(await sb.rpc('pl_ver_invitacion', { p_codigo: codigo }))[0] || null; } catch (e) {
    if (e.codigo === 'sin_funcion') return { nombre: null, miembro: false }; // se pregunta sin saber el nombre
    throw e;
  }
});
export const personas = conRed(async liga => dato(await sb.rpc('pl_personas', { p_liga: liga })));
export const expulsar = conRed(async (liga, persona) => dato(await sb.rpc('pl_expulsar', { p_liga: liga, p_persona: persona })));
export const cambiarCodigo = conRed(async liga => dato(await sb.rpc('pl_cambiar_codigo', { p_liga: liga })));
export const editar = conRed(async (id, nombre, equipos) => dato(await sb.from('pl_ligas').update({ nombre, equipos }).eq('id', id)));
export const borrar = conRed(async id => dato(await sb.from('pl_ligas').delete().eq('id', id)));
export const abandonar = conRed(async (id, usuario) => dato(await sb.from('pl_miembros').delete().eq('liga_id', id).eq('user_id', usuario)));
// r null borra el resultado. base es lo que se veía al anotar: si el servidor tiene otra cosa, devuelve { ok: false, gl, gv } y no la pisa.
export const guardarResultado = conRed(async (liga, partido, r, base) => {
  try {
    return dato(await sb.rpc('pl_anotar', {
      p_liga: liga, p_partido: partido, p_gl: r?.gl ?? null, p_gv: r?.gv ?? null, p_base_gl: base?.gl ?? null, p_base_gv: base?.gv ?? null,
    }));
  } catch (e) { if (e.codigo !== 'sin_funcion') throw e; }
  // Base de datos sin db/002: se mira y se escribe en dos pasos. Es lo mismo salvo que dos personas guarden en el mismo instante.
  const tabla = () => sb.from('pl_resultados');
  const hay = dato(await tabla().select('gl,gv').eq('liga_id', liga).eq('partido', partido).maybeSingle());
  const igual = (a, b) => a?.gl === b?.gl && a?.gv === b?.gv;
  if (igual(hay, r)) return { ok: true };
  if (!igual(hay, base)) return { ok: false, gl: hay?.gl ?? null, gv: hay?.gv ?? null };
  dato(r ? await tabla().upsert({ liga_id: liga, partido, gl: r.gl, gv: r.gv }) : await tabla().delete().eq('liga_id', liga).eq('partido', partido));
  return { ok: true };
});
