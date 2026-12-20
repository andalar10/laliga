/* Configuración de red. La clave "publishable" de Supabase es pública por diseño (va en el navegador).
 * Solo se usa Realtime Broadcast: no se crea ninguna tabla. Si se deja vacío, el juego funciona en
 * "modo prueba" entre pestañas del mismo navegador. */
window.LJ = window.LJ || {};
LJ.config = { audioFicheros: true, supabaseUrl: 'https://fxgjzfpasyxwiegmiwzb.supabase.co', supabaseKey: 'sb_publishable_xR-MTLBo-EU6l7h54jyPYQ_LqmdN71A' };
