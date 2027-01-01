/**
 * Citeşte un dosar de comandă aşa cum vine de la client şi scoate din el
 * reperele, ca să nu mai fie scrise de mână.
 *
 * Adevărul despre CE repere există stă în numele fişierelor de desen, nu în
 * textul comenzii: desenele sunt acolo, se numesc după numărul lor, şi nu
 * depind de cum îşi formatează fiecare client comanda. Din PDF-ul comenzii se
 * iau doar cantităţile, potrivite după numărul de articol — partea care se
 * poate rata fără să strice restul.
 */

const EXT_DESEN = ["pdf", "dxf", "dwg", "step", "stp", "sldprt", "igs", "iges"];

// Documente care vin în fiecare dosar şi nu sunt repere. Lista e pe bucăţi de
// nume, nu pe nume întregi: „NEN-ISO 2768-1_1990 en.pdf" şi „ISO2768.pdf" sunt
// acelaşi lucru pentru noi.
const ZGOMOT = [
  "iso 2768", "iso2768", "nen-iso", "packing", "ambalare", "paint", "vopsire",
  "instruction", "instructie", "terms", "conditions", "algemene", "voorwaarden",
  "general", "tolerant", "oberflaech", "oberflach", "zeichnungsnorm", "norm",
];

const ext = (nume) => (nume.split(".").pop() || "").toLowerCase();
const fara = (nume) => nume.replace(/\.[^.]+$/, "");
const doarNume = (cale) => String(cale).split(/[\\/]/).pop();

const eZgomot = (nume) => {
  const n = nume.toLowerCase();
  return ZGOMOT.some(z => n.includes(z));
};

/** Comanda şi clientul, din numele dosarului sau al PDF-ului de comandă. */
export function comandaDin(cai) {
  let comanda = "", client = "";
  for (const cale of cai) {
    const p = String(cale).split(/[\\/]/);
    for (const buc of p.slice(0, -1)) {
      const m = /^(?:PO|POI|CMD)[-_ ]?(\d{5,9})/i.exec(buc);
      if (m && !comanda) comanda = m[1];
    }
    // „2602953-Dibalex.pdf" — numărul comenzii şi clientul, într-un singur nume
    const m2 = /^(\d{5,9})[-_ ]([A-Za-zĂÂÎŞŢăâîşţ][\w .-]{1,30})\.pdf$/i.exec(doarNume(cale));
    if (m2) {
      if (!comanda) comanda = m2[1];
      if (!client) client = m2[2].replace(/[-_]+$/, "").trim();
    }
  }
  return { comanda, client };
}

/**
 * Reperele dintr-un dosar.
 * `cai` sunt căile fişierelor (cu tot cu subdosare, dacă există).
 *
 * Variantele aceluiaşi desen se adună sub acelaşi reper: „148011-A.step",
 * „148011-A_grosime_15mm_1bucata.DXF" şi „105309-A[1].pdf" sunt tot una.
 * Regula e prefix urmat de „_" sau „[" — nu tăiem la primul „_", fiindcă
 * există repere care chiar se numesc „BAC_strung_V36A".
 */
export function repereDin(cai, { comanda = "" } = {}) {
  const candidati = new Map();           // nume -> Set(extensii)
  for (const cale of cai) {
    const nume = doarNume(cale);
    const e = ext(nume);
    if (!EXT_DESEN.includes(e)) continue;
    if (eZgomot(nume)) continue;
    const baza = fara(nume).trim();
    if (!baza) continue;
    // Documentul comenzii şi fraţii lui: „2602953-Dibalex.pdf".
    // ATENŢIE la regula asta — prima oară arunca şi reperele, fiindcă
    // „148011-A" arată la fel: cifre, liniuţă, literă. Diferenţa e că după
    // liniuţă comanda are numele clientului (un cuvânt), iar reperul are
    // revizia (una-două litere). De aceea minimum trei litere.
    if (/^\d{5,9}[-_ ][A-Za-z]{3,}/.test(baza)) continue;
    if (comanda && baza.includes(comanda)) continue;
    if (!candidati.has(baza)) candidati.set(baza, new Set());
    candidati.get(baza).add(e);
  }

  // contopim variantele în desenul de bază
  const nume = [...candidati.keys()].sort((a, b) => a.length - b.length);
  const radacina = new Map();
  for (const n of nume) {
    const parinte = nume.find(x => x !== n && n.length > x.length &&
      n.startsWith(x) && /[_[(\s-]/.test(n[x.length]));
    radacina.set(n, parinte ? (radacina.get(parinte) || parinte) : n);
  }

  const out = new Map();
  for (const [n, exts] of candidati) {
    const r = radacina.get(n) || n;
    if (!out.has(r)) out.set(r, { reper: r, fisiere: new Set(), variante: new Set() });
    const o = out.get(r);
    for (const e of exts) o.fisiere.add(e);
    if (r !== n) o.variante.add(n);
  }

  return [...out.values()]
    .map(o => ({ reper: o.reper, fisiere: [...o.fisiere].sort(), variante: [...o.variante] }))
    .sort((a, b) => a.reper.localeCompare(b.reper, "ro", { numeric: true }));
}

/**
 * Cantităţile din textul comenzii, potrivite după reperele deja găsite.
 * Nu încercăm să înţelegem tabelul — fiecare client îl formatează altfel.
 * Căutăm rândul care conţine numărul reperului şi luăm numărul de bucăţi de
 * pe el. Ce nu se găseşte rămâne gol şi se completează de mână; mai bine un
 * câmp gol decât o cantitate inventată, care ajunge pe hârtie şi în preţ.
 */
export function cantitatiDin(text, repere) {
  const out = new Map();
  if (!text) return out;
  const linii = String(text).split(/\r?\n/);
  for (const r of repere) {
    // numărul de articol e de obicei reperul fără sufixul de revizie: 148011-A -> 148011
    const articol = (/^(\d{4,9})/.exec(r.reper) || [])[1];
    const cheie = [r.reper, articol].filter(Boolean);
    for (const linie of linii) {
      if (!cheie.some(k => linie.includes(k))) continue;
      // „0001 6 pc." — sărim peste numărul de poziţie şi luăm bucăţile
      const m = /^\s*(\d{1,4})\s+(\d{1,5})\s*(?:pc|pcs|pcs\.|stuks|stk|buc|bucati|bucăți|x)\b/i.exec(linie)
            || /\b(\d{1,5})\s*(?:pc|pcs|stuks|stk|buc)\b/i.exec(linie);
      if (!m) continue;
      const qty = Number(m[2] ?? m[1]);
      if (Number.isFinite(qty) && qty > 0 && qty < 100000) { out.set(r.reper, qty); break; }
    }
  }
  return out;
}

/** Termenul de livrare, dacă apare în comandă. Formate europene, zi-lună-an. */
export function termenDin(text) {
  if (!text) return "";
  const gasite = [...String(text).matchAll(/\b(\d{2})[-./](\d{2})[-./](\d{4})\b/g)]
    .map(m => `${m[3]}-${m[2]}-${m[1]}`)
    .filter(d => !Number.isNaN(Date.parse(d)));
  if (!gasite.length) return "";
  // cel mai târziu din comandă e termenul de livrare; cele dinainte sunt data
  // emiterii şi scadenţele de plată
  return gasite.sort().at(-1);
}
