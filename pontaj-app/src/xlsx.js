/**
 * Scriitor minimal de fişiere .xlsx.
 *
 * De ce scris de mână şi nu o bibliotecă: ne trebuie două tabele simple, iar
 * bibliotecile de Excel aduc sute de kilobytes şi, unele, probleme de
 * securitate vechi. Aici avem nevoie doar de: text, numere, ore şi durate,
 * antet îngheţat şi filtre. Atât, sub 200 de linii, fără surprize.
 *
 * Un .xlsx e o arhivă zip cu XML înăuntru. Singura parte care nu e evidentă
 * sunt DURATELE: Excel le ţine ca fracţiune dintr-o zi (8h = 0,3333) şi le
 * arată prin formatul [h]:mm. Scrise aşa, se pot aduna cu SUM şi trec corect
 * peste 24 de ore — adică exact ce trebuie pentru un pontaj lunar. Dacă ar fi
 * scrise ca text "8:16", orice însumare în Excel ar da zero.
 */
import { zipSync, strToU8 } from "fflate";

const esc = (s) => String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");   // caractere pe care Excel le refuză

/** Data calendaristică -> serial Excel. Reperul e 1899-12-30, nu 1900-01-01. */
export const serialData = (d) => {
  const z = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((z - new Date(1899, 11, 30)) / 86400000);
};
/**
 * Momentul întreg — zi şi oră, cu secunde — ca o singură valoare Excel.
 * O oră fără dată nu se poate sorta peste miezul nopţii şi nu se poate scădea
 * din alta de a doua zi; schimbul doi se termină la 22, dar o fişă lăsată
 * deschisă trece uşor peste. Ca valoare, nu ca text, Excel o sortează şi o
 * scade singur.
 */
export const serialMoment = (d) => serialData(d) + serialOra(d);

/** Ora din zi -> fracţiune de zi. */
export const serialOra = (d) => (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400;
/** Minute -> fracţiune de zi, pentru formatul de durată [h]:mm. */
export const serialDurata = (min) => min / 1440;

const litColoana = (i) => {
  let s = "";
  for (let n = i + 1; n > 0; ) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = (n - r - 1) / 26; }
  return s;
};

// Stilurile, în ordinea în care intră în styles.xml. „tip" din coloane arată aici.
const STILURI = { text:0, antet:1, data:2, ora:3, durata:4, numar:5, zecimal:6, moment:7 };

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="4">
<numFmt numFmtId="164" formatCode="dd.mm.yyyy"/>
<numFmt numFmtId="165" formatCode="hh:mm"/>
<numFmt numFmtId="166" formatCode="[h]:mm"/>
<numFmt numFmtId="167" formatCode="dd.mm.yyyy hh:mm:ss"/>
</numFmts>
<fonts count="2">
<font><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><name val="Calibri"/></font>
</fonts>
<fills count="3">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE8EDF2"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="8">
<xf numFmtId="0"   fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0"   fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0"   fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="2"   fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="167" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function celula(ref, val, tip) {
  if (val == null || val === "") return `<c r="${ref}" s="${STILURI[tip] ?? 0}"/>`;
  const s = STILURI[tip] ?? 0;
  if (tip === "text" || typeof val === "string") {
    return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(val)}</t></is></c>`;
  }
  return `<c r="${ref}" s="${s}"><v>${val}</v></c>`;
}

function foaieXML({ coloane, randuri }) {
  const ultima = litColoana(coloane.length - 1);
  const cols = coloane.map((c, i) =>
    `<col min="${i+1}" max="${i+1}" width="${c.latime || 14}" customWidth="1"/>`).join("");

  const antet = `<row r="1">${coloane.map((c, i) =>
    celula(litColoana(i) + "1", c.titlu, "antet")).join("")}</row>`;

  const corp = randuri.map((r, ri) => {
    const nr = ri + 2;
    return `<row r="${nr}">${r.map((v, i) =>
      celula(litColoana(i) + nr, v, coloane[i].tip || "text")).join("")}</row>`;
  }).join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0">
<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
</sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${cols}</cols>
<sheetData>${antet}${corp}</sheetData>
<autoFilter ref="A1:${ultima}${randuri.length + 1}"/>
</worksheet>`;
}

/**
 * foi: [{ nume, coloane:[{titlu, latime, tip}], randuri:[[valori]] }]
 * tip: "text" | "numar" | "zecimal" | "data" | "ora" | "durata"
 * Întoarce un Uint8Array gata de descărcat.
 */
export function scrieXLSX(foi) {
  if (!foi.length) throw new Error("Niciun tabel de scris");
  // Excel refuză numele de foaie peste 31 de caractere sau cu : \ / ? * [ ]
  const nume = foi.map((f, i) => (f.nume || `Foaia${i+1}`).replace(/[:\\/?*[\]]/g, "-").slice(0, 31));

  const fisiere = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
${foi.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${nume.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets>
</workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${foi.map((_, i) => `<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")}
<Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
    "xl/styles.xml": strToU8(STYLES_XML),
  };
  foi.forEach((f, i) => { fisiere[`xl/worksheets/sheet${i+1}.xml`] = strToU8(foaieXML(f)); });

  return zipSync(fisiere, { level: 6 });
}

/** Descarcă un .xlsx construit cu scrieXLSX. */
export function descarcaXLSX(nume, octeti) {
  const bl = new Blob([octeti], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const u = URL.createObjectURL(bl);
  const a = document.createElement("a");
  a.href = u; a.download = nume;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
