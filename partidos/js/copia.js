// Última copia de las ligas en el dispositivo: abre al instante y funciona sin conexión. Se borra al cerrar sesión.
const clave = usuario => `pl-copia|${usuario}`;
export function leerCopia(usuario) { try { return JSON.parse(localStorage.getItem(clave(usuario))); } catch { return null; } }
export function guardarCopia(usuario, ligas) { try { localStorage.setItem(clave(usuario), JSON.stringify(ligas)); } catch { /* sin almacenamiento */ } }
export function actualizarCopia(usuario, liga) {
  const otras = (leerCopia(usuario) || []).filter(l => l.id !== liga.id);
  guardarCopia(usuario, [liga, ...otras].sort((a, b) => b.creado.localeCompare(a.creado)));
}
export function borrarCopias() { try { Object.keys(localStorage).filter(k => k.startsWith('pl-copia|')).forEach(k => localStorage.removeItem(k)); } catch { /* sin almacenamiento */ } }
