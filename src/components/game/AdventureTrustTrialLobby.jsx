import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  openTrustTrial,
  voteTrustTrialExclusion,
  submitTrustTrialTeam,
} from "@/lib/adventureTrustTrial";

const GOLD = "#f2cb83";
const PANEL = {
  width: "min(100%, 760px)", maxHeight: "min(92vh, 900px)", overflowY: "auto",
  padding: 22, borderRadius: 22, border: "1px solid #c8b17a66",
  background: "linear-gradient(145deg, rgba(38,57,45,.98), rgba(17,29,23,.99))",
  boxShadow: "0 24px 70px #000b", color: "#fff4df",
};
const button = {
  border: "1px solid #d6b77a88", borderRadius: 11, padding: "10px 13px",
  background: "linear-gradient(135deg,#f8d99a,#d7a95e)", color: "#18231b",
  fontWeight: 900, cursor: "pointer",
};
const secondary = { ...button, background: "#ffffff12", color: "#fff4df", border: "1px solid #ffffff30" };
const card = { padding: 12, borderRadius: 12, background: "#ffffff0c", border: "1px solid #ffffff18" };
const alive = (s) => s && !s.fainted && Number(s.hp) > 0;
const displayName = (s) => s?.nome || s?.name || s?.id || "Sognatore";

export default function AdventureTrustTrialLobby({ event, sessionId, userId, players = [], roster = [], onClose }) {
  const [roomId, setRoomId] = useState(null);
  const [room, setRoom] = useState(null);
  const [members, setMembers] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selectionDirtyRef = useRef(false);
  const startingRef = useRef(false);
  const resolvingRef = useRef(false);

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
    const mine = (memberResult.data || []).find((p) => p.user_id === userId);
    if (mine && !selectionDirtyRef.current) setSelected(mine.selected_sognatori || []);
  }, [userId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    openTrustTrial(sessionId, event.cityId, event.dungeonBossId)
      .then(async (result) => {
        if (!active) return;
        if (!result?.room_id) throw new Error("La stanza della prova non è stata creata.");
        setRoomId(result.room_id);
        await refresh(result.room_id);
      })
      .catch((e) => { if (active) setError(e?.message || "Impossibile aprire la lobby."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [sessionId, event.cityId, event.dungeonBossId, refresh]);

  useEffect(() => {
    if (!roomId) return undefined;
    const timer = window.setInterval(() => refresh(roomId).catch((e) => setError(e?.message || "Aggiornamento non riuscito.")), 1300);
    return () => window.clearInterval(timer);
  }, [roomId, refresh]);

  useEffect(() => {
    if (room?.status !== "battle_ready" || !roomId || startingRef.current) return;
    startingRef.current = true;
    setBusy(true);
    supabase.functions.invoke("adventure-trust-trial-engine", { body: { mode: "start", roomId } })
      .then(({ data, error: invokeError }) => {
        if (invokeError) throw invokeError;
        if (data?.error) throw new Error(data.error);
        return refresh(roomId);
      })
      .catch((e) => setError(e?.message || "Avvio della battaglia non riuscito."))
      .finally(() => { startingRef.current = false; setBusy(false); });
  }, [room?.status, roomId, refresh]);

  const activePlayerIds = room?.active_player_ids || [];
  const me = members.find((p) => p.user_id === userId);
  const myActive = activePlayerIds.includes(userId);
  const playerName = (id) => players.find((p) => p.user_id === id)?.character_id || ("Giocatore " + String(id).slice(0, 6));
  const maxMine = activePlayerIds.length === 1 ? 4 : activePlayerIds.length === 2 ? 2 : activePlayerIds.length === 4 ? 1 : 2;
  const otherSelected = new Set(members.filter((p) => p.user_id !== userId).flatMap((p) => p.selected_sognatori || []));
  const twoAlreadyTaken = members.some((p) => p.user_id !== userId && (p.selected_sognatori || []).length === 2);
  const myLimit = activePlayerIds.length === 3 && twoAlreadyTaken ? 1 : maxMine;

  const toggleSognatore = (id) => {
    selectionDirtyRef.current = true;
    setSelected((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : current.length < myLimit && !otherSelected.has(id) ? [...current, id] : current);
  };
  const vote = async (targetId) => {
    setBusy(true); setError("");
    try { await voteTrustTrialExclusion(roomId, targetId); await refresh(roomId); }
    catch (e) { setError(e?.message || "Voto non registrato."); }
    finally { setBusy(false); }
  };
  const submitTeam = async () => {
    setBusy(true); setError("");
    try { await submitTrustTrialTeam(roomId, selected); selectionDirtyRef.current = false; await refresh(roomId); }
    catch (e) { setError(e?.message || "Squadra non registrata."); }
    finally { setBusy(false); }
  };

  const battle = room?.battle_state || {};
  const playerTeam = battle.player_team || [];
  const enemyTeam = battle.enemy_team || [];
  const activeAllies = (battle.active_player_ids || []).map((id) => playerTeam.find((s) => s.id === id)).filter(Boolean);
  const activeEnemies = (battle.active_enemy_ids || []).map((id) => enemyTeam.find((s) => s.id === id)).filter(Boolean);
  const bench = playerTeam.filter((s) => !(battle.active_player_ids || []).includes(s.id) && alive(s));
  const mySelectedIds = new Set(me?.selected_sognatori || []);
  const myActors = activeAllies.filter((s) => mySelectedIds.has(s.id) && alive(s));
  const submittedActions = battle.actions || {};

  const sendAction = async (actor, action) => {
    if (busy || submittedActions[actor.id]) return;
    setBusy(true); setError("");
    try {
      const { data, error: rpcError } = await supabase.rpc("adventure_trust_trial_submit_action", {
        p_room_id: roomId, p_actor_id: actor.id, p_action: action,
      });
      if (rpcError) throw rpcError;
      await refresh(roomId);
      if (data?.ready && !resolvingRef.current) {
        resolvingRef.current = true;
        const { data: resolved, error: resolveError } = await supabase.functions.invoke("adventure-trust-trial-engine", {
          body: { mode: "resolve", roomId },
        });
        if (resolveError) throw resolveError;
        if (resolved?.error) throw new Error(resolved.error);
        await refresh(roomId);
      }
    } catch (e) { setError(e?.message || "Mossa non registrata."); }
    finally { resolvingRef.current = false; setBusy(false); }
  };

  const closeRoom = () => onClose?.();

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="trust-trial-title" style={{ position: "absolute", inset: 0, zIndex: 90, display: "grid", placeItems: "center", padding: 14, background: "rgba(3,8,5,.86)", pointerEvents: "auto" }}>
      <section style={PANEL}>
        <div style={{ color: GOLD, fontSize: 10, fontWeight: 950, letterSpacing: 2 }}>PROVA DI FIDUCIA · {event.city || event.cityId}</div>
        <h2 id="trust-trial-title" style={{ color: GOLD, fontSize: 25, margin: "8px 0" }}>{event.traveler || event.name || "Il Guardiano"}</h2>
        {loading && <p>Connessione alla lobby…</p>}
        {error && <div role="alert" style={{ background: "#7a342d", padding: 10, borderRadius: 9, fontSize: 12, margin: "10px 0" }}>{error}</div>}
        {room && <>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: 11, borderRadius: 11, background: "#ffffff0c", fontSize: 12 }}>
            <strong>PARTECIPANTI · {members.length}/5</strong>
            <strong style={{ color: GOLD }}>{room.status === "voting" ? "VOTAZIONE" : room.status === "team_selection" ? "SCELTA SQUADRA" : room.status === "battle_ready" ? "AVVIO BATTAGLIA…" : room.status === "resolving" ? "RISOLUZIONE TURNO…" : room.status === "battle" ? "BATTAGLIA · TURNO " + (battle.turn || room.turn_number) : room.status === "won" ? "VITTORIA" : room.status === "lost" ? "SCONFITTA" : room.status.toUpperCase()}</strong>
          </div>
          {room.status !== "battle" && room.status !== "resolving" && room.status !== "won" && room.status !== "lost" && <div style={{ display: "grid", gap: 7, margin: "12px 0" }}>
            {members.map((member) => <div key={member.user_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: 9, borderRadius: 9, background: "#ffffff09", fontSize: 12 }}>
              <span>{playerName(member.user_id)} {member.user_id === userId ? "· TU" : ""}</span>
              <span style={{ color: activePlayerIds.includes(member.user_id) ? "#cfe5c5" : "#f2cb83" }}>{activePlayerIds.includes(member.user_id) ? "IN SQUADRA" : room.excluded_player_id === member.user_id ? "ESCLUSO PER QUESTA PROVA" : room.status === "voting" ? "VOTO IN ATTESA" : "IN ATTESA"}</span>
            </div>)}
          </div>}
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
                    {active ? "✓ " : ""}{displayName(character)}<span style={{ display: "block", fontSize: 10, opacity: .7 }}>{character.tipo || character.fazione || "Sognatore"}{unavailable ? " · già scelto" : ""}</span>
                  </button>;
                })}
              </div>
              <button type="button" disabled={busy || selected.length !== myLimit} onClick={submitTeam} style={{ ...button, width: "100%", marginTop: 13 }}>CONFERMA I MIEI SOGNATORI</button>
            </> : <p style={{ color: "#f2cb83", fontSize: 13 }}>Questa volta sei fuori dalla squadra. Puoi seguire la scelta dei compagni.</p>}
            <p style={{ fontSize: 11, color: "#aeb9aa" }}>Conferme ricevute: {members.filter((m) => activePlayerIds.includes(m.user_id) && (m.selected_sognatori || []).length > 0).length}/{activePlayerIds.length}</p>
          </>}
          {room.status === "battle_ready" && <div style={{ ...card, borderColor: "#9bcf9b66" }}><strong style={{ color: "#cfe5c5" }}>Squadra completa: sto inizializzando il combattimento condiviso…</strong></div>}
          {(room.status === "battle" || room.status === "resolving" || room.status === "won" || room.status === "lost") && <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 14 }}>
              <div style={card}>
                <strong style={{ color: "#bfe5c0", fontSize: 11 }}>SQUADRA DEI SOGNATORI</strong>
                {activeAllies.map((s) => <div key={s.id} style={{ marginTop: 9, padding: 8, borderRadius: 9, background: "#0003", opacity: alive(s) ? 1 : .45 }}>
                  <strong style={{ fontSize: 12 }}>{displayName(s)}</strong>
                  <div style={{ height: 6, background: "#ffffff20", borderRadius: 9, margin: "6px 0" }}><div style={{ width: Math.max(0, Math.min(100, Number(s.hp) / Number(s.hpMax || 20) * 100)) + "%", height: "100%", borderRadius: 9, background: "#92d39a" }} /></div>
                  <small>{s.hp}/{s.hpMax} HP {mySelectedIds.has(s.id) ? "· TUO" : ""}</small>
                </div>)}
                <div style={{ fontSize: 10, color: "#bdc9b8", marginTop: 8 }}>Panchina: {bench.map(displayName).join(", ") || "vuota"}</div>
              </div>
              <div style={card}>
                <strong style={{ color: "#ffb2a1", fontSize: 11 }}>CUSTODI</strong>
                {activeEnemies.map((s) => <div key={s.id} style={{ marginTop: 9, padding: 8, borderRadius: 9, background: "#0003", opacity: alive(s) ? 1 : .45 }}>
                  <strong style={{ fontSize: 12 }}>{displayName(s)}</strong>
                  <div style={{ height: 6, background: "#ffffff20", borderRadius: 9, margin: "6px 0" }}><div style={{ width: Math.max(0, Math.min(100, Number(s.hp) / Number(s.hpMax || 20) * 100)) + "%", height: "100%", borderRadius: 9, background: "#df8d82" }} /></div>
                  <small>{s.hp}/{s.hpMax} HP</small>
                </div>)}
                <div style={{ fontSize: 10, color: "#bdc9b8", marginTop: 8 }}>Custodi rimasti: {enemyTeam.filter(alive).length}/4</div>
              </div>
            </div>
            {room.status === "battle" && myActors.length > 0 && <div style={{ ...card, marginTop: 12 }}>
              <strong style={{ color: GOLD }}>LE TUE MOSSE · scegli un'azione per ogni Sognatore attivo</strong>
              {myActors.map((actor) => <div key={actor.id} style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid #ffffff18" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                  <strong>{displayName(actor)}</strong>
                  {submittedActions[actor.id] && <span style={{ color: "#a8d7a4", fontSize: 10 }}>MOSSA INVIATA</span>}
                </div>
                {!submittedActions[actor.id] && <>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                    {activeEnemies.filter(alive).map((target) => <button key={target.id} disabled={busy} style={secondary} onClick={() => sendAction(actor, { type: "attack", targetId: target.id })}>⚔ {displayName(target)}</button>)}
                    <button disabled={busy || actor.protectedLastTurn} style={secondary} onClick={() => sendAction(actor, { type: "protect" })}>🛡 Proteggi</button>
                    {bench.filter((s) => mySelectedIds.has(s.id)).map((target) => <button key={target.id} disabled={busy} style={secondary} onClick={() => sendAction(actor, { type: "switch", targetId: target.id })}>↔ {displayName(target)}</button>)}
                  </div>
                </>}
              </div>)}
            </div>}
            {room.status === "battle" && myActors.length === 0 && <p style={{ color: "#d8dfce", fontSize: 12, marginTop: 12 }}>Nessuna mossa da inviare in questo momento. Attendi le azioni degli altri giocatori.</p>}
            {room.status === "resolving" && <p style={{ color: GOLD, fontSize: 12 }}>Il server sta risolvendo le mosse e il turno dei custodi IA…</p>}
            <div style={{ ...card, marginTop: 12, maxHeight: 170, overflowY: "auto" }}>
              <strong style={{ color: GOLD, fontSize: 11 }}>CRONACA DELLA BATTAGLIA</strong>
              {(battle.log || []).slice(-18).map((line, i) => <p key={i} style={{ fontSize: 11, margin: "6px 0", color: "#e5e8dc" }}>{line}</p>)}
            </div>
          </>}
          {room.status === "won" && <div style={{ ...card, marginTop: 12, borderColor: "#9bcf9b66" }}><h3 style={{ color: "#cfe5c5" }}>VITTORIA CONDIVISA</h3><p>Il custode è stato sconfitto. La ricompensa e la Gemma di Fiducia sono state registrate una sola volta per la sessione.</p></div>}
          {room.status === "lost" && <div style={{ ...card, marginTop: 12, borderColor: "#d98a8066" }}><h3 style={{ color: "#ffb2a1" }}>LA PROVA NON È SUPERATA</h3><p>La squadra è stata sconfitta. Potrete riprovare la prova del dungeon.</p></div>}
        </>}
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
          <button type="button" onClick={closeRoom} disabled={busy} style={secondary}>CHIUDI</button>
        </div>
      </section>
    </div>
  );
}
