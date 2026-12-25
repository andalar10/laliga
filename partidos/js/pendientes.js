// Resultados anotados que aún no han llegado al servidor. Se guardan en el dispositivo para no perderlos si falla internet
// o se cierra la app, y se reenvían solos. Clave: usuario|liga|partido.
import { guardarResultado } from './api.js';

const CLAVE = 'pl-pendientes';
let cola = {};
try { cola = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { /* sin almacenamiento */ }
let usuario = null, enviando = false, avisar = () => {};
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(cola)); } catch { /* sin almacenamiento */ } };
const mias = () => Object.keys(cola).filter(k => k.startsWith(`${usuario}|`));

export function preparar(id, fn) { usuario = id; avisar = fn; }
export const hayPendientes = liga => mias().some(k => k.split('|')[1] === liga);
// Lo anotado aquí manda sobre lo que diga el servidor hasta que se envíe.
export function aplicar(liga) {
  if (!liga) return liga;
  for (const k of mias()) {
    const [, l, p] = k.split('|');
    if (l !== liga.id) continue;
    if (cola[k]) liga.resultados[p] = cola[k]; else delete liga.resultados[p];
  }
  return liga;
}
export function anotar(liga, partido, r) { cola[`${usuario}|${liga}|${partido}`] = r; guardar(); return enviar(); }

export async function enviar() {
  if (enviando || !usuario) return;
  enviando = true;
  try {
    for (let k; (k = mias()[0]);) {
      const r = cola[k], [, liga, partido] = k.split('|');
      try { await guardarResultado(liga, Number(partido), r); } catch (e) {
        if (e.codigo === 'sin_red' || /jwt|token/i.test(e.codigo || '')) break;
        // Rechazado de verdad (por ejemplo, la liga ya no existe): insistir no sirve.
        delete cola[k]; guardar(); avisar(e); continue;
      }
      if (cola[k] === r) { delete cola[k]; guardar(); }
    }
  } finally { enviando = false; avisar(); }
}
