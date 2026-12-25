import * as api from './api.js';
import * as cola from './pendientes.js';
import { CONFIG } from './config.js';
import { jornadas, clasificacion, palmares, jornadaActual, completa, barajar } from './liga.js';
import { el, boton, pintar, titulo, error, decir, hoja, cerrarHojas, conEspera } from './ui.js';

let usuario;            // undefined: aún no se sabe; null: sin sesión
let abierta = null;     // liga en pantalla
let vista = 0;          // jornada que se está mirando
let turno = 0;          // evita que una respuesta tardía pinte sobre otra pantalla
const borradores = {};  // marcadores a medias si se cierra la ventana sin guardar
const NOMBRES_COLOR = ['Rojo', 'Azul', 'Amarillo', 'Verde', 'Naranja', 'Morado'];

const ficha = (e, extra = '') => el('span', { clase: `ficha c${e.c} ${extra}`, 'aria-hidden': 'true' });
const nombres = (liga, ids) => ids.map(i => liga.equipos[i].n).join(' y ');
const fecha = iso => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
const jugados = liga => Object.keys(liga.resultados).length;
const total = liga => (liga.equipos.length === 4 ? 12 : 30);
const cargando = () => pintar(el('main', {}, el('p', { clase: 'cargando', role: 'status' }, 'Cargando…')));

// ---------- Código de invitación: sobrevive a la ida y vuelta por Google ----------
const INVITA = 'pl-invitacion';
const invitacion = new URLSearchParams(location.search).get('liga');
if (invitacion) { try { sessionStorage.setItem(INVITA, invitacion.slice(0, 12)); } catch { /* sin almacenamiento */ } history.replaceState(null, '', '/'); }
function tomarInvitacion() { try { const c = sessionStorage.getItem(INVITA); sessionStorage.removeItem(INVITA); return c; } catch { return null; } }

// ---------- Acceso ----------
function pantallaAcceso() {
  turno++; abierta = null; cerrarHojas();
  pintar(el('main', { clase: 'acceso' }, el('div', { clase: 'papel' },
    titulo('Partidos de liga'),
    el('p', {}, 'El calendario del juego de mesa, sin gastar hojas. Apuntas los goles y la clasificación se calcula sola.'),
    boton('Entrar con Google', conEspera(api.entrar), 'principal'))));
}

// ---------- Mis ligas ----------
async function inicio() {
  const t = ++turno; abierta = null; cerrarHojas(); cargando();
  let ligas;
  try { ligas = (await api.listar()).map(cola.aplicar); } catch (e) {
    if (t === turno) pintar(barra(), el('main', {}, el('div', { clase: 'papel' }, titulo('Mis ligas'), error(e.message), boton('Reintentar', inicio))));
    return;
  }
  if (t !== turno) return;
  pintar(barra(), el('main', {}, el('div', { clase: 'papel' },
    titulo('Mis ligas'),
    ligas.length ? el('ul', { clase: 'ligas' }, ligas.map(filaLiga))
      : el('p', {}, 'Aún no tienes ninguna. Crea la primera con los nombres de quienes jugáis.'),
    boton('Nueva liga', () => formulario(), 'principal'),
    boton('Unirme con un código', pedirCodigo))));
}

function filaLiga(l) {
  const fin = palmares(l.equipos.length, l.resultados).campeon;
  const estado = fin ? `Campeón: ${nombres(l, fin)}` : `${jugados(l)} de ${total(l)} partidos jugados`;
  return el('li', {}, el('button', { type: 'button', clase: 'liga', onclick: () => abrir(l) },
    el('strong', {}, l.nombre), el('span', { clase: 'fichas' }, l.equipos.map(e => ficha(e))),
    el('span', { clase: 'detalle' }, estado), el('span', { clase: 'detalle' }, fecha(l.creado))));
}

function barra(...acciones) {
  return el('header', { clase: 'barra' }, el('span', { clase: 'marca' }, 'Partidos de liga'), acciones,
    boton('Cuenta', () => hoja('Cuenta', cerrar => [el('h2', {}, 'Cuenta'), el('p', { clase: 'correo' }, usuario.email),
      boton('Cerrar sesión', conEspera(api.salir)), boton('Volver', cerrar, 'texto')]), 'mini'));
}

function pedirCodigo() {
  hoja('Unirme a una liga', cerrar => {
    const campo = el('input', { id: 'codigo', maxlength: '8', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', clase: 'codigo' });
    const ok = boton('Unirme', conEspera(async () => {
      const id = campo.value.trim() && await api.unirse(campo.value);
      if (!id) { const e = new Error('No hay ninguna liga con ese código. Son 8 letras y números.'); e.codigo = 'codigo'; throw e; }
      cerrar(); await abrirId(id);
    }), 'principal');
    campo.addEventListener('keydown', e => { if (e.key === 'Enter') ok.click(); });
    return [el('h2', {}, 'Unirme a una liga'), el('label', { for: 'codigo' }, 'Código de la liga'), campo, ok, boton('Cancelar', cerrar, 'texto')];
  });
}

// ---------- Crear, repetir y editar ----------
function formulario({ base = null, editar = false } = {}) {
  turno++; if (!editar) abierta = null; cerrarHojas();
  let n = base?.equipos.length || 4;
  let filas = Array.from({ length: 6 }, (_, i) => ({ n: base?.equipos[i]?.n || '', c: base?.equipos[i]?.c ?? i }));
  // Con 4 equipos copiados, los dos huecos restantes toman los colores libres.
  if (base) { const libres = [0, 1, 2, 3, 4, 5].filter(c => !base.equipos.some(e => e.c === c)); filas.slice(n).forEach((f, i) => { f.c = libres[i] ?? n + i; }); }
  const nombre = el('input', { id: 'nombre', maxlength: '40', autocomplete: 'off', value: editar ? base.nombre : `Liga del ${new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}` });
  const lista = el('ol', { clase: 'equipos' });
  const pintarFilas = () => lista.replaceChildren(...filas.slice(0, n).map((f, i) => el('li', {},
    el('button', { type: 'button', clase: 'color', 'aria-label': `Color de ${f.n || `jugador ${i + 1}`}: ${NOMBRES_COLOR[f.c]}. Cambiar`, onclick: () => {
      // Pasa al color siguiente e intercambia con quien lo tenga: nunca hay dos iguales.
      const nuevo = (f.c + 1) % 6, otro = filas.find(x => x.c === nuevo);
      if (otro) otro.c = f.c;
      f.c = nuevo; pintarFilas(); lista.querySelectorAll('.color')[i].focus();
    } }, ficha(f)),
    el('input', { maxlength: '20', autocomplete: 'off', 'aria-label': `Nombre del jugador ${i + 1}`, placeholder: `Jugador ${i + 1}`, value: f.n, oninput: e => { f.n = e.target.value; } }))));
  pintarFilas();
  const opcion = k => el('label', { clase: 'opcion' }, el('input', { type: 'radio', name: 'n', value: k, checked: k === n, onchange: () => { n = k; pintarFilas(); } }), `${k} equipos`);
  const guardar = conEspera(async () => {
    const equipos = filas.slice(0, n).map((f, i) => ({ n: f.n.trim() || `Jugador ${i + 1}`, c: f.c }));
    const vistos = equipos.map(e => e.n.toLowerCase());
    if (new Set(vistos).size < n) { const e = new Error('Hay dos equipos con el mismo nombre. Cambia uno para distinguirlos.'); e.codigo = 'repetido'; throw e; }
    const titular = nombre.value.trim() || 'Liga';
    if (editar) { await api.editar(base.id, titular, equipos); await abrirId(base.id); } else await abrirId(await api.crear(titular, equipos));
  });
  pintar(barra(), el('main', {}, el('div', { clase: 'papel' },
    titulo(editar ? 'Cambiar nombres' : 'Nueva liga'),
    el('label', { for: 'nombre' }, 'Nombre de la liga'), nombre,
    !editar && el('fieldset', {}, el('legend', {}, '¿Cuántos equipos?'), el('div', { clase: 'opciones' }, opcion(4), opcion(6))),
    el('h2', {}, 'Equipos'),
    el('p', { clase: 'nota' }, 'Toca la ficha para cambiar su color. Si falta gente, pon un rival sin entrenador en su hueco.'),
    lista,
    !editar && boton('Sortear el orden', () => { filas = [...barajar(filas.slice(0, n)), ...filas.slice(n)]; pintarFilas(); decir('Orden sorteado'); }),
    boton(editar ? 'Guardar cambios' : 'Empezar la liga', guardar, 'principal'),
    boton('Cancelar', () => (editar ? abrir(base) : inicio()), 'texto'))));
}

// ---------- Liga ----------
async function abrirId(id) {
  const t = ++turno;
  const l = await api.leer(id);
  if (t !== turno) return;
  if (!l) { decir('Esa liga ya no existe'); return inicio(); }
  abrir(cola.aplicar(l));
}
function abrir(l) { turno++; abierta = l; vista = jornadaActual(l.equipos.length, l.resultados); pintarLiga(); }

const zona = {};
function pintarLiga() {
  cerrarHojas();
  zona.jornada = el('section', { clase: 'papel', 'aria-label': 'Partidos' });
  zona.tabla = el('section', { clase: 'papel', 'aria-label': 'Clasificación' });
  zona.estado = el('p', { clase: 'pendiente', role: 'status' });
  pintar(barra(boton('Mis ligas', inicio, 'mini')), el('main', { clase: 'partida' },
    el('div', { clase: 'cabeza' }, titulo(abierta.nombre), boton('Opciones', opciones, 'mini')), zona.estado, zona.jornada, zona.tabla));
  refrescar();
}
// Repinta sin mover la página ni perder el foco, que puede estar en un partido o en una jornada.
function refrescar() {
  if (!abierta) return;
  const foco = document.activeElement?.dataset?.foco;
  zona.jornada.replaceChildren(...verJornada().filter(Boolean));
  zona.tabla.replaceChildren(...verTabla());
  zona.estado.textContent = cola.hayPendientes(abierta.id) ? 'Hay resultados sin enviar. Están guardados en este dispositivo y se enviarán al volver la conexión.' : '';
  if (foco) document.querySelector(`[data-foco="${foco}"]`)?.focus({ preventScroll: true });
}

function verJornada() {
  const { equipos, resultados } = abierta, js = jornadas(equipos.length), j = js[vista];
  const chip = (x, i) => el('button', { type: 'button', clase: `chip ${completa(x, resultados) ? 'hecha' : ''}`, 'data-foco': `j${i}`,
    'aria-current': i === vista && 'true', 'aria-label': `Jornada ${x.num}${completa(x, resultados) ? ', completa' : ''}`, onclick: () => { vista = i; refrescar(); } }, x.num);
  const tramo = (rotulo, vuelta) => el('div', { clase: 'tramo' }, el('span', {}, rotulo), el('div', { clase: 'chips' }, js.map((x, i) => x.vuelta === vuelta && chip(x, i))));
  const hecha = completa(j, resultados), ultima = vista === js.length - 1;
  return [
    el('nav', { clase: `tramos ${equipos.length === 6 ? 'largos' : ''}`, 'aria-label': 'Jornadas' }, tramo('Ida', false), tramo('Vuelta', true)),
    el('h2', { clase: 'rotulo' }, `${j.num}ª jornada `, el('small', {}, j.vuelta ? 'vuelta' : 'ida')),
    el('div', { clase: 'lados', 'aria-hidden': 'true' }, el('span', {}, 'Local'), el('span', {}, 'Visitante')),
    el('ul', { clase: 'partidos' }, j.partidos.map(m => el('li', {}, partido(m)))),
    hecha && !ultima && el('div', { clase: 'siguiente' }, el('p', {}, 'Jornada completa. Antes de la siguiente, dos turnos extra de fichajes.'),
      boton(`Ir a la ${j.num + 1}ª jornada`, () => { vista++; refrescar(); }, 'principal')),
  ];
}

function partido(m) {
  const { equipos, resultados } = abierta, r = resultados[m.id], a = equipos[m.l], b = equipos[m.v];
  return el('button', { type: 'button', clase: 'partido', 'data-foco': `p${m.id}`, onclick: () => marcador(m),
    'aria-label': r ? `${a.n} ${r.gl}, ${b.n} ${r.gv}. Cambiar resultado` : `${a.n} contra ${b.n}. Anotar resultado` },
  el('span', { clase: `lado ${r && r.gl > r.gv ? 'gana' : ''}` }, ficha(a), el('span', { clase: 'nombre' }, a.n), el('b', { clase: 'gol' }, r ? r.gl : '')),
  el('span', { clase: 'equis' }, '×'),
  el('span', { clase: `lado ${r && r.gv > r.gl ? 'gana' : ''}` }, el('b', { clase: 'gol' }, r ? r.gv : ''), el('span', { clase: 'nombre' }, b.n), ficha(b)));
}

function marcador(m) {
  const liga = abierta, previo = liga.resultados[m.id], clave = `${liga.id}|${m.id}`;
  const r = { ...(borradores[clave] || previo || { gl: 0, gv: 0 }) };
  const columna = (campo, e, donde) => {
    const cifra = el('output', { clase: 'cifra', 'aria-live': 'polite', 'aria-label': `Goles de ${e.n}` }, r[campo]);
    const menos = boton('−', () => sumar(-1), 'paso', { 'aria-label': `Quitar un gol a ${e.n}` });
    const mas = boton('+', () => sumar(1), 'paso mas', { 'aria-label': `Sumar un gol a ${e.n}` });
    const sumar = d => { r[campo] = Math.min(99, Math.max(0, r[campo] + d)); borradores[clave] = r; cifra.textContent = r[campo]; menos.disabled = r[campo] === 0; };
    menos.disabled = r[campo] === 0;
    return el('div', { clase: 'columna' }, el('span', { clase: 'donde' }, donde), ficha(e, 'grande'), el('span', { clase: 'nombre' }, e.n), mas, cifra, menos);
  };
  const poner = valor => {
    delete borradores[clave];
    if (valor) liga.resultados[m.id] = valor; else delete liga.resultados[m.id];
    cola.anotar(liga.id, m.id, valor);
    refrescar();
    if (valor && !jornadas(liga.equipos.length).some(j => !completa(j, liga.resultados)) && !previo) celebrar(liga);
  };
  hoja('Resultado', cerrar => [
    el('h2', {}, 'Resultado'),
    el('div', { clase: 'columnas' }, columna('gl', liga.equipos[m.l], 'Local'), columna('gv', liga.equipos[m.v], 'Visitante')),
    boton('Guardar resultado', () => { cerrar(); poner({ gl: r.gl, gv: r.gv }); }, 'principal'),
    previo && boton('Borrar resultado', () => { cerrar(); poner(null); }),
    boton('Cancelar', () => { delete borradores[clave]; cerrar(); }, 'texto'),
  ]);
}

function celebrar(liga) {
  const p = palmares(liga.equipos.length, liga.resultados);
  hoja('Fin de la liga', cerrar => [
    el('p', { clase: 'donde' }, p.campeon.length > 1 ? 'Empate en cabeza' : 'Campeón de liga'),
    el('div', { clase: 'fichas' }, p.campeon.map(i => ficha(liga.equipos[i], 'grande'))),
    el('h2', { clase: 'ganador' }, nombres(liga, p.campeon)),
    p.subcampeon.length > 0 && el('p', {}, `Subcampeón: ${nombres(liga, p.subcampeon)}`),
    boton('Ver la clasificación', cerrar, 'principal'),
    boton('Jugar otra con los mismos', () => formulario({ base: liga })),
  ]);
}

function verTabla() {
  const { equipos, resultados } = abierta, n = equipos.length, p = palmares(n, resultados);
  const col = (corto, largo, clase) => el('th', { scope: 'col', clase }, el('abbr', { title: largo }, corto));
  const recuadro = (rotulo, ids, espera) => el('div', {}, el('dt', {}, rotulo), el('dd', { clase: ids?.length ? '' : 'vacio' }, ids?.length ? nombres(abierta, ids) : espera));
  return [
    el('h2', { clase: 'rotulo' }, 'Clasificación'),
    el('table', {},
      el('thead', {}, el('tr', {}, col('', 'Puesto'), el('th', { scope: 'col', clase: 'eq' }, 'Equipo'), col('PJ', 'Partidos jugados'), col('G', 'Ganados'),
        col('E', 'Empatados'), col('P', 'Perdidos'), col('GF', 'Goles a favor', 'extra'), col('GC', 'Goles en contra', 'extra'), col('DG', 'Diferencia de goles'), col('Pts', 'Puntos'))),
      el('tbody', {}, clasificacion(n, resultados).map(t => el('tr', { clase: p.campeon?.includes(t.i) ? 'campeon' : '' },
        el('td', {}, jugados(abierta) ? t.puesto : '–'), el('th', { scope: 'row', clase: 'eq' }, el('span', {}, ficha(equipos[t.i]), el('span', { clase: 'nombre' }, equipos[t.i].n))),
        [t.pj, t.g, t.e, t.p].map(x => el('td', {}, x)), el('td', { clase: 'extra' }, t.gf), el('td', { clase: 'extra' }, t.gc),
        el('td', {}, t.dg > 0 ? `+${t.dg}` : String(t.dg).replace('-', '−')), el('td', { clase: 'pts' }, t.pts))))),
    el('p', { clase: 'nota' }, 'Ganar da 3 puntos y empatar 1. Desempata la diferencia de goles y después los goles a favor.'),
    el('dl', { clase: 'palmares' }, recuadro('Campeón de invierno', p.invierno, 'Al acabar la ida'), recuadro('Campeón', p.campeon, 'Al acabar la liga'),
      recuadro('Subcampeón', p.subcampeon, p.campeon ? 'Empate en cabeza' : 'Al acabar la liga')),
  ];
}

function opciones() {
  const liga = abierta, mia = liga.creador === usuario.id;
  hoja('Opciones de la liga', cerrar => {
    const enlace = `${location.origin}/?liga=${liga.codigo}`;
    return [
      el('h2', {}, 'Opciones'),
      el('p', {}, 'Con este código, otra persona puede ver la liga y apuntar resultados desde su móvil.'),
      el('p', { clase: 'codigo' }, liga.codigo),
      boton('Compartir enlace', conEspera(async () => {
        if (navigator.share) { try { await navigator.share({ title: liga.nombre, url: enlace }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        try { await navigator.clipboard.writeText(enlace); decir('Enlace copiado'); cerrar(); } catch { decir(`Comparte el código ${liga.codigo}`); }
      }), 'principal'),
      mia && boton('Cambiar nombres o colores', () => formulario({ base: liga, editar: true })),
      boton('Otra liga con los mismos', () => formulario({ base: liga })),
      boton(mia ? 'Borrar la liga' : 'Salir de la liga', () => { cerrar(); confirmarFin(liga, mia); }, 'peligro'),
      boton('Volver', cerrar, 'texto'),
    ];
  });
}
function confirmarFin(liga, mia) {
  const nombre = mia ? 'Borrar la liga' : 'Salir de la liga';
  hoja(nombre, cerrar => [el('h2', {}, `¿${nombre}?`),
    el('p', {}, mia ? `Se borrarán «${liga.nombre}» y sus resultados para todas las personas que la ven. No se puede deshacer.` : `Dejarás de ver «${liga.nombre}». Podrás volver con su código.`),
    boton(nombre, conEspera(async () => { await (mia ? api.borrar(liga.id) : api.abandonar(liga.id, usuario.id)); await inicio(); }), 'peligro'),
    boton('Cancelar', cerrar, 'texto')]);
}

// ---------- Al día entre varios dispositivos ----------
async function sincronizar() {
  if (!usuario || !abierta || document.hidden) return;
  await cola.enviar();
  const t = turno, id = abierta?.id;
  if (!id || cola.hayPendientes(id)) return;
  try {
    const l = cola.aplicar(await api.leer(id));
    if (t !== turno || abierta?.id !== id) return;
    if (!l) { decir('Esta liga se ha borrado'); return inicio(); }
    if (JSON.stringify(l) === JSON.stringify(abierta)) return;
    const otroNombre = l.nombre !== abierta.nombre;
    Object.assign(abierta, l);
    if (otroNombre) document.querySelector('.cabeza h1').textContent = l.nombre;
    refrescar();
  } catch { /* sin red: se reintenta en la próxima vuelta */ }
}
setInterval(sincronizar, CONFIG.REFRESCO_MS);
document.addEventListener('visibilitychange', sincronizar);
window.addEventListener('online', sincronizar);

// ---------- Arranque ----------
api.alCambiarSesion(async u => {
  if (usuario !== undefined && u?.id === usuario?.id) return;
  usuario = u;
  cola.preparar(u?.id || null, e => { if (e) { decir('Un resultado no se ha podido guardar'); return; } refrescar(); });
  if (!u) return pantallaAcceso();
  cola.enviar();
  const codigo = tomarInvitacion();
  if (codigo) {
    cargando();
    try { const id = await api.unirse(codigo); if (id) return await abrirId(id); decir('Ese enlace ya no vale: la liga no existe'); } catch (e) { decir(e.message); }
  }
  inicio();
});
navigator.serviceWorker?.register('/sw.js').catch(() => {});
