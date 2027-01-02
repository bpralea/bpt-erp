import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { sincronizeaza, imbina, citesteCodDinAdresa, areCod, ultimaSinc, dispozitivId, puneCod } from "./sinc.js";
import { analizeazaDosar, desenComanda, scrieInDosar, poateScrieInDosar } from "./incarcare.js";
import { scrieXLSX, descarcaXLSX } from "./xlsx.js";
import { raportPontaj, raportTimpi, lunaAcum, etichetaLuna } from "./rapoarte.js";
import { qrSVG } from "./qr.js";
import {
  POSTURI_DEF, OPERATORI_DEF, SCHIMBURI_DEF, FAZE,
  codFisa, parseCod, minute, deschisePePost, pornesteFisa, opresteFisa,
  suspecte, oreZi, timpiReali, citesteLucrari, construiesteTimpi, descarca,
  sosire, plecare, prezentaDeschisa, prezenteSuspecte, orePrezenta, ziLocala, csvPrezenta, numeFaza,
  operatiaPostului,
  acum, setDecalaj,
} from "./pontaj.js";

// Aplicația stă pe o tabletă, în hală, lângă o mașină. Deci: contrast mare,
// ținte de atins cu mănuși de lucru, și nimic care să ceară citit atent.
const T = {
  bg: "#0f1419", panel: "#171d24", hover: "#222a33", input: "#10161c",
  border: "#2a333d", text: "#e8edf2", muted: "#9aa7b4", dim: "#6b7986",
  accent: "#2d7ff9", ok: "#1db954", warn: "#f0a020", rau: "#e5484d",
};

const usePersist = (key, initial) => {
  const [v, setV] = useState(() => {
    try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : initial; }
    catch { return initial; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} }, [key, v]);
  return [v, setV];
};

// Android/Chrome anunță că aplicația se poate instala printr-un eveniment pe care
// trebuie să-l prindem și să-l ținem: prompt()-ul merge o singură dată, și doar
// dintr-un click al omului. Pe iPhone evenimentul nu există — acolo instalarea se
// face din Share -> "Add to Home Screen", deci butonul nu apare și nu promitem nimic.
const useInstalabil = () => {
  const ev = useRef(null);
  const [gata, setGata] = useState(false);
  useEffect(() => {
    const prinde = (e) => { e.preventDefault(); ev.current = e; setGata(true); };
    const instalat = () => { ev.current = null; setGata(false); };
    window.addEventListener("beforeinstallprompt", prinde);
    window.addEventListener("appinstalled", instalat);
    return () => {
      window.removeEventListener("beforeinstallprompt", prinde);
      window.removeEventListener("appinstalled", instalat);
    };
  }, []);
  const instaleaza = async () => {
    if (!ev.current) return;
    ev.current.prompt();
    await ev.current.userChoice;
    ev.current = null; setGata(false);
  };
  return [gata, instaleaza];
};

// Pe iPhone, Apple nu permite niciun buton de instalare în pagină: singura cale
// e Share -> „Add to Home Screen". Nimeni nu ghicește asta, deci o arătăm — dar
// doar pe iOS, doar în Safari şi doar cât timp aplicația NU e deja instalată.
const esteIOS = () => {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  // iPadOS se dă drept Mac, îl prindem după ecranul tactil.
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
};
const esteInstalata = () => {
  try {
    return window.navigator.standalone === true ||
           window.matchMedia("(display-mode: standalone)").matches;
  } catch { return false; }
};
// Chrome/Firefox pe iOS nu au „Add to Home Screen" — acolo sfatul ar fi greşit.
const esteSafariIOS = () => esteIOS() && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent || "");

const CHEIE_SFAT = "bptp_sfat_instalare";

function SfatInstalareIOS() {
  const [ascuns, setAscuns] = useState(() => {
    try { return localStorage.getItem(CHEIE_SFAT) === "1"; } catch { return false; }
  });
  if (ascuns || !esteSafariIOS() || esteInstalata()) return null;
  return (
    <div style={{ ...S.card, borderColor:T.accent, background:`${T.accent}12`,
                  display:"flex", gap:12, alignItems:"flex-start", marginBottom:16 }}>
      <div style={{ flex:1, minWidth:0, fontSize:13, lineHeight:1.65, color:T.muted }}>
        <div style={{ fontWeight:800, color:T.text, marginBottom:4 }}>Pune-o pe ecranul telefonului</div>
        Apasă <b style={{ color:T.text }}>Share</b> (pătratul cu săgeată în sus, jos în bara Safari),
        derulează şi alege <b style={{ color:T.text }}>Add to Home Screen</b>.
        Se deschide pe tot ecranul şi merge şi fără internet.
      </div>
      <button
        onClick={() => { try { localStorage.setItem(CHEIE_SFAT, "1"); } catch {} setAscuns(true); }}
        style={{ ...S.mic(T.hover, T.dim), flexShrink:0 }}>✕</button>
    </div>
  );
}

/**
 * Starea sincronizării, în antet. Mic, dar necesar: fără el, un telefon care
 * n-a mai trimis de trei zile arată exact ca unul în regulă, şi se descoperă
 * la salarii.
 */
function IndicatorSinc({ sinc, onClick }) {
  const vechi = sinc.cand && (Date.now() - sinc.cand) > 2 * 3600000;
  let culoare = T.dim, semn = "○", titlu = "Neconectat la depozitul comun";
  if (sinc.stare === "merge")    { culoare = T.dim;  semn = "◍"; titlu = "Se sincronizează…"; }
  else if (sinc.stare === "bine"){ culoare = vechi ? T.warn : T.ok; semn = "●";
                                   titlu = "Sincronizat " + (sinc.cand ? fmtOra(sinc.cand) : ""); }
  else if (sinc.stare === "eroare") { culoare = T.warn; semn = "●";
                                      titlu = (sinc.eroare || "Nesincronizat") +
                                        (sinc.cand ? ` · ultima reuşită ${fmtOra(sinc.cand)}` : " · niciodată"); }
  else if (sinc.stare === "fara-cod") { culoare = T.warn; semn = "○"; titlu = "Telefonul n-are codul de acces"; }
  return (
    <div onClick={onClick} title={titlu} aria-label={titlu}
         style={{ cursor:"pointer", color:culoare, fontSize:15, lineHeight:1, padding:"6px 4px" }}>
      {semn}
    </div>
  );
}

const fmtDur = (m) => {
  const t = Math.round(m);
  return t < 60 ? `${t} min` : `${Math.floor(t / 60)}h ${String(t % 60).padStart(2, "0")}m`;
};
const fmtOra = (ms) => new Date(ms).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
const azi = () => new Date().toISOString().slice(0, 10);

const S = {
  card: { background: T.panel, border: `1px solid ${T.border}`, borderRadius: 12, padding: 18 },
  lbl: { fontSize: 11, color: T.dim, fontWeight: 700, marginBottom: 7, textTransform: "uppercase", letterSpacing: .5 },
  inp: { width: "100%", padding: "14px 14px", borderRadius: 9, border: `1px solid ${T.border}`,
         background: T.input, color: T.text, fontSize: 16, fontWeight: 600, boxSizing: "border-box" },
  btn: (bg, fg = "#fff") => ({ background: bg, color: fg, padding: "16px 22px", borderRadius: 10,
         fontSize: 16, fontWeight: 700, border: "none", cursor: "pointer", width: "100%" }),
  mic: (bg, fg = "#fff") => ({ background: bg, color: fg, padding: "9px 15px", borderRadius: 8,
         fontSize: 13, fontWeight: 600, border: "none", cursor: "pointer" }),
};

// ─── Scanner ─────────────────────────────────────────────────────────────────
// Două căi de citire, alese după ce are browserul:
//
//  1. BarcodeDetector — nativ, rapid, nu costă nimic la descărcare. E în Chrome
//     pe Android, adică pe aproape toate telefoanele din atelier.
//  2. jsQR — de rezervă, pentru Safari pe iPhone, care nu are BarcodeDetector.
//     Se descarcă DOAR acolo unde lipseşte primul (import dinamic => bucată
//     separată la build), deci telefoanele Android nu plătesc pentru el.
//
// Decodarea cu jsQR e în JavaScript şi ţine câteva zeci de milisecunde pe cadru,
// deci nu o pornim la fiecare cadru: o dată la ~120 ms e mai mult decât suficient
// pentru un om care ţine telefonul în faţa unei fişe, şi nu încinge bateria.
const PAS_DECODARE_MS = 120;
const LAT_DECODARE = 480;   // cadrul se micşorează înainte de decodare: mai rapid, la fel de sigur

function Scanner({ onCod, onClose }) {
  const vid = useRef(null);
  const [err, setErr] = useState(null);
  const [incarca, setIncarca] = useState(false);

  // Callback-ul trece printr-un ref, iar efectul de mai jos nu depinde de el.
  // ALTFEL: părintele se redesenează la fiecare secundă (ceasul din banda de
  // stare), funcţia primită e alta de fiecare dată, efectul se reia, camera se
  // opreşte şi reporneşte — şi iOS răspunde cu „The operation was aborted".
  // Camera nu apucă să pornească niciodată.
  const cb = useRef(onCod);
  cb.current = onCod;

  useEffect(() => {
    let oprit = false, stream = null;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (oprit) { stream.getTracks().forEach(t => t.stop()); return; }
        if (vid.current) { vid.current.srcObject = stream; await vid.current.play(); }
      } catch (e) {
        setErr("Nu pot porni camera: " + (e?.message || e) +
               ". Dacă e prima dată, acceptă accesul la cameră. Altfel, tastează codul de pe fișă.");
        return;
      }

      // Calea de rezervă, care merge peste tot. E scoasă separat fiindcă se
      // ajunge la ea pe două drumuri: browserul n-are cititor nativ (iPhone),
      // sau are unul care nu funcţionează (vezi mai jos).
      const cuJsQR = async () => {
        let jsQR;
        setIncarca(true);
        try { jsQR = (await import("jsqr")).default; }
        catch {
          setErr("Nu pot încărca cititorul de coduri. Tastează numărul reperului de pe desen.");
          return;
        } finally { setIncarca(false); }
        if (oprit) return;

        const cv = document.createElement("canvas");
        const cx = cv.getContext("2d", { willReadFrequently: true });
        const tick = () => {
          if (oprit || !vid.current) return;
          const v = vid.current;
          if (v.readyState >= 2 && v.videoWidth) {
            const k = Math.min(1, LAT_DECODARE / v.videoWidth);
            cv.width = Math.round(v.videoWidth * k);
            cv.height = Math.round(v.videoHeight * k);
            cx.drawImage(v, 0, 0, cv.width, cv.height);
            try {
              const px = cx.getImageData(0, 0, cv.width, cv.height);
              // inversionAttempts: codul e negru pe alb pe desenul tipărit, dar
              // "attemptBoth" prinde şi o copie proastă, sau codul citit de pe ecran.
              const r = jsQR(px.data, px.width, px.height, { inversionAttempts: "attemptBoth" });
              if (r?.data) return cb.current(r.data);
            } catch {}
          }
          setTimeout(tick, PAS_DECODARE_MS);
        };
        tick();
      };

      // Cititorul nativ, unde chiar funcţionează. Pe Android el vine din Google
      // Play Services şi se descarcă la prima folosire — până atunci `detect`
      // aruncă, iar mai devreme înghiţeam eroarea şi lăsam camera să se uite la
      // cod la nesfârşit, fără să se întâmple nimic. Acum: întrebăm întâi ce
      // formate ştie, şi dacă tot eşuează de câteva ori la rând, trecem pe jsQR.
      let det = null;
      if ("BarcodeDetector" in window) {
        try {
          const formate = await window.BarcodeDetector.getSupportedFormats?.();
          if (!formate || formate.includes("qr_code")) {
            det = new window.BarcodeDetector({ formats: ["qr_code"] });
          }
        } catch { det = null; }
      }
      if (oprit) return;

      if (det) {
        let greseli = 0;
        const tick = async () => {
          if (oprit || !vid.current) return;
          try {
            const r = await det.detect(vid.current);
            greseli = 0;
            if (r?.length) return cb.current(r[0].rawValue);
          } catch {
            if (++greseli >= 3) return cuJsQR();   // nu mai insistăm degeaba
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      } else {
        cuJsQR();
      }
    })();
    return () => { oprit = true; stream?.getTracks().forEach(t => t.stop()); };
  }, []);
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.9)", zIndex:900, display:"flex",
                  flexDirection:"column", alignItems:"center", justifyContent:"center", gap:18, padding:20 }}>
      {err ? <div style={{ color:"#fff", fontSize:16, textAlign:"center", maxWidth:380 }}>{err}</div>
           : <video ref={vid} playsInline autoPlay muted
                    style={{ width:"min(92vw,480px)", borderRadius:14, background:"#000" }} />}
      <div style={{ color:"#aab", fontSize:14 }}>
        {incarca ? "Se pregătește cititorul…" : "Îndreaptă camera spre codul de pe fișă"}
      </div>
      <button onClick={onClose} style={{ ...S.btn(T.hover, T.text), width:"auto", padding:"14px 40px" }}>Închide</button>
    </div>
  );
}

// Telefonul unui operator trebuie să facă un singur lucru: scanezi, îți alegi
// numele și utilajul, pontezi. Lucrările, registrul și exportul sunt treaba
// patronului — pe telefonul din hală sunt doar loc de greșeli („Golește tot"
// e la două apăsări de Terminal).
//
// Deci fiecare dispozitiv are un rol, ținut local:
//   "atelier" (implicit) — doar Terminalul, fără bară de navigare
//   "birou"              — tot
//
// Deblocarea se face deschizând linkul cu #birou la coadă, o singură dată;
// dispozitivul ține minte, deci merge și după instalarea pe ecranul principal
// (aplicația instalată pornește de la "/", fără hash). Fără parolă: aici nu
// ne apărăm de rău intenționat, ci de apăsat din greșeală.
// Times New Roman, cerut de Bogdan. Nu e instalat pe Android, deci lista merge
// mai departe prin clonele lui cu aceleaşi măsuri (Tinos, Liberation Serif) şi
// se opreşte la serif-ul de sistem — aceeaşi aşezare în pagină peste tot, fără
// să atârne de un font descărcat, care offline n-ar veni.
const FONT = "'Times New Roman', Times, Tinos, 'Liberation Serif', 'Nimbus Roman', serif";

const CHEIE_MOD = "bptp_mod";
const citesteMod = () => {
  try {
    // Hash-ul poate duce mai multe lucruri deodată — „#birou&cod=xxxx" — fiindcă
    // un singur link e mai simplu de trimis pe WhatsApp decât două. Deci citim
    // bucăţile, nu hash-ul întreg: o potrivire exactă ar fi ratat tăcut modul
    // birou de fiecare dată când linkul duce şi codul de acces.
    const bucati = (location.hash || "").replace(/^#/, "").toLowerCase().split("&").filter(Boolean);
    const curata = (nou) => {
      localStorage.setItem(CHEIE_MOD, nou);
      const ramase = (location.hash || "").replace(/^#/, "").split("&")
        .filter(x => !/^(birou|admin|atelier)$/i.test(x));
      history.replaceState(null, "", location.pathname + location.search +
        (ramase.length ? "#" + ramase.join("&") : ""));
      return nou;
    };
    if (bucati.includes("birou") || bucati.includes("admin")) return curata("birou");
    if (bucati.includes("atelier")) return curata("atelier");
    return localStorage.getItem(CHEIE_MOD) === "birou" ? "birou" : "atelier";
  } catch { return "atelier"; }
};

export default function App() {
  const [mod, setMod] = useState(citesteMod);
  const [ecran, setEcran] = useState("terminal");
  const [pontaje, setPontaje] = usePersist("bptp_pontaje", []);
  const [lucrari, setLucrari] = usePersist("bptp_lucrari", []);
  const [prezente, setPrezente] = usePersist("bptp_prezente", []);
  // Lista de oameni şi de posturi NU se salvează pe telefon, intenţionat.
  // Cât timp se ţine în cod, o copie locală ar fi doar un cache care blochează
  // actualizarea: am corectat un nume, am urcat, şi pe telefoanele care
  // deschiseseră deja aplicaţia ar fi rămas tot cel vechi — exact capcana în
  // care am intrat prima dată. Citite din cod la fiecare deschidere, orice
  // modificare ajunge peste tot la următoarea pornire cu internet.
  // Pontajele reţin `operatorId`, nu numele, deci redenumirea nu strică istoricul.
  const operatori = OPERATORI_DEF;
  const posturi   = POSTURI_DEF;

  // Curăţăm copiile rămase din versiunile dinainte, ca să nu pară că aplicaţia
  // are două surse de adevăr dacă se umblă prin datele telefonului.
  useEffect(() => {
    try { localStorage.removeItem("bptp_operatori"); localStorage.removeItem("bptp_posturi"); } catch {}
  }, []);
  const [operatorId, setOperatorId] = usePersist("bptp_op", "");
  const [postId, setPostId]         = usePersist("bptp_post", "");
  const [mesaj, setMesaj] = useState(null);
  const arata = (m, rau = false) => { setMesaj({ m, rau }); setTimeout(() => setMesaj(null), 3200); };

  const [, forta] = useState(0);
  useEffect(() => { const t = setInterval(() => forta(x => x + 1), 10000); return () => clearInterval(t); }, []);

  const numeOp   = (id) => operatori.find(o => o.id === id)?.nume || id || "—";
  const numePost = (id) => posturi.find(p => p.id === id)?.nume || id || "—";
  const lucrareaLui = (cod) => lucrari.find(l => l.cod === cod);

  const sus = useMemo(() => suspecte(pontaje), [pontaje]);
  const susPrez = useMemo(() => prezenteSuspecte(prezente), [prezente]);

  // ─── Sincronizarea cu depozitul comun ──────────────────────────────────────
  // Local rămâne sursa imediată; serverul e cel comun. Pontarea nu aşteaptă
  // niciodată reţeaua, iar ce n-a apucat să plece pleacă la următoarea rundă.
  const [sinc, setSinc] = useState({ stare: "nepornit", cand: ultimaSinc(), eroare: null });
  // Ce telefoane au trimis, ca sa se vada din birou care tace.
  const [dispozitive, setDispozitive] = useState([]);
  const dateRef = useRef({ prezente, pontaje, lucrari, mod });
  dateRef.current = { prezente, pontaje, lucrari, mod };

  // Identificatorul telefonului se naşte la prima pornire, nu la prima
  // sincronizare reuşită: el decide în ce fişier de pe server scrie telefonul
  // ăsta, şi trebuie să fie acelaşi şi dacă primeşte codul abia peste o lună.
  useEffect(() => { dispozitivId(); citesteCodDinAdresa(); }, []);

  // Cerut din antet sau din banda de avertizare, când telefonul n-are cod.
  const cereCod = useCallback(() => {
    const c = window.prompt(
      "Codul de acces al atelierului.\n\nÎl ai în linkul primit, după „#cod=\".", "");
    if (c === null) return;
    if (!puneCod(c)) { arata("Cod nepotrivit — litere şi cifre, măcar 6 caractere", true); return; }
    arata("Cod salvat, sincronizez…");
    setTimeout(() => ruleaza(false), 50);
  }, []);

  const ruleaza = useCallback(async (tacut = true, luni = null) => {
    if (!areCod()) { setSinc(s => ({ ...s, stare:"fara-cod" })); return; }
    setSinc(s => ({ ...s, stare:"merge" }));
    const d = dateRef.current;
    const r = await sincronizeaza({
      prezente: d.prezente, pontaje: d.pontaje, lucrari: d.lucrari, luni,
      // Lucrările se trimit doar din birou: telefoanele din hală le primesc,
      // nu le propun. Altfel o ştergere de pe un telefon ar învia-o de pe altul.
      trimiteLucrari: d.mod === "birou",
    });
    if (!r.ok) {
      setSinc({ stare:"eroare", cand: ultimaSinc(), eroare: r.eroare });
      if (!tacut) arata(r.eroare, true);
      return;
    }
    setPrezente(p => imbina(p, r.prezente));
    setPontaje(p => imbina(p, r.pontaje));
    if (d.mod !== "birou" && r.lucrari.length) {
      setLucrari(l => {
        const m = new Map(r.lucrari.map(x => [x.cod, x]));
        for (const x of l) if (!m.has(x.cod)) m.set(x.cod, x);
        return [...m.values()];
      });
    }
    setSinc({ stare:"bine", cand: Date.now(), eroare:null });
    setDispozitive(r.dispozitive);
    const n = r.dispozitive.length;
    if (!tacut) arata(`Sincronizat · ${n} ${n === 1 ? "dispozitiv" : "dispozitive"}`);
  }, []);

  // La pornire, apoi din trei în trei minute, şi imediat ce revine semnalul.
  useEffect(() => {
    ruleaza();
    const t = setInterval(() => ruleaza(), 180000);
    const laNet = () => ruleaza();
    window.addEventListener("online", laNet);
    return () => { clearInterval(t); window.removeEventListener("online", laNet); };
  }, [ruleaza]);
  const [sePoateInstala, instaleaza] = useInstalabil();

  // Dacă aplicația e deja deschisă și se adaugă #birou în bara de adrese,
  // browserul nu reîncarcă pagina — schimbarea de hash e „aceeaşi pagină".
  // Fără asta, linkul pare că nu face nimic şi omul crede că s-a stricat.
  useEffect(() => {
    const laHash = () => setMod(citesteMod());
    window.addEventListener("hashchange", laHash);
    return () => window.removeEventListener("hashchange", laHash);
  }, []);

  return (
    <div style={{ fontFamily:FONT, background:T.bg,
                  minHeight:"100vh", color:T.text,
                  paddingBottom:"calc(30px + env(safe-area-inset-bottom))" }}>
      <div style={{ borderBottom:`1px solid ${T.border}`,
                    padding:"calc(14px + env(safe-area-inset-top)) 18px 14px", display:"flex",
                    alignItems:"center", gap:14, background:T.panel, position:"sticky", top:0, zIndex:50 }}>
        <div style={{ width:34, height:34, borderRadius:8, background:T.accent, display:"flex",
                      alignItems:"center", justifyContent:"center", fontWeight:800, fontSize:17 }}>B</div>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontWeight:800, fontSize:16, lineHeight:1.2 }}>Pontaj atelier</div>
          <div style={{ fontSize:11, color:T.dim, letterSpacing:.6 }}>
            BPT-MOULDS{mod === "birou" ? " · BIROU" : ""}
          </div>
        </div>
        {sePoateInstala && (
          <button onClick={instaleaza} style={{ ...S.mic(T.accent, "#fff"), fontSize:12, padding:"7px 11px" }}>
            ⤓ Instalează
          </button>
        )}
        <IndicatorSinc sinc={sinc}
          onClick={() => (sinc.stare === "fara-cod" ? cereCod() : ruleaza(false))} />
        {mod === "birou" && (sus.length + susPrez.length) > 0 && (
          <div onClick={() => setEcran("registru")} style={{ fontSize:12, color:T.warn, fontWeight:700, cursor:"pointer" }}>
            ⚠ {sus.length + susPrez.length}
          </div>
        )}
      </div>

      {mod === "birou" && (
        <div style={{ display:"flex", gap:8, padding:"14px 18px 0", flexWrap:"wrap", alignItems:"center" }}>
          {[["terminal","⏱ Terminal"],["lucrari","🏷 Lucrări"],["registru","📋 Registru"],["export","↑ Export"]]
            .map(([id, et]) => (
            <button key={id} onClick={() => setEcran(id)}
              style={S.mic(ecran===id ? T.accent : T.hover, ecran===id ? "#fff" : T.muted)}>{et}</button>
          ))}
          <button
            onClick={() => {
              if (!confirm("Treci acest telefon pe mod atelier?\n\nRămâne doar Terminalul. Ca să revii, deschizi linkul cu #birou la coadă.")) return;
              try { localStorage.setItem(CHEIE_MOD, "atelier"); } catch {}
              setEcran("terminal"); setMod("atelier");
            }}
            style={{ ...S.mic(T.hover, T.dim), marginLeft:"auto" }}>
            → mod atelier
          </button>
        </div>
      )}

      <div style={{ padding:18, maxWidth:680 }}>
        {sinc.stare === "fara-cod" && (
          <div onClick={cereCod}
               style={{ ...S.card, borderColor:T.warn, background:`${T.warn}12`,
                        cursor:"pointer", marginBottom:16, display:"flex",
                        gap:12, alignItems:"center" }}>
            <div style={{ flex:1, minWidth:0, fontSize:13, lineHeight:1.6, color:T.muted }}>
              <div style={{ fontWeight:800, color:T.text, marginBottom:3 }}>
                Telefonul ăsta nu trimite nimic
              </div>
              Pontajele rămân doar aici şi nu ajung în rapoarte. Apasă ca să pui
              codul de acces — îl ai în linkul primit, după „#cod=”.
            </div>
            <div style={{ ...S.mic(T.warn, "#1a1206"), flexShrink:0, fontWeight:700 }}>Pune codul</div>
          </div>
        )}
        <SfatInstalareIOS />
        {(mod === "atelier" || ecran === "terminal") && <Terminal {...{ pontaje, setPontaje, lucrari, operatori, posturi,
          operatorId, setOperatorId, postId, setPostId, arata, numeOp, numePost, lucrareaLui,
          prezente, setPrezente }} />}
        {mod === "birou" && ecran === "lucrari"  && <Lucrari  {...{ lucrari, setLucrari, arata }} />}
        {mod === "birou" && ecran === "registru" && <Registru {...{ pontaje, setPontaje, operatori, sus, numeOp, numePost, prezente, setPrezente }} />}
        {mod === "birou" && ecran === "export"   && <Export   {...{ pontaje, lucrari, prezente, operatori, posturi, arata, ruleaza, sinc, dispozitive }} />}
      </div>

      {mesaj && (
        <div style={{ position:"fixed", left:16, right:16, bottom:18, background: mesaj.rau ? T.rau : T.ok,
                      color:"#fff", padding:"14px 18px", borderRadius:10, fontWeight:700, fontSize:15,
                      boxShadow:"0 8px 28px rgba(0,0,0,.45)", zIndex:800, maxWidth:650, margin:"0 auto" }}>
          {mesaj.m}
        </div>
      )}
    </div>
  );
}

// ─── Terminal ────────────────────────────────────────────────────────────────
function Terminal({ pontaje, setPontaje, lucrari, operatori, posturi, operatorId, setOperatorId,
                    postId, setPostId, arata, numeOp, numePost, lucrareaLui,
                    prezente, setPrezente }) {
  const [scan, setScan] = useState(false);
  const [cod, setCod] = useState("");
  const [faza, setFaza] = useState("productie");
  const [bun, setBun] = useState("");
  const [reb, setReb] = useState("");
  const activ = deschisePePost(pontaje, postId)[0] || null;
  const prezentaAzi = prezentaDeschisa(prezente, operatorId);

  const laSosire = () => {
    const r = sosire(prezente, operatorId);
    if (r.deja) return arata("Ești deja pontat ca prezent", true);
    setPrezente(r.prezente);
    arata(`Sosire ${numeOp(operatorId)}, ora ${fmtOra(acum())}`);
  };

  const laPlecare = () => {
    // Plecarea cu o fișă încă deschisă e cea mai bună ocazie să prindem scanarea
    // uitată: omul e încă aici şi poate închide el, corect.
    const deschise = pontaje.filter(p => p.operatorId === operatorId && !p.stop);
    if (deschise.length && !confirm(
      `Mai ai ${deschise.length === 1 ? "o fișă deschisă" : deschise.length + " fișe deschise"}: ` +
      `${deschise.map(p => p.numeReper).join(", ")}.\n\nPleci oricum? Fișa rămâne deschisă și va fi marcată ca suspectă.`
    )) return;
    const r = plecare(prezente, operatorId);
    if (r.lipsa) return arata("Nu ai o sosire înregistrată", true);
    setPrezente(r.prezente);
    arata(`Plecare ${numeOp(operatorId)}, ora ${fmtOra(acum())}`);
  };

  /**
   * Ce a tastat omul -> codul fişei.
   *
   * Scanarea dă codul întreg, dar cine tastează scrie ce vede mare pe desen:
   * „148361-A". Cerea codul întreg şi răspundea „cod nerecunoscut" — corect
   * tehnic, inutil în hală. Acceptăm deci şi numărul reperului, cu sau fără
   * revizie, şi spunem limpede când nu-l găsim.
   */
  const codDinCeAScris = (text) => {
    const t = String(text || "").trim();
    if (!t) return { eroare: "Scrie numărul reperului de pe desen" };
    if (parseCod(t)) return { cod: t };

    const n = (x) => String(x || "").toLowerCase().replace(/[\s_]/g, "");
    const cauta = n(t);
    const potrivite = (test) => {
      const m = new Map();
      for (const l of lucrari) if (test(n(l.reper), n(l.numePiesa))) m.set(l.cod, l);
      return [...m.values()];
    };
    let g = potrivite((r, np) => r === cauta || np === cauta);
    // „148361" trebuie să găsească „148361-A": numărul de desen fără revizie.
    if (!g.length) g = potrivite((r) => r.startsWith(cauta) && cauta.length >= 4);
    if (g.length === 1) return { cod: g[0].cod };
    if (g.length > 1) {
      return { eroare: `„${t}" se potriveşte cu ${g.length} repere: ` +
        g.map(x => x.reper).join(", ") + ". Scrie-l întreg." };
    }
    return { eroare: `Nu găsesc reperul „${t}". E încărcată comanda în Lucrări?` };
  };

  const porneste = (cScris) => {
    if (!operatorId || !postId) return arata("Alege întâi numele și utilajul", true);
    const gasit = codDinCeAScris(cScris);
    if (gasit.eroare) return arata(gasit.eroare, true);
    const c = gasit.cod;
    const p = parseCod(c);
    if (!p) return arata("Cod nerecunoscut: " + String(c).slice(0, 40), true);
    const l = lucrareaLui(String(c).trim());
    const op = operatiaPostului(posturi, postId);
    const { pontaje: next, predatDeLa } = pornesteFisa(pontaje, {
      cod: String(c).trim(), postId, operatorId, faza, numeReper: l?.numePiesa || p.reperId,
      operatie: op,
    });
    setPontaje(next); setScan(false); setCod("");
    arata(predatDeLa && predatDeLa !== operatorId
      ? `Preluat de la ${numeOp(predatDeLa)}`
      : `Pornit: ${l?.numePiesa || p.reperId} · ${op}`);
  };

  // Ceasul din banda de stare trebuie să meargă, altfel „MERGE" arată mort.
  // La 15 secunde, nu la una: banda afişează minute, deci o bătaie pe secundă
  // însemna cincizeci şi nouă de redesenări degeaba pe minut, pe un telefon
  // ţinut toată ziua în hală. Cifra se schimbă oricum la cel mult 15 secunde
  // după minutul real, ceea ce nimeni nu observă.
  const [, bate] = useState(0);
  useEffect(() => {
    if (scan) return;                       // camera deschisă: nu redesena deloc
    if (!activ && !prezentaAzi) return;
    const t = setInterval(() => bate(n => n + 1), 15000);
    return () => clearInterval(t);
  }, [activ, prezentaAzi, scan]);

  /**
   * Pauza inchide fisa curenta si deschide una de pauza pe acelasi reper.
   * Bucatile scrise pana acum se trec pe fisa inchisa; campul gol inseamna 0,
   * si e corect: eticheta cere "facute ACUM", deci ce urmeaza se adauga.
   */
  const intraInPauza = () => {
    if (!activ) return;
    const cod = activ.cod, reper = activ.numeReper, op = activ.operatie;
    let next = opresteFisa(pontaje, activ.id, {
      qtyBun: Number(bun) || 0, qtyRebut: Number(reb) || 0,
    });
    const r = pornesteFisa(next, { cod, postId, operatorId, faza: "intrerupere",
                                   numeReper: reper, operatie: op });
    setPontaje(r.pontaje); setBun(""); setReb(""); setFaza("productie");
    arata("Pauză — ceasul merge separat");
  };

  const reiaLucrul = () => {
    if (!activ) return;
    const cod = activ.cod, reper = activ.numeReper, op = activ.operatie;
    let next = opresteFisa(pontaje, activ.id, {});
    const r = pornesteFisa(next, { cod, postId, operatorId, faza: "productie",
                                   numeReper: reper, operatie: op });
    setPontaje(r.pontaje); setFaza("productie");
    arata("Reluat: " + reper);
  };

  const opreste = () => {
    if (!activ) return;
    if (activ.faza === "productie" && bun === "") return arata("Scrie câte bucăți bune ai făcut în repriza asta", true);
    setPontaje(opresteFisa(pontaje, activ.id, {
      qtyBun: bun === "" ? null : Number(bun), qtyRebut: Number(reb) || 0 }));
    setBun(""); setReb("");
    arata(`Oprit după ${fmtDur(minute(activ.start, acum()))}`);
  };

  const l = activ ? lucrareaLui(activ.cod) : null;

  // ─── Starea postului, ca un semafor ────────────────────────────────────────
  // Operatorul trebuie să ştie din capul scării ce face utilajul, fără să
  // citească. Deci starea nu e o etichetă într-un colţ: e culoarea benzii de
  // sus, pe toată lăţimea, şi cifra mare din ea.
  // O fisa pornita decide culoarea, chiar daca omul nu e pontat. Prezenta
  // conteaza doar cand nu merge nimic. Altfel utilajul putea sa taie de doua
  // ore si banda sa scrie linistit NEPONTAT — exact ce nu vrem sa nu se vada.
  const stare = activ
              ? (activ.faza === "intrerupere" ? "pauza"
               : activ.faza === "pregatire"   ? "pregatire" : "merge")
              : !prezentaAzi ? "nepontat" : "liber";

  const BANDA = {
    nepontat:  { fond:"#1c2128", eticheta:"NEPONTAT" },
    liber:     { fond:"#232c36", eticheta:"ÎN HALĂ" },
    pregatire: { fond:"#2d7ff9", eticheta:"PREGĂTIRE" },
    merge:     { fond:"#14b85a", eticheta:"MERGE" },
    pauza:     { fond:"#f0a020", eticheta:"PAUZĂ" },
  }[stare];
  const peBanda = stare === "pregatire" ? "#04142e" : stare === "merge" ? "#04210f"
                : stare === "pauza" ? "#241701" : T.text;

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16 }}>

      {/* Banda de stare, pe toată lăţimea ecranului: marginile negative ies din
          căptuşeala paginii, ca să nu rămână rame în jurul culorii. */}
      <div style={{ margin:"-18px -18px 0", padding:"20px 18px",
                    background:BANDA.fond, color:peBanda }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <div style={{ width:12, height:12, borderRadius:"50%", background:peBanda,
                        opacity: stare === "nepontat" ? .45 : 1 }} />
          <div style={{ fontSize:14, fontWeight:800, letterSpacing:1.8 }}>{BANDA.eticheta}</div>
          <div style={{ flex:1 }} />
          {activ && (
            <div style={{ fontSize:13, fontWeight:700, opacity:.75 }}>
              {activ.operatie || numeFaza(activ.faza)}
            </div>
          )}
        </div>

        {activ ? (
          <>
            <div style={{ fontSize:48, fontWeight:800, letterSpacing:-1.2, lineHeight:1.05,
                          marginTop:8, fontVariantNumeric:"tabular-nums" }}>
              {fmtDur(minute(activ.start, acum()))}
            </div>
            <div style={{ fontSize:17, fontWeight:700, opacity:.85, marginTop:2 }}>
              {activ.numeReper}{l?.qty ? ` · ${l.qty} buc de făcut` : ""}
            </div>
            <div style={{ fontSize:12, opacity:.6, marginTop:2 }}>
              {numePost(activ.postId)} · {numeOp(activ.operatorId)} · de la {fmtOra(activ.start)}
            </div>
            {/* Fisa merge, dar omul nu figureaza in hala. Orele lui nu se
                socotesc nicaieri cat timp e asa. */}
            {!prezentaAzi && (
              <div style={{ fontSize:13, fontWeight:700, marginTop:8, padding:"7px 10px",
                            borderRadius:8, background:"rgba(0,0,0,.22)" }}>
                Nu eşti pontat — apasă „Salut" ca să ţi se numere orele.
              </div>
            )}
          </>
        ) : prezentaAzi ? (
          <div style={{ fontSize:15, opacity:.75, marginTop:7 }}>
            de la {fmtOra(prezentaAzi.sosire)} · {fmtDur(minute(prezentaAzi.sosire, acum()))}
            {postId ? ` · ${numePost(postId)}` : ""}
          </div>
        ) : (
          <div style={{ fontSize:15, opacity:.75, marginTop:7 }}>
            Apasă „Salut" când ajungi în hală.
          </div>
        )}
      </div>

      {/* Cine şi unde. Ascuns cât timp merge ceva: atunci nu se schimbă. */}
      {!activ && (
        <div style={S.card}>
          <div style={{ display:"grid", gap:12, gridTemplateColumns:"1fr" }}>
            <div>
              <div style={S.lbl}>Nume</div>
              <select style={S.inp} value={operatorId} onChange={e => setOperatorId(e.target.value)}>
                <option value="">— alege —</option>
                {operatori.map(o => <option key={o.id} value={o.id}>{o.nume}</option>)}
              </select>
            </div>
            <div>
              <div style={S.lbl}>Utilajul</div>
              <select style={S.inp} value={postId} onChange={e => setPostId(e.target.value)}>
                <option value="">— alege —</option>
                {posturi.map(p => <option key={p.id} value={p.id}>{p.nume}</option>)}
              </select>
            </div>
          </div>
        </div>
      )}

      {operatorId && !prezentaAzi && (
        <button onClick={laSosire} style={{ ...S.btn("#14b85a", "#04210f"), fontSize:19, padding:"22px" }}>
          Salut — am ajuns
        </button>
      )}

      {activ ? (
        <div style={{ display:"flex", flexDirection:"column", gap:11 }}>
          {activ.faza !== "intrerupere" && (
            <div style={S.card}>
              <div style={{ display:"grid", gap:12, gridTemplateColumns:"1fr 1fr" }}>
                <div><div style={S.lbl}>Bucăți bune acum</div>
                  <input style={S.inp} inputMode="numeric" value={bun} onChange={e => setBun(e.target.value)}
                    placeholder={l?.qty ? String(l.qty) : "ex. 12"} /></div>
                <div><div style={S.lbl}>Rebut</div>
                  <input style={S.inp} inputMode="numeric" value={reb} onChange={e => setReb(e.target.value)} placeholder="0" /></div>
              </div>
            </div>
          )}

          <button onClick={opreste} style={{ ...S.btn(T.hover, T.text), fontSize:19, padding:"22px",
                    display:"flex", alignItems:"center", justifyContent:"flex-start", gap:14 }}>
            <span style={{ width:12, height:12, borderRadius:"50%", background:T.dim, flexShrink:0 }} />
            Gata — am terminat
          </button>

          {activ.faza === "intrerupere" ? (
            <button onClick={reiaLucrul} style={{ ...S.btn("#14b85a", "#04210f"), fontSize:19, padding:"22px",
                      display:"flex", alignItems:"center", justifyContent:"flex-start", gap:14 }}>
              <span style={{ width:12, height:12, borderRadius:"50%", background:"#04210f", flexShrink:0 }} />
              Reia lucrul
            </button>
          ) : (
            <button onClick={intraInPauza} style={{ ...S.btn(T.hover, T.text), fontSize:19, padding:"22px",
                      display:"flex", alignItems:"center", justifyContent:"flex-start", gap:14 }}>
              <span style={{ width:12, height:12, borderRadius:"50%", background:T.warn, flexShrink:0 }} />
              Pauză prelucrare
              <span style={{ flex:1 }} />
              <span style={{ fontSize:13, fontWeight:600, color:T.dim }}>sculă, material</span>
            </button>
          )}

          <button onClick={() => setScan(true)} style={{ ...S.mic(T.hover, T.muted), padding:"15px" }}>
            📷 Altă piesă — predau fișa asta
          </button>
        </div>
      ) : (
        <div style={S.card}>
          {/* Nicio alegere înainte de scanare: cât timp lucrul e singura fază
              posibilă, un rând de butoane ar fi fost doar o apăsare în plus.
              Pauza se ia din ecranul de lucru, când chiar se întâmplă. */}
          <button onClick={() => setScan(true)} style={{ ...S.btn(T.accent), marginBottom:14, fontSize:19, padding:"22px" }}>
            📷 Scanează fișa
          </button>
          <div style={S.lbl}>sau scrie numărul reperului</div>
          <div style={{ display:"flex", gap:9 }}>
            <input style={{ ...S.inp, flex:1 }} value={cod} onChange={e => setCod(e.target.value)}
              placeholder="ex. 148361-A" onKeyDown={e => e.key === "Enter" && porneste(cod)} />
            <button onClick={() => porneste(cod)} style={{ ...S.mic(T.hover, T.text), padding:"0 20px" }}>OK</button>
          </div>
        </div>
      )}

      <div style={S.card}>
        <div style={S.lbl}>Ultimele pe {numePost(postId)}</div>
        {pontaje.filter(p => p.postId === postId).slice(-6).reverse().map(p => (
          <div key={p.id} style={{ display:"flex", justifyContent:"space-between", gap:10,
                                    padding:"10px 0", borderBottom:`1px solid ${T.border}` }}>
            <div style={{ minWidth:0 }}>
              <div style={{ fontWeight:600 }}>{p.numeReper}</div>
              <div style={{ color:T.dim, fontSize:11 }}>
                {numeOp(p.operatorId)} · {numeFaza(p.faza)}{p.inchisDe === "predare" && " · predat"}
              </div>
            </div>
            <div style={{ textAlign:"right", color:T.muted, fontSize:13, whiteSpace:"nowrap" }}>
              {p.stop ? fmtDur(minute(p.start, p.stop)) : "în lucru"}
              {p.qtyBun != null && <div style={{ fontSize:11, color:T.dim }}>{p.qtyBun} buc</div>}
            </div>
          </div>
        ))}
        {pontaje.filter(p => p.postId === postId).length === 0 &&
          <div style={{ color:T.dim, fontSize:14 }}>Nimic încă pe postul ăsta.</div>}
      </div>

      {prezentaAzi && (
        <button onClick={laPlecare} style={{ ...S.mic(T.hover, T.rau), padding:"15px" }}>
          La revedere — am plecat
        </button>
      )}

      {scan && <Scanner onCod={porneste} onClose={() => setScan(false)} />}
    </div>
  );
}

// ─── Lucrări: importate din ofertare sau scrise de mână ──────────────────────
const OPERATII = ["debitare","strunjire","frezare","găurire+filetare","finisare","tratament","control"];
const FARA_CLIENT = "Fără client";
const FARA_COMANDA = "Fără comandă";
const esc = (s) => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

// Româna cere „1 fișă", „3 fișe", dar „21 de fișe" — regula lui „de" peste 19,
// pe ultimele două cifre. Scris o dată aici, ca să nu apară „1 fișe" prin interfață.
const nrFise = (n) => {
  const r = n % 100;
  if (n === 1) return "1 fișă";
  return (r === 0 || r > 19) ? `${n} de fișe` : `${n} fișe`;
};

function Lucrari({ lucrari, setLucrari, arata }) {
  const fis = useRef(null);
  const fisDosar = useRef(null);
  const fisFolder = useRef(null);
  const [propunere, setPropunere] = useState(null);
  const [ocupat, setOcupat] = useState(false);

  const analizeaza = async (fisiere) => {
    if (!fisiere.length) return;
    setOcupat(true);
    try {
      const p = await analizeazaDosar(fisiere);
      setPropunere(p);
      arata(`${p.repere.length === 1 ? "Un reper găsit" : p.repere.length + " repere găsite"}` +
            (p.comanda ? ` · comanda ${p.comanda}` : ""));
    } catch (e) {
      arata(e?.message || String(e), true);
    } finally {
      setOcupat(false);
      // Acelaşi dosar ales de două ori la rând nu declanşează change dacă nu
      // golim câmpul — aşa că golim.
      if (fisDosar.current) fisDosar.current.value = "";
      if (fisFolder.current) fisFolder.current.value = "";
    }
  };

  // Fişele reperelor din propunere, fără a le crea încă: aceleaşi date ajung
  // şi pe desen, şi în listă, deci se calculează o singură dată.
  const fiseDinPropunere = () => {
    const comanda = (propunere.comanda || "").trim() || "MANUAL";
    const client = (propunere.client || "").trim();
    return propunere.repere.map(r => ({
      cod: codFisa(comanda, r.reper), oferta: comanda, client, reper: r.reper,
      numePiesa: r.reper, qty: Number(r.qty) || 1, timpEstimatMin: null,
      termen: propunere.termen || "",
    }));
  };

  const desenele = async (caFisiere = false) => {
    setOcupat(true);
    try {
      const r = await desenComanda(propunere.intrari, fiseDinPropunere());
      const comanda = (propunere.comanda || "comanda").trim();
      if (caFisiere) {
        descarca(`desene-${comanda}-QR.zip`, r.zip(), "application/zip");
      } else {
        // Un singur document, deschis într-o filă nouă: de acolo se apasă
        // Print şi gata. Fără zip de dezarhivat şi fără deschis fişier cu
        // fişier — „unde le dau print" nu trebuie să fie o întrebare.
        const u = URL.createObjectURL(new Blob([await r.unite()], { type:"application/pdf" }));
        const f = window.open(u, "_blank");
        if (!f) { descarca(`desene-${comanda}-QR.pdf`, await r.unite(), "application/pdf"); }
        setTimeout(() => URL.revokeObjectURL(u), 60000);
      }
      arata(r.fara.length
        ? `${r.puse} desene cu QR · fără PDF: ${r.fara.join(", ")}`
        : `${r.puse} ${r.puse === 1 ? "desen gata" : "desene gata"} de tipărit`);
    } catch (e) {
      arata(e?.message || String(e), true);
    } finally { setOcupat(false); }
  };

  const salveazaInDosar = async () => {
    setOcupat(true);
    try {
      const r = await desenComanda(propunere.intrari, fiseDinPropunere());
      const { scrise, anulat, dosar } = await scrieInDosar(r.fisiere);
      if (anulat) return;
      arata(`${scrise} ${scrise === 1 ? "desen scris" : "desene scrise"} în ${dosar}` +
            (r.fara.length ? ` · fără PDF: ${r.fara.join(", ")}` : ""));
    } catch (e) {
      arata(e?.message || String(e), true);
    } finally { setOcupat(false); }
  };

  const confirmaDosar = () => {
    const comanda = (propunere.comanda || "").trim() || "MANUAL";
    const fise = fiseDinPropunere();
    setLucrari(p => {
      const m = new Map(p.map(x => [x.cod, x]));
      for (const f of fise) m.set(f.cod, f);
      return [...m.values()];
    });
    setPropunere(null);
    arata(`${nrFise(fise.length)} din comanda ${comanda}`);
  };
  // O fişă pe reper. Pe unde trece se vede la faţa locului, din postul la care
  // se scanează — nu se scrie dinainte pe hârtie.
  const [nou, setNou] = useState({ client:"", comanda:"", reper:"", qty:"" });
  const [inchise, setInchise] = useState({});

  const importa = async (f) => {
    if (!f) return;
    try {
      const l = citesteLucrari(await f.text());
      // nu suprascrie: adaugă ce lipsește, păstrează restul
      setLucrari(prev => {
        const m = new Map(prev.map(x => [x.cod, x]));
        for (const x of l) m.set(x.cod, x);
        return [...m.values()];
      });
      arata(`${l.length} lucrări importate`);
    } catch (e) { arata(e.message || String(e), true); }
  };

  // Clienții și comenzile deja folosite, ca sugestii: altfel „Dibalex" devine
  // „dibalex" şi „DIBALEX" pe trei fişe diferite, şi gruparea se rupe.
  const clientiCunoscuti = useMemo(
    () => [...new Set(lucrari.map(l => (l.client || "").trim()).filter(Boolean))].sort(), [lucrari]);
  const comenziCunoscute = useMemo(() => {
    const c = (nou.client || "").trim().toLowerCase();
    return [...new Set(lucrari
      .filter(l => !c || (l.client || "").trim().toLowerCase() === c)
      .map(l => (l.oferta || "").trim())
      .filter(v => v && v !== "MANUAL"))].sort();
  }, [lucrari, nou.client]);

  const adauga = () => {
    const reper = nou.reper.trim();
    if (!reper) return arata("Scrie numărul reperului sau al desenului", true);

    const comanda = nou.comanda.trim() || "MANUAL";
    const cod = codFisa(comanda, reper);
    const exista = lucrari.some(l => l.cod === cod);
    const fisa = {
      cod, oferta: comanda, client: nou.client.trim(), reper,
      numePiesa: reper, qty: Number(nou.qty) || 1, timpEstimatMin: null, termen: "",
    };
    setLucrari(p => [...p.filter(x => x.cod !== cod), fisa]);
    setNou({ ...nou, reper:"", qty:"" });
    arata(exista ? `${reper} actualizat` : `${reper} adăugat`);
  };

  // client -> comandă -> fișe. Gruparea se face pe câmpuri, nu pe cod, ca să
  // arate la fel şi lucrările venite din ofertare, şi cele adăugate de mână.
  const grupe = useMemo(() => {
    const perClient = new Map();
    for (const l of lucrari) {
      const c = (l.client || "").trim() || FARA_CLIENT;
      const o = (l.oferta || "").trim();
      const com = (!o || o === "MANUAL") ? FARA_COMANDA : o;
      if (!perClient.has(c)) perClient.set(c, new Map());
      const m = perClient.get(c);
      if (!m.has(com)) m.set(com, []);
      m.get(com).push(l);
    }
    const ordine = (a, b) => a[0] === FARA_CLIENT ? 1 : b[0] === FARA_CLIENT ? -1 : a[0].localeCompare(b[0], "ro");
    return [...perClient.entries()].sort(ordine).map(([client, m]) => ({
      client,
      total: [...m.values()].reduce((s, v) => s + v.length, 0),
      comenzi: [...m.entries()]
        .sort((a, b) => a[0] === FARA_COMANDA ? 1 : b[0] === FARA_COMANDA ? -1 : b[0].localeCompare(a[0], "ro"))
        .map(([comanda, fise]) => ({ comanda, fise })),
    }));
  }, [lucrari]);

  const tipareste = (fise, titlu) => {
    if (!fise.length) return arata("Nicio fișă de tipărit", true);
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Fișe de lucru${titlu ? " — " + esc(titlu) : ""}</title><style>
 @page{size:A4;margin:10mm} body{font-family:"Times New Roman",Times,Tinos,serif;margin:0}
 h1{font-size:12pt;margin:0 0 4mm;font-weight:700}
 h1 span{font-weight:400;color:#555}
 .g{display:grid;grid-template-columns:1fr 1fr;gap:6mm}
 .f{border:1px solid #333;border-radius:3mm;padding:4mm;display:flex;gap:4mm;align-items:center;break-inside:avoid}
 .t{flex:1;min-width:0} .n{font-size:13pt;font-weight:700;margin:0 0 1mm}
 .o{font-size:11pt;text-transform:uppercase;letter-spacing:.5pt;margin:0 0 2mm}
 .m{font-size:8pt;color:#555;margin:0;word-break:break-all}</style></head><body>
${titlu ? `<h1>${esc(titlu)} <span>· ${nrFise(fise.length)} · ${new Date().toLocaleDateString("ro-RO")}</span></h1>` : ""}
<div class="g">
${fise.map(l => `<div class="f">${qrSVG(l.cod, 132)}<div class="t">
<p class="n">${esc(l.numePiesa)}</p><p class="o">${l.qty} buc</p>
<p class="m">${l.client ? esc(l.client) : ""}${l.oferta && l.oferta !== "MANUAL" ? " · com. " + esc(l.oferta) : ""}${l.termen ? " · termen " + esc(l.termen) : ""}</p>
<p class="m">${esc(l.cod)}</p></div></div>`).join("")}
</div><script>window.onload=()=>window.print()</script></body></html>`;
    const w = window.open("", "_blank");
    if (!w) return arata("Permite ferestrele pop-up ca să poți tipări", true);
    w.document.write(html); w.document.close();
  };

  const stergeGrup = (fise, eticheta) => {
    if (!confirm(`Ștergi ${nrFise(fise.length)} de la ${eticheta}?`)) return;
    const set = new Set(fise.map(f => f.cod));
    setLucrari(p => p.filter(x => !set.has(x.cod)));
    arata(`${nrFise(fise.length)} șterse`);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
      <div style={S.card}>
        <div style={S.lbl}>Dosarul comenzii</div>
        <div style={{ fontSize:13, color:T.muted, marginBottom:14, lineHeight:1.6 }}>
          Încarcă dosarul aşa cum a venit de la client, sau o arhivă .zip.
          Reperele le scot din numele desenelor, iar cantităţile din PDF-ul
          comenzii — pe urmă le confirmi.
        </div>
        <input ref={fisDosar} type="file" multiple style={{ display:"none" }}
          onChange={e => analizeaza([...e.target.files])} />
        {/* webkitdirectory merge pe calculator; pe telefon butonul al doilea
            rămâne singura cale, de aia sunt amândouă. */}
        <input ref={fisFolder} type="file" multiple webkitdirectory="" directory=""
          style={{ display:"none" }} onChange={e => analizeaza([...e.target.files])} />
        <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
          <button onClick={() => fisFolder.current?.click()} disabled={ocupat}
            style={{ ...S.btn(T.accent), flex:"1 1 180px", opacity: ocupat ? .6 : 1 }}>
            {ocupat ? "Mă uit prin fişiere…" : "↓ Încarcă dosarul"}
          </button>
          <button onClick={() => fisDosar.current?.click()} disabled={ocupat}
            style={{ ...S.btn(T.hover, T.text), flex:"1 1 180px", opacity: ocupat ? .6 : 1 }}>
            sau alege fişierele
          </button>
        </div>
      </div>

      {propunere && (
        <div style={{ ...S.card, borderColor:T.accent }}>
          <div style={S.lbl}>De confirmat</div>
          <div style={{ display:"grid", gap:10, gridTemplateColumns:"1fr 1fr", marginBottom:12 }}>
            <input style={S.inp} placeholder="Client" value={propunere.client}
              onChange={e => setPropunere({ ...propunere, client:e.target.value })} />
            <input style={S.inp} placeholder="Comandă" value={propunere.comanda}
              onChange={e => setPropunere({ ...propunere, comanda:e.target.value })} />
          </div>

          {propunere.avertisment && (
            <div style={{ fontSize:12, color:T.warn, marginBottom:10, lineHeight:1.6 }}>
              {propunere.avertisment}
            </div>
          )}

          {propunere.repere.map((r, i) => (
            <div key={r.reper} style={{ display:"flex", gap:10, alignItems:"center",
                                         padding:"8px 0", borderTop:`1px solid ${T.border}` }}>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontWeight:600 }}>{r.reper}</div>
                <div style={{ color:T.dim, fontSize:11 }}>
                  {r.fisiere.join(" · ")}{r.variante.length ? ` · +${r.variante.length} variantă` : ""}
                </div>
              </div>
              <input style={{ ...S.inp, width:78, textAlign:"center", padding:"9px 6px" }}
                inputMode="numeric" placeholder="buc" value={r.qty}
                onChange={e => {
                  const rep = [...propunere.repere];
                  rep[i] = { ...r, qty: e.target.value };
                  setPropunere({ ...propunere, repere: rep });
                }} />
              <button onClick={() => setPropunere({ ...propunere,
                        repere: propunere.repere.filter(x => x.reper !== r.reper) })}
                style={S.mic(T.hover, T.rau)}>✕</button>
            </div>
          ))}

          <div style={{ display:"flex", gap:8, marginTop:14, flexWrap:"wrap" }}>
            <button onClick={confirmaDosar} disabled={!propunere.repere.length || ocupat}
              style={{ ...S.btn(T.accent), flex:"1 1 100%", opacity: propunere.repere.length ? 1 : .45 }}>
              Fă {nrFise(propunere.repere.length)}
            </button>
            <button onClick={() => desenele(false)} disabled={!propunere.repere.length || ocupat}
              style={{ ...S.btn(T.hover, T.text), flex:"1 1 200px",
                       opacity: (propunere.repere.length && !ocupat) ? 1 : .45 }}>
              {ocupat ? "Lucrez…" : "🖨 Desenele cu QR — de tipărit"}
            </button>
            {poateScrieInDosar() && (
              <button onClick={salveazaInDosar} disabled={!propunere.repere.length || ocupat}
                style={{ ...S.btn(T.hover, T.text), flex:"1 1 200px",
                         opacity: (propunere.repere.length && !ocupat) ? 1 : .45 }}>
                💾 În dosarul comenzii
              </button>
            )}
            <button onClick={() => desenele(true)} disabled={!propunere.repere.length || ocupat}
              style={{ ...S.mic(T.hover, T.dim), flex:"0 0 auto", padding:"13px 14px" }}>
              ⤓ zip
            </button>
            <button onClick={() => setPropunere(null)}
              style={{ ...S.btn(T.hover, T.dim), flex:"0 0 auto", width:"auto", padding:"13px 18px" }}>
              Renunţ
            </button>
          </div>
          <div style={{ fontSize:11, color:T.dim, marginTop:10, lineHeight:1.6 }}>
            „De tipărit" deschide toate desenele într-un singur document, într-o
            filă nouă — apeşi Print acolo şi gata. „În dosarul comenzii" le scrie
            lângă originale, pe calculator, ca „&lt;reper&gt;-QR.pdf" — desenul
            clientului nu se atinge. „zip" le dă ca fişiere separate.
            Codul stă în colţul din dreapta sus, pe fundal alb, şi se scalează
            după mărimea foii, ca să rămână citibil şi dacă tipăreşti un A2
            redus pe A4. Originalele nu se ating.
          </div>
        </div>
      )}

      <div style={S.card}>
        <div style={S.lbl}>Din aplicația de ofertare</div>
        <div style={{ fontSize:13, color:T.muted, marginBottom:14, lineHeight:1.6 }}>
          În ofertare apeși „Export lucrări" şi încarci aici fişierul. Lucrările existente rămân.
        </div>
        <input ref={fis} type="file" accept=".json,application/json" style={{ display:"none" }}
          onChange={e => importa(e.target.files[0])} />
        <button onClick={() => fis.current?.click()} style={S.btn(T.accent)}>↓ Încarcă lucrări</button>
      </div>

      <div style={S.card}>
        <div style={S.lbl}>Generator de fișe — o fișă cu QR pentru fiecare reper</div>
        <div style={{ fontSize:12, color:T.dim, marginBottom:12, lineHeight:1.6 }}>
          O singură hârtie pe reper, care umblă cu piesa. Operația rezultă din
          utilajul la care se scanează, nu se scrie dinainte pe fișă.
        </div>
        <div style={{ display:"grid", gap:10, gridTemplateColumns:"1fr 1fr" }}>
          <input style={S.inp} placeholder="Client" list="dl-clienti" value={nou.client}
            onChange={e => setNou({ ...nou, client:e.target.value })} />
          <input style={S.inp} placeholder="Comandă" list="dl-comenzi" value={nou.comanda}
            onChange={e => setNou({ ...nou, comanda:e.target.value })} />
          <datalist id="dl-clienti">{clientiCunoscuti.map(c => <option key={c} value={c} />)}</datalist>
          <datalist id="dl-comenzi">{comenziCunoscute.map(c => <option key={c} value={c} />)}</datalist>
          <input style={S.inp} placeholder="Reper / desen" value={nou.reper}
            onChange={e => setNou({ ...nou, reper:e.target.value })}
            onKeyDown={e => e.key === "Enter" && adauga()} />
          <input style={S.inp} inputMode="numeric" placeholder="Bucăți" value={nou.qty}
            onChange={e => setNou({ ...nou, qty:e.target.value })}
            onKeyDown={e => e.key === "Enter" && adauga()} />
        </div>


        <button onClick={adauga} style={{ ...S.btn(T.accent), marginTop:14 }}>
          + Adaugă fișa reperului
        </button>
      </div>

      <div style={S.card}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:4 }}>
          <div style={S.lbl}>{nrFise(lucrari.length)}, pe client și comandă</div>
          {lucrari.length > 0 && (
            <button onClick={() => confirm("Ștergi toate fișele?") && setLucrari([])}
              style={S.mic(T.hover, T.rau)}>Golește tot</button>
          )}
        </div>

        {grupe.length === 0 && <div style={{ color:T.dim, fontSize:14, paddingTop:8 }}>Nicio fișă încă.</div>}

        {grupe.map(g => (
          <div key={g.client} style={{ borderTop:`1px solid ${T.border}`, paddingTop:12, marginTop:12 }}>
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:8 }}>
              <div style={{ flex:1, minWidth:0, fontWeight:800, fontSize:15,
                            color: g.client === FARA_CLIENT ? T.dim : T.text }}>
                {g.client}
                <span style={{ color:T.dim, fontWeight:500, fontSize:12 }}> · {nrFise(g.total)}</span>
              </div>
              <button onClick={() => tipareste(g.comenzi.flatMap(c => c.fise), g.client)}
                style={S.mic(T.hover, T.muted)}>🖨 tot clientul</button>
            </div>

            {g.comenzi.map(c => {
              const cheie = g.client + "¦" + c.comanda;
              const inchis = inchise[cheie];
              return (
                <div key={cheie} style={{ marginLeft:4, marginBottom:8, borderLeft:`2px solid ${T.border}`, paddingLeft:12 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:8, padding:"5px 0" }}>
                    <div onClick={() => setInchise(s => ({ ...s, [cheie]: !inchis }))}
                         style={{ flex:1, minWidth:0, cursor:"pointer", display:"flex", alignItems:"center", gap:7 }}>
                      <span style={{ color:T.dim, fontSize:11 }}>{inchis ? "▸" : "▾"}</span>
                      <span style={{ fontWeight:600, fontSize:14,
                                     color: c.comanda === FARA_COMANDA ? T.dim : T.text }}>{c.comanda}</span>
                      <span style={{ color:T.dim, fontSize:12 }}>{nrFise(c.fise.length)}</span>
                    </div>
                    <button onClick={() => tipareste(c.fise, `${g.client} · ${c.comanda}`)}
                      style={S.mic(T.accent)}>🖨</button>
                    <button onClick={() => stergeGrup(c.fise, `${g.client} · ${c.comanda}`)}
                      style={S.mic(T.hover, T.rau)}>✕</button>
                  </div>

                  {!inchis && c.fise.map(l => (
                    <div key={l.cod} style={{ display:"flex", gap:12, alignItems:"center",
                                               padding:"7px 0", borderTop:`1px solid ${T.border}` }}>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontWeight:600, fontSize:14 }}>{l.numePiesa}</div>
                        <div style={{ color:T.dim, fontSize:11 }}>{l.qty} buc{l.termen ? ` · termen ${l.termen}` : ""}</div>
                      </div>
                      <div style={{ flexShrink:0 }} dangerouslySetInnerHTML={{ __html: qrSVG(l.cod, 44, 2) }} />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Registru ────────────────────────────────────────────────────────────────
function Registru({ pontaje, setPontaje, operatori, sus, numeOp, numePost, prezente, setPrezente }) {
  const [zi, setZi] = useState(azi());

  // Ce s-a lucrat în ziua aleasă, scanare cu scanare. Tabelul de sus spune cât
  // a stat fiecare; ăsta spune la CE. E primul lucru care se cere când cineva
  // zice „eu am pontat, de ce nu apare" — şi n-avea rost să se descarce un
  // Excel pentru asta.
  const aleZilei = useMemo(() => {
    const rau = new Set(sus.map(p => p.id));
    return pontaje
      .filter(p => ziLocala(p.start) === zi)
      .sort((a, b) => a.start - b.start)
      .map(p => ({ ...p, suspect: rau.has(p.id) }));
  }, [pontaje, zi, sus]);

  // Acelaşi reper lucrat în mai multe reprize se adună, ca să se vadă dintr-o
  // privire cât a durat piesa, nu câte bucăţi de timp are.
  const pePiese = useMemo(() => {
    const m = new Map();
    for (const p of aleZilei) {
      const k = p.cod + "¦" + (p.operatie || "");
      if (!m.has(k)) m.set(k, {
        cod: p.cod, reper: p.numeReper || p.cod, operatie: p.operatie || "",
        min: 0, qty: 0, reprize: 0, deschis: false,
        operatori: new Set(), posturi: new Set(),
      });
      const r = m.get(k);
      if (p.stop) r.min += minute(p.start, p.stop); else r.deschis = true;
      if (p.qtyBun != null) r.qty += p.qtyBun;
      r.reprize++; r.operatori.add(p.operatorId); r.posturi.add(p.postId);
    }
    return [...m.values()].sort((a, b) => b.min - a.min);
  }, [aleZilei]);

  // Fisele pornite si neinchise, din toate zilele. Cat timp o fisa e deschisa
  // nu are durata, deci nu apare nici in timpii masurati, nici in Excel — si
  // atunci pare ca pontajul "nu s-a inregistrat". Aici se vede ca e pornit.
  const inLucru = useMemo(
    () => pontaje.filter(p => !p.stop).sort((a, b) => a.start - b.start),
    [pontaje]);

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
      {inLucru.length > 0 && (
        <div style={{ ...S.card, borderColor:T.ok }}>
          <div style={{ ...S.lbl, color:T.ok }}>Acum în lucru — {inLucru.length}</div>
          {inLucru.map(p => {
            const min = minute(p.start, acum());
            const vechi = min > 600;   // peste zece ore: aproape sigur uitata
            return (
              <div key={p.id} style={{ display:"flex", gap:10, alignItems:"baseline",
                                       padding:"10px 0", borderTop:`1px solid ${T.border}` }}>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontWeight:700 }}>{p.numeReper || p.cod}</div>
                  <div style={{ fontSize:11, color:T.dim, marginTop:3 }}>
                    {numePost(p.postId)} · {numeOp(p.operatorId)} · de la {fmtOra(p.start)}
                    {ziLocala(p.start) !== azi() ? ` (${ziLocala(p.start)})` : ""}
                  </div>
                </div>
                <div style={{ fontWeight:700, fontVariantNumeric:"tabular-nums",
                              color: vechi ? T.warn : T.ok, whiteSpace:"nowrap" }}>
                  {fmtDur(min)}
                </div>
              </div>
            );
          })}
          <div style={{ fontSize:11, color:T.dim, marginTop:12, lineHeight:1.6 }}>
            Astea sunt pornite, nu terminate. O fişă capătă durată abia când se
            apasă „Gata — am terminat" cu numărul de bucăţi — până atunci nu
            intră nici la timpii măsuraţi, nici în Excel.
            {inLucru.some(p => minute(p.start, acum()) > 600) &&
              " Cele galbene trec de zece ore: probabil s-a uitat oprirea."}
          </div>
        </div>
      )}

      <div style={S.card}>
        <input type="date" value={zi} onChange={e => setZi(e.target.value)}
          style={{ ...S.inp, marginBottom:14 }} />
        <table style={{ width:"100%", borderCollapse:"collapse", fontSize:14 }}>
          <thead><tr style={{ color:T.dim, fontSize:11, textAlign:"left" }}>
            <th style={{ padding:"6px 2px" }}>Operator</th><th>În hală</th><th>Pe lucrări</th>
            <th>Nealocat</th><th>Supliment.</th>
          </tr></thead>
          <tbody>
            {operatori.map(o => {
              const h  = oreZi(pontaje, o.id, zi, operatori);          // timp pontat pe fişe
              const pz = orePrezenta(prezente, o.id, zi, operatori);   // timp în hală, ce se plăteşte
              const deschisa = (prezente || []).find(p => p.operatorId === o.id && p.zi === zi && !p.plecare);
              if (h.total === 0 && pz.total === 0 && !deschisa) return null;
              // Diferenţa dintre ce stă în hală şi ce apare pe fişe: reglaj, scule,
              // aşteptare material, curăţenie. Timp plătit care nu se vede pe nicio
              // lucrare — exact ce lipsea din estimări.
              const nealocat = pz.total > 0 ? Math.max(0, pz.total - h.total) : null;
              return (
                <tr key={o.id} style={{ borderTop:`1px solid ${T.border}` }}>
                  <td style={{ padding:"9px 2px", fontWeight:600 }}>{o.nume}</td>
                  <td style={{ fontWeight:700 }}>
                    {deschisa
                      ? <span style={{ color:T.ok }}>de la {fmtOra(deschisa.sosire)}</span>
                      : pz.total > 0 ? fmtDur(pz.total) : <span style={{ color:T.dim }}>—</span>}
                  </td>
                  <td style={{ color:T.muted }}>{h.total > 0 ? fmtDur(h.total) : "—"}</td>
                  <td style={{ color: nealocat > 90 ? T.warn : T.dim }}>
                    {nealocat == null ? "—" : fmtDur(nealocat)}</td>
                  <td style={{ color: pz.suplimentar>0 ? T.warn : T.dim, fontWeight: pz.suplimentar>0?700:400 }}>
                    {pz.suplimentar>0 ? fmtDur(pz.suplimentar) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div style={{ fontSize:11, color:T.dim, marginTop:12, lineHeight:1.6 }}>
          <b style={{ color:T.muted }}>În hală</b> e de la Sosire la Plecare — orele plătite.
          <b style={{ color:T.muted }}> Pe lucrări</b> e cât s-a pontat pe fişe.
          <b style={{ color:T.muted }}> Nealocat</b> e diferenţa: reglaj, scule, aşteptare, curăţenie.
          Suplimentarele se socotesc din prezenţă, nu din fişe.
          <br />
          Schimbul 1: {SCHIMBURI_DEF[1].start}–{SCHIMBURI_DEF[1].stop} · Schimbul 2: {SCHIMBURI_DEF[2].start}–{SCHIMBURI_DEF[2].stop}.
          Pauza de {SCHIMBURI_DEF[1].pauzaMin} min e inclusă în timpul de lucru şi nu se scade din orele plătite.
        </div>
      </div>

      <div style={S.card}>
        <div style={S.lbl}>Piesele la care s-a lucrat</div>
        {pePiese.length === 0 && (
          <div style={{ color:T.dim, fontSize:14, paddingTop:6 }}>Nimic pontat în ziua asta.</div>
        )}
        {pePiese.map(r => (
          <div key={r.cod + r.operatie} style={{ padding:"11px 0", borderTop:`1px solid ${T.border}` }}>
            <div style={{ display:"flex", gap:10, alignItems:"baseline" }}>
              <div style={{ flex:1, minWidth:0, fontWeight:700 }}>{r.reper}</div>
              <div style={{ fontWeight:700, fontVariantNumeric:"tabular-nums" }}>
                {fmtDur(r.min)}{r.deschis && <span style={{ color:T.ok }}> +</span>}
              </div>
            </div>
            <div style={{ color:T.dim, fontSize:11, marginTop:3 }}>
              {r.operatie && <span style={{ color:T.muted }}>{r.operatie} · </span>}
              {[...r.posturi].map(numePost).join(", ")} · {[...r.operatori].map(numeOp).join(", ")}
              {r.qty > 0 ? ` · ${r.qty} buc` : ""}
              {r.reprize > 1 ? ` · ${r.reprize} reprize` : ""}
              {r.deschis ? " · în lucru acum" : ""}
            </div>
          </div>
        ))}

        {aleZilei.length > 0 && (
          <details style={{ marginTop:14 }}>
            <summary style={{ cursor:"pointer", color:T.dim, fontSize:12 }}>
              Scanare cu scanare ({aleZilei.length})
            </summary>
            <div style={{ marginTop:10 }}>
              {aleZilei.map(p => (
                <div key={p.id} style={{ display:"flex", gap:10, alignItems:"baseline",
                                          padding:"7px 0", borderTop:`1px solid ${T.border}`,
                                          fontSize:13, opacity: p.suspect ? .65 : 1 }}>
                  <div style={{ color:T.dim, fontVariantNumeric:"tabular-nums", flexShrink:0 }}>
                    {fmtOra(p.start)}–{p.stop ? fmtOra(p.stop) : "…"}
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontWeight:600 }}>
                      {p.numeReper || p.cod}
                      {p.suspect && <span style={{ color:T.warn, fontWeight:700 }}> ⚠</span>}
                    </div>
                    <div style={{ color:T.dim, fontSize:11 }}>
                      {p.operatie ? p.operatie + " · " : ""}{numeFaza(p.faza) || p.faza}
                      {" · "}{numeOp(p.operatorId)} · {numePost(p.postId)}
                      {p.qtyBun != null ? ` · ${p.qtyBun} buc` : ""}
                    </div>
                  </div>
                  <div style={{ color:T.muted, fontVariantNumeric:"tabular-nums", flexShrink:0 }}>
                    {p.stop ? fmtDur(minute(p.start, p.stop)) : ""}
                  </div>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>

      {sus.length > 0 && (
        <div style={{ ...S.card, borderColor:T.warn }}>
          <div style={{ fontWeight:700, color:T.warn, marginBottom:4 }}>De verificat</div>
          <div style={{ fontSize:12, color:T.muted, marginBottom:12, lineHeight:1.6 }}>
            Astea nu intră în calculul timpilor. Un pontaj lăsat deschis peste noapte ar strica media.
          </div>
          {sus.map(p => (
            <div key={p.id} style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
                                      gap:10, padding:"10px 0", borderTop:`1px solid ${T.border}` }}>
              <div style={{ minWidth:0 }}>
                <div style={{ fontWeight:600 }}>{p.numeReper || p.cod}</div>
                <div style={{ color:T.dim, fontSize:11 }}>
                  {numeOp(p.operatorId)} · {numePost(p.postId)} · {fmtOra(p.start)} ·{" "}
                  {p.stop ? fmtDur(minute(p.start, p.stop)) : "încă deschis"}
                </div>
              </div>
              <button onClick={() => setPontaje(pontaje.filter(x => x.id !== p.id))}
                style={S.mic(T.hover, T.rau)}>Șterge</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Export către ofertare ───────────────────────────────────────────────────
function Export({ pontaje, lucrari, prezente, operatori, posturi, arata, ruleaza, sinc, dispozitive }) {
  const t = useMemo(() => construiesteTimpi(pontaje, lucrari), [pontaje, lucrari]);
  const [luna, setLuna] = useState(lunaAcum);
  const pz = prezente || [];

  const prezLuna    = useMemo(() => pz.filter(p => p.zi.startsWith(luna)).length, [pz, luna]);
  const pontajeLuna = useMemo(
    () => pontaje.filter(p => ziLocala(p.start).startsWith(luna)).length, [pontaje, luna]);

  // Fişierele se scriu pe loc, din datele telefonului. Nu există server care să
  // le genereze singur la sfârşit de lună — apeşi butonul când ai nevoie de ele.
  const scrie = (nume, foi) => {
    try {
      descarcaXLSX(nume, scrieXLSX(foi));
      arata("Descărcat " + nume);
    } catch (e) { arata("Nu am putut scrie fişierul: " + (e?.message || e), true); }
  };
  const descPontaj    = () => scrie(`pontaj-${luna}.xlsx`, raportPontaj(pz, pontaje, operatori, luna));
  const descTimpi     = () => scrie(`timpi-${luna}.xlsx`, raportTimpi(pontaje, lucrari, operatori, posturi, luna));
  const descTimpiTot  = () => scrie(`timpi-tot-${azi()}.xlsx`, raportTimpi(pontaje, lucrari, operatori, posturi, null));
  const alMeu = dispozitivId();
  const disp = dispozitive || [];
  const cand = (iso) => {
    if (!iso) return "—";
    const d = new Date(iso), m = Math.round((Date.now() - d.getTime()) / 60000);
    if (m < 2) return "acum";
    if (m < 60) return `acum ${m} min`;
    if (m < 1440) return `acum ${Math.round(m / 60)} h`;
    return d.toLocaleDateString("ro-RO", { day:"2-digit", month:"2-digit" }) + " " +
           d.toLocaleTimeString("ro-RO", { hour:"2-digit", minute:"2-digit" });
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
      {/* Cand lipseste ceva din raport, prima intrebare e care telefon n-a
          trimis. Aici se vede, fara sa mai ghicim. */}
      <div style={S.card}>
        <div style={S.lbl}>Telefoane care au trimis</div>
        {!disp.length ? (
          <div style={{ fontSize:13, color:T.muted, lineHeight:1.6 }}>
            Încă nu ştiu. Apasă „adu luna" sau aşteaptă o sincronizare.
          </div>
        ) : (
          <>
            <div style={{ display:"flex", flexDirection:"column", gap:1, marginBottom:10 }}>
              {disp.map(d => {
                const nume = d.oameni
                  .map(id => operatori.find(o => o.id === id)?.nume || id)
                  .filter(Boolean);
                return (
                  <div key={d.id} style={{
                    display:"flex", alignItems:"baseline", gap:10, padding:"9px 0",
                    borderBottom:`1px solid ${T.border}`,
                  }}>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:14, fontWeight:600 }}>
                        {nume.length ? nume.join(", ") : "telefon fără pontaje"}
                        {d.id === alMeu &&
                          <span style={{ fontWeight:400, color:T.dim }}> · ăsta</span>}
                      </div>
                      <div style={{ fontSize:11, color:T.dim, marginTop:2 }}>
                        {d.prezente} prezenţe · {d.pontaje} pontaje
                      </div>
                    </div>
                    <div style={{ fontSize:12, color:T.muted, whiteSpace:"nowrap" }}>
                      {cand(d.scrisLa)}
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ fontSize:11, color:T.dim, lineHeight:1.6 }}>
              Un telefon apare aici abia după ce a trimis ceva. Dacă al cuiva
              lipseşte, ori n-a apăsat nimic, ori nu are codul pus — la el în
              aplicaţie bulina din dreapta sus e portocalie, nu verde.
            </div>
          </>
        )}
      </div>

      <div style={S.card}>
        <div style={S.lbl}>Rapoarte Excel</div>
        <div style={{ fontSize:13, color:T.muted, marginBottom:14, lineHeight:1.6 }}>
          Orele şi duratele ies ca valori adevărate, nu ca text: se pot aduna
          cu SUM şi trec corect peste 24 de ore. Zilele fără Plecare apar
          marcate „DE VERIFICAT" — rămân în foaia zilnică, dar nu intră la totaluri.
        </div>

        <div style={{ ...S.lbl, marginTop:4 }}>Luna</div>
        <div style={{ display:"flex", gap:8, marginBottom:6 }}>
          <input type="month" value={luna} onChange={e => setLuna(e.target.value)}
            style={{ ...S.inp, flex:1 }} />
          {/* Sincronizarea obişnuită aduce luna curentă şi pe cea dinainte.
              Pentru un raport mai vechi, luna aia trebuie cerută anume. */}
          <button onClick={() => ruleaza?.(false, [luna])} style={S.mic(T.hover, T.muted)}>
            ↻ adu luna
          </button>
        </div>
        <div style={{ fontSize:11, color:T.dim, marginBottom:14, lineHeight:1.6 }}>
          {sinc?.stare === "bine"
            ? "Datele de la toate telefoanele sunt aduse. Pentru o lună mai veche, apasă „adu luna” întâi."
            : "Atenție: telefonul ăsta nu e sincronizat acum, deci raportul iese doar cu ce are el."}
        </div>

        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          <button onClick={descPontaj} disabled={!prezLuna}
            style={{ ...S.btn(T.accent), opacity: prezLuna ? 1 : .45 }}>
            ↓ Pontaj — {etichetaLuna(luna)}
            <span style={{ fontWeight:500, opacity:.85 }}>
              {prezLuna ? ` · ${prezLuna} zile` : " · nimic în luna asta"}</span>
          </button>
          <button onClick={descTimpi} disabled={!pontajeLuna}
            style={{ ...S.btn(T.hover, T.text), opacity: pontajeLuna ? 1 : .45 }}>
            ↓ Timpi pe reper — {etichetaLuna(luna)}
            <span style={{ fontWeight:500, opacity:.7 }}>
              {pontajeLuna ? ` · ${pontajeLuna} pontaje` : " · nimic în luna asta"}</span>
          </button>
          <button onClick={descTimpiTot} disabled={!pontaje.length}
            style={{ ...S.mic(T.hover, T.dim), opacity: pontaje.length ? 1 : .45, padding:"11px" }}>
            ↓ Timpi pe reper — tot istoricul ({pontaje.length} pontaje)
          </button>
        </div>
      </div>

      <div style={S.card}>
        <div style={S.lbl}>Timpi măsuraţi</div>
        <div style={{ fontSize:13, color:T.muted, marginBottom:14, lineHeight:1.6 }}>
          Descarcă fişierul şi încarcă-l în aplicaţia de ofertare, la „Import timpi reali".
          Acolo se compară cu estimările şi se corectează coeficienţii.
          Pontajele marcate „de verificat" nu sunt incluse.
        </div>
        <div style={{ fontSize:34, fontWeight:900, marginBottom:14 }}>
          {t.timpi.length} <span style={{ fontSize:14, fontWeight:600, color:T.dim }}>repere măsurate</span>
        </div>
        <button onClick={() => { descarca(`timpi-${azi()}.json`, JSON.stringify(t, null, 1)); arata("Descărcat"); }}
          disabled={!t.timpi.length} style={{ ...S.btn(T.accent), opacity: t.timpi.length ? 1 : .45 }}>
          ↑ Descarcă timpii
        </button>
      </div>

      <div style={S.card}>
        <div style={S.lbl}>Ce conţine</div>
        {t.timpi.slice(0, 15).map(x => (
          <div key={x.cod} style={{ display:"flex", justifyContent:"space-between", gap:10,
                                     padding:"9px 0", borderTop:`1px solid ${T.border}`, fontSize:13 }}>
            <div style={{ minWidth:0 }}>
              <div style={{ fontWeight:600 }}>{x.numePiesa}</div>
              <div style={{ color:T.dim, fontSize:11 }}>{x.operatie || "—"} · {x.qty} buc</div>
            </div>
            <div style={{ textAlign:"right", whiteSpace:"nowrap" }}>
              <div style={{ fontWeight:700 }}>{x.minPeBucata ?? "—"} min/buc</div>
              {x.timpEstimatMin != null &&
                <div style={{ fontSize:11, color:T.dim }}>estimat {x.timpEstimatMin} min</div>}
            </div>
          </div>
        ))}
        {!t.timpi.length && <div style={{ color:T.dim, fontSize:14 }}>Niciun pontaj închis cu cantitate încă.</div>}
      </div>
    </div>
  );
}
