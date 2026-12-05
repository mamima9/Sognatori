import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

const PANEL = {
  position: "absolute",
  top: 84,
  right: 12,
  zIndex: 32,
  width: "min(310px, calc(100vw - 24px))",
  padding: 14,
  borderRadius: 16,
  border: "1px solid #e68a5c99",
  background: "linear-gradient(145deg, #321f20f5, #171b19f5)",
  color: "#fff0df",
  boxShadow: "0 14px 40px #0009",
};

const BUTTON = {
  width: "100%",
  border: "1px solid #ffbd8b88",
  borderRadius: 10,
  padding: "10px 12px",
  background: "linear-gradient(135deg, #f6a16c, #c75c45)",
  color: "#211714",
  fontWeight: 950,
  cursor: "pointer",
};

export default function InfameRolePanel({ sessionId, session, cityId, progression, onChanged }) {
  const [role, setRole] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const isInfameCampaign = session?.world_state?.difficulty === "infame";

  const loadRole = useCallback(async () => {
    if (!sessionId || !isInfameCampaign || session?.status !== "playing") {
      setRole(null);
      return;
    }
    const { data, error: roleError } = await supabase.rpc("adventure_world_get_infame_role", {
      p_session_id: sessionId,
    });
    if (roleError) {
      setError(roleError.message || "Non è stato possibile verificare il ruolo segreto.");
      return;
    }
    setRole(data || null);
    setError("");
  }, [sessionId, isInfameCampaign, session?.status]);

  useEffect(() => {
    let active = true;
    if (!sessionId || !isInfameCampaign || session?.status !== "playing") {
      setRole(null);
      return undefined;
    }
    supabase.rpc("adventure_world_get_infame_role", { p_session_id: sessionId })
      .then(({ data, error: roleError }) => {
        if (!active) return;
        if (roleError) setError(roleError.message || "Ruolo segreto non disponibile.");
        else setRole(data || null);
      });
    return () => { active = false; };
  }, [sessionId, isInfameCampaign, session?.status]);

  const quest = progression?.resident_quests?.[cityId];
  const questProgress = Number(quest?.progress) || 0;
  const sabotagedCities = useMemo(
    () => Array.isArray(role?.sabotaged_city_ids) ? role.sabotaged_city_ids : [],
    [role?.sabotaged_city_ids],
  );
  const alreadySabotaged = sabotagedCities.includes(cityId);
  const defeatedBosses = Array.isArray(progression?.defeated_faction_leaders) ? progression.defeated_faction_leaders : [];
  const infameOutcome = progression?.infame_outcome;
  const adventurersWon = infameOutcome === "adventurers_won" || defeatedBosses.length >= 11;
  const infameWon = infameOutcome === "infame_won";
  const canSabotage = quest?.status === "accepted" && questProgress > 0 && !alreadySabotaged && !role?.completed && !adventurersWon && !infameWon;

  const sabotage = async () => {
    if (!canSabotage || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { data, error: actionError } = await supabase.rpc("adventure_world_infame_sabotage", {
        p_session_id: sessionId,
        p_city_id: cityId,
      });
      if (actionError) throw actionError;
      await loadRole();
      onChanged?.();
      setNotice(data?.completed
        ? "Piano segreto completato: hai sabotato tre città."
        : "Sabotaggio riuscito: una risorsa è tornata disponibile e l'incarico ha perso un progresso.");
    } catch (actionError) {
      setNotice("");
      setError(actionError?.message || "Sabotaggio non riuscito.");
    } finally {
      setBusy(false);
    }
  };

  if (!isInfameCampaign || session?.status !== "playing") return null;
  if (error && !role) {
    return (
      <aside style={{ ...PANEL, borderColor: "#e68a5c99" }} role="alert">
        <strong style={{ color: "#ffb17e", fontSize: 12 }}>MODALITÀ INFAME NON DISPONIBILE</strong>
        <p style={{ margin: "7px 0 0", color: "#f0d7c6", fontSize: 11, lineHeight: 1.45 }}>
          Verifica che la migration 202612060006_adventure_world_infame_mode.sql sia stata applicata in Supabase.
        </p>
      </aside>
    );
  }
  if (!role?.is_infame) return null;

  return (
    <aside style={PANEL} aria-label="Ruolo segreto Modalità Infame">
      <div style={{ color: "#ffb17e", fontSize: 10, fontWeight: 950, letterSpacing: 2 }}>✦ RUOLO SEGRETO · SOLO TU</div>
      <h2 style={{ margin: "5px 0 7px", fontSize: 20, fontWeight: 1000 }}>SEI L'INFAME</h2>
      <p style={{ margin: "0 0 11px", color: "#f0d7c6", fontSize: 12, lineHeight: 1.5 }}>
        Sei alleato segretamente del Capo Fazione. Sabota gli incarichi degli avventurieri in tre città diverse senza farti scoprire. Ogni sabotaggio annulla un progresso e fa ricomparire una risorsa da raccogliere.
      </p>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, marginBottom: 8 }}>
        <span>PIANO SEGRETO</span>
        <strong style={{ color: role.completed ? "#a8e0ac" : "#ffbd8b" }}>{Math.min(3, Number(role.plan_progress) || 0)}/3 città</strong>
      </div>
      <div style={{ height: 7, borderRadius: 99, background: "#ffffff20", overflow: "hidden", marginBottom: 12 }}>
        <div style={{ width: Math.min(100, (Number(role.plan_progress) || 0) / 3 * 100) + "%", height: "100%", background: "#f39a68", transition: "width .2s ease" }} />
      </div>
      {adventurersWon ? (
        <div style={{ borderRadius: 10, padding: 10, background: "#632f2b", color: "#ffe0d7", fontSize: 12, fontWeight: 850 }}>
          SCONFITTA · Gli avventurieri hanno sconfitto tutti gli 11 Capi Fazione.
        </div>
      ) : infameWon || role.completed ? (
        <div style={{ borderRadius: 10, padding: 10, background: "#31543c", color: "#d7f3d9", fontSize: 12, fontWeight: 850 }}>
          VITTORIA INFAME · Il Capo Fazione ha prevalso grazie al tuo piano.
        </div>
      ) : (
        <>
          <div style={{ color: "#d7c3b4", fontSize: 11, lineHeight: 1.45, marginBottom: 9 }}>
            {alreadySabotaged
              ? "Hai già sabotato l'incarico di questa città. Spostati in un'altra città."
              : quest?.status !== "accepted"
                ? "Attendi che un avventuriero accetti un incarico in questa città."
                : questProgress < 1
                  ? "L'incarico non ha ancora progressi da compromettere."
                  : "Incarico attivo: " + questProgress + "/3 progressi. Puoi sottrarne uno."}
          </div>
          <button type="button" style={{ ...BUTTON, opacity: canSabotage && !busy ? 1 : .45 }} disabled={!canSabotage || busy} onClick={sabotage}>
            {busy ? "SABOTAGGIO…" : "☠ SABOTA INCARICO"}
          </button>
        </>
      )}
      {notice && <p role="status" style={{ margin: "9px 0 0", color: "#b9e5bd", fontSize: 11, lineHeight: 1.4 }}>{notice}</p>}
      {error && <p role="alert" style={{ margin: "9px 0 0", color: "#ffd1b8", fontSize: 11, lineHeight: 1.4 }}>{error}</p>}
    </aside>
  );
}
