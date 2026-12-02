import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import Lumequieto3D from "@/components/Lumequieto3D";
import { ROSTER } from "@/lib/sognatoriData";
import {
  applyWorldPlayerChange,
  createAdventureWorldSessionClient,
  toRemoteWorldPlayers,
} from "@/lib/adventureWorldSession";

const worldSession = createAdventureWorldSessionClient(supabase);
const BACKGROUND = "#14211c";
const PANEL = "#21332a";
const GOLD = "#e0c17a";
const TEXT = "#f4ead8";
const MUTED = "#b8c4b5";
const buttonStyle = {
  border: 0,
  borderRadius: 12,
  padding: "11px 15px",
  background: GOLD,
  color: BACKGROUND,
  fontWeight: 900,
  cursor: "pointer",
};
const inputStyle = {
  width: "100%",
  border: "1px solid #6f806e",
  borderRadius: 10,
  background: "#14211c",
  color: TEXT,
  padding: "11px 12px",
  outlineColor: GOLD,
};
const panelStyle = {
  background: PANEL,
  border: "1px solid #61745f",
  borderRadius: 18,
  padding: 18,
  boxShadow: "0 18px 50px #0007",
};

function getPlayerName(user) {
  return user?.user_metadata?.username
    || user?.user_metadata?.full_name
    || user?.email?.split("@")[0]
    || "Player";
}

function isOnline(player, now) {
  const lastSeen = Date.parse(player?.last_seen || "");
  return Number.isFinite(lastSeen) && now - lastSeen <= 90_000;
}

export default function UnifiedAvventura3D() {
  const location = useLocation();
  const returnTo = `${location.pathname}${location.search}${location.hash}`;
  const { user, isLoadingAuth } = useAuth();
  const [selectedCharacter, setSelectedCharacter] = useState(ROSTER[0]?.id || "");
  const [maxPlayers, setMaxPlayers] = useState(5);
  const [roomCode, setRoomCode] = useState("");
  const [sessionId, setSessionId] = useState(null);
  const [session, setSession] = useState(null);
  const [players, setPlayers] = useState([]);
  const [position, setPosition] = useState({ x: 0, z: 3 });
  const [restoreKey, setRestoreKey] = useState(0);
  const [presenceNow, setPresenceNow] = useState(Date.now());
  const [connection, setConnection] = useState("CONNECTING");
  const [zone, setZone] = useState("Piazza delle Lanterne");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [abilityToast, setAbilityToast] = useState("");
  const hydratedSessionRef = useRef(null);

  useEffect(() => {
    if (!abilityToast) return undefined;
    const timeout = window.setTimeout(() => setAbilityToast(""), 2600);
    return () => window.clearTimeout(timeout);
  }, [abilityToast]);

  const refreshSession = useCallback(async () => {
    if (!sessionId || !user?.id) return;
    const [sessionResult, playersResult] = await Promise.all([
      supabase.from("adventure_world_sessions").select("*").eq("id", sessionId).single(),
      supabase.from("adventure_world_players").select("*").eq("session_id", sessionId).order("joined_at"),
    ]);

    if (sessionResult.error || playersResult.error) {
      setError(sessionResult.error?.message || playersResult.error?.message || "Aggiornamento sessione non riuscito.");
      return;
    }

    setSession(sessionResult.data);
    const nextPlayers = playersResult.data || [];
    setPlayers(nextPlayers);
    const mine = nextPlayers.find((player) => player.user_id === user.id);
    if (mine) {
      setSelectedCharacter(mine.character_id);
      if (hydratedSessionRef.current !== sessionId) {
        const saved = mine.position || {};
        if (Number.isFinite(saved.x) && Number.isFinite(saved.z)) {
          setPosition({ x: saved.x, z: saved.z });
        }
        hydratedSessionRef.current = sessionId;
        setRestoreKey((key) => key + 1);
      }
    }
    setError("");
  }, [sessionId, user?.id]);

  const handleSessionChange = useCallback((payload) => {
    if (payload?.eventType === "DELETE") {
      setSession(null);
      return;
    }
    if (payload?.new?.id === sessionId) setSession(payload.new);
  }, [sessionId]);

  const handlePlayersChange = useCallback((payload) => {
    setPlayers((current) => applyWorldPlayerChange(current, payload, { sessionId }));
  }, [sessionId]);

  useEffect(() => {
    if (!user?.id || sessionId) return undefined;
    let active = true;
    worldSession.resumeSession()
      .then((id) => {
        if (active && id) setSessionId(id);
      })
      .catch((resumeError) => {
        if (active) setError(resumeError?.message || "Ripristino sessione non riuscito.");
      });
    return () => { active = false; };
  }, [user?.id, sessionId]);

  useEffect(() => {
    if (!sessionId) return undefined;
    const cleanup = worldSession.subscribe(sessionId, {
      onSessionChange: handleSessionChange,
      onPlayersChange: handlePlayersChange,
      onStatus: setConnection,
    });
    void refreshSession();
    return cleanup;
  }, [sessionId, refreshSession, handleSessionChange, handlePlayersChange]);

  useEffect(() => {
    if (!sessionId) return undefined;
    const heartbeat = window.setInterval(() => {
      worldSession.pingSession(sessionId).catch((pingError) => {
        setError(pingError?.message || "Connessione alla sessione interrotta.");
      });
    }, 20_000);
    const presence = window.setInterval(() => setPresenceNow(Date.now()), 10_000);
    return () => {
      window.clearInterval(heartbeat);
      window.clearInterval(presence);
    };
  }, [sessionId]);

  const onlinePlayers = useMemo(
    () => players.filter((player) => isOnline(player, presenceNow)),
    [players, presenceNow],
  );
  const remotePlayers = useMemo(
    () => toRemoteWorldPlayers(players, { selfId: user?.id, now: presenceNow }),
    [players, user?.id, presenceNow],
  );
  const me = players.find((player) => player.user_id === user?.id);
  const activeCharacter = ROSTER.find((character) => character.id === selectedCharacter) || ROSTER[0];
  const isHost = session?.host_id === user?.id;
  const allReady = onlinePlayers.length > 0 && onlinePlayers.every((player) => player.ready);
  const isPlaying = session?.status === "playing";

  const runSessionAction = useCallback(async (action) => {
    setBusy(true);
    setError("");
    try {
      const id = await action();
      if (typeof id === "string") setSessionId(id);
      else if (id !== false) await refreshSession();
    } catch (actionError) {
      setError(actionError?.message || "Operazione non riuscita.");
    } finally {
      setBusy(false);
    }
  }, [refreshSession]);

  const createSession = () => runSessionAction(() => worldSession.createSession({
    playerName: getPlayerName(user),
    characterId: selectedCharacter,
    maxPlayers,
  }));

  const joinSession = () => runSessionAction(() => worldSession.joinSession({
    roomCode,
    playerName: getPlayerName(user),
    characterId: selectedCharacter,
  }));

  const toggleReady = () => runSessionAction(() => worldSession.setReady(sessionId, !me?.ready));
  const startSession = () => runSessionAction(() => worldSession.startSession(sessionId));

  const leaveSession = () => runSessionAction(async () => {
    await worldSession.leaveSession(sessionId);
    setSessionId(null);
    setSession(null);
    setPlayers([]);
    setPosition({ x: 0, z: 3 });
    hydratedSessionRef.current = null;
    return false;
  });

  const handlePositionChange = useCallback((nextPosition) => {
    if (!sessionId) return;
    worldSession.updatePosition(sessionId, nextPosition)
      .catch((positionError) => setError(positionError?.message || "Sincronizzazione posizione non riuscita."));
  }, [sessionId]);

  if (isLoadingAuth) {
    return <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", background: BACKGROUND, color: TEXT }}>Caricamento Avventura…</main>;
  }

  if (!user) {
    return (
      <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", background: BACKGROUND, color: TEXT, padding: 20 }}>
        <section style={{ ...panelStyle, maxWidth: 440, textAlign: "center" }}>
          <div style={{ fontSize: 42 }}>✦</div>
          <h1 style={{ color: GOLD, fontSize: 28, fontWeight: 950 }}>SOGNATORI · AVVENTURA 3D</h1>
          <p style={{ color: MUTED, lineHeight: 1.6 }}>Accedi per esplorare la Piazza delle Lanterne da solo o insieme ad altri quattro giocatori.</p>
          <a href={`/login?returnTo=${encodeURIComponent(returnTo)}`} style={{ ...buttonStyle, display: "inline-block", textDecoration: "none", marginTop: 12 }}>ACCEDI</a>
        </section>
      </main>
    );
  }

  if (sessionId && !session) {
    return (
      <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", background: BACKGROUND, color: TEXT, padding: 20 }}>
        <section style={{ ...panelStyle, maxWidth: 460, width: "100%", textAlign: "center" }}>
          <div style={{ color: GOLD, fontSize: 24, fontWeight: 900 }}>RICONNESSIONE</div>
          <p style={{ color: MUTED }}>Sto ripristinando la tua sessione Avventura…</p>
          {error && <p role="alert" style={{ color: "#ffb2a7" }}>{error}</p>}
          <button style={buttonStyle} onClick={() => { setSessionId(null); setSession(null); setError(""); }}>TORNA AL MENU</button>
        </section>
      </main>
    );
  }

  if (session?.status === "closed") {
    return (
      <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", background: BACKGROUND, color: TEXT, padding: 20 }}>
        <section style={{ ...panelStyle, maxWidth: 460, width: "100%", textAlign: "center" }}>
          <h1 style={{ color: GOLD }}>SESSIONE TERMINATA</h1>
          <p style={{ color: MUTED }}>La sessione non è più attiva.</p>
          <button style={buttonStyle} onClick={() => { setSessionId(null); setSession(null); setPlayers([]); }}>TORNA AL MENU</button>
        </section>
      </main>
    );
  }

  if (isPlaying) {
    return (
      <main style={{ position: "fixed", inset: 0, overflow: "hidden", background: BACKGROUND, color: TEXT }}>
        <div style={{ position: "absolute", inset: 0 }}>
          <Lumequieto3D
            stage={0}
            restorePosition={position}
            restoreKey={restoreKey}
            avatarCharacter={activeCharacter}
            worldAbilityCharacterId={activeCharacter?.id}
            onWorldAbilityFeedback={setAbilityToast}
            remotePlayers={remotePlayers}
            realtimeSync
            onPositionChange={handlePositionChange}
            onLocationChange={setZone}
          />
        </div>
        <header style={{ position: "absolute", top: 12, left: 12, right: 12, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, pointerEvents: "none" }}>
          <div style={{ background: "#17241fe8", border: "1px solid #d6b77a88", borderRadius: 13, padding: "9px 12px", pointerEvents: "auto" }}>
            <div style={{ color: GOLD, fontSize: 11, fontWeight: 900, letterSpacing: 1 }}>SOGNATORI · AVVENTURA</div>
            <div style={{ fontWeight: 850 }}>{zone}</div>
            <div style={{ color: MUTED, fontSize: 11 }}>{onlinePlayers.length}/{session.max_players} GIOCATORI · {connection}</div>
          </div>
          <div style={{ display: "flex", gap: 7, pointerEvents: "auto" }}>
            <div style={{ background: "#17241fe8", border: "1px solid #d6b77a88", borderRadius: 13, padding: "9px 12px", fontWeight: 900, letterSpacing: 2 }}>{session.room_code}</div>
            <button style={{ ...buttonStyle, padding: "9px 12px" }} onClick={leaveSession} disabled={busy}>ESCI</button>
          </div>
        </header>
        {error && <div role="alert" style={{ position: "absolute", left: 12, right: 12, top: 74, background: "#632f2b", color: "#fff1e9", borderRadius: 10, padding: 9, fontSize: 12 }}>{error}</div>}
        {abilityToast && <div role="status" style={{ position: "absolute", left: "50%", bottom: 76, transform: "translateX(-50%)", background: "#17241fee", border: "1px solid #d6b77a", borderRadius: 12, padding: "10px 14px", color: TEXT, fontWeight: 850, fontSize: 13, boxShadow: "0 8px 24px #0008", whiteSpace: "nowrap", maxWidth: "calc(100vw - 24px)", overflow: "hidden", textOverflow: "ellipsis", pointerEvents: "none" }}>{abilityToast}</div>}
        <div style={{ position: "absolute", bottom: 10, left: 12, background: "#17241fe8", border: "1px solid #d6b77a66", borderRadius: 12, padding: "8px 11px", color: MUTED, fontSize: 11, pointerEvents: "none" }}>
          MOVIMENTO LIBERO · NESSUN TURNO · {activeCharacter?.nome || "Sognatore"}
        </div>
      </main>
    );
  }

  return (
    <main style={{ minHeight: "100dvh", background: "radial-gradient(circle at 50% 0%, #36513d 0%, #1b2b22 48%, #101a16 100%)", color: TEXT, padding: "28px 16px 42px" }}>
      <div style={{ maxWidth: 980, margin: "0 auto" }}>
        <header style={{ textAlign: "center", marginBottom: 26 }}>
          <div style={{ color: GOLD, fontSize: 12, fontWeight: 950, letterSpacing: 4 }}>IL MONDO DEI SOGNATORI</div>
          <h1 style={{ margin: "8px 0", fontSize: "clamp(28px,5vw,46px)", lineHeight: 1.05, fontWeight: 1000, letterSpacing: 1 }}>AVVENTURA 3D</h1>
          <p style={{ margin: 0, color: MUTED }}>Esplorazione in tempo reale · Sessioni da 1 a 5 giocatori</p>
        </header>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,320px),1fr))", gap: 16 }}>
          <section style={panelStyle}>
            <h2 style={{ color: GOLD, fontSize: 18, fontWeight: 900, marginTop: 0 }}>IL TUO SOGNATORE</h2>
            <label htmlFor="adventure-character" style={{ display: "block", color: MUTED, fontSize: 12, marginBottom: 7 }}>Scegli tra tutto il roster</label>
            <select id="adventure-character" value={selectedCharacter} onChange={(event) => setSelectedCharacter(event.target.value)} style={inputStyle}>
              {ROSTER.map((character) => <option key={character.id} value={character.id}>{character.nome} · {character.tipo}</option>)}
            </select>
            <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 12 }}>
              <img src={activeCharacter?.img} alt="" style={{ width: 76, height: 92, objectFit: "contain", imageRendering: "auto", filter: "drop-shadow(0 6px 12px #0009)" }} />
              <div>
                <div style={{ color: GOLD, fontWeight: 900 }}>{activeCharacter?.nome}</div>
                <div style={{ color: MUTED, fontSize: 12 }}>{activeCharacter?.tipo}</div>
                <div style={{ fontSize: 12, marginTop: 5 }}>64 Sognatori disponibili nella sessione.</div>
              </div>
            </div>
          </section>

          <section style={panelStyle}>
            <h2 style={{ color: GOLD, fontSize: 18, fontWeight: 900, marginTop: 0 }}>NUOVA SESSIONE</h2>
            <label htmlFor="adventure-max-players" style={{ display: "block", color: MUTED, fontSize: 12, marginBottom: 7 }}>Numero massimo giocatori</label>
            <select id="adventure-max-players" value={maxPlayers} onChange={(event) => setMaxPlayers(Number(event.target.value))} style={inputStyle}>
              {[1, 2, 3, 4, 5].map((count) => <option key={count} value={count}>{count} {count === 1 ? "giocatore" : "giocatori"}</option>)}
            </select>
            <button style={{ ...buttonStyle, width: "100%", marginTop: 14 }} onClick={createSession} disabled={busy}>
              {busy ? "CREAZIONE…" : "CREA MONDO"}
            </button>
          </section>

          <section style={panelStyle}>
            <h2 style={{ color: GOLD, fontSize: 18, fontWeight: 900, marginTop: 0 }}>UNISCITI AGLI ALTRI</h2>
            <label htmlFor="adventure-room-code" style={{ display: "block", color: MUTED, fontSize: 12, marginBottom: 7 }}>Codice sessione</label>
            <input id="adventure-room-code" value={roomCode} onChange={(event) => setRoomCode(event.target.value.toUpperCase().slice(0, 6))} placeholder="ABC123" maxLength={6} style={{ ...inputStyle, letterSpacing: 4, fontWeight: 900, textAlign: "center" }} />
            <button style={{ ...buttonStyle, width: "100%", marginTop: 14 }} onClick={joinSession} disabled={busy || roomCode.trim().length !== 6}>
              {busy ? "ACCESSO…" : "ENTRA NEL MONDO"}
            </button>
          </section>
        </div>

        {session && (
          <section style={{ ...panelStyle, marginTop: 16 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div>
                <div style={{ color: MUTED, fontSize: 11, letterSpacing: 1 }}>CODICE SESSIONE</div>
                <div style={{ color: GOLD, fontSize: 30, fontWeight: 950, letterSpacing: 5 }}>{session.room_code}</div>
              </div>
              <div style={{ color: MUTED, fontSize: 12 }}>{onlinePlayers.length}/{session.max_players} giocatori online</div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 8, marginTop: 12 }}>
              {players.map((player) => {
                const character = ROSTER.find((item) => item.id === player.character_id);
                const online = isOnline(player, presenceNow);
                return (
                  <div key={player.user_id} style={{ display: "flex", alignItems: "center", gap: 9, background: "#14211c", borderRadius: 12, padding: 9, border: "1px solid #536859" }}>
                    <img src={character?.img} alt="" style={{ width: 42, height: 48, objectFit: "contain" }} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 850, overflow: "hidden", textOverflow: "ellipsis" }}>{player.player_name}</div>
                      <div style={{ color: MUTED, fontSize: 11 }}>{character?.nome || player.character_id}</div>
                      <div style={{ color: online ? "#a8dfa7" : "#c99b8c", fontSize: 10 }}>{online ? (player.ready ? "PRONTO" : "IN ATTESA") : "OFFLINE"}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 9, marginTop: 15 }}>
              <button style={buttonStyle} onClick={toggleReady} disabled={busy}>{me?.ready ? "NON SONO PRONTO" : "SONO PRONTO"}</button>
              {isHost && <button style={{ ...buttonStyle, background: allReady ? GOLD : "#7c826e", opacity: allReady ? 1 : 0.65 }} onClick={startSession} disabled={busy || !allReady}>INIZIA ESPLORAZIONE</button>}
              <button style={{ ...buttonStyle, background: "#45594c", color: TEXT }} onClick={leaveSession} disabled={busy}>ESCI DALLA SESSIONE</button>
            </div>
          </section>
        )}

        {error && (
          <div role="alert" style={{ marginTop: 16, background: "#632f2b", border: "1px solid #d98b7d", borderRadius: 12, color: "#fff1e9", padding: 12, lineHeight: 1.5 }}>
            {error}
          </div>
        )}

        <footer style={{ color: "#91a08e", textAlign: "center", fontSize: 11, marginTop: 24 }}>
          Questa è la prima area verticale della nuova Avventura. Le altre città, le abilità in-world e le battaglie Arcade verranno integrate progressivamente.
        </footer>
      </div>
    </main>
  );
}
