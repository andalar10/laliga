/* Rivales de la máquina. Función pura: decidir(e, rng) devuelve la acción que jugaría el bot al que le toca
 * (o null si no le toca a un bot). También mueve los partidos de la fase 2. La mesa (anfitrión) la ejecuta con retardo para que se vea el juego.
 * Estrategia: llenar los 11 huecos titulares gastando el dinero con cabeza (un poco más agresiva o prudente según
 * el "carácter" de cada bot), dar clausulazos solo si compensa y vender lo más barato cuando hay deudas. */
(function (G) {
  'use strict';
  const LJ = (G.LJ = G.LJ || {});
  const Mo = () => LJ.motor;
  const cache = {};
  function minPrecio() { // precio mínimo de la baraja activa (para reservar dinero a los huecos que faltan)
    const id = LJ.mazo.id; if (cache[id] == null) cache[id] = Math.min.apply(null, Object.values(LJ.mazo.jug).map((c) => c.price)); return cache[id];
  }
  const caracter = (id) => { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return 1.3 + (h % 8) / 10; }; // 1.3 … 2.0
  const huecos = (p, pos) => p.slots.filter((s) => !s.carta && (!pos || s.pos === pos)).length;

  function presupuesto(e, p, precio, pos) { // ¿le compensa pagar `precio` por alguien de `pos`?
    const vac = huecos(p); const sitio = huecos(p, pos);
    if (!sitio) return false;
    const reserva = (vac - 1) * minPrecio();
    if (p.dinero - precio < reserva) return false;
    const ultimaVuelta = p.vueltas >= e.opciones.vueltas - 1; // en la última vuelta se gasta sin tanto cálculo
    return ultimaVuelta || precio <= (p.dinero / vac) * caracter(p.id) + 1;
  }
  function mejorFichaje(e, p, ids, precioDe) {
    let mejor = null;
    ids.forEach((id) => { const c = Mo().carta(id); if (!presupuesto(e, p, precioDe(id), c.pos)) return; if (!mejor || c.price > Mo().carta(mejor).price) mejor = id; });
    return mejor;
  }
  const valorFila = (e, p, fila) => e.mercado[fila].reduce((s, id) => { const c = Mo().carta(id); return s + (huecos(p, c.pos) ? c.price : 0); }, 0);

  function decidir(e, rng) {
    rng = rng || Math.random;
    if (e.fase === 'jornadas') return Mo().autoAccion(e); // partidos: tirar el dado por máquinas y rivales sin entrenador
    if ((e.fase !== 'fichajes' && e.fase !== 'extra') || !e.turno) return null;
    const p = Mo().jug(e, e.turno.j); if (!p || !(p.bot || (e.demo && e.demo === p.id))) return null; // en la demo la máquina también juega por la persona hasta la liga
    const t = e.turno;
    if (t.pendiente) {
      if (t.pendiente.tipo === 'fila') return { t: 'elegir_fila', j: p.id, fila: valorFila(e, p, 0) <= valorFila(e, p, 1) ? 0 : 1 };
      if (t.pendiente.tipo === 'deuda') {
        const l = Mo().cartasDe(p).slice().sort((a, b) => Mo().carta(a).price - Mo().carta(b).price);
        return { t: 'vender', j: p.id, carta: l[0] };
      }
      if (t.pendiente.tipo === 'clausulazo') {
        const c = Mo().candidatosClausulazo(e, p).filter((x) => presupuesto(e, p, x.precio, Mo().carta(x.carta).pos) && Mo().carta(x.carta).price >= 12);
        c.sort((a, b) => Mo().carta(b.carta).price - Mo().carta(a.carta).price);
        if (c.length && rng() < 0.75) return { t: 'clausulazo', j: p.id, objetivo: c[0].j, carta: c[0].carta };
        return { t: 'renunciar', j: p.id };
      }
    }
    if (t.paso === 'tirar') {
      // carta «ficha de los descartes»: si hay un descartado que nos interesa
      const fd = p.mano.find((id) => Mo().accion(id).k === 'ficha_descartes');
      if (fd && !(p.sinFichar > 0 || t.noFichar) && e.descartes.length) {
        const m = mejorFichaje(e, p, e.descartes, (id) => Mo().carta(id).price);
        if (m) return { t: 'jugar_carta', j: p.id, carta: fd, objetivo: m };
      }
      return { t: 'tirar', j: p.id };
    }
    // ya ha tirado: ¿puede fichar?
    if (!(p.sinFichar > 0 || t.noFichar) && t.permiso && t.permiso.restantes > 0 && huecos(p)) {
      const m = mejorFichaje(e, p, Mo().fichajesPosibles(e, p), (id) => Mo().precioFichaje(e, p, id));
      if (m) return { t: 'fichar', j: p.id, carta: m };
      // nada que le guste: renovar el mercado con una carta si la tiene
      const em = p.mano.find((id) => Mo().accion(id).k === 'elim_mercado');
      if (em && !t.usoRenovar) { return { t: 'jugar_carta', j: p.id, carta: em }; }
      const ef = p.mano.find((id) => Mo().accion(id).k === 'elim_fila');
      if (ef && !t.usoRenovar) return { t: 'jugar_carta', j: p.id, carta: ef, fila: valorFila(e, p, 0) <= valorFila(e, p, 1) ? 0 : 1 };
    }
    return { t: 'terminar', j: p.id };
  }
  LJ.bots = { decidir };
  if (typeof module !== 'undefined') module.exports = LJ.bots;
})(typeof globalThis !== 'undefined' ? globalThis : this);
