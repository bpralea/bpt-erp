import { useState, useEffect, useCallback, useMemo, Fragment } from "react";
import TabTimpi from "./TabTimpi.jsx";

// ─── DATE INIȚIALE (folosite doar la primul rulaj) ────────────────────────────
const CLIENTI_DEF = [
  { id: 1, name: "TechMetal GmbH",     tara: "DE", contact: "Klaus Müller",  email: "k.muller@techmetal.de",        tel: "+49 221 4456789",  cui: "DE123456789"      },
  { id: 2, name: "Precision Parts NL", tara: "NL", contact: "Jan de Vries",  email: "j.devries@precisionparts.nl",  tel: "+31 20 5554433",   cui: "NL987654321B01"   },
  { id: 3, name: "AutoStanz GmbH",     tara: "AT", contact: "Hans Weber",    email: "h.weber@autostanz.at",         tel: "+43 1 23456789",   cui: "ATU12345678"      },
  { id: 4, name: "Plastex SRL",        tara: "RO", contact: "Ion Popescu",   email: "i.popescu@plastex.ro",         tel: "+40 232 123456",   cui: "RO12345678"       },
];
const PRODUSE_DEF = [
  { id: 1, cod: "FRZ-001", name: "Frezare 3-axe Al",          um: "buc", pret: 85,   cat: "Frezare CNC"   },
  { id: 2, cod: "FRZ-002", name: "Frezare 5-axe Oțel",        um: "buc", pret: 145,  cat: "Frezare CNC"   },
  { id: 3, cod: "STR-001", name: "Strunjire CNC ax-Y",         um: "buc", pret: 65,   cat: "Strunjire CNC" },
  { id: 4, cod: "MAT-001", name: "Matriță injecție plastic",   um: "buc", pret: 2800, cat: "Matrițe"       },
  { id: 5, cod: "STM-001", name: "Ștanță progresivă",          um: "buc", pret: 1650, cat: "Ștanțare"      },
  { id: 6, cod: "FIX-001", name: "Dispozitiv prindere CNC",    um: "buc", pret: 420,  cat: "Dispozitive"   },
  { id: 7, cod: "PRT-001", name: "Piesă custom oțel",          um: "buc", pret: 95,   cat: "Piese Custom"  },
];
const COMENZI_DEF = [
  { id: 1, nr: "CMD-2025-001", clientId: 1, data: "2025-04-10", termen: "2025-05-20", etapa: "Prelucrare",      prio: "normal", linii: [{ prodId: 1, qty: 12, pret: 85 }, { prodId: 2, qty: 3, pret: 145 }], obs: "Toleranțe ISO h6"         },
  { id: 2, nr: "CMD-2025-002", clientId: 2, data: "2025-04-18", termen: "2025-05-30", etapa: "Programare CNC",  prio: "urgent", linii: [{ prodId: 3, qty: 25, pret: 65  }],                                  obs: ""                          },
  { id: 3, nr: "CMD-2025-003", clientId: 3, data: "2025-04-22", termen: "2025-06-15", etapa: "Ofertă",          prio: "normal", linii: [{ prodId: 4, qty: 1,  pret: 2800 }],                                  obs: "Material: P20 Tool Steel"  },
  { id: 4, nr: "CMD-2025-004", clientId: 4, data: "2025-04-28", termen: "2025-05-15", etapa: "Control calitate",prio: "urgent", linii: [{ prodId: 7, qty: 50, pret: 95  }],                                  obs: ""                          },
  { id: 5, nr: "CMD-2025-005", clientId: 1, data: "2025-05-01", termen: "2025-06-01", etapa: "Comandă",         prio: "normal", linii: [{ prodId: 5, qty: 2,  pret: 1650 }, { prodId: 6, qty: 3, pret: 420 }], obs: "Desene tehnice atașate"  },
];
const FACTURI_DEF = [
  { id: 1, nr: "BPT-2025-001", clientId: 4, cmdId: null, data: "2025-04-15", scad: "2025-05-15", val: 4750, platita: true  },
  { id: 2, nr: "BPT-2025-002", clientId: 1, cmdId: 1,    data: "2025-05-01", scad: "2025-06-01", val: 1455, platita: false },
];

// ─── CONSTANTE ────────────────────────────────────────────────────────────────
const ETAPE    = ["Ofertă","Comandă","Programare CNC","Prelucrare","Control calitate","Livrare","Facturat"];
const ETPA_CLR = { "Ofertă":"#f59e0b","Comandă":"#3b82f6","Programare CNC":"#8b5cf6","Prelucrare":"#06b6d4","Control calitate":"#f97316","Livrare":"#10b981","Facturat":"#6b7280" };
const TARI     = { RO:"🇷🇴", DE:"🇩🇪", AT:"🇦🇹", NL:"🇳🇱", BE:"🇧🇪", DK:"🇩🇰" };
const FIRMA    = { name:"BPT-Moulds Manufacturing SRL", sediu:"Dumbrava Roșie nr. 58, parter camera 2, Iași", lucru:"Calea Chișinăului nr. 132, Clădirea C10, Iași", cui:"RO41359487", reg:"J20/19002365226", iban:"RO29RZBR0000060028036557", banca:"Raiffeisen Bank", swift:"RZBRROBU", tel:"+40 755 925 964", email:"office@bpt-manufacturing.ro", web:"www.bpt-manufacturing.ro" };

// ─── CONFIG OFERTARE BPT ──────────────────────────────────────────────────────
const TARIFE_DEF = {
  frezare3:     45,   // €/h frezare CNC 3-axe
  strungCNC:    45,   // €/h strung CNC ax Y
  strungConv:   30,   // €/h strung convențional
  // Schema de calcul (ca în calculația germană):
  //   cost fabricație → + regie → cost prim → + profit → − discount → preț
  regie:        10,   // % regie: chirie, utilități, scule, contabilitate, timp ofertare
  profit:     18.2,   // % profit efectiv (18.2% peste regia de 10% = 30% total, ca înainte)
  discount:      0,   // % discount comercial acordat
  marja:        30,   // (păstrat pentru compatibilitate cu ofertele vechi)
  setupFrezare: 25,   // € fix programare + prindere
  setupStrung:  15,   // € fix prindere strung
  // Termen de livrare
  debitare:     25,   // €/h fierăstrău
  control:      30,   // €/h banc de control
  capacitateOreZi: 7, // ore efective de mașină pe zi alocate unei comenzi
  zileMaterial:    5, // zile lucrătoare aprovizionare material din stoc furnizor
  zileTampon:      2, // rezervă pentru control, ambalare, imprevizibil
};

// grupa = pentru filtrare/organizare | vc = viteză așchiere orientativă (m/min, carburi)
// mrr = factor relativ rată îndepărtare material (1.0 = aluminiu de referință)
// alias = denumiri alternative (EN/DIN/AISI) pentru potrivire automată din desene
const MATERIALE_DEF = [
  // ── ALUMINIU ──
  { id: 1, name: "Aluminiu 6061",      grupa:"Aluminiu", pret: 6.5,  um: "€/kg", densitate: 2.70, mrr: 1.00, vc: 500, alias:"AlMgSi1, 3.3211, 6082, EN AW-6061" },
  { id: 2, name: "Aluminiu 7075",      grupa:"Aluminiu", pret: 11.0, um: "€/kg", densitate: 2.81, mrr: 0.85, vc: 450, alias:"AlZnMgCu1.5, 3.4365, EN AW-7075" },
  { id:11, name: "Aluminiu 5083",      grupa:"Aluminiu", pret: 7.8,  um: "€/kg", densitate: 2.66, mrr: 0.80, vc: 400, alias:"AlMg4.5Mn, 3.3547, EN AW-5083" },
  { id:12, name: "Aluminiu turnat AlSi", grupa:"Aluminiu", pret: 5.2, um: "€/kg", densitate: 2.65, mrr: 0.90, vc: 350, alias:"AlSi9Cu3, EN-AC-46000, G-AlSi" },
  // ── OȚEL CARBON / ALIAT ──
  { id: 3, name: "Oțel S235 / OL37",   grupa:"Oțel",     pret: 1.8,  um: "€/kg", densitate: 7.85, mrr: 0.45, vc: 200, alias:"St37, St 37, 1.0038, S235JR, S235, Fe360" },
  { id:13, name: "Oțel S355 / OL52",   grupa:"Oțel",     pret: 2.1,  um: "€/kg", densitate: 7.85, mrr: 0.42, vc: 190, alias:"St52, St 52, 1.0570, S355J2, S355" },
  { id: 4, name: "Oțel C45 / OLC45",   grupa:"Oțel",     pret: 2.5,  um: "€/kg", densitate: 7.85, mrr: 0.40, vc: 180, alias:"1.0503, CK45, C45, AISI 1045" },
  { id:14, name: "Oțel 16MnCr5",       grupa:"Oțel",     pret: 3.2,  um: "€/kg", densitate: 7.85, mrr: 0.35, vc: 170, alias:"1.7131, 16MnCr5, 18CrMo4, cementare" },
  { id: 5, name: "Oțel aliat 42CrMo4", grupa:"Oțel",     pret: 3.8,  um: "€/kg", densitate: 7.85, mrr: 0.30, vc: 150, alias:"1.7225, AISI 4140, 42CrMoS4, 42CrMo" },
  { id:15, name: "Oțel automat 11SMn30",grupa:"Oțel",    pret: 2.4,  um: "€/kg", densitate: 7.85, mrr: 0.60, vc: 250, alias:"1.0715, 11SMn30, 9SMn28, free-cutting, automat" },
  { id:16, name: "Oțel scule 1.2312",  grupa:"Oțel",     pret: 6.0,  um: "€/kg", densitate: 7.85, mrr: 0.28, vc: 140, alias:"1.2312, 40CrMnMoS8-6, P20, matrite" },
  { id:17, name: "Oțel scule 1.2379",  grupa:"Oțel",     pret: 9.5,  um: "€/kg", densitate: 7.70, mrr: 0.18, vc:  90, alias:"1.2379, X153CrMoV12, AISI D2" },
  // ── INOX ──
  { id: 6, name: "Inox 304",           grupa:"Inox",     pret: 5.5,  um: "€/kg", densitate: 8.00, mrr: 0.25, vc: 140, alias:"1.4301, X5CrNi18-10, AISI 304, V2A, A2" },
  { id: 7, name: "Inox 316L",          grupa:"Inox",     pret: 7.2,  um: "€/kg", densitate: 8.00, mrr: 0.22, vc: 120, alias:"1.4404, X2CrNiMo17-12-2, AISI 316, 316L, V4A, A4" },
  { id:18, name: "Inox 303",           grupa:"Inox",     pret: 6.2,  um: "€/kg", densitate: 8.00, mrr: 0.35, vc: 170, alias:"1.4305, X8CrNiS18-9, AISI 303" },
  { id:19, name: "Inox 1.4021 / 420",  grupa:"Inox",     pret: 5.0,  um: "€/kg", densitate: 7.70, mrr: 0.30, vc: 150, alias:"1.4021, X20Cr13, 1.4034, AISI 420" },
  // ── ALTE METALE ──
  { id:20, name: "Alamă CuZn39Pb3",    grupa:"Neferoase",pret: 9.5,  um: "€/kg", densitate: 8.47, mrr: 1.30, vc: 400, alias:"2.0401, CuZn39Pb3, MS58, brass, messing, alama" },
  { id:21, name: "Bronz CuSn12",       grupa:"Neferoase",pret: 14.0, um: "€/kg", densitate: 8.75, mrr: 0.90, vc: 250, alias:"2.1052, CuSn12, G-CuSn12, bronze, bronz" },
  { id:22, name: "Cupru Cu-ETP",       grupa:"Neferoase",pret: 11.5, um: "€/kg", densitate: 8.94, mrr: 0.95, vc: 300, alias:"2.0065, Cu-ETP, E-Cu57, copper, kupfer" },
  { id:23, name: "Titan Grad 5",       grupa:"Neferoase",pret: 48.0, um: "€/kg", densitate: 4.43, mrr: 0.12, vc:  60, alias:"Ti6Al4V, 3.7165, TiAl6V4, Grade 5, Ti gr5" },
  // ── PLASTICE ──
  { id: 8, name: "POM (Delrin)",       grupa:"Plastic",  pret: 8.0,  um: "€/kg", densitate: 1.41, mrr: 1.40, vc: 500, alias:"POM, POM-C, acetal, Delrin, Ertacetal" },
  { id: 9, name: "PA6 (Nylon)",        grupa:"Plastic",  pret: 6.5,  um: "€/kg", densitate: 1.14, mrr: 1.50, vc: 500, alias:"PA6, PA6G, poliamida, Ertalon, nylon" },
  { id:24, name: "PEHD 1000",          grupa:"Plastic",  pret: 4.5,  um: "€/kg", densitate: 0.95, mrr: 1.60, vc: 500, alias:"PEHD, PE-HD, PE1000, polietilena, UHMW" },
  { id:25, name: "PTFE (Teflon)",      grupa:"Plastic",  pret: 22.0, um: "€/kg", densitate: 2.16, mrr: 1.30, vc: 300, alias:"PTFE, teflon, fluon" },
  { id:26, name: "PVC dur",            grupa:"Plastic",  pret: 4.2,  um: "€/kg", densitate: 1.42, mrr: 1.45, vc: 400, alias:"PVC, PVC-U, Trovidur, polivinil" },
  { id:10, name: "PEEK",               grupa:"Plastic",  pret: 95.0, um: "€/kg", densitate: 1.32, mrr: 1.20, vc: 250, alias:"PEEK, Ketron" },
];

// ─── CATEGORII PIESE BPT cu coeficienți de estimare ───────────────────────────
// timpBaza = min/cm³ material îndepărtat (referință Aluminiu MRR=1.0)
// Pentru oțel (MRR=0.45) timpul real va fi ÷0.45 (deci ~2.2× mai lent)
// setup = min fix per piesă (programare + prindere)
// ─── TRATAMENTE ULTERIOARE (subcontractate sau interne) ──────────────────────
// Facturate uzual la kg, cu un minim pe lot. pretKg = €/kg, minLot = € minim comandă.
// Se aplică pe masa piesei FINITE × cantitate.
const TRATAMENTE_DEF = [
  { id:"zinc_alb",   name:"Zincare albă",          grupa:"Acoperire",  pretKg: 3.2,  minLot: 30, leadZile: 4, alias:"verzinkt, zinc plating, galvanizare, zincare alba" },
  { id:"zinc_galb",  name:"Zincare galbenă",       grupa:"Acoperire",  pretKg: 3.6,  minLot: 30, leadZile: 4, alias:"gelb verzinkt" },
  { id:"brunare",    name:"Brunare / înnegrire",   grupa:"Acoperire",  pretKg: 2.8,  minLot: 25, leadZile: 3, alias:"zwarten, brüniert, brunieren, blackening, black oxid, oxidare neagra, oxidat negru, burnishing" },
  { id:"fosfatare",  name:"Fosfatare",             grupa:"Acoperire",  pretKg: 3.0,  minLot: 30, leadZile: 4, alias:"phosphatiert" },
  { id:"nichelare",  name:"Nichelare chimică",     grupa:"Acoperire",  pretKg: 18.0, minLot: 60, leadZile: 7, alias:"vernickelt, nickel plating" },
  { id:"anodizare",  name:"Anodizare (eloxare)",   grupa:"Acoperire",  pretKg: 12.0, minLot: 45, leadZile: 5, alias:"eloxiert, anodized, eloxal" },
  { id:"vopsire",    name:"Vopsire în câmp electrostatic", grupa:"Acoperire", pretKg: 5.0, minLot: 40, leadZile: 5, alias:"pulverbeschichtet, powder coating, RAL" },
  { id:"calire",     name:"Călire + revenire",     grupa:"Termic",     pretKg: 3.5,  minLot: 45, leadZile: 7, alias:"gehärtet, hardened, hardening, calire, HRC" },
  { id:"nitrurare",  name:"Nitrurare",             grupa:"Termic",     pretKg: 8.0,  minLot: 60, leadZile: 10, alias:"nitriert, nitriding" },
  { id:"cementare",  name:"Cementare",             grupa:"Termic",     pretKg: 6.0,  minLot: 55, leadZile: 8, alias:"einsatzgehärtet, case hardening" },
  { id:"detensionare",name:"Detensionare",         grupa:"Termic",     pretKg: 2.0,  minLot: 35, leadZile: 5, alias:"spannungsarm, stress relief" },
  { id:"sablare",    name:"Sablare",               grupa:"Mecanic",    pretKg: 1.5,  minLot: 20, leadZile: 2, alias:"gestrahlt, sandblasting, shot blasting, glasperlgestrahlt, sablare" },
  { id:"vibrofinis", name:"Vibrofinisare / debavurare", grupa:"Mecanic", pretKg: 1.8, minLot: 20, leadZile: 2, alias:"entgratet, deburring, tumbling" },
];

const CATEGORII_DEF = [
  { id: 1, name: "Strunjit simplu (axe, bucșe, șuruburi)",     icon: "⟳",  tip: "strung",      timpBaza: 0.035, setup: 8,  complexitate: 1.0, descriere: "Piese cilindrice simple cu operații de bază" },
  { id: 2, name: "Strunjit complex (cu operații ax Y)",        icon: "⊚",  tip: "strungCNC",   timpBaza: 0.045, setup: 15, complexitate: 1.3, descriere: "Piese cu frezări laterale, găuriri pe ax Y" },
  { id: 3, name: "Plăci frezate plane (găuriri/filetări)",     icon: "▭",  tip: "frezare",     timpBaza: 0.05,  setup: 12, complexitate: 1.0, descriere: "Plăci cu operații pe o față, găuriri, filetări" },
  { id: 4, name: "Carcase frezate 3D (buzunare, contururi)",   icon: "◧",  tip: "frezare",     timpBaza: 0.08,  setup: 25, complexitate: 1.4, descriere: "Piese complexe cu buzunare, contururi, prelucrate pe mai multe fețe" },
  { id: 5, name: "Dispozitive prindere / fixturi",             icon: "▤",  tip: "frezare",     timpBaza: 0.10,  setup: 30, complexitate: 1.5, descriere: "Dispozitive personalizate cu toleranțe strânse" },
  { id: 6, name: "Piese combinate (strung + frezare)",         icon: "⊞",  tip: "combo",       timpBaza: 0.055, setup: 22, complexitate: 1.3, descriere: "Piese ce necesită ambele operații" },
];
const COMPLEXITATI = [
  { id: "simplu",  label: "Simplu",  mult: 0.85, color: "#10b981" },
  { id: "mediu",   label: "Mediu",   mult: 1.00, color: "#3b82f6" },
  { id: "complex", label: "Complex", mult: 1.40, color: "#f59e0b" },
  { id: "expert",  label: "Expert",  mult: 1.85, color: "#ef4444" },
];

let _uid = 20;
const uid   = () => ++_uid;
const fmtD  = (d) => d ? new Date(d).toLocaleDateString("ro-RO",{ day:"2-digit", month:"2-digit", year:"numeric" }) : "—";
const fmtE  = (n) => new Intl.NumberFormat("ro-RO",{ style:"currency", currency:"EUR", maximumFractionDigits:2 }).format(n||0);
const cmdVal= (c) => c.linii.reduce((s,l) => s + l.qty * l.pret, 0);

// ─── TEME (CSS variables) ─────────────────────────────────────────────────────
const THEMES = {
  dark: {
    bg:          "#0a0c12",        // fundal principal
    bgPanel:     "#11141c",        // carduri, sidebar
    bgInput:     "#0d1018",        // inputuri
    bgHover:     "#1a2030",        // hover state
    border:      "#1f2638",        // borduri normale
    borderLight: "#2a3245",        // borduri evidențiate
    text:        "#e2e8f0",        // text principal
    textMuted:   "#94a3b8",        // text secundar
    textDim:     "#64748b",        // text estompat
    textFaint:   "#475569",        // text foarte estompat
    accent:      "#3b82f6",        // albastru BPT
    accentHover: "#2563eb",
    success:     "#10b981",
    warning:     "#f59e0b",
    danger:      "#ef4444",
    purple:      "#8b5cf6",
  },
  light: {
    bg:          "#f7f8fa",
    bgPanel:     "#ffffff",
    bgInput:     "#f4f5f8",
    bgHover:     "#eef0f4",
    border:      "#e2e6ed",
    borderLight: "#cbd2dc",
    text:        "#1e293b",
    textMuted:   "#475569",
    textDim:     "#64748b",
    textFaint:   "#94a3b8",
    accent:      "#2563eb",
    accentHover: "#1d4ed8",
    success:     "#059669",
    warning:     "#d97706",
    danger:      "#dc2626",
    purple:      "#7c3aed",
  },
};

// ─── HOOK: localStorage persistence ──────────────────────────────────────────
function usePersist(key, defaultVal) {
  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : defaultVal;
    } catch { return defaultVal; }
  });
  const set = useCallback((val) => {
    setState(prev => {
      const next = typeof val === "function" ? val(prev) : val;
      try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
      return next;
    });
  }, [key]);
  return [state, set];
}

// ─── PDF GENERATOR (print-to-PDF via browser) ─────────────────────────────────
// ─── TVA pentru ofertă/factură ───────────────────────────────────────────────
// RO → 19%. UE cu cod valid de TVA → taxare inversă 0%. Non-UE → export 0%.
const TARI_UE = ["AT","BE","BG","CY","CZ","DE","DK","EE","ES","FI","FR","GR","HR","HU",
                 "IE","IT","LT","LU","LV","MT","NL","PL","PT","RO","SE","SI","SK"];
function determinaTVA(client, mod) {
  if (mod === "ro19")   return { cota: 19, nota: null };
  if (mod === "scutit") return { cota: 0,  nota: "Scutit de TVA" };
  const tara = (client?.tara || "RO").toUpperCase();
  const areCod = !!(client?.cui && String(client.cui).trim().length > 4);
  if (tara === "RO") return { cota: 19, nota: null };
  if (TARI_UE.includes(tara)) {
    return areCod
      ? { cota: 0, nota: "Taxare inversă — art. 331 Cod fiscal / Directiva 2006/112/CE art. 196. TVA se datorează de beneficiar." }
      : { cota: 19, nota: "Client UE fără cod valid de TVA — se aplică TVA din România." };
  }
  return { cota: 0, nota: "Livrare la export — scutit de TVA cu drept de deducere (art. 294 Cod fiscal)." };
}

// ─── OFERTĂ TEHNICĂ (multi-reper, cu scară de prețuri și termen per poziție) ──
function generateOfertaPDF(oferta, clienti, categorii, materiale, tarife) {
  const cl = clienti.find(x => x.id === oferta.clientId) || {};
  const repere = Array.isArray(oferta.repere) && oferta.repere.length
    ? oferta.repere
    : [{ ...oferta, id: "unic" }];   // ofertă mono-reper → o singură poziție

  const esc = (s) => String(s ?? "").replace(/[&<>]/g, m => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;" }[m]));

  const pozitii = repere.map((r, i) => {
    const est = calcEstimare(r, categorii, materiale, tarife);
    const mat = materiale.find(m => m.id === r.matId);
    const qty = Math.max(1, Number(r.qty) || 1);
    const pretBuc = r.overridePret != null ? r.overridePret : (est?.pretBuc ?? r.pretBuc ?? 0);

    // Scara de prețuri — doar treptele diferite de cantitatea cerută
    const scara = TREPTE_QTY.filter(q => q !== qty).map(q => {
      const e = calcEstimare({ ...r, qty: q }, categorii, materiale, tarife);
      return e ? { q, buc: e.pretBuc, zile: e.termenZile } : null;
    }).filter(Boolean);

    const trat = (r.tratamente || [])
      .map(id => TRATAMENTE_DEF.find(t => t.id === id)?.name)
      .filter(Boolean);

    const specs = [
      mat?.name,
      r.ra ? `Rugozitate max. Ra ${r.ra}` : null,
      r.tolClasa ? `Toleranțe generale DIN ISO 2768-${{f:"1 f",m:"1 m",c:"1 c",v:"1 v"}[r.tolClasa] || "1 m"}` : null,
      r.aleazjPrecis ? "Alezaj precis H7" : null,
      r.nrGauri > 0 ? `${r.nrGauri}× filet ${r.filetGauri}` : null,
      trat.length ? `Tratament: ${trat.join(", ")}` : null,
    ].filter(Boolean);

    return { i: i+1, r, est, qty, pretBuc, scara, specs, mat };
  });

  const subtotalRepere = pozitii.reduce((s,p) => s + p.pretBuc * p.qty, 0);
  const liniiExtra = (oferta.liniiExtra || []).filter(l => l.den && Number(l.val) > 0);
  const subtotalExtra = liniiExtra.reduce((s,l) => s + Number(l.val), 0);
  const subtotal = subtotalRepere + subtotalExtra;
  const tva = determinaTVA(cl, oferta.tvaMod);
  const valTVA = subtotal * tva.cota / 100;
  const totalBrut = subtotal + valTVA;
  const termenOferta = Math.max(...pozitii.map(p => p.est?.termenZile || 0));
  const valabilitate = oferta.valabilitate || 30;

  const randuri = pozitii.map(p => `
    <tr>
      <td class="c" style="vertical-align:top">${p.i}</td>
      <td style="vertical-align:top">
        <div class="den">${esc(p.r.numePiesa || "Reper")}</div>
        <div class="spec">${p.specs.map(esc).join(" · ")}</div>
        <div class="spec">Termen: ${p.est?.termenZile ?? "—"} zile lucrătoare de la comandă</div>
        ${p.scara.length ? `
        <div class="scara">
          <div class="scara-t">Prețuri pe cantități:</div>
          ${p.scara.map(s => `<div class="scara-r"><span>${s.q} buc</span><span>${fmtE(s.buc)}/buc</span><span>${s.zile} zile</span></div>`).join("")}
        </div>` : ""}
      </td>
      <td class="c" style="vertical-align:top">${p.qty}</td>
      <td class="r" style="vertical-align:top">${fmtE(p.pretBuc)}</td>
      <td class="r b" style="vertical-align:top">${fmtE(p.pretBuc * p.qty)}</td>
    </tr>`).join("") + liniiExtra.map((l,k) => `
    <tr>
      <td class="c" style="vertical-align:top">${pozitii.length + k + 1}</td>
      <td style="vertical-align:top"><div class="den">${esc(l.den)}</div>${l.obs ? `<div class="spec">${esc(l.obs)}</div>` : ""}</td>
      <td class="c" style="vertical-align:top">1</td>
      <td class="r" style="vertical-align:top">${fmtE(l.val)}</td>
      <td class="r b" style="vertical-align:top">${fmtE(l.val)}</td>
    </tr>`).join("");

  const html = `<!DOCTYPE html><html lang="ro"><head><meta charset="UTF-8">
<title>Ofertă ${esc(oferta.nr || "")}</title>
<style>
  @page { size:A4; margin:14mm 12mm; }
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Segoe UI',Arial,sans-serif;color:#0f172a;font-size:11px;line-height:1.45}
  .wrap{max-width:186mm;margin:0 auto}
  .head{display:flex;justify-content:space-between;border-bottom:2px solid #1d4ed8;padding-bottom:10px;margin-bottom:14px}
  .logo{font-size:17px;font-weight:800;color:#1d4ed8;letter-spacing:-.3px}
  .firma{font-size:9.5px;color:#475569;margin-top:3px;line-height:1.5}
  .doc{text-align:right}
  .doc .t{font-size:15px;font-weight:800;letter-spacing:.5px}
  .doc .m{font-size:9.5px;color:#475569;margin-top:3px}
  .parti{display:flex;gap:14px;margin-bottom:14px}
  .parte{flex:1;border:1px solid #e2e8f0;border-radius:5px;padding:9px 11px}
  .parte .lab{font-size:8.5px;color:#94a3b8;letter-spacing:.7px;font-weight:700;margin-bottom:4px}
  .parte .nume{font-weight:700;font-size:11.5px}
  .parte .det{font-size:9.5px;color:#475569;margin-top:2px;line-height:1.5}
  table{width:100%;border-collapse:collapse;margin-bottom:12px}
  th{background:#f1f5f9;font-size:8.5px;letter-spacing:.6px;color:#475569;padding:7px 8px;text-align:left;border-bottom:1.5px solid #cbd5e1}
  td{padding:9px 8px;border-bottom:1px solid #e2e8f0}
  .c{text-align:center}.r{text-align:right}.b{font-weight:700}
  .den{font-weight:700;font-size:11.5px}
  .spec{font-size:9.5px;color:#475569;margin-top:2px}
  .scara{margin-top:6px;background:#f8fafc;border-left:2px solid #cbd5e1;padding:5px 9px;display:inline-block;min-width:170px}
  .scara-t{font-size:8.5px;color:#94a3b8;font-weight:700;letter-spacing:.4px;margin-bottom:3px}
  .scara-r{display:flex;gap:14px;font-size:9.5px;color:#334155}
  .scara-r span:first-child{min-width:42px}
  .scara-r span:nth-child(2){min-width:62px;text-align:right;font-weight:600}
  .scara-r span:last-child{color:#94a3b8}
  .tot{display:flex;justify-content:flex-end;margin-bottom:14px}
  .tot table{width:auto;min-width:210px}
  .tot td{padding:5px 10px;border:none;font-size:11px}
  .tot .fin td{border-top:1.5px solid #1d4ed8;font-size:13px;font-weight:800;color:#1d4ed8;padding-top:7px}
  .cond{border:1px solid #e2e8f0;border-radius:5px;padding:10px 12px;font-size:9.5px;color:#475569;line-height:1.6;margin-bottom:12px}
  .cond b{color:#0f172a}
  .cond-t{width:100%;margin-bottom:7px}
  .cond-t td{padding:2px 0;border:none;font-size:9.5px}
  .cond-t td:nth-child(odd){color:#94a3b8;width:15%}
  .cond-t td:nth-child(even){color:#0f172a;font-weight:600;width:35%}
  .cond-txt{border-top:1px solid #e2e8f0;padding-top:6px}
  .tva-nota{font-size:9px;color:#64748b;font-style:italic;text-align:right;margin:-8px 0 12px}
  .txt-lib{font-size:10px;color:#334155;line-height:1.6;margin-bottom:12px;white-space:pre-wrap}
  .foot{display:flex;justify-content:space-between;align-items:flex-end;border-top:1px solid #e2e8f0;padding-top:10px;font-size:9px;color:#94a3b8}
  .sign{text-align:center;min-width:150px}
  .sign .l{border-top:1px solid #cbd5e1;margin-top:34px;padding-top:4px;font-size:9.5px;color:#475569}
</style></head><body><div class="wrap">

  <div class="head">
    <div>
      <div class="logo">BPT-MOULDS MANUFACTURING</div>
      <div class="firma">
        ${esc(FIRMA.sediu)}<br>
        Punct de lucru: ${esc(FIRMA.lucru)}<br>
        CUI ${esc(FIRMA.cui)} · Reg. Com. ${esc(FIRMA.reg)}<br>
        ${esc(FIRMA.tel)} · ${esc(FIRMA.email)}
      </div>
    </div>
    <div class="doc">
      <div class="t">OFERTĂ DE PREȚ</div>
      <div class="m">
        Nr. <b>${esc(oferta.nr || "—")}</b><br>
        Data: ${new Date(oferta.data || Date.now()).toLocaleDateString("ro-RO")}<br>
        ${oferta.nrCerere ? "Ref. cerere: " + esc(oferta.nrCerere) + "<br>" : ""}
        Valabilitate: ${valabilitate} zile
      </div>
    </div>
  </div>

  <div class="parti">
    <div class="parte">
      <div class="lab">CĂTRE</div>
      <div class="nume">${esc(cl.name || "—")}</div>
      <div class="det">
        ${cl.tara ? esc(cl.tara) + "<br>" : ""}
        ${cl.contact ? "În atenția: " + esc(cl.contact) + "<br>" : ""}
        ${cl.email ? esc(cl.email) + "<br>" : ""}
        ${cl.cui ? "TVA: " + esc(cl.cui) : ""}
      </div>
    </div>
    <div class="parte">
      <div class="lab">OBIECT</div>
      <div class="nume">${esc(oferta.titluOferta || "Piese prelucrate CNC")}</div>
      <div class="det">
        ${pozitii.length} ${pozitii.length === 1 ? "poziție" : "poziții"}<br>
        Termen livrare: ${termenOferta} zile lucrătoare de la comandă
      </div>
    </div>
  </div>

  ${oferta.textIntro ? `<div class="txt-lib">${esc(oferta.textIntro)}</div>` : ""}

  <table>
    <thead><tr>
      <th class="c" style="width:26px">POZ.</th>
      <th>DENUMIRE ȘI SPECIFICAȚII</th>
      <th class="c" style="width:44px">BUC.</th>
      <th class="r" style="width:74px">PREȚ/BUC</th>
      <th class="r" style="width:80px">VALOARE</th>
    </tr></thead>
    <tbody>${randuri}</tbody>
  </table>

  <div class="tot"><table>
    <tr><td>Subtotal net</td><td class="r b">${fmtE(subtotal)}</td></tr>
    <tr><td>TVA ${tva.cota}%</td><td class="r b">${fmtE(valTVA)}</td></tr>
    <tr class="fin"><td>TOTAL</td><td class="r">${fmtE(totalBrut)}</td></tr>
  </table></div>
  ${tva.nota ? `<div class="tva-nota">${esc(tva.nota)}</div>` : ""}

  <div class="cond">
    <table class="cond-t">
      <tr><td>Valabilitate ofertă</td><td>${valabilitate} zile de la data emiterii</td>
          <td>Termen livrare</td><td>${termenOferta} zile lucrătoare de la comandă</td></tr>
      <tr><td>Condiție de plată</td><td>${esc(oferta.termenPlata || "—")}</td>
          <td>Condiție de livrare</td><td>${esc(oferta.incoterm || "—")}</td></tr>
      <tr><td>Mod de expediere</td><td>${esc(oferta.metodaLivrare || "—")}</td>
          <td>Monedă</td><td>EUR</td></tr>
    </table>
    <div class="cond-txt">
      Prețurile pe cantități sunt valabile pentru comandă unică lansată integral.
      Termenele curg de la confirmarea comenzii și primirea documentației tehnice complete.
      Modificările de desen după lansare pot afecta prețul și termenul.<br>
      <b>Plată:</b> ${esc(FIRMA.banca)} · IBAN ${esc(FIRMA.iban)} · SWIFT ${esc(FIRMA.swift)}
      ${oferta.obs ? "<br><b>Observații:</b> " + esc(oferta.obs) : ""}
    </div>
  </div>
  ${oferta.textFinal ? `<div class="txt-lib">${esc(oferta.textFinal)}</div>` : ""}

  <div class="foot">
    <div>
      ${esc(FIRMA.name)} · ${esc(FIRMA.web)}<br>
      Document generat electronic · ${new Date().toLocaleString("ro-RO")}
    </div>
    <div class="sign"><div class="l">Semnătură și ștampilă</div></div>
  </div>

</div>
<script>window.onload=()=>{window.print();}<\/script>
</body></html>`;

  const w = window.open("", "_blank", "width=980,height=760");
  if (w) { w.document.write(html); w.document.close(); }
}

function generatePDF(type, doc, clienti, produse) {
  const cl = clienti.find(x => x.id === doc.clientId) || {};
  const isFactura = type === "factura";
  const titlu = isFactura ? `FACTURĂ FISCALĂ` : `OFERTĂ DE PREȚ`;
  const nr    = doc.nr;

  const linii = (isFactura
    ? [{ name: doc.obs || "Servicii de prelucrare CNC", qty: 1, pret: doc.val, um: "buc" }]
    : doc.linii.map(l => { const p = produse.find(x => x.id === l.prodId)||{}; return { name: p.name||"Serviciu", qty: l.qty, pret: l.pret, um: p.um||"buc" }; })
  );

  const subtotal = linii.reduce((s,l) => s + l.qty * l.pret, 0);
  const tva      = subtotal * 0.19;
  const total    = subtotal + tva;

  const rows = linii.map((l,i) => `
    <tr>
      <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;">${i+1}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;">${l.name}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:center;">${l.um}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:right;">${l.qty}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:right;">${fmtE(l.pret)}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:600;">${fmtE(l.qty * l.pret)}</td>
    </tr>`).join("");

  const html = `<!DOCTYPE html><html lang="ro"><head><meta charset="UTF-8">
  <title>${titlu} ${nr}</title>
  <style>
    body{font-family:'Segoe UI',Arial,sans-serif;font-size:13px;color:#1e293b;margin:0;padding:0}
    .page{max-width:800px;margin:0 auto;padding:40px}
    .header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:32px;padding-bottom:20px;border-bottom:3px solid #1d4ed8}
    .logo-block .company{font-size:18px;font-weight:700;color:#1d4ed8;margin-bottom:4px}
    .logo-block .sub{font-size:11px;color:#64748b;line-height:1.6}
    .doc-title{text-align:right}
    .doc-title .type{font-size:22px;font-weight:800;color:#1d4ed8;letter-spacing:1px}
    .doc-title .nr{font-size:14px;color:#475569;margin-top:4px}
    .doc-title .data{font-size:12px;color:#94a3b8;margin-top:2px}
    .parties{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:28px}
    .party{background:#f8fafc;border-radius:8px;padding:14px 16px;border:1px solid #e2e8f0}
    .party .label{font-size:10px;font-weight:700;color:#94a3b8;letter-spacing:1px;margin-bottom:8px}
    .party .name{font-size:14px;font-weight:700;color:#1e293b;margin-bottom:4px}
    .party .det{font-size:12px;color:#64748b;line-height:1.6}
    table{width:100%;border-collapse:collapse;margin-bottom:20px}
    thead tr{background:#1d4ed8;color:#fff}
    thead th{padding:10px 10px;text-align:left;font-size:11px;letter-spacing:.5px}
    thead th:nth-child(3),thead th:nth-child(4){text-align:center}
    thead th:nth-child(5),thead th:nth-child(6){text-align:right}
    tbody tr:nth-child(even){background:#f8fafc}
    .totals{margin-left:auto;width:280px;margin-bottom:28px}
    .totals table{margin-bottom:0}
    .totals td{padding:6px 10px;font-size:13px}
    .totals .total-row td{font-weight:700;font-size:15px;color:#1d4ed8;border-top:2px solid #1d4ed8;padding-top:10px}
    .footer{margin-top:40px;padding-top:16px;border-top:1px solid #e2e8f0;display:grid;grid-template-columns:1fr 1fr;gap:20px;font-size:11px;color:#94a3b8}
    .sign{text-align:right}
    .sign .label{font-size:11px;color:#64748b;margin-bottom:30px}
    .sign .line{border-top:1px solid #cbd5e1;padding-top:6px;font-size:12px;color:#475569}
    .validity{background:#fefce8;border:1px solid #fde047;border-radius:6px;padding:10px 14px;font-size:12px;color:#713f12;margin-bottom:20px}
    @media print{body{margin:0}@page{margin:15mm}}
  </style></head><body>
  <div class="page">
    <div class="header">
      <div class="logo-block">
        <div class="company">BPT-MOULDS MANUFACTURING</div>
        <div class="sub">
          Sediu: ${FIRMA.sediu}<br>
          Punct de lucru: ${FIRMA.lucru}<br>
          CUI: ${FIRMA.cui} | Reg. Com.: ${FIRMA.reg}<br>
          Tel: ${FIRMA.tel} | ${FIRMA.email}
        </div>
      </div>
      <div class="doc-title">
        <div class="type">${titlu}</div>
        <div class="nr">Nr. ${nr}</div>
        <div class="data">Data: ${fmtD(doc.data || new Date().toISOString().slice(0,10))}</div>
        ${!isFactura ? `<div class="data">Valabilitate: 30 zile</div>` : `<div class="data">Scadentă: ${fmtD(doc.scad)}</div>`}
      </div>
    </div>

    <div class="parties">
      <div class="party">
        <div class="label">FURNIZOR</div>
        <div class="name">${FIRMA.name}</div>
        <div class="det">CUI: ${FIRMA.cui}<br>IBAN: ${FIRMA.iban}<br>Banca: ${FIRMA.banca} | SWIFT: ${FIRMA.swift}</div>
      </div>
      <div class="party">
        <div class="label">CLIENT</div>
        <div class="name">${cl.name || "—"}</div>
        <div class="det">
          ${cl.cui ? `CUI/VAT: ${cl.cui}<br>` : ""}
          ${cl.contact ? `Contact: ${cl.contact}<br>` : ""}
          ${cl.email || ""}${cl.tel ? `<br>${cl.tel}` : ""}
        </div>
      </div>
    </div>

    ${!isFactura && doc.obs ? `<div class="validity">📋 Specificații: ${doc.obs}</div>` : ""}

    <table>
      <thead><tr>
        <th style="width:40px">#</th>
        <th>Denumire produs / serviciu</th>
        <th style="width:60px">U.M.</th>
        <th style="width:70px">Cant.</th>
        <th style="width:110px">Preț unitar</th>
        <th style="width:120px">Valoare</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="totals">
      <table>
        <tr><td style="color:#64748b">Subtotal (fără TVA):</td><td style="text-align:right">${fmtE(subtotal)}</td></tr>
        <tr><td style="color:#64748b">TVA 19%:</td><td style="text-align:right">${fmtE(tva)}</td></tr>
        <tr class="total-row"><td>TOTAL DE PLATĂ:</td><td style="text-align:right">${fmtE(total)}</td></tr>
      </table>
    </div>

    ${isFactura ? `
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:12px 16px;font-size:12px;color:#1e40af;margin-bottom:20px">
      💳 Plata se efectuează în contul: <strong>${FIRMA.iban}</strong><br>
      Banca: ${FIRMA.banca} | SWIFT: ${FIRMA.swift}<br>
      Vă rugăm să menționați numărul facturii în descrierea transferului.
    </div>` : `
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;padding:12px 16px;font-size:12px;color:#166534;margin-bottom:20px">
      ✅ Această ofertă este valabilă 30 de zile de la data emiterii. Prețurile sunt exprimate în EUR, fără TVA.<br>
      Pentru confirmare, vă rugăm să ne contactați la: ${FIRMA.email} sau ${FIRMA.tel}
    </div>`}

    <div class="footer">
      <div>
        <div style="font-size:12px;color:#475569;margin-bottom:4px">BPT-Moulds Manufacturing SRL</div>
        <div>${FIRMA.web}</div>
        <div style="margin-top:8px;font-size:10px">Document generat electronic · ${new Date().toLocaleString("ro-RO")}</div>
      </div>
      <div class="sign">
        <div class="label">Semnătură și ștampilă</div>
        <div class="line">Director General</div>
      </div>
    </div>
  </div>
  <script>window.onload=()=>{ window.print(); }<\/script>
  </body></html>`;

  const w = window.open("","_blank","width=900,height=700");
  if (w) { w.document.write(html); w.document.close(); }
}

// ─── APP ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [tab,        setTab]        = useState("dashboard");
  const [clienti,    setClienti]    = usePersist("bpt_clienti",    CLIENTI_DEF);
  const [produse,    setProduse]    = usePersist("bpt_produse",    PRODUSE_DEF);
  const [comenzi,    setComenzi]    = usePersist("bpt_comenzi",    COMENZI_DEF);
  const [facturi,    setFacturi]    = usePersist("bpt_facturi",    FACTURI_DEF);
  const [oferte,     setOferte]     = usePersist("bpt_oferte",     []);
  const [tarife,     setTarife]     = usePersist("bpt_tarife",     TARIFE_DEF);
  const [materiale,  setMateriale]  = usePersist("bpt_materiale",  MATERIALE_DEF);
  const [categorii,  setCategorii]  = usePersist("bpt_categorii",  CATEGORII_DEF);
  const [timpiReali, setTimpiReali] = usePersist("bpt_timpi_reali", null);
  const [themeName,  setThemeName]  = usePersist("bpt_theme",      "dark");
  const [toast,      setToast]      = useState(null);
  const T = THEMES[themeName] || THEMES.dark;

  const showToast = (msg, type="ok") => { setToast({ msg, type }); setTimeout(() => setToast(null), 2800); };

  // ─── MIGRARE: separă marja unică în regie + profit, păstrând prețul ────────
  // Vechiul "marjă 30%" devine regie 10% + profit 18.2% → 1.10 × 1.182 = 1.30
  useEffect(() => {
    if (tarife.regie != null && tarife.profit != null) return;
    const marjaVeche = tarife.marja != null ? tarife.marja : 30;
    const regie = 10;
    const profit = ((1 + marjaVeche / 100) / (1 + regie / 100) - 1) * 100;
    setTarife(p => ({
      ...p,
      regie,
      profit: Math.round(profit * 10) / 10,
      discount: p.discount ?? 0,
    }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── MIGRARE: completează materialele noi fără a pierde prețurile editate ───
  // Rulează o singură dată, la pornire. Materialele existente își păstrează
  // valorile setate de utilizator; li se adaugă doar câmpurile noi (grupa, vc, alias).
  useEffect(() => {
    const lipsa = MATERIALE_DEF.filter(d => !materiale.some(m => m.id === d.id));
    const nevoieCampuri = materiale.some(m => !m.grupa || !m.alias);
    if (lipsa.length === 0 && !nevoieCampuri) return;

    setMateriale(prev => {
      const imbogatite = prev.map(m => {
        const def = MATERIALE_DEF.find(d => d.id === m.id);
        if (!def) return m;
        // păstrăm valorile utilizatorului, adăugăm doar metadatele noi
        return { ...m, grupa: m.grupa ?? def.grupa, vc: m.vc ?? def.vc, alias: m.alias ?? def.alias };
      });
      return [...imbogatite, ...MATERIALE_DEF.filter(d => !prev.some(m => m.id === d.id))]
        .sort((a, b) => a.id - b.id);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ctx = { clienti, setClienti, produse, setProduse, comenzi, setComenzi, facturi, setFacturi, oferte, setOferte, tarife, setTarife, materiale, setMateriale, categorii, setCategorii, timpiReali, setTimpiReali, showToast, generatePDF, T, themeName };
  const urgent = comenzi.filter(c => c.prio==="urgent" && c.etapa!=="Facturat").length;

  const resetAll = () => {
    if (!confirm("Resetezi TOATE datele la valorile inițiale? Această acțiune nu poate fi anulată.")) return;
    setClienti(CLIENTI_DEF); setProduse(PRODUSE_DEF); setComenzi(COMENZI_DEF); setFacturi(FACTURI_DEF);
    showToast("Date resetate la valorile inițiale");
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ clienti, produse, comenzi, facturi }, null, 2)], { type:"application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `bpt-backup-${new Date().toISOString().slice(0,10)}.json`; a.click();
    showToast("Backup exportat cu succes ✓");
  };

  const importData = (e) => {
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = (ev) => {
      try {
        const d = JSON.parse(ev.target.result);
        if (d.clienti) setClienti(d.clienti); if (d.produse) setProduse(d.produse);
        if (d.comenzi) setComenzi(d.comenzi); if (d.facturi) setFacturi(d.facturi);
        showToast("Backup importat cu succes ✓");
      } catch { showToast("Fișier invalid!", "err"); }
    };
    r.readAsText(file); e.target.value = "";
  };

  const NAV = [
    { id:"dashboard", icon:"◈", label:"Dashboard"    },
    { id:"ofertare",  icon:"€", label:"Ofertare"     },
    { id:"comenzi",   icon:"◻", label:"Comenzi"      },
    { id:"flux",      icon:"⟳", label:"Flux Lucru"   },
    { id:"timpi",     icon:"⏱", label:"Timpi reali"  },
    { id:"clienti",   icon:"◎", label:"Clienți"      },
    { id:"produse",   icon:"▣", label:"Produse"      },
    { id:"facturi",   icon:"◇", label:"Facturi"      },
  ];

  return (
    <div style={{ fontFamily:"'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif", background:T.bg, minHeight:"100vh", color:T.text, transition:"background .2s, color .2s" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap');
        :root{
          --bg:${T.bg};--bgp:${T.bgPanel};--bgi:${T.bgInput};--bgh:${T.bgHover};
          --br:${T.border};--brl:${T.borderLight};
          --tx:${T.text};--txm:${T.textMuted};--txd:${T.textDim};--txf:${T.textFaint};
          --ac:${T.accent};--ach:${T.accentHover};
          --ok:${T.success};--wn:${T.warning};--dn:${T.danger};--pu:${T.purple};
        }
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
        ::-webkit-scrollbar{width:8px;height:8px}
        ::-webkit-scrollbar-track{background:transparent}
        ::-webkit-scrollbar-thumb{background:var(--br);border-radius:4px;border:2px solid var(--bg)}
        ::-webkit-scrollbar-thumb:hover{background:var(--brl)}

        .btn{cursor:pointer;border:none;transition:all .15s ease;font-family:inherit;font-weight:500;display:inline-flex;align-items:center;gap:6px;letter-spacing:-.01em}
        .btn:hover{filter:brightness(${themeName==="dark"?"1.15":"0.96"});transform:translateY(-1px)}
        .btn:active{transform:translateY(0)}

        .card{background:var(--bgp);border:1px solid var(--br);border-radius:10px;transition:background .2s,border-color .2s}

        .inp{background:var(--bgi);border:1px solid var(--br);border-radius:7px;color:var(--tx);font-family:inherit;font-size:13px;font-weight:500;padding:9px 12px;width:100%;outline:none;transition:all .15s ease;letter-spacing:-.005em}
        .inp:hover{border-color:var(--brl)}
        .inp:focus{border-color:var(--ac);box-shadow:0 0 0 3px ${T.accent}22}
        .inp::placeholder{color:var(--txf);font-weight:400}
        select.inp{cursor:pointer}
        select.inp option{background:var(--bgp);color:var(--tx)}

        .tag{display:inline-flex;align-items:center;padding:3px 9px;border-radius:5px;font-size:11px;font-weight:600;letter-spacing:-.005em}

        .mbg{position:fixed;inset:0;background:rgba(0,0,0,${themeName==="dark"?".82":".55"});backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);z-index:200;display:flex;align-items:center;justify-content:center;padding:16px}
        .mbox{background:var(--bgp);border:1px solid var(--br);border-radius:14px;width:100%;max-width:640px;max-height:92vh;overflow-y:auto;box-shadow:0 25px 50px -12px rgba(0,0,0,${themeName==="dark"?".5":".25"})}

        .nl{cursor:pointer;display:flex;align-items:center;gap:11px;padding:10px 13px;border-radius:8px;font-size:13.5px;transition:all .15s ease;color:var(--txd);border:1px solid transparent;font-weight:600;letter-spacing:-.01em}
        .nl:hover{color:var(--tx);background:var(--bgh)}
        .nl.on{color:var(--ac);background:${T.accent}15;border-color:${T.accent}33}
        .nl-ico{font-size:14px;opacity:.85}

        .tr:hover td{background:${T.accent}06!important}

        @keyframes fi{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        .fi{animation:fi .25s cubic-bezier(.16,1,.3,1)}
        @keyframes tst{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}

        .kol{background:var(--bgi);border:1px solid var(--br);border-radius:10px;min-width:190px;flex-shrink:0}
        .kc{background:var(--bgp);border:1px solid var(--br);border-radius:8px;padding:11px;margin:8px;cursor:pointer;transition:all .15s ease}
        .kc:hover{border-color:var(--ac);transform:translateY(-1px);box-shadow:0 4px 12px ${T.accent}15}

        h1,h2,h3,h4{font-family:inherit;font-weight:700;letter-spacing:-.02em;color:var(--tx)}
        table{font-family:inherit}
        th{font-weight:600;letter-spacing:-.005em}
        td{font-weight:500}

        /* ─── RESPONSIVE — telefon (sub 768px) ─── */
        .mobile-hide { display: flex; }
        .mobile-only { display: none; }
        .layout-main { display: flex; height: calc(100vh - 58px); }
        .sidebar { width: 200px; }
        .content { flex: 1; overflow: auto; padding: 26px; }
        .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
        .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .grid-2-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .grid-3-cols { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
        .grid-oferta { display: grid; grid-template-columns: 1fr 380px; gap: 18px; }
        .header-actions { display: flex; gap: 7px; align-items: center; }
        .header-actions .label-small { display: inline; }

        @media (max-width: 768px) {
          .mobile-hide { display: none !important; }
          .mobile-only { display: flex !important; }
          .layout-main { flex-direction: column; height: auto; min-height: calc(100vh - 54px); }
          .sidebar {
            position: fixed; bottom: 0; left: 0; right: 0; width: 100%;
            flex-direction: row !important; justify-content: space-around;
            padding: 8px 4px !important; gap: 2px !important;
            border-top: 1px solid var(--br); border-right: none !important;
            z-index: 90; box-shadow: 0 -4px 16px rgba(0,0,0,.2);
          }
          .sidebar .nl {
            flex-direction: column; gap: 3px !important; padding: 6px 8px !important;
            font-size: 10px !important; flex: 1; text-align: center; min-height: 48px;
            justify-content: center; letter-spacing: 0 !important;
          }
          .sidebar .nl .nl-ico { font-size: 18px !important; opacity: 1 !important; }
          .sidebar .footer-info { display: none; }
          .content { padding: 14px !important; padding-bottom: 80px !important; }
          .grid-4 { grid-template-columns: repeat(2, 1fr) !important; gap: 10px !important; }
          .grid-2, .grid-oferta, .grid-3-cols { grid-template-columns: 1fr !important; gap: 12px !important; }
          .grid-2-cols { grid-template-columns: 1fr !important; }
          .header-actions { gap: 4px !important; }
          .header-actions .label-small { display: none !important; }
          .header-actions button, .header-actions label { padding: 7px 9px !important; min-width: 36px; justify-content: center; }
          .mbox { max-width: 100% !important; max-height: 100vh !important; border-radius: 0 !important; }
          .mbg { padding: 0 !important; }
          .table-responsive { display: block; }
          .table-responsive table { display: none; }
          .table-responsive .mobile-cards { display: flex; flex-direction: column; gap: 8px; }
          .card-stack { padding: 14px !important; }
          input.inp, select.inp, textarea.inp { font-size: 16px !important; padding: 10px 12px !important; }
          .btn { min-height: 38px; }
          .kol { min-width: 260px !important; }
        }
        @media (min-width: 769px) {
          .mobile-cards { display: none; }
        }
      `}</style>

      {/* TOAST */}
      {toast && (
        <div style={{ position:"fixed", bottom:24, right:24, zIndex:999, background:toast.type==="err"?(themeName==="dark"?"#7f1d1d":"#fef2f2"):(themeName==="dark"?"#052e16":"#f0fdf4"), border:`1px solid ${toast.type==="err"?T.danger:T.success}`, borderRadius:10, padding:"13px 18px", fontSize:13, fontWeight:600, color:toast.type==="err"?T.danger:T.success, animation:"tst .2s ease", boxShadow:`0 10px 28px rgba(0,0,0,${themeName==="dark"?".5":".15"})`, maxWidth:340 }}>
          {toast.type==="err"?"✕ ":"✓ "}{toast.msg}
        </div>
      )}

      {/* HEADER */}
      <div style={{ borderBottom:`1px solid ${T.border}`, padding:"0 22px", display:"flex", alignItems:"center", gap:16, height:58, background:T.bgPanel, position:"sticky", top:0, zIndex:50, transition:"background .2s, border-color .2s" }}>
        <div style={{ display:"flex", alignItems:"center", gap:11 }}>
          <div style={{ width:34, height:34, background:`linear-gradient(135deg,${T.accent},${T.accentHover})`, borderRadius:9, display:"flex", alignItems:"center", justifyContent:"center", fontSize:15, fontWeight:800, color:"#fff", flexShrink:0, boxShadow:`0 4px 12px ${T.accent}30` }}>B</div>
          <div>
            <div style={{ fontSize:14, fontWeight:700, color:T.text, lineHeight:1.2, letterSpacing:"-.015em" }}>BPT-Moulds Manufacturing</div>
            <div style={{ fontSize:10.5, color:T.textFaint, letterSpacing:"1.5px", fontWeight:600, marginTop:1 }}>ATELIER · ERP v1.2</div>
          </div>
        </div>
        <div className="header-actions" style={{ marginLeft:"auto" }}>
          {urgent>0 && <div style={{ background:`${T.danger}18`, border:`1px solid ${T.danger}40`, borderRadius:6, padding:"5px 11px", fontSize:11.5, color:T.danger, fontWeight:600 }}>⚡ {urgent}<span className="label-small"> URGENT{urgent>1?"E":""}</span></div>}
          <button className="btn" onClick={exportData} title="Export backup JSON" style={{ background:T.bgHover, color:T.textDim, padding:"6px 11px", borderRadius:6, fontSize:11.5, fontWeight:600 }}>↓<span className="label-small"> Backup</span></button>
          <label title="Import backup JSON" style={{ cursor:"pointer", background:T.bgHover, color:T.textDim, padding:"6px 11px", borderRadius:6, fontSize:11.5, display:"inline-flex", alignItems:"center", gap:6, fontFamily:"inherit", fontWeight:600 }}>
            ↑<span className="label-small"> Import</span> <input type="file" accept=".json" onChange={importData} style={{ display:"none" }} />
          </label>
          <button className="btn" onClick={resetAll} title="Reset date demo" style={{ background:`${T.danger}15`, color:T.danger, padding:"6px 11px", borderRadius:6, fontSize:11.5, fontWeight:600 }}>⟳<span className="label-small"> Reset</span></button>
          <button
            className="btn"
            onClick={() => setThemeName(themeName === "dark" ? "light" : "dark")}
            title={themeName === "dark" ? "Comută la temă luminoasă" : "Comută la temă întunecată"}
            style={{ background:T.bgHover, color:T.textMuted, padding:"6px 11px", borderRadius:6, fontSize:14, fontWeight:600, minWidth:34, justifyContent:"center" }}
          >
            {themeName === "dark" ? "☀" : "🌙"}
          </button>
          <div className="mobile-hide" style={{ background:`${T.success}15`, border:`1px solid ${T.success}30`, borderRadius:6, padding:"5px 11px", fontSize:11.5, color:T.success, fontWeight:600 }}>● ACTIV</div>
        </div>
      </div>

      <div className="layout-main">
        {/* SIDEBAR (devine bottom nav pe mobil) */}
        <div className="sidebar" style={{ borderRight:`1px solid ${T.border}`, padding:"16px 10px", background:T.bgPanel, flexShrink:0, display:"flex", flexDirection:"column", gap:3, transition:"background .2s, border-color .2s" }}>
          {NAV.map(n => <div key={n.id} className={`nl${tab===n.id?" on":""}`} onClick={()=>setTab(n.id)}><span className="nl-ico">{n.icon}</span>{n.label}</div>)}
          <div className="footer-info" style={{ marginTop:"auto", padding:"12px 14px", borderTop:`1px solid ${T.border}`, fontSize:11, color:T.textFaint, lineHeight:1.7, fontWeight:500 }}>
            bpt-manufacturing.ro<br />© 2025 BPT-Moulds SRL<br/>
            <span style={{ color:T.success, opacity:.85, fontWeight:600 }}>💾 Auto-salvare activă</span>
          </div>
        </div>

        {/* CONTENT */}
        <div className="content fi">
          {tab==="dashboard" && <TabDashboard {...ctx} setTab={setTab} />}
          {tab==="ofertare"  && <TabOfertare  {...ctx} setTab={setTab} />}
          {tab==="comenzi"   && <TabComenzi   {...ctx} />}
          {tab==="flux"      && <TabFlux      {...ctx} />}
          {tab==="timpi"     && <TabTimpi     {...ctx} />}
          {tab==="clienti"   && <TabClienti   {...ctx} />}
          {tab==="produse"   && <TabProduse   {...ctx} />}
          {tab==="facturi"   && <TabFacturi   {...ctx} />}
        </div>
      </div>
    </div>
  );
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
function TabDashboard({ comenzi, clienti, facturi, setTab, T }) {
  const pipeline  = comenzi.filter(c=>c.etapa!=="Facturat").reduce((s,c)=>s+cmdVal(c),0);
  const neplatite = facturi.filter(f=>!f.platita).reduce((s,f)=>s+f.val,0);
  const active    = comenzi.filter(c=>!["Facturat","Livrare"].includes(c.etapa)).length;
  const urgent    = comenzi.filter(c=>c.prio==="urgent"&&c.etapa!=="Facturat").length;
  const etapeData = ETAPE.slice(0,-1).map(e=>({ e, n:comenzi.filter(c=>c.etapa===e).length }));
  const maxN      = Math.max(...etapeData.map(x=>x.n),1);
  const recent    = [...comenzi].sort((a,b)=>b.id-a.id).slice(0,5);
  const scadente  = facturi.filter(f=>!f.platita&&new Date(f.scad)<new Date(Date.now()+7*86400000));

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20 }}>
      <div>
        <div style={{ fontSize:18, fontWeight:700, color:T.text, fontFamily:"'IBM Plex Sans',sans-serif" }}>Dashboard</div>
        <div style={{ fontSize:12, color:T.textFaint, marginTop:2 }}>Situație generală atelier · {new Date().toLocaleDateString("ro-RO",{ weekday:"long", day:"numeric", month:"long", year:"numeric" })}</div>
      </div>
      <div className="grid-4">
        {[
          { label:"Comenzi active",   val:active,          color:T.accent, sub:`${urgent} urgente`,                                          icon:"◻" },
          { label:"Pipeline valoare", val:fmtE(pipeline),  color:T.success, sub:"comenzi nefacturate",                                        icon:"◈" },
          { label:"De încasat",       val:fmtE(neplatite), color:neplatite>0?T.warning:T.success, sub:`${facturi.filter(f=>!f.platita).length} facturi`, icon:"◇" },
          { label:"Clienți activi",   val:clienti.length,  color:T.purple, sub:"în baza de date",                                           icon:"◎" },
        ].map(k=>(
          <div key={k.label} className="card" style={{ padding:"16px 18px" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
              <div style={{ fontSize:11, color:T.textFaint, marginBottom:8, letterSpacing:".5px" }}>{k.label.toUpperCase()}</div>
              <span style={{ fontSize:16, color:k.color, opacity:.45 }}>{k.icon}</span>
            </div>
            <div style={{ fontSize:22, fontWeight:700, color:k.color, fontFamily:"'IBM Plex Sans',sans-serif", lineHeight:1 }}>{k.val}</div>
            <div style={{ fontSize:11, color:T.textFaint, marginTop:6 }}>{k.sub}</div>
          </div>
        ))}
      </div>
      <div className="grid-2">
        <div className="card" style={{ padding:18 }}>
          <div style={{ fontSize:11, color:T.textDim, marginBottom:14, letterSpacing:".5px", fontWeight:600 }}>DISTRIBUȚIE PE ETAPE</div>
          {etapeData.map(({e,n})=>(
            <div key={e} style={{ display:"flex", alignItems:"center", gap:10, marginBottom:9 }}>
              <div style={{ width:130, fontSize:11, color:T.textDim, flexShrink:0, textAlign:"right" }}>{e}</div>
              <div style={{ flex:1, height:6, background:T.border, borderRadius:3, overflow:"hidden" }}>
                <div style={{ width:`${(n/maxN)*100}%`, height:"100%", background:ETPA_CLR[e], borderRadius:3, transition:"width .5s ease" }} />
              </div>
              <div style={{ width:20, fontSize:12, color:T.textMuted, fontWeight:600 }}>{n}</div>
            </div>
          ))}
        </div>
        <div className="card" style={{ padding:18 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
            <div style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:600 }}>COMENZI RECENTE</div>
            <button className="btn" onClick={()=>setTab("comenzi")} style={{ fontSize:11, color:T.accent, background:"none", padding:0 }}>Vezi toate →</button>
          </div>
          {recent.map(c=>{
            const cl=clienti.find(x=>x.id===c.clientId)||{};
            return (
              <div key={c.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 10px", background:T.bgInput, borderRadius:6, border:"1px solid #1a2035", marginBottom:7 }}>
                {c.prio==="urgent"&&<span style={{ color:T.danger, fontSize:11 }}>⚡</span>}
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:12, color:T.textMuted, fontWeight:500 }}>{c.nr}</div>
                  <div style={{ fontSize:11, color:T.textFaint, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{cl.name}</div>
                </div>
                <EtapaTag etapa={c.etapa} T={T} />
              </div>
            );
          })}
        </div>
      </div>
      {scadente.length>0&&(
        <div style={{ background:"rgba(249,115,22,.06)", border:"1px solid rgba(249,115,22,.25)", borderRadius:8, padding:"14px 18px" }}>
          <div style={{ fontSize:12, color:T.warning, fontWeight:600, marginBottom:10 }}>⚠ FACTURI SCADENTE ÎN 7 ZILE</div>
          {scadente.map(f=>{ const cl=clienti.find(x=>x.id===f.clientId)||{};
            return <div key={f.id} style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:T.textMuted, marginBottom:4 }}>
              <span>{f.nr} · {cl.name}</span>
              <span style={{ color:T.warning, fontWeight:600 }}>{fmtE(f.val)} · scadent {fmtD(f.scad)}</span>
            </div>;
          })}
        </div>
      )}
    </div>
  );
}

// ─── COMENZI ──────────────────────────────────────────────────────────────────
function TabComenzi({ comenzi, setComenzi, clienti, produse, showToast, generatePDF, T }) {
  const [modal, setModal] = useState(null);
  const [flt,   setFlt]   = useState({ q:"", etapa:"", prio:"" });

  const list = comenzi.filter(c=>{
    const cl=clienti.find(x=>x.id===c.clientId)||{};
    const q=flt.q.toLowerCase();
    if(q&&!c.nr.toLowerCase().includes(q)&&!(cl.name||"").toLowerCase().includes(q)) return false;
    if(flt.etapa&&c.etapa!==flt.etapa) return false;
    if(flt.prio&&c.prio!==flt.prio) return false;
    return true;
  });

  const save = (cmd) => {
    if(!cmd.id) { setComenzi(p=>[...p,{...cmd,id:uid(),nr:`CMD-${new Date().getFullYear()}-${String(p.length+1).padStart(3,"0")}`}]); showToast("Comandă adăugată ✓"); }
    else { setComenzi(p=>p.map(c=>c.id===cmd.id?cmd:c)); showToast("Comandă actualizată ✓"); }
    setModal(null);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
      <PH title="Comenzi" sub={`${comenzi.length} total`} T={T}>
        <button className="btn" onClick={()=>setModal("new")} style={{ background:T.accentHover, color:"#fff", padding:"8px 16px", borderRadius:6, fontSize:12, fontWeight:600 }}>+ Comandă nouă</button>
      </PH>
      <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
        <input className="inp" placeholder="Caută număr / client…" value={flt.q} onChange={e=>setFlt(p=>({...p,q:e.target.value}))} style={{ maxWidth:260 }} />
        <select className="inp" value={flt.etapa} onChange={e=>setFlt(p=>({...p,etapa:e.target.value}))} style={{ maxWidth:180 }}>
          <option value="">Toate etapele</option>{ETAPE.map(e=><option key={e}>{e}</option>)}
        </select>
        <select className="inp" value={flt.prio} onChange={e=>setFlt(p=>({...p,prio:e.target.value}))} style={{ maxWidth:150 }}>
          <option value="">Orice prioritate</option><option value="normal">Normal</option><option value="urgent">Urgent</option>
        </select>
        {(flt.q||flt.etapa||flt.prio)&&<button className="btn" onClick={()=>setFlt({q:"",etapa:"",prio:""})} style={{ background:T.border, color:T.textMuted, padding:"8px 12px", borderRadius:6, fontSize:11 }}>✕ Reset</button>}
      </div>
      <div className="card" style={{ overflowX:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12, minWidth:"600px" }}>
          <thead><tr style={{ borderBottom:"1px solid #1a2035" }}>
            {["Nr. Comandă","Client","Data","Termen","Valoare","Etapă","Prior.",""].map(h=><th key={h} style={{ padding:"10px 14px", textAlign:"left", fontSize:10, color:T.textFaint, letterSpacing:".6px", fontWeight:600 }}>{h.toUpperCase()}</th>)}
          </tr></thead>
          <tbody>
            {list.length===0&&<tr><td colSpan={8} style={{ padding:30, textAlign:"center", color:T.textFaint }}>Nicio comandă găsită</td></tr>}
            {list.map(c=>{
              const cl=clienti.find(x=>x.id===c.clientId)||{};
              const exp=new Date(c.termen)<new Date()&&c.etapa!=="Facturat";
              return (
                <tr key={c.id} className="tr" style={{ borderBottom:"1px solid #0f1117" }}>
                  <td style={{ padding:"10px 14px" }}><div style={{ display:"flex", alignItems:"center", gap:6 }}>{c.prio==="urgent"&&<span style={{ color:T.danger }}>⚡</span>}<span style={{ color:T.accent, fontWeight:600 }}>{c.nr}</span></div></td>
                  <td style={{ padding:"10px 14px" }}><div style={{ color:T.textMuted, fontWeight:500 }}>{cl.name||"—"}</div><div style={{ fontSize:10, color:T.textFaint }}>{TARI[cl.tara]||""} {cl.tara}</div></td>
                  <td style={{ padding:"10px 14px", color:T.textDim }}>{fmtD(c.data)}</td>
                  <td style={{ padding:"10px 14px" }}><span style={{ color:exp?T.danger:T.textDim }}>{fmtD(c.termen)}{exp?" ⚠":""}</span></td>
                  <td style={{ padding:"10px 14px", color:T.success, fontWeight:600 }}>{fmtE(cmdVal(c))}</td>
                  <td style={{ padding:"10px 14px" }}><EtapaTag etapa={c.etapa} T={T} /></td>
                  <td style={{ padding:"10px 14px" }}><span style={{ fontSize:10, color:c.prio==="urgent"?T.danger:T.textFaint, textTransform:"uppercase", letterSpacing:".5px" }}>{c.prio}</span></td>
                  <td style={{ padding:"10px 14px" }}>
                    <div style={{ display:"flex", gap:5 }}>
                      <button className="btn" onClick={()=>generatePDF("oferta",{...c,data:c.data},clienti,produse)} title="Export PDF Ofertă" style={{ background:"rgba(59,130,246,.1)", color:T.accent, padding:"5px 9px", borderRadius:5, fontSize:11, border:"1px solid rgba(59,130,246,.2)" }}>📄 PDF</button>
                      <button className="btn" onClick={()=>setModal(c)} style={{ background:T.border, color:T.textMuted, padding:"5px 9px", borderRadius:5, fontSize:11 }}>✎</button>
                      <button className="btn" onClick={()=>{ if(confirm("Ștergi?")){ setComenzi(p=>p.filter(x=>x.id!==c.id)); showToast("Comandă ștearsă"); }}} style={{ background:"rgba(239,68,68,.1)", color:T.danger, padding:"5px 9px", borderRadius:5, fontSize:11 }}>✕</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {modal&&<ModalCmd cmd={modal==="new"?null:modal} clienti={clienti} produse={produse} onSave={save} onClose={()=>setModal(null)} T={T} />}
    </div>
  );
}

function ModalCmd({ cmd, clienti, produse, onSave, onClose, T }) {
  const [f,setF]=useState(cmd||{ clientId:clienti[0]?.id||1, data:new Date().toISOString().slice(0,10), termen:"", etapa:"Ofertă", prio:"normal", linii:[], obs:"" });
  const s=(k,v)=>setF(p=>({...p,[k]:v}));
  const addL=()=>setF(p=>({...p,linii:[...p.linii,{prodId:produse[0]?.id||1,qty:1,pret:produse[0]?.pret||0}]}));
  const updL=(i,k,v)=>setF(p=>({...p,linii:p.linii.map((l,j)=>j===i?{...l,[k]:["qty","pret"].includes(k)?Number(v):v}:l)}));
  const delL=(i)=>setF(p=>({...p,linii:p.linii.filter((_,j)=>j!==i)}));
  const tot=f.linii.reduce((s,l)=>s+l.qty*l.pret,0);
  return (
    <div className="mbg" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="mbox" style={{ padding:24 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
          <div style={{ fontSize:15, fontWeight:700, color:T.text, fontFamily:"'IBM Plex Sans',sans-serif" }}>{cmd?`Editare ${cmd.nr}`:"Comandă nouă"}</div>
          <button className="btn" onClick={onClose} style={{ background:"none", color:T.textFaint, fontSize:18, padding:0 }}>✕</button>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:14 }}>
          <div><Lbl T={T}>Client</Lbl><select className="inp" value={f.clientId} onChange={e=>s("clientId",Number(e.target.value))}>{clienti.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><Lbl T={T}>Etapă</Lbl><select className="inp" value={f.etapa} onChange={e=>s("etapa",e.target.value)}>{ETAPE.map(e=><option key={e}>{e}</option>)}</select></div>
          <div><Lbl T={T}>Data</Lbl><input className="inp" type="date" value={f.data} onChange={e=>s("data",e.target.value)} /></div>
          <div><Lbl T={T}>Termen livrare</Lbl><input className="inp" type="date" value={f.termen} onChange={e=>s("termen",e.target.value)} /></div>
          <div><Lbl T={T}>Prioritate</Lbl><select className="inp" value={f.prio} onChange={e=>s("prio",e.target.value)}><option value="normal">Normal</option><option value="urgent">Urgent ⚡</option></select></div>
          <div><Lbl T={T}>Observații / Specificații</Lbl><input className="inp" value={f.obs} onChange={e=>s("obs",e.target.value)} placeholder="Toleranțe, material…" /></div>
        </div>
        <div style={{ borderTop:"1px solid #1a2035", paddingTop:14, marginBottom:14 }}>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:10 }}>
            <Lbl style={{ marginBottom:0 }} T={T}>Linii comandă</Lbl>
            <button className="btn" onClick={addL} style={{ background:T.border, color:T.accent, padding:"5px 12px", borderRadius:5, fontSize:11 }}>+ Adaugă linie</button>
          </div>
          {f.linii.length===0&&<div style={{ fontSize:12, color:T.textFaint, textAlign:"center", padding:"14px 0" }}>Nicio linie adăugată</div>}
          {f.linii.map((l,i)=>(
            <div key={i} style={{ display:"grid", gridTemplateColumns:"1fr 75px 85px 34px", gap:8, marginBottom:8, alignItems:"center" }}>
              <select className="inp" value={l.prodId} onChange={e=>{ const p=produse.find(x=>x.id===Number(e.target.value)); updL(i,"prodId",Number(e.target.value)); if(p) updL(i,"pret",p.pret); }}>
                {produse.map(p=><option key={p.id} value={p.id}>{p.cod} · {p.name}</option>)}
              </select>
              <input className="inp" type="number" min={1} value={l.qty} onChange={e=>updL(i,"qty",e.target.value)} placeholder="Qty" />
              <input className="inp" type="number" min={0} value={l.pret} onChange={e=>updL(i,"pret",e.target.value)} placeholder="€/buc" />
              <button className="btn" onClick={()=>delL(i)} style={{ background:"rgba(239,68,68,.1)", color:T.danger, padding:"7px", borderRadius:5, fontSize:12, justifyContent:"center" }}>✕</button>
            </div>
          ))}
          {f.linii.length>0&&<div style={{ textAlign:"right", fontSize:13, color:T.success, fontWeight:700, marginTop:6 }}>TOTAL: {fmtE(tot)}</div>}
        </div>
        <div style={{ display:"flex", justifyContent:"flex-end", gap:10 }}>
          <button className="btn" onClick={onClose} style={{ background:T.border, color:T.textDim, padding:"9px 18px", borderRadius:6, fontSize:12 }}>Anulează</button>
          <button className="btn" onClick={()=>onSave(f)} style={{ background:T.accentHover, color:"#fff", padding:"9px 20px", borderRadius:6, fontSize:12, fontWeight:600 }}>Salvează</button>
        </div>
      </div>
    </div>
  );
}

// ─── FLUX LUCRU ───────────────────────────────────────────────────────────────
function TabFlux({ comenzi, setComenzi, clienti, showToast, T }) {
  const [det,setDet]=useState(null);
  const move=(c,d)=>{ const i=ETAPE.indexOf(c.etapa); const nx=ETAPE[i+d]; if(nx){ setComenzi(p=>p.map(x=>x.id===c.id?{...x,etapa:nx}:x)); showToast(`${c.nr} → ${nx}`); }};
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
      <PH title="Flux de Lucru" sub="Avansați comenzile între etapele de producție" T={T} />
      <div style={{ display:"flex", gap:12, overflowX:"auto", paddingBottom:12 }}>
        {ETAPE.map(etapa=>{
          const cols=comenzi.filter(c=>c.etapa===etapa);
          const clr=ETPA_CLR[etapa];
          return (
            <div key={etapa} className="kol" style={{ width:200 }}>
              <div style={{ padding:"10px 12px", borderBottom:"1px solid #1a2035", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <div style={{ fontSize:10, fontWeight:600, color:clr, letterSpacing:".6px" }}>{etapa.toUpperCase()}</div>
                <div style={{ background:clr+"22", color:clr, borderRadius:10, fontSize:11, padding:"1px 7px", fontWeight:700 }}>{cols.length}</div>
              </div>
              <div style={{ minHeight:60 }}>
                {cols.map(c=>{
                  const cl=clienti.find(x=>x.id===c.clientId)||{};
                  const exp=new Date(c.termen)<new Date()&&c.etapa!=="Facturat";
                  return (
                    <div key={c.id} className="kc" onClick={()=>setDet(c)} style={{ borderColor:c.prio==="urgent"?"rgba(239,68,68,.4)":exp?"rgba(248,113,113,.3)":undefined }}>
                      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
                        <span style={{ fontSize:11, color:T.accent, fontWeight:600 }}>{c.nr}</span>
                        {c.prio==="urgent"&&<span style={{ fontSize:10, color:T.danger }}>⚡</span>}
                      </div>
                      <div style={{ fontSize:12, color:T.textMuted, marginBottom:5, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{cl.name}</div>
                      <div style={{ display:"flex", justifyContent:"space-between" }}>
                        <span style={{ fontSize:10, color:exp?T.danger:T.textFaint }}>↯ {fmtD(c.termen)}</span>
                        <span style={{ fontSize:11, color:T.success, fontWeight:600 }}>{fmtE(cmdVal(c))}</span>
                      </div>
                      <div style={{ display:"flex", gap:4, marginTop:8 }}>
                        {ETAPE.indexOf(etapa)>0&&<button className="btn" onClick={e=>{e.stopPropagation();move(c,-1);}} style={{ flex:1, background:T.bgInput, color:T.textFaint, padding:"4px 0", borderRadius:4, fontSize:10, justifyContent:"center", border:"1px solid #1a2035" }}>← Înapoi</button>}
                        {ETAPE.indexOf(etapa)<ETAPE.length-1&&<button className="btn" onClick={e=>{e.stopPropagation();move(c,1);}} style={{ flex:1, background:clr+"22", color:clr, padding:"4px 0", borderRadius:4, fontSize:10, justifyContent:"center", border:`1px solid ${clr}44` }}>Avansează →</button>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      {det&&(
        <div className="mbg" onClick={e=>e.target===e.currentTarget&&setDet(null)}>
          <div className="mbox" style={{ padding:24, maxWidth:460 }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:18 }}>
              <div>
                <div style={{ fontSize:15, fontWeight:700, color:T.text, fontFamily:"'IBM Plex Sans',sans-serif" }}>{det.nr}</div>
                <div style={{ fontSize:12, color:T.textFaint, marginTop:2 }}>{clienti.find(x=>x.id===det.clientId)?.name}</div>
              </div>
              <button className="btn" onClick={()=>setDet(null)} style={{ background:"none", color:T.textFaint, fontSize:18, padding:0 }}>✕</button>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:14 }}>
              {[["Etapă",<EtapaTag etapa={det.etapa} T={T} />],["Prioritate",det.prio],["Data",fmtD(det.data)],["Termen",fmtD(det.termen)],["Valoare",fmtE(cmdVal(det))],["Obs.",det.obs||"—"]].map(([k,v])=>(
                <div key={k} style={{ background:T.bgInput, borderRadius:6, padding:"10px 12px", border:"1px solid #1a2035" }}>
                  <div style={{ fontSize:10, color:T.textFaint, marginBottom:4 }}>{k.toUpperCase()}</div>
                  <div style={{ fontSize:12, color:T.textMuted }}>{v}</div>
                </div>
              ))}
            </div>
            <div style={{ fontSize:11, color:T.textFaint, marginBottom:8 }}>LINII</div>
            {det.linii.map((l,i)=>{ const p=PRODUSE_DEF.find(x=>x.id===l.prodId)||{};
              return <div key={i} style={{ display:"flex", justifyContent:"space-between", padding:"7px 10px", background:T.bgInput, borderRadius:5, marginBottom:5, fontSize:12, color:T.textMuted }}>
                <span>{p.name}</span><span>{l.qty} × {fmtE(l.pret)} = <b style={{ color:T.success }}>{fmtE(l.qty*l.pret)}</b></span>
              </div>;
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── CLIENȚI ──────────────────────────────────────────────────────────────────
function TabClienti({ clienti, setClienti, comenzi, showToast, T }) {
  const [modal,setModal]=useState(null);
  const [q,setQ]=useState("");
  const list=clienti.filter(c=>!q||c.name.toLowerCase().includes(q.toLowerCase())||c.contact.toLowerCase().includes(q.toLowerCase()));
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
      <PH title="Clienți" sub={`${clienti.length} înregistrați`} T={T}>
        <button className="btn" onClick={()=>setModal({})} style={{ background:T.accentHover, color:"#fff", padding:"8px 16px", borderRadius:6, fontSize:12, fontWeight:600 }}>+ Client nou</button>
      </PH>
      <input className="inp" placeholder="Caută client…" value={q} onChange={e=>setQ(e.target.value)} style={{ maxWidth:300 }} />
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))", gap:12 }}>
        {list.map(c=>{
          const nrC=comenzi.filter(x=>x.clientId===c.id).length;
          const valC=comenzi.filter(x=>x.clientId===c.id).reduce((s,x)=>s+cmdVal(x),0);
          return (
            <div key={c.id} className="card" style={{ padding:18 }}>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom:12 }}>
                <div>
                  <div style={{ fontSize:14, fontWeight:700, color:T.text, fontFamily:"'IBM Plex Sans',sans-serif" }}>{c.name}</div>
                  <div style={{ fontSize:12, color:T.textFaint, marginTop:2 }}>{TARI[c.tara]||""} {c.tara} · {c.cui}</div>
                </div>
                <div style={{ display:"flex", gap:5 }}>
                  <button className="btn" onClick={()=>setModal(c)} style={{ background:T.border, color:T.textMuted, padding:"5px 9px", borderRadius:5, fontSize:11 }}>✎</button>
                  <button className="btn" onClick={()=>{ if(confirm("Ștergi clientul?")){ setClienti(p=>p.filter(x=>x.id!==c.id)); showToast("Client șters"); }}} style={{ background:"rgba(239,68,68,.1)", color:T.danger, padding:"5px 9px", borderRadius:5, fontSize:11 }}>✕</button>
                </div>
              </div>
              <div style={{ fontSize:12, color:T.textDim, display:"flex", flexDirection:"column", gap:5 }}>
                <div>👤 {c.contact}</div><div>✉ {c.email}</div><div>📞 {c.tel}</div>
              </div>
              <div style={{ display:"flex", gap:10, marginTop:12, paddingTop:12, borderTop:"1px solid #1a2035" }}>
                <div style={{ flex:1, textAlign:"center" }}>
                  <div style={{ fontSize:16, fontWeight:700, color:T.accent }}>{nrC}</div>
                  <div style={{ fontSize:10, color:T.textFaint }}>COMENZI</div>
                </div>
                <div style={{ flex:1, textAlign:"center" }}>
                  <div style={{ fontSize:14, fontWeight:700, color:T.success }}>{fmtE(valC)}</div>
                  <div style={{ fontSize:10, color:T.textFaint }}>VALOARE TOTALĂ</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {modal!==null&&<ModalCl cl={Object.keys(modal).length===0?null:modal}
        onSave={cl=>{ if(!cl.id){ setClienti(p=>[...p,{...cl,id:uid()}]); showToast("Client adăugat ✓"); } else { setClienti(p=>p.map(x=>x.id===cl.id?cl:x)); showToast("Client actualizat ✓"); } setModal(null); }}
        onClose={()=>setModal(null)} T={T} />}
    </div>
  );
}

function ModalCl({ cl, onSave, onClose, T }) {
  const [f,setF]=useState(cl||{ name:"", tara:"RO", contact:"", email:"", tel:"", cui:"" });
  const s=k=>e=>setF(p=>({...p,[k]:e.target.value}));
  return (
    <div className="mbg" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="mbox" style={{ padding:24, maxWidth:480 }}>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:20 }}>
          <div style={{ fontSize:15, fontWeight:700, color:T.text, fontFamily:"'IBM Plex Sans',sans-serif" }}>{cl?"Editare client":"Client nou"}</div>
          <button className="btn" onClick={onClose} style={{ background:"none", color:T.textFaint, fontSize:18, padding:0 }}>✕</button>
        </div>
        <div className="grid-2-cols">
          {[["name","Denumire firmă",true],["cui","CUI / VAT Nr.",false],["tara","Țara",false],["contact","Persoană contact",false],["email","Email",false],["tel","Telefon",false]].map(([k,lbl,full])=>(
            <div key={k} style={{ gridColumn:full?"1 / -1":undefined }}>
              <Lbl T={T}>{lbl}</Lbl>
              {k==="tara"
                ? <select className="inp" value={f[k]} onChange={s(k)}>{Object.entries(TARI).map(([code,flag])=><option key={code} value={code}>{flag} {code}</option>)}</select>
                : <input className="inp" value={f[k]} onChange={s(k)} placeholder={lbl} />}
            </div>
          ))}
        </div>
        <div style={{ display:"flex", justifyContent:"flex-end", gap:10, marginTop:20 }}>
          <button className="btn" onClick={onClose} style={{ background:T.border, color:T.textDim, padding:"9px 18px", borderRadius:6, fontSize:12 }}>Anulează</button>
          <button className="btn" onClick={()=>onSave(f)} style={{ background:T.accentHover, color:"#fff", padding:"9px 20px", borderRadius:6, fontSize:12, fontWeight:600 }}>Salvează</button>
        </div>
      </div>
    </div>
  );
}

// ─── PRODUSE ──────────────────────────────────────────────────────────────────
function TabProduse({ produse, setProduse, showToast, T }) {
  const [modal,setModal]=useState(null);
  const [q,setQ]=useState("");
  const cats=[...new Set(produse.map(p=>p.cat))];
  const list=produse.filter(p=>!q||p.name.toLowerCase().includes(q.toLowerCase())||p.cod.toLowerCase().includes(q.toLowerCase()));
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
      <PH title="Produse & Servicii" sub={`${produse.length} înregistrate`} T={T}>
        <button className="btn" onClick={()=>setModal({})} style={{ background:T.accentHover, color:"#fff", padding:"8px 16px", borderRadius:6, fontSize:12, fontWeight:600 }}>+ Produs nou</button>
      </PH>
      <input className="inp" placeholder="Caută cod / denumire…" value={q} onChange={e=>setQ(e.target.value)} style={{ maxWidth:300 }} />
      {cats.map(cat=>{
        const items=list.filter(p=>p.cat===cat); if(!items.length) return null;
        return (
          <div key={cat}>
            <div style={{ fontSize:11, color:T.textFaint, letterSpacing:".7px", marginBottom:8, fontWeight:600 }}>{cat.toUpperCase()}</div>
            <div className="card" style={{ overflowX:"auto" }}>
              <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12, minWidth:"600px" }}>
                <thead><tr style={{ borderBottom:"1px solid #1a2035" }}>{["Cod","Denumire","U.M.","Preț (€)",""].map(h=><th key={h} style={{ padding:"9px 14px", textAlign:"left", fontSize:10, color:T.textFaint, letterSpacing:".6px" }}>{h.toUpperCase()}</th>)}</tr></thead>
                <tbody>
                  {items.map(p=>(
                    <tr key={p.id} className="tr" style={{ borderBottom:"1px solid #0f1117" }}>
                      <td style={{ padding:"9px 14px", color:T.accent, fontWeight:600 }}>{p.cod}</td>
                      <td style={{ padding:"9px 14px", color:T.textMuted }}>{p.name}</td>
                      <td style={{ padding:"9px 14px", color:T.textDim }}>{p.um}</td>
                      <td style={{ padding:"9px 14px", color:T.success, fontWeight:600 }}>{fmtE(p.pret)}</td>
                      <td style={{ padding:"9px 14px" }}>
                        <div style={{ display:"flex", gap:6 }}>
                          <button className="btn" onClick={()=>setModal(p)} style={{ background:T.border, color:T.textMuted, padding:"4px 10px", borderRadius:5, fontSize:11 }}>✎</button>
                          <button className="btn" onClick={()=>{ if(confirm("Ștergi?")){ setProduse(pr=>pr.filter(x=>x.id!==p.id)); showToast("Produs șters"); }}} style={{ background:"rgba(239,68,68,.1)", color:T.danger, padding:"4px 10px", borderRadius:5, fontSize:11 }}>✕</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
      {modal!==null&&<ModalProd prod={Object.keys(modal).length===0?null:modal} cats={cats}
        onSave={p=>{ if(!p.id){ setProduse(pr=>[...pr,{...p,id:uid()}]); showToast("Produs adăugat ✓"); } else { setProduse(pr=>pr.map(x=>x.id===p.id?p:x)); showToast("Produs actualizat ✓"); } setModal(null); }}
        onClose={()=>setModal(null)} T={T} />}
    </div>
  );
}

function ModalProd({ prod, cats, onSave, onClose, T }) {
  const [f,setF]=useState(prod||{ cod:"", name:"", um:"buc", pret:0, cat:cats[0]||"General" });
  const s=k=>e=>setF(p=>({...p,[k]:k==="pret"?Number(e.target.value):e.target.value}));
  return (
    <div className="mbg" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="mbox" style={{ padding:24, maxWidth:440 }}>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:20 }}>
          <div style={{ fontSize:15, fontWeight:700, color:T.text, fontFamily:"'IBM Plex Sans',sans-serif" }}>{prod?"Editare produs":"Produs / serviciu nou"}</div>
          <button className="btn" onClick={onClose} style={{ background:"none", color:T.textFaint, fontSize:18, padding:0 }}>✕</button>
        </div>
        <div className="grid-2-cols">
          {[["cod","Cod (ex: FRZ-003)",false],["name","Denumire",true],["cat","Categorie",true],["um","U.M.",false],["pret","Preț (€)",false]].map(([k,lbl,full])=>(
            <div key={k} style={{ gridColumn:full?"1 / -1":undefined }}>
              <Lbl T={T}>{lbl}</Lbl>
              {k==="cat"
                ?<><input className="inp" value={f[k]} onChange={s(k)} list="cats"/><datalist id="cats">{cats.map(c=><option key={c} value={c}/>)}</datalist></>
                :<input className="inp" type={k==="pret"?"number":"text"} value={f[k]} onChange={s(k)} placeholder={lbl} min={0} />}
            </div>
          ))}
        </div>
        <div style={{ display:"flex", justifyContent:"flex-end", gap:10, marginTop:20 }}>
          <button className="btn" onClick={onClose} style={{ background:T.border, color:T.textDim, padding:"9px 18px", borderRadius:6, fontSize:12 }}>Anulează</button>
          <button className="btn" onClick={()=>onSave(f)} style={{ background:T.accentHover, color:"#fff", padding:"9px 20px", borderRadius:6, fontSize:12, fontWeight:600 }}>Salvează</button>
        </div>
      </div>
    </div>
  );
}

// ─── FACTURI ──────────────────────────────────────────────────────────────────
function TabFacturi({ facturi, setFacturi, clienti, comenzi, showToast, generatePDF, produse, T }) {
  const [modal,setModal]=useState(null);
  const total   = facturi.reduce((s,f)=>s+f.val,0);
  const platite = facturi.filter(f=>f.platita).reduce((s,f)=>s+f.val,0);
  const neplt   = facturi.filter(f=>!f.platita).reduce((s,f)=>s+f.val,0);

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
      <PH title="Facturi" sub={`${facturi.length} emise`} T={T}>
        <button className="btn" onClick={()=>setModal({})} style={{ background:T.accentHover, color:"#fff", padding:"8px 16px", borderRadius:6, fontSize:12, fontWeight:600 }}>+ Factură nouă</button>
      </PH>
      <div className="grid-4">
        {[["Total emis",total,T.accent],["Încasat",platite,T.success],["Restant",neplt,neplt>0?T.warning:T.textFaint]].map(([l,v,c])=>(
          <div key={l} className="card" style={{ padding:"14px 18px", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <div style={{ fontSize:11, color:T.textFaint, letterSpacing:".5px" }}>{l.toUpperCase()}</div>
            <div style={{ fontSize:18, fontWeight:700, color:c, fontFamily:"'IBM Plex Sans',sans-serif" }}>{fmtE(v)}</div>
          </div>
        ))}
      </div>
      <div className="card" style={{ overflowX:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12, minWidth:"600px" }}>
          <thead><tr style={{ borderBottom:"1px solid #1a2035" }}>
            {["Nr. Factură","Client","Data","Scadentă","Valoare","Status",""].map(h=><th key={h} style={{ padding:"10px 14px", textAlign:"left", fontSize:10, color:T.textFaint, letterSpacing:".6px" }}>{h.toUpperCase()}</th>)}
          </tr></thead>
          <tbody>
            {facturi.length===0&&<tr><td colSpan={7} style={{ padding:30, textAlign:"center", color:T.textFaint }}>Nicio factură</td></tr>}
            {facturi.map(f=>{
              const cl=clienti.find(x=>x.id===f.clientId)||{};
              const exp=!f.platita&&new Date(f.scad)<new Date();
              return (
                <tr key={f.id} className="tr" style={{ borderBottom:"1px solid #0f1117" }}>
                  <td style={{ padding:"10px 14px", color:T.accent, fontWeight:600 }}>{f.nr}</td>
                  <td style={{ padding:"10px 14px", color:T.textMuted }}>{cl.name||"—"}</td>
                  <td style={{ padding:"10px 14px", color:T.textDim }}>{fmtD(f.data)}</td>
                  <td style={{ padding:"10px 14px" }}><span style={{ color:exp?T.danger:T.textDim }}>{fmtD(f.scad)}{exp?" ⚠":""}</span></td>
                  <td style={{ padding:"10px 14px", color:T.text, fontWeight:600 }}>{fmtE(f.val)}</td>
                  <td style={{ padding:"10px 14px" }}>
                    {f.platita
                      ?<span className="tag" style={{ background:"rgba(16,185,129,.12)", color:T.success, border:"1px solid rgba(16,185,129,.25)" }}>✓ Plătită</span>
                      :<span className="tag" style={{ background:exp?"rgba(239,68,68,.1)":"rgba(249,115,22,.1)", color:exp?T.danger:T.warning, border:`1px solid ${exp?"rgba(239,68,68,.25)":"rgba(249,115,22,.25)"}` }}>{exp?"⚠ Restantă":"⏳ Neplatită"}</span>}
                  </td>
                  <td style={{ padding:"10px 14px" }}>
                    <div style={{ display:"flex", gap:5 }}>
                      <button className="btn" onClick={()=>generatePDF("factura",f,clienti,produse)} title="Export PDF Factură" style={{ background:"rgba(59,130,246,.1)", color:T.accent, padding:"5px 9px", borderRadius:5, fontSize:11, border:"1px solid rgba(59,130,246,.2)" }}>📄 PDF</button>
                      {!f.platita&&<button className="btn" onClick={()=>{ setFacturi(p=>p.map(x=>x.id===f.id?{...x,platita:true}:x)); showToast("Factură marcată plătită ✓"); }} style={{ background:"rgba(16,185,129,.1)", color:T.success, padding:"5px 9px", borderRadius:5, fontSize:11, border:"1px solid rgba(16,185,129,.2)" }}>✓ Plătită</button>}
                      <button className="btn" onClick={()=>{ if(confirm("Ștergi factura?")){ setFacturi(p=>p.filter(x=>x.id!==f.id)); showToast("Factură ștearsă"); }}} style={{ background:"rgba(239,68,68,.1)", color:T.danger, padding:"5px 9px", borderRadius:5, fontSize:11 }}>✕</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {modal!==null&&<ModalFact fact={Object.keys(modal).length===0?null:modal} clienti={clienti} comenzi={comenzi}
        onSave={f=>{ if(!f.id){ setFacturi(p=>[...p,{...f,id:uid(),nr:`BPT-${new Date().getFullYear()}-${String(p.length+1).padStart(3,"0")}`}]); showToast("Factură emisă ✓"); } else { setFacturi(p=>p.map(x=>x.id===f.id?f:x)); showToast("Factură actualizată ✓"); } setModal(null); }}
        onClose={()=>setModal(null)} T={T} />}
    </div>
  );
}

function ModalFact({ fact, clienti, comenzi, onSave, onClose, T }) {
  const [f,setF]=useState(fact||{ clientId:clienti[0]?.id||1, cmdId:null, data:new Date().toISOString().slice(0,10), scad:"", val:0, platita:false, obs:"" });
  const s=k=>e=>setF(p=>({...p,[k]:k==="val"?Number(e.target.value):k==="clientId"||k==="cmdId"?Number(e.target.value)||null:e.target.value}));
  const cC=comenzi.filter(c=>c.clientId===f.clientId);
  return (
    <div className="mbg" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="mbox" style={{ padding:24, maxWidth:460 }}>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:20 }}>
          <div style={{ fontSize:15, fontWeight:700, color:T.text, fontFamily:"'IBM Plex Sans',sans-serif" }}>{fact?"Editare factură":"Factură nouă"}</div>
          <button className="btn" onClick={onClose} style={{ background:"none", color:T.textFaint, fontSize:18, padding:0 }}>✕</button>
        </div>
        <div className="grid-2-cols">
          <div style={{ gridColumn:"1 / -1" }}><Lbl T={T}>Client</Lbl><select className="inp" value={f.clientId} onChange={s("clientId")}>{clienti.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div style={{ gridColumn:"1 / -1" }}><Lbl T={T}>Comandă asociată (opțional)</Lbl><select className="inp" value={f.cmdId||""} onChange={s("cmdId")}><option value="">— Fără comandă —</option>{cC.map(c=><option key={c.id} value={c.id}>{c.nr} · {fmtE(cmdVal(c))}</option>)}</select></div>
          <div><Lbl T={T}>Data emitere</Lbl><input className="inp" type="date" value={f.data} onChange={s("data")} /></div>
          <div><Lbl T={T}>Scadentă</Lbl><input className="inp" type="date" value={f.scad} onChange={s("scad")} /></div>
          <div><Lbl T={T}>Valoare (€, fără TVA)</Lbl><input className="inp" type="number" min={0} value={f.val} onChange={s("val")} /></div>
          <div style={{ display:"flex", alignItems:"flex-end", paddingBottom:2 }}>
            <label style={{ display:"flex", alignItems:"center", gap:8, cursor:"pointer", fontSize:12, color:T.textDim }}>
              <input type="checkbox" checked={f.platita} onChange={e=>setF(p=>({...p,platita:e.target.checked}))} />Marcată ca plătită
            </label>
          </div>
          <div style={{ gridColumn:"1 / -1" }}><Lbl T={T}>Descriere servicii</Lbl><input className="inp" value={f.obs||""} onChange={s("obs")} placeholder="Ex: Prelucrare CNC conform comandă CMD-2025-001" /></div>
        </div>
        <div style={{ display:"flex", justifyContent:"flex-end", gap:10, marginTop:20 }}>
          <button className="btn" onClick={onClose} style={{ background:T.border, color:T.textDim, padding:"9px 18px", borderRadius:6, fontSize:12 }}>Anulează</button>
          <button className="btn" onClick={()=>onSave(f)} style={{ background:T.accentHover, color:"#fff", padding:"9px 20px", borderRadius:6, fontSize:12, fontWeight:600 }}>Salvează</button>
        </div>
      </div>
    </div>
  );
}

// ─── EXTRAGERE AUTOMATĂ DIN DESEN (PDF text + OCR fallback) ──────────────────
// Încărcăm pdf.js și tesseract.js de pe CDN (esm.sh) ca să evităm probleme de build.
// Se descarcă doar la prima utilizare, apoi rămân în cache.

const CDN = {
  pdfjs:        "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.7.76/build/pdf.min.mjs",
  pdfjsWorker:  "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.7.76/build/pdf.worker.min.mjs",
};

let _pdfjsCache = null;
async function loadPdfJs() {
  if (_pdfjsCache) return _pdfjsCache;
  const lib = await import(/* @vite-ignore */ CDN.pdfjs);
  lib.GlobalWorkerOptions.workerSrc = CDN.pdfjsWorker;
  _pdfjsCache = lib;
  return lib;
}

let _tesseractCache = null;
async function loadTesseract() {
  if (_tesseractCache) return _tesseractCache;
  // Încărcăm versiunea UMD prin script tag (expune window.Tesseract) - cel mai stabil
  if (!window.Tesseract) {
    await new Promise((resolve, reject) => {
      const sc = document.createElement("script");
      sc.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
      sc.onload = resolve;
      sc.onerror = () => reject(new Error("Nu s-a putut încărca Tesseract de pe CDN"));
      document.head.appendChild(sc);
    });
  }
  _tesseractCache = window.Tesseract;
  return _tesseractCache;
}

async function extractFromPDF(file, onProgress) {
  onProgress?.({ stage: "loading", msg: "Se încarcă PDF.js…", pct: 5 });

  const pdfjsLib = await loadPdfJs();

  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  onProgress?.({ stage: "reading", msg: "Se citește textul…", pct: 25 });

  // PAS 1: Încearcă PDF.js (text vector)
  let text = "";
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    text += content.items.map(i => i.str).join(" ") + " ";
  }
  text = text.trim();

  // Dacă găsim text suficient, folosim
  const wordCount = text.split(/\s+/).filter(w => w.length > 1).length;
  if (wordCount >= 5) {
    onProgress?.({ stage: "done", msg: "Text extras din PDF", pct: 100 });
    return { text, method: "pdfjs" };
  }

  // PAS 2: PDF fără text - folosește OCR
  onProgress?.({ stage: "ocr-init", msg: "PDF fără text - inițiez OCR…", pct: 35 });

  // Randează prima pagină la rezoluție mare
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 2.5 });
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvasContext: ctx, viewport }).promise;

  onProgress?.({ stage: "ocr-running", msg: "Recunoaștere text în desen…", pct: 50 });

  const Tesseract = await loadTesseract();
  const recognizeFn = Tesseract.recognize || (Tesseract.default && Tesseract.default.recognize);
  if (typeof recognizeFn !== "function") {
    throw new Error("Tesseract.recognize indisponibil");
  }
  const result = await recognizeFn(canvas, "eng", {
    logger: m => {
      if (m.status === "recognizing text") {
        onProgress?.({ stage: "ocr-running", msg: `OCR: ${Math.round(m.progress * 100)}%…`, pct: 50 + Math.round(m.progress * 45) });
      }
    },
  });

  onProgress?.({ stage: "done", msg: "OCR finalizat", pct: 100 });
  return { text: result.data.text, method: "ocr" };
}

// ─── EXTRAGERE CU AI VISION (Claude prin backend Vercel) ─────────────────────
// Trimite PDF-ul rendat ca imagine la /api/extract-drawing și primește JSON structurat
async function extractWithAI(file, onProgress) {
  onProgress?.({ stage: "loading", msg: "Se pregătește desenul…", pct: 5 });

  // Randează PDF-ul ca imagine PNG la rezoluție bună
  const pdfjsLib = await loadPdfJs();
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;

  onProgress?.({ stage: "rendering", msg: "Conversie PDF → imagine…", pct: 20 });
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 2.0 });
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  // Fundal alb pentru desen
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;

  // Comprimă imaginea la JPEG pentru transfer mai rapid (sau PNG cu calitate)
  const imageBase64 = canvas.toDataURL("image/png");
  // Verifică mărimea - dacă e prea mare, refacem cu scale mai mic
  const sizeMB = (imageBase64.length * 0.75) / (1024 * 1024);
  let finalBase64 = imageBase64;
  if (sizeMB > 4) {
    onProgress?.({ stage: "rendering", msg: "Optimizare imagine…", pct: 30 });
    const viewport2 = page.getViewport({ scale: 1.4 });
    canvas.width = viewport2.width;
    canvas.height = viewport2.height;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: viewport2 }).promise;
    finalBase64 = canvas.toDataURL("image/png");
  }

  onProgress?.({ stage: "ai", msg: "Analiză AI desen tehnic…", pct: 50 });

  // Apel către funcția serverless Vercel
  const response = await fetch("/api/extract-drawing", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      imageBase64: finalBase64,
      model: "claude-haiku-4-5",
    }),
  });

  onProgress?.({ stage: "ai", msg: "Se procesează răspunsul…", pct: 85 });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || `Eroare server: ${response.status}`);
  }

  const data = await response.json();
  if (!data.success) {
    throw new Error(data.error || "Răspuns invalid de la AI");
  }

  onProgress?.({ stage: "done", msg: `AI a finalizat (${data.meta?.durationMs}ms)`, pct: 100 });

  // Convertește formatul AI în formatul intern al aplicației
  const ai = data.extracted;
  const result = {
    dimensiuni: [],
    filete: ai.filete || [],
    material: ai.material || null,
    cantitate: ai.cantitate || null,
    scara: ai.scara || null,
    denumire: ai.denumire || null,
    nrDesen: ai.nrDesen || null,
    toleranteStranse: ai.tolerantaStransa || false,
    aiData: ai, // păstrăm și formatul AI complet pentru clasificare directă
    meta: data.meta,
    raw: JSON.stringify(ai, null, 2),
  };

  // Adaugă diametrele cu tag "diam"
  (ai.diametre || []).forEach(d => {
    result.dimensiuni.push({ valoare: d.valoare, tip: "diam", toleranta: d.toleranta, rol: d.rol });
  });
  // Adaugă lineare
  (ai.lineare || []).forEach(l => {
    result.dimensiuni.push({ valoare: l.valoare, tip: "linear", toleranta: null, rol: l.rol });
  });

  return result;
}



// Parse text extras → date structurate
// ─── DXF: citire directă a desenului ─────────────────────────────────────────
// Desenele Dibalex sunt exporturi Creo cu textul vectorizat, deci PDF-ul nu dă
// niciun caracter și e nevoie de AI Vision. DXF-ul, în schimb, păstrează textul
// ca entități TEXT/MTEXT — material, tratament, rugozitate, clasa de toleranțe,
// filete, ajustaje și toleranțele pe cote ies exact, gratis și determinist.
// Verificat pe 5.340 de desene din arhiva Dibalex.
function curataTextDXF(t) {
  return String(t)
    .replace(/\{\\Fgdt;n\}/g, "Ø")      // simbol diametru
    .replace(/\{\\Fgdt;`\}/g, "±")      // simbol plus-minus
    .replace(/\{\\Fgdt;~\}/g, "°")
    .replace(/\\C\d+;/g, "")            // culoare
    .replace(/\\H[\d.]+x?;/g, "")       // înălțime text
    .replace(/\\P/g, " ")
    .replace(/%%d/g, "°").replace(/%%c/g, "Ø").replace(/%%p/g, "±")
    .replace(/\\S([^^]*)\^([^;]*);/g, "[$1/$2]")  // stivă de toleranțe
    .replace(/\\[A-Za-z][^;]*;/g, "")
    .trim();
}

function parseDXF(text) {
  const L = String(text).split("\n").map(s => s.trim());
  const texte = [];
  for (let i = 0; i < L.length - 1; i++) {
    if (L[i] !== "0") continue;
    if (!["TEXT", "MTEXT", "ATTRIB"].includes(L[i + 1])) continue;
    let j = i + 2;
    while (j < L.length - 1 && L[j] !== "0") {
      if ((L[j] === "1" || L[j] === "3") && L[j + 1]) texte.push(L[j + 1]);
      j++;
    }
    i = j - 1;
  }
  const c = texte.map(curataTextDXF).filter(Boolean);
  const raw = c.join(" | ");
  const out = { raw, texte: c, sursa: "dxf" };

  // material: codul apare ca atare în cartuș (St.37, C45, Wst.1.2379, 1.1730…)
  out.material = c.find(x => /^(St\.?\s?\d+|C45|Wst\.|1\.\d{4}|AlMg|AlSi|RVS|Inox|S235|S355|42Cr|16Mn|11SMn)/i.test(x)) || null;
  // tratament: textul brut e dat lui matchTratamente, care are deja aliasurile
  out.tratament = c.find(x => /oxidiz|verzink|zwart|harden|gehärt|strahl|vernickel|elox|lackier|brüni|phosphat|nitri/i.test(x)) || null;

  const rug = c.filter(x => /^(0\.4|0\.8|1\.6|3\.2|6\.3|12\.5)$/.test(x));
  out.ra = rug[0] || null;                       // prima = rugozitatea generală din cartuș
  out.raLocale = [...new Set(rug.slice(1))];

  const mTol = raw.match(/2768-?\s*([a-zA-Z]{1,2})/);
  out.tolClasa = mTol ? mTol[1][0].toLowerCase() : null;   // "mK" → "m"

  // filete: M8, M10x1.5, cu multiplicator (4x)
  const filete = {};
  for (const x of c) {
    const rx = /\bM\s?(\d{1,2})(?:[x×][\d.]+)?\s*(?:\((\d+)\s*x\)|)/g;
    let m;
    while ((m = rx.exec(x)) !== null) {
      const tip = "M" + m[1];
      filete[tip] = (filete[tip] || 0) + (parseInt(m[2], 10) || 1);
    }
  }
  out.filete = Object.entries(filete).map(([tip, nr]) => ({ tip, nr }));
  out.nrFilete = out.filete.reduce((s, f) => s + f.nr, 0);

  // ajustaje ISO: 110 [+0.035/0] H7
  const aj = new Set();
  for (const x of c) {
    const rx = /[\d.]+\s*\[[^\]]*\]\s*([A-Zjsk]{1,2}\d{1,2})\b/g;
    let m; while ((m = rx.exec(x)) !== null) aj.add(m[1]);
  }
  out.ajustaje = [...aj];

  // toleranțe pe cote: ±0.2 sau [+0.035/0]
  const tol = [];
  for (const x of c) {
    let m;
    const r1 = /±\s*([\d.]+)/g;
    while ((m = r1.exec(x)) !== null) tol.push(parseFloat(m[1]));
    const r2 = /\[\s*\+?([\d.]+)\s*\/\s*-?\s*([\d.]+)\s*\]/g;
    while ((m = r2.exec(x)) !== null) tol.push(Math.max(parseFloat(m[1]), parseFloat(m[2])));
  }
  out.nrCoteTolerate = tol.length;
  out.tolMin = tol.length ? Math.min(...tol.filter(v => v > 0)) : null;

  let tes = 0;
  for (const x of c) {
    const rx = /[\d.]+\s*[x×]\s*45°\s*(?:\((\d+)\s*x\)|)/g;
    let m; while ((m = rx.exec(x)) !== null) tes += parseInt(m[1], 10) || 1;
  }
  out.tesituri = tes;
  out.nrDesen = (c.find(x => /^\d{4,6}$/.test(x)) || null);
  return out;
}

// ─── STEP: geometria reală a piesei ──────────────────────────────────────────
// STEP e text, deci numărul de fețe și tipurile de suprafețe se numără direct.
// Numărul de fețe (ADVANCED_FACE) e cel mai bun indicator de complexitate găsit
// pe 4.533 de modele: mediana 32, p90 85.
// Gabaritul se ia din CARTESIAN_POINT, dar TĂIAT la percentile — unele fișiere
// conțin puncte parazite care altfel umflă cutia de sute de ori.
function parseSTEP(text) {
  const s = String(text).replace(/\r?\n/g, "");
  const nr = (k) => (s.match(new RegExp(k + "\\s*\\(", "g")) || []).length;
  const out = {
    sursa: "step",
    fete:    nr("ADVANCED_FACE"),
    cil:     nr("CYLINDRICAL_SURFACE"),
    con:     nr("CONICAL_SURFACE"),
    tor:     nr("TOROIDAL_SURFACE"),
    spline:  nr("B_SPLINE_SURFACE"),
    plan:    nr("PLANE"),
    muchii:  nr("EDGE_CURVE"),
  };
  // Gabaritul se ia DOAR din vârfurile solidului (VERTEX_POINT), nu din toate
  // punctele. Un STEP conține și origini de sisteme de coordonate și geometrie
  // de construcție, uneori la mii de mm de piesă: luate în calcul, dădeau
  // 10.723 mm pentru o piesă de 25 mm. Vârfurile aparțin corpului, deci sunt
  // exacte. Dacă nu există, se cade înapoi pe toate punctele, tăiate la 2%.
  const pct = new Map();
  let m;
  const rxDef = /#(\d+)\s*=\s*CARTESIAN_POINT\s*\(\s*'[^']*'\s*,\s*\(\s*(-?[\d.eE+]+)\s*,\s*(-?[\d.eE+]+)\s*,\s*(-?[\d.eE+]+)\s*\)/g;
  while ((m = rxDef.exec(s)) !== null) {
    const a = parseFloat(m[2]), b = parseFloat(m[3]), d = parseFloat(m[4]);
    if (Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(d)) pct.set(m[1], [a, b, d]);
  }
  const vids = new Set();
  const rxV = /VERTEX_POINT\s*\(\s*'[^']*'\s*,\s*#(\d+)\s*\)/g;
  while ((m = rxV.exec(s)) !== null) vids.add(m[1]);

  let P = [...vids].map(id => pct.get(id)).filter(Boolean);
  let taiere = 0;
  if (P.length < 6) { P = [...pct.values()]; taiere = 0.02; }   // fallback
  out.nVarfuri = vids.size;
  out.nPuncte = pct.size;

  // Pe o piesă cilindrică vârfurile stau doar pe cusătură, deci cutia iese
  // subdimensionată cu până la √2 (Ø30 citit ca 21.2). Se adaugă și punctele
  // extreme ale cercurilor: pentru un cerc de rază R cu axa u, extinderea pe
  // axa i este R·√(1−uᵢ²).
  if (taiere === 0) {
    const dirs = new Map(), axes = new Map();
    const rxD = /#(\d+)\s*=\s*DIRECTION\s*\(\s*'[^']*'\s*,\s*\(\s*(-?[\d.eE+]+)\s*,\s*(-?[\d.eE+]+)\s*,\s*(-?[\d.eE+]+)\s*\)/g;
    while ((m = rxD.exec(s)) !== null) dirs.set(m[1], [parseFloat(m[2]), parseFloat(m[3]), parseFloat(m[4])]);
    const rxA = /#(\d+)\s*=\s*AXIS2_PLACEMENT_3D\s*\(\s*'[^']*'\s*,\s*#(\d+)\s*,\s*#(\d+)/g;
    while ((m = rxA.exec(s)) !== null) axes.set(m[1], [m[2], m[3]]);
    const rxC = /#\d+\s*=\s*CIRCLE\s*\(\s*'[^']*'\s*,\s*#(\d+)\s*,\s*([\d.eE+]+)/g;
    while ((m = rxC.exec(s)) !== null) {
      const R = parseFloat(m[2]); const a = axes.get(m[1]);
      if (!a || !Number.isFinite(R) || R <= 0) continue;
      const c = pct.get(a[0]); let u = dirs.get(a[1]);
      if (!c || !u) continue;
      const nrm = Math.hypot(u[0], u[1], u[2]) || 1;
      u = [u[0] / nrm, u[1] / nrm, u[2] / nrm];
      const e = u.map(v => R * Math.sqrt(Math.max(0, 1 - v * v)));
      P.push([c[0] - e[0], c[1] - e[1], c[2] - e[2]]);
      P.push([c[0] + e[0], c[1] + e[1], c[2] + e[2]]);
      if (R > (out.razaMax || 0)) out.razaMax = R;
    }
  }

  if (P.length >= 4) {
    const span = (k) => {
      const t = P.map(p => p[k]).sort((a, b) => a - b);
      const q = Math.max(0, Math.floor(t.length * taiere));
      return t[t.length - 1 - q] - t[q];
    };
    const bb = [span(0), span(1), span(2)].map(v => Math.round(v * 100) / 100).sort((p, q) => q - p);
    if (bb[0] > 0.1) {
      out.bbox = bb;
      out.volBrutCM3 = Math.round(bb[0] * bb[1] * bb[2] / 1000 * 10) / 10;
      // Piesă de revoluție: două cote egale (diametrul) + a treia (lungimea).
      // Care două sunt egale depinde de formă: la un ax (44×35×35) sunt ultimele
      // două, la un disc (30×30×8) primele două. Se verifică ambele variante.
      // Două cote egale nu sunt de ajuns: un bloc de 140×135×80 le are și el.
      // Testul decisiv e fizic — o piesă strunjită are un CERC exterior cu raza
      // egală cu jumătate din diametru. Un bloc cu alezaje are cercuri mult mai
      // mici decât gabaritul.
      const eg = (p, q) => Math.max(p, q) > 0 && Math.abs(p - q) / Math.max(p, q) < 0.06;
      const cilindric = out.cil >= 2 && out.cil >= out.plan * 0.35;
      const conturRotund = (d) => out.razaMax > 0 && Math.abs(out.razaMax * 2 - d) / d < 0.05;
      if (cilindric && eg(bb[1], bb[2]) && conturRotund((bb[1] + bb[2]) / 2)) {
        out.rotativa = true; out.dia = (bb[1] + bb[2]) / 2; out.lung = bb[0];   // ax
      } else if (cilindric && eg(bb[0], bb[1]) && conturRotund((bb[0] + bb[1]) / 2)) {
        out.rotativa = true; out.dia = (bb[0] + bb[1]) / 2; out.lung = bb[2];   // disc / bucșă
      } else {
        out.rotativa = false;
      }
    }
  }
  return out;
}

// Complexitatea derivată din numărul de fețe (calibrat pe arhiva Dibalex)
function complexDinFete(nf) {
  if (!nf || nf <= 0) return null;
  if (nf <= 15) return "simplu";
  if (nf <= 45) return "mediu";
  if (nf <= 100) return "complex";
  return "expert";
}

// ─── Suprascrie estimările cu faptele citite din DXF / STEP ──────────────────
// Ce vine din PDF e ghicit de AI; ce vine din DXF și STEP e citit. Deci câștigă
// CAD-ul, cu încredere mare, și se marchează sursa ca să se vadă în interfață.
function aplicaCAD(reper, dxf, step, materiale, categorii) {
  const r = { ...reper };
  const conf = { ...(r._conf || {}) };
  const surse = [];

  if (dxf) {
    surse.push("DXF");
    if (dxf.material) {
      const hit = matchMaterial(dxf.material, materiale);
      if (hit) { r.matId = hit.mat.id; conf.matId = 0.96; }
    }
    const trat = matchTratamente(dxf.raw);
    if (trat.length) { r.tratamente = trat; conf.tratamente = 0.95; }
    if (dxf.ra) { r.ra = dxf.ra; conf.ra = 0.96; }
    if (dxf.tolClasa && ["f","m","c","v"].includes(dxf.tolClasa)) {
      r.tolClasa = dxf.tolClasa; conf.tolClasa = 0.96;
    }
    if (dxf.nrFilete > 0) {
      r.nrGauri = dxf.nrFilete;
      const top = [...dxf.filete].sort((a, b) => b.nr - a.nr)[0];
      if (top) r.filetGauri = top.tip;
      conf.nrGauri = 0.94; conf.filetGauri = 0.94;
    }
    if (dxf.ajustaje && dxf.ajustaje.length) { r.aleazjPrecis = true; conf.aleazjPrecis = 0.95; }
    if (dxf.tolMin != null && dxf.tolMin <= 0.05) { r.tolerantaStr = true; conf.tolerantaStr = 0.92; }
    r._dxf = {
      nrCoteTolerate: dxf.nrCoteTolerate, tolMin: dxf.tolMin,
      ajustaje: dxf.ajustaje, tesituri: dxf.tesituri, raLocale: dxf.raLocale,
    };
  }

  if (step) {
    surse.push("STEP");
    const cx = complexDinFete(step.fete);
    if (cx) { r.complexId = cx; conf.complexId = 0.85; }
    if (step.bbox) {
      const [a, b, c] = step.bbox;
      if (step.rotativa && step.dia > 0) {
        const cil = categorii.find(x => ["strung","strungCNC"].includes(x.tip));
        if (cil && !["strung","strungCNC","combo"].includes((categorii.find(y=>y.id===r.catId)||{}).tip)) {
          r.catId = cil.id; conf.catId = 0.80;
        }
        r.dBrut = Math.round(step.dia * 10) / 10;
        r.lBrut = Math.round(step.lung * 10) / 10;
        conf.dBrut = conf.lBrut = 0.95;
      } else {
        r.L = a; r.l = b; r.h = c;
        conf.L = conf.l = conf.h = 0.95;
      }
    }
    r._step = {
      fete: step.fete, cil: step.cil, tor: step.tor, con: step.con,
      spline: step.spline, muchii: step.muchii, bbox: step.bbox, rotativa: step.rotativa,
    };
  }

  r._conf = conf;
  r._surseCAD = surse;
  return r;
}

function parseDrawingText(text) {
  const result = {
    dimensiuni: [],           // {valoare, toleranta, tip: "diam"|"linear"}
    filete: [],               // {tip:"M10", nr:4}
    material: null,
    cantitate: null,
    scara: null,
    denumire: null,
    nrDesen: null,
    toleranteStranse: false,
    raw: text,
  };

  // Curăță textul
  const clean = text.replace(/\s+/g, " ").trim();
  const upper = clean.toUpperCase();

  // 1. DIAMETRE (Ø80, ø40, $40, diam40 etc)
  const diamPattern = /(?:Ø|⌀|\$|D|DIA|DIAM)\s*(\d{1,3}(?:[.,]\d{1,3})?)\s*(?:([+-]?\d+\.?\d*)\s*\/?\s*([+-]?\d+\.?\d*)?)?\s*(H[0-9]+|h[0-9]+|F[0-9]+|f[0-9]+)?/gi;
  let m;
  while ((m = diamPattern.exec(clean)) !== null) {
    const val = parseFloat(m[1].replace(",", "."));
    if (val > 1 && val < 1000) {
      result.dimensiuni.push({
        valoare: val,
        tip: "diam",
        toleranta: m[4] || (m[2] ? `${m[2]}/${m[3]||0}` : null),
      });
    }
  }

  // Caut și pattern alternativ: "$40 +0.025 H7"
  const altDiam = /\$?(\d{2,3})\s*\+\s*([\d.]+)\s*\/\s*([\d.]+)?\s*(H\d+|h\d+)/gi;
  while ((m = altDiam.exec(clean)) !== null) {
    const val = parseFloat(m[1]);
    if (val > 1 && val < 1000 && !result.dimensiuni.some(d => d.valoare === val)) {
      result.dimensiuni.push({ valoare: val, tip: "diam", toleranta: m[4] });
    }
  }

  // 2. FILETE (M5, M6, M8, M10, M12 cu opțional număr "4x" sau "(4x)" sau "M10 4x")
  const filetPattern = /(?:(\d+)\s*[xX×]\s*)?M\s*(5|6|8|10|12|14|16|18|20)(?:\s*[xX×]\s*(\d+))?\s*(?:\(?\s*(\d+)\s*[xX×]\s*\)?)?/gi;
  while ((m = filetPattern.exec(clean)) !== null) {
    const tip = `M${m[2]}`;
    const nr = parseInt(m[1] || m[4] || "1");
    // Combină dacă deja există
    const existing = result.filete.find(f => f.tip === tip);
    if (existing) {
      existing.nr = Math.max(existing.nr, nr);
    } else {
      result.filete.push({ tip, nr });
    }
  }

  // 3. MATERIAL - căutăm pattern-uri comune
  const materialPatterns = [
    { regex: /\bSt\s*37\b|\bS235\b|\bOL\s*37\b/i,         match: "Oțel S235 / OL37" },
    { regex: /\bC45\b|\bOLC\s*45\b/i,                       match: "Oțel C45 / OLC45" },
    { regex: /\b42CrMo4?\b|\b42\s*CR\s*MO\b/i,             match: "Oțel aliat 42CrMo4" },
    { regex: /\bAl\s*6061\b|\b6061\b|\bAlMg\b/i,           match: "Aluminiu 6061" },
    { regex: /\bAl\s*7075\b|\b7075\b/i,                     match: "Aluminiu 7075" },
    { regex: /\binox\s*304\b|\b1\.4301\b|\bAISI\s*304\b/i,  match: "Inox 304" },
    { regex: /\binox\s*316\b|\b1\.4404\b|\bAISI\s*316\b/i,  match: "Inox 316L" },
    { regex: /\bPOM\b|\bDelrin\b/i,                          match: "POM (Delrin)" },
    { regex: /\bPA6\b|\bNylon\b/i,                           match: "PA6 (Nylon)" },
    { regex: /\bPEEK\b/i,                                    match: "PEEK" },
  ];
  for (const mp of materialPatterns) {
    if (mp.regex.test(clean)) { result.material = mp.match; break; }
  }

  // 4. TOLERANȚE STRÂNSE (H7, h6, H6, h5)
  if (/\b[Hh][567]\b/.test(clean) || /\b±\s*0\.0[0-3]/.test(clean) || /\+0\.0[0-3]/.test(clean)) {
    result.toleranteStranse = true;
  }

  // 5. CANTITATE
  // RO/EN: "Buc 2", "Cant 2", "Qty 2", "Pieces 2"
  // NL/DE: "Aantal 2", "Stück 2", "Anzahl 2"
  const cantPatterns = [
    /(?:aantal|stück|anzahl|cantitate|qty|quantity|pieces|buc)[:\s]+(\d{1,4})/i,
  ];
  for (const cp of cantPatterns) {
    const cm = clean.match(cp);
    if (cm) { result.cantitate = parseInt(cm[1]); break; }
  }

  // 6. SCARĂ (1:1, 1:2, 2:1)
  const scaraMatch = clean.match(/(?:scale|scara|schaal|massstab)[:\s]*(\d+\s*:\s*\d+)/i);
  if (scaraMatch) result.scara = scaraMatch[1].replace(/\s/g, "");

  // 7. DENUMIRE PIESĂ (după "Benaming", "Denumire", "Name", "Bezeichnung")
  const denumireMatch = clean.match(/(?:benaming|denumire|name|bezeichnung)[:\s]*([A-ZĂÎÂȘȚ][A-Za-zĂÎÂȘȚăîâșț0-9\s\-]{2,30})/i);
  if (denumireMatch) result.denumire = denumireMatch[1].trim();

  // 8. NR DESEN (RA-001-02, etc)
  const nrDesMatch = clean.match(/([A-Z]{1,3}[-_]\d{3,5}[-_]?\d*)/);
  if (nrDesMatch) result.nrDesen = nrDesMatch[1];

  // Sortează dimensiunile descrescător
  result.dimensiuni.sort((a, b) => b.valoare - a.valoare);

  return result;
}

// Helper: aplică datele extrase peste form
// ─── AUTO-CLASIFICARE PIESĂ pe baza datelor extrase ──────────────────────────
// Returnează: { catId, complexId, dBrut, lBrut, L, l, h, procIndep, nrGauri, filetGauri,
//              aleazjPrecis, tolerantaStr, matId, qty, numePiesa, confidence: {field: 0-1} }
// ─── POTRIVIRE MATERIAL după nume sau alias (EN / DIN / AISI / RO) ───────────
// Ex: "1.4301", "St 37 K", "AISI 4140", "X5CrNi18-10" → materialul corect
// Returnează { mat, scor } sau null
// ─── POTRIVIRE TRATAMENTE din text liber (cartuș desen) ─────────────────────
// Ex: "ZWARTEN" → brunare | "verzinkt" → zincare | "gehärtet 58 HRC" → călire
function matchTratamente(text) {
  if (!text) return [];
  const t = String(text).toLowerCase();
  const gasite = [];
  for (const tr of TRATAMENTE_DEF) {
    const chei = [tr.name, ...(tr.alias || "").split(",")]
      .map(x => x.trim().toLowerCase()).filter(x => x.length >= 4);
    if (chei.some(k => t.includes(k))) gasite.push(tr.id);
  }
  return gasite;
}

function matchMaterial(text, materiale) {
  if (!text) return null;
  const t = String(text).toLowerCase().replace(/\s+/g, " ").trim();

  // 1. Potrivire exactă pe nume
  let mat = materiale.find(m => m.name.toLowerCase() === t);
  if (mat) return { mat, scor: 0.97 };

  // 2. Numele materialului e conținut în text (sau invers)
  mat = materiale.find(m => {
    const n = m.name.toLowerCase();
    return t.includes(n) || n.includes(t);
  });
  if (mat) return { mat, scor: 0.92 };

  // 3. Potrivire pe aliasuri (separate prin virgulă, ca "AISI 4140" să rămână întreg)
  //    Numerele DIN (1.4301) și codurile (42CrMo4) sunt foarte distinctive.
  //    Câștigă aliasul cel mai lung care se potrivește — cel mai specific.
  const tNorm = t.replace(/[\s.\-_]/g, "");
  let best = null, bestLen = 0;
  for (const m of materiale) {
    const aliases = (m.alias || "").toLowerCase().split(",").map(a => a.trim()).filter(Boolean);
    for (const a of aliases) {
      const aNorm = a.replace(/[\s.\-_]/g, "");
      if (aNorm.length < 3) continue;
      if (tNorm.includes(aNorm) && aNorm.length > bestLen) {
        best = m; bestLen = aNorm.length;
      }
    }
  }
  if (best) return { mat: best, scor: 0.88 };

  // 4. Potrivire pe grupă (ultimă instanță — alege primul din grupă)
  const grupe = [
    { rx: /alumin|alu\b|almg|alsi|alzn/, g: "Aluminiu" },
    { rx: /inox|stainless|edelstahl|rostfrei|crni/, g: "Inox" },
    { rx: /o[țt]el|steel|stahl|staal|acier/, g: "Oțel" },
    { rx: /alam[ăa]|brass|messing|bronz|cupru|copper|kupfer|titan/, g: "Neferoase" },
    { rx: /plastic|kunststoff|pom|pa\d|pvc|pe-?hd|ptfe|peek/, g: "Plastic" },
  ];
  for (const gr of grupe) {
    if (gr.rx.test(t)) {
      const m = materiale.find(x => x.grupa === gr.g);
      if (m) return { mat: m, scor: 0.55 };
    }
  }

  return null;
}

function autoClassifyPiece(extracted, materiale, categorii, fileName) {
  const conf = {}; // încredere pe fiecare câmp
  const result = {
    catId: 1, complexId: "mediu",
    dBrut: 0, lBrut: 0, L: 0, l: 0, h: 0,
    procIndep: 35,
    nrGauri: 0, filetGauri: "M8",
    aleazjPrecis: false, tolerantaStr: false, tolClasa: "m", ra: "3.2", tratamente: [],
    matId: 1, qty: 1, numePiesa: "",
    confidence: conf,
  };

  const diametre = extracted.dimensiuni.filter(d => d.tip === "diam").map(d => d.valoare);
  const liniare  = extracted.dimensiuni.filter(d => d.tip !== "diam").map(d => d.valoare);
  const arediam  = diametre.length > 0;
  const arelin   = liniare.length > 0;
  const aredata  = arediam || arelin || extracted.material || extracted.filete.length > 0;
  const nrGauriTotale = extracted.filete.reduce((s, f) => s + f.nr, 0);
  const hasAlezPrec = extracted.dimensiuni.some(d => d.toleranta && /[Hh][67]/.test(d.toleranta));

  // ─── DETERMINĂ CATEGORIA ──────────────────────────────────────────────────
  if (arediam && diametre.length >= 1) {
    if (nrGauriTotale > 0 || hasAlezPrec) {
      result.catId = 6; conf.catId = 0.85;  // Combinate
    } else if (diametre.length >= 3 || hasAlezPrec) {
      result.catId = 2; conf.catId = 0.75;  // Strunjit complex
    } else {
      result.catId = 1; conf.catId = 0.80;  // Strunjit simplu
    }
  } else if (arelin) {
    // Fără diametre dar cu cote lineare → frezată
    if (nrGauriTotale > 4 || hasAlezPrec) {
      result.catId = 4; conf.catId = 0.65;  // Carcase
    } else {
      result.catId = 3; conf.catId = 0.65;  // Plăci
    }
  } else {
    // ZERO date extrase - alegem o categorie SIMPLĂ și marcăm cu încredere foarte mică
    // Folosim hash din numele fișierului ca să avem variabilitate
    const seed = (fileName || "").split("").reduce((s,c) => s + c.charCodeAt(0), 0);
    result.catId = [1, 3, 6][seed % 3]; // alternează între strunjit, frezat, combinat
    conf.catId = 0.10; // FOARTE INCERT
  }

  const cat = categorii.find(c => c.id === result.catId);
  const isCilindric = cat && ["strung","strungCNC","combo"].includes(cat.tip);

  // ─── DIMENSIUNI ──────────────────────────────────────────────────────────
  if (isCilindric) {
    if (arediam) {
      const maxDiam = Math.max(...diametre);
      result.dBrut = Math.ceil((maxDiam + 10) / 5) * 5;
      conf.dBrut = 0.90;
      // Lungime: dacă avem cote lineare, ia cea mai mare
      if (arelin) {
        result.lBrut = Math.max(...liniare);
        conf.lBrut = 0.70;
      } else {
        result.lBrut = Math.max(40, Math.round(maxDiam * 0.7));
        conf.lBrut = 0.35;
      }
    } else if (arelin) {
      // Cilindric dar fără diametre extrase: deducem din lineare
      const sorted = [...liniare].sort((a,b) => b-a);
      result.dBrut = sorted[0] || 50;
      result.lBrut = sorted[1] || sorted[0]*0.7 || 40;
      conf.dBrut = 0.30; conf.lBrut = 0.30;
    } else {
      // ZERO date: variabilitate per nume fișier
      const seed = (fileName || "").split("").reduce((s,c) => s + c.charCodeAt(0), 0);
      const dims = [
        { d: 40, l: 35 }, { d: 50, l: 45 }, { d: 60, l: 50 },
        { d: 80, l: 60 }, { d: 100, l: 80 }, { d: 90, l: 65 },
      ];
      const pick = dims[seed % dims.length];
      result.dBrut = pick.d; result.lBrut = pick.l;
      conf.dBrut = 0.10; conf.lBrut = 0.10;
    }
  } else {
    // FREZAT
    if (arelin && liniare.length >= 3) {
      const sorted = [...liniare].sort((a,b) => b-a);
      [result.L, result.l, result.h] = sorted.slice(0, 3);
      conf.L = conf.l = conf.h = 0.60;
    } else if (arelin && liniare.length > 0) {
      const sorted = [...liniare].sort((a,b) => b-a);
      result.L = sorted[0]; result.l = sorted[1] || sorted[0]*0.6; result.h = sorted[2] || sorted[0]*0.3;
      conf.L = 0.55; conf.l = 0.40; conf.h = 0.30;
    } else {
      // ZERO date: variabilitate per nume fișier
      const seed = (fileName || "").split("").reduce((s,c) => s + c.charCodeAt(0), 0);
      const dims = [
        { L: 80, l: 60, h: 20 }, { L: 100, l: 80, h: 30 }, { L: 150, l: 100, h: 40 },
        { L: 200, l: 150, h: 50 }, { L: 120, l: 90, h: 25 }, { L: 90, l: 70, h: 35 },
      ];
      const pick = dims[seed % dims.length];
      result.L = pick.L; result.l = pick.l; result.h = pick.h;
      conf.L = conf.l = conf.h = 0.10;
    }
  }

  // ─── PROCENT ÎNDEPĂRTAT ───────────────────────────────────────────────────
  if (result.catId === 4) { result.procIndep = 55; conf.procIndep = aredata ? 0.55 : 0.20; }
  else if (result.catId === 5) { result.procIndep = 50; conf.procIndep = aredata ? 0.55 : 0.20; }
  else if (result.catId === 2) { result.procIndep = 40; conf.procIndep = aredata ? 0.60 : 0.20; }
  else if (result.catId === 6) { result.procIndep = 35; conf.procIndep = aredata ? 0.65 : 0.20; }
  else if (result.catId === 1) { result.procIndep = 30; conf.procIndep = aredata ? 0.60 : 0.20; }
  else { result.procIndep = 25; conf.procIndep = aredata ? 0.55 : 0.20; }

  // ─── MATERIAL ────────────────────────────────────────────────────────────
  // Caută întâi în materialul detectat, apoi în textul brut al desenului
  {
    const hit = matchMaterial(extracted.material, materiale)
             || matchMaterial(extracted.raw, materiale);
    if (hit) {
      result.matId = hit.mat.id;
      conf.matId = extracted.material ? hit.scor : hit.scor * 0.75;
    } else {
      // Material implicit: oțel (mai des întâlnit decât Al în atelierele CNC)
      const otel = materiale.find(m => /S235|OL37/.test(m.name));
      if (otel) result.matId = otel.id;
      conf.matId = 0.15;
    }
  }

  // ─── TRATAMENTE detectate în textul brut al desenului ────────────────────
  result.tratamente = matchTratamente(extracted.raw);
  if (result.tratamente.length > 0) conf.tratamente = 0.70;

  // ─── CANTITATE ────────────────────────────────────────────────────────────
  if (extracted.cantitate && extracted.cantitate > 0 && extracted.cantitate < 10000) {
    result.qty = extracted.cantitate; conf.qty = 0.90;
  } else { conf.qty = 0.20; }

  // ─── FILETE ──────────────────────────────────────────────────────────────
  if (extracted.filete.length > 0) {
    result.nrGauri = nrGauriTotale;
    const sorted = [...extracted.filete].sort((a,b) => b.nr - a.nr);
    if (sorted[0]) result.filetGauri = sorted[0].tip;
    conf.nrGauri = 0.85; conf.filetGauri = 0.85;
  }

  // ─── TOLERANȚE / ALEZAJ ──────────────────────────────────────────────────
  if (hasAlezPrec) { result.aleazjPrecis = true; conf.aleazjPrecis = 0.90; }
  else if (extracted.toleranteStranse) { result.tolerantaStr = true; conf.tolerantaStr = 0.75; }

  // ─── COMPLEXITATE ────────────────────────────────────────────────────────
  let scor = 0;
  if (nrGauriTotale > 0) scor += nrGauriTotale * 0.5;
  if (hasAlezPrec) scor += 2;
  if (extracted.toleranteStranse) scor += 1.5;
  if (diametre.length > 3) scor += 1;

  if (scor >= 6) { result.complexId = "complex"; conf.complexId = 0.70; }
  else if (scor >= 3) { result.complexId = "mediu"; conf.complexId = 0.65; }
  else { result.complexId = "simplu"; conf.complexId = aredata ? 0.65 : 0.30; }

  // ─── NUME PIESĂ ──────────────────────────────────────────────────────────
  if (extracted.denumire && extracted.nrDesen) {
    result.numePiesa = `${extracted.denumire} (${extracted.nrDesen})`;
    conf.numePiesa = 0.90;
  } else if (extracted.denumire) {
    result.numePiesa = extracted.denumire; conf.numePiesa = 0.85;
  } else if (extracted.nrDesen) {
    result.numePiesa = extracted.nrDesen; conf.numePiesa = 0.80;
  } else if (fileName) {
    // Folosește numele fișierului fără extensie
    result.numePiesa = fileName.replace(/\.pdf$/i, "").replace(/[_-]/g, " ");
    conf.numePiesa = 0.40;
  } else { conf.numePiesa = 0; }

  // Calculează încrederea generală
  const vals = Object.values(conf).filter(v => typeof v === "number");
  conf._overall = vals.length ? vals.reduce((a,b) => a+b, 0) / vals.length : 0;

  return result;
}

// ─── CONVERSIE DATE AI → CLASIFICARE PIESĂ (încredere ridicată) ──────────────
function aiDataToClassification(ai, materiale, categorii, fileName) {
  const conf = { _overall: 0.92 }; // încredere mare - AI a returnat date
  const result = {
    catId: 1, complexId: ai.complexitate || "mediu",
    dBrut: 0, lBrut: 0, L: 0, l: 0, h: 0,
    procIndep: ai.procIndepartat || 35,
    nrGauri: 0, filetGauri: "M8",
    aleazjPrecis: !!ai.alezajPrecis,
    tolClasa: ["f","m","c","v"].includes(ai.tolerantaGenerala) ? ai.tolerantaGenerala : "m",
    ra: ["6.3","3.2","1.6","0.8","0.4"].includes(String(ai.rugozitate)) ? String(ai.rugozitate) : "3.2",
    tratamente: matchTratamente([ai.tratament, ai.observatii].filter(Boolean).join(" ")),
    tolerantaStr: !!ai.tolerantaStransa,
    matId: 1, qty: ai.cantitate || 1,
    numePiesa: "",
    confidence: conf,
  };

  // CATEGORIA - din "categoria" AI sau dedusă din tipPiesa
  const catMap = {
    strunjit_simplu: 1, strunjit_complex: 2,
    placa_frezata: 3, carcasa_3d: 4,
    dispozitiv: 5, combinata: 6,
  };
  if (ai.categoria && catMap[ai.categoria]) {
    result.catId = catMap[ai.categoria];
    conf.catId = 0.92;
  } else if (ai.tipPiesa === "cilindric") {
    result.catId = (ai.filete?.length > 0 || ai.alezajPrecis) ? 6 : 1;
    conf.catId = 0.80;
  } else {
    result.catId = (ai.filete?.length > 4 || ai.alezajPrecis) ? 4 : 3;
    conf.catId = 0.75;
  }

  const cat = categorii.find(c => c.id === result.catId);
  const isCilindric = cat && ["strung","strungCNC","combo"].includes(cat.tip);

  // DIMENSIUNI - din AI direct
  if (isCilindric) {
    if (ai.barRecomandata?.diametru) {
      result.dBrut = ai.barRecomandata.diametru;
      result.lBrut = ai.barRecomandata.lungime || 50;
      conf.dBrut = conf.lBrut = 0.92;
    } else {
      // Folosește diametrul maxim
      const diam = (ai.diametre || []).map(d => d.valoare);
      if (diam.length > 0) {
        result.dBrut = Math.ceil((Math.max(...diam) + 10) / 5) * 5;
        conf.dBrut = 0.85;
      }
      // Lungime din lineare
      const lin = (ai.lineare || []).map(l => l.valoare);
      if (lin.length > 0) {
        const lungimePiesa = (ai.lineare || []).find(l => l.rol === "lungime_piesa");
        result.lBrut = lungimePiesa?.valoare || Math.max(...lin);
        conf.lBrut = 0.80;
      }
    }
  } else {
    // FREZAT - cele mai mari 3 lineare
    const lin = (ai.lineare || []).map(l => l.valoare).sort((a,b) => b-a);
    if (lin.length >= 3) {
      [result.L, result.l, result.h] = lin.slice(0, 3);
      conf.L = conf.l = conf.h = 0.85;
    } else if (lin.length > 0) {
      result.L = lin[0];
      result.l = lin[1] || Math.round(lin[0] * 0.6);
      result.h = lin[2] || Math.round(lin[0] * 0.3);
      conf.L = 0.80; conf.l = conf.h = 0.50;
    }
  }

  // MATERIAL — potrivire pe nume + aliasuri (EN/DIN/AISI)
  if (ai.material) {
    const hit = matchMaterial(ai.material, materiale);
    if (hit) { result.matId = hit.mat.id; conf.matId = hit.scor; }
    else { conf.matId = 0.40; }
  } else { conf.matId = 0.20; }

  // CANTITATE
  conf.qty = ai.cantitate ? 0.95 : 0.30;

  // FILETE
  if (ai.filete && ai.filete.length > 0) {
    result.nrGauri = ai.filete.reduce((s,f) => s + (f.nr || 1), 0);
    const sorted = [...ai.filete].sort((a,b) => (b.nr||1) - (a.nr||1));
    if (sorted[0]) result.filetGauri = sorted[0].tip;
    conf.nrGauri = conf.filetGauri = 0.92;
  }

  conf.aleazjPrecis = ai.alezajPrecis !== undefined ? 0.92 : 0.30;
  conf.tolerantaStr = ai.tolerantaStransa !== undefined ? 0.85 : 0.30;
  conf.complexId = ai.complexitate ? 0.85 : 0.40;
  conf.procIndep = ai.procIndepartat ? 0.80 : 0.40;

  // NUME PIESĂ
  if (ai.denumire && ai.nrDesen) {
    result.numePiesa = `${ai.denumire} (${ai.nrDesen})`;
    conf.numePiesa = 0.95;
  } else if (ai.denumire) {
    result.numePiesa = ai.denumire; conf.numePiesa = 0.92;
  } else if (ai.nrDesen) {
    result.numePiesa = ai.nrDesen; conf.numePiesa = 0.88;
  } else if (fileName) {
    result.numePiesa = fileName.replace(/\.pdf$/i, "").replace(/[_-]/g, " ");
    conf.numePiesa = 0.40;
  } else { conf.numePiesa = 0; }

  // Recalculează încrederea generală
  const vals = Object.values(conf).filter(v => typeof v === "number" && v > 0);
  if (vals.length > 1) {
    // exclude _overall din medie
    const valsNoOverall = vals.filter((_, i) => Object.keys(conf)[i] !== "_overall");
    conf._overall = valsNoOverall.length ? valsNoOverall.reduce((a,b) => a+b, 0) / valsNoOverall.length : 0.5;
  }

  return result;
}

function applyExtractedData(extracted, currentForm, materiale) {
  const f = { ...currentForm };

  // Dimensiunea cea mai mare este probabil bară brută (pentru piese cilindrice)
  // sau lungimea (pentru frezat)
  const diametre = extracted.dimensiuni.filter(d => d.tip === "diam").map(d => d.valoare);
  if (diametre.length > 0) {
    const maxDiam = Math.max(...diametre);
    // Adaugă +10mm la diametru pentru bară brută (Ø80 → bară Ø90)
    f.dBrut = Math.ceil((maxDiam + 10) / 5) * 5;
  }

  // Material
  if (extracted.material) {
    const mat = materiale.find(m => m.name === extracted.material);
    if (mat) f.matId = mat.id;
  }

  // Cantitate
  if (extracted.cantitate && extracted.cantitate > 0 && extracted.cantitate < 10000) {
    f.qty = extracted.cantitate;
  }

  // Filete - ia ce e mai frecvent
  if (extracted.filete.length > 0) {
    const totalFilete = extracted.filete.reduce((s, fil) => s + fil.nr, 0);
    f.nrGauri = totalFilete;
    // Filetul dominant
    const sorted = [...extracted.filete].sort((a, b) => b.nr - a.nr);
    if (sorted[0]) f.filetGauri = sorted[0].tip;
  }

  // Toleranțe strânse / alezaj precis
  if (extracted.toleranteStranse) {
    // Verifică dacă există un diametru cu H7/h7
    const hasPrec = extracted.dimensiuni.some(d => d.toleranta && /[Hh][67]/.test(d.toleranta));
    if (hasPrec) f.aleazjPrecis = true;
    else f.tolerantaStr = true;
  }

  // Denumire
  if (extracted.denumire && !f.numePiesa) {
    f.numePiesa = extracted.denumire + (extracted.nrDesen ? ` (${extracted.nrDesen})` : "");
  } else if (extracted.nrDesen && !f.numePiesa) {
    f.numePiesa = extracted.nrDesen;
  }

  return f;
}

// ─── OFERTARE — calculator automat v2 ────────────────────────────────────────
// LOGICĂ CORECTĂ:
//   - Material BRUT (bară Ø×L pentru strunjit, bloc L×l×h pentru frezat)
//   - Piesă FINALĂ (volum estimat din % material rămas)
//   - Volum ÎNDEPĂRTAT = brut - final (= ceea ce determină timpul)
//   - Timp prelucrare = vol_îndepărtat × timp/cm³ × MRR × complexitate + operații extra + setup
//   - Cost manoperă = timp × tarif
//   - Cost material = volum BRUT × densitate × preț (clientul plătește tot ce-ai cumpărat)
//   - Operații extra: găuri filetate (M6 = 2min, M8 = 2.5min, M10 = 3min, etc.)
//   - Toleranțe strânse (H7, h6) → ×1.3 timp prelucrare
//
// Pentru strunjire: viteza efectivă (cm³/min ÎNDEPĂRTAT):
//   Aluminiu: ~12 cm³/min | Oțel: ~5 cm³/min | Inox: ~3 cm³/min
// Pentru frezare:
//   Aluminiu: ~10 cm³/min | Oțel: ~3 cm³/min | Inox: ~2 cm³/min
// Aceste valori sunt aplicate prin MRR material (1.0=Al ref) și timpBaza categorie

function calcEstimare(f, categorii, materiale, tarife) {
  const cat = categorii.find(c => c.id === f.catId); if (!cat) return null;
  const mat = materiale.find(m => m.id === f.matId); if (!mat) return null;
  const cpl = COMPLEXITATI.find(c => c.id === f.complexId) || COMPLEXITATI[1];

  const qtyn = Math.max(1, Number(f.qty)||1);
  const procIndep = Math.max(0, Math.min(95, Number(f.procIndep)||30)) / 100; // % material îndepărtat

  // ─── VOLUME ──────────────────────────────────────────────────────────────
  let volBrutCM3 = 0;  // volum bară/bloc pornire
  let volFinCM3  = 0;  // volum piesă finită
  let volIndepCM3 = 0; // volum efectiv îndepărtat

  const isCilindric = ["strung","strungCNC","combo"].includes(cat.tip);

  const dBrutN = Number(f.dBrut)||0, lBrutN = Number(f.lBrut)||0;
  const Ln = Number(f.L)||0, ln = Number(f.l)||0, hn = Number(f.h)||0;

  if (isCilindric) {
    // Bară cilindrică: Ø_brut × L_brut
    volBrutCM3 = (Math.PI * (dBrutN/2)**2 * lBrutN) / 1000;
    volIndepCM3 = volBrutCM3 * procIndep;
    volFinCM3 = volBrutCM3 - volIndepCM3;
  } else {
    // Bloc paralelipipedic: L × l × h
    volBrutCM3 = (Ln * ln * hn) / 1000;
    volIndepCM3 = volBrutCM3 * procIndep;
    volFinCM3 = volBrutCM3 - volIndepCM3;
  }

  // ─── MASA BRUTĂ (clientul plătește materialul brut, nu finalul) ──────────
  const masaBrutKg = volBrutCM3 * mat.densitate / 1000;
  const masaFinKg  = volFinCM3 * mat.densitate / 1000;

  // ─── PLAN DE OPERAȚII ────────────────────────────────────────────────────
  // Timpul NU vine dintr-un singur coeficient, ci din operațiile care se execută
  // efectiv, fiecare pe mașina ei, cu tariful ei. Constantele sunt calibrate pe
  // două piese reale: STEUN (Ø90×65, S235) și o piesă de Ø350×123 din C45.
  const nrGauri    = Math.max(0, Number(f.nrGauri)||0);
  const filetGauri = f.filetGauri || "M8";

  // Factor de scară: rata de îndepărtare crește cu mărimea piesei.
  // Plafonul limitează cât de „scumpă pe cm³" poate deveni o piesă mică. La 2.5
  // se activa pentru jumătate din repere, iar modelul nu mai distingea deloc
  // mărimea sub ~500 cm³ brut (o piesă de 3 cm³ și una de 100 cm³ primeau
  // același factor). Calibrat pe 2.646 de repere Dibalex facturate 2021-2026.
  const VOL_REF = 150, EXP_SCARA = 0.55, CAP_MARIME = 4;
  const factorMarime = Math.min(CAP_MARIME, Math.max(0.05,
    Math.pow(VOL_REF / Math.max(1, volIndepCM3), EXP_SCARA)));

  // Clasa de toleranțe generale DIN ISO 2768-1
  const TOL_CLASE = { f: 1.25, m: 1.0, c: 0.92, v: 0.88 };
  const factorTolGen = TOL_CLASE[f.tolClasa || "m"] ?? 1.0;
  const factorToleranta = (f.tolerantaStr ? 1.30 : 1.0) * factorTolGen;

  // Așchiabilitatea materialului, atenuată (nici o operație nu scalează 1:1 cu MRR)
  const kMat = 0.5 + 0.5 * mat.mrr / 0.45;

  // Suprafața piesei (pentru timpul de finisare)
  const suprCM2 = isCilindric
    ? (Math.PI * dBrutN * lBrutN + 2 * Math.PI * (dBrutN/2)**2) / 100
    : 2 * (Ln*ln + Ln*hn + ln*hn) / 100;

  // Repartiția degroșării între strung și freză
  const cotaStrung = cat.tip === "combo" ? 0.85 : isCilindric ? 1 : 0;
  const cotaFreza  = 1 - cotaStrung;

  const RATA_TAIERE = 100;                                   // cm²/min, referință oțel
  const COTA_FINISATA = 0.20;                                // ce fracțiune din suprafață se finisează
  // MRR_FREZA calibrat pe 1.227 de timpi SIMULAȚI în PowerMill (suma traiectoriilor
  // din proiectele reale), nu dedus din preț: la 0.125 prețul ieșea corect, dar
  // timpul de mașină afișat era cu 64% peste simulare.
  const MRR_STRUNG = 0.036, MRR_FREZA = 0.080;               // min/cm³, referință Al
  // Timp neașchietor pe BUCATĂ: prindere, schimbări de sculă, debavurare, măsurare,
  // manipulare. În datele Dibalex iese ~24 min/buc și NU scade cu cantitatea (deci
  // nu e setup de lot). Aici intră doar partea care nu e deja în setup-ul categoriei.
  const T_FIX_BUC = 6;
  const RATA_FINIS = { "6.3":140, "3.2":90, "1.6":55, "0.8":30, "0.4":15 };
  const T_GAURA = { M5:0.9, M6:1.0, M8:1.3, M10:1.6, M12:2.0, M14:2.4, M16:2.9 };
  const raSel = f.ra || "3.2";

  const operatii = [];
  // Corecția venită din atelier: raportul median între timpul măsurat efectiv
  // și cel estimat, importat din aplicația de pontaj. 1 = nimic importat încă.
  // Aici e singurul loc unde datele reale intră în ofertare — restul rămâne
  // predicție din geometrie.
  const corectieTimp = Math.min(3, Math.max(0.4, Number(tarife?.corectieTimp) || 1));
  const adaugaOp = (nume, masina, timpBucBrut, setup, detaliu) => {
    const timpBuc = timpBucBrut * corectieTimp;
    if (timpBuc <= 0 && setup <= 0) return;
    operatii.push({ nume, masina, timpBuc, setup, detaliu,
      tarif: tarife[{ fierastrau:"debitare", strung:"strungCNC", freza:"frezare3", control:"control" }[masina]]
             ?? (masina === "control" ? 30 : masina === "fierastrau" ? 25 : 45) });
  };

  if (isCilindric && dBrutN > 0) {
    const arieCM2 = Math.PI * (dBrutN/2)**2 / 100;
    adaugaOp("Debitare bară", "fierastrau",
      arieCM2 / (RATA_TAIERE * mat.mrr / 0.45) + 0.8, 3,
      `Ø${dBrutN} · ${arieCM2.toFixed(0)} cm² secțiune`);
  }
  // ── TIMP DIN MODELUL 3D ───────────────────────────────────────────────────
  // Când există STEP, timpul nu se mai deduce din volumul îndepărtat (un procent
  // pe care nimeni nu-l știe la ofertare), ci din geometria efectivă. Calibrat pe
  // 1.875 de timpi SIMULAȚI în PowerMill: pe datele de test dă 0,96× și 49%
  // eroare mediană, față de 1,19× și 60% pentru formula pe volum.
  // Ponderile spun ceva despre meserie: numărul de suprafețe plane cântărește
  // de două ori mai mult decât volumul. Timpul vine din câte suprafețe trebuie
  // atinse, nu din cât material se dă jos.
  const st3d = f._step;
  const areSTEP = !!(st3d && st3d.bbox && st3d.fete > 0 && (st3d.plan > 0 || st3d.cil > 0));
  let timpModel3D = 0;
  if (areSTEP) {
    const [Lmax, , Hmin] = st3d.bbox;
    const Vbb = Math.max(0.05, Lmax * st3d.bbox[1] * Math.max(0.1, Hmin) / 1000);
    timpModel3D = 0.4573
      * Math.pow(Vbb, 0.3790)
      * Math.pow(1 + (st3d.plan || 0), 0.6705)
      * Math.pow(1 + (st3d.cil  || 0), 0.3087)
      * Math.pow(Math.max(1, Lmax), -0.2846)
      * Math.pow(Math.max(1, Lmax / Math.max(0.1, Hmin)), 0.0856)
      * (0.45 / mat.mrr)            // calibrat pe oțel; se scalează cu așchiabilitatea
      * factorToleranta * cpl.mult;
  }

  if (areSTEP) {
    // Timpul din PowerMill include degroșare, finisare ȘI găurire, deci aici e o
    // singură operație — altfel s-ar număra de două ori.
    adaugaOp("Prelucrare (din model 3D)", isCilindric ? "strung" : "freza",
      timpModel3D, cat.setup,
      `${st3d.plan||0} suprafețe plane · ${st3d.cil||0} cilindrice · ${st3d.fete} fețe`);
  } else {
  if (cotaStrung > 0) {
    adaugaOp("Strunjire degroșare", "strung",
      volIndepCM3 * cotaStrung * MRR_STRUNG * cat.complexitate * cpl.mult / mat.mrr * factorMarime * factorToleranta,
      cat.setup * (cotaFreza > 0 ? 0.55 : 1),
      `${(volIndepCM3*cotaStrung).toFixed(0)} cm³ îndepărtat`);
  }
  if (cotaFreza > 0) {
    adaugaOp("Frezare degroșare", "freza",
      volIndepCM3 * cotaFreza * MRR_FREZA * cat.complexitate * cpl.mult / mat.mrr * factorMarime * factorToleranta,
      cat.setup * (cotaStrung > 0 ? 0.45 : 1),
      `${(volIndepCM3*cotaFreza).toFixed(0)} cm³ îndepărtat`);
  }
  adaugaOp(`Finisare Ra ${raSel}`, isCilindric ? "strung" : "freza",
    suprCM2 * COTA_FINISATA / ((RATA_FINIS[raSel] ?? 90) * kMat) * factorTolGen, 2,
    `${(suprCM2*COTA_FINISATA).toFixed(0)} cm² suprafață funcțională`);
  if (nrGauri > 0) {
    adaugaOp(`Găurire + filetare ${nrGauri}× ${filetGauri}`, "freza",
      nrGauri * (T_GAURA[filetGauri] ?? 1.3) / kMat, 5, null);
  }
  }
  if (f.aleazjPrecis) {
    adaugaOp("Alezaj precis (H7/h7)", isCilindric ? "strung" : "freza", 4, 3, null);
  }
  adaugaOp("Prindere, debavurare, manipulare", isCilindric ? "strung" : "freza",
    T_FIX_BUC, 0, "timp pe bucată, independent de mărime și de lot");
  adaugaOp("Control dimensional", "control",
    0.8 + (f.tolClasa === "f" ? 1.5 : 0) + (f.aleazjPrecis ? 1 : 0), 2, null);

  // ─── AGREGARE TIMPI ȘI COST MANOPERĂ ────────────────────────────────────
  const setupMin           = operatii.reduce((s,o) => s + o.setup, 0);
  const setupPerBuc        = setupMin / qtyn;
  const timpPrelucrareMin  = operatii.reduce((s,o) => s + o.timpBuc, 0);
  const timpMin            = setupPerBuc + timpPrelucrareMin;
  const timpPrimaBuc       = setupMin + timpPrelucrareMin;
  const timpLotMin         = setupMin + timpPrelucrareMin * qtyn;

  // Costul se calculează pe fiecare operație, cu tariful mașinii ei
  const costMano = operatii.reduce((s,o) => s + ((o.timpBuc + o.setup/qtyn) / 60) * o.tarif, 0);
  // Tarif mediu ponderat (informativ)
  const tarif = timpMin > 0 ? (costMano / timpMin) * 60 : 0;

  // Compatibilitate cu afișările existente
  const timpGauri  = operatii.find(o => o.nume.startsWith("Găurire"))?.timpBuc ?? 0;
  const timpAlezaj = operatii.find(o => o.nume.startsWith("Alezaj"))?.timpBuc ?? 0;
  const factorRa   = 1;

  // ─── COSTURI ─────────────────────────────────────────────────────────────
  // Material: client plătește bară brută × factor risipă mic (5-10% pentru pierderi reale)
  const factorRisipa = isCilindric ? 1.10 : 1.15;
  const costMat = masaBrutKg * mat.pret * factorRisipa;

  // ─── TRATAMENTE ULTERIOARE ───────────────────────────────────────────────
  // Se facturează la kg pe masa piesei FINITE, cu minim pe lot.
  // Minimul se împarte la cantitate (e o taxă pe comandă, nu pe bucată).
  const tratSel = Array.isArray(f.tratamente) ? f.tratamente : [];
  // Minimul furnizorului e o taxă pe TRANSPORT, nu pe reper: când trimiți 8 repere
  // din aceeași ofertă la brunat, plătești un singur minim, nu opt. f.pozLot spune
  // câte poziții din ofertă împart acel minim (1 = reper singur, comportamentul vechi).
  // Fără asta, la piese sub 50 cm³ minimul depășea manopera în 89% din cazuri.
  const pozLot = Math.max(1, Number(f.pozLot) || 1);
  const detaliiTrat = tratSel.map(id => {
    const tr = TRATAMENTE_DEF.find(t => t.id === id);
    if (!tr) return null;
    const minCota = tr.minLot / pozLot;
    const brutLot = masaFinKg * qtyn * tr.pretKg;
    const costLot = Math.max(minCota, brutLot);
    return {
      id: tr.id, name: tr.name,
      costLot,
      costBuc: costLot / qtyn,
      subMinim: brutLot < minCota,     // se aplică (cota din) minimul de comandă
      minLot: minCota,
      minLotIntreg: tr.minLot,
      pozLot,
    };
  }).filter(Boolean);
  const costTratBuc = detaliiTrat.reduce((s, t) => s + t.costBuc, 0);

  // ─── SCHEMA DE CALCUL ────────────────────────────────────────────────────
  //   cost fabricație (manoperă + material + tratamente)
  //   + regie %        → costuri indirecte: chirie, utilități, scule, administrativ
  //   = cost prim      → pragul sub care lucrezi în pierdere
  //   + profit %       → câștigul efectiv
  //   − discount %     → concesie comercială
  //   = preț de ofertă
  const costFabricatie = costMano + costMat + costTratBuc;

  // Compatibilitate: ofertele/setările vechi au doar "marja"
  const pctRegie    = tarife.regie    != null ? tarife.regie    : 0;
  const pctProfit   = tarife.profit   != null ? tarife.profit
                    : (tarife.marja != null ? tarife.marja : 30);
  const pctDiscount = tarife.discount != null ? tarife.discount : 0;

  const valRegie    = costFabricatie * pctRegie / 100;
  const costPrim    = costFabricatie + valRegie;
  const valProfit   = costPrim * pctProfit / 100;
  const pretListat  = costPrim + valProfit;
  const valDiscount = pretListat * pctDiscount / 100;

  const pretBaza  = costFabricatie;          // păstrat pentru compatibilitate
  const pretBuc   = pretListat - valDiscount;
  const pretTotal = pretBuc * qtyn;

  // ─── TERMEN DE LIVRARE (zile lucrătoare) ─────────────────────────────────
  const capOreZi   = tarife.capacitateOreZi || 7;
  const zileMat    = tarife.zileMaterial != null ? tarife.zileMaterial : 5;
  const zileTampon = tarife.zileTampon   != null ? tarife.zileTampon   : 2;
  const zileMasina = Math.ceil((timpLotMin / 60) / capOreZi);
  const zileTrat   = tratSel.reduce((s, id) => {
    const tr = TRATAMENTE_DEF.find(t => t.id === id);
    return s + (tr?.leadZile || 0);
  }, 0);
  const termenZile = zileMat + zileMasina + zileTrat + zileTampon;

  return {
    volBrutCM3, volFinCM3, volIndepCM3,
    masaBrutKg, masaFinKg,
    timpPrelucrareMin, timpGauri, timpAlezaj, setupMin, setupPerBuc, timpMin,
    timpPrimaBuc, timpLotMin, factorRa, factorTolGen, factorMarime, operatii, suprCM2,
    rataEfectiva: timpPrelucrareMin > 0 ? volIndepCM3 / timpPrelucrareMin : 0,
    procIndep: procIndep * 100,
    tarif, costMano, costMat, factorRisipa, costTratBuc, detaliiTrat,
    pretBaza, pretBuc, pretTotal, qtyn,
    costFabricatie, valRegie, costPrim, valProfit, pretListat, valDiscount,
    termenZile, zileMat, zileMasina, zileTrat, zileTampon,
    pctRegie, pctProfit, pctDiscount,
    isCilindric,
    cat, mat, cpl,
  };
}

function TabOfertare({ oferte, setOferte, clienti, materiale, setMateriale, categorii, tarife, setTarife, setComenzi, comenzi, showToast, setTab, T }) {
  const [view, setView] = useState("lista"); // lista | nou | multi | tarife
  const [editOferta, setEditOferta] = useState(null);

  const saveMulti = (o) => {
    if (o.id) { setOferte(p => p.map(x => x.id === o.id ? o : x)); showToast("Ofertă actualizată ✓"); }
    else { setOferte(p => [...p, { ...o, id: uid(), nr: `OF-${new Date().getFullYear()}-${String(p.length+1).padStart(3,"0")}`, data: new Date().toISOString().slice(0,10), status: "draft" }]); showToast(`Ofertă cu ${o.repere?.length||0} repere salvată ✓`); }
    setView("lista"); setEditOferta(null);
  };

  // Detectează tipul ofertei la editare
  const isMultiReper = editOferta && Array.isArray(editOferta.repere) && editOferta.repere.length > 0;

  if (view === "tarife") return <SubTarife tarife={tarife} setTarife={setTarife} materiale={materiale} setMateriale={setMateriale} onBack={()=>setView("lista")} showToast={showToast} T={T} />;

  if (view === "multi" || (editOferta && isMultiReper)) return <SubOfertaMulti oferta={editOferta} clienti={clienti} materiale={materiale} categorii={categorii} tarife={tarife} T={T} onSave={saveMulti} onClose={() => { setView("lista"); setEditOferta(null); }} />;

  if (view === "nou" || (editOferta && !isMultiReper)) return <SubOfertaNou oferta={editOferta} clienti={clienti} materiale={materiale} categorii={categorii} tarife={tarife} T={T}
    onSave={(o) => {
      if (o.id) { setOferte(p => p.map(x => x.id === o.id ? o : x)); showToast("Ofertă actualizată ✓"); }
      else { setOferte(p => [...p, { ...o, id: uid(), nr: `OF-${new Date().getFullYear()}-${String(p.length+1).padStart(3,"0")}`, data: new Date().toISOString().slice(0,10), status: "draft" }]); showToast("Ofertă salvată ✓"); }
      setView("lista"); setEditOferta(null);
    }}
    onClose={() => { setView("lista"); setEditOferta(null); }}
  />;

  // LISTA OFERTE
  const stats = {
    total: oferte.length,
    draft: oferte.filter(o => o.status === "draft").length,
    trimise: oferte.filter(o => o.status === "trimisa").length,
    acceptate: oferte.filter(o => o.status === "acceptata").length,
    valoare: oferte.reduce((s,o) => s + (o.pretTotal||0), 0),
  };

  const convertToComanda = (o) => {
    if (!confirm(`Convertești oferta ${o.nr} în comandă fermă?`)) return;
    const cl = clienti.find(c => c.id === o.clientId);
    setComenzi(p => [...p, {
      id: uid(),
      nr: `CMD-${new Date().getFullYear()}-${String(p.length+1).padStart(3,"0")}`,
      clientId: o.clientId,
      data: new Date().toISOString().slice(0,10),
      termen: "",
      etapa: "Comandă",
      prio: "normal",
      linii: [{ prodId: 1, qty: o.qty, pret: o.pretBuc }],
      obs: `Din oferta ${o.nr} · ${o.numePiesa || "piesă"} · ${o.material}`,
    }]);
    setOferte(p => p.map(x => x.id === o.id ? { ...x, status: "acceptata" } : x));
    showToast(`Comandă creată din ${o.nr} ✓`);
    setTab("comenzi");
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
      <PH title="Ofertare" sub="Calculator automat de preț pentru piese custom" T={T}>
        <div style={{ display:"flex", gap:8 }}>
          <button className="btn" onClick={()=>setView("tarife")} style={{ background:T.border, color:T.textMuted, padding:"8px 14px", borderRadius:6, fontSize:12 }}>⚙ Tarife</button>
          <button className="btn" onClick={()=>setView("nou")} style={{ background:T.bgHover, color:T.textMuted, padding:"8px 14px", borderRadius:6, fontSize:12, fontWeight:600 }}>+ Mono-reper</button>
          <button className="btn" onClick={()=>setView("multi")} style={{ background:T.accentHover, color:"#fff", padding:"8px 16px", borderRadius:6, fontSize:12, fontWeight:600 }}>📦 Multi-reper</button>
        </div>
      </PH>

      <div className="grid-4">
        {[
          { l:"Total oferte",   v:stats.total,        c:T.accent },
          { l:"Draft",          v:stats.draft,        c:T.textDim },
          { l:"Trimise",        v:stats.trimise,      c:T.warning },
          { l:"Acceptate",      v:stats.acceptate,    c:T.success },
          { l:"Valoare totală", v:fmtE(stats.valoare),c:T.purple },
        ].map(k=>(
          <div key={k.l} className="card" style={{ padding:"14px 16px" }}>
            <div style={{ fontSize:10, color:T.textFaint, letterSpacing:".5px", marginBottom:6 }}>{k.l.toUpperCase()}</div>
            <div style={{ fontSize:18, fontWeight:700, color:k.c, fontFamily:"'IBM Plex Sans',sans-serif" }}>{k.v}</div>
          </div>
        ))}
      </div>

      <div className="card" style={{ overflowX:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12, minWidth:"600px" }}>
          <thead><tr style={{ borderBottom:"1px solid #1a2035" }}>
            {["Nr. Ofertă","Client","Piesă","Material","Buc.","Preț/buc","Total","Status",""].map(h=>
              <th key={h} style={{ padding:"10px 14px", textAlign:"left", fontSize:10, color:T.textFaint, letterSpacing:".6px", fontWeight:600 }}>{h.toUpperCase()}</th>
            )}
          </tr></thead>
          <tbody>
            {oferte.length===0 && <tr><td colSpan={9} style={{ padding:40, textAlign:"center", color:T.textFaint, fontSize:12 }}>Nicio ofertă încă. Click <b style={{ color:T.accent }}>+ Ofertă nouă</b> ca să generezi prima estimare automată.</td></tr>}
            {oferte.map(o => {
              const cl = clienti.find(x=>x.id===o.clientId)||{};
              const statusColor = { draft:T.textDim, trimisa:T.warning, acceptata:T.success, refuzata:T.danger }[o.status]||T.textDim;
              const isMulti = Array.isArray(o.repere) && o.repere.length > 0;
              const totalRepere = isMulti ? o.repere.length : 1;
              const totalQty = isMulti ? o.repere.reduce((s,r) => s + (r.qty||1), 0) : (o.qty || 1);
              const totalVal = isMulti ? o.repere.reduce((s,r) => s + (r.pretTotal||0), 0) : (o.pretTotal || 0);
              const numePrincipal = isMulti
                ? (o.titluOferta || `${totalRepere} repere`)
                : (o.numePiesa || "piesă custom");
              return (
                <tr key={o.id} className="tr" style={{ borderBottom:"1px solid #0f1117" }}>
                  <td style={{ padding:"10px 14px", color:T.accent, fontWeight:600 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                      {isMulti && <span title="Ofertă multi-reper" style={{ fontSize:11 }}>📦</span>}
                      {o.nr}
                    </div>
                  </td>
                  <td style={{ padding:"10px 14px", color:T.textMuted }}>{cl.name||"—"}</td>
                  <td style={{ padding:"10px 14px", color:T.textMuted }}>
                    <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                      <span>{numePrincipal}</span>
                      {isMulti && <span style={{ fontSize:10, background:T.accent+"20", color:T.accent, padding:"1px 6px", borderRadius:3, fontWeight:600 }}>{totalRepere} rep.</span>}
                      {!isMulti && o.atasamente && o.atasamente.length > 0 && (
                        <span title={`${o.atasamente.length} atașamente`} style={{ fontSize:10, background:T.purple+"20", color:T.purple, padding:"1px 6px", borderRadius:3, fontWeight:600 }}>📎 {o.atasamente.length}</span>
                      )}
                    </div>
                  </td>
                  <td style={{ padding:"10px 14px", color:T.textDim, fontSize:11 }}>{isMulti ? "—" : (o.material||"—")}</td>
                  <td style={{ padding:"10px 14px", color:T.textMuted }}>{totalQty}</td>
                  <td style={{ padding:"10px 14px", color:T.textMuted }}>{isMulti ? "—" : fmtE(o.pretBuc||0)}</td>
                  <td style={{ padding:"10px 14px", color:T.success, fontWeight:600 }}>{fmtE(totalVal)}</td>
                  <td style={{ padding:"10px 14px" }}>
                    <span className="tag" style={{ background:statusColor+"18", color:statusColor, border:`1px solid ${statusColor}35` }}>{(o.status||"draft").toUpperCase()}</span>
                  </td>
                  <td style={{ padding:"10px 14px" }}>
                    <div style={{ display:"flex", gap:5 }}>
                      <button className="btn" onClick={()=>setEditOferta(o)} style={{ background:T.border, color:T.textMuted, padding:"5px 9px", borderRadius:5, fontSize:11 }}>✎</button>
                      <button className="btn" onClick={()=>generateOfertaPDF(o, clienti, categorii, materiale, tarife)} title="Generează ofertă PDF" style={{ background:`${T.purple}18`, color:T.purple, padding:"5px 9px", borderRadius:5, fontSize:11, border:`1px solid ${T.purple}30` }}>PDF</button>
                      {!isMulti && o.status!=="acceptata" && <button className="btn" onClick={()=>convertToComanda(o)} title="Convertește în comandă" style={{ background:"rgba(16,185,129,.1)", color:T.success, padding:"5px 9px", borderRadius:5, fontSize:11, border:"1px solid rgba(16,185,129,.2)" }}>→ CMD</button>}
                      <button className="btn" onClick={()=>{ if(confirm("Ștergi oferta?")){ setOferte(p=>p.filter(x=>x.id!==o.id)); showToast("Ofertă ștearsă"); }}} style={{ background:"rgba(239,68,68,.1)", color:T.danger, padding:"5px 9px", borderRadius:5, fontSize:11 }}>✕</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── SUB: Formular Ofertă Nouă cu calcul în timp real ────────────────────────
// ─── SUB: Ofertă MULTI-REPER (pachet de PDF-uri procesate în lot) ─────────────
function SubOfertaMulti({ oferta, clienti, materiale, categorii, tarife, T, onSave, onClose }) {
  const [f, setF] = useState(oferta || {
    clientId: clienti[0]?.id || 1,
    titluOferta: "",
    nrCerere: "",              // numărul cererii clientului
    valabilitate: 30,          // zile
    termenPlata: "30 zile de la factură",
    incoterm: "EXW Iași",
    metodaLivrare: "Curier / expediție",
    textIntro: "",
    textFinal: "",
    liniiExtra: [],            // poziții libere: transport, SDV, ambalaj special
    tvaMod: "auto",            // auto | ro19 | scutit
    repere: [],         // [{ id, numePiesa, catId, matId, complexId, dBrut, lBrut, L, l, h, qty, procIndep, nrGauri, filetGauri, aleazjPrecis, tolerantaStr, overridePret, obs, atasament, confidence, est }]
    obs: "",
  });
  const [processing, setProcessing] = useState(null); // {current, total, msg, pct}
  const [editReper, setEditReper] = useState(null);

  // Procesează un reper: PDF + (opțional) DXF și STEP ale aceleiași piese.
  // Ordinea e dictată de cost și de încredere: DXF și STEP sunt text, se citesc
  // local, instantaneu și gratis, iar ce scrie în ele e CITIT, nu ghicit. AI
  // Vision pe PDF costă și poate greși, deci se cheamă doar dacă CAD-ul nu
  // acoperă deja tot ce trebuie (material + geometrie).
  const processOneFile = async (grup, idx, total) => {
    const file = grup.pdf || grup.dxf || grup.step;
    const nume = (file.name || "reper").replace(/\.[^.]+$/, "");
    setProcessing({ current: idx+1, total, msg: `${nume}: pregătire…`, pct: 5 });
    const onProg = (p) => setProcessing({ current: idx+1, total, msg: `${nume}: ${p.msg}`, pct: p.pct });

    // PAS 0: citește CAD-ul, dacă există
    let dxf = null, step = null, cadErr = null;
    try {
      if (grup.dxf) {
        onProg({ msg: "citesc DXF…", pct: 10 });
        dxf = parseDXF(await grup.dxf.text());
      }
      if (grup.step) {
        onProg({ msg: "citesc STEP…", pct: 18 });
        step = parseSTEP(await grup.step.text());
      }
    } catch (e) { cadErr = e.message || String(e); console.warn("CAD parse:", e); }

    const cadComplet = !!(dxf && dxf.material && step && step.bbox);

    let extracted;
    let usedMethod = "ai";
    let aiError = null;

    // PAS 1: AI Vision — doar dacă CAD-ul nu acoperă deja material + geometrie
    if (cadComplet || !grup.pdf) {
      extracted = { dimensiuni: [], filete: [], material: dxf?.material || null,
                    cantitate: null, denumire: null, nrDesen: dxf?.nrDesen || null,
                    toleranteStranse: false, raw: dxf?.raw || "", method: "cad" };
      usedMethod = "cad";
      onProg({ msg: "din CAD, fără AI", pct: 60 });
    } else {
    try {
      extracted = await extractWithAI(grup.pdf, onProg);
      extracted.method = "ai";
    } catch (err) {
      aiError = err.message || String(err);
      console.warn(`AI extraction failed for ${file.name}:`, aiError);

      // PAS 2: Fallback la OCR + parsing regex
      try {
        onProg({ stage: "fallback", msg: "AI eșuat, încerc OCR…", pct: 10 });
        const { text, method } = await extractFromPDF(grup.pdf, onProg);
        extracted = parseDrawingText(text);
        extracted.method = method;
        usedMethod = "fallback";
      } catch (err2) {
        console.error("OCR fallback also failed:", err2);
        extracted = { dimensiuni: [], filete: [], material: null, cantitate: null, denumire: null, nrDesen: null, toleranteStranse: false, raw: "", method: "none" };
        usedMethod = "none";
      }
    }
    }

    // Auto-clasificare (sau folosește direct datele AI dacă există)
    let cls;
    if (extracted.aiData) {
      // AI a returnat date structurate complete - le folosim direct
      cls = aiDataToClassification(extracted.aiData, materiale, categorii, file.name);
    } else {
      // Fallback - folosim clasificarea bazată pe regex
      cls = autoClassifyPiece(extracted, materiale, categorii, file.name);
    }
    // CAD-ul bate estimarea: ce e citit din DXF/STEP suprascrie ce a ghicit AI-ul
    if (dxf || step) cls = aplicaCAD(cls, dxf, step, materiale, categorii);

    // Citește atașamentul ca base64 pentru salvare
    let atasament = null;
    if (file.size <= 5 * 1024 * 1024) {
      try {
        const reader = new FileReader();
        atasament = await new Promise((res, rej) => {
          reader.onload = (e) => res({ name: file.name, size: file.size, type: file.type, ext: file.name.split(".").pop().toLowerCase(), dataUrl: e.target.result, stored: true, addedAt: new Date().toISOString() });
          reader.onerror = () => rej();
          reader.readAsDataURL(file);
        });
      } catch {}
    }

    // Construiește reperul
    const reper = {
      id: uid(),
      numePiesa: cls.numePiesa || nume,
      ...cls,
      obs: extracted.aiData?.observatii || "",
      overridePret: null,
      atasament,
      _extractionMethod: usedMethod === "cad" ? "cad" : extracted.method,
      _aiMeta: extracted.meta,
      _aiError: aiError,
      _cadErr: cadErr,
    };
    // Calculează prețul
    const est = calcEstimare(reper, categorii, materiale, tarife);
    if (est) {
      reper.pretBuc = est.pretBuc;
      reper.pretTotal = est.pretTotal;
      reper.timpMin = est.timpMin;
      reper.material = est.mat?.name;
      reper.categorie = est.cat?.name;
    }
    return reper;
  };

  // Grupează fișierele pe reper: 98350-A.pdf + 98350-A.dxf + 98350-A.step sunt
  // aceeași piesă. Se poate încărca oricare combinație — doar PDF (ca înainte),
  // doar CAD, sau toate trei. Cu DXF + STEP nu se mai cheamă AI Vision deloc.
  const handleFiles = async (fileList) => {
    const toate = Array.from(fileList);
    const grupuri = new Map();
    for (const f of toate) {
      const ext = (f.name.split(".").pop() || "").toLowerCase();
      const cheie = f.name.replace(/\.[^.]+$/, "").toLowerCase().trim();
      if (!["pdf", "dxf", "step", "stp"].includes(ext)) continue;
      if (!grupuri.has(cheie)) grupuri.set(cheie, {});
      const g = grupuri.get(cheie);
      if (ext === "pdf") g.pdf = f;
      else if (ext === "dxf") g.dxf = f;
      else g.step = f;
    }
    const lista = [...grupuri.values()];
    if (lista.length === 0) { alert("Selectați fișiere PDF, DXF sau STEP"); return; }
    setProcessing({ current: 0, total: lista.length, msg: "Start procesare…", pct: 0 });

    const noi = [];
    for (let i = 0; i < lista.length; i++) {
      try {
        const r = await processOneFile(lista[i], i, lista.length);
        noi.push(r);
      } catch (err) {
        const g = lista[i];
        console.error(`Eroare la ${(g.pdf||g.dxf||g.step)?.name}:`, err);
      }
    }
    setF(p => ({ ...p, repere: recalcOferta([...p.repere, ...noi]) }));
    setProcessing(null);
  };

  // Recalculează ÎNTREAGA ofertă. Minimul de lot al unui tratament e o taxă pe
  // transport: reperele care merg la același tratament pleacă împreună și împart
  // un singur minim. Deci prețul unui reper depinde de ce altceva mai e în ofertă,
  // iar la fiecare adăugare/ștergere/editare trebuie recalculat tot.
  const recalcOferta = (repere) => {
    const nPerTrat = {};
    repere.forEach(r => (r.tratamente || []).forEach(id => { nPerTrat[id] = (nPerTrat[id] || 0) + 1; }));
    return repere.map(r => {
      const trats = r.tratamente || [];
      // conservator: cota se ia după tratamentul cel mai puțin răspândit din reper
      const pozLot = trats.length ? Math.min(...trats.map(id => nPerTrat[id] || 1)) : 1;
      const est = calcEstimare({ ...r, pozLot }, categorii, materiale, tarife);
      const pb = r.overridePret != null ? r.overridePret : (est?.pretBuc || 0);
      return { ...r, pozLot, pretBuc: pb, pretTotal: pb * (r.qty || 1),
        timpMin: est?.timpMin, material: est?.mat?.name, categorie: est?.cat?.name };
    });
  };

  const removeReper = (id) => {
    if (!confirm("Ștergi reperul?")) return;
    setF(p => ({ ...p, repere: recalcOferta(p.repere.filter(r => r.id !== id)) }));
  };

  // Recalculează prețul pentru un reper după modificare
  const saveReper = (modifiedReper) => {
    setF(p => ({ ...p, repere: recalcOferta(
      p.repere.map(r => r.id === modifiedReper.id ? modifiedReper : r)) }));
    setEditReper(null);
  };

  const totalGeneral = f.repere.reduce((s,r) => s + (r.pretTotal || 0), 0)
    + (f.liniiExtra || []).reduce((s,l) => s + (Number(l.val) || 0), 0);
  // Termenul ofertei = cel mai lung termen dintre repere (se lucrează în paralel)
  const termenMax = f.repere.reduce((m, r) => {
    const e = calcEstimare(r, categorii, materiale, tarife);
    return Math.max(m, e?.termenZile || 0);
  }, 0);
  const totalBuc = f.repere.reduce((s,r) => s + (r.qty || 1), 0);

  const save = () => {
    if (f.repere.length === 0) { alert("Adăugați cel puțin un reper"); return; }
    onSave({ ...f, pretTotal: totalGeneral });
  };

  // Editare reper individual
  if (editReper) {
    return <SubReperEdit reper={editReper} clienti={clienti} materiale={materiale} categorii={categorii} tarife={tarife} T={T}
      onSave={saveReper} onClose={() => setEditReper(null)} />;
  }

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
      <PH title={oferta ? `Editare ${oferta.nr}` : "Ofertă multi-reper"} sub="Încarcă mai multe desene PDF — fiecare devine un reper cu preț propriu" T={T}>
        <button className="btn" onClick={onClose} style={{ background:T.border, color:T.textMuted, padding:"8px 14px", borderRadius:6, fontSize:12 }}>← Înapoi</button>
      </PH>

      {/* HEADER OFERTĂ */}
      <div className="card" style={{ padding:18 }}>
        <div className="grid-2-cols">
          <div><Lbl T={T}>Client</Lbl><select className="inp" value={f.clientId} onChange={e=>setF(p=>({...p,clientId:Number(e.target.value)}))}>{clienti.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><Lbl T={T}>Titlu ofertă (opțional)</Lbl><input className="inp" value={f.titluOferta} onChange={e=>setF(p=>({...p,titluOferta:e.target.value}))} placeholder="ex: Pachet piese flanșe + axe" /></div>
        </div>
      </div>

      {/* ZONA DE UPLOAD PDF-uri */}
      <div className="card" style={{ padding:18, background:`${T.purple}08`, border:`1px dashed ${T.purple}55` }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:14, flexWrap:"wrap" }}>
          <div style={{ flex:1, minWidth:220 }}>
            <div style={{ fontSize:13.5, fontWeight:700, color:T.purple, marginBottom:4 }}>📦 Încarcă mai multe desene PDF</div>
            <div style={{ fontSize:11.5, color:T.textDim, lineHeight:1.5 }}>
              Fiecare PDF va fi citit automat (text + OCR), clasificat și inserat ca reper cu preț estimat. Verifică marcajele de incertitudine apoi editează individual unde e nevoie.
            </div>
          </div>
          <label className="btn" style={{ background:T.purple, color:"#fff", padding:"10px 18px", borderRadius:7, fontSize:13, fontWeight:600, cursor: processing ? "wait" : "pointer", opacity: processing ? 0.6 : 1 }}>
            {processing ? "Se procesează…" : "📄 Selectează PDF-uri"}
            <input type="file" accept=".pdf,.dxf,.step,.stp" multiple disabled={!!processing} onChange={e => handleFiles(e.target.files)} style={{ display:"none" }} />
          </label>
        </div>

        {processing && (
          <div style={{ marginTop:14 }}>
            <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, color:T.textMuted, marginBottom:5 }}>
              <span>Reper {processing.current}/{processing.total}: {processing.msg}</span>
              <span>{processing.pct}%</span>
            </div>
            <div style={{ height:6, background:T.border, borderRadius:3, overflow:"hidden" }}>
              <div style={{ width:`${processing.pct}%`, height:"100%", background:T.purple, borderRadius:3, transition:"width .3s ease" }} />
            </div>
          </div>
        )}
      </div>

      {/* TOTAL */}
      {f.repere.length > 0 && (
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"14px 20px", background:`${T.success}10`, border:`1px solid ${T.success}40`, borderRadius:8 }}>
          <div>
            <div style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:600 }}>TOTAL OFERTĂ</div>
            <div style={{ fontSize:11, color:T.textFaint, marginTop:2 }}>
              {f.repere.length} repere · {totalBuc} buc
              {termenMax > 0 && <> · termen ~{termenMax} zile lucr.</>}
            </div>
          </div>
          <div style={{ fontSize:26, fontWeight:800, color:T.success, letterSpacing:"-.02em" }}>{fmtE(totalGeneral)}</div>
        </div>
      )}

      {/* LISTA REPERE */}
      {f.repere.length > 0 && (
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          <div style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:600, marginBottom:4 }}>REPERE ({f.repere.length})</div>
          {f.repere.map((r, idx) => {
            const conf = r.confidence?._overall || 0;
            const isLowConf = conf < 0.55;
            const cat = categorii.find(c => c.id === r.catId);
            const mat = materiale.find(m => m.id === r.matId);
            return (
              <div key={r.id} className="card" style={{ padding:14, borderLeft:`3px solid ${isLowConf ? T.warning : T.success}` }}>
                <div style={{ display:"flex", gap:12, alignItems:"flex-start", flexWrap:"wrap" }}>
                  <div style={{ background:T.bgInput, color:T.textMuted, borderRadius:6, padding:"4px 10px", fontSize:13, fontWeight:700, minWidth:32, textAlign:"center" }}>#{idx+1}</div>
                  <div style={{ flex:1, minWidth:180 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap", marginBottom:6 }}>
                      <span style={{ fontSize:13.5, fontWeight:700, color:T.text }}>{r.numePiesa}</span>
                      {isLowConf && <span title="Date incerte - verificați manual" style={{ fontSize:10, background:`${T.warning}22`, color:T.warning, padding:"2px 7px", borderRadius:4, fontWeight:600 }}>⚠ VERIFICĂ</span>}
                      <span style={{ fontSize:10, background:T.accent+"15", color:T.accent, padding:"2px 7px", borderRadius:4, fontWeight:600 }}>{cat?.icon} {cat?.name.split("(")[0].trim()}</span>
                      {r.atasament && <span style={{ fontSize:10, background:T.purple+"15", color:T.purple, padding:"2px 7px", borderRadius:4, fontWeight:600 }}>📎 PDF</span>}
                    </div>
                    <div style={{ fontSize:11.5, color:T.textDim, lineHeight:1.5 }}>
                      {mat?.name} · {r.qty} buc · {Math.round(r.timpMin||0)} min/buc
                      {r.nrGauri > 0 && ` · ${r.nrGauri}× ${r.filetGauri}`}
                      {r.aleazjPrecis && " · H7"}
                      {Array.isArray(r.tratamente) && r.tratamente.length > 0 && (
                        <span style={{ color:T.warning }}>
                          {" · "}{r.tratamente.map(id => TRATAMENTE_DEF.find(t=>t.id===id)?.name).filter(Boolean).join(", ")}
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ textAlign:"right", minWidth:120 }}>
                    <div style={{ fontSize:11, color:T.textFaint }}>{fmtE(r.pretBuc||0)}/buc</div>
                    <div style={{ fontSize:16, fontWeight:700, color:T.success, marginTop:2 }}>{fmtE(r.pretTotal||0)}</div>
                  </div>
                  <div style={{ display:"flex", gap:5, alignItems:"center" }}>
                    <button className="btn" onClick={() => setEditReper(r)} style={{ background:T.accentHover, color:"#fff", padding:"6px 12px", borderRadius:5, fontSize:11, fontWeight:600 }}>✎ Editare</button>
                    <button className="btn" onClick={() => removeReper(r.id)} style={{ background:`${T.danger}15`, color:T.danger, padding:"6px 9px", borderRadius:5, fontSize:12 }}>✕</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {f.repere.length === 0 && !processing && (
        <div style={{ padding:"40px 20px", textAlign:"center", color:T.textFaint, fontSize:13 }}>
          Niciun reper încă. Încarcă desenele PDF folosind butonul mov de mai sus.
        </div>
      )}

      {/* CONDIȚII COMERCIALE + POZIȚII LIBERE */}
      {f.repere.length > 0 && (
        <CondCometciale f={f} setF={setF} clienti={clienti} T={T} />
      )}

      <div style={{ display:"flex", justifyContent:"flex-end", gap:10 }}>
        <button className="btn" onClick={onClose} style={{ background:T.border, color:T.textMuted, padding:"10px 18px", borderRadius:7, fontSize:13 }}>Anulează</button>
        {f.repere.length > 0 && (
          <button className="btn" onClick={()=>generateOfertaPDF({ ...f, nr: oferta?.nr || "DRAFT", data: oferta?.data }, clienti, categorii, materiale, tarife)}
            style={{ background:`${T.purple}18`, color:T.purple, padding:"10px 18px", borderRadius:7, fontSize:13, fontWeight:600, border:`1px solid ${T.purple}40` }}>
            Previzualizare PDF
          </button>
        )}
        <button className="btn" onClick={save} disabled={f.repere.length === 0} style={{ background: f.repere.length === 0 ? T.border : T.accentHover, color:"#fff", padding:"10px 22px", borderRadius:7, fontSize:13, fontWeight:600, opacity: f.repere.length === 0 ? 0.5 : 1 }}>
          ✓ Salvează oferta ({fmtE(totalGeneral)})
        </button>
      </div>
    </div>
  );
}

// ─── SUB: Editare reper individual din ofertă multi-reper ────────────────────
function SubReperEdit({ reper, clienti, materiale, categorii, tarife, T, onSave, onClose }) {
  const [f, setF] = useState(reper);
  const s = (k,v) => setF(p => ({ ...p, [k]: v }));
  const est = calcEstimare(f, categorii, materiale, tarife);
  const isCilindric = est?.isCilindric;

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
      <PH title={`Editare reper: ${f.numePiesa}`} sub="Ajustează datele pentru recalcul automat" T={T}>
        <button className="btn" onClick={onClose} style={{ background:T.border, color:T.textMuted, padding:"8px 14px", borderRadius:6, fontSize:12 }}>← Înapoi la ofertă</button>
      </PH>

      <div className="grid-oferta">
        <div className="card" style={{ padding:20, display:"flex", flexDirection:"column", gap:14 }}>
          <div className="grid-2-cols">
            <div style={{ gridColumn:"1 / -1" }}><Lbl T={T}>Denumire reper</Lbl><input className="inp" value={f.numePiesa} onChange={e=>s("numePiesa",e.target.value)} /></div>
            <div><Lbl T={T}>Cantitate</Lbl><input className="inp" type="number" min={1} value={f.qty} onChange={e=>s("qty",Number(e.target.value)||1)} /></div>
            <div><Lbl T={T}>Material</Lbl><select className="inp" value={f.matId} onChange={e=>s("matId",Number(e.target.value))}>{materiale.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
          </div>

          <div><Lbl T={T}>Categorie</Lbl>
            <select className="inp" value={f.catId} onChange={e=>s("catId",Number(e.target.value))}>
              {categorii.map(c=><option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
            </select>
          </div>

          {isCilindric ? (
            <div className="grid-2-cols">
              <div><Lbl T={T}>Ø bară (mm)</Lbl><input className="inp" type="number" min={1} value={f.dBrut} onChange={e=>s("dBrut",Number(e.target.value)||0)} /></div>
              <div><Lbl T={T}>Lungime bară (mm)</Lbl><input className="inp" type="number" min={1} value={f.lBrut} onChange={e=>s("lBrut",Number(e.target.value)||0)} /></div>
            </div>
          ) : (
            <div className="grid-3-cols">
              <div><Lbl T={T}>L (mm)</Lbl><input className="inp" type="number" min={1} value={f.L} onChange={e=>s("L",Number(e.target.value)||0)} /></div>
              <div><Lbl T={T}>l (mm)</Lbl><input className="inp" type="number" min={1} value={f.l} onChange={e=>s("l",Number(e.target.value)||0)} /></div>
              <div><Lbl T={T}>h (mm)</Lbl><input className="inp" type="number" min={1} value={f.h} onChange={e=>s("h",Number(e.target.value)||0)} /></div>
            </div>
          )}

          <div>
            <Lbl T={T}>Procent material îndepărtat: <b style={{ color:T.accent }}>{f.procIndep}%</b></Lbl>
            <input type="range" min={5} max={90} step={5} value={f.procIndep} onChange={e=>s("procIndep",Number(e.target.value))} style={{ width:"100%", accentColor:T.accent }} />
          </div>

          <div className="grid-2-cols">
            <div><Lbl T={T}>Complexitate</Lbl>
              <div style={{ display:"flex", gap:5 }}>
                {COMPLEXITATI.map(c=>(
                  <button key={c.id} className="btn" onClick={()=>s("complexId",c.id)} style={{ flex:1, padding:"7px 0", borderRadius:5, fontSize:11, justifyContent:"center", background: f.complexId===c.id ? c.color+"22" : T.bgInput, color: f.complexId===c.id ? c.color : T.textFaint, border:`1px solid ${f.complexId===c.id ? c.color+"66" : T.border}`, fontWeight:600 }}>{c.label}</button>
                ))}
              </div>
            </div>
            <div className="grid-2-cols">
              <div><Lbl T={T}>Nr. găuri</Lbl><input className="inp" type="number" min={0} value={f.nrGauri} onChange={e=>s("nrGauri",Number(e.target.value)||0)} /></div>
              <div><Lbl T={T}>Filet</Lbl><select className="inp" value={f.filetGauri} onChange={e=>s("filetGauri",e.target.value)}>{["M5","M6","M8","M10","M12","M14","M16"].map(t=><option key={t}>{t}</option>)}</select></div>
            </div>
          </div>

          <div className="grid-2-cols">
            <label style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 12px", background:T.bgInput, border:`1px solid ${T.border}`, borderRadius:6, cursor:"pointer", fontSize:12, color:T.textMuted }}>
              <input type="checkbox" checked={f.aleazjPrecis} onChange={e=>s("aleazjPrecis",e.target.checked)} style={{ accentColor:T.accent }} />
              Alezaj precis (H7/h7)
            </label>
            <label style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 12px", background:T.bgInput, border:`1px solid ${T.border}`, borderRadius:6, cursor:"pointer", fontSize:12, color:T.textMuted }}>
              <input type="checkbox" checked={f.tolerantaStr} onChange={e=>s("tolerantaStr",e.target.checked)} style={{ accentColor:T.accent }} />
              Toleranțe strânse
            </label>
          </div>

          <div className="grid-2-cols">
            <div><Lbl T={T}>Toleranțe generale (DIN ISO 2768-1)</Lbl>
              <select className="inp" value={f.tolClasa || "m"} onChange={e=>s("tolClasa",e.target.value)}>
                <option value="f">f — fine</option>
                <option value="m">m — middle (uzual)</option>
                <option value="c">c — coarse</option>
                <option value="v">v — very coarse</option>
              </select>
            </div>
            <div><Lbl T={T}>Rugozitate (Ra)</Lbl>
              <select className="inp" value={f.ra || "3.2"} onChange={e=>s("ra",e.target.value)}>
                {["6.3","3.2","1.6","0.8","0.4"].map(v=><option key={v} value={v}>Ra {v}</option>)}
              </select>
            </div>
          </div>

          <div><Lbl T={T}>Tratamente ulterioare</Lbl>
            <TratamenteSelect valoare={f.tratamente||[]} onChange={v=>s("tratamente",v)} est={est} T={T} />
          </div>

          <div><Lbl T={T}>Observații reper</Lbl><textarea className="inp" rows={2} value={f.obs} onChange={e=>s("obs",e.target.value)} style={{ resize:"vertical", fontFamily:"inherit" }} /></div>
        </div>

        {/* DREAPTA - calcul */}
        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          <div className="card" style={{ padding:18, background:`linear-gradient(180deg,${T.bgPanel},${T.accent}08)`, border:`1px solid ${T.accent}55` }}>
            <div style={{ fontSize:11, color:T.accent, letterSpacing:".7px", fontWeight:700, marginBottom:12 }}>📊 ESTIMARE</div>
            {est && est.volBrutCM3 > 0 ? <>
              <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                <Row label="Timp total" val={`${Math.round(est.timpMin)} min`} highlight T={T} />
                <Row label="Cost manoperă" val={fmtE(est.costMano)} T={T} />
                <Row label="Cost material" val={fmtE(est.costMat)} T={T} />
                <Row label={`Regie ${est.pctRegie}% + profit ${est.pctProfit}%`} val={fmtE(est.valRegie + est.valProfit)} T={T} />
              </div>
              <div style={{ height:1, background:T.border, margin:"12px -18px" }} />
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <span style={{ fontSize:12, color:T.textMuted, fontWeight:600 }}>PREȚ / BUC:</span>
                <span style={{ fontSize:20, fontWeight:800, color:T.success }}>{fmtE(est.pretBuc)}</span>
              </div>
              <div style={{ display:"flex", justifyContent:"space-between", marginTop:4 }}>
                <span style={{ fontSize:11, color:T.textDim }}>Total {f.qty} buc:</span>
                <span style={{ fontSize:14, fontWeight:700, color:T.accent }}>{fmtE(est.pretTotal)}</span>
              </div>
            </> : <div style={{ fontSize:12, color:T.textDim, textAlign:"center", padding:"20px 0" }}>Introduceți dimensiuni</div>}
          </div>

          {est && est.volBrutCM3 > 0 && (
            <ScaraPret f={f} categorii={categorii} materiale={materiale} tarife={tarife} T={T} />
          )}

          <div className="card" style={{ padding:14 }}>
            <Lbl T={T}>Ajustare manuală preț/buc</Lbl>
            <div style={{ display:"flex", gap:6 }}>
              <input className="inp" type="number" min={0} value={f.overridePret ?? ""} onChange={e=>s("overridePret", e.target.value === "" ? null : Number(e.target.value))} placeholder={`Auto: ${(est?.pretBuc||0).toFixed(2)} €`} />
              {f.overridePret != null && <button className="btn" onClick={()=>s("overridePret",null)} style={{ background:T.border, color:T.textMuted, padding:"0 10px", borderRadius:5, fontSize:11 }}>↻</button>}
            </div>
          </div>

          {f.confidence?._overall && f.confidence._overall < 0.55 && (
            <div style={{ background:`${T.warning}10`, border:`1px solid ${T.warning}40`, borderRadius:7, padding:12, fontSize:11, color:T.warning }}>
              ⚠ Date extrase cu încredere scăzută ({(f.confidence._overall*100).toFixed(0)}%). Verifică dimensiunile, materialul și cantitatea.
            </div>
          )}

          <button className="btn" onClick={() => onSave(f)} style={{ background:T.accentHover, color:"#fff", padding:"11px 18px", borderRadius:7, fontSize:13, fontWeight:600, justifyContent:"center" }}>
            ✓ Salvează reper
          </button>
        </div>
      </div>
    </div>
  );
}

function SubOfertaNou({ oferta, clienti, materiale, categorii, tarife, onSave, onClose, T }) {
  const [f, setF] = useState(oferta || {
    clientId: clienti[0]?.id || 1,
    numePiesa: "",
    catId: categorii[0]?.id || 1,
    matId: materiale[0]?.id || 1,
    complexId: "mediu",
    // Strunjit (cilindric)
    dBrut: 90, lBrut: 65,
    // Frezat (paralelipiped)
    L: 100, l: 80, h: 30,
    // Procent material îndepărtat
    procIndep: 35,
    // Operații suplimentare
    nrGauri: 0,
    filetGauri: "M8",
    aleazjPrecis: false,
    tolerantaStr: false,
    tolClasa: "m",
    ra: "3.2",
    tratamente: [],
    // General
    qty: 1,
    obs: "",
    overridePret: null,
    atasamente: [],
  });
  const s = (k,v) => setF(p => ({ ...p, [k]: v }));

  // Extragere automată din desen PDF
  const [extracting, setExtracting] = useState(null); // null | {msg, pct}
  const [extracted, setExtracted] = useState(null);   // rezultatul parsat

  // DXF și STEP se citesc local și se aplică direct în formular — nu trec prin
  // ecranul de confirmare, pentru că sunt date citite, nu propuneri.
  const handleCAD = async (fileList) => {
    const fisiere = Array.from(fileList || []);
    const dxfF  = fisiere.find(x => /\.dxf$/i.test(x.name));
    const stepF = fisiere.find(x => /\.(step|stp)$/i.test(x.name));
    if (!dxfF && !stepF) return;
    setExtracting({ msg: "Citesc fișierele CAD…", pct: 20 });
    try {
      const dxf  = dxfF  ? parseDXF(await dxfF.text())   : null;
      const step = stepF ? parseSTEP(await stepF.text()) : null;
      setF(prev => aplicaCAD(prev, dxf, step, materiale, categorii));
      setExtracting(null);
    } catch (err) {
      setExtracting(null);
      alert("Eroare la citirea CAD: " + (err?.message || err));
    }
  };

  const handleExtract = async (file) => {
    if (!file) return;
    if (/\.(dxf|step|stp)$/i.test(file.name)) return handleCAD([file]);
    setExtracted(null);
    setExtracting({ msg: "Se inițializează…", pct: 0 });
    try {
      const { text, method } = await extractFromPDF(file, (p) => setExtracting({ msg: p.msg, pct: p.pct }));
      const parsed = parseDrawingText(text);
      parsed.method = method;
      setExtracted(parsed);
      setExtracting(null);
    } catch (err) {
      setExtracting(null);
      alert("Eroare la extragere: " + (err?.message || err));
    }
  };

  const applyExtracted = () => {
    if (!extracted) return;
    setF(prev => applyExtractedData(extracted, prev, materiale));
    setExtracted(null);
  };

  const est = calcEstimare(f, categorii, materiale, tarife);
  const cat = categorii.find(c => c.id === f.catId);
  const mat = materiale.find(m => m.id === f.matId);
  const cpl = COMPLEXITATI.find(c => c.id === f.complexId);
  const isCilindric = est?.isCilindric;

  const pretFinal = f.overridePret != null ? f.overridePret : (est?.pretBuc || 0);
  const totalFinal = pretFinal * (f.qty || 1);

  const save = () => {
    const o = {
      ...f,
      pretBuc: pretFinal,
      pretTotal: totalFinal,
      material: mat?.name,
      categorie: cat?.name,
      timpMin: est?.timpMin,
      masaKg: est?.masaBrutKg,
    };
    onSave(o);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
      <PH title={oferta ? `Editare ${oferta.nr}` : "Ofertă nouă"} sub="Calculator cu material brut, piesă finită și operații extra" T={T}>
        <button className="btn" onClick={onClose} style={{ background:T.border, color:T.textMuted, padding:"8px 14px", borderRadius:6, fontSize:12 }}>← Înapoi</button>
      </PH>

      <div className="grid-oferta">
        {/* STÂNGA — input */}
        <div className="card" style={{ padding:20, display:"flex", flexDirection:"column", gap:16 }}>
          <div style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:600, marginBottom:-6 }}>1. INFORMAȚII GENERALE</div>
          <div className="grid-2-cols">
            <div><Lbl T={T}>Client</Lbl><select className="inp" value={f.clientId} onChange={e=>s("clientId",Number(e.target.value))}>{clienti.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><Lbl T={T}>Cantitate (buc.)</Lbl><input className="inp" type="number" min={1} value={f.qty} onChange={e=>s("qty",Number(e.target.value)||1)} /></div>
            <div style={{ gridColumn:"1 / -1" }}><Lbl T={T}>Denumire piesă</Lbl><input className="inp" value={f.numePiesa} onChange={e=>s("numePiesa",e.target.value)} placeholder="ex: STEUN Ø80×60 (RA-001-02)" /></div>
          </div>

          <div style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:600, marginTop:8, marginBottom:-6 }}>2. CATEGORIE PIESĂ</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
            {categorii.map(c => (
              <div key={c.id} onClick={()=>s("catId",c.id)} style={{ cursor:"pointer", padding:"10px 12px", background: f.catId===c.id ? T.accent+"15" : T.bgInput, border: `1px solid ${f.catId===c.id ? T.accent : T.border}`, borderRadius:6, transition:"all .15s" }}>
                <div style={{ fontSize:13, fontWeight:600, color: f.catId===c.id ? T.accent : T.textMuted, display:"flex", alignItems:"center", gap:6 }}><span style={{ fontSize:16 }}>{c.icon}</span>{c.name}</div>
                <div style={{ fontSize:10, color:T.textFaint, marginTop:3 }}>{c.descriere}</div>
              </div>
            ))}
          </div>

          {/* DIMENSIUNI - se schimbă în funcție de tipul piesei */}
          <div style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:600, marginTop:8, marginBottom:-6 }}>
            3. {isCilindric ? "BARĂ DE PORNIRE (cilindrică)" : "BLOC MATERIAL BRUT"} (mm)
          </div>
          {isCilindric ? (
            <div className="grid-2-cols">
              <div><Lbl T={T}>Diametru bară (Ø)</Lbl><input className="inp" type="number" min={1} value={f.dBrut} onChange={e=>s("dBrut",Number(e.target.value)||0)} placeholder="ex: 90" /></div>
              <div><Lbl T={T}>Lungime bară</Lbl><input className="inp" type="number" min={1} value={f.lBrut} onChange={e=>s("lBrut",Number(e.target.value)||0)} placeholder="ex: 65" /></div>
            </div>
          ) : (
            <div className="grid-3-cols">
              <div><Lbl T={T}>Lungime (L)</Lbl><input className="inp" type="number" min={1} value={f.L} onChange={e=>s("L",Number(e.target.value)||0)} /></div>
              <div><Lbl T={T}>Lățime (l)</Lbl><input className="inp" type="number" min={1} value={f.l} onChange={e=>s("l",Number(e.target.value)||0)} /></div>
              <div><Lbl T={T}>Înălțime (h)</Lbl><input className="inp" type="number" min={1} value={f.h} onChange={e=>s("h",Number(e.target.value)||0)} /></div>
            </div>
          )}

          {/* PROCENT MATERIAL ÎNDEPĂRTAT */}
          <div>
            <Lbl T={T}>Procent material îndepărtat (estimare): <b style={{ color: T.accent }}>{f.procIndep}%</b></Lbl>
            <input type="range" min={5} max={90} step={5} value={f.procIndep} onChange={e=>s("procIndep",Number(e.target.value))} style={{ width:"100%", accentColor: T.accent }} />
            <div style={{ display:"flex", justifyContent:"space-between", fontSize:10, color:T.textFaint, marginTop:4 }}>
              <span>5% (doar finisare)</span>
              <span>30% (uzual)</span>
              <span>70% (carcasă goală)</span>
              <span>90% (foarte gol)</span>
            </div>
          </div>

          <div style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:600, marginTop:8, marginBottom:-6 }}>4. MATERIAL & COMPLEXITATE</div>
          <div className="grid-2-cols">
            <div><Lbl T={T}>Material</Lbl><select className="inp" value={f.matId} onChange={e=>s("matId",Number(e.target.value))}>{materiale.map(m=><option key={m.id} value={m.id}>{m.name} ({m.pret}€/kg)</option>)}</select></div>
            <div><Lbl T={T}>Complexitate execuție</Lbl>
              <div style={{ display:"flex", gap:5 }}>
                {COMPLEXITATI.map(c=>(
                  <button key={c.id} className="btn" onClick={()=>s("complexId",c.id)} style={{ flex:1, padding:"7px 0", borderRadius:5, fontSize:11, justifyContent:"center", background: f.complexId===c.id ? c.color+"22" : T.bgInput, color: f.complexId===c.id ? c.color : T.textFaint, border:`1px solid ${f.complexId===c.id ? c.color+"66" : T.border}`, fontWeight:600 }}>{c.label}</button>
                ))}
              </div>
            </div>
          </div>

          {/* OPERAȚII SUPLIMENTARE */}
          <div style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:600, marginTop:8, marginBottom:-6 }}>5. OPERAȚII SUPLIMENTARE</div>
          <div className="grid-2-cols">
            <div><Lbl T={T}>Nr. găuri filetate</Lbl><input className="inp" type="number" min={0} value={f.nrGauri} onChange={e=>s("nrGauri",Number(e.target.value)||0)} /></div>
            <div><Lbl T={T}>Filet</Lbl>
              <select className="inp" value={f.filetGauri} onChange={e=>s("filetGauri",e.target.value)}>
                {["M5","M6","M8","M10","M12","M14","M16"].map(t=><option key={t}>{t}</option>)}
              </select>
            </div>
            <label style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 12px", background:T.bgInput, border:`1px solid ${T.border}`, borderRadius:6, cursor:"pointer", fontSize:12, color:T.textMuted }}>
              <input type="checkbox" checked={f.aleazjPrecis} onChange={e=>s("aleazjPrecis",e.target.checked)} style={{ accentColor: T.accent }} />
              Alezaj precis (H7/h7) <span style={{ fontSize:10, color:T.textFaint }}>+8 min</span>
            </label>
            <label style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 12px", background:T.bgInput, border:`1px solid ${T.border}`, borderRadius:6, cursor:"pointer", fontSize:12, color:T.textMuted }}>
              <input type="checkbox" checked={f.tolerantaStr} onChange={e=>s("tolerantaStr",e.target.checked)} style={{ accentColor: T.accent }} />
              Toleranțe strânse <span style={{ fontSize:10, color:T.textFaint }}>×1.3 timp</span>
            </label>
            <div><Lbl T={T}>Toleranțe generale (DIN ISO 2768-1)</Lbl>
              <select className="inp" value={f.tolClasa || "m"} onChange={e=>s("tolClasa",e.target.value)}>
                <option value="f">f — fine (±0.05…0.15)</option>
                <option value="m">m — middle (±0.1…0.3) · uzual</option>
                <option value="c">c — coarse (±0.2…0.8)</option>
                <option value="v">v — very coarse (±0.5…2)</option>
              </select>
            </div>
            <div><Lbl T={T}>Rugozitate cerută (Ra)</Lbl>
              <select className="inp" value={f.ra || "3.2"} onChange={e=>s("ra",e.target.value)}>
                <option value="6.3">Ra 6.3 — degroșat</option>
                <option value="3.2">Ra 3.2 — uzual</option>
                <option value="1.6">Ra 1.6 — finisat (×1.18)</option>
                <option value="0.8">Ra 0.8 — fin (×1.45)</option>
                <option value="0.4">Ra 0.4 — foarte fin (×1.9)</option>
              </select>
            </div>
          </div>

          <div style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:600, marginTop:8, marginBottom:-6 }}>6. TRATAMENTE ULTERIOARE</div>
          <TratamenteSelect valoare={f.tratamente||[]} onChange={v=>s("tratamente",v)} est={est} T={T} />

          <div><Lbl T={T}>Observații / specificații (toleranțe, finisaj, etc.)</Lbl>
            <textarea className="inp" rows={3} value={f.obs} onChange={e=>s("obs",e.target.value)} placeholder="ex: Toleranțe ISO h7, finisaj Ra 1.6, oxidare neagră ZWARTEN..." style={{ resize:"vertical", fontFamily:"inherit" }} />
          </div>

          <div style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:600, marginTop:4, marginBottom:-6 }}>7. ATAȘAMENTE & EXTRAGERE AUTOMATĂ</div>

          {/* BUTON EXTRAGERE DIN DESEN */}
          <div style={{ background:`${T.purple}0d`, border:`1px solid ${T.purple}40`, borderRadius:8, padding:14 }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:12, flexWrap:"wrap" }}>
              <div style={{ flex:1, minWidth:200 }}>
                <div style={{ fontSize:12.5, fontWeight:700, color:T.purple, marginBottom:3 }}>🔍 Extrage date din desen PDF</div>
                <div style={{ fontSize:11, color:T.textDim, lineHeight:1.5 }}>
                  Citește automat dimensiuni, filete, material și cantitate. Funcționează și pe desene fără text (OCR).
                  <br/><b style={{ color:T.textMuted }}>DXF și STEP</b> se citesc direct: material, tratament, rugozitate,
                  clasa de toleranțe, filete și ajustaje din DXF; gabarit și complexitate din STEP. Fără AI, instantaneu.
                </div>
              </div>
              <div style={{ display:"flex", gap:8 }}>
              <label className="btn" style={{ background:T.purple, color:"#fff", padding:"9px 16px", borderRadius:7, fontSize:12, fontWeight:600, cursor: extracting ? "wait" : "pointer", opacity: extracting ? 0.6 : 1 }}>
                {extracting ? "Se procesează…" : "📄 PDF"}
                <input type="file" accept=".pdf" disabled={!!extracting} onChange={e => handleExtract(e.target.files[0])} style={{ display:"none" }} />
              </label>
              <label className="btn" style={{ background:T.accentHover, color:"#fff", padding:"9px 16px", borderRadius:7, fontSize:12, fontWeight:600, cursor: extracting ? "wait" : "pointer", opacity: extracting ? 0.6 : 1 }}>
                📐 DXF / STEP
                <input type="file" accept=".dxf,.step,.stp" multiple disabled={!!extracting} onChange={e => handleCAD(e.target.files)} style={{ display:"none" }} />
              </label>
              </div>
            </div>

            {/* PROGRESS */}
            {extracting && (
              <div style={{ marginTop:12 }}>
                <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, color:T.textMuted, marginBottom:5 }}>
                  <span>{extracting.msg}</span><span>{extracting.pct}%</span>
                </div>
                <div style={{ height:5, background:T.border, borderRadius:3, overflow:"hidden" }}>
                  <div style={{ width:`${extracting.pct}%`, height:"100%", background:T.purple, borderRadius:3, transition:"width .3s ease" }} />
                </div>
              </div>
            )}

            {/* REZULTATE EXTRASE */}
            {extracted && (
              <div style={{ marginTop:12, background:T.bgInput, border:`1px solid ${T.border}`, borderRadius:7, padding:14 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
                  <span style={{ fontSize:12, fontWeight:700, color:T.text }}>📋 DATE EXTRASE
                    <span style={{ marginLeft:8, fontSize:10, background: extracted.method==="ocr" ? `${T.warning}22` : `${T.success}22`, color: extracted.method==="ocr" ? T.warning : T.success, padding:"2px 7px", borderRadius:4, fontWeight:600 }}>
                      {extracted.method === "ocr" ? "OCR" : "TEXT PDF"}
                    </span>
                  </span>
                  <button className="btn" onClick={()=>setExtracted(null)} style={{ background:"none", color:T.textFaint, fontSize:14, padding:0 }}>✕</button>
                </div>

                <div style={{ display:"flex", flexDirection:"column", gap:7, fontSize:12 }}>
                  {extracted.denumire && <ExtRow label="Denumire" val={extracted.denumire} T={T} />}
                  {extracted.nrDesen && <ExtRow label="Nr. desen" val={extracted.nrDesen} T={T} />}
                  {extracted.material && <ExtRow label="Material" val={extracted.material} ok T={T} />}
                  {extracted.cantitate && <ExtRow label="Cantitate" val={`${extracted.cantitate} buc`} ok T={T} />}
                  {extracted.dimensiuni.filter(d=>d.tip==="diam").length > 0 &&
                    <ExtRow label="Diametre" val={extracted.dimensiuni.filter(d=>d.tip==="diam").map(d=>`Ø${d.valoare}${d.toleranta?` ${d.toleranta}`:""}`).join(", ")} T={T} />}
                  {extracted.filete.length > 0 &&
                    <ExtRow label="Filete" val={extracted.filete.map(f=>`${f.nr}× ${f.tip}`).join(", ")} ok T={T} />}
                  {extracted.toleranteStranse && <ExtRow label="Toleranțe" val="Strânse (H7/h6) detectate" ok T={T} />}
                  {extracted.scara && <ExtRow label="Scară" val={extracted.scara} T={T} />}
                  {extracted.dimensiuni.length === 0 && extracted.filete.length === 0 && !extracted.material &&
                    <div style={{ fontSize:11, color:T.textFaint, fontStyle:"italic", padding:"4px 0" }}>Nu s-au putut identifica date structurate. Verifică textul brut sau introdu manual.</div>}
                </div>

                <button className="btn" onClick={applyExtracted} style={{ width:"100%", justifyContent:"center", marginTop:12, background:T.purple, color:"#fff", padding:"9px 0", borderRadius:6, fontSize:12, fontWeight:600 }}>
                  ✓ Aplică automat în formular
                </button>
                <div style={{ fontSize:10, color:T.textFaint, textAlign:"center", marginTop:6 }}>
                  Verifică valorile după aplicare — extragerea automată poate avea erori
                </div>
              </div>
            )}
          </div>

          <Atasamente atasamente={f.atasamente||[]} setAtasamente={(a)=>s("atasamente",a)} T={T} />
        </div>

        {/* DREAPTA — calcul în timp real */}
        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          <div className="card" style={{ padding:18, background:`linear-gradient(180deg,${T.bgPanel},${T.accent}08)`, border:`1px solid ${T.accent}66` }}>
            <div style={{ fontSize:11, color:T.accent, letterSpacing:".7px", fontWeight:700, marginBottom:14 }}>📊 ESTIMARE AUTOMATĂ</div>
            {est && est.volBrutCM3 > 0 ? <>
              <div style={{ display:"flex", flexDirection:"column", gap:8, marginBottom:12 }}>
                <Row label={isCilindric ? `Volum bară (Ø${f.dBrut}×${f.lBrut})` : `Volum brut (${f.L}×${f.l}×${f.h})`} val={`${est.volBrutCM3.toFixed(1)} cm³`} T={T} />
                <Row label="Masă material brut" val={`${est.masaBrutKg.toFixed(3)} kg`} T={T} />
                <Row label={`Volum îndepărtat (${est.procIndep.toFixed(0)}%)`} val={`${est.volIndepCM3.toFixed(1)} cm³`} T={T} />
                <Row label="Volum piesă finită" val={`${est.volFinCM3.toFixed(1)} cm³ (${est.masaFinKg.toFixed(3)} kg)`} T={T} />
              </div>
              <div style={{ height:1, background:T.border, margin:"6px -18px 12px" }} />
              <PlanOperatii est={est} T={T} />
              <div style={{ display:"flex", flexDirection:"column", gap:7, marginTop:10, marginBottom:12 }}>
                <Row label="TIMP / BUCATĂ" val={`${Math.round(est.timpMin)} min · ${(est.timpMin/60).toFixed(2)} h`} highlight T={T} />
                {est.qtyn > 1 && <Row label={`Timp lot (${est.qtyn} buc)`} val={`${(est.timpLotMin/60).toFixed(1)} h`} T={T} />}
                <Row label="Rată îndepărtare" val={`${est.rataEfectiva.toFixed(1)} cm³/min`} T={T} />
                <Row label="Tarif mediu ponderat" val={`${est.tarif.toFixed(0)} €/h`} T={T} />
              </div>
              <div style={{ height:1, background:T.border, margin:"6px -18px 12px" }} />
              <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
                <RowPond label="Cost manoperă"  val={est.costMano}   total={est.costFabricatie} T={T} />
                <RowPond label={`Material (×${est.factorRisipa.toFixed(2)})`} val={est.costMat} total={est.costFabricatie} T={T} />
                {est.costTratBuc > 0 && <RowPond label={`Tratamente (${est.detaliiTrat.length})`} val={est.costTratBuc} total={est.costFabricatie} T={T} />}
              </div>
              <div style={{ height:1, background:T.border, margin:"10px -18px" }} />
              <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                <Row label="Cost fabricație" val={fmtE(est.costFabricatie)} T={T} />
                <Row label={`+ Regie ${est.pctRegie}%`} val={fmtE(est.valRegie)} T={T} />
                <Row label="= Cost prim" val={fmtE(est.costPrim)} highlight T={T} />
                <Row label={`+ Profit ${est.pctProfit}%`} val={fmtE(est.valProfit)} T={T} />
                {est.pctDiscount > 0 && <Row label={`− Discount ${est.pctDiscount}%`} val={`-${fmtE(est.valDiscount)}`} T={T} />}
              </div>
              {est.costMat / est.costFabricatie > 0.5 && (
                <div style={{ marginTop:10, background:`${T.warning}12`, border:`1px solid ${T.warning}35`, borderRadius:6, padding:"8px 10px", fontSize:10.5, color:T.warning, lineHeight:1.5 }}>
                  Materialul e {((est.costMat/est.costFabricatie)*100).toFixed(0)}% din costul de fabricație. Se îndepărtează {est.procIndep.toFixed(0)}% din bară
                  ({(est.masaBrutKg - est.masaFinKg).toFixed(1)} kg șpan/buc). Un semifabricat mai apropiat de formă
                  (țeavă, debitat la cotă, turnat) ar reduce prețul mai mult decât orice optimizare de prelucrare.
                </div>
              )}
              <div style={{ height:1, background:T.border, margin:"12px -18px" }} />
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <span style={{ fontSize:12, color:T.textMuted, fontWeight:600 }}>PREȚ / BUC:</span>
                <span style={{ fontSize:22, fontWeight:800, color:T.success, letterSpacing:"-.02em" }}>{fmtE(est.pretBuc)}</span>
              </div>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:6 }}>
                <span style={{ fontSize:11, color:T.textDim }}>Total {f.qty} buc:</span>
                <span style={{ fontSize:14, fontWeight:700, color:T.accent }}>{fmtE(est.pretTotal)}</span>
              </div>
              <TermenLivrare est={est} T={T} />
            </> : <div style={{ fontSize:12, color:T.textDim, textAlign:"center", padding:"20px 0" }}>Introduceți dimensiuni pentru estimare</div>}
          </div>

          {est && est.volBrutCM3 > 0 && (
            <ScaraPret f={f} categorii={categorii} materiale={materiale} tarife={tarife} T={T} />
          )}

          {/* OVERRIDE PRET */}
          <div className="card" style={{ padding:16 }}>
            <Lbl T={T}>Ajustare manuală preț/buc (opțional)</Lbl>
            <div style={{ display:"flex", gap:6 }}>
              <input className="inp" type="number" min={0} value={f.overridePret ?? ""} onChange={e=>s("overridePret", e.target.value === "" ? null : Number(e.target.value))} placeholder={`Auto: ${(est?.pretBuc||0).toFixed(2)} €`} />
              {f.overridePret != null && <button className="btn" onClick={()=>s("overridePret",null)} style={{ background:T.border, color:T.textMuted, padding:"0 10px", borderRadius:5, fontSize:11 }}>↻</button>}
            </div>
            {f.overridePret != null && est && (
              <div style={{ fontSize:11, color: f.overridePret > est.pretBuc ? T.success : T.warning, marginTop:6 }}>
                Diferență: {f.overridePret > est.pretBuc ? "+" : ""}{((f.overridePret/est.pretBuc-1)*100).toFixed(1)}% față de auto
              </div>
            )}
          </div>

          <div style={{ background:T.bgPanel, border:`1px solid ${T.border}`, borderRadius:8, padding:14, fontSize:11, color:T.textDim, lineHeight:1.7 }}>
            💡 <b style={{ color:T.textMuted }}>Cum funcționează:</b><br/>
            <b>Volum brut</b> = bară/bloc pornire (clientul plătește materialul brut).<br/>
            <b>Volum îndepărtat</b> = % din brut → determină timpul de prelucrare.<br/>
            <b>Operații extra</b> se adaugă la timpul de bază.
          </div>

          <button className="btn" onClick={save} style={{ background:T.accentHover, color:"#fff", padding:"12px 18px", borderRadius:8, fontSize:13, fontWeight:600, justifyContent:"center" }}>
            {oferta ? "💾 Salvează modificări" : "✓ Salvează oferta"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, val, highlight, T }) {
  return (
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
      <span style={{ fontSize:11, color:T.textDim }}>{label}:</span>
      <span style={{ fontSize:12, color: highlight ? T.accent : T.textMuted, fontWeight: highlight ? 700 : 500 }}>{val}</span>
    </div>
  );
}

// Selector tratamente ulterioare, grupate, cu cost live
function TratamenteSelect({ valoare, onChange, est, T }) {
  const toggle = (id) => {
    onChange(valoare.includes(id) ? valoare.filter(x => x !== id) : [...valoare, id]);
  };
  const grupe = ["Acoperire", "Termic", "Mecanic"];
  const costPerTrat = new Map((est?.detaliiTrat || []).map(d => [d.id, d]));

  return (
    <div style={{ background:T.bgInput, border:`1px solid ${T.border}`, borderRadius:8, padding:14 }}>
      {grupe.map(g => (
        <div key={g} style={{ marginBottom:10 }}>
          <div style={{ fontSize:10, color:T.textFaint, letterSpacing:".6px", fontWeight:700, marginBottom:6 }}>{g.toUpperCase()}</div>
          <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
            {TRATAMENTE_DEF.filter(t => t.grupa === g).map(t => {
              const on = valoare.includes(t.id);
              const d = costPerTrat.get(t.id);
              return (
                <button key={t.id} className="btn" onClick={()=>toggle(t.id)}
                  title={`${t.pretKg} €/kg · minim comandă ${t.minLot} €`}
                  style={{
                    padding:"6px 11px", borderRadius:6, fontSize:11.5, fontWeight:600,
                    background: on ? `${T.accent}20` : T.bgPanel,
                    color: on ? T.accent : T.textDim,
                    border:`1px solid ${on ? T.accent+"66" : T.border}`,
                  }}>
                  {on ? "✓ " : ""}{t.name}
                  {on && d && <span style={{ marginLeft:6, opacity:.85 }}>{fmtE(d.costBuc)}/buc</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {valoare.length > 0 && est && (
        <div style={{ borderTop:`1px solid ${T.border}`, marginTop:4, paddingTop:10, fontSize:11, color:T.textDim, lineHeight:1.6 }}>
          Total tratamente: <b style={{ color:T.textMuted }}>{fmtE(est.costTratBuc)}/buc</b>
          {" · "}pe masa piesei finite ({est.masaFinKg?.toFixed(3)} kg × {est.qtyn} buc)
          {est.detaliiTrat?.some(d => d.subMinim) && (
            <div style={{ color:T.warning, marginTop:4 }}>
              ⚠ La această cantitate se aplică minimul de comandă al furnizorului — costul pe bucată scade dacă mărești lotul.
            </div>
          )}
        </div>
      )}
      {valoare.length === 0 && (
        <div style={{ fontSize:11, color:T.textFaint, marginTop:2 }}>
          Niciun tratament — piesa se livrează așa cum iese de pe mașină.
        </div>
      )}
    </div>
  );
}

// Rând de cost cu pondere procentuală + bară vizuală
// Condiții comerciale, poziții libere, TVA și texte libere pentru ofertă
function CondCometciale({ f, setF, clienti, T }) {
  const [deschis, setDeschis] = useState(false);
  const s = (k,v) => setF(p => ({ ...p, [k]: v }));
  const cl = clienti.find(c => c.id === f.clientId);
  const tva = determinaTVA(cl, f.tvaMod);

  const extra = f.liniiExtra || [];
  const setExtra = (v) => s("liniiExtra", v);
  const addExtra = () => setExtra([...extra, { id: uid(), den:"", val:0, obs:"" }]);
  const updExtra = (id, k, v) => setExtra(extra.map(l => l.id === id ? { ...l, [k]: v } : l));
  const delExtra = (id) => setExtra(extra.filter(l => l.id !== id));

  return (
    <div className="card" style={{ padding:0, overflow:"hidden" }}>
      <div onClick={()=>setDeschis(v=>!v)} style={{ padding:"13px 18px", display:"flex", justifyContent:"space-between", alignItems:"center", cursor:"pointer", borderBottom: deschis ? `1px solid ${T.border}` : "none" }}>
        <span style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:700 }}>
          {deschis ? "▾" : "▸"} CONDIȚII COMERCIALE ȘI TVA
        </span>
        <span style={{ fontSize:11, color:T.textFaint }}>
          {f.valabilitate || 30} zile · {f.incoterm || "—"} · TVA {tva.cota}%
          {extra.length > 0 && ` · ${extra.length} poziții extra`}
        </span>
      </div>

      {deschis && (
        <div style={{ padding:18, display:"flex", flexDirection:"column", gap:14 }}>
          <div className="grid-3-cols">
            <div><Lbl T={T}>Nr. cerere client</Lbl>
              <input className="inp" value={f.nrCerere||""} onChange={e=>s("nrCerere",e.target.value)} placeholder="ex: RFQ-2026-118" /></div>
            <div><Lbl T={T}>Valabilitate ofertă (zile)</Lbl>
              <input className="inp" type="number" min={1} value={f.valabilitate||30} onChange={e=>s("valabilitate",Number(e.target.value)||30)} /></div>
            <div><Lbl T={T}>Condiție de plată</Lbl>
              <input className="inp" value={f.termenPlata||""} onChange={e=>s("termenPlata",e.target.value)} placeholder="30 zile de la factură" /></div>
            <div><Lbl T={T}>Condiție de livrare (Incoterm)</Lbl>
              <select className="inp" value={f.incoterm||"EXW Iași"} onChange={e=>s("incoterm",e.target.value)}>
                {["EXW Iași","FCA Iași","CPT","CIP","DAP","DDP"].map(v=><option key={v}>{v}</option>)}
              </select></div>
            <div><Lbl T={T}>Mod de expediere</Lbl>
              <input className="inp" value={f.metodaLivrare||""} onChange={e=>s("metodaLivrare",e.target.value)} placeholder="Curier / expediție" /></div>
            <div><Lbl T={T}>Regim TVA</Lbl>
              <select className="inp" value={f.tvaMod||"auto"} onChange={e=>s("tvaMod",e.target.value)}>
                <option value="auto">Automat (după țara clientului)</option>
                <option value="ro19">TVA România 19%</option>
                <option value="scutit">Scutit 0%</option>
              </select></div>
          </div>

          <div style={{ background: tva.cota === 0 ? `${T.success}10` : T.bgInput, border:`1px solid ${tva.cota === 0 ? T.success+"35" : T.border}`, borderRadius:6, padding:"9px 12px", fontSize:11, color: tva.cota === 0 ? T.success : T.textDim, lineHeight:1.5 }}>
            <b>TVA aplicat: {tva.cota}%</b>
            {cl && <> — client {cl.name} ({cl.tara || "RO"}{cl.cui ? `, ${cl.cui}` : ", fără cod TVA"})</>}
            {tva.nota && <div style={{ marginTop:3, color: tva.cota === 0 ? T.success : T.warning }}>{tva.nota}</div>}
          </div>

          {/* POZIȚII LIBERE */}
          <div>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:7 }}>
              <Lbl T={T}>Poziții suplimentare (transport, SDV, ambalaj special)</Lbl>
              <button className="btn" onClick={addExtra} style={{ background:T.bgHover, color:T.textMuted, padding:"5px 11px", borderRadius:5, fontSize:11, fontWeight:600 }}>+ Adaugă</button>
            </div>
            {extra.length === 0 && <div style={{ fontSize:11, color:T.textFaint }}>Nicio poziție suplimentară.</div>}
            {extra.map(l => (
              <div key={l.id} style={{ display:"flex", gap:7, marginBottom:6, alignItems:"center" }}>
                <input className="inp" value={l.den} onChange={e=>updExtra(l.id,"den",e.target.value)} placeholder="Denumire (ex: Dispozitiv de prindere)" style={{ flex:2 }} />
                <input className="inp" value={l.obs} onChange={e=>updExtra(l.id,"obs",e.target.value)} placeholder="Detaliu (opțional)" style={{ flex:2 }} />
                <input className="inp" type="number" min={0} value={l.val} onChange={e=>updExtra(l.id,"val",Number(e.target.value)||0)} placeholder="€" style={{ width:100 }} />
                <button className="btn" onClick={()=>delExtra(l.id)} style={{ background:`${T.danger}15`, color:T.danger, padding:"7px 10px", borderRadius:5, fontSize:12 }}>✕</button>
              </div>
            ))}
          </div>

          <div className="grid-2-cols">
            <div><Lbl T={T}>Text introductiv (apare înaintea tabelului)</Lbl>
              <textarea className="inp" rows={3} value={f.textIntro||""} onChange={e=>s("textIntro",e.target.value)} placeholder="Ca urmare a cererii dumneavoastră, vă transmitem următoarea ofertă…" style={{ resize:"vertical", fontFamily:"inherit" }} /></div>
            <div><Lbl T={T}>Text de încheiere</Lbl>
              <textarea className="inp" rows={3} value={f.textFinal||""} onChange={e=>s("textFinal",e.target.value)} placeholder="Rămânem la dispoziție pentru orice clarificare tehnică." style={{ resize:"vertical", fontFamily:"inherit" }} /></div>
          </div>

          <div><Lbl T={T}>Observații interne / note pe ofertă</Lbl>
            <textarea className="inp" rows={2} value={f.obs||""} onChange={e=>s("obs",e.target.value)} style={{ resize:"vertical", fontFamily:"inherit" }} /></div>
        </div>
      )}
    </div>
  );
}

// Planul de operații — ce se execută efectiv, pe ce mașină, cât durează
const ICON_MASINA = { fierastrau:"◫", strung:"⟳", freza:"◧", control:"◎" };
function PlanOperatii({ est, T }) {
  const [deschis, setDeschis] = useState(true);
  if (!est?.operatii?.length) return null;
  const maxT = Math.max(...est.operatii.map(o => o.timpBuc + o.setup / est.qtyn));

  return (
    <div>
      <div onClick={()=>setDeschis(v=>!v)} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", cursor:"pointer", marginBottom:8 }}>
        <span style={{ fontSize:10.5, color:T.textFaint, letterSpacing:".6px", fontWeight:700 }}>
          {deschis ? "▾" : "▸"} PLAN DE OPERAȚII ({est.operatii.length})
        </span>
        <span style={{ fontSize:10.5, color:T.textFaint }}>min/buc · €/h</span>
      </div>
      {deschis && (
        <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
          {est.operatii.map((o, i) => {
            const tBuc = o.timpBuc + o.setup / est.qtyn;
            return (
              <div key={i}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:8 }}>
                  <span style={{ fontSize:11, color:T.textDim, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                    <span style={{ color:T.textFaint, marginRight:5 }}>{ICON_MASINA[o.masina]}</span>{o.nume}
                  </span>
                  <span style={{ fontSize:11.5, color:T.textMuted, fontWeight:600, whiteSpace:"nowrap" }}>
                    {tBuc.toFixed(1)} <span style={{ color:T.textFaint, fontWeight:500, fontSize:10 }}>· {o.tarif}€/h</span>
                  </span>
                </div>
                <div style={{ height:3, background:T.border, borderRadius:2, marginTop:3, overflow:"hidden", display:"flex" }}>
                  <div style={{ width:`${(o.timpBuc/maxT)*100}%`, height:"100%", background:T.accent }} />
                  <div style={{ width:`${(o.setup/est.qtyn/maxT)*100}%`, height:"100%", background:`${T.accent}55` }} />
                </div>
                {o.detaliu && <div style={{ fontSize:9.5, color:T.textFaint, marginTop:2 }}>{o.detaliu}</div>}
              </div>
            );
          })}
          <div style={{ fontSize:9.5, color:T.textFaint, marginTop:2 }}>
            Bara plină = prelucrare · bara pală = setup amortizat pe {est.qtyn} buc
          </div>
        </div>
      )}
    </div>
  );
}

// Adaugă N zile lucrătoare la o dată (sare weekendurile)
function adaugaZileLucratoare(dataStart, zile) {
  const d = new Date(dataStart);
  let ramase = zile;
  while (ramase > 0) {
    d.setDate(d.getDate() + 1);
    const zi = d.getDay();
    if (zi !== 0 && zi !== 6) ramase--;
  }
  return d;
}

// Termen de livrare estimat, cu defalcare pe etape
function TermenLivrare({ est, T }) {
  const [deschis, setDeschis] = useState(false);
  if (!est) return null;
  const data = adaugaZileLucratoare(new Date(), est.termenZile);
  const dataStr = data.toLocaleDateString("ro-RO", { day:"2-digit", month:"short", year:"numeric" });

  const etape = [
    { l:"Aprovizionare material", z: est.zileMat },
    { l:"Prelucrare",             z: est.zileMasina },
    { l:"Tratamente (extern)",    z: est.zileTrat },
    { l:"Control + ambalare",     z: est.zileTampon },
  ].filter(e => e.z > 0);

  return (
    <div style={{ marginTop:12, paddingTop:12, borderTop:`1px solid ${T.border}` }}>
      <div onClick={()=>setDeschis(v=>!v)} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", cursor:"pointer" }}>
        <span style={{ fontSize:11, color:T.textDim }}>
          {deschis ? "▾" : "▸"} Termen estimat:
        </span>
        <span style={{ fontSize:12, color:T.textMuted, fontWeight:600 }}>
          {est.termenZile} zile lucr. <span style={{ color:T.textFaint, fontWeight:500 }}>· {dataStr}</span>
        </span>
      </div>
      {deschis && (
        <div style={{ marginTop:8, display:"flex", flexDirection:"column", gap:5 }}>
          {etape.map(e => (
            <div key={e.l} style={{ display:"flex", justifyContent:"space-between", fontSize:10.5 }}>
              <span style={{ color:T.textFaint }}>{e.l}</span>
              <span style={{ color:T.textDim }}>{e.z} {e.z === 1 ? "zi" : "zile"}</span>
            </div>
          ))}
          <div style={{ fontSize:10, color:T.textFaint, marginTop:4, lineHeight:1.5 }}>
            Calculat la {(est.timpLotMin/60).toFixed(1)} h de mașină pentru lot. Ajustează capacitatea zilnică
            și zilele de aprovizionare în Tarife.
          </div>
        </div>
      )}
    </div>
  );
}

function RowPond({ label, val, total, T }) {
  const pct = total > 0 ? (val / total) * 100 : 0;
  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <span style={{ fontSize:11, color:T.textDim }}>{label}:</span>
        <span style={{ fontSize:12, color:T.textMuted, fontWeight:500 }}>
          {fmtE(val)} <span style={{ color:T.textFaint, fontSize:10.5 }}>· {pct.toFixed(0)}%</span>
        </span>
      </div>
      <div style={{ height:3, background:T.border, borderRadius:2, marginTop:4, overflow:"hidden" }}>
        <div style={{ width:`${Math.min(100, pct)}%`, height:"100%", background: pct > 50 ? T.warning : T.accent, borderRadius:2 }} />
      </div>
    </div>
  );
}

// Scară de preț pe cantități (Staffelpreise) — exploatează amortizarea setup-ului
const TREPTE_QTY = [1, 2, 5, 10, 25, 50, 100];
function ScaraPret({ f, categorii, materiale, tarife, T }) {
  const trepte = useMemo(() => {
    return TREPTE_QTY.map(q => {
      const e = calcEstimare({ ...f, qty: q }, categorii, materiale, tarife);
      return e ? { q, buc: e.pretBuc, total: e.pretTotal } : null;
    }).filter(Boolean);
  }, [f, categorii, materiale, tarife]);

  if (trepte.length === 0) return null;
  const ref = trepte[0].buc;
  const qCurent = Math.max(1, Number(f.qty) || 1);

  return (
    <div className="card" style={{ padding:16 }}>
      <div style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:700, marginBottom:10 }}>
        📉 PREȚ PE CANTITĂȚI
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
        {trepte.map(t => {
          const activ = t.q === qCurent;
          const reducere = ref > 0 ? (1 - t.buc / ref) * 100 : 0;
          return (
            <div key={t.q} style={{
              display:"flex", alignItems:"center", justifyContent:"space-between",
              padding:"6px 9px", borderRadius:5, fontSize:11.5,
              background: activ ? `${T.accent}15` : "transparent",
              border:`1px solid ${activ ? T.accent+"44" : "transparent"}`,
            }}>
              <span style={{ color: activ ? T.accent : T.textDim, fontWeight: activ ? 700 : 500, minWidth:48 }}>
                {t.q} buc
              </span>
              <span style={{ color: activ ? T.accent : T.textMuted, fontWeight:600 }}>{fmtE(t.buc)}</span>
              <span style={{ color: reducere > 0.5 ? T.success : T.textFaint, fontSize:10.5, minWidth:44, textAlign:"right" }}>
                {reducere > 0.5 ? `−${reducere.toFixed(0)}%` : "—"}
              </span>
            </div>
          );
        })}
      </div>
      <div style={{ fontSize:10, color:T.textFaint, marginTop:8, lineHeight:1.5 }}>
        Setup-ul se amortizează pe lot; materialul și tratamentele rămân proporționale.
      </div>
    </div>
  );
}

function ExtRow({ label, val, ok, T }) {
  return (
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:10 }}>
      <span style={{ fontSize:11, color:T.textDim, flexShrink:0 }}>{label}:</span>
      <span style={{ fontSize:12, color: ok ? T.success : T.textMuted, fontWeight: ok ? 700 : 500, textAlign:"right", overflow:"hidden", textOverflow:"ellipsis" }}>{ok && "✓ "}{val}</span>
    </div>
  );
}

// ─── SUB: Setări tarife și materiale ──────────────────────────────────────────
function SubTarife({ tarife, setTarife, materiale, setMateriale, onBack, showToast, T }) {
  const [t, setT] = useState(tarife);
  const [cautMat, setCautMat] = useState("");
  const updMat = (id, k, v) => setMateriale(p => p.map(m => m.id === id ? { ...m, [k]: ["pret","densitate","mrr"].includes(k) ? Number(v) : v } : m));
  const saveTarife = () => { setTarife(t); showToast("Tarife salvate ✓"); };

  // Filtrare după nume sau alias, apoi grupare pe categorie
  const grupeMat = useMemo(() => {
    const q = cautMat.toLowerCase().trim();
    const filtrate = q
      ? materiale.filter(m =>
          m.name.toLowerCase().includes(q) ||
          (m.alias || "").toLowerCase().includes(q) ||
          (m.grupa || "").toLowerCase().includes(q))
      : materiale;
    const map = new Map();
    for (const m of filtrate) {
      const g = m.grupa || "Altele";
      if (!map.has(g)) map.set(g, []);
      map.get(g).push(m);
    }
    return Array.from(map.entries());
  }, [materiale, cautMat]);

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
      <PH title="Tarife & Materiale" sub="Configurează prețurile orare și costul materialelor" T={T}>
        <button className="btn" onClick={onBack} style={{ background:T.border, color:T.textMuted, padding:"8px 14px", borderRadius:6, fontSize:12 }}>← Înapoi</button>
      </PH>

      <div className="card" style={{ padding:20 }}>
        <div style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:600, marginBottom:14 }}>TARIFE ORARE & SETUP</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:14 }}>
          {[
            { k:"frezare3",     l:"Frezare CNC 3-axe",    s:"€/h" },
            { k:"strungCNC",    l:"Strung CNC ax Y",      s:"€/h" },
            { k:"strungConv",   l:"Strung convențional",  s:"€/h" },
            { k:"setupFrezare", l:"Setup frezare (fix)",  s:"€" },
            { k:"setupStrung",  l:"Setup strung (fix)",   s:"€" },
            { k:"debitare",     l:"Fierăstrău / debitare", s:"€/h" },
            { k:"control",      l:"Banc de control",     s:"€/h" },
            { k:"capacitateOreZi", l:"Capacitate mașină/zi", s:"ore" },
            { k:"zileMaterial",    l:"Aprovizionare material", s:"zile" },
            { k:"zileTampon",      l:"Tampon control+ambalare", s:"zile" },
          ].map(({k,l,s})=>(
            <div key={k}>
              <Lbl T={T}>{l} <span style={{ color:T.textFaint }}>({s})</span></Lbl>
              <input className="inp" type="number" min={0} value={t[k]} onChange={e=>setT(p=>({...p,[k]:Number(e.target.value)||0}))} />
            </div>
          ))}
        </div>
        <div style={{ display:"flex", justifyContent:"flex-end", marginTop:16 }}>
          <button className="btn" onClick={saveTarife} style={{ background:T.accentHover, color:"#fff", padding:"9px 20px", borderRadius:6, fontSize:12, fontWeight:600 }}>Salvează tarife</button>
        </div>
      </div>

      <div className="card" style={{ padding:20 }}>
        <div style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:600, marginBottom:6 }}>SCHEMA DE CALCUL</div>
        <div style={{ fontSize:11.5, color:T.textFaint, marginBottom:14, lineHeight:1.6 }}>
          Regia acoperă costurile care nu se pot atribui unei comenzi anume — chirie, utilități, scule și SDV-uri,
          contabilitate, software, timpul petrecut cu ofertarea. Profitul e ce rămâne peste ele.
          Separându-le, vezi cât câștigi de fapt.
        </div>
        <div className="grid-3-cols">
          {[
            { k:"regie",    l:"Regie",             s:"%", h:"costuri indirecte" },
            { k:"profit",   l:"Profit",            s:"%", h:"câștig efectiv" },
            { k:"discount", l:"Discount implicit", s:"%", h:"0 = fără" },
          ].map(({k,l,s,h})=>(
            <div key={k}>
              <Lbl T={T}>{l} <span style={{ color:T.textFaint }}>({s})</span></Lbl>
              <input className="inp" type="number" min={0} step="0.1" value={t[k] ?? 0} onChange={e=>setT(p=>({...p,[k]:Number(e.target.value)||0}))} />
              <div style={{ fontSize:10, color:T.textFaint, marginTop:3 }}>{h}</div>
            </div>
          ))}
        </div>

        {(() => {
          const r = Number(t.regie)||0, pf = Number(t.profit)||0, d = Number(t.discount)||0;
          const dupaRegie = 100 * (1 + r/100);
          const dupaProfit = dupaRegie * (1 + pf/100);
          const final = dupaProfit * (1 - d/100);
          return (
            <div style={{ marginTop:16, background:T.bgInput, border:`1px solid ${T.border}`, borderRadius:7, padding:14 }}>
              <div style={{ fontSize:10.5, color:T.textFaint, letterSpacing:".5px", fontWeight:700, marginBottom:10 }}>
                EXEMPLU LA 100 € COST DE FABRICAȚIE
              </div>
              <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                <Row label="Cost fabricație" val="100,00 €" T={T} />
                <Row label={`+ Regie ${r}%`} val={fmtE(dupaRegie - 100)} T={T} />
                <Row label="= Cost prim (pragul de pierdere)" val={fmtE(dupaRegie)} highlight T={T} />
                <Row label={`+ Profit ${pf}%`} val={fmtE(dupaProfit - dupaRegie)} T={T} />
                {d > 0 && <Row label={`− Discount ${d}%`} val={`-${fmtE(dupaProfit - final)}`} T={T} />}
                <div style={{ height:1, background:T.border, margin:"4px 0" }} />
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <span style={{ fontSize:12, color:T.textMuted, fontWeight:600 }}>Preț ofertă</span>
                  <span style={{ fontSize:17, fontWeight:800, color:T.success }}>{fmtE(final)}</span>
                </div>
                <div style={{ fontSize:10.5, color:T.textFaint, marginTop:2 }}>
                  Adaos total {(final - 100).toFixed(1)}% · profit real în preț {((final - dupaRegie)/final*100).toFixed(1)}%
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      <div className="card" style={{ padding:0, overflow:"hidden" }}>
        <div style={{ padding:"14px 20px", borderBottom:`1px solid ${T.border}`, display:"flex", alignItems:"center", justifyContent:"space-between", gap:12, flexWrap:"wrap" }}>
          <span style={{ fontSize:11, color:T.textDim, letterSpacing:".5px", fontWeight:600 }}>
            BAZĂ MATERIALE ({materiale.length}) — preț, densitate, factor MRR
          </span>
          <input
            className="inp"
            value={cautMat}
            onChange={e=>setCautMat(e.target.value)}
            placeholder="Caută: inox, 1.4301, St37, alama…"
            style={{ maxWidth:260, padding:"6px 10px", fontSize:12 }}
          />
        </div>
        <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12, minWidth:"600px" }}>
          <thead><tr style={{ borderBottom:`1px solid ${T.border}` }}>
            {["Material","Preț (€/kg)","Densitate (g/cm³)","Factor MRR"].map(h=><th key={h} style={{ padding:"9px 14px", textAlign:"left", fontSize:10, color:T.textFaint, letterSpacing:".6px" }}>{h.toUpperCase()}</th>)}
          </tr></thead>
          <tbody>
            {grupeMat.length === 0 && (
              <tr><td colSpan={4} style={{ padding:"24px 14px", textAlign:"center", color:T.textFaint, fontSize:12 }}>Niciun material găsit pentru „{cautMat}”</td></tr>
            )}
            {grupeMat.map(([grupa, lista]) => (
              <Fragment key={grupa}>
                <tr>
                  <td colSpan={4} style={{ padding:"7px 14px", background:T.bgInput, fontSize:10, color:T.textFaint, letterSpacing:".7px", fontWeight:700 }}>
                    {grupa.toUpperCase()} ({lista.length})
                  </td>
                </tr>
                {lista.map(m=>(
                  <tr key={m.id} className="tr" style={{ borderBottom:`1px solid ${T.bgPanel}` }}>
                    <td style={{ padding:"8px 14px", color:T.textMuted }}>
                      <div style={{ fontWeight:600 }}>{m.name}</div>
                      {m.alias && <div style={{ fontSize:10, color:T.textFaint, marginTop:2 }}>{m.alias}</div>}
                    </td>
                    <td style={{ padding:"4px 14px" }}><input className="inp" type="number" step="0.1" min={0} value={m.pret} onChange={e=>updMat(m.id,"pret",e.target.value)} style={{ maxWidth:100, padding:"5px 8px", fontSize:12 }} /></td>
                    <td style={{ padding:"4px 14px" }}><input className="inp" type="number" step="0.01" min={0} value={m.densitate} onChange={e=>updMat(m.id,"densitate",e.target.value)} style={{ maxWidth:100, padding:"5px 8px", fontSize:12 }} /></td>
                    <td style={{ padding:"4px 14px" }}><input className="inp" type="number" step="0.05" min={0} value={m.mrr} onChange={e=>updMat(m.id,"mrr",e.target.value)} style={{ maxWidth:100, padding:"5px 8px", fontSize:12 }} /></td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
        <div style={{ padding:"10px 20px", borderTop:`1px solid ${T.border}`, fontSize:10, color:T.textFaint, lineHeight:1.6 }}>
          💡 <b>Factor MRR</b> (Material Removal Rate): 1.0 = aluminiu referință. Materiale mai grele se prelucrează mai lent (MRR mai mic). Aluminiu = 1.0, Inox = 0.25 (de 4× mai lent).<br/>
          Denumirile secundare (EN / DIN / AISI) sunt folosite la recunoașterea automată a materialului din desen.
        </div>
      </div>
    </div>
  );
}

// ─── MICRO COMPONENTE ─────────────────────────────────────────────────────────

// Atașamente cu base64 încărcare/preview/download/șterge
function Atasamente({ atasamente, setAtasamente, T }) {
  const MAX_INLINE = 5 * 1024 * 1024; // 5MB
  const MAX_TOTAL  = 8 * 1024 * 1024; // 8MB pe ofertă
  const [drag, setDrag] = useState(false);
  const [previewing, setPreviewing] = useState(null);

  const totalBytes = atasamente.reduce((s,a) => s + (a.size||0), 0);

  const handleFiles = (files) => {
    Array.from(files).forEach(file => {
      if (atasamente.length + 1 > 15) { alert("Maxim 15 fișiere per ofertă"); return; }

      // Verifică spațiul disponibil
      if (totalBytes + file.size > MAX_TOTAL && file.size > MAX_INLINE) {
        // Fișier prea mare → salvăm doar metadata (referință)
        const ata = {
          id: Date.now() + Math.random(),
          name: file.name,
          size: file.size,
          type: file.type || "application/octet-stream",
          ext: file.name.split(".").pop().toLowerCase(),
          dataUrl: null, // mare → nu salvăm conținutul
          stored: false,
          note: "Fișier prea mare pentru stocare în browser. Păstrează-l pe calculator.",
          addedAt: new Date().toISOString(),
        };
        setAtasamente([...atasamente, ata]);
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const ata = {
          id: Date.now() + Math.random(),
          name: file.name,
          size: file.size,
          type: file.type || "application/octet-stream",
          ext: file.name.split(".").pop().toLowerCase(),
          dataUrl: e.target.result,
          stored: true,
          addedAt: new Date().toISOString(),
        };
        setAtasamente([...atasamente, ata]);
      };
      reader.onerror = () => alert(`Eroare la citirea ${file.name}`);
      reader.readAsDataURL(file);
    });
  };

  const removeAt = (id) => {
    if (!confirm("Ștergi acest atașament?")) return;
    setAtasamente(atasamente.filter(a => a.id !== id));
  };

  const download = (a) => {
    if (!a.dataUrl) { alert("Acest fișier nu a fost stocat în aplicație. Caută-l pe calculator."); return; }
    const link = document.createElement("a");
    link.href = a.dataUrl;
    link.download = a.name;
    link.click();
  };

  const preview = (a) => {
    if (!a.dataUrl) { alert("Acest fișier nu poate fi previzualizat."); return; }
    setPreviewing(a);
  };

  const formatSize = (b) => b < 1024 ? `${b} B` : b < 1024*1024 ? `${(b/1024).toFixed(1)} KB` : `${(b/1024/1024).toFixed(2)} MB`;
  const getIcon = (ext) => ({
    pdf: "📄", dwg: "📐", dxf: "📐", step: "🧊", stp: "🧊", iges: "🧊", igs: "🧊", stl: "🧊", sldprt: "🔧", sldasm: "🔧",
    jpg: "🖼", jpeg: "🖼", png: "🖼", gif: "🖼", webp: "🖼", svg: "🖼",
    doc: "📝", docx: "📝", txt: "📝", xls: "📊", xlsx: "📊", csv: "📊", zip: "🗜", rar: "🗜",
  }[ext] || "📎");
  const isImage = (a) => ["jpg","jpeg","png","gif","webp","svg"].includes(a.ext);
  const isPDF = (a) => a.ext === "pdf";
  const is3D = (a) => ["step","stp","iges","igs","stl","sldprt","sldasm","obj","3ds"].includes(a.ext);
  const is2D = (a) => ["dwg","dxf","pdf"].includes(a.ext);

  return (
    <>
      {/* DROP ZONE */}
      <div
        onDragOver={e => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); handleFiles(e.dataTransfer.files); }}
        style={{
          border: `2px dashed ${drag ? T.accent : T.border}`,
          borderRadius: 8,
          padding: "16px 18px",
          background: drag ? "rgba(59,130,246,.05)" : T.bgInput,
          transition: "all .15s",
          textAlign: "center",
          cursor: "pointer",
        }}
        onClick={() => document.getElementById("atasament-input")?.click()}
      >
        <input id="atasament-input" type="file" multiple onChange={e => handleFiles(e.target.files)} style={{ display: "none" }}
          accept=".pdf,.dwg,.dxf,.step,.stp,.iges,.igs,.stl,.sldprt,.sldasm,.jpg,.jpeg,.png,.gif,.webp,.svg,.doc,.docx,.xls,.xlsx,.zip" />
        <div style={{ fontSize: 22, marginBottom: 4, opacity: .6 }}>📎</div>
        <div style={{ fontSize: 12, color: T.textMuted, fontWeight: 500 }}>
          {drag ? "Eliberează aici" : "Click sau trage fișiere aici"}
        </div>
        <div style={{ fontSize: 10, color: T.textFaint, marginTop: 4 }}>
          PDF, DWG, DXF, STEP, STL, JPG, PNG · max 5MB inline · max 8MB total
        </div>
      </div>

      {/* LIST ATAȘAMENTE */}
      {atasamente.length > 0 && (
        <div style={{ display:"flex", flexDirection:"column", gap:6, marginTop: 10 }}>
          {atasamente.map(a => (
            <div key={a.id} style={{
              display:"flex", alignItems:"center", gap:10, padding:"8px 12px",
              background:T.bgInput, border:`1px solid ${a.stored ? T.border : "rgba(249,115,22,.3)"}`,
              borderRadius:6
            }}>
              <span style={{ fontSize:18 }}>{getIcon(a.ext)}</span>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:12, color:T.text, fontWeight:500, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                  {a.name}
                  {is2D(a) && <span style={{ marginLeft:8, fontSize:9, background:"rgba(59,130,246,.15)", color:T.accent, padding:"1px 6px", borderRadius:3, letterSpacing:".5px" }}>2D</span>}
                  {is3D(a) && <span style={{ marginLeft:8, fontSize:9, background:"rgba(139,92,246,.15)", color:T.purple, padding:"1px 6px", borderRadius:3, letterSpacing:".5px" }}>3D</span>}
                  {isImage(a) && <span style={{ marginLeft:8, fontSize:9, background:"rgba(16,185,129,.15)", color:T.success, padding:"1px 6px", borderRadius:3, letterSpacing:".5px" }}>IMG</span>}
                </div>
                <div style={{ fontSize:10, color: a.stored ? T.textFaint : T.warning, marginTop:2 }}>
                  {formatSize(a.size)}
                  {!a.stored && " · ⚠ nestocat (fișier prea mare)"}
                </div>
              </div>
              <div style={{ display:"flex", gap:4 }}>
                {a.stored && (isImage(a) || isPDF(a)) && (
                  <button className="btn" onClick={(e)=>{ e.stopPropagation(); preview(a); }} title="Preview" style={{ background:T.border, color:T.textMuted, padding:"5px 9px", borderRadius:5, fontSize:11 }}>👁</button>
                )}
                {a.stored && (
                  <button className="btn" onClick={(e)=>{ e.stopPropagation(); download(a); }} title="Download" style={{ background:"rgba(59,130,246,.1)", color:T.accent, padding:"5px 9px", borderRadius:5, fontSize:11 }}>↓</button>
                )}
                <button className="btn" onClick={(e)=>{ e.stopPropagation(); removeAt(a.id); }} title="Șterge" style={{ background:"rgba(239,68,68,.1)", color:T.danger, padding:"5px 9px", borderRadius:5, fontSize:11 }}>✕</button>
              </div>
            </div>
          ))}
          <div style={{ fontSize:10, color:T.textFaint, textAlign:"right", marginTop:2 }}>
            Total: {formatSize(totalBytes)} · {atasamente.length} fișier{atasamente.length>1?"e":""}
          </div>
        </div>
      )}

      {/* PREVIEW MODAL */}
      {previewing && (
        <div className="mbg" onClick={e => e.target===e.currentTarget && setPreviewing(null)} style={{ zIndex: 300 }}>
          <div style={{ background:T.bgPanel, border:"1px solid #1a2035", borderRadius:10, width:"95vw", maxWidth:1100, height:"90vh", display:"flex", flexDirection:"column", overflow:"hidden" }}>
            <div style={{ padding:"12px 18px", borderBottom:"1px solid #1a2035", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <div>
                <div style={{ fontSize:13, fontWeight:600, color:T.text }}>{previewing.name}</div>
                <div style={{ fontSize:11, color:T.textFaint, marginTop:2 }}>{formatSize(previewing.size)} · adăugat {fmtD(previewing.addedAt)}</div>
              </div>
              <div style={{ display:"flex", gap:8 }}>
                <button className="btn" onClick={()=>download(previewing)} style={{ background:"rgba(59,130,246,.15)", color:T.accent, padding:"6px 14px", borderRadius:5, fontSize:12 }}>↓ Download</button>
                <button className="btn" onClick={()=>setPreviewing(null)} style={{ background:T.border, color:T.textMuted, padding:"6px 14px", borderRadius:5, fontSize:12 }}>✕ Închide</button>
              </div>
            </div>
            <div style={{ flex:1, background:"#000", overflow:"hidden", display:"flex", alignItems:"center", justifyContent:"center" }}>
              {isImage(previewing) && <img src={previewing.dataUrl} alt={previewing.name} style={{ maxWidth:"100%", maxHeight:"100%", objectFit:"contain" }} />}
              {isPDF(previewing) && <iframe src={previewing.dataUrl} title={previewing.name} style={{ width:"100%", height:"100%", border:"none", background:"#fff" }} />}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function EtapaTag({ etapa, T }) {
  const c=ETPA_CLR[etapa]||T.textFaint;
  return <span className="tag" style={{ background:c+"18", color:c, border:`1px solid ${c}35` }}>{etapa}</span>;
}
function Lbl({ children, style, T }) {
  return <div style={{ fontSize:11, color:T.textFaint, marginBottom:5, letterSpacing:".4px", ...style }}>{children}</div>;
}
function PH({ title, sub, children, T }) {
  return (
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end" }}>
      <div>
        <div style={{ fontSize:18, fontWeight:700, color:T.text, fontFamily:"'IBM Plex Sans',sans-serif" }}>{title}</div>
        {sub&&<div style={{ fontSize:12, color:T.textFaint, marginTop:2 }}>{sub}</div>}
      </div>
      {children}
    </div>
  );
}
