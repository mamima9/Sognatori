import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ROSTER } from "@/lib/sognatoriData";
import {
  getArabniteProgress,
  openDefaultPack,
  buyDefaultPack,
  sellDuplicateArtwork,
  claimAdliReward,
} from "@/lib/arabniteProgress";
import { loadArabniteCollection } from "@/lib/arabniteCards";
import ArabniteOnlineMarket from "@/components/game/ArabniteOnlineMarket";

const panelButton = {
  border: "1px solid #e8c46f",
  borderRadius: 10,
  padding: "10px 12px",
  background: "linear-gradient(135deg,#8d5bb2,#51366f)",
  color: "#fff5df",
  fontWeight: 950,
  cursor: "pointer",
};

export default function ArabniteCollectionPanel({ onClose }) {
  const [progress, setProgress] = useState({
    coins: 0,
    default_packs: 0,
    discovered_artwork_ids: [],
    duplicate_artwork_count: 0,
    adli_reward_claimed: false,
  });
  const [collection, setCollection] = useState({ coins: 0, cards: [] });
  const [reveal, setReveal] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [marketOpen, setMarketOpen] = useState(false);

  const refresh = useCallback(async () => {
    const [nextProgress, nextCollection] = await Promise.all([
      getArabniteProgress(),
      loadArabniteCollection(),
    ]);
    setProgress(nextProgress);
    setCollection(nextCollection);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getArabniteProgress(), loadArabniteCollection()])
      .then(([nextProgress, nextCollection]) => {
        if (!active) return;
        setProgress(nextProgress);
        setCollection(nextCollection);
      })
      .catch((loadError) => { if (active) setError(loadError?.message || "Album non disponibile."); });
    return () => { active = false; };
  }, []);

  const ownedCounts = useMemo(() => {
    const counts = {};
    (collection.cards || []).forEach((card) => { counts[card.card_id] = (counts[card.card_id] || 0) + 1; });
    return counts;
  }, [collection.cards]);

  const run = async (action) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try { await action(); }
    catch (actionError) { setError(actionError?.message || "Operazione non riuscita."); }
    finally { setBusy(false); }
  };

  const handleOpenPack = () => run(async () => {
    const result = await openDefaultPack();
    await refresh();
    const card = ROSTER.find((item) => item.id === result?.card_id);
    setReveal(card ? [{ ...card, isNew: Boolean(result.is_new) }] : []);
  });

  const handleBuyPack = () => run(async () => { await buyDefaultPack(); await refresh(); });
  const handleSellDuplicate = () => run(async () => { await sellDuplicateArtwork(); await refresh(); });
  const handleAdliReward = () => run(async () => {
    const instances = await claimAdliReward();
    await refresh();
    setReveal((instances || []).map((instance) => {
      const card = ROSTER.find((item) => item.id === instance.card_id);
      return card ? { ...card, serial_number: instance.serial_number, isNew: true } : null;
    }).filter(Boolean));
  });

  const discovered = new Set(progress.discovered_artwork_ids || []);
  const albumComplete = discovered.size === 64;

  return (
    <div role="dialog" aria-modal="true" aria-label="Album di Arabnite" style={{ position: "fixed", inset: 0, zIndex: 260, overflowY: "auto", background: "rgba(8,12,16,.96)", color: "#f7e9cd", padding: "max(18px,env(safe-area-inset-top)) 16px max(24px,env(safe-area-inset-bottom))" }}>
      <div style={{ maxWidth: 920, margin: "0 auto" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <div>
            <div style={{ color: "#f1cb7b", fontSize: 11, fontWeight: 950, letterSpacing: 3 }}>ARABNITE · COLLEZIONE</div>
            <h2 style={{ margin: "4px 0", fontSize: 28, fontWeight: 1000 }}>Album dei 64 Sognatori</h2>
            <div style={{ color: "#cdbb9c", fontSize: 12 }}>Artwork sbloccati e carte originali numerate sono due collezioni collegate ma distinte.</div>
          </div>
          <button onClick={onClose} style={{ ...panelButton, background: "#27342d" }}>CHIUDI ✕</button>
        </header>

        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(125px,1fr))", gap: 8, marginBottom: 14 }}>
          {[
            ["ARTWORK", (progress.discovered_artwork_ids || []).length + "/64"],
            ["BUSTINE", progress.default_packs || 0],
            ["MONETE", progress.coins || 0],
            ["DOPPIONI", progress.duplicate_artwork_count || 0],
            ["CARTE REALI", (collection.cards || []).length],
          ].map(([label, value]) => <div key={label} style={{ border: "1px solid #d6b77a55", borderRadius: 12, padding: 11, background: "#ffffff0b" }}><div style={{ color: "#d4bd91", fontSize: 9, fontWeight: 900, letterSpacing: 1.4 }}>{label}</div><div style={{ color: "#f3d48f", fontSize: 21, fontWeight: 1000 }}>{value}</div></div>)}
        </section>

        <section style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
          <button disabled={busy || Number(progress.default_packs || 0) < 1} onClick={handleOpenPack} style={{ ...panelButton, opacity: Number(progress.default_packs || 0) < 1 ? .45 : 1 }}>✦ APRI BUSTINA · 1 ARTWORK</button>
          <button disabled={busy} onClick={handleBuyPack} style={{ ...panelButton, background: "#805b35" }}>COMPRA BUSTINA · 60 MONETE</button>
          <button disabled={busy || Number(progress.duplicate_artwork_count || 0) < 1} onClick={handleSellDuplicate} style={{ ...panelButton, background: "#405d4c", opacity: Number(progress.duplicate_artwork_count || 0) < 1 ? .45 : 1 }}>VENDI DOPPIONE · +1 MONETA</button>
          <button disabled={busy || !albumComplete || progress.adli_reward_claimed} onClick={handleAdliReward} style={{ ...panelButton, background: "#6b4c85", opacity: !albumComplete || progress.adli_reward_claimed ? .45 : 1 }}>PREMIO ADLI · 3 CARTE ORIGINALI</button>
          <button onClick={() => setMarketOpen((value) => !value)} style={{ ...panelButton, background: "#354d59" }}>{marketOpen ? "CHIUDI MERCATO" : "APRI MERCATO CARTE"}</button>
        </section>

        {error && <div role="alert" style={{ marginBottom: 12, padding: 10, borderRadius: 10, background: "#652f2f", color: "#fff0e8" }}>{error}</div>}
        {busy && <div style={{ marginBottom: 12, color: "#e9cf96", fontSize: 12 }}>Sincronizzazione con la collezione…</div>}

        {reveal.length > 0 && <section style={{ border: "1px solid #e8c46f88", borderRadius: 14, padding: 12, marginBottom: 14, background: "linear-gradient(135deg,#5b3d76,#27223f)" }}>
          <div style={{ color: "#f7d887", fontWeight: 950, marginBottom: 8 }}>{reveal.some((card) => card.serial_number) ? "PREMIO DI ADLI · CARTE ORIGINALI" : "ARTWORK SBLOCCATO"}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(110px,1fr))", gap: 8 }}>
            {reveal.map((card, index) => <div key={card.id + "-" + index} style={{ textAlign: "center" }}><img src={card.img} alt={card.nome} style={{ width: "100%", height: 100, objectFit: "contain", background: "#ffffff16", borderRadius: 8 }}/><strong style={{ display: "block", fontSize: 11 }}>{card.nome}</strong><span style={{ fontSize: 9, color: "#9ff0c0" }}>{card.serial_number ? "CARTA ORIGINALE · #" + card.serial_number + "/100" : card.isNew ? "NUOVO ARTWORK" : "DOPPIONE"}</span></div>)}
          </div>
          <button onClick={() => setReveal([])} style={{ marginTop: 8, background: "transparent", color: "#f1dfbd", border: 0, textDecoration: "underline", cursor: "pointer" }}>Nascondi risultato</button>
        </section>}

        {marketOpen && <ArabniteOnlineMarket />}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 8 }}>
          {Array.from({ length: 64 }, (_, index) => {
            const card = ROSTER[index];
            if (!card) return null;
            const unlocked = discovered.has(card.id);
            return <div key={card.id} style={{ minWidth: 0, padding: 7, borderRadius: 10, border: "1px solid " + (unlocked ? "#d8b46b88" : "#ffffff20"), background: unlocked ? "linear-gradient(160deg,#57466b,#302c43)" : "#ffffff08", textAlign: "center" }}>
              <div style={{ height: 104, position: "relative", overflow: "hidden", borderRadius: 7, background: "linear-gradient(145deg,#221b35,#5a4773)" }}>
                <img src={card.img} alt={unlocked ? card.nome : "Artwork non ancora scoperto"} loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} style={{ width: "100%", height: "100%", objectFit: "contain", opacity: unlocked ? 1 : .25, filter: unlocked ? "none" : "grayscale(1) brightness(.7)" }}/>
                {!unlocked && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 24, fontWeight: 1000, color: "#f1dba9" }}>?</div>}
              </div>
              <strong style={{ display: "block", fontSize: 10, marginTop: 5, overflowWrap: "anywhere" }}>{unlocked ? card.nome : "???"}</strong>
              <span style={{ display: "block", fontSize: 9, color: "#d2c0a5" }}>{unlocked ? card.tipo + " · x" + (ownedCounts[card.id] || 0) : "Da scoprire"}</span>
            </div>;
          })}
        </div>
      </div>
    </div>
  );
}
