// Resultados anotados que aún no han llegado al servidor. Se guardan en el dispositivo para no perderlos si falla internet
// o se cierra la app, y se reenvían solos. Clave: usuario|liga|partido. Valor: { r: nuevo, base: lo que se veía al anotar }.
import { guardarResultado } from './api.js';

const CLAVE = 'pl-pendientes';
const DEFINITIVOS = ['sin_permiso', 'partido_inexistente', 'marcador_malo']; // insistir no sirve
let cola = {};
try { cola = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { /* sin almacenamiento */ }
let usuario = null, enviando = false, otraVez = false, cambios = 0, avisar = () => {};
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(cola)); } catch { /* sin almacenamiento */ } };
const mias = () => Object.keys(cola).filter(k => k.startsWith(`${usuario}|`));
const quitar = k => { delete cola[k]; guardar(); };

// fn recibe { fallo } si algo se rechaza, { choque } si otra persona apuntó otra cosa, o {} al terminar.
export function preparar(id, fn) { usuario = id; avisar = fn; }
export const hayPendientes = liga => mias().some(k => k.split('|')[1] === liga);
// Sube con cada anotación: sirve para descartar lecturas del servidor que empezaron antes.
export const marca = () => cambios;
// Lo anotado aquí manda sobre lo que diga el servidor hasta que se envíe.
export function aplicar(liga) {
  if (!liga) return liga;
  for (const k of mias()) {
    const [, l, p] = k.split('|');
    if (l !== liga.id) continue;
    if (cola[k].r) liga.resultados[p] = cola[k].r; else delete liga.resultados[p];
  }
  return liga;
}
export function anotar(liga, partido, r, base) {
  const k = `${usuario}|${liga}|${partido}`;
  cola[k] = { r, base: cola[k] ? cola[k].base : base || null };
  cambios++; guardar();
  return enviar();
}

export async function enviar() {
  if (!usuario) return;
  if (enviando) { otraVez = true; return; } // p. ej. vuelve la red en pleno intento fallido: se repite al terminar
  enviando = true;
  let k;
  const vistos = new Set();
  try {
    while ((k = mias().find(x => !vistos.has(x)))) {
      const item = cola[k], [, liga, partido] = k.split('|');
      try {
        const res = await guardarResultado(liga, Number(partido), item.r, item.base);
        cambios++;
        if (res.ok) {
          if (cola[k] === item) quitar(k); else { cola[k].base = item.r; guardar(); } // se cambió mientras se enviaba
        } else {
          const mio = cola[k].r, suyo = res.gl == null ? null : { gl: res.gl, gv: res.gv };
          quitar(k); avisar({ choque: { liga, partido: Number(partido), mio, suyo } });
        }
      } catch (e) {
        if (DEFINITIVOS.includes(e.codigo)) { quitar(k); avisar({ fallo: e }); continue; }
        vistos.add(k); // sin red o servidor con problemas: sigue guardado para la próxima vuelta
        if (e.codigo === 'sin_red') break;
      }
    }
  } finally { enviando = false; avisar({}); }
  if (otraVez) { otraVez = false; return enviar(); }
}
