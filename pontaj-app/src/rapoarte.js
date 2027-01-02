/**
 * Cele două rapoarte Excel pe care le scoate aplicaţia.
 *
 *   1. Pontajul lunar  — pentru salarii: cine, când, cât, şi cât suplimentar.
 *   2. Timpii pe reper — pentru ofertare: cât a durat de fapt fiecare operaţie.
 *
 * Amândouă scriu DURATE ca fracţiune de zi, cu formatul [h]:mm. Aşa se pot
 * aduna în Excel cu SUM şi trec corect peste 24 de ore. Scrise ca text
 * („8:16") ar arăta la fel, dar orice total ar ieşi gol — şi asta se
 * descoperă abia la sfârşit de lună, când e deja nevoie de el.
 */
import {
  minute, parseCod, suspecte, timpiReali, prezenteSuspecte, ziLocala, numeFaza,
} from "./pontaj.js";
import { serialData, serialOra, serialDurata, serialMoment } from "./xlsx.js";

const D = (min) => serialDurata(min);
const numeDin = (lista, id) => lista.find(x => x.id === id)?.nume || id || "";

/** „2027-01" -> toate zilele lunii, ca prefix de comparat. */
export const lunaAcum = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

export const etichetaLuna = (luna) => {
  const [a, l] = luna.split("-").map(Number);
  return new Date(a, l - 1, 1).toLocaleDateString("ro-RO", { month: "long", year: "numeric" });
};

/** Pontajul de prezenţă al unei luni: o foaie zilnică şi un total pe om. */
export function raportPontaj(prezente, pontaje, operatori, luna) {
  const rauPz = new Set(prezenteSuspecte(prezente).map(p => p.id));
  const aleLunii = prezente
    .filter(p => p.zi.startsWith(luna))
    .sort((a, b) => a.zi.localeCompare(b.zi) || a.sosire - b.sosire);

  // Cât a pontat fiecare om pe fişe, pe zi — ca să iasă coloana „Nealocat".
  const peFise = new Map();
  for (const p of pontaje) {
    if (!p.stop) continue;
    const k = p.operatorId + "¦" + ziLocala(p.start);
    peFise.set(k, (peFise.get(k) || 0) + minute(p.start, p.stop));
  }

  const zilnic = aleLunii.map(p => {
    const norma = (operatori.find(o => o.id === p.operatorId)?.oreNorma ?? 8) * 60;
    const inHala = p.plecare ? minute(p.sosire, p.plecare) : null;
    const fise = peFise.get(p.operatorId + "¦" + p.zi) || 0;
    const obs = rauPz.has(p.id) ? "DE VERIFICAT" : (!p.plecare ? "fără plecare" : "");
    return [
      serialData(new Date(p.zi + "T12:00:00")),
      numeDin(operatori, p.operatorId),
      serialMoment(new Date(p.sosire)),
      p.plecare ? serialMoment(new Date(p.plecare)) : null,
      inHala == null ? null : D(inHala),
      fise > 0 ? D(fise) : null,
      inHala == null ? null : D(Math.max(0, inHala - fise)),
      inHala == null ? null : D(Math.max(0, inHala - norma)),
      obs,
    ];
  });

  // Totalurile pe om: zilele cu „DE VERIFICAT" nu intră, ca să nu plătim o
  // scanare uitată. Apar însă numărate separat, ca să se vadă că lipsesc.
  const peOm = new Map();
  for (const p of aleLunii) {
    if (!peOm.has(p.operatorId)) peOm.set(p.operatorId, { zile:0, hala:0, supl:0, fise:0, deVerificat:0 });
    const r = peOm.get(p.operatorId);
    if (rauPz.has(p.id) || !p.plecare) { r.deVerificat++; continue; }
    const norma = (operatori.find(o => o.id === p.operatorId)?.oreNorma ?? 8) * 60;
    const inHala = minute(p.sosire, p.plecare);
    r.zile++; r.hala += inHala; r.supl += Math.max(0, inHala - norma);
    r.fise += peFise.get(p.operatorId + "¦" + p.zi) || 0;
  }

  const lunar = [...peOm.entries()]
    .sort((a, b) => numeDin(operatori, a[0]).localeCompare(numeDin(operatori, b[0]), "ro"))
    .map(([id, r]) => [
      numeDin(operatori, id), r.zile, D(r.hala), D(r.supl), D(r.fise),
      D(Math.max(0, r.hala - r.fise)), r.deVerificat || null,
    ]);

  return [
    { nume: "Zilnic",
      coloane: [
        { titlu:"Data", latime:11, tip:"data" },
        { titlu:"Operator", latime:20, tip:"text" },
        { titlu:"Sosire", latime:19, tip:"moment" },
        { titlu:"Plecare", latime:19, tip:"moment" },
        { titlu:"În hală", latime:10, tip:"durata" },
        { titlu:"Pe lucrări", latime:11, tip:"durata" },
        { titlu:"Nealocat", latime:10, tip:"durata" },
        { titlu:"Suplimentar", latime:12, tip:"durata" },
        { titlu:"Observații", latime:16, tip:"text" },
      ],
      randuri: zilnic },
    { nume: "Total pe om",
      coloane: [
        { titlu:"Operator", latime:20, tip:"text" },
        { titlu:"Zile lucrate", latime:12, tip:"numar" },
        { titlu:"Total în hală", latime:13, tip:"durata" },
        { titlu:"Din care suplimentar", latime:19, tip:"durata" },
        { titlu:"Pe lucrări", latime:11, tip:"durata" },
        { titlu:"Nealocat", latime:10, tip:"durata" },
        { titlu:"Zile de verificat", latime:16, tip:"numar" },
      ],
      randuri: lunar },
  ];
}

/**
 * Timpii măsuraţi: pe reper, pe operaţie, şi înregistrările brute.
 *
 * Comparaţia cu estimatul se face doar PE REPER. Estimatul vine din ofertare ca
 * total al reperului (rândurile ei pe operaţii se adună la import), iar operaţia
 * din atelier vine de la utilaj — numele nu se potrivesc între cele două, şi
 * n-ar trebui să se potrivească. Un raport real/estimat pe operaţie ar fi arătat
 * bine şi ar fi fost greşit.
 */
export function raportTimpi(pontaje, lucrari, operatori, posturi, luna = null) {
  const inLuna = (p) => !luna || ziLocala(p.start).startsWith(luna);
  const alese = pontaje.filter(inLuna);
  const dupaCod = new Map(lucrari.map(l => [l.cod, l]));
  const peOperatii = timpiReali(alese);

  // Totalurile pe reper, adunând operaţiile.
  const peReper = new Map();
  for (const t of peOperatii) {
    if (!peReper.has(t.cod)) peReper.set(t.cod,
      { cod:t.cod, numeReper:t.numeReper, pregatire:0, productie:0, qty:0, posturi:new Set() });
    const r = peReper.get(t.cod);
    r.pregatire += t.pregatire; r.productie += t.productie;
    r.qty = Math.max(r.qty, t.qty);   // aceleaşi bucăţi trec prin fiecare operaţie
    for (const x of t.posturi) r.posturi.add(x);
  }

  const randuriReper = [...peReper.values()]
    .sort((a, b) => (b.pregatire + b.productie) - (a.pregatire + a.productie))
    .map(t => {
      const l = dupaCod.get(t.cod) || {};
      const c = parseCod(t.cod) || {};
      const total = t.pregatire + t.productie;
      const est = l.timpEstimatMin ?? null;
      return [
        l.client || "",
        l.oferta && l.oferta !== "MANUAL" ? l.oferta : (c.comanda === "MANUAL" ? "" : c.comanda || ""),
        t.numeReper || l.numePiesa || c.reperId || "",
        t.qty || null,
        D(t.pregatire), D(t.productie), D(total),
        t.qty > 0 ? Math.round((total / t.qty) * 100) / 100 : null,
        est == null ? null : D(est),
        // Peste 1 înseamnă ofertat prea ieftin, sub 1 prea scump.
        (est && est > 0 && total) ? Math.round((total / est) * 100) / 100 : null,
        [...t.posturi].map(id => numeDin(posturi, id)).join(", "),
      ];
    });

  const randuriOp = peOperatii
    .sort((a, b) => (a.numeReper || "").localeCompare(b.numeReper || "", "ro")
                 || (b.totalMin || 0) - (a.totalMin || 0))
    .map(t => {
      const l = dupaCod.get(t.cod) || {};
      const c = parseCod(t.cod) || {};
      return [
        l.client || "",
        l.oferta && l.oferta !== "MANUAL" ? l.oferta : (c.comanda === "MANUAL" ? "" : c.comanda || ""),
        t.numeReper || l.numePiesa || c.reperId || "",
        t.operatie || "", t.qty || null,
        D(t.pregatire), D(t.productie), D(t.totalMin),
        t.minPeBucata == null ? null : Math.round(t.minPeBucata * 100) / 100,
        t.nPontaje,
        t.operatori.map(id => numeDin(operatori, id)).join(", "),
        t.posturi.map(id => numeDin(posturi, id)).join(", "),
      ];
    });

  const rau = new Set(suspecte(alese).map(p => p.id));
  const brut = [...alese].sort((a, b) => a.start - b.start).map(p => {
    const c = parseCod(p.cod) || {};
    return [
      serialData(new Date(p.start)), numeDin(operatori, p.operatorId), numeDin(posturi, p.postId),
      p.numeReper || c.reperId || "", p.operatie || "", numeFaza(p.faza),
      serialMoment(new Date(p.start)), p.stop ? serialMoment(new Date(p.stop)) : null,
      p.stop ? D(minute(p.start, p.stop)) : null,
      p.qtyBun ?? null, p.qtyRebut || null,
      rau.has(p.id) ? "DE VERIFICAT — nu intră la timpi" : (p.note || ""),
    ];
  });

  const colClient = { titlu:"Client", latime:16, tip:"text" };
  const colComanda = { titlu:"Comandă", latime:14, tip:"text" };
  const colReper = { titlu:"Reper", latime:22, tip:"text" };

  return [
    { nume: "Pe reper",
      coloane: [colClient, colComanda, colReper,
        { titlu:"Bucăți", latime:8, tip:"numar" },
        { titlu:"Pregătire", latime:10, tip:"durata" },
        { titlu:"Producție", latime:10, tip:"durata" },
        { titlu:"Total", latime:10, tip:"durata" },
        { titlu:"Min/bucată", latime:11, tip:"zecimal" },
        { titlu:"Estimat", latime:10, tip:"durata" },
        { titlu:"Real/Estimat", latime:12, tip:"zecimal" },
        { titlu:"Pe unde a trecut", latime:30, tip:"text" }],
      randuri: randuriReper },
    { nume: "Pe operații",
      coloane: [colClient, colComanda, colReper,
        { titlu:"Operație", latime:18, tip:"text" },
        { titlu:"Bucăți", latime:8, tip:"numar" },
        { titlu:"Pregătire", latime:10, tip:"durata" },
        { titlu:"Producție", latime:10, tip:"durata" },
        { titlu:"Total", latime:10, tip:"durata" },
        { titlu:"Min/bucată", latime:11, tip:"zecimal" },
        { titlu:"Nr. pontaje", latime:11, tip:"numar" },
        { titlu:"Operatori", latime:24, tip:"text" },
        { titlu:"Posturi", latime:24, tip:"text" }],
      randuri: randuriOp },
    { nume: "Pontaje",
      coloane: [
        { titlu:"Data", latime:11, tip:"data" },
        { titlu:"Operator", latime:20, tip:"text" },
        { titlu:"Utilaj", latime:20, tip:"text" },
        { titlu:"Reper", latime:22, tip:"text" },
        { titlu:"Operație", latime:18, tip:"text" },
        { titlu:"Fază", latime:12, tip:"text" },
        { titlu:"Început", latime:19, tip:"moment" },
        { titlu:"Sfârșit", latime:19, tip:"moment" },
        { titlu:"Durată", latime:10, tip:"durata" },
        { titlu:"Buc. bune", latime:10, tip:"numar" },
        { titlu:"Rebut", latime:8, tip:"numar" },
        { titlu:"Observații", latime:28, tip:"text" }],
      randuri: brut },
  ];
}
