"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // data/lexicon.es.json
  var lexicon_es_default = {
    schema: 1,
    id: "base",
    entries: [
      { term: "VAR", say: "var" },
      { term: "GK", say: "portero" },
      { term: "DT", say: "entrenador" },
      { term: "MVP", say: "eme uve pe" },
      { term: "UEFA", say: "uefa" },
      { term: "FIFA", say: "fifa" },
      { term: "LALIGA", say: "la liga" },
      { term: "LaLiga", say: "la liga" },
      { term: "TV", say: "televisión" },
      { term: "FC Barcelona", say: "Barcelona" },
      { term: "RCD Espanyol", say: "Español" },
      { term: "Espanyol", say: "Español" },
      { term: "Getafe CF", say: "Getafe" },
      { term: "Sevilla FC", say: "Sevilla" },
      { term: "Valencia CF", say: "Valencia" },
      { term: "Villarreal CF", say: "Villarreal" },
      { term: "CA Osasuna", say: "Osasuna" },
      { term: "Elche CF", say: "Elche" },
      { term: "Levante UD", say: "Levante" },
      { term: "Málaga CF", say: "Málaga" },
      { term: "RC Deportivo", say: "Deportivo de La Coruña" },
      { term: "Racing Santander", say: "Racing de Santander" },
      { term: "Athletic Club", say: "Átletic Club" },
      { term: "Haaland", say: "Jáland" },
      { term: "Mbappé", say: "Embapé" },
      { term: "Courtois", say: "Curtuá" },
      { term: "Tchouaméni", say: "Chuamení" },
      { term: "Bellingham", say: "Béllingam" },
      { term: "Jobe Bellingham", say: "Yob Béllingam" },
      { term: "Rüdiger", say: "Rúdiguer" },
      { term: "Militão", say: "Militáu" },
      { term: "Vinícius Jr.", say: "Vinisius Yúnior" },
      { term: "Vini Jr.", say: "Vini Yúnior" },
      { term: "Rodrygo", say: "Rodrigo" },
      { term: "Arda Güler", say: "Arda Guler" },
      { term: "Huijsen", say: "Jáusen" },
      { term: "Alexander-Arnold", say: "Alexánder Árnold" },
      { term: "Kounde", say: "Kundé" },
      { term: "Koundé", say: "Kundé" },
      { term: "De Jong", say: "De Yong" },
      { term: "Raphinha", say: "Rafiña" },
      { term: "Lamine Yamal", say: "Lamín Yamal" },
      { term: "Joan Garcia", say: "Yoán García" },
      { term: "Joan García", say: "Yoán García" },
      { term: "Sørloth", say: "Sórlot" },
      { term: "Le Normand", say: "Le Normán" },
      { term: "Hancko", say: "Janco" },
      { term: "Gerard Moreno", say: "Yerar Moreno" },
      { term: "Ez Abde", say: "Es Abde" },
      { term: "Lo Celso", say: "Lo Chelso" },
      { term: "Mikautadze", say: "Mikautadse" },
      { term: "Buonanotte", say: "Buonanote" },
      { term: "Foyth", say: "Foit" },
      { term: "xG", say: "goles esperados" },
      { term: "hat-trick", say: "jat tric", ignoreCase: true },
      { term: "penalty", say: "penalti", ignoreCase: true },
      { term: "offside", say: "fuera de juego", ignoreCase: true },
      { term: "derby", say: "derbi", ignoreCase: true }
    ]
  };

  // src/types.ts
  var INTENSITIES = ["low", "normal", "high", "critical"];

  // src/cadence.ts
  var BASE_INTENSITY = {
    kickoff: "normal",
    lineup: "low",
    possession: "low",
    pass: "low",
    back_pass: "low",
    turnover: "normal",
    dribble: "normal",
    shot: "high",
    block: "high",
    save: "high",
    miss: "high",
    goal: "critical",
    own_goal: "critical",
    penalty_for: "critical",
    penalty_against: "critical",
    penalty_saved: "critical",
    free_kick: "high",
    corner: "normal",
    red_card: "critical",
    var_check: "high",
    var_disallowed: "critical",
    dice_roll: "low",
    added_time: "high",
    half_time: "normal",
    full_time: "high"
  };
  function phaseOf(c) {
    if (!c) return "middle";
    if (c.added !== void 0) return "added";
    if (c.minute <= 10) return "opening";
    if (c.minute >= 40 && c.minute <= 45) return "before_break";
    return c.minute >= 80 ? "late" : "middle";
  }
  var up = (i, n = 1) => INTENSITIES[Math.max(0, Math.min(3, INTENSITIES.indexOf(i) + n))];
  function resolveIntensity(e) {
    if (e.intensity) return e.intensity;
    const base = BASE_INTENSITY[e.type];
    const ph = phaseOf(e.clock);
    const diff = e.score ? Math.abs(e.score.home - e.score.away) : 0;
    if ((ph === "late" || ph === "added" && (e.clock?.minute ?? 0) >= 90) && diff <= 1 && base !== "low") return up(base);
    if (diff >= 4) return base === "critical" ? "high" : base === "high" ? "normal" : base;
    return base;
  }
  var sentences = (t) => t.match(/[^.!?…]+(?:[.!?…]+|$)/gu)?.map((x) => x.trim()).filter(Boolean) ?? [t];
  var bare = (s) => s.replace(/^[¡¿]+/, "").replace(/[.!?…]+$/, "").trim();
  var cap = (s) => s.replace(/^(\P{L}*)(\p{L})/u, (_m, a, b) => a + b.toLocaleUpperCase("es"));
  function applyCadence(tts, intensity, clock) {
    const ss = sentences(tts);
    const question = (s) => s.includes("?");
    let out;
    switch (intensity) {
      case "low":
        out = ss.map((s) => question(s) ? s : s.endsWith("…") ? s : cap(bare(s).replace(/[¡!]/g, "")) + ".");
        break;
      case "normal":
        out = ss;
        break;
      case "high":
        out = ss.map((s, i) => i === 0 && s.split(" ").length <= 8 && !question(s) && !/[¡!…]/.test(s) ? "¡" + cap(bare(s)) + "!" : s);
        break;
      case "critical":
        out = ss.map((s, i) => i === 0 && !question(s) && !s.endsWith("…") && !s.includes("¡") ? "¡" + cap(bare(s)) + "!" : s);
        if (out.length > 1 && phaseOf(clock) !== "added" && out[0].endsWith("!")) out[0] += " …";
        break;
    }
    return out.join(" ").replace(/\s{2,}/g, " ").trim();
  }

  // src/numbers.ts
  var U = [
    "cero",
    "uno",
    "dos",
    "tres",
    "cuatro",
    "cinco",
    "seis",
    "siete",
    "ocho",
    "nueve",
    "diez",
    "once",
    "doce",
    "trece",
    "catorce",
    "quince",
    "dieciséis",
    "diecisiete",
    "dieciocho",
    "diecinueve",
    "veinte",
    "veintiuno",
    "veintidós",
    "veintitrés",
    "veinticuatro",
    "veinticinco",
    "veintiséis",
    "veintisiete",
    "veintiocho",
    "veintinueve"
  ];
  var D = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
  var C = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];
  function numberToWords(n) {
    if (!Number.isInteger(n) || n < 0 || n > 999999) return String(n);
    if (n < 30) return U[n];
    if (n < 100) return D[Math.floor(n / 10)] + (n % 10 ? " y " + U[n % 10] : "");
    if (n === 100) return "cien";
    if (n < 1e3) return C[Math.floor(n / 100)] + (n % 100 ? " " + numberToWords(n % 100) : "");
    const miles = Math.floor(n / 1e3), resto = n % 1e3;
    return (miles === 1 ? "mil" : apocope(numberToWords(miles)) + " mil") + (resto ? " " + numberToWords(resto) : "");
  }
  function apocope(words) {
    return words.replace(/veintiuno$/, "veintiún").replace(/\buno$/, "un");
  }
  function decimalToWords(raw) {
    const [i = "0", f = ""] = raw.split(/[.,]/);
    if (!f) return numberToWords(Number(i));
    const ceros = f.length - f.replace(/^0+/, "").length;
    const cola = f.slice(ceros);
    return [numberToWords(Number(i)), "coma", ...Array(ceros).fill("cero"), ...cola ? [numberToWords(Number(cola))] : []].join(" ");
  }
  var scoreToWords = (a, b) => numberToWords(a) + " a " + numberToWords(b);
  var formationToWords = (parts) => parts.map(numberToWords).join(" ");

  // src/lexicon.ts
  var nfc = (s) => s.normalize("NFC");
  var escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  var isObj = (x) => typeof x === "object" && x !== null && !Array.isArray(x);
  function parseLexiconFile(raw, layer) {
    const issues = [];
    const file = { schema: 1, id: layer, entries: [], remove: [] };
    if (!isObj(raw) || raw.schema !== 1 || !Array.isArray(raw.entries)) {
      issues.push({ layer, message: 'Formato no válido: se esperaba { "schema": 1, "id", "entries": [] }' });
      return { file, issues };
    }
    if (typeof raw.id === "string") file.id = raw.id;
    if (Array.isArray(raw.remove)) file.remove = raw.remove.filter((x) => typeof x === "string").map(nfc);
    const seen = /* @__PURE__ */ new Set();
    for (const e of raw.entries) {
      if (!isObj(e) || typeof e.term !== "string" || typeof e.say !== "string" || !e.term.trim() || !e.say.trim()) {
        issues.push({ layer: file.id, message: "Entrada sin «term» o «say»: " + JSON.stringify(e) });
        continue;
      }
      const term = nfc(e.term.trim());
      if (/[<>\[\]{}]/.test(e.say)) {
        issues.push({ layer: file.id, term, message: "«say» no puede llevar etiquetas ni corchetes" });
        continue;
      }
      if (seen.has(term)) {
        issues.push({ layer: file.id, term, message: "Repetida en la misma capa: vale la primera" });
        continue;
      }
      seen.add(term);
      const entry = { term, say: nfc(e.say.trim()) };
      if (e.ignoreCase === true) entry.ignoreCase = true;
      if (isObj(e.engines)) {
        const eng = {};
        for (const k of ["webspeech", "elevenlabs"]) {
          const v = e.engines[k];
          if (v === null || typeof v === "string") eng[k] = v;
        }
        entry.engines = eng;
      }
      file.entries.push(entry);
    }
    return { file, issues };
  }
  function buildLexicon(rawLayers) {
    const exact = /* @__PURE__ */ new Map();
    const issues = [];
    const layers = [];
    for (const { id, data } of rawLayers) {
      const { file, issues: bad } = parseLexiconFile(data, id);
      issues.push(...bad);
      layers.push(file.id);
      for (const t of file.remove ?? []) exact.delete(t);
      for (const e of file.entries) exact.set(e.term, e);
    }
    const folded = /* @__PURE__ */ new Map();
    for (const e of exact.values()) if (e.ignoreCase) folded.set(e.term.toLocaleLowerCase("es"), e);
    const anyCase = (t) => [...t].map((c) => {
      const lo = c.toLocaleLowerCase("es"), up2 = c.toLocaleUpperCase("es");
      return lo !== up2 && up2.length === 1 ? "[" + lo + up2 + "]" : escapeRe(c);
    }).join("");
    const source = [...exact.values()].sort((a, b) => b.term.length - a.term.length || (a.term < b.term ? -1 : 1)).map((e) => e.ignoreCase ? anyCase(e.term) : escapeRe(e.term)).join("|");
    return {
      layers,
      issues,
      source,
      lookup: (t) => exact.get(t) ?? folded.get(t.toLocaleLowerCase("es")),
      entries: () => [...exact.values()]
    };
  }
  async function loadLexicon(base, urls, fetcher = fetch) {
    const extra = await Promise.all(urls.map(async (url) => {
      try {
        const r = await fetcher(url);
        return r.ok ? { id: url, data: await r.json() } : { id: url, miss: "HTTP " + r.status };
      } catch (e) {
        return { id: url, miss: String(e) };
      }
    }));
    const ok = extra.filter((x) => "data" in x);
    const lex = buildLexicon([{ id: "base", data: base }, ...ok]);
    for (const x of extra) if ("miss" in x) lex.issues.push({ layer: x.id, message: "No cargada: " + x.miss });
    return lex;
  }
  var sayFor = (e, engine) => {
    const v = e.engines?.[engine];
    return v === void 0 ? e.say : v === null ? e.term : v;
  };

  // src/preprocess.ts
  var L = "(?<![\\p{L}\\p{N}])";
  var R = "(?![\\p{L}\\p{N}])";
  var DASH = "[-–—]";
  var CUE_FORMATION = /(?:formaci[oó]n|sistema|dibujo|t[aá]ctica|esquema|m[oó]dulo|planta(?:do)? con|juegan? con|defensa de)\s*(?:de\s+|un\s+|el\s+|:\s*|\(\s*)?$/iu;
  var CUE_RANGE = /(?:minutos?|jornadas?|dorsales|del|entre)\s+(?:el\s+|la\s+)?$/iu;
  var CUE_SHOOTOUT = /(?:tanda|penaltis|penales)[^.!?]{0,25}$/iu;
  var DEFAULT_OUTFIELD = [4, 6, 7, 10];
  var FEM = /^\s+(?:jornadas?|tarjetas?|ocasiones|victorias?|derrotas?|paradas?|asistencias?|veces|vez|faltas?|vueltas?|cartas?)(?!\p{L})/iu;
  var MASC = /^\s+(?:goles|gol|puntos?|minutos?|partidos?|jugadores|jugador|cambios?|equipos?|millones|tiros?|pases?|c[oó]rners?|penaltis?|metros?|dados?)(?!\p{L})/iu;
  var int = (s) => Number(s ?? 0);
  function minuteWords(min, added) {
    if (added === void 0) return numberToWords(min);
    return added ? numberToWords(min) + " más " + numberToWords(int(added)) : "descuento";
  }
  function hyphenated(raw, before, o) {
    const n = raw.split(/[-–—]/).map(Number);
    const sum = n.reduce((a, b) => a + b, 0);
    const outfield = o.outfield ?? DEFAULT_OUTFIELD;
    if (n.length === 2) {
      const [a, b] = n;
      if (CUE_RANGE.test(before) && a < b) return numberToWords(a) + " a " + numberToWords(b);
      if (o.score && (a === o.score.home && b === o.score.away || a === o.score.away && b === o.score.home)) return scoreToWords(a, b);
      if (CUE_SHOOTOUT.test(before)) return scoreToWords(a, b);
      if (CUE_FORMATION.test(before)) return formationToWords(n);
      return scoreToWords(a, b);
    }
    const plausible = n.every((x) => x >= 1 && x <= 6) && outfield.includes(sum);
    return plausible || CUE_FORMATION.test(before) ? formationToWords(n) : n.map(numberToWords).join(", ");
  }
  function dice(m) {
    const g = m.groups ?? {};
    const count = int(g.count || "1"), sides = int(g.sides), mod = g.mod?.replace(/\s/g, "");
    let s = (count === 1 ? "un" : numberToWords(count)) + (count === 1 ? " dado de " : " dados de ") + numberToWords(sides);
    if (mod) s += (mod[0] === "-" || mod[0] === "−" ? " menos " : " más ") + numberToWords(int(mod.slice(1)));
    if (g.res) s += ": " + numberToWords(int(g.res)) + (count === 1 && sides === 20 && int(g.res) === 20 && !mod ? " natural" : "");
    return s;
  }
  var rule = (kind, src, say, flags = "giuy") => ({ kind, re: new RegExp(src, flags), say });
  var compiled = /* @__PURE__ */ new WeakMap();
  function rulesFor(lexicon) {
    let rs = compiled.get(lexicon);
    if (!rs) {
      const lex = lexicon.source ? [rule("lexicon", L + "(?:" + lexicon.source + ")" + R, (m, _b, _a, o) => {
        const e = o.lexicon.lookup(m[0]);
        return e ? sayFor(e, o.engine) : null;
      }, "uy")] : [];
      compiled.set(lexicon, rs = [...lex, ...RULES]);
    }
    return rs;
  }
  var RULES = [
    // d20 · 2d6+3 · 1d20 = 18 · d20: 20
    rule("dice", L + "(?<count>\\d{1,2})?d(?<sides>4|6|8|10|12|20|100)(?:\\s?(?<mod>[+−-]\\s?\\d{1,2}))?(?:\\s?[=:]\\s?(?<res>\\d{1,3}))?" + R, dice),
    rule("xg", L + "(\\d{1,2}[.,]\\d{1,2})\\s?xG" + R, (m) => decimalToWords(m[1]) + " goles esperados"),
    rule("xg", L + "xG\\s?(?:de\\s|:\\s?|=\\s?)?(\\d{1,2}[.,]\\d{1,2})" + R, (m) => "goles esperados: " + decimalToWords(m[1])),
    // 90+3' · 45+2 · 90+ · 45'
    rule("minute", L + "(45|90|105|120)\\s?\\+\\s?(\\d{1,2})?(?:\\s?['’′])?" + R, (m) => minuteWords(int(m[1]), m[2] ?? "")),
    rule("minute", "\\+\\s?(\\d{1,3})\\s?['’′]", (m) => "más " + numberToWords(int(m[1]))),
    rule("minute", L + "(\\d{1,3})\\s?['’′](?!\\p{L})", (m, b) => /(?<!\p{L})los\s+$/iu.test(b) ? apocope(numberToWords(int(m[1]))) + " minutos" : (/minuto\s+$/iu.test(b) ? "" : "minuto ") + numberToWords(int(m[1]))),
    rule("minute", L + "min\\.?\\s?(\\d{1,3})" + R, (m) => "minuto " + numberToWords(int(m[1]))),
    rule("shirt", "(?:#|n\\.?[ºo°]\\s?)(\\d{1,2})" + R, (m, b) => (/dorsal\s+$/iu.test(b) ? "" : "dorsal ") + numberToWords(int(m[1]))),
    rule("number", L + "(\\d{1,2})[-/](\\d{1,2})[-/](\\d{4})" + R, (m) => numberToWords(int(m[1])) + " del " + numberToWords(int(m[2])) + " de " + numberToWords(int(m[3]))),
    rule("formation", L + "\\d{1,2}(?:" + DASH + "\\d{1,2}){1,4}" + R, (m, b, _a, o) => hyphenated(m[0], b, o)),
    rule("number", L + "(\\d{1,3})\\s?M(?:\\s?€)?" + R, (m) => m[1] === "1" ? "un millón" : apocope(numberToWords(int(m[1]))) + " millones", "uy"),
    rule("number", L + "(\\d{1,3})\\s?%", (m) => numberToWords(int(m[1])) + " por ciento"),
    rule("number", L + "\\d+[.,]\\d+" + R, (m) => decimalToWords(m[0])),
    rule("number", L + "\\d{1,6}" + R, (m, _b, a) => {
      const w = numberToWords(int(m[0]));
      return FEM.test(a) ? w.replace(/uno$/, "una") : MASC.test(a) ? apocope(w) : w;
    }),
    rule("emoji", "(?:\\p{Extended_Pictographic}|[\\u{1F1E6}-\\u{1F1FF}\\u{1F3FB}-\\u{1F3FF}\\u{FE0F}\\u{200D}\\u{20E3}])+", () => " ")
  ];
  function saySpan(raw, s, o) {
    if (s.say !== void 0) return s.say;
    const n = (raw.match(/\d+/g) ?? []).map(Number);
    switch (s.kind) {
      case "score":
        return n.length >= 2 ? scoreToWords(n[0], n[1]) : raw;
      case "formation":
        return formationToWords(n);
      case "minute":
        return n.length ? minuteWords(n[0], raw.includes("+") ? String(n[1] ?? "") : void 0) : raw;
      case "xg":
        return decimalToWords(raw);
      case "shirt":
      case "dice":
      case "number":
        return n.length === 1 ? numberToWords(n[0]) : raw;
      case "name":
      case "team": {
        const e = o.lexicon.lookup(raw);
        if (e) return sayFor(e, o.engine);
        return preprocess(raw, { lexicon: o.lexicon, engine: o.engine }).text;
      }
      default:
        return raw;
    }
  }
  function plainWords(s) {
    return s.replace(/(?<!\p{L})(g)o{2,}l(?!\p{L})/giu, (_m, g) => g + "ooool").replace(/(?<!\p{L})\p{Lu}{4,}(?:\s+\p{Lu}+)*(?!\p{L})/gu, (w) => w.toLocaleLowerCase("es"));
  }
  function preprocess(input, o) {
    const src = nfc(input);
    const spans = [...o.spans ?? []].sort((a, b) => a.start - b.start);
    const rules = rulesFor(o.lexicon);
    const tokens = [];
    let out = "", plain = "", i = 0, k = 0;
    const flush = () => {
      out += plainWords(plain);
      plain = "";
    };
    const push = (t) => {
      flush();
      tokens.push(t);
      out += t.say;
      i = t.end;
    };
    while (i < src.length) {
      while (k < spans.length && spans[k].start < i) k++;
      const sp = spans[k];
      if (sp && sp.start === i && sp.end > i) {
        const raw = src.slice(i, sp.end);
        push({ start: i, end: sp.end, raw, say: saySpan(raw, sp, o), kind: sp.kind });
        k++;
        continue;
      }
      const limit = sp ? sp.start : src.length;
      let best = null;
      for (const ru of rules) {
        ru.re.lastIndex = i;
        const m = ru.re.exec(src);
        if (!m || !m[0] || i + m[0].length > limit) continue;
        if (best && m[0].length <= best.end - best.start) continue;
        const say = ru.say(m, src.slice(Math.max(0, i - 40), i), src.slice(i + m[0].length, i + m[0].length + 24), o);
        if (say !== null) best = { start: i, end: i + m[0].length, raw: m[0], say, kind: ru.kind };
      }
      if (best) {
        push(best);
        continue;
      }
      const cp = String.fromCodePoint(src.codePointAt(i));
      plain += cp;
      i += cp.length;
    }
    flush();
    return { text: tidy(out), tokens };
  }
  function tidy(s) {
    return s.replace(/[«»"“”*_]/g, "").replace(/(?<!\p{L})([Dd])e el (?=equipo (?:local|visitante))/gu, "$1el ").replace(/(?<!\p{L})([Aa]) el (?=equipo (?:local|visitante))/gu, "$1l ").replace(/en el minuto descuento|minuto descuento/giu, (m) => /^en/i.test(m) ? "en el descuento" : "descuento").replace(/([Mm]inuto) minuto /g, "$1 ").replace(/\(\s*([^()]*?)\s*\)/g, ", $1,").replace(/[¡]{2,}/g, "¡").replace(/!{2,}/g, "!").replace(/\?{2,}/g, "?").replace(/\.{3,}|…/g, "…").replace(/\s+([,.;:!?…])/g, "$1").replace(/,\s*(?=[,.;:!?…])/g, "").replace(/([¡¿])\s+/g, "$1").replace(/^[\s,;:]+/, "").replace(/\s{2,}/g, " ").trim();
  }

  // src/templates.ts
  var T = (type, rows) => rows.map((r, i) => typeof r === "string" ? { id: type + "." + (i + 1), type, text: r } : { id: type + "." + (i + 1), type, text: r[0], when: r[1] });
  var TEMPLATES = [
    ...T("kickoff", [
      "¡Rueda el balón! {team} contra {rival}.",
      "¡Arranca el partido! Saca {team}, espera {rival}.",
      "¡Muy buenas, amigos del fútbol! {team} y {rival} ya están en juego.",
      "Todo listo. El árbitro pita y mueve {team}."
    ]),
    ...T("lineup", [
      "{team} sale con un {formation}.",
      "Dibujo de {team}: {formation}.",
      "{formation} para {team}, con {keeper} bajo palos.",
      "El entrenador apuesta por el {formation}."
    ]),
    ...T("possession", [
      "{player} controla el balón.",
      "La tiene {player}.",
      "Balón para {player}, que levanta la cabeza.",
      "{player} pide calma y toca.",
      "Aparece {player} para dar salida.",
      ["Minuto {minute}. {player} no quiere perder ni un segundo.", { phase: ["late", "added"], situation: ["behind", "level"] }],
      ["{player} la duerme. A {team} no le corre ninguna prisa.", { phase: ["late", "added"], situation: ["ahead"] }]
    ]),
    ...T("pass", [
      "{player} abre el juego para {assist}.",
      "{player} toca en corto con {assist}.",
      "Buen pase de {player} hacia {assist}.",
      "{player} filtra el balón y lo recibe {assist}.",
      "Combinan {player} y {assist}.",
      ["¡Qué pase de {player}! Deja a {assist} con metros por delante.", { minIntensity: "normal" }]
    ]),
    ...T("back_pass", ["{player} la juega atrás.", "{player} no lo ve claro y retrasa.", "Vuelta a empezar: {player} cede atrás.", "{player} se apoya en {keeper} y el equipo respira."]),
    ...T("turnover", [
      "{player} pierde el balón.",
      "¡Pérdida de {player}! Recupera {rival}.",
      "Se complica {player} y la jugada se esfuma.",
      "{opponent} se la roba a {player}.",
      "Balón dividido… y se lo queda {rival}.",
      ["¡Pérdida peligrosísima de {player} a estas alturas!", { phase: ["late", "added"] }]
    ]),
    ...T("dribble", ["¡Se va {player}!", "{player} encara, amaga… ¡y se marcha!", "{player} deja atrás a {opponent}.", "Regate de {player} y hay ventaja."]),
    ...T("shot", [
      "¡{player} arma la pierna y dispara!",
      "¡Remate de {player}!",
      "¡Se la juega {player}!",
      "Tira {player}… ¡va a puerta!",
      "¡{player} busca el palo largo! Responde {keeper}…",
      "Controla {player}, se perfila… ¡y chuta!",
      ["¡La que tiene {player}, solo ante {keeper}!", { minXg: 0.35 }],
      ["Lo intenta {player} desde muy lejos…", { maxXg: 0.06 }],
      ["¡{player}, en el {minute}! Puede ser la última…", { phase: ["added"] }]
    ]),
    ...T("block", ["¡Se cruza {opponent} y tapa el disparo!", "¡Bloquea {opponent}! Ese balón llevaba veneno.", "¡{opponent} pone el cuerpo y salva a los suyos!"]),
    ...T("save", [
      "¡Paradón de {keeper}!",
      "¡{keeper} dice que no!",
      "¡Mano salvadora de {keeper}!",
      "¡Vuela {keeper} y la saca!",
      "{keeper} le niega el gol a {player}.",
      "¡Qué reflejos de {keeper}!",
      ["¡{keeper} sostiene a {team} en el {minute}!", { phase: ["late", "added"] }],
      ["Sin problemas para {keeper}.", { maxXg: 0.1, maxIntensity: "high" }]
    ]),
    ...T("miss", ["¡Fuera! Se lamenta {player}.", "{player} la manda arriba.", "¡Se marcha lamiendo el palo!", "Perdona {player}.", ["¡Increíble! ¡Lo que acaba de fallar {player}!", { minXg: 0.35 }]]),
    ...T("goal", [
      "¡Gooool de {team}! Marca {player}. {score}.",
      "¡Goool! ¡Gol de {player}! {team} lo celebra: {score}.",
      "¡Gooool! {player} bate a {keeper}. {score}.",
      "¡Gol, gol, gol! {player} no perdona. {score}.",
      "¡Gooool! {assist} la pone y {player} la manda a la red. {score}.",
      ["¡Gooool! ¡Se abre la lata! {player} estrena el marcador: {score}.", { effect: ["opener"] }],
      ["¡Gooool! ¡Empata {team}! {player} pone el {score}.", { effect: ["equaliser"] }],
      ["¡Goool de {player}! ¡{team} se pone por delante! {score}.", { effect: ["takes_lead"] }],
      ["¡Gol de {player}! {team} recorta y se mete en el partido: {score}.", { effect: ["pulls_one_back"] }],
      ["¡Otro más! {player} amplía la cuenta: {score}.", { effect: ["extends"] }],
      ["¡Gooool en el {minute}! ¡{player} desata la locura! {score}.", { phase: ["late", "added"], effect: ["equaliser", "takes_lead", "opener"] }],
      ["¡Gol al filo del descanso! {player} golpea donde más duele: {score}.", { phase: ["before_break"] }]
    ]),
    ...T("own_goal", ["¡Gol en propia puerta! {player} la desvía sin querer. {score}.", "¡Ay, qué desgracia! {player} marca en su portería. {score}.", "¡En propia! No se lo cree {player}. {score}."]),
    ...T("penalty_for", ["¡Penalti! ¡Penalti a favor de {team}!", "¡Cae {player} en el área y el árbitro señala los once metros!", "¡Penalti! {player} coge el balón… Silencio en la grada.", ["¡Penalti en el {minute}! ¡Madre mía!", { phase: ["late", "added"] }]]),
    ...T("penalty_against", ["¡Penalti en contra de {team}! Derriba {player}.", "¡Penalti! Llega tarde {player}. Se le viene encima a {team}.", "¡El árbitro no duda: penalti para {rival}!", ["¡Penalti en contra en el {minute}! ¡Qué golpe para {team}!", { phase: ["late", "added"] }]]),
    ...T("penalty_saved", ["¡Lo para! ¡{keeper} detiene el penalti!", "¡{keeper} adivina el lado! ¡Penalti parado!", "¡No, no, no! ¡{keeper} gana el duelo desde los once metros!"]),
    ...T("free_kick", ["Falta al borde del área. {player} coloca el balón…", "{player} mide la barrera…", "Libre directo para {team}. Lo mira {player}…"]),
    ...T("corner", ["Córner para {team}. Saca {player}.", "Todos al área: córner de {player}.", "{player} levanta la mano y pone el córner.", ["Córner en el {minute}. ¡Sube hasta el portero!", { phase: ["added"], situation: ["behind"] }]]),
    ...T("red_card", ["¡Roja! ¡A la calle {player}!", "¡Roja directa para {player}! {team} se queda con uno menos.", "¡Expulsión de {player}! Cambia el partido."]),
    ...T("var_check", ["Atención, revisa el VAR.", "El árbitro se lleva la mano al oído: habla el VAR.", "Nadie celebra todavía. Lo mira el VAR…"]),
    ...T("var_disallowed", ["¡El VAR anula el gol! Sigue {score}.", "¡No vale! El VAR lo anula: {score}.", "¡Gol anulado! El marcador vuelve a {score}."]),
    ...T("dice_roll", [
      "Sale un {dice}.",
      "El dado dice {dice}.",
      "{dice} en el dado.",
      "{player} tira y saca un {dice}.",
      "Un {dice} para {player}.",
      ["¡Tirada perfecta de {player}: {dice}!", { natural: "max" }],
      ["¡Pifia! Un {dice} para {player}.", { natural: "min" }]
    ]),
    ...T("added_time", ["El cuarto árbitro levanta el cartelón: {added} de descuento.", "{added} más. ¡Todavía hay partido!"]),
    ...T("half_time", ["Descanso. {team}, {homeScore}; {rival}, {awayScore}.", "Se llega al descanso con {score}.", "Todos al vestuario: {score}."]),
    ...T("full_time", ["¡Final! {team}, {homeScore}; {rival}, {awayScore}.", "¡Se acabó! El marcador no se mueve: {score}.", "¡Pita el árbitro y termina el partido! {score}."])
  ];

  // src/director.ts
  function hash32(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    h ^= h >>> 16;
    h = Math.imul(h, 73244475);
    return (h ^ h >>> 16) >>> 0;
  }
  var minuteText = (c) => c.minute + (c.added === void 0 ? "" : "+" + (c.added || ""));
  function slotsOf(e, teamSpeech) {
    const s = {};
    const name = (k, v) => {
      if (v) s[k] = { text: v, kind: "name" };
    };
    const team = (k, t) => {
      if (t) s[k] = teamSpeech === "role" ? { text: t.name, kind: "team", say: t.side === "home" ? "el equipo local" : "el equipo visitante" } : { text: t.name, kind: "team" };
    };
    name("player", e.player);
    name("assist", e.assist);
    name("opponent", e.opponent);
    name("keeper", e.keeper);
    team("team", e.team);
    team("rival", e.rival);
    if (e.score) {
      s.score = { text: e.score.home + "-" + e.score.away, kind: "score" };
      if (e.team?.side !== "away") {
        s.homeScore = { text: String(e.score.home), kind: "number" };
        s.awayScore = { text: String(e.score.away), kind: "number" };
      }
    }
    if (e.formation) s.formation = { text: e.formation, kind: "formation" };
    if (e.clock) s.minute = { text: minuteText(e.clock), kind: "minute" };
    if (e.xg !== void 0) s.xg = { text: e.xg.toFixed(2).replace(".", ","), kind: "xg" };
    if (e.shirt !== void 0) s.shirt = { text: String(e.shirt), kind: "shirt" };
    if (e.dice) s.dice = { text: String(e.dice.result), kind: "dice", ...e.dice.result === 1 ? { say: "uno" } : {} };
    if (e.addedMinutes !== void 0) s.added = e.addedMinutes === 1 ? { text: "1 minuto", kind: "number", say: "un minuto" } : { text: e.addedMinutes + " minutos", kind: "literal" };
    return s;
  }
  var VAR = /\{(\w+)\}/g;
  var varsOf = (t) => [...t.matchAll(VAR)].map((m) => m[1]);
  function render(text, slots) {
    let display = "", last = 0;
    const spans = [];
    for (const m of text.matchAll(VAR)) {
      display += text.slice(last, m.index).normalize("NFC");
      const slot = slots[m[1]];
      if (!slot) throw new Error("Falta la variable {" + m[1] + "}");
      const v = slot.text.normalize("NFC");
      if (slot.kind !== "literal") spans.push({ start: display.length, end: display.length + v.length, kind: slot.kind, ...slot.say === void 0 ? {} : { say: slot.say } });
      display += v;
      last = m.index + m[0].length;
    }
    display += text.slice(last).normalize("NFC");
    return { display, spans };
  }
  function goalEffect(e) {
    if (e.type !== "goal" || !e.score || !e.team) return void 0;
    const [own, other] = e.team.side === "home" ? [e.score.home, e.score.away] : [e.score.away, e.score.home];
    if (own + other === 1) return "opener";
    if (own === other) return "equaliser";
    if (own < other) return "pulls_one_back";
    return own - other === 1 ? "takes_lead" : "extends";
  }
  function matches(c, e, intensity) {
    if (!c) return true;
    const lvl = INTENSITIES.indexOf(intensity);
    if (c.phase && !c.phase.includes(phaseOf(e.clock))) return false;
    if (c.minIntensity && lvl < INTENSITIES.indexOf(c.minIntensity)) return false;
    if (c.maxIntensity && lvl > INTENSITIES.indexOf(c.maxIntensity)) return false;
    if (c.situation) {
      if (!e.score || !e.team) return false;
      const d = (e.score.home - e.score.away) * (e.team.side === "home" ? 1 : -1);
      if (!c.situation.includes(d > 0 ? "ahead" : d < 0 ? "behind" : "level")) return false;
    }
    if (c.effect) {
      const g = goalEffect(e);
      if (!g || !c.effect.includes(g)) return false;
    }
    if (c.minXg !== void 0 && (e.xg === void 0 || e.xg < c.minXg)) return false;
    if (c.maxXg !== void 0 && (e.xg === void 0 || e.xg > c.maxXg)) return false;
    if (c.natural && (!e.dice || (e.dice.count ?? 1) !== 1 || e.dice.result !== (c.natural === "max" ? e.dice.sides : 1))) return false;
    return true;
  }
  var Director = class {
    constructor(o) {
      __publicField(this, "used", /* @__PURE__ */ new Map());
      __publicField(this, "n", 0);
      __publicField(this, "lastOpening", "");
      __publicField(this, "o");
      this.o = { ...o };
    }
    /** Cambia de diccionario sin perder el historial de frases ni cortar lo que suena. */
    setLexicon(l) {
      this.o.lexicon = l;
    }
    candidates(e) {
      const slots = slotsOf(e, this.o.teamSpeech ?? "name");
      const it = resolveIntensity(e);
      return (this.o.templates ?? TEMPLATES).filter((t) => t.type === e.type && matches(t.when, e, it) && varsOf(t.text).every((v) => v in slots));
    }
    line(e) {
      const intensity = resolveIntensity(e);
      const slots = slotsOf(e, this.o.teamSpeech ?? "name");
      const all = this.candidates(e);
      if (!all.length) throw new Error("Sin plantilla para «" + e.type + "» con los datos del evento " + e.id);
      const byAge = [...all].sort((a, b) => (this.used.get(a.id) ?? -1) - (this.used.get(b.id) ?? -1));
      const rest = byAge.slice(0, Math.max(1, Math.ceil(all.length / 2)));
      const oldest = this.used.get(rest[0].id) ?? -1;
      const fresh = byAge.filter((t) => rest.includes(t) || (this.used.get(t.id) ?? -1) === oldest);
      const opening = (t) => t.text.split(/\s+/).slice(0, 2).join(" ").toLocaleLowerCase("es");
      const varied = fresh.filter((t) => opening(t) !== this.lastOpening);
      const pool = varied.length ? varied : fresh;
      const w = (t) => (t.weight ?? 1) * (t.when ? 3 : 1);
      let r = hash32(e.id + "|" + e.type) / 4294967296 * pool.reduce((s, t) => s + w(t), 0);
      const pick = pool.find((t) => (r -= w(t)) < 0) ?? pool[pool.length - 1];
      this.used.set(pick.id, this.n++);
      this.lastOpening = opening(pick);
      return this.renderWith(pick, e, intensity, slots);
    }
    renderWith(t, e, intensity = resolveIntensity(e), slots = slotsOf(e, this.o.teamSpeech ?? "name")) {
      const { display, spans } = render(t.text, slots);
      return { eventId: e.id, type: e.type, display_text: display, tts_text: this.speak(display, intensity, e, spans), intensity, templateId: t.id };
    }
    /** Texto libre (por ejemplo, las frases que ya escribe tu motor): usa las reglas de contexto. */
    raw(id, display, intensity, ctx = {}, spans = []) {
      return { eventId: id, type: "raw", display_text: display, tts_text: this.speak(display, intensity, ctx, spans), intensity };
    }
    speak(display, intensity, e, spans) {
      const o = { lexicon: this.o.lexicon, engine: this.o.engine, spans };
      if (e.score) o.score = e.score;
      if (this.o.outfield) o.outfield = this.o.outfield;
      return applyCadence(preprocess(display, o).text, intensity, e.clock);
    }
  };

  // src/queue.ts
  var rank = (p) => INTENSITIES.indexOf(p);
  var DEFAULT_TTL = { low: 2500, normal: 5e3, high: 8e3, critical: 2e4 };
  var PriorityAudioQueue = class {
    constructor(o = {}) {
      __publicField(this, "pending", []);
      __publicField(this, "current", null);
      __publicField(this, "seq", 0);
      __publicField(this, "running", false);
      __publicField(this, "wake", null);
      __publicField(this, "now");
      __publicField(this, "o");
      this.now = o.now ?? Date.now;
      this.o = { fadeMs: o.fadeMs ?? 120, graceMs: o.graceMs ?? 700, ttl: o.ttl ?? DEFAULT_TTL, catchUpRate: o.catchUpRate ?? 1.06, maxPending: o.maxPending ?? 6 };
    }
    get size() {
      return this.pending.length;
    }
    get playing() {
      return this.current?.e.item.id ?? null;
    }
    enqueue(item) {
      const prep = new AbortController();
      const e = { item, seq: this.seq++, at: this.now(), prep, ready: item.prepare(prep.signal).catch(() => null) };
      const p = rank(item.priority);
      if (item.priority === "critical") this.dropWhere((x) => rank(x.item.priority) < 2);
      else if (item.priority === "high") this.dropWhere((x) => x.item.priority === "low");
      this.pending.push(e);
      while (this.pending.length > this.o.maxPending) {
        const worst = [...this.pending].sort((a, b) => rank(a.item.priority) - rank(b.item.priority) || a.seq - b.seq)[0];
        this.dropWhere((x) => x === worst);
      }
      if (this.current && p > rank(this.current.e.item.priority)) this.maybeInterrupt(e);
      this.wake?.();
      void this.run();
    }
    /** Silencio inmediato: botón de voz, salir del partido… */
    clear() {
      this.dropWhere(() => true);
      this.current?.stop.abort("interrupted");
    }
    maybeInterrupt(e) {
      const wait = (e.item.notBefore ?? 0) - this.now();
      if (wait > 0) {
        setTimeout(() => {
          if (this.pending.includes(e) && this.current && rank(e.item.priority) > rank(this.current.e.item.priority)) this.maybeInterrupt(e);
        }, wait);
        return;
      }
      void e.ready.then((clip) => {
        const c = this.current;
        if (!clip || !c || !this.pending.includes(e) || rank(e.item.priority) <= rank(c.e.item.priority)) return;
        if (e.item.priority !== "critical" && c.durationMs !== void 0 && c.startedAt + c.durationMs - this.now() < this.o.graceMs) return;
        c.stop.abort("interrupted");
      });
    }
    dropWhere(f, why = "dropped") {
      const out = this.pending.filter(f);
      if (!out.length) return;
      this.pending = this.pending.filter((x) => !out.includes(x));
      for (const x of out) {
        x.prep.abort(why);
        x.item.onEnd?.(why);
      }
    }
    next() {
      const t = this.now();
      this.dropWhere((x) => t > Math.max(x.at, x.item.notBefore ?? 0) + (x.item.ttlMs ?? this.o.ttl[x.item.priority]), "expired");
      const due = this.pending.filter((x) => (x.item.notBefore ?? 0) <= t);
      if (due.length) {
        due.sort((a, b) => rank(b.item.priority) - rank(a.item.priority) || a.seq - b.seq);
        return due[0];
      }
      return this.pending.length ? { waitMs: Math.min(...this.pending.map((x) => x.item.notBefore ?? 0)) - t } : null;
    }
    async run() {
      if (this.running) return;
      this.running = true;
      try {
        for (let n = this.next(); n; n = this.next()) {
          if ("waitMs" in n) {
            const ms = n.waitMs;
            await new Promise((ok) => {
              const t = setTimeout(ok, ms);
              this.wake = () => {
                clearTimeout(t);
                ok();
              };
            });
            this.wake = null;
            continue;
          }
          const e = n;
          const clip = await Promise.race([e.ready, new Promise((ok) => {
            this.wake = () => ok("wake");
          })]);
          this.wake = null;
          if (clip === "wake") continue;
          if (!this.pending.includes(e)) continue;
          const better = this.next();
          if (better && !("waitMs" in better) && better !== e && rank(better.item.priority) > rank(e.item.priority)) continue;
          if (!this.pending.includes(e)) continue;
          this.pending = this.pending.filter((x) => x !== e);
          if (!clip) {
            e.item.onEnd?.("failed");
            continue;
          }
          const stop = new AbortController();
          const backlog = this.pending.some((x) => (x.item.notBefore ?? 0) <= this.now());
          this.current = { e, stop, startedAt: this.now(), ...clip.durationMs === void 0 ? {} : { durationMs: clip.durationMs } };
          e.item.onStart?.();
          let why = "done";
          try {
            await clip.play({ rate: backlog && rank(e.item.priority) < 2 ? this.o.catchUpRate : 1, signal: stop.signal, fadeMs: this.o.fadeMs });
            if (stop.signal.aborted) why = "interrupted";
          } catch {
            why = "failed";
          }
          this.current = null;
          e.item.onEnd?.(why);
        }
      } finally {
        this.running = false;
      }
    }
  };

  // src/voice.ts
  var P = (stability, similarity, style, speed, pitch, tag) => tag ? { stability, similarity, style, speed, pitch, tag } : { stability, similarity, style, speed, pitch };
  var BY_INTENSITY = {
    low: P(0.65, 0.75, 0, 1, 1),
    normal: P(0.5, 0.75, 0.15, 1.05, 1),
    high: P(0.38, 0.75, 0.35, 1.12, 1.1, "[excited]"),
    critical: P(0.28, 0.75, 0.55, 1.15, 1.2, "[shouting]")
  };
  var BY_EVENT = {
    // El penalti se cuenta despacio y tenso; el grito se guarda para el desenlace.
    penalty_for: { stability: 0.42, style: 0.4, speed: 0.98, pitch: 1.05, tag: "[tense]" },
    penalty_against: { stability: 0.45, style: 0.35, speed: 0.96, pitch: 0.97, tag: "[tense]" },
    free_kick: { speed: 1, pitch: 1, tag: "[tense]" },
    var_check: { stability: 0.55, style: 0.2, speed: 0.98, pitch: 1, tag: "[tense]" },
    own_goal: { stability: 0.4, style: 0.35, speed: 1.02, pitch: 0.95, tag: "[disappointed]" },
    red_card: { stability: 0.42, style: 0.35, speed: 1.05, pitch: 1, tag: "[serious]" }
  };
  function voiceFor(type, intensity) {
    const base = BY_INTENSITY[intensity];
    const ev = type === "raw" ? void 0 : BY_EVENT[type];
    return ev ? { ...base, ...ev } : { ...base };
  }
  var MODEL_SETTINGS = {
    eleven_v4: ["stability", "similarity"],
    eleven_v4_turbo: ["stability", "similarity"],
    eleven_flash_v2_5: ["stability", "similarity", "style", "speed"],
    eleven_multilingual_v2: ["stability", "similarity", "style", "speed"]
  };
  var MODELS_WITH_TAGS = /* @__PURE__ */ new Set(["eleven_v4", "eleven_v4_turbo"]);
  function effectiveSettings(engine, model, v) {
    const r = (x) => Math.round(x * 100) / 100;
    if (engine === "webspeech") return { speed: r(v.speed), pitch: r(v.pitch) };
    const out = {};
    for (const k of MODEL_SETTINGS[model] ?? ["stability", "similarity"]) out[k] = r(v[k]);
    return out;
  }

  // src/narrator.ts
  var Narrator = class {
    constructor(o) {
      __publicField(this, "enabled", true);
      __publicField(this, "queue");
      __publicField(this, "o");
      __publicField(this, "director");
      __publicField(this, "alt");
      this.o = o;
      this.queue = new PriorityAudioQueue(o.queue);
      this.director = new Director({ ...o, engine: o.provider.voice.engine });
      this.alt = o.fallback ? new Director({ ...o, engine: o.fallback.voice.engine }) : null;
    }
    /** Evento estructurado → frase con variedad. Devuelve la línea para la crónica aunque la voz esté apagada. */
    narrate(e, s = {}) {
      const line = this.director.line(e);
      this.speak(line, s, { ...e.clock ? { clock: e.clock } : {}, ...e.score ? { score: e.score } : {} });
      return line;
    }
    /** Frase ya escrita por tu motor. */
    sayRaw(id, display, intensity, s = {}, ctx = {}, spans = []) {
      const line = this.director.raw(id, display, intensity, ctx, spans);
      this.speak(line, s, ctx);
      return line;
    }
    /** Deja en caché lo que probablemente vendrá (las seis caras del dado, la alineación…). */
    async prefetch(lines) {
      const ac = new AbortController();
      for (const l of lines) await this.o.provider.prepare({ text: l.tts_text, settings: voiceFor(l.type, l.intensity) }, ac.signal).catch(() => null);
    }
    setLexicon(l) {
      this.director.setLexicon(l);
      this.alt?.setLexicon(l);
    }
    stop() {
      this.queue.clear();
    }
    speak(line, s, ctx) {
      if (!this.enabled || !line.tts_text) return;
      const settings = voiceFor(line.type, line.intensity);
      this.queue.enqueue({
        id: line.eventId,
        priority: line.intensity,
        ...s,
        prepare: async (signal) => {
          const a = await this.o.provider.prepare({ text: line.tts_text, settings }, signal).catch(() => null);
          if (a || signal.aborted || !this.o.fallback || !this.alt) return a;
          return this.o.fallback.prepare({ text: this.alt.raw(line.eventId, line.display_text, line.intensity, ctx).tts_text, settings }, signal);
        },
        onStart: () => {
          this.o.onDuck?.(true);
          this.o.onLine?.(line, "start");
        },
        onEnd: (why) => {
          if (this.queue.size === 0) this.o.onDuck?.(false);
          this.o.onLine?.(line, why);
        }
      });
    }
  };

  // src/cacheKey.ts
  var CACHE_SCHEMA = 1;
  function canonical(x) {
    if (Array.isArray(x)) return "[" + x.map(canonical).join(",") + "]";
    if (x && typeof x === "object") return "{" + Object.entries(x).filter(([, v]) => v !== void 0).sort(([a], [b]) => a < b ? -1 : 1).map(([k, v]) => JSON.stringify(k) + ":" + canonical(v)).join(",") + "}";
    return JSON.stringify(x);
  }
  var engineText = (text, v, s) => (v.audioTags && s.tag ? s.tag + " " : "") + text;
  async function cacheKey(i) {
    const payload = canonical({
      v: CACHE_SCHEMA,
      t: engineText(i.text, i.voice, i.settings).normalize("NFC").replace(/\s+/g, " ").trim(),
      e: i.voice.engine,
      m: i.voice.model,
      o: i.voice.voiceId,
      l: i.voice.language,
      f: i.voice.format,
      s: effectiveSettings(i.voice.engine, i.voice.model, i.settings),
      k: i.take ?? 0
    });
    const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
    return [...new Uint8Array(h)].slice(0, 20).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  // src/providers.ts
  var estimateMs = (text, speed) => Math.round((350 + text.length * 68) / speed);
  var WebSpeechProvider = class _WebSpeechProvider {
    constructor(language = "es-ES") {
      __publicField(this, "voice");
      __publicField(this, "cancelledAt", 0);
      this.voice = { engine: "webspeech", voiceId: "device", model: "device", language, format: "none", audioTags: false };
    }
    static available() {
      return typeof speechSynthesis !== "undefined" && typeof SpeechSynthesisUtterance !== "undefined";
    }
    pick() {
      const vs = speechSynthesis.getVoices();
      const lang = this.voice.language.toLowerCase();
      const score = (v) => {
        const l = v.lang.toLowerCase().replace("_", "-");
        if (!l.startsWith(lang.slice(0, 2))) return -1;
        return (l === lang ? 10 : 0) + (/natural|neural|premium|enhanced|mejorada/i.test(v.name) ? 5 : 0) + (v.localService ? 1 : 0);
      };
      return vs.filter((v) => score(v) >= 0).sort((a, b) => score(b) - score(a))[0];
    }
    async prepare(r) {
      if (!_WebSpeechProvider.available() || !r.text) return null;
      const est = estimateMs(r.text, r.settings.speed);
      return {
        durationMs: est,
        play: ({ rate, signal }) => new Promise((ok) => {
          const u = new SpeechSynthesisUtterance(r.text);
          u.lang = this.voice.language;
          const v = this.pick();
          if (v) u.voice = v;
          u.rate = Math.min(1.4, r.settings.speed * rate);
          u.pitch = r.settings.pitch;
          let fin = false;
          const end = () => {
            if (fin) return;
            fin = true;
            clearTimeout(dog);
            signal.removeEventListener("abort", cut);
            ok();
          };
          const cut = () => {
            speechSynthesis.cancel();
            this.cancelledAt = Date.now();
            end();
          };
          const dog = setTimeout(() => {
            speechSynthesis.cancel();
            end();
          }, est * 2 + 3e3);
          u.onend = end;
          u.onerror = end;
          if (signal.aborted) {
            end();
            return;
          }
          signal.addEventListener("abort", cut, { once: true });
          setTimeout(() => {
            if (!fin) speechSynthesis.speak(u);
          }, Date.now() - this.cancelledAt < 80 ? 80 : 0);
        })
      };
    }
  };
  var ClipCache = class {
    constructor(name = "narrador-audio-v1", maxMem = 40, maxDisk = 400) {
      __publicField(this, "mem", /* @__PURE__ */ new Map());
      __publicField(this, "name");
      __publicField(this, "maxMem");
      __publicField(this, "maxDisk");
      this.name = name;
      this.maxMem = maxMem;
      this.maxDisk = maxDisk;
    }
    getMem(k) {
      const b = this.mem.get(k);
      if (b) {
        this.mem.delete(k);
        this.mem.set(k, b);
      }
      return b;
    }
    setMem(k, b) {
      this.mem.set(k, b);
      if (this.mem.size > this.maxMem) this.mem.delete(this.mem.keys().next().value);
    }
    url(k) {
      return new URL("/__narrador/" + k, location.origin).href;
    }
    async getDisk(k) {
      try {
        const r = await (await caches.open(this.name)).match(this.url(k));
        return r ? await r.arrayBuffer() : null;
      } catch {
        return null;
      }
    }
    async setDisk(k, data) {
      try {
        const c = await caches.open(this.name);
        await c.put(this.url(k), new Response(data));
        const ks = await c.keys();
        for (const old of ks.slice(0, Math.max(0, ks.length - this.maxDisk))) await c.delete(old);
      } catch {
      }
    }
  };
  var CloudProvider = class {
    constructor(o) {
      __publicField(this, "voice");
      __publicField(this, "o");
      __publicField(this, "cache");
      __publicField(this, "manifest", null);
      __publicField(this, "inflight", /* @__PURE__ */ new Map());
      __publicField(this, "stats", { mem: 0, disk: 0, static: 0, network: 0, miss: 0 });
      this.o = o;
      this.voice = o.voice;
      this.cache = o.cache ?? new ClipCache();
    }
    async prepare(r, signal) {
      const key = await cacheKey({ text: r.text, voice: this.voice, settings: r.settings, ...r.take === void 0 ? {} : { take: r.take } });
      let p = this.inflight.get(key);
      if (!p) {
        p = this.resolve(key, r).finally(() => this.inflight.delete(key));
        this.inflight.set(key, p);
      }
      const buf = await p;
      return buf && !signal.aborted ? this.playable(buf) : null;
    }
    async resolve(key, r) {
      const ctx = this.o.audio.context();
      if (!ctx) return null;
      const hit = this.cache.getMem(key);
      if (hit) {
        this.stats.mem++;
        return hit;
      }
      let data = await this.cache.getDisk(key);
      if (data) this.stats.disk++;
      else {
        data = await this.fromStatic(key);
        if (data) this.stats.static++;
        else {
          data = await this.fromNetwork(r);
          if (!data) {
            this.stats.miss++;
            return null;
          }
          this.stats.network++;
        }
        void this.cache.setDisk(key, data.slice(0));
      }
      try {
        const b = await ctx.decodeAudioData(data);
        this.cache.setMem(key, b);
        return b;
      } catch {
        return null;
      }
    }
    async fromStatic(key) {
      const base = this.o.staticBase;
      if (!base) return null;
      const f = this.o.fetcher ?? fetch;
      this.manifest ?? (this.manifest = f(base + "manifest.json").then(async (r) => new Set(r.ok ? Object.keys((await r.json()).clips) : [])).catch(() => /* @__PURE__ */ new Set()));
      if (!(await this.manifest).has(key)) return null;
      try {
        const r = await f(base + key + ".mp3");
        return r.ok ? await r.arrayBuffer() : null;
      } catch {
        return null;
      }
    }
    async fromNetwork(r) {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), this.o.timeoutMs ?? 3500);
      try {
        const res = await (this.o.fetcher ?? fetch)(this.o.endpoint, {
          method: "POST",
          signal: ac.signal,
          headers: { "Content-Type": "application/json", ...this.o.headers },
          body: JSON.stringify({ text: engineText(r.text, this.voice, r.settings), stability: r.settings.stability, similarity: r.settings.similarity, style: r.settings.style, speed: r.settings.speed })
        });
        return res.ok ? await res.arrayBuffer() : null;
      } catch {
        return null;
      } finally {
        clearTimeout(t);
      }
    }
    playable(buf) {
      return {
        durationMs: buf.duration * 1e3,
        play: ({ rate, signal, fadeMs }) => new Promise((ok) => {
          const ctx = this.o.audio.context(), dest = this.o.audio.destination();
          if (!ctx || !dest || signal.aborted) {
            ok();
            return;
          }
          const s = ctx.createBufferSource(), g = ctx.createGain();
          s.buffer = buf;
          s.playbackRate.value = rate;
          s.connect(g);
          g.connect(dest);
          s.onended = () => {
            signal.removeEventListener("abort", cut);
            g.disconnect();
            ok();
          };
          const cut = () => {
            const t = ctx.currentTime;
            g.gain.setValueAtTime(1, t);
            g.gain.linearRampToValueAtTime(0, t + fadeMs / 1e3);
            s.stop(t + fadeMs / 1e3);
          };
          signal.addEventListener("abort", cut, { once: true });
          s.start();
        })
      };
    }
  };

  // src/browser.ts
  function equiposDe(x, eq) {
    if (x.t !== "ini" && x.t !== "fin" || !eq.todos) return eq;
    const t = tramosEquipos(x.tx, { local: "", visitante: "", todos: eq.todos }, false, (s) => s).map((s) => x.tx.normalize("NFC").slice(s.start, s.end));
    const [local, visitante] = [...new Set(t)];
    return local && visitante ? { ...eq, local, visitante } : eq;
  }
  var NIVEL = { ini: "normal", n: "normal", tiro: "high", parada: "high", gol: "critical", roja: "critical", fin: "high" };
  var nivelRadio = (x) => /penalti (?:en contra|a favor|parado)|VAR .*anula/iu.test(x.tx) ? "critical" : NIVEL[x.t] ?? "normal";
  function tramosEquipos(tx, eq, privado, leer) {
    const src = tx.normalize("NFC");
    const out = [];
    const l = eq.local.normalize("NFC"), v = eq.visitante.normalize("NFC");
    const say = new Map([...(eq.todos ?? []).map((n) => [n.normalize("NFC"), privado ? "otro equipo" : leer(n)]), [l, privado ? "el equipo local" : leer(l)], [v, privado ? "el equipo visitante" : leer(v)]]);
    const names = [...say.keys()].filter(Boolean).sort((a, b) => b.length - a.length);
    if (!names.length) return out;
    for (const m of src.matchAll(new RegExp("(?<![\\p{L}\\p{N}])(?:" + names.map(escapeRe).join("|") + ")(?![\\p{L}\\p{N}])", "gu"))) {
      const end = m.index + m[0].length;
      out.push({ start: m.index, end, kind: "team", say: say.get(m[0]) + (/^ \d/.test(src.slice(end)) ? "," : "") });
    }
    return out;
  }
  function crear(cfg = {}) {
    let lex = buildLexicon([{ id: "base", data: lexicon_es_default }]);
    let nar = null;
    let mazo = "";
    let ctx = null;
    const nube = cfg.motor === "nube" && !!cfg.endpoint && !!cfg.voz;
    const context = () => {
      try {
        ctx ?? (ctx = new AudioContext());
        if (ctx.state === "suspended") void ctx.resume();
      } catch {
        ctx = null;
      }
      return ctx;
    };
    const montar = () => {
      const local = new WebSpeechProvider();
      const o = { lexicon: lex, provider: local };
      if (nube) {
        const modelo = cfg.modelo ?? "eleven_v4_turbo";
        o.provider = new CloudProvider({
          voice: { engine: "elevenlabs", voiceId: cfg.voz, model: modelo, language: "es", format: "mp3_44100_128", audioTags: MODELS_WITH_TAGS.has(modelo) },
          endpoint: cfg.endpoint,
          ...cfg.clave ? { headers: { apikey: cfg.clave, Authorization: "Bearer " + cfg.clave } } : {},
          ...cfg.audios ? { staticBase: cfg.audios } : {},
          audio: { context, destination: () => context()?.destination ?? null }
        });
        o.teamSpeech = cfg.nombresEnNube ? "name" : "role";
        o.fallback = local;
      }
      return new Narrator(o);
    };
    if (nube && typeof document !== "undefined") document.addEventListener("pointerdown", () => void context(), { once: true });
    return {
      disponible: () => nube || WebSpeechProvider.available(),
      /** Carga el diccionario de la baraja. Si no hay red o fichero, se queda el de serie. */
      async baraja(id) {
        if (id === mazo || !/^[\w-]+$/.test(id)) return;
        mazo = id;
        const l = await loadLexicon(lexicon_es_default, [(cfg.diccionarios ?? "narrador/") + id + ".json"]);
        if (mazo === id) {
          lex = l;
          nar?.setLexicon(l);
        }
      },
      decir(x, o = {}) {
        nar ?? (nar = montar());
        const leer = (s) => preprocess(s, { lexicon: lex, engine: nube ? "elevenlabs" : "webspeech" }).text;
        const spans = o.equipos ? tramosEquipos(x.tx, equiposDe(x, o.equipos), nube && !cfg.nombresEnNube, leer) : [];
        nar.sayRaw("radio-" + (x.n ?? Date.now()), x.tx, nivelRadio(x), o.noAntes ? { notBefore: o.noAntes } : {}, {}, spans);
      },
      callar() {
        nar?.stop();
      },
      /** Para depurar: qué se va a leer exactamente. */
      vista: (tx) => preprocess(tx, { lexicon: lex, engine: nube ? "elevenlabs" : "webspeech" }).text
    };
  }
  var G = globalThis;
  G.LJ ?? (G.LJ = {});
  var inst = null;
  G.LJ.narrador = new Proxy({}, { get: (_t, k) => (inst ?? (inst = crear(G.LJ.config?.narrador)))[k] });
  G.LJ.narradorKit = { Director, Narrator, WebSpeechProvider, buildLexicon, preprocess, base: lexicon_es_default };
})();
