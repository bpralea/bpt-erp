/* Rulează automat după `npm run build` (hook-ul `postbuild` din package.json).
 *
 * De ce există: service worker-ul se activează DUPĂ ce pagina și-a cerut deja
 * bundle-ul JS, deci la prima vizită fișierul acela nu apucă să intre în cache.
 * Telefonul pare instalat, dar offline rămâne cu ecranul alb — exact când
 * e mai rău, adică în hală, când pică wi-fi-ul.
 *
 * Soluția: citim ce a ieșit din build și scriem lista exactă în dist/sw.js,
 * plus o versiune de cache derivată din conținut. Listă nouă -> cache nou ->
 * telefoanele iau versiunea nouă și o șterg pe cea veche, fără intervenție.
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { createHash } from "node:crypto";

const DIST = new URL("../dist/", import.meta.url).pathname;

function fisiere(dir) {
  const out = [];
  for (const nume of readdirSync(dir)) {
    const cale = join(dir, nume);
    if (statSync(cale).isDirectory()) out.push(...fisiere(cale));
    else out.push(cale);
  }
  return out;
}

const toate = fisiere(DIST);

// Ce merită ținut offline: shell-ul, bundle-urile cu hash, iconițele.
// NU service worker-ul însuși (se actualizează singur) și nu harta de surse.
const precache = toate
  .map((f) => "/" + relative(DIST, f).split(sep).join("/"))
  .filter((p) => p !== "/sw.js" && !p.endsWith(".map"))
  // Bucăţile „birou-*" (pdf.js + pdf-lib, ~3 MB împreună) citesc şi scriu
  // PDF-uri, iar asta se face la birou, cu internet. Precărcate, ar ateriza pe
  // fiecare telefon din hală, care nu deschide niciodată un PDF. Numele vine
  // din manualChunks, în vite.config.js — dacă se schimbă acolo, se schimbă
  // şi aici, altfel filtrul tace şi lasă tot să treacă.
  .filter((p) => !/\/birou-/.test(p) && !/\/pdf(\.worker)?[-.]/.test(p))
  .filter((p) => p !== "/index.html")   // e servit ca "/", îl adăugăm separat
  .sort();

const lista = ["/", ...precache];

const amprenta = createHash("sha256")
  .update(toate.filter((f) => !f.endsWith("sw.js")).sort().map((f) => f + ":" + statSync(f).size).join("|"))
  .digest("hex")
  .slice(0, 8);

const caleSW = join(DIST, "sw.js");
let sw = readFileSync(caleSW, "utf8");

const inainte = sw;
sw = sw
  .replace(/const CACHE = "[^"]*";/, `const CACHE = "pontaj-${amprenta}";`)
  .replace(/const SHELL = \[[^\]]*\];/, `const SHELL = ${JSON.stringify(lista)};`);

if (sw === inainte) {
  console.error("sw-precache: NU am putut rescrie dist/sw.js — s-au schimbat liniile CACHE/SHELL?");
  process.exit(1);
}

writeFileSync(caleSW, sw);
console.log(`sw-precache: cache pontaj-${amprenta}, ${lista.length} fișiere precărcate`);
