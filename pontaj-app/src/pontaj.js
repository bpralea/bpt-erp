// ─── Pontaj atelier: date și reguli ──────────────────────────────────────────
// Scopul nu e supravegherea oamenilor, ci închiderea buclei de ofertare: modelul
// prezice un timp din geometrie, atelierul măsoară timpul real, diferența
// corectează modelul. Fără asta, estimarea rămâne blocată la ~50% eroare,
// pentru că lucrările lungi nu se văd în niciun fișier CAD.

export const POSTURI_DEF = [
  { id: "cmz",        nume: "Strung CNC CMZ",       tarifKey: "strungCNC",  schimburi: 1 },
  { id: "doosan",     nume: "Doosan",               tarifKey: "frezare3",   schimburi: 2 },
  { id: "hyundai",    nume: "Hyundai Wia F400",     tarifKey: "frezare3",   schimburi: 2 },
  { id: "pinacho",    nume: "Strung Pinacho",       tarifKey: "strungConv", schimburi: 1 },
  { id: "fierastrau", nume: "Fierăstrău",           tarifKey: "debitare",   schimburi: 1 },
  { id: "morteza",    nume: "Morteză",              tarifKey: "frezare3",   schimburi: 1 },
  // Vopsirea, brunarea și ambalarea le face aceeași persoană, una după alta, pe
  // același lot — ca posturi separate ar fi însemnat trei scanări pentru o
  // singură trecere prin mâinile lui. Un singur post, o singură scanare.
  { id: "finisare",   nume: "Vopsire / Brunare / Ambalare", tarifKey: "control", schimburi: 1 },
];

// `posturi` = unde lucrează de obicei; nu e o restricție, doar ce apare primul
// pe tabletă. Simon Dan apare și pe CMZ pentru că intră ocazional acolo.
export const OPERATORI_DEF = [
  { id: "claudiu", nume: "Claudiu Maftei", posturi: ["cmz"],        schimb: 1, oreNorma: 8 },
  { id: "simon",   nume: "Simon Dan",      posturi: ["hyundai","cmz"], schimb: 1, oreNorma: 8 },
  { id: "grigore", nume: "Grigore George", posturi: ["hyundai"],    schimb: 2, oreNorma: 8 },
  { id: "nicu",    nume: "Nicu Lazar",     posturi: ["pinacho"],    schimb: 1, oreNorma: 8 },
  { id: "stefan",  nume: "Ștefan Fedel",   posturi: ["doosan"],     schimb: 1, oreNorma: 8 },
  { id: "iulian",  nume: "Iulian Mihăilă", posturi: ["doosan"],     schimb: 2, oreNorma: 8 },
  { id: "tudor",   nume: "Tudor Posa",     posturi: ["fierastrau","morteza","finisare"], schimb: 1, oreNorma: 8 },
];

// Orele NU se folosesc ca să taie pontaje — doar ca să separe orele de normă de
// cele suplimentare. Suplimentarele există, costă altfel, și trebuie să se vadă.
//
// Pauza de 20 de minute e inclusă în timpul de lucru, deci intră în normă și se
// plătește. Dar nu e prelucrare: dacă operatorul iese în pauză cu o piesă
// pornită, piesa pare cu 20 de minute mai lentă. De-aia pauza se scade din
// timpul atribuit reperelor (vezi `pauzaRepartizata`), dar nu din orele plătite.
export const SCHIMBURI_DEF = {
  1: { start: "06:00", stop: "14:00", pauzaMin: 20 },
  2: { start: "14:00", stop: "22:00", pauzaMin: 20 },
};

const oraMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

/** În ce schimb cade un moment. Ce e în afara ambelor intervale → schimbul cel mai apropiat. */
export function schimbulLui(ms, schimburi = SCHIMBURI_DEF) {
  const d = new Date(ms), min = d.getHours() * 60 + d.getMinutes();
  for (const [id, s] of Object.entries(schimburi)) {
    const a = oraMin(s.start), b = oraMin(s.stop);
    if (min >= a && min < b) return Number(id);
  }
  // În afara intervalelor: e coadă de suplimentar după ultimul schimb, fie
  // seara târziu, fie după miezul nopții. În ambele cazuri aparține schimbului 2.
  return 2;
}

export const FAZE = [
  { id: "pregatire", nume: "Pregătire", desc: "prindere, reglaj, prima piesă bună" },
  { id: "productie", nume: "Producție", desc: "piese în serie" },
  { id: "intrerupere", nume: "Întrerupere", desc: "pană sculă, lipsă material, altceva" },
];

// Un cod de fișă identifică exact o operație pe un reper dintr-o ofertă.
export const codFisa = (ofertaId, reperId, operatie) =>
  `BPT|${ofertaId}|${reperId}|${operatie}`.slice(0, 100);

export function parseCod(s) {
  const p = String(s || "").trim().split("|");
  if (p[0] !== "BPT" || p.length < 4) return null;
  return { ofertaId: p[1], reperId: p[2], operatie: p.slice(3).join("|") };
}

const ts = () => Date.now();
export const minute = (a, b) => Math.max(0, (b - a) / 60000);

/** Pontajele deschise pe un post (în mod normal cel mult unul). */
export const deschisePePost = (pontaje, postId) =>
  pontaje.filter(p => p.postId === postId && !p.stop);

/**
 * Pornește o fișă. Dacă pe același post e ceva deschis, se închide automat —
 * asta acoperă predarea de schimb pe Doosan și Hyundai fără ca nimeni să țină
 * minte să închidă: cel care vine scanează, cel dinainte se închide la secundă.
 */
export function pornesteFisa(pontaje, { cod, postId, operatorId, faza, numeReper, acum = ts() }) {
  const out = [];
  let predat = null;
  for (const p of pontaje) {
    if (p.postId === postId && !p.stop) {
      predat = p.operatorId;
      out.push({ ...p, stop: acum, inchisDe: "predare", note: [p.note, "închis automat la predare"].filter(Boolean).join("; ") });
    } else out.push(p);
  }
  out.push({
    id: `pt_${acum.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    cod, postId, operatorId, faza: faza || "productie", numeReper: numeReper || "",
    start: acum, stop: null, qtyBun: null, qtyRebut: 0, note: "", inchisDe: null,
  });
  return { pontaje: out, predatDeLa: predat };
}

export function opresteFisa(pontaje, id, { qtyBun = null, qtyRebut = 0, note = "", acum = ts() } = {}) {
  return pontaje.map(p => p.id === id && !p.stop
    ? { ...p, stop: acum, qtyBun, qtyRebut, note: [p.note, note].filter(Boolean).join("; "), inchisDe: "operator" }
    : p);
}

/**
 * Semnalul de la mașină, dacă va exista vreodată. Primește intervalele în care
 * utilajul a mers efectiv și închide pontajele uitate deschise la ultima clipă
 * în care mașina chiar lucra — nu la ora la care și-a amintit cineva.
 * Nu e folosit încă; există ca punctul de agățare să fie deja acolo.
 */
export function inchideDupaUtilaj(pontaje, postId, ultimaActivitate, { acum = ts(), pragMin = 20 } = {}) {
  if (!ultimaActivitate) return pontaje;
  if (minute(ultimaActivitate, acum) < pragMin) return pontaje;
  return pontaje.map(p => (p.postId === postId && !p.stop && p.start < ultimaActivitate)
    ? { ...p, stop: ultimaActivitate, inchisDe: "utilaj",
        note: [p.note, "închis după oprirea utilajului"].filter(Boolean).join("; ") }
    : p);
}

/**
 * Marchează pontajele care nu sunt de încredere, în loc să le numere tăcut.
 * O scanare uitată produce un pontaj de 14 ore care, dacă intră în medie,
 * strică toată calibrarea — mai bine lipsește decât să mintă.
 */
export function suspecte(pontaje, { acum = ts(), pragOre = 11 } = {}) {
  return pontaje.filter(p => {
    const dur = minute(p.start, p.stop || acum) / 60;
    if (dur > pragOre) return true;                                   // peste orice schimb plauzibil
    if (!p.stop && dur > 1) return true;                              // rămas deschis
    if (p.stop && p.faza === "productie" && (p.qtyBun == null)) return true;  // fără cantitate
    return false;
  });
}

/** Minute lucrate într-o zi de un operator, separate pe normă și suplimentare. */
export function oreZi(pontaje, operatorId, ziISO, operatori) {
  const op = operatori.find(o => o.id === operatorId);
  const norma = (op?.oreNorma ?? 8) * 60;
  const z0 = new Date(ziISO + "T00:00:00").getTime();
  const z1 = z0 + 86400000;
  let tot = 0;
  for (const p of pontaje) {
    if (p.operatorId !== operatorId || !p.stop) continue;
    const a = Math.max(p.start, z0), b = Math.min(p.stop, z1);
    if (b > a) tot += minute(a, b);
  }
  return { total: tot, normal: Math.min(tot, norma), suplimentar: Math.max(0, tot - norma) };
}

/**
 * Cât din pauza schimbului îi revine fiecărui pontaj.
 * Nimeni nu scanează la o pauză de 20 de minute — ar fi mai mult deranj decât
 * valoare. Deci pauza cade în interiorul oricărei fișe era deschisă atunci, și
 * umflă exact acel reper. Se repartizează proporțional pe toate pontajele
 * aceluiași om, din același schimb, din aceeași zi: un singur schimb, o singură
 * pauză, împărțită după cât a durat fiecare lucrare.
 * Orele plătite rămân neatinse — pauza e timp de lucru.
 */
export function pauzaRepartizata(pontaje, schimburi = SCHIMBURI_DEF) {
  const grupuri = new Map();
  for (const p of pontaje) {
    if (!p.stop) continue;
    const zi = new Date(p.start).toISOString().slice(0, 10);
    const sch = schimbulLui(p.start, schimburi);
    const k = `${p.operatorId}|${zi}|${sch}`;
    if (!grupuri.has(k)) grupuri.set(k, { sch, total: 0, ids: [] });
    const g = grupuri.get(k);
    const d = minute(p.start, p.stop);
    g.total += d; g.ids.push([p.id, d]);
  }
  const cota = new Map();
  for (const g of grupuri.values()) {
    const pauza = schimburi[g.sch]?.pauzaMin ?? 0;
    if (!pauza || g.total <= 0) continue;
    // nu se scade mai mult decât pauza întreagă, nici mai mult decât durata fișei
    for (const [id, d] of g.ids) cota.set(id, Math.min(d * 0.5, pauza * (d / g.total)));
  }
  return cota;
}

/** Timp real pe bucată, pe reper — materia primă pentru recalibrare. */
export function timpiReali(pontaje, schimburi = SCHIMBURI_DEF) {
  const cotaPauza = pauzaRepartizata(pontaje, schimburi);
  // Pontajele marcate ca suspecte NU intră aici. Un pontaj de 14 ore pentru
  // 3 bucăți, rămas din scanarea uitată de aseară, ar trage media în sus și ar
  // învăța modelul un timp care nu s-a întâmplat niciodată. Mai bine lipsește.
  const rau = new Set(suspecte(pontaje).map(p => p.id));
  const g = new Map();
  for (const p of pontaje) {
    if (!p.stop || p.faza === "intrerupere" || rau.has(p.id)) continue;
    const k = p.cod;
    if (!g.has(k)) g.set(k, { cod: k, numeReper: p.numeReper, pregatire: 0, productie: 0, qty: 0, nPontaje: 0, pauzaScazuta: 0, operatori: new Set(), posturi: new Set() });
    const r = g.get(k);
    const cp = cotaPauza.get(p.id) || 0;
    r.pauzaScazuta += cp;
    const d = Math.max(0, minute(p.start, p.stop) - cp);
    if (p.faza === "pregatire") r.pregatire += d; else r.productie += d;
    if (p.qtyBun != null) r.qty = Math.max(r.qty, p.qtyBun);
    r.nPontaje++; r.operatori.add(p.operatorId); r.posturi.add(p.postId);
  }
  return [...g.values()].map(r => ({
    ...r,
    operatori: [...r.operatori], posturi: [...r.posturi],
    totalMin: r.pregatire + r.productie,
    minPeBucata: r.qty > 0 ? (r.productie / r.qty + r.pregatire / r.qty) : null,
    prodPeBucata: r.qty > 0 ? r.productie / r.qty : null,
  }));
}

// ─── Schimbul de date cu aplicația de ofertare ───────────────────────────────
// Cele două aplicații sunt separate şi rămân separate: atelierul pontează chiar
// dacă ofertarea e oprită. Singura legătură sunt două fişiere JSON, dus-întors.
//   ofertare → pontaj : lucrările de executat (ce se tipăreşte pe fişe)
//   pontaj → ofertare : timpii reali măsuraţi (ce corectează coeficienţii)

export const FORMAT_LUCRARI = "bpt-lucrari/1";
export const FORMAT_TIMPI   = "bpt-timpi/1";

/** Citeşte fişierul de lucrări venit din aplicaţia de ofertare. */
export function citesteLucrari(text) {
  const d = JSON.parse(text);
  if (d.format !== FORMAT_LUCRARI || !Array.isArray(d.lucrari))
    throw new Error("Fişier nerecunoscut — aşteptam un export de lucrări din aplicaţia de ofertare.");
  return d.lucrari.map(l => ({
    cod: String(l.cod), oferta: l.oferta || "", reper: l.reper || "",
    operatie: l.operatie || "", numePiesa: l.numePiesa || l.reper || "",
    qty: Number(l.qty) || 1, timpEstimatMin: l.timpEstimatMin ?? null,
    client: l.client || "", termen: l.termen || "",
  }));
}

/** Construieşte fişierul de timpi pentru aplicaţia de ofertare. */
export function construiesteTimpi(pontaje, lucrari = [], schimburi = SCHIMBURI_DEF) {
  const dupaCod = new Map(lucrari.map(l => [l.cod, l]));
  return {
    format: FORMAT_TIMPI,
    exportat: new Date().toISOString(),
    timpi: timpiReali(pontaje, schimburi).map(t => {
      const l = dupaCod.get(t.cod);
      return {
        cod: t.cod,
        numePiesa: t.numeReper || l?.numePiesa || "",
        reper: l?.reper || "", operatie: l?.operatie || "",
        qty: t.qty,
        pregatireMin: Math.round(t.pregatire * 10) / 10,
        productieMin: Math.round(t.productie * 10) / 10,
        minPeBucata: t.minPeBucata == null ? null : Math.round(t.minPeBucata * 100) / 100,
        prodPeBucata: t.prodPeBucata == null ? null : Math.round(t.prodPeBucata * 100) / 100,
        pauzaScazutaMin: Math.round(t.pauzaScazuta * 10) / 10,
        nPontaje: t.nPontaje, posturi: t.posturi,
        timpEstimatMin: l?.timpEstimatMin ?? null,
      };
    }),
  };
}

export function descarca(nume, continut) {
  const b = new Blob([continut], { type: "application/json" });
  const u = URL.createObjectURL(b);
  const a = document.createElement("a");
  a.href = u; a.download = nume; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
