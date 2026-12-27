/* Seguridad de las salas (WebCrypto, sin librerías).
 * - La mesa firma todo lo que envía (ECDSA P-256): nadie puede hacerse pasar por ella ni falsear el estado.
 * - Cada jugador comparte con la mesa una clave propia (ECDH P-256 + HKDF → AES-GCM): sus órdenes van autenticadas y
 *   sus cartas privadas cifradas, así que otro dispositivo de la sala no puede jugar por él ni leerle la mano.
 * - `limpiar` quita del estado recibido cualquier carácter capaz de abrir HTML donde no se espera texto libre. */
(function (G) {
  'use strict';
  const LJ = (G.LJ = G.LJ || {});
  const S = () => { const s = G.crypto && G.crypto.subtle; if (!s) throw new Error('Este navegador no permite salas seguras (hace falta https)'); return s; };
  const te = new TextEncoder(), td = new TextDecoder();
  const EC = (name) => ({ name, namedCurve: 'P-256' });
  const FIRMA = { name: 'ECDSA', hash: 'SHA-256' };
  const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
  const bytes = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));

  /* Pareja de claves {priv, pub (base64), jwk (para guardarla)}. alg = 'ECDSA' | 'ECDH'. */
  async function pareja(alg, jwk) {
    const uso = alg === 'ECDSA' ? ['sign'] : ['deriveBits'];
    if (!jwk) { const k = await S().generateKey(EC(alg), true, alg === 'ECDSA' ? ['sign', 'verify'] : uso); jwk = await S().exportKey('jwk', k.privateKey); }
    const priv = await S().importKey('jwk', jwk, EC(alg), false, uso);
    const p = await S().importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, EC(alg), true, alg === 'ECDSA' ? ['verify'] : []);
    return { priv, pub: b64(await S().exportKey('raw', p)), jwk };
  }
  const firmar = async (k, tx) => b64(await S().sign(FIRMA, k.priv, te.encode(tx)));
  async function verificar(pub, tx, firma) {
    try { const k = await S().importKey('raw', bytes(pub), EC('ECDSA'), false, ['verify']); return await S().verify(FIRMA, k, bytes(firma), te.encode(tx)); } catch (_) { return false; }
  }
  /* Clave común de un jugador y la mesa; `ctx` la ata a la sala, al jugador y a la firma de la mesa. */
  async function comun(mia, pubOtro, ctx) {
    const otra = await S().importKey('raw', bytes(pubOtro), EC('ECDH'), false, []);
    const base = await S().importKey('raw', await S().deriveBits({ name: 'ECDH', public: otra }, mia.priv, 256), 'HKDF', false, ['deriveKey']);
    return S().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode('lj1|' + ctx) }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function sellar(k, aad, o) {
    const iv = G.crypto.getRandomValues(new Uint8Array(12));
    return b64(iv) + '.' + b64(await S().encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(aad) }, k, te.encode(JSON.stringify(o))));
  }
  async function abrir(k, aad, t) {
    const p = String(t).split('.');
    return JSON.parse(td.decode(await S().decrypt({ name: 'AES-GCM', iv: bytes(p[0]), additionalData: te.encode(aad) }, k, bytes(p[1]))));
  }
  /* Huella corta de la mesa: va en el enlace de la sala (#CODIGO.huella) para reconocer a la auténtica. */
  async function huella(pub) { return Array.from(new Uint8Array(await S().digest('SHA-256', bytes(pub)))).slice(0, 10).map((b) => b.toString(16).padStart(2, '0')).join(''); }

  /* Número de 4 cifras de una pantalla: se compara a ojo antes de pasarle la mesa. */
  const numero = async (pub) => String(parseInt((await huella(pub)).slice(0, 8), 16) % 10000).padStart(4, '0');

  /* Textos libres: la interfaz los escapa siempre al pintarlos. El resto son identificadores y no admiten signos de HTML. */
  const LIBRES = { nombre: 1, tx: 1, sig: 1, nm: 1 };
  const MALOS = /[<>"'&`\\]/;
  function limpiar(v, clave, hondo) {
    hondo = hondo || 0; if (hondo > 12) return null;
    if (typeof v === 'string') return LIBRES[clave] ? v.slice(0, 600) : v.replace(/[<>"'&`\\]/g, '').slice(0, 120);
    if (Array.isArray(v)) return v.map((x) => limpiar(x, clave, hondo + 1));
    if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach((k) => { if (k !== '__proto__' && !MALOS.test(k)) o[k] = limpiar(v[k], k, hondo + 1); }); return o; }
    return v;
  }
  /* Id de dispositivo aceptable: ni reservado para el motor (máquinas, rivales, sistema) ni con signos raros. */
  const cidValido = (c) => typeof c === 'string' && /^[a-z0-9]{2,24}$/i.test(c) && !(c in {}) && !/^(bot\d*|rival\d*|sistema)$/i.test(c);

  LJ.cripto = { pareja, firmar, verificar, comun, sellar, abrir, huella, numero, limpiar, cidValido };
  if (typeof module !== 'undefined') module.exports = LJ.cripto;
})(typeof globalThis !== 'undefined' ? globalThis : this);
