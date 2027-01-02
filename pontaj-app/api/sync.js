/**
 * Sincronizarea pontajului — depozit comun pe Vercel Blob.
 *
 * ORGANIZAREA FIŞIERELOR, partea care contează cel mai mult:
 *
 *   d/<dispozitiv>/<AAAA-LL>.json   înregistrările unui telefon, pe o lună
 *   l/<dispozitiv>.json             lucrările trimise de pe acel telefon
 *   cheie.json                      codul de acces, pus la prima folosire
 *
 * Fiecare telefon scrie DOAR în fişierele lui. Nu există niciodată două
 * scrieri pe acelaşi fişier, deci nu se poate pierde o înregistrare pentru că
 * doi oameni au pontat în aceeaşi secundă — problema clasică a unui singur
 * fişier comun, şi cea care ar fi apărut exact la sfârşit de lună, pe bani.
 * Citirea adună toate fişierele şi le pune cap la cap.
 *
 * ORA: serverul îşi trimite ceasul la fiecare schimb. Telefonul îşi calculează
 * decalajul şi ştampilează evenimentele cu ora corectată — inclusiv offline,
 * dacă s-a sincronizat măcar o dată. Aşa un telefon cu ceasul greşit nu mai
 * strică pontajul.
 */
import { put, list, get } from "@vercel/blob";

const PREFIX = "pontaj/v1/";
const CHEIE = PREFIX + "cheie.json";
const MAX_CORP = 5 * 1024 * 1024;

const raspunde = (res, cod, date) => res.status(cod).json({ acum: Date.now(), ...date });

async function citesteJSON(pathname) {
  try {
    const r = await get(pathname, { access: "private", useCache: false });
    if (!r) return null;
    const txt = await new Response(r.stream).text();
    return JSON.parse(txt);
  } catch (e) {
    if (e?.name === "BlobNotFoundError") return null;
    throw e;
  }
}

const scrieJSON = (pathname, obiect) =>
  put(pathname, JSON.stringify(obiect), {
    access: "private", contentType: "application/json",
    addRandomSuffix: false, allowOverwrite: true,
  });

/**
 * Codul de acces se fixează la prima folosire şi rămâne. Fără el, oricine
 * nimereşte adresa ar putea scrie în pontaj. Se poate înlocui oricând punând
 * PONTAJ_COD în setările proiectului — aia are întâietate.
 */
async function codValid(cod) {
  if (!cod || String(cod).length < 6) return { ok: false, motiv: "Cod lipsă sau prea scurt" };
  if (process.env.PONTAJ_COD) {
    return process.env.PONTAJ_COD === cod
      ? { ok: true } : { ok: false, motiv: "Cod greșit" };
  }
  const k = await citesteJSON(CHEIE);
  if (!k?.cod) {
    await scrieJSON(CHEIE, { cod, fixatLa: new Date().toISOString() });
    return { ok: true, nou: true };
  }
  return k.cod === cod ? { ok: true } : { ok: false, motiv: "Cod greșit" };
}

const luniImplicite = () => {
  const d = new Date(), l = [];
  for (let i = 0; i < 2; i++) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    l.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`);
  }
  return l;
};

const curat = (s, lung = 64) => String(s || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, lung);

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    if (req.method === "GET") {
      const cod = req.query.cod;
      const v = await codValid(cod);
      if (!v.ok) return raspunde(res, 401, { eroare: v.motiv });

      const luni = (req.query.luni ? String(req.query.luni).split(",") : luniImplicite())
        .map(x => curat(x, 7)).filter(x => /^\d{4}-\d{2}$/.test(x)).slice(0, 24);

      const { blobs } = await list({ prefix: PREFIX + "d/", limit: 1000 });
      const alese = blobs.filter(b => luni.some(l => b.pathname.endsWith(`/${l}.json`)));

      // Pe langa date, raportam si CINE a trimis. Cu noua telefoane in hala,
      // intrebarea care se pune mereu cand lipseste ceva e "a trimis telefonul
      // lui X?". Fara raspunsul asta se ghiceste.
      const prezente = [], pontaje = [];
      const peDisp = new Map();
      await Promise.all(alese.map(async b => {
        const d = await citesteJSON(b.pathname);
        if (d?.prezente) prezente.push(...d.prezente);
        if (d?.pontaje)  pontaje.push(...d.pontaje);

        const disp = b.pathname.split("/")[3];
        const v = peDisp.get(disp) || { id: disp, prezente: 0, pontaje: 0, scrisLa: null, oameni: [] };
        v.prezente += d?.prezente?.length || 0;
        v.pontaje  += d?.pontaje?.length  || 0;
        if (d?.scrisLa && (!v.scrisLa || d.scrisLa > v.scrisLa)) v.scrisLa = d.scrisLa;
        for (const x of [...(d?.prezente || []), ...(d?.pontaje || [])]) {
          if (x?.operatorId && !v.oameni.includes(x.operatorId)) v.oameni.push(x.operatorId);
        }
        peDisp.set(disp, v);
      }));

      const { blobs: bl } = await list({ prefix: PREFIX + "l/", limit: 200 });
      const lucrari = new Map();
      await Promise.all(bl.map(async b => {
        const d = await citesteJSON(b.pathname);
        for (const x of d?.lucrari || []) lucrari.set(x.cod, x);
      }));

      return raspunde(res, 200, {
        luni, prezente, pontaje, lucrari: [...lucrari.values()],
        dispozitive: [...peDisp.values()].sort((x, y) => String(y.scrisLa || "").localeCompare(String(x.scrisLa || ""))),
      });
    }

    if (req.method === "POST") {
      const corp = req.body && typeof req.body === "object" ? req.body : JSON.parse(req.body || "{}");
      if (JSON.stringify(corp).length > MAX_CORP) return raspunde(res, 413, { eroare: "Prea multe date deodată" });

      const v = await codValid(corp.cod);
      if (!v.ok) return raspunde(res, 401, { eroare: v.motiv });

      const disp = curat(corp.dispozitiv);
      if (!disp) return raspunde(res, 400, { eroare: "Dispozitiv nerecunoscut" });

      // Grupăm pe lună şi scriem un fişier per lună. Luna unei înregistrări
      // vine din câmpul `zi` (prezenţe) sau din `start` (pontaje) — calculate
      // deja cu ora corectată de server, pe telefon.
      const peLuna = new Map();
      const pune = (luna, cheie, x) => {
        if (!/^\d{4}-\d{2}$/.test(luna)) return;
        if (!peLuna.has(luna)) peLuna.set(luna, { prezente: [], pontaje: [] });
        peLuna.get(luna)[cheie].push(x);
      };
      for (const p of corp.prezente || []) pune(String(p.zi || "").slice(0, 7), "prezente", p);
      for (const p of corp.pontaje || [])  pune(new Date(p.start).toISOString().slice(0, 7), "pontaje", p);

      // ÎMBINĂM cu ce era deja în fişierul lunii, nu rescriem peste.
      //
      // Altfel: un telefon căruia i se şterg datele din browser — sau care e
      // dat pe mâna altcuiva — trimite la prima deschidere liste goale, şi
      // şterge de pe server toată luna lui de pontaje. Nimeni n-ar observa
      // până la salarii, şi n-ar mai fi nimic de recuperat.
      //
      // La acelaşi id câştigă înregistrarea închisă, ca la îmbinarea de pe
      // telefon: o citire veche nu trebuie să redeschidă o fişă încheiată.
      const imbinaDupaId = (vechi = [], nou = []) => {
        const m = new Map();
        for (const x of [...vechi, ...nou]) {
          if (!x || !x.id) continue;
          const v = m.get(x.id);
          if (!v) { m.set(x.id, x); continue; }
          const xi = x.stop != null || x.plecare != null;
          const vi = v.stop != null || v.plecare != null;
          if (xi && !vi) m.set(x.id, x);
          else if (xi === vi && (x.stop || x.plecare || 0) >= (v.stop || v.plecare || 0)) m.set(x.id, x);
        }
        return [...m.values()];
      };

      await Promise.all([...peLuna.entries()].map(async ([luna, d]) => {
        const cale = `${PREFIX}d/${disp}/${luna}.json`;
        const vechi = await citesteJSON(cale);
        await scrieJSON(cale, {
          dispozitiv: disp, luna, scrisLa: new Date().toISOString(),
          prezente: imbinaDupaId(vechi?.prezente, d.prezente),
          pontaje:  imbinaDupaId(vechi?.pontaje,  d.pontaje),
        });
      }));

      if (Array.isArray(corp.lucrari)) {
        await scrieJSON(`${PREFIX}l/${disp}.json`, { dispozitiv: disp, lucrari: corp.lucrari });
      }

      return raspunde(res, 200, { ok: true, luni: [...peLuna.keys()], codNou: !!v.nou });
    }

    res.setHeader("Allow", "GET, POST");
    return raspunde(res, 405, { eroare: "Metodă nepermisă" });
  } catch (e) {
    // Nu verificăm dinainte existenţa unei variabile de mediu anume: Vercel
    // leagă depozitul şi prin OIDC, fără BLOB_READ_WRITE_TOKEN, iar o
    // verificare pe numele variabilei ar raporta „neconectat" cu depozitul
    // legat şi funcţional. Încercăm, şi traducem eşecul după ce spune el.
    const m = String(e?.message || e);
    const neconectat = /No token found|BLOB_READ_WRITE_TOKEN|store not found|Access denied|forbidden|unauthorized/i
      .test(m) || e?.name === "BlobStoreNotFoundError" || e?.name === "BlobAccessError";
    return raspunde(res, neconectat ? 503 : 500, {
      eroare: neconectat
        ? "Depozitul comun nu răspunde. În Vercel: depozitul Blob `pontaj` → Connections → " +
          "proiectul bpt-erp-ql14 trebuie conectat, şi proiectul reconstruit după aceea. " +
          "Detaliu: " + m
        : m,
    });
  }
}
