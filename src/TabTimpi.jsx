import React, { useState, useRef, useMemo } from "react";

// ─── Puntea către aplicația de pontaj ────────────────────────────────────────
// Ofertarea și pontajul sunt două aplicații separate, pe bună dreptate: atelierul
// trebuie să poată ponta și când aceasta e oprită sau în lucru. Singura legătură
// sunt două fișiere JSON, dus-întors:
//   aici → atelier : lucrările de executat, care devin fișele cu QR
//   atelier → aici : timpii măsuraţi, care corectează coeficienţii
// Fără server, fără cont, fără internet în hală.

const FORMAT_LUCRARI = "bpt-lucrari/1";
const FORMAT_TIMPI   = "bpt-timpi/1";
const OPERATII = ["debitare", "strunjire", "frezare", "finisare", "tratament", "control"];

const codFisa = (ofertaId, reperId, operatie) =>
  `BPT|${ofertaId}|${reperId}|${operatie}`.slice(0, 100);

function descarca(nume, continut) {
  const b = new Blob([continut], { type: "application/json" });
  const u = URL.createObjectURL(b);
  const a = document.createElement("a");
  a.href = u; a.download = nume; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}

const median = (v) => {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

export default function TabTimpi({ oferte, timpiReali, setTimpiReali, tarife, setTarife, showToast, T }) {
  const [ofId, setOfId] = useState(oferte[0]?.id != null ? String(oferte[0].id) : "");
  const [opSel, setOpSel] = useState(["frezare", "control"]);
  const fis = useRef(null);
  const of = oferte.find(o => String(o.id) === ofId);

  const card = { background:T.bgPanel, border:`1px solid ${T.border}`, borderRadius:10, padding:18 };
  const lbl  = { fontSize:11, color:T.textDim, fontWeight:700, marginBottom:8, textTransform:"uppercase", letterSpacing:.4 };

  // ── dus: lucrările ──
  const exportaLucrari = () => {
    if (!of) return;
    const lucrari = (of.repere || []).flatMap(r => opSel.map(op => ({
      cod: codFisa(of.id, r.id, op),
      oferta: String(of.nr || of.id), reper: String(r.id), operatie: op,
      numePiesa: r.numePiesa || String(r.id),
      qty: Number(r.qty) || 1,
      timpEstimatMin: r.timpMin != null ? Math.round(r.timpMin * 10) / 10 : null,
      client: of.clientNume || "", termen: of.termen || "",
    })));
    if (!lucrari.length) return showToast("Oferta nu are repere sau nicio operație bifată", "err");
    descarca(`lucrari-${of.nr || of.id}.json`,
      JSON.stringify({ format: FORMAT_LUCRARI, exportat: new Date().toISOString(), lucrari }, null, 1));
    showToast(`${lucrari.length} lucrări exportate`);
  };

  // ── întors: timpii ──
  const importaTimpi = async (f) => {
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (d.format !== FORMAT_TIMPI || !Array.isArray(d.timpi))
        throw new Error("Fișier nerecunoscut — aștept un export de timpi din aplicația de pontaj.");
      setTimpiReali(d);
      showToast(`${d.timpi.length} repere măsurate, importate`);
    } catch (e) { showToast(e.message || String(e), "err"); }
  };

  const analiza = useMemo(() => {
    const t = timpiReali?.timpi || [];
    const cu = t.filter(x => x.minPeBucata != null && x.timpEstimatMin != null && x.timpEstimatMin > 0);
    const rap = cu.map(x => x.minPeBucata / x.timpEstimatMin);
    return { randuri: t, cu, raportMedian: median(rap), n: rap.length };
  }, [timpiReali]);

  const corectieCurenta = Number(tarife?.corectieTimp) || 1;
  const aplica = () => {
    if (!analiza.raportMedian) return;
    const v = Math.min(3, Math.max(0.4, Math.round(analiza.raportMedian * 100) / 100));
    setTarife(p => ({ ...p, corectieTimp: v }));
    showToast(`Coeficientul de timp e acum ${v.toFixed(2)}× — toate ofertele noi îl folosesc`);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16, maxWidth:860 }}>

      <div style={card}>
        <div style={{ fontSize:14, fontWeight:700, marginBottom:6 }}>Cum circulă datele</div>
        <div style={{ fontSize:12.5, color:T.textMuted, lineHeight:1.7 }}>
          Pontajul e o aplicație separată, care rulează pe tableta din atelier și merge și fără internet.
          De aici trimiți <b style={{ color:T.text }}>lucrările</b> (devin fișele cu QR),
          de acolo aduci <b style={{ color:T.text }}>timpii măsurați</b>. Atât.
        </div>
      </div>

      {/* ── DUS ── */}
      <div style={card}>
        <div style={lbl}>1 · Trimite lucrările în atelier</div>
        <select value={ofId} onChange={e => setOfId(e.target.value)}
          style={{ width:"100%", padding:"11px 12px", borderRadius:8, border:`1px solid ${T.border}`,
                   background:T.bgInput, color:T.text, fontSize:14, marginBottom:14 }}>
          {oferte.map(o => (
            <option key={o.id} value={String(o.id)}>
              {o.nr || o.id} — {o.clientNume || ""} ({(o.repere || []).length} repere)
            </option>
          ))}
        </select>

        <div style={lbl}>Operații care chiar trec prin posturi separate</div>
        <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:12 }}>
          {OPERATII.map(op => {
            const on = opSel.includes(op);
            return (
              <button key={op} className="btn"
                onClick={() => setOpSel(on ? opSel.filter(x => x !== op) : [...opSel, op])}
                style={{ background: on ? T.accent : T.bgHover, color: on ? "#fff" : T.textMuted,
                         padding:"8px 14px", borderRadius:7, fontSize:12.5, fontWeight:600 }}>
                {on ? "✓ " : ""}{op}
              </button>
            );
          })}
        </div>
        <div style={{ fontSize:12, color:T.textDim, marginBottom:14 }}>
          {(of?.repere || []).length} repere × {opSel.length} operații ={" "}
          <b style={{ color:T.textMuted }}>{(of?.repere || []).length * opSel.length} fișe</b>.
          Bifează doar ce se pontează separat — fiecare fișă în plus e o hârtie şi o scanare în plus.
        </div>
        <button className="btn" onClick={exportaLucrari} disabled={!of}
          style={{ background:T.accent, color:"#fff", padding:"12px 20px", borderRadius:8,
                   fontSize:14, fontWeight:700, opacity: of ? 1 : .5 }}>
          ↓ Exportă lucrările
        </button>
      </div>

      {/* ── ÎNTORS ── */}
      <div style={card}>
        <div style={lbl}>2 · Adu timpii din atelier</div>
        <input ref={fis} type="file" accept=".json,application/json" style={{ display:"none" }}
          onChange={e => importaTimpi(e.target.files[0])} />
        <button className="btn" onClick={() => fis.current?.click()}
          style={{ background:T.bgHover, color:T.text, padding:"12px 20px", borderRadius:8,
                   fontSize:14, fontWeight:700, marginBottom: timpiReali ? 16 : 0 }}>
          ↑ Încarcă fișierul de timpi
        </button>
        {timpiReali && (
          <div style={{ fontSize:12, color:T.textDim }}>
            Ultimul import: {new Date(timpiReali.exportat).toLocaleString("ro-RO")} ·{" "}
            {timpiReali.timpi.length} repere
          </div>
        )}
      </div>

      {/* ── CORECȚIA ── */}
      {analiza.raportMedian != null && (
        <div style={{ ...card, borderColor: analiza.raportMedian > 1.15 ? T.warn : T.success }}>
          <div style={lbl}>3 · Corecția</div>
          <div style={{ fontSize:32, fontWeight:900,
                        color: analiza.raportMedian > 1.15 ? T.warn : T.success, marginBottom:6 }}>
            {analiza.raportMedian.toFixed(2)}×
          </div>
          <div style={{ fontSize:13, color:T.textMuted, lineHeight:1.7, marginBottom:16 }}>
            Atât durează în realitate, față de cât estimează modelul, pe {analiza.n}{" "}
            {analiza.n === 1 ? "reper" : "repere"}.
            {analiza.n < 15 && <> <b style={{ color:T.warn }}>Încă puține</b> — sub vreo 15 repere
            cifra sare de la o zi la alta. Mai lasă să se adune.</>}
          </div>
          <div style={{ display:"flex", gap:12, alignItems:"center", flexWrap:"wrap" }}>
            <button className="btn" onClick={aplica}
              style={{ background:T.accent, color:"#fff", padding:"12px 20px", borderRadius:8, fontSize:14, fontWeight:700 }}>
              Aplică la ofertele noi
            </button>
            <div style={{ fontSize:12.5, color:T.textDim }}>
              acum se folosește <b style={{ color:T.textMuted }}>{corectieCurenta.toFixed(2)}×</b>
              {corectieCurenta !== 1 && (
                <button className="btn" onClick={() => { setTarife(p => ({ ...p, corectieTimp: 1 })); showToast("Corecție anulată"); }}
                  style={{ background:"none", color:T.accent, padding:"0 0 0 10px", fontSize:12.5, fontWeight:600 }}>
                  anulează
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── TABELUL ── */}
      {analiza.randuri.length > 0 && (
        <div style={{ ...card, overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13, minWidth:600 }}>
            <thead><tr style={{ color:T.textDim, fontSize:11, textAlign:"left" }}>
              <th style={{ padding:"6px 4px" }}>Reper</th><th>Operație</th><th>Buc</th>
              <th>Pregătire</th><th>Real/buc</th><th>Estimat/buc</th><th>Raport</th>
            </tr></thead>
            <tbody>
              {analiza.randuri.map(x => {
                const r = x.minPeBucata != null && x.timpEstimatMin ? x.minPeBucata / x.timpEstimatMin : null;
                return (
                  <tr key={x.cod} style={{ borderTop:`1px solid ${T.border}` }}>
                    <td style={{ padding:"8px 4px", fontWeight:600 }}>{x.numePiesa}</td>
                    <td style={{ color:T.textDim }}>{x.operatie || "—"}</td>
                    <td style={{ color:T.textMuted }}>{x.qty}</td>
                    <td style={{ color:T.textMuted }}>{x.pregatireMin} min</td>
                    <td style={{ fontWeight:600 }}>{x.minPeBucata ?? "—"} min</td>
                    <td style={{ color:T.textDim }}>{x.timpEstimatMin ?? "—"}</td>
                    <td style={{ fontWeight:700, color: r == null ? T.textDim : r > 1.15 ? T.warn : T.success }}>
                      {r != null ? `${r.toFixed(2)}×` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
