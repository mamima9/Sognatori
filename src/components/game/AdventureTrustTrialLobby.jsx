import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { openTrustTrial, submitTrustTrialTeam } from "@/lib/adventureTrustTrial";
import BattlePokemon from "./BattlePokemon";

const GOLD = "#f2cb83";
const PANEL = {
  width: "min(100%, 1080px)", maxHeight: "min(96vh, 980px)", overflowY: "auto",
  padding: 22, borderRadius: 22, border: "1px solid #c8b17a88",
  background: "radial-gradient(ellipse at 50% 0%,rgba(112,91,49,.35),transparent 42%),linear-gradient(145deg,#17251e,#0b1512)",
  boxShadow: "0 24px 70px #000d", color: "#fff4df",
};
const button = {
  border: "1px solid #d6b77a88", borderRadius: 11, padding: "10px 13px",
  background: "linear-gradient(135deg,#f8d99a,#d7a95e)", color: "#18231b",
  fontWeight: 900, cursor: "pointer",
};
const secondary = { ...button, background: "#ffffff12", color: "#fff4df", border: "1px solid #ffffff30" };
const card = { padding: 12, borderRadius: 14, background: "#ffffff0c", border: "1px solid #ffffff20" };
const alive = (s) => s && !s.fainted && Number(s.hp) > 0;
const displayName = (s) => s?.nome || s?.name || s?.id || "Sognatore";

export default function AdventureTrustTrialLobby({ event, sessionId, userId, players = [], roster = [], onClose }) {
  const [roomId, setRoomId] = useState(null);
  const [room, setRoom] = useState(null);
  const [members, setMembers] = useState([]);
  const [selectedId, setSelectedId] = useState("");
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
    if (mine && !selectionDirtyRef.current) setSelectedId(mine.selected_sognatori?.[0] || "");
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
      .catch((e) => { if (active) setError(e?.message || "Impossibile aprire la Prova di Fiducia."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [sessionId, event.cityId, event.dungeonBossId, refresh]);

  useEffect(() => {
    if (!roomId) return undefined;
    const timer = window.setInterval(() => refresh(roomId).catch((e) => setError(e?.message || "Aggiornamento non riuscito.")), 1100);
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

  const me = members.find((p) => p.user_id === userId);
  const otherSelected = new Set(members.filter((p) => p.user_id !== userId).flatMap((p) => p.selected_sognatori || []));
  const selectedCharacter = roster.find((s) => s.id === selectedId);
  const playerName = (id) => players.find((p) => p.user_id === id)?.character_id || ("Giocatore " + String(id).slice(0, 6));
  const interactedCount = members.filter((p) => p.interacted_at).length;
  const submittedCount = members.filter((p) => (p.selected_sognatori || []).length === 1).length;

  const submitTeam = async () => {
    if (!selectedId) return;
    setBusy(true); setError("");
    try {
      await submitTrustTrialTeam(roomId, [selectedId]);
      selectionDirtyRef.current = false;
      await refresh(roomId);
    } catch (e) { setError(e?.message || "Sognatore non registrato."); }
    finally { setBusy(false); }
  };

  const battle = room?.battle_state || {};
  const playerTeam = battle.player_team || [];
  const enemyTeam = battle.enemy_team || [];
  const activeAllies = (battle.active_player_ids || []).map((id) => playerTeam.find((s) => s.id === id)).filter(Boolean);
  const activeEnemies = (battle.active_enemy_ids || []).map((id) => enemyTeam.find((s) => s.id === id)).filter(Boolean);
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

  const terminal = room?.status === "won" || room?.status === "lost";
  const statusLabel = room?.status === "waiting_for_players" ? "ATTESA DEL SECONDO GIOCATORE"
    : room?.status === "team_selection" ? "SCELTA DEL TITOLARE"
    : room?.status === "battle_ready" ? "PREPARAZIONE CAMPO"
    : room?.status === "resolving" ? "TURNO IN CORSO"
    : room?.status === "battle" ? "BATTAGLIA 2V2 · TURNO " + (battle.turn || room.turn_number)
    : room?.status === "won" ? "VITTORIA CONDIVISA"
    : room?.status === "lost" ? "SCONFITTA" : (room?.status || "CONNESSIONE").toUpperCase();

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="trust-trial-title" style={{ position: "absolute", inset: 0, zIndex: 90, display: "grid", placeItems: "center", padding: 10, background: "rgba(2,7,5,.96)", pointerEvents: "auto" }}>
      <section style={PANEL}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div>
            <div style={{ color: GOLD, fontSize: 10, fontWeight: 950, letterSpacing: 2 }}>PROVA DI FIDUCIA · {event.city || event.cityId}</div>
            <h2 id="trust-trial-title" style={{ color: GOLD, fontSize: 26, margin: "7px 0 2px" }}>{event.traveler || event.name || "Il Guardiano"}</h2>
            <div style={{ color: "#c5d0c2", fontSize: 11 }}>SFIDA COOPERATIVA · 2 GIOCATORI CONTRO 2 CUSTODI</div>
          </div>
          <div style={{ border: "1px solid #d6b77a66", borderRadius: 12, padding: "9px 13px", color: GOLD, fontSize: 11, fontWeight: 950 }}>{statusLabel}</div>
        </div>
        {loading && <p>Connessione alla prova…</p>}
        {error && <div role="alert" style={{ background: "#7a342d", padding: 10, borderRadius: 9, fontSize: 12, margin: "10px 0" }}>{error}</div>}
        {room && <>
          {room.status !== "battle" && room.status !== "resolving" && <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 8, margin: "16px 0" }}>
            {members.map((member) => <div key={member.user_id} style={{ ...card, borderColor: member.interacted_at ? "#9bcf9b66" : "#ffffff20" }}>
              <div style={{ fontSize: 10, color: "#aeb9aa", letterSpacing: 1 }}>GIOCATORE {member.user_id === userId ? "· TU" : ""}</div>
              <strong>{playerName(member.user_id)}</strong>
              <div style={{ color: member.interacted_at ? "#bfe5c0" : GOLD, fontSize: 10, marginTop: 4 }}>{member.interacted_at ? "HA PARLATO CON IL GUARDIANO" : "IN ATTESA DI INTERAZIONE"}</div>
              {member.selected_sognatori?.[0] && <div style={{ color: GOLD, fontSize: 11, marginTop: 5 }}>Titolare: {roster.find((s) => s.id === member.selected_sognatori[0])?.nome || member.selected_sognatori[0]}</div>}
            </div>)}
          </div>}

          {room.status === "waiting_for_players" && <div style={{ ...card, textAlign: "center", padding: 26 }}>
            <div style={{ fontSize: 34 }}>⚔️</div>
            <h3 style={{ color: GOLD, margin: "8px 0" }}>Il Guardiano attende due sfidanti</h3>
            <p style={{ color: "#c5d0c2", fontSize: 13 }}>La prova inizierà soltanto quando entrambi i giocatori avranno parlato con il boss. L'overworld resterà in pausa durante l'incontro.</p>
            <strong style={{ color: GOLD }}>{interactedCount}/2 INTERAZIONI CONFERMATE</strong>
          </div>}

          {room.status === "team_selection" && <>
            <h3 style={{ color: GOLD, margin: "14px 0 4px" }}>Scegli il tuo Sognatore titolare</h3>
            <p style={{ color: "#c5d0c2", fontSize: 12, marginTop: 0 }}>Un solo Sognatore per giocatore. Insieme formerete il duo che affronterà i due custodi.</p>
            {me?.selected_sognatori?.length === 1 ? <div style={{ ...card, textAlign: "center", padding: 20 }}>
              <strong style={{ color: "#bfe5c0" }}>SCELTA CONFERMATA</strong>
              <p>{roster.find((s) => s.id === me.selected_sognatori[0])?.nome || me.selected_sognatori[0]}</p>
              <p style={{ color: "#c5d0c2", fontSize: 12 }}>In attesa che anche l'altro giocatore confermi il proprio titolare…</p>
            </div> : <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))", gap: 8, maxHeight: 340, overflowY: "auto", padding: 2 }}>
                {roster.map((character) => {
                  const active = selectedId === character.id;
                  const unavailable = otherSelected.has(character.id);
                  return <button key={character.id} type="button" disabled={busy || unavailable} onClick={() => { selectionDirtyRef.current = true; setSelectedId(character.id); }} style={{ ...secondary, textAlign: "left", borderColor: active ? GOLD : "#ffffff30", background: active ? "#d6b77a2a" : "#ffffff0c", opacity: unavailable ? .38 : 1 }}>
                    {active ? "✓ " : ""}{displayName(character)}
                    <span style={{ display: "block", fontSize: 10, opacity: .7 }}>{character.tipo || character.fazione || "Sognatore"}{unavailable ? " · già scelto" : ""}</span>
                  </button>;
                })}
              </div>
              <button type="button" disabled={busy || !selectedId} onClick={submitTeam} style={{ ...button, width: "100%", marginTop: 13 }}>CONFERMA IL MIO TITOLARE</button>
            </>}
            <p style={{ color: "#aeb9aa", fontSize: 11 }}>Titolari confermati: {submittedCount}/2</p>
          </>}

          {room.status === "battle_ready" && <div style={{ ...card, textAlign: "center", padding: 22 }}><strong style={{ color: "#bfe5c0" }}>DUO COMPLETO · PREPARAZIONE DEL CAMPO ARCADE…</strong></div>}

          {(room.status === "battle" || room.status === "resolving" || terminal) && <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 18 }}>
              <div style={{ ...card, background: "linear-gradient(145deg,#193a2b,#101f19)", borderColor: "#9bcf9b66" }}>
                <div style={{ textAlign: "center", color: "#bfe5c0", fontSize: 11, fontWeight: 950, letterSpacing: 1.4, marginBottom: 8 }}>SQUADRA DEI GIOCATORI</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 6 }}>
                  {activeAllies.map((s) => <BattlePokemon key={s.id} s={s} side="player" cinematic />)}
                </div>
              </div>
              <div style={{ ...card, background: "linear-gradient(145deg,#3b211e,#211412)", borderColor: "#d98a8066" }}>
                <div style={{ textAlign: "center", color: "#ffb2a1", fontSize: 11, fontWeight: 950, letterSpacing: 1.4, marginBottom: 8 }}>CUSTODI DELLA PROVA</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 6 }}>
                  {activeEnemies.map((s) => <BattlePokemon key={s.id} s={s} side="enemy" cinematic />)}
                </div>
              </div>
            </div>
            {room.status === "battle" && myActors.length > 0 && <div style={{ ...card, marginTop: 12 }}>
              <strong style={{ color: GOLD }}>LA TUA MOSSA</strong>
              {myActors.map((actor) => <div key={actor.id} style={{ marginTop: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 900 }}>{displayName(actor)}</div>
                {submittedActions[actor.id] ? <div style={{ color: "#bfe5c0", fontSize: 11, marginTop: 7 }}>MOSSA INVIATA · IN ATTESA DEL COMPAGNO</div> : <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 8 }}>
                  {activeEnemies.filter(alive).map((target) => <button key={target.id} disabled={busy} style={secondary} onClick={() => sendAction(actor, { type: "attack", targetId: target.id })}>⚔ ATTACCA {displayName(target)}</button>)}
                  <button disabled={busy || actor.protectedLastTurn} style={secondary} onClick={() => sendAction(actor, { type: "protect" })}>🛡 PROTEGGI</button>
                </div>}
              </div>)}
            </div>}
            {room.status === "battle" && myActors.length === 0 && <p style={{ color: "#d8dfce", fontSize: 12 }}>Il tuo Sognatore è fuori combattimento. Attendi la risoluzione del turno.</p>}
            {room.status === "resolving" && <p style={{ color: GOLD, textAlign: "center", fontSize: 12 }}>Il campo Arcade sta risolvendo le mosse dei due giocatori e dei custodi…</p>}
            <div style={{ ...card, marginTop: 12, maxHeight: 180, overflowY: "auto" }}>
              <strong style={{ color: GOLD, fontSize: 11 }}>CRONACA DELLA BATTAGLIA</strong>
              {(battle.log || []).slice(-18).map((line, i) => <p key={i} style={{ fontSize: 11, margin: "6px 0", color: "#e5e8dc" }}>{line}</p>)}
            </div>
          </>}
          {room.status === "won" && <div style={{ ...card, marginTop: 12, borderColor: "#9bcf9b66", textAlign: "center" }}><h3 style={{ color: "#cfe5c5" }}>VITTORIA CONDIVISA</h3><p>Il guardiano è stato sconfitto. La Gemma di Fiducia è stata registrata per la sessione.</p><button type="button" onClick={onClose} style={button}>TORNA ALL'OVERWORLD</button></div>}
          {room.status === "lost" && <div style={{ ...card, marginTop: 12, borderColor: "#d98a8066", textAlign: "center" }}><h3 style={{ color: "#ffb2a1" }}>LA PROVA NON È SUPERATA</h3><p>Potrete tornare nell'overworld e riprovare la prova.</p><button type="button" onClick={onClose} style={button}>TORNA ALL'OVERWORLD</button></div>}
        </>}
        {!terminal && <div style={{ textAlign: "center", marginTop: 16, color: "#91a092", fontSize: 10 }}>L'OVERWORLD È IN PAUSA FINO AL TERMINE DELLA PROVA.</div>}
      </section>
    </div>
  );
}
