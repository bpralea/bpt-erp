/**
 * Pune QR-ul reperului direct pe PDF-ul desenului.
 *
 * De ce pe desen şi nu pe o fişă separată: desenul oricum umblă cu piesa şi
 * oricum se uită omul pe el. Două hârtii înseamnă că una se poate rătăci — şi
 * exact aia cu codul s-ar rătăci, fiindcă e cea pe care n-o citeşte nimeni.
 *
 * QR-ul se desenează ca dreptunghiuri, nu ca imagine: rămâne curat la orice
 * mărire şi la orice imprimantă, inclusiv pe una laser veche. Modulele vecine
 * de pe acelaşi rând se unesc într-un singur dreptunghi — altfel un cod de 29
 * de module ar însemna până la 841 de operaţii de desen pe fiecare pagină.
 */
import { qrMatrix } from "./qr.js";

const MM = 72 / 25.4;              // puncte PDF într-un milimetru

export const OPTIUNI_IMPLICITE = {
  laturaMM: null,                  // null = după mărimea foii (vezi mai jos)
  margineMM: 6,
  colt: "dreapta-sus",
  toatePaginile: false,            // desenul are de obicei o pagină care contează
};

/**
 * Latura QR-ului, proporţională cu foaia.
 *
 * Desenele vin pe A2 sau A1, dar se tipăresc adesea reduse pe A4. Un cod de
 * mărime fixă, să zicem 28 mm pe A2, ajunge la 14 mm după reducere — prea mic
 * pentru camera unui telefon. Proporţional cu foaia, rămâne cam la fel după
 * orice reducere uniformă. Marginile opresc extremele: nu vrem un cod cât
 * palma pe A0, nici unul de 15 mm pe A4.
 */
export function laturaPentru(latimePt) {
  const latimeMM = latimePt / MM;
  return Math.max(24, Math.min(60, latimeMM / 12));
}

/** Modulele aprinse, unite pe orizontală: mult mai puţine dreptunghiuri. */
function dungi(m) {
  const out = [];
  for (let y = 0; y < m.length; y++) {
    let x = 0;
    while (x < m.length) {
      if (!m[y][x]) { x++; continue; }
      let lat = 1;
      while (x + lat < m.length && m[y][x + lat]) lat++;
      out.push([x, y, lat]);
      x += lat;
    }
  }
  return out;
}

function pozitie(colt, latPag, inaltPag, latura, margine, inaltEticheta) {
  const total = latura + inaltEticheta;
  switch (colt) {
    case "stanga-sus":  return [margine, inaltPag - margine - total];
    case "stanga-jos":  return [margine, margine];
    case "dreapta-jos": return [latPag - margine - latura, margine];
    default:            return [latPag - margine - latura, inaltPag - margine - total];
  }
}

/**
 * Întoarce octeţii unui PDF nou, cu QR-ul pus peste.
 * `octeti` e PDF-ul original; nu se modifică.
 */
export async function pune(octeti, cod, eticheta = "", optiuni = {}) {
  const o = { ...OPTIUNI_IMPLICITE, ...optiuni };
  const { PDFDocument, rgb, StandardFonts } = await import("pdf-lib");

  const doc = await PDFDocument.load(octeti, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const m = qrMatrix(cod);
  const n = m.length;
  const margine = o.margineMM * MM;

  const pagini = o.toatePaginile ? doc.getPages() : [doc.getPages()[0]];
  for (const pag of pagini) {
    if (!pag) continue;
    const { width, height } = pag.getSize();
    const latura = (o.laturaMM || laturaPentru(width)) * MM;
    const pasModul = latura / n;
    const corpText = Math.max(6, latura / 22);
    const inaltEticheta = eticheta ? corpText + 3 : 0;
    const [x0, y0] = pozitie(o.colt, width, height, latura, margine, inaltEticheta);

    // Fundal alb sub cod: desenele au linii peste tot, iar un QR peste linii
    // nu se citeşte. Puţin mai mare decât codul, ca zonă liniştită.
    const rama = 3;
    pag.drawRectangle({
      x: x0 - rama, y: y0 - rama,
      width: latura + rama * 2, height: latura + inaltEticheta + rama * 2,
      color: rgb(1, 1, 1),
      borderColor: rgb(0.75, 0.75, 0.75), borderWidth: 0.4,
    });

    for (const [mx, my, lat] of dungi(m)) {
      pag.drawRectangle({
        x: x0 + mx * pasModul,
        // în PDF originea e jos-stânga, în matrice e sus-stânga
        y: y0 + inaltEticheta + (n - 1 - my) * pasModul,
        width: pasModul * lat + 0.2,    // un strop de suprapunere, să nu rămână fire albe
        height: pasModul + 0.2,
        color: rgb(0, 0, 0),
      });
    }

    if (eticheta) {
      const t = String(eticheta).slice(0, 48);
      const lat = font.widthOfTextAtSize(t, corpText);
      pag.drawText(t, {
        x: x0 + Math.max(0, (latura - lat) / 2), y: y0 + 1,
        size: corpText, font, color: rgb(0.1, 0.1, 0.1),
      });
    }
  }
  return await doc.save();
}
