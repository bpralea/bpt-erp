// ─── Encoder QR minimal, fără dependențe ─────────────────────────────────────
// Aplicația nu are nicio librărie în afară de React și merită să rămână așa:
// pontajul ajunge pe o tabletă în atelier, unde orice dependență în plus
// înseamnă un build mai fragil și o suprafață de atac mai mare.
//
// Acoperă modul byte, nivel de corecție M, versiunile 1-6 (până la 108 octeți
// de date). O fișă de lucru are forma "BPT|<ofertă>|<reper>|<operație>", deci
// ~40 de caractere — încape lejer în versiunea 2-3.
// Versiunile 7+ ar cere și blocul de informații de versiune; nu ne trebuie.

// [total codewords, data codewords, ECC per bloc, nr. blocuri]  pentru nivel M
const SPEC_M = {
  1: [26,  16, 10, 1],
  2: [44,  28, 16, 1],
  3: [70,  44, 26, 1],
  4: [100, 64, 18, 2],
  5: [134, 86, 24, 2],
  6: [172,108, 16, 4],
};
// centrul tiparelor de aliniere (fără colțurile ocupate de tiparele de căutare)
const ALIGN = { 1: [], 2: [6,18], 3: [6,22], 4: [6,26], 5: [6,30], 6: [6,34] };
// informația de format pentru nivel M (biți 00), pe fiecare mască 0-7
const FORMAT_M = [
  0x5412, 0x5125, 0x5E7C, 0x5B4B, 0x45F9, 0x40CE, 0x4F97, 0x4AA0,
];

// ── aritmetică în GF(256), polinom generator 0x11D ──
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
(function initGF() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x; LOG[x] = i;
    x <<= 1; if (x & 0x100) x ^= 0x11D;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();
const gmul = (a, b) => (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];

function rsGenerator(n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const ng = new Array(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) {
      ng[j] ^= gmul(g[j], 1);
      ng[j + 1] ^= gmul(g[j], EXP[i]);
    }
    g = ng;
  }
  return g;
}

function rsEncode(data, nEcc) {
  const gen = rsGenerator(nEcc);
  const res = new Array(data.length + nEcc).fill(0);
  for (let i = 0; i < data.length; i++) res[i] = data[i];
  for (let i = 0; i < data.length; i++) {
    const c = res[i];
    if (c === 0) continue;
    for (let j = 0; j < gen.length; j++) res[i + j] ^= gmul(gen[j], c);
  }
  return res.slice(data.length);
}

// ── construiește fluxul de biți: mod byte + lungime + date + terminator ──
function buildData(bytes, ver) {
  const [, dataCw] = SPEC_M[ver];
  const bits = [];
  const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
  push(0b0100, 4);                       // indicator mod byte
  push(bytes.length, ver <= 9 ? 8 : 16); // câmp de lungime
  for (const b of bytes) push(b, 8);
  const cap = dataCw * 8;
  for (let i = 0; i < 4 && bits.length < cap; i++) bits.push(0);   // terminator
  while (bits.length % 8 !== 0) bits.push(0);
  const cw = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    cw.push(v);
  }
  const PAD = [0xEC, 0x11];
  let k = 0;
  while (cw.length < dataCw) cw.push(PAD[k++ % 2]);
  return cw;
}

// ── întrețese blocurile de date și de corecție, conform standardului ──
function interleave(dataCw, ver) {
  const [, dataTotal, eccPerBlock, nBlocks] = SPEC_M[ver];
  const base = Math.floor(dataTotal / nBlocks);
  const extra = dataTotal % nBlocks;           // ultimele blocuri au un codeword în plus
  const dBlocks = [], eBlocks = [];
  let p = 0;
  for (let i = 0; i < nBlocks; i++) {
    const len = base + (i >= nBlocks - extra ? 1 : 0);
    const blk = dataCw.slice(p, p + len); p += len;
    dBlocks.push(blk);
    eBlocks.push(rsEncode(blk, eccPerBlock));
  }
  const out = [];
  const maxD = Math.max(...dBlocks.map(b => b.length));
  for (let i = 0; i < maxD; i++)
    for (const b of dBlocks) if (i < b.length) out.push(b[i]);
  for (let i = 0; i < eccPerBlock; i++)
    for (const b of eBlocks) out.push(b[i]);
  return out;
}

// ── desenează tiparele fixe; `res` marchează modulele rezervate ──
function layout(ver) {
  const n = 17 + ver * 4;
  const m = Array.from({ length: n }, () => new Array(n).fill(0));
  const res = Array.from({ length: n }, () => new Array(n).fill(false));
  const set = (r, c, v) => { m[r][c] = v; res[r][c] = true; };

  const finder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
      const rr = r0 + r, cc = c0 + c;
      if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
      const on = (r >= 0 && r <= 6 && (c === 0 || c === 6)) ||
                 (c >= 0 && c <= 6 && (r === 0 || r === 6)) ||
                 (r >= 2 && r <= 4 && c >= 2 && c <= 4);
      set(rr, cc, on ? 1 : 0);
    }
  };
  finder(0, 0); finder(0, n - 7); finder(n - 7, 0);

  for (let i = 8; i < n - 8; i++) {           // tipare de sincronizare
    const v = i % 2 === 0 ? 1 : 0;
    set(6, i, v); set(i, 6, v);
  }
  const al = ALIGN[ver];
  for (const r of al) for (const c of al) {
    if ((r <= 8 && c <= 8) || (r <= 8 && c >= n - 9) || (r >= n - 9 && c <= 8)) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++)
      set(r + dr, c + dc, (Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0)) ? 1 : 0);
  }
  set(n - 8, 8, 1);                            // modulul întunecat, obligatoriu
  for (let i = 0; i < 9; i++) {                // zona informației de format
    if (!res[8][i]) set(8, i, 0);
    if (!res[i][8]) set(i, 8, 0);
  }
  for (let i = 0; i < 8; i++) {
    if (!res[8][n - 1 - i]) set(8, n - 1 - i, 0);
    if (!res[n - 1 - i][8]) set(n - 1 - i, 8, 0);
  }
  return { m, res, n };
}

const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function penalty(m, n) {
  let p = 0;
  // regula 1: serii de 5+ module identice pe rând sau coloană
  for (let i = 0; i < n; i++) {
    for (const byRow of [true, false]) {
      let run = 1;
      for (let j = 1; j < n; j++) {
        const a = byRow ? m[i][j] : m[j][i], b = byRow ? m[i][j - 1] : m[j - 1][i];
        if (a === b) { run++; } else { if (run >= 5) p += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) p += 3 + (run - 5);
    }
  }
  // regula 2: blocuri 2x2 de aceeași culoare
  for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++)
    if (m[r][c] === m[r][c+1] && m[r][c] === m[r+1][c] && m[r][c] === m[r+1][c+1]) p += 3;
  // regula 3: tipare 1011101 cu zonă liniștită de 4
  const P1 = [1,0,1,1,1,0,1,0,0,0,0], P2 = [0,0,0,0,1,0,1,1,1,0,1];
  for (let i = 0; i < n; i++) for (let j = 0; j + 11 <= n; j++) {
    for (const byRow of [true, false]) {
      let o1 = true, o2 = true;
      for (let k = 0; k < 11; k++) {
        const v = byRow ? m[i][j + k] : m[j + k][i];
        if (v !== P1[k]) o1 = false;
        if (v !== P2[k]) o2 = false;
      }
      if (o1) p += 40; if (o2) p += 40;
    }
  }
  // regula 4: abaterea de la 50% module întunecate
  let dark = 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) dark += m[r][c];
  p += Math.floor(Math.abs(dark * 100 / (n * n) - 50) / 5) * 10;
  return p;
}

// Plasarea celor 15 biți de format, în două copii, conform ISO/IEC 18004.
// Bitul 0 e cel mai puțin semnificativ. Ordinea nu e intuitivă și e ușor de
// greșit: o inversare aici dă un cod care arată corect dar nu se citește.
function placeFormat(m, n, mask) {
  const bits = FORMAT_M[mask];
  // biții se parcurg de la cel mai semnificativ: get(0) e bitul 14.
  const get = (i) => (bits >> (14 - i)) & 1;
  // copia 1, în jurul tiparului de căutare din stânga sus
  for (let i = 0; i <= 5; i++) m[8][i] = get(i);
  m[8][7] = get(6); m[8][8] = get(7); m[7][8] = get(8);
  for (let i = 9; i <= 14; i++) m[14 - i][8] = get(i);
  // Copia 2, împărțită între stânga jos și dreapta sus. Sunt 15 biți pe 15
  // celule: 7 pe verticală (rândurile n-1 … n-7) și 8 pe orizontală
  // (coloanele n-8 … n-1). Celula (n-8, 8) NU e format, e modulul întunecat.
  for (let i = 0; i <= 6; i++)  m[n - 1 - i][8] = get(i);
  for (let i = 7; i <= 14; i++) m[8][n - 15 + i] = get(i);
  m[n - 8][8] = 1;                       // modulul întunecat
}

/** Întoarce matricea de module (0/1) pentru textul dat. */
export function qrMatrix(text) {
  const bytes = Array.from(new TextEncoder().encode(text));
  let ver = 0;
  for (let v = 1; v <= 6; v++) {
    // biți disponibili minus antetul (4 biți mod + 8 biți lungime la v1-9)
    const cap = Math.floor((SPEC_M[v][1] * 8 - 4 - (v <= 9 ? 8 : 16)) / 8);
    if (bytes.length <= cap) { ver = v; break; }
  }
  if (!ver) throw new Error("Text prea lung pentru QR versiunea 6 (max ~105 caractere)");

  const codewords = interleave(buildData(bytes, ver), ver);
  const { m, res, n } = layout(ver);

  // traseu în zigzag, de jos-dreapta în sus, sărind coloana de sincronizare
  const bits = [];
  for (const cw of codewords) for (let i = 7; i >= 0; i--) bits.push((cw >> i) & 1);
  let bi = 0, up = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let k = 0; k < n; k++) {
      const row = up ? n - 1 - k : k;
      for (const c of [col, col - 1]) {
        if (res[row][c]) continue;
        m[row][c] = bi < bits.length ? bits[bi++] : 0;
      }
    }
    up = !up;
  }

  // alege masca cu penalizarea minimă
  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    const t = m.map(r => r.slice());
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++)
      if (!res[r][c] && MASKS[mask](r, c)) t[r][c] ^= 1;
    placeFormat(t, n, mask);
    const p = penalty(t, n);
    if (!best || p < best.p) best = { p, t };
  }
  return best.t;
}

/** Desenează QR-ul ca SVG. `size` = latura în px, `quiet` = margine în module. */
export function qrSVG(text, size = 160, quiet = 4) {
  const m = qrMatrix(text);
  const n = m.length, total = n + quiet * 2;
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++)
    if (m[r][c]) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">`
       + `<rect width="${total}" height="${total}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
