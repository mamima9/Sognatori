import React from "react";

const panel = {
  width: "min(100%, 560px)",
  borderRadius: 22,
  border: "1px solid rgba(226,190,126,.55)",
  background: "linear-gradient(145deg, rgba(35,52,43,.98), rgba(13,23,19,.98))",
  color: "#fff4df",
  padding: 22,
  boxShadow: "0 24px 70px rgba(0,0,0,.62)",
};

export default function AdventureWorldSystems({ activity, landmark, busy = false, result = null, onAnswer, onClose }) {
  if (!activity) return null;
  const completed = Boolean(result?.correct || result?.already_claimed);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="city-activity-title" style={{ position: "absolute", inset: 0, zIndex: 55, display: "grid", placeItems: "center", padding: 16, background: "rgba(3,8,6,.78)" }}>
      <section style={panel}>
        <div style={{ color: "#e5bd7c", fontSize: 10, fontWeight: 950, letterSpacing: 2 }}>PROVA DELLA CITTÀ · {landmark || "LUOGO SPECIALE"}</div>
        <h2 id="city-activity-title" style={{ margin: "10px 0", color: "#f3d49b", fontSize: 25, fontWeight: 950 }}>{activity.title}</h2>
        <p style={{ lineHeight: 1.65, marginBottom: 18 }}>{activity.prompt}</p>
        {result?.already_claimed && <p role="status" style={{ color: "#b9e5bd", marginBottom: 14 }}>La squadra ha già completato questa prova. Il sigillo è custodito nella progressione condivisa.</p>}
        {result?.correct && <p role="status" style={{ color: "#b9e5bd", marginBottom: 14 }}>Risposta corretta! +1 Sigillo della Città registrato per la squadra.</p>}
        {result?.correct === false && <p role="alert" style={{ color: "#ffd1a8", marginBottom: 14 }}>Non è la soluzione. Osserva il luogo e riprova.</p>}
        {!completed && <div style={{ display: "grid", gap: 9 }}>
          {activity.choices.map((choice, index) => (
            <button key={index} type="button" disabled={busy} onClick={() => onAnswer?.(index)} style={{ border: "1px solid rgba(226,190,126,.35)", borderRadius: 12, padding: "12px 14px", textAlign: "left", color: "#fff4df", background: "rgba(255,255,255,.06)", fontWeight: 750, cursor: busy ? "wait" : "pointer", opacity: busy ? .65 : 1 }}>
              <span style={{ color: "#e5bd7c", marginRight: 10 }}>{String.fromCharCode(65 + index)}.</span>{choice}
            </button>
          ))}
        </div>}
        <button type="button" onClick={onClose} style={{ marginTop: 16, width: "100%", border: 0, borderRadius: 12, padding: 12, background: "#d9b777", color: "#17221b", fontWeight: 950 }}>{completed ? "CONTINUA L'AVVENTURA" : "TORNA A ESPLORARE"}</button>
      </section>
    </div>
  );
}
