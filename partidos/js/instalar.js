// Instalar la app. Chrome y Edge ofrecen su propio instalador; en iPhone y en otros navegadores se explica cómo hacerlo.
import { el, boton, hoja } from './ui.js';

let evento = null;
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const esIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); evento = e; });
window.addEventListener('appinstalled', () => { evento = null; document.querySelectorAll('.instalar').forEach(b => b.remove()); });

const pasos = () => (esIos()
  ? ['Abre esta página en Safari.', 'Pulsa el botón Compartir.', 'Elige «Añadir a pantalla de inicio».']
  : /android/i.test(navigator.userAgent)
    ? ['Abre esta página en Chrome.', 'Pulsa el menú de los tres puntos, arriba a la derecha.', 'Elige «Instalar app» o «Añadir a pantalla de inicio».']
    : ['Abre esta página en Chrome o Edge.', 'Pulsa el icono de instalar, a la derecha de la barra de direcciones.']);

export const botonInstalar = clase => !instalada() && boton('Instalar app', async () => {
  if (evento) { const e = evento; evento = null; await e.prompt(); return; } // cada aviso del navegador vale una sola vez
  hoja('Instalar la app', cerrar => [el('img', { clase: 'logo', src: '/iconos/app-192.png', alt: '', width: '96', height: '96' }), el('h2', {}, 'Instalar la app'), el('p', {}, 'Tendrás su icono y se abrirá a pantalla completa.'),
    el('ol', { clase: 'pasos' }, pasos().map(p => el('li', {}, p))), boton('Entendido', cerrar, 'principal')]);
}, `instalar ${clase || ''}`);
