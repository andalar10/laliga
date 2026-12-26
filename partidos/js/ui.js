// Construcción de elementos sin innerHTML: todo texto entra como texto.
export function el(etiqueta, props = {}, ...hijos) {
  const n = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'clase') n.className = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...hijos.flat(Infinity).filter(h => h != null && h !== false));
  return n;
}
export const boton = (texto, onclick, clase = '', extra = {}) => el('button', { type: 'button', clase: `boton ${clase}`, onclick, ...extra }, texto);

const raiz = document.getElementById('app');
export function pintar(...hijos) { if (conAccion) callar(); raiz.replaceChildren(...hijos); window.scrollTo(0, 0); raiz.querySelector('h1')?.focus({ preventScroll: true }); }
export const titulo = texto => el('h1', { tabindex: '-1' }, texto);
export const error = texto => el('p', { clase: 'fallo', role: 'alert' }, texto);

const voz = el('div', { clase: 'globo', role: 'status' });
document.body.append(voz);
let reloj, conAccion = false;
export function callar() { clearTimeout(reloj); voz.classList.remove('visible'); conAccion = false; }
// Con accion = [rótulo, función] lleva un botón, dura más y espera mientras se está usando.
export function decir(texto, accion) {
  callar(); conAccion = !!accion;
  // Una ventana abierta tapa todo lo que hay fuera de ella: el aviso se pone dentro.
  ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(voz);
  voz.replaceChildren(texto, ...(accion ? [boton(accion[0], () => { callar(); accion[1](); }, 'deshacer')] : []));
  voz.classList.add('visible');
  const ocultar = () => { if (accion && voz.matches(':focus-within, :hover')) reloj = setTimeout(ocultar, 1500); else callar(); };
  reloj = setTimeout(ocultar, accion ? 8000 : 3500);
}

// Ventana modal nativa: el foco queda dentro, Escape la cierra y vuelve a donde estaba.
export function hoja(nombre, montar) {
  const d = el('dialog', { 'aria-label': nombre });
  const cerrar = () => d.close();
  d.addEventListener('close', () => {
    if (d.contains(voz)) document.body.append(voz);
    d.remove();
    // Si el botón que abrió la ventana ya no existe, el foco pasa a la que queda debajo: con mando no se puede perder.
    if (document.activeElement === document.body) [...document.querySelectorAll('dialog[open]')].pop()?.querySelector('button')?.focus();
  });
  d.addEventListener('click', e => { if (e.target === d) cerrar(); });
  d.append(el('div', { clase: 'hoja' }, montar(cerrar)));
  document.body.append(d); d.showModal();
  return d;
}
export const cerrarHojas = () => document.querySelectorAll('dialog').forEach(d => d.close());

// Evita dobles pulsaciones, dice qué está pasando y enseña el error junto al botón que ha fallado.
export const conEspera = (fn, ocupado) => async e => {
  const b = e.currentTarget, texto = b.textContent;
  b.parentElement.querySelector(':scope > .fallo')?.remove();
  b.disabled = true; b.setAttribute('aria-busy', 'true');
  if (ocupado) b.textContent = ocupado;
  try { await fn(); } catch (err) { if (!err.codigo) console.error(err); if (b.isConnected) b.before(error(err.codigo ? err.message : 'Algo ha fallado. Vuelve a intentarlo.')); }
  finally { b.disabled = false; b.removeAttribute('aria-busy'); b.textContent = texto; if (b.isConnected && document.activeElement === document.body) b.focus({ preventScroll: true }); }
};
// Al corregir un campo, el error anterior deja de tener sentido.
document.addEventListener('input', e => e.target.closest('.papel, .hoja')?.querySelectorAll('.fallo').forEach(f => f.remove()));
