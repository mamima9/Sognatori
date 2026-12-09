import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  openTrustTrial,
  voteTrustTrialExclusion,
  submitTrustTrialTeam,
  cancelTrustTrial,
} from "@/lib/adventureTrustTrial";

const GOLD = "#f2cb83";
const PANEL = {
  width: "min(100%, 620px)",
  maxHeight: "min(88vh, 760px)",
  overflowY: "auto",
  padding: 22,
  borderRadius: 22,
  border: "1px solid #c8b17a66",
  background: "linear-gradient(145deg, rgba(38,57,45,.98), rgba(17,29,23,.99))",
  boxShadow: "0 24px 70px #000b",
  color: "#fff4df",
};
const button = {
  border: "1px solid #d6b77a88",
  borderRadius: 11,
  padding: "10px 13px",
  background: "linear-gradient(135deg,#f8d99a,#d7a95e)",
  color: "#18231b",
  fontWeight: 900,
  cursor: "pointer",
};
const secondary = { ...button, background: "#ffffff12", color: "#fff4df", border: "1px solid #ffffff30" };

export default function AdventureTrustTrialLobby({
  event,
  sessionId,
  userId,
  players = [],
  roster = [],
  onClose,
  onReady,
}) {
  const [roomId, setRoomId] = useState(null);
  const [room, setRoom] = useState(null);
  const [members, setMembers] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async (id) => {
    if (!id) return;
    const [roomResult, memberResult] = await Promise.all([
      supabase.from("adventure_trust_trial_rooms").select("*").eq("id", id).single(),
      supabase.from("adventure_trust_trial_players").select("*").eq("room_id", id).order("joined_at"),
    ]);
    if (roomResult.error) throw roomResult.error;
    if (memberResult.error) throw memberResult.error;
    setRoom(roomResult.data);
    setMembers(memberResult.data || []);
    const mine = (memberResult.data || []).find((player) => player.user_id === userId);
    if (mine) setSelected(mine.selected_sognatori || []);
    if (roomResult.data.status === "battle_ready") onReady?.(roomResult.data, memberResult.data || []);
  }, [userId, onReady]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    openTrustTrial(sessionId, event.cityId, event.dungeonBossId)
      .then(async (result) => {
        if (!active) return;
        const id = result?.room_id;
        if (!id) throw new Error("La stanza della prova non è stata creata.");
        setRoomId(id);
        await refresh(id);
      })
      .catch((openError) => { if (active) setError(openError?.message || "Impossibile aprire la lobby."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [sessionId, event.cityId, event.dungeonBossId, refresh]);

  useEffect(() => {
    if (!roomId) return undefined;
    const timer = window.setInterval(() => {
      refresh(roomId).catch((refreshError) => setError(refreshError?.message || "Aggiornamento lobby non riuscito."));
    }, 1800);
    return () => window.clearInterval(timer);
  }, [roomId, refresh]);

  const activeIds = room?.active_player_ids || [];
  const activeMembers = useMemo(() => members.filter((member) => activeIds.includes(member.user_id)), [members, activeIds]);
  const me = members.find((member) => member.user_id === userId);
  const myActive = activeIds.includes(userId);
  const playerName = (id) => {
    const player = players.find((item) => item.user_id === id);
    return player?.character_id || ("Giocatore " + String(id).slice(0, 6));
  };
  const maxMine = activeIds.length === 1 ? 4 : activeIds.length === 2 ? 2 : activeIds.length === 4 ? 1 : 2;
  const otherSelected = new Set(members.filter((member) => member.user_id !== userId).flatMap((member) => member.selected_sognatori || []));
  const twoAlreadyTaken = members.some((member) => member.user_id !== userId && (member.selected_sognatori || []).length === 2);
  const myLimit = activeIds.length === 3 && twoAlreadyTaken ? 1 : maxMine;

  const toggleSognatore = (id) => {
    setSelected((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : current.length < myLimit && !otherSelected.has(id) ? [...current, id] : current);
  };

  const vote = async (targetId) => {
    setBusy(true); setError("");
    try { await voteTrustTrialExclusion(roomId, targetId); await refresh(roomId); }
    catch (voteError) { setError(voteError?.message || "Voto non registrato."); }
    finally { setBusy(false); }
  };

  const submit = async () => {
    setBusy(true); setError("");
    try { await submitTrustTrialTeam(roomId, selected); await refresh(roomId); }
    catch (submitError) { setError(submitError?.message || "Squadra non registrata."); }
    finally { setBusy(false); }
  };

  const closeRoom = async () => {
    setBusy(true);
    try { if (roomId && room?.status !== "battle_ready") await cancelTrustTrial(roomId); onClose?.(); }
    catch (cancelError) { setError(cancelError?.message || "Non è stato possibile chiudere la lobby."); }
    finally { setBusy(false); }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="trust-trial-title" style={{ position: "absolute", inset: 0, zIndex: 90, display: "grid", placeItems: "center", padding: 14, background: "rgba(3,8,5,.82)", pointerEvents: "auto" }}>
      <section style={PANEL}>
        <div style={{ color: GOLD, fontSize: 10, fontWeight: 950, letterSpacing: 2 }}>PROVA DI FIDUCIA · {event.city || event.cityId}</div>
        <h2 id="trust-trial-title" style={{ color: GOLD, fontSize: 25, margin: "8px 0" }}>{event.traveler || event.name || "Il Guardiano"}</h2>
        <p style={{ color: "#d8dfce", fontSize: 13, lineHeight: 1.55, marginTop: 0 }}>Unitevi per affrontare il custode. La squadra sarà composta da quattro Sognatori.</p>
        {loading && <p>Connessione alla lobby…</p>}
        {error && <div role="alert" style={{ background: "#7a342d", padding: 10, borderRadius: 9, fontSize: 12, margin: "10px 0" }}>{error}</div>}
        {room && <>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: 11, borderRadius: 11, background: "#ffffff0c", fontSize: 12 }}>
            <strong>PARTECIPANTI · {members.length}/5</strong>
            <strong style={{ color: GOLD }}>{room.status === "voting" ? "VOTAZIONE" : room.status === "team_selection" ? "SCELTA SQUADRA" : room.status === "battle_ready" ? "SQUADRA PRONTA" : room.status.toUpperCase()}</strong>
          </div>
          <div style={{ display: "grid", gap: 7, margin: "12px 0" }}>
            {members.map((member) => <div key={member.user_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: 9, borderRadius: 9, background: "#ffffff09", fontSize: 12 }}>
              <span>{playerName(member.user_id)} {member.user_id === userId ? "· TU" : ""}</span>
              <span style={{ color: activeIds.includes(member.user_id) ? "#cfe5c5" : "#f2cb83" }}>{activeIds.includes(member.user_id) ? "IN SQUADRA" : room.excluded_player_id === member.user_id ? "ESCLUSO PER QUESTA PROVA" : room.status === "voting" ? "VOTO IN ATTESA" : "IN ATTESA"}</span>
            </div>)}
          </div>
          {room.status === "voting" && <>
            <h3 style={{ fontSize: 16, color: GOLD }}>Chi resta fuori questa volta?</h3>
            <p style={{ fontSize: 12, color: "#c5d0c2" }}>Tutti e cinque devono votare. In caso di parità entra in gioco una rotazione equa.</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(135px,1fr))", gap: 8 }}>
              {members.map((member) => <button key={member.user_id} type="button" disabled={busy || !!me?.vote_exclude_user_id} onClick={() => vote(member.user_id)} style={secondary}>{playerName(member.user_id)}</button>)}
            </div>
            {me?.vote_exclude_user_id && <p style={{ color: "#cfe5c5", fontSize: 12 }}>Voto registrato. Attendi gli altri giocatori…</p>}
          </>}
          {room.status === "team_selection" && <>
            {myActive ? <>
              <h3 style={{ fontSize: 16, color: GOLD }}>Scegli i tuoi Sognatori</h3>
              <p style={{ fontSize: 12, color: "#c5d0c2" }}>Selezionati da te: {selected.length}/{myLimit}. La squadra deve arrivare a quattro Sognatori unici.</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))", gap: 7, maxHeight: 260, overflowY: "auto" }}>
                {roster.map((character) => {
                  const active = selected.includes(character.id);
                  const unavailable = otherSelected.has(character.id);
                  return <button key={character.id} type="button" disabled={busy || unavailable || (!active && selected.length >= myLimit)} onClick={() => toggleSognatore(character.id)} style={{ ...secondary, textAlign: "left", borderColor: active ? GOLD : "#ffffff30", background: active ? "#d6b77a2a" : "#ffffff0c", opacity: unavailable ? .38 : 1 }}>
                    {active ? "✓ " : ""}{character.name || character.id}<span style={{ display: "block", fontSize: 10, opacity: .7 }}>{character.tipo || character.fazione || "Sognatore"}{unavailable ? " · già scelto" : ""}</span>
                  </button>;
                })}
              </div>
              <button type="button" disabled={busy || selected.length !== myLimit} onClick={submit} style={{ ...button, width: "100%", marginTop: 13 }}>CONFERMA I MIEI SOGNATORI</button>
            </> : <p style={{ color: "#f2cb83", fontSize: 13 }}>Questa volta sei fuori dalla squadra. Puoi seguire la scelta dei compagni.</p>}
            <p style={{ fontSize: 11, color: "#aeb9aa" }}>Conferme ricevute: {members.filter((member) => activeIds.includes(member.user_id) && (member.selected_sognatori || []).length > 0).length}/{activeIds.length}</p>
          </>}
          {room.status === "battle_ready" && <div style={{ padding: 14, borderRadius: 12, background: "#9bcf9b18", border: "1px solid #9bcf9b66" }}>
            <strong style={{ color: "#cfe5c5" }}>I quattro Sognatori sono stati assegnati.</strong>
            <p style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 0 }}>La lobby è pronta. Il collegamento alla battaglia multiplayer condivisa è il prossimo passaggio tecnico.</p>
          </div>}
        </>}
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
          <button type="button" onClick={closeRoom} disabled={busy} style={secondary}>{room?.status === "battle_ready" ? "CHIUDI" : "ANNULLA PROVA"}</button>
        </div>
      </section>
    </div>
  );
}
