/**
 * Încărcarea unui dosar de comandă: fişiere alese, un dosar întreg, sau o
 * arhivă .zip. Desface, clasifică, şi propune fişele.
 *
 * Tot ce ţine de browser stă aici; regulile de clasificare stau în dosar.js,
 * ca să poată fi încercate fără browser.
 */
import { unzipSync, zipSync } from "fflate";
import { repereDin, comandaDin, cantitatiDin, termenDin } from "./dosar.js";

const ext = (n) => (String(n).split(".").pop() || "").toLowerCase();

/** Desface .zip-urile din listă; restul fişierelor trec aşa cum sunt. */
async function desfa(fisiere) {
  const out = [];
  for (const f of fisiere) {
    const cale = f.webkitRelativePath || f.name;
    if (ext(f.name) === "zip") {
      try {
        const intrari = unzipSync(new Uint8Array(await f.arrayBuffer()));
        for (const [nume, octeti] of Object.entries(intrari)) {
          if (nume.endsWith("/") || !octeti.length) continue;
          out.push({ cale: nume, octeti });
        }
      } catch {
        throw new Error(`Nu pot desface arhiva ${f.name}. Dacă e .rar, dezarhiveaz-o întâi și încarcă dosarul.`);
      }
    } else if (ext(f.name) === "rar") {
      // Formatul RAR e proprietar; browserele nu-l pot desface. Nu-l mascăm
      // într-o eroare generică — omul trebuie să ştie exact ce să facă.
      throw new Error(
        "Arhivele .rar nu pot fi deschise în browser. Dezarhiveaz-o pe calculator " +
        "și încarcă dosarul rezultat, sau fă o arhivă .zip din el."
      );
    } else {
      out.push({ cale, file: f });
    }
  }
  return out;
}

/** Textul unui PDF, lazy: pdf.js se descarcă doar când chiar e nevoie de el. */
async function textPDF(intrare) {
  const pdfjs = await import("pdfjs-dist");
  const w = await import("pdfjs-dist/build/pdf.worker.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = w.default;
  const date = intrare.octeti
    ? intrare.octeti
    : new Uint8Array(await intrare.file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data: date, isEvalSupported: false }).promise;
  let text = "";
  for (let i = 1; i <= doc.numPages; i++) {
    const pag = await doc.getPage(i);
    const c = await pag.getTextContent();
    // Refacem rândurile după coordonata Y: getTextContent dă bucăţi răzleţe,
    // iar cantităţile se citesc pe rând, nu pe bucăţi.
    const peRanduri = new Map();
    for (const it of c.items) {
      if (!it.str) continue;
      const y = Math.round((it.transform?.[5] ?? 0) / 2) * 2;
      if (!peRanduri.has(y)) peRanduri.set(y, []);
      peRanduri.get(y).push([it.transform?.[4] ?? 0, it.str]);
    }
    const randuri = [...peRanduri.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([, buc]) => buc.sort((a, b) => a[0] - b[0]).map(x => x[1]).join(" "));
    text += randuri.join("\n") + "\n";
  }
  try { await doc.destroy(); } catch {}
  return text;
}

/**
 * Analizează ce a încărcat omul şi propune fişele.
 * Întoarce { comanda, client, termen, repere:[{reper, qty, fisiere, variante}],
 *            aruncate, avertisment }.
 */
export async function analizeazaDosar(fisiere) {
  const intrari = await desfa(fisiere);
  if (!intrari.length) throw new Error("N-am găsit niciun fişier.");

  const cai = intrari.map(x => x.cale);
  const { comanda, client } = comandaDin(cai);
  const repere = repereDin(cai, { comanda });
  if (!repere.length) {
    throw new Error(
      "N-am găsit niciun desen în ce ai încărcat. Aştept fişiere .pdf, .dxf, .step " +
      "numite după reper — cum sunt în dosarele de la client."
    );
  }

  // PDF-ul comenzii: cel al cărui nume poartă numărul comenzii.
  let text = "", avertisment = "";
  const candidate = intrari.filter(x => ext(x.cale) === "pdf" &&
    (comanda ? x.cale.includes(comanda) : /^\d{5,9}[-_ ]/.test(String(x.cale).split(/[\\/]/).pop())));
  for (const c of candidate) {
    try { text += await textPDF(c) + "\n"; }
    catch { avertisment = "N-am putut citi PDF-ul comenzii, deci cantităţile trebuie puse de mână."; }
  }
  if (!candidate.length) avertisment = "N-am găsit PDF-ul comenzii, deci cantităţile trebuie puse de mână.";

  const qty = cantitatiDin(text, repere);
  const termen = termenDin(text);

  return {
    comanda, client, termen, avertisment,
    repere: repere.map(r => ({ ...r, qty: qty.get(r.reper) ?? "" })),
    aruncate: cai.length - repere.reduce((s, r) => s + 1 + r.variante.length, 0),
    // Ţinem fişierele ca să putem ştampila desenele fără o a doua încărcare:
    // omul a dat dosarul o dată, nu-l mai punem să-l caute încă o dată.
    intrari,
  };
}

const octetiiLui = async (intrare) =>
  intrare.octeti ? intrare.octeti : new Uint8Array(await intrare.file.arrayBuffer());

/**
 * Pune QR-ul pe PDF-ul fiecărui reper şi împachetează totul într-un .zip.
 * Desenele fără PDF sunt raportate, nu trecute sub tăcere: omul trebuie să
 * ştie pentru care repere tot are nevoie de o fişă separată.
 */
export async function desenComanda(intrari, fise) {
  const { pune } = await import("./stampila.js");
  const iesire = {};
  const fara = [];
  for (const f of fise) {
    // PDF-ul reperului: cel al cărui nume începe cu numărul reperului.
    const candidat = intrari.find(x => {
      const n = String(x.cale).split(/[\\/]/).pop();
      return ext(n) === "pdf" && n.toLowerCase().startsWith(f.reper.toLowerCase() + ".");
    }) || intrari.find(x => {
      const n = String(x.cale).split(/[\\/]/).pop();
      return ext(n) === "pdf" && n.toLowerCase().startsWith(f.reper.toLowerCase());
    });
    if (!candidat) { fara.push(f.reper); continue; }
    try {
      const out = await pune(await octetiiLui(candidat), f.cod,
        `${f.reper} · ${f.qty} buc${f.oferta && f.oferta !== "MANUAL" ? " · com. " + f.oferta : ""}`);
      iesire[`${f.reper}-QR.pdf`] = new Uint8Array(out);
    } catch (e) {
      fara.push(`${f.reper} (PDF-ul nu s-a lăsat modificat)`);
    }
  }
  if (!Object.keys(iesire).length) {
    throw new Error("N-am putut pune codul pe niciun desen. " +
      (fara.length ? "Lipsesc PDF-urile pentru: " + fara.join(", ") : ""));
  }
  const nume = Object.keys(iesire);
  return {
    puse: nume.length, fara,
    fisiere: iesire,
    zip: () => zipSync(iesire, { level: 6 }),
    // Un singur document cu toate desenele: aşa se trimite o dată la
    // imprimantă, nu fişier cu fişier dintr-o arhivă dezarhivată de mână.
    // Fiecare pagină îşi păstrează mărimea ei, deci un A2 şi un A4 pot sta
    // în acelaşi teanc fără să se deformeze.
    unite: async () => {
      const { PDFDocument } = await import("pdf-lib");
      const tot = await PDFDocument.create();
      for (const n of nume.sort()) {
        const d = await PDFDocument.load(iesire[n]);
        const pagini = await tot.copyPages(d, d.getPageIndices());
        for (const pg of pagini) tot.addPage(pg);
      }
      return await tot.save();
    },
  };
}

/** Browserul ştie să scrie într-un dosar ales de om? (Chrome/Edge pe calculator) */
export const poateScrieInDosar = () =>
  typeof window !== "undefined" && typeof window.showDirectoryPicker === "function";

/**
 * Scrie desenele ştampilate direct în dosarul comenzii, de pe calculator.
 *
 * Numele sunt „<reper>-QR.pdf", nu „<reper>.pdf": desenul original al
 * clientului nu se atinge niciodată. Dacă cineva vrea totuşi să-l înlocuiască,
 * o face el, ştiind ce face.
 */
export async function scrieInDosar(fisiere) {
  if (!poateScrieInDosar()) {
    throw new Error("Browserul ăsta nu poate scrie în dosare. Merge în Chrome sau Edge, pe calculator.");
  }
  let dosar;
  try {
    dosar = await window.showDirectoryPicker({ mode: "readwrite", id: "comenzi-bpt" });
  } catch {
    return { scrise: 0, anulat: true };   // a închis fereastra; nu e eroare
  }
  if (dosar.queryPermission && await dosar.queryPermission({ mode: "readwrite" }) !== "granted") {
    const p = await dosar.requestPermission({ mode: "readwrite" });
    if (p !== "granted") throw new Error("N-ai dat voie să scriu în dosarul ales.");
  }
  let scrise = 0;
  for (const [nume, octeti] of Object.entries(fisiere)) {
    const f = await dosar.getFileHandle(nume, { create: true });
    const w = await f.createWritable();
    await w.write(octeti);
    await w.close();
    scrise++;
  }
  return { scrise, dosar: dosar.name };
}
