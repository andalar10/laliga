// Sesión y datos. Nada de aquí toca la pantalla.
import { CONFIG } from './config.js';

const sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY, {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'pl-auth' },
});

const MENSAJES = {
  sin_red: 'No hay conexión. Comprueba internet y vuelve a intentarlo.',
  sin_google: 'Para usar la app hay que entrar con una cuenta de Google.',
  limite_ligas: 'Has llegado a 200 ligas. Borra alguna antigua para crear otra.',
  liga_llena: 'Esta liga ya tiene 20 personas conectadas.',
};
export class ErrorApp extends Error {
  constructor(codigo) { super(MENSAJES[codigo] || 'No se han podido leer o guardar los datos. Vuelve a intentarlo.'); this.codigo = codigo; }
}
function dato({ data, error }) {
  if (!error) return data;
  throw new ErrorApp(/fetch|network|load failed/i.test(error.message || '') ? 'sin_red' : error.message);
}

export const alCambiarSesion = fn => sb.auth.onAuthStateChange((_e, s) => setTimeout(() => fn(s?.user || null)));
export const entrar = async () => dato(await sb.auth.signInWithOAuth({
  provider: 'google', options: { redirectTo: location.origin, queryParams: { prompt: 'select_account' } },
}));
export const salir = () => sb.auth.signOut({ scope: 'local' });

const CAMPOS = 'id,codigo,nombre,equipos,creador,creado_en,pl_resultados(partido,gl,gv)';
const armar = l => l && {
  id: l.id, codigo: l.codigo, nombre: l.nombre, equipos: l.equipos, creador: l.creador, creado: l.creado_en,
  resultados: Object.fromEntries(l.pl_resultados.map(r => [r.partido, { gl: r.gl, gv: r.gv }])),
};
export const listar = async () => dato(await sb.from('pl_ligas').select(CAMPOS).order('creado_en', { ascending: false })).map(armar);
export const leer = async id => armar(dato(await sb.from('pl_ligas').select(CAMPOS).eq('id', id).maybeSingle()));
export const crear = async (nombre, equipos) => dato(await sb.rpc('pl_crear', { p_nombre: nombre, p_equipos: equipos }));
export const unirse = async codigo => dato(await sb.rpc('pl_unirse', { p_codigo: codigo }));
export const editar = async (id, nombre, equipos) => dato(await sb.from('pl_ligas').update({ nombre, equipos }).eq('id', id));
export const borrar = async id => dato(await sb.from('pl_ligas').delete().eq('id', id));
export const abandonar = async (id, usuario) => dato(await sb.from('pl_miembros').delete().eq('liga_id', id).eq('user_id', usuario));
// r null borra el resultado y el partido vuelve a estar por jugar.
export const guardarResultado = async (liga, partido, r) => dato(r
  ? await sb.from('pl_resultados').upsert({ liga_id: liga, partido, gl: r.gl, gv: r.gv })
  : await sb.from('pl_resultados').delete().eq('liga_id', liga).eq('partido', partido));
