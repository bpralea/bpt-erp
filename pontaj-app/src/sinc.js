/**
 * Sincronizarea cu depozitul comun.
 *
 * Regula de bază: telefonul scrie ÎNTÂI local şi abia apoi trimite. În hală
 * pică semnalul, iar un pontaj care aşteaptă reţeaua ca să fie înregistrat e
 * un pontaj pierdut. Local e adevărul imediat; serverul e adevărul comun.
 *
 * Îmbinarea se face pe `id`, iar la acelaşi id câştigă înregistrarea mai
 * completă (cea cu `stop` sau `plecare`), nu cea mai nouă. Altfel o citire de
 * pe server, luată de dinainte ca cineva să apese Plecare, ar putea redeschide
 * o prezenţă deja închisă.
 */
import { setDecalaj } from "./pontaj.js";

const K_DISP = "bptp_dispozitiv";
const K_COD  = "bptp_cod";
const K_DEC  = "bptp_decalaj";
const K_ULT  = "bptp_ultima_sinc";

const ia = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const pune = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

/** Identificatorul telefonului. Se naşte o dată şi rămâne: el decide în ce
 *  fişier de pe server scrie telefonul ăsta, deci nu trebuie să se schimbe. */
export function dispozitivId() {
  let v = ia(K_DISP);
  if (!v) {
    v = "d" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
    pune(K_DISP, v);
  }
  return v;
}

/** Codul de acces vine o singură dată prin link (#cod=...), ca şi #birou. */
export function citesteCodDinAdresa() {
  try {
    const m = /[#&]cod=([A-Za-z0-9_-]{6,64})/.exec(location.hash || "");
    if (m) {
      pune(K_COD, m[1]);
      const rest = (location.hash || "").replace(/[#&]cod=[A-Za-z0-9_-]+/, "");
      history.replaceState(null, "", location.pathname + location.search + (rest === "#" ? "" : rest));
      return m[1];
    }
  } catch {}
  return ia(K_COD);
}
export const codulMeu = () => ia(K_COD);
export const areCod = () => !!ia(K_COD);

/**
 * Pune codul de mână.
 *
 * Trebuie să existe calea asta, nu doar linkul: pe iPhone, aplicaţia pusă pe
 * ecranul principal are memoria ei, separată de Safari. Codul pus în Safari
 * NU trece în aplicaţia instalată, iar aplicaţia n-are bară de adresă prin
 * care să primească un link cu #cod=. Fără un câmp în aplicaţie, telefonul
 * ăla rămâne pe veci nesincronizat, şi pontează în gol.
 */
export function puneCod(cod) {
  const c = String(cod || "").trim();
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(c)) return false;
  pune(K_COD, c);
  return true;
}

// Decalajul faţă de server se reţine, ca să fie corect şi offline.
try { const d = ia(K_DEC); if (d) setDecalaj(Number(d) || 0); } catch {}
export const ultimaSinc = () => Number(ia(K_ULT)) || 0;

function potriveste(val) {
  // La acelaşi id, păstrăm varianta închisă: o fişă oprită nu se redeschide.
  const m = new Map();
  for (const x of val) {
    const v = m.get(x.id);
    if (!v) { m.set(x.id, x); continue; }
    const xInchis = x.stop != null || x.plecare != null;
    const vInchis = v.stop != null || v.plecare != null;
    if (xInchis && !vInchis) m.set(x.id, x);
    else if (xInchis === vInchis && (x.stop || x.plecare || 0) > (v.stop || v.plecare || 0)) m.set(x.id, x);
  }
  return [...m.values()];
}

export const imbina = (local, depeServer) => potriveste([...depeServer, ...local]);

/**
 * Trimite ce are telefonul şi aduce tot ce au trimis celelalte.
 * Întoarce { ok, prezente, pontaje, lucrari, eroare }. Nu aruncă niciodată:
 * o sincronizare nereuşită nu trebuie să oprească pontarea.
 */
export async function sincronizeaza({ prezente, pontaje, lucrari, luni, trimiteLucrari }) {
  const cod = codulMeu();
  if (!cod) return { ok: false, eroare: "Telefonul ăsta n-are codul de acces." };

  const corp = {
    cod, dispozitiv: dispozitivId(),
    prezente: prezente || [], pontaje: pontaje || [],
  };
  if (trimiteLucrari) corp.lucrari = lucrari || [];

  try {
    const rP = await fetch("/api/sync", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corp),
    });
    const dP = await rP.json().catch(() => ({}));
    if (!rP.ok) return { ok: false, eroare: dP.eroare || `Server: ${rP.status}` };

    // Ora serverului, din acelaşi răspuns: decalajul intră în vigoare imediat.
    if (dP.acum) {
      const d = dP.acum - Date.now();
      setDecalaj(d); pune(K_DEC, String(d));
    }

    const q = new URLSearchParams({ cod });
    if (luni?.length) q.set("luni", luni.join(","));
    const rG = await fetch("/api/sync?" + q.toString());
    const dG = await rG.json().catch(() => ({}));
    if (!rG.ok) return { ok: false, eroare: dG.eroare || `Server: ${rG.status}` };

    pune(K_ULT, String(Date.now()));
    return {
      ok: true,
      prezente: dG.prezente || [], pontaje: dG.pontaje || [], lucrari: dG.lucrari || [],
      dispozitive: Array.isArray(dG.dispozitive) ? dG.dispozitive : [],
    };
  } catch (e) {
    return { ok: false, eroare: "Fără legătură cu serverul" };
  }
}
