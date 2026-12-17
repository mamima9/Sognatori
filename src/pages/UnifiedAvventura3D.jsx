import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import Lumequieto3D from "@/components/Lumequieto3D";
import AdventureCampaign, { FactionMedal } from "@/components/game/AdventureCampaign";
import InfameRolePanel from "@/components/game/InfameRolePanel";
import AdventureHouseInterior from "@/components/game/AdventureHouseInterior";
import AdventureTrustTrialLobby from "@/components/game/AdventureTrustTrialLobby";
import ArabniteCollectionPanel from "@/components/game/ArabniteCollectionPanel";
import { setMusicMode } from "@/components/game/GlobalMusicPlayer";
import { ROSTER, TORSO_65 } from "@/lib/sognatoriData";
import { normalizeTorsoGraffitiProgress } from "@/lib/adventureTorsoGraffiti";
import { getResidentQuestCopy, getResidentQuestView } from "@/lib/cityxiv/residentQuests";
import { getAdventureCityDungeonBoss } from "@/lib/adventureCityDungeonBosses";
import { EXPEDITION_MATERIAL_BY_FACTION, getKitRecipe } from "@/lib/cityxiv/expeditionResources";
import { ADVENTURE_WORLD_CITY_OPTIONS, ADVENTURE_WORLD_TRUST_GEM_ORDER, ADVENTURE_WORLD_PORTAL_ORDER, normalizeAdventureWorldCityId, getAdventureWorldCitySpawn } from "@/lib/adventureWorldCities";
import {
  applyWorldPlayerChange,
  createAdventureWorldSessionClient,
  toRemoteWorldPlayers,
} from "@/lib/adventureWorldSession";

const worldSession = createAdventureWorldSessionClient(supabase);
const BACKGROUND = "#101713";
const PANEL = "rgba(25, 39, 32, .88)";
const GOLD = "#f2cb83";
const TEXT = "#fff4df";
const EMPTY_SHARED_LEADER_IDS = Object.freeze([]);
const TRUST_GEM_DISTRICT_ORDER = ADVENTURE_WORLD_TRUST_GEM_ORDER;

function normalizePortalCityId(cityId) {
  const normalized = typeof cityId === "string" ? cityId.trim().toLowerCase() : "";
  // Braciombra è il nome mostrato nel gioco; il suo ID canonico storico è "demone".
  if (["braciombra", "braciombra-warden", "portale-demone"].includes(normalized)) return "demone";
  return normalized;
}

function isDistrictUnlockedByTrustGems(worldState, districtId, grantAll = false) {
  // Arabnite e Braciombra sono i due distretti iniziali, anche nelle vecchie sessioni.
  const normalizedDistrictId = normalizePortalCityId(districtId);
  if (grantAll || ["arabnite", "demone", "braciombra"].includes(normalizedDistrictId)) return true;
  const portalIndex = ADVENTURE_WORLD_PORTAL_ORDER.indexOf(normalizedDistrictId);
  if (portalIndex <= 0) return false;
  const requiredGemDistrictId = ADVENTURE_WORLD_PORTAL_ORDER[portalIndex - 1];
  const defeatedFactionLeaders = worldState?.progression?.defeated_faction_leaders;
  return Array.isArray(defeatedFactionLeaders) && defeatedFactionLeaders.includes(requiredGemDistrictId);
}
const MUTED = "#b7c5b5";
const buttonStyle = {
  border: "1px solid #ffe2a766",
  borderRadius: 14,
  padding: "12px 17px",
  background: "linear-gradient(135deg, #f8d99a 0%, #d7a95e 100%)",
  color: "#18231b",
  fontWeight: 950,
  letterSpacing: ".04em",
  cursor: "pointer",
  boxShadow: "0 8px 22px #0005, inset 0 1px #fff8",
  transition: "transform .18s ease, filter .18s ease",
};
const inputStyle = {
  width: "100%",
  border: "1px solid #82947a88",
  borderRadius: 13,
  background: "#101a15",
  color: TEXT,
  padding: "13px 14px",
  outlineColor: GOLD,
  boxShadow: "inset 0 2px 8px #0005",
};
const panelStyle = {
  position: "relative",
  background: "linear-gradient(145deg, rgba(38,57,45,.94), rgba(17,29,23,.96))",
  border: "1px solid #c8b17a44",
  borderRadius: 24,
  padding: 22,
  boxShadow: "0 24px 60px #0008, inset 0 1px #ffffff12",
  backdropFilter: "blur(18px)",
  overflow: "hidden",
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
  const accountEmails = [
    user?.email,
    user?.user_metadata?.email,
    user?.app_metadata?.email,
    ...(Array.isArray(user?.identities) ? user.identities.map((identity) => identity?.identity_data?.email) : []),
  ].filter(Boolean).map((email) => String(email).trim().toLowerCase());
  const isPersonalTester = accountEmails.includes("bibitoeuro@gmail.com");
  const isManguAccount = accountEmails.includes("manuelylari@gmail.com");
  const [selectedCharacter, setSelectedCharacter] = useState(ROSTER[0]?.id || "");
  const [maxPlayers, setMaxPlayers] = useState(5);
  const [selectedDifficulty, setSelectedDifficulty] = useState("normale");
  const [roomCode, setRoomCode] = useState("");
  const [sessionId, setSessionId] = useState(null);
  const [session, setSession] = useState(null);
  const [players, setPlayers] = useState([]);
  const [position, setPosition] = useState({ x: 0, z: 3 });
  const [restoreKey, setRestoreKey] = useState(0);
  const [presenceNow, setPresenceNow] = useState(Date.now());
  const [connection, setConnection] = useState("CONNECTING");
  const [zone, setZone] = useState("Piazza della Prima Scintilla");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [abilityToast, setAbilityToast] = useState("");
  const [torsoGraffitiProgress, setTorsoGraffitiProgress] = useState(() => normalizeTorsoGraffitiProgress(null));
  const [torsoGraffitiLoaded, setTorsoGraffitiLoaded] = useState(false);
  const [challengerEncounter, setChallengerEncounter] = useState(null);
  const [trustTrialEvent, setTrustTrialEvent] = useState(null);
  const [wildEncounter, setWildEncounter] = useState(null);
  const [campaignPaused, setCampaignPaused] = useState(false);
  const [houseInterior, setHouseInterior] = useState(null);
  const [arabniteAlbumOpen, setArabniteAlbumOpen] = useState(false);
  const [residentQuestDialog, setResidentQuestDialog] = useState(null);
  const [savedSlots, setSavedSlots] = useState([]);
  const hydratedSessionRef = useRef(null);
  const announcedInfameDrawRef = useRef(null);
  const citySessionRef = useRef(null);
  const lastCityRef = useRef(null);

  useEffect(() => {
    if (!abilityToast) return undefined;
    const timeout = window.setTimeout(() => setAbilityToast(""), 2600);
    return () => window.clearTimeout(timeout);
  }, [abilityToast]);

  const refreshTorsoGraffiti = useCallback(async () => {
    if (!user?.id) return;
    try {
      const result = await worldSession.getTorsoGraffitiProgress();
      setTorsoGraffitiProgress(normalizeTorsoGraffitiProgress(result));
    } catch (progressError) {
      setError(progressError?.message || "Progressi dei graffiti non disponibili.");
    } finally {
      setTorsoGraffitiLoaded(true);
    }
  }, [user?.id]);

  const handleRestartCampaign = useCallback(async () => {
    try {
      await worldSession.resetTorsoGraffitiProgress();
      setTorsoGraffitiProgress(normalizeTorsoGraffitiProgress(null));
      await refreshTorsoGraffiti();
    } catch (resetError) {
      setError(resetError?.message || "Non è stato possibile azzerare i graffiti raccolti.");
    }
  }, [refreshTorsoGraffiti]);

  useEffect(() => {
    if (user?.id) void refreshTorsoGraffiti();
  }, [user?.id, refreshTorsoGraffiti]);

  const refreshSaveSlots = useCallback(async () => {
    if (!user?.id) return;
    try {
      const result = await worldSession.listSaveGames();
      setSavedSlots(Array.isArray(result) ? result : []);
    } catch (saveError) {
      setError(saveError?.message || "Salvataggi non disponibili.");
    }
  }, [user?.id]);

  useEffect(() => {
    if (user?.id) void refreshSaveSlots();
  }, [user?.id, refreshSaveSlots]);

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
      onGraffitiChange: () => { void refreshTorsoGraffiti(); },
      userId: user?.id,
      onStatus: setConnection,
    });
    void refreshSession();
    return cleanup;
  }, [sessionId, refreshSession, refreshTorsoGraffiti, handleSessionChange, handlePlayersChange, user?.id]);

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
  const adventureRoster = useMemo(() => torsoGraffitiProgress.torsoUnlocked ? [...ROSTER, TORSO_65] : ROSTER, [torsoGraffitiProgress.torsoUnlocked]);
  useEffect(() => {
    if (torsoGraffitiLoaded && !torsoGraffitiProgress.torsoUnlocked && selectedCharacter === "torso65") {
      setSelectedCharacter(ROSTER[0]?.id || "");
    }
  }, [torsoGraffitiLoaded, torsoGraffitiProgress.torsoUnlocked, selectedCharacter]);
  const activeCharacter = adventureRoster.find((character) => character.id === selectedCharacter) || ROSTER[0];
  const isHost = session?.host_id === user?.id;
  const allReady = onlinePlayers.length > 0 && onlinePlayers.every((player) => player.ready);
  const isPlaying = session?.status === "playing";
  const activeCityId = normalizeAdventureWorldCityId(session?.world_state?.city_id);
  const activeCity = ADVENTURE_WORLD_CITY_OPTIONS.find((city) => city.id === activeCityId) || ADVENTURE_WORLD_CITY_OPTIONS[0];

  // Restore the authored city soundtrack in the unified realtime world.
  // Arabnite and Amargenta keep the general playlist until dedicated scores exist.
  useEffect(() => {
    // Keep the lobby on the main playlist; switch to the authored city score
    // only while the shared world is actually being played.
    if (!sessionId || !isPlaying) {
      setMusicMode("main");
      return undefined;
    }
    const legacyFactionCityIds = new Set([
      "demone", "robot", "natura", "nuvola", "umano", "luce",
      "dolce", "marino", "orso", "mago", "salato",
    ]);
    if (legacyFactionCityIds.has(activeCityId)) {
      setMusicMode("adventure", { cityId: activeCityId });
    } else {
      setMusicMode("main");
    }
    return () => setMusicMode("main");
  }, [sessionId, isPlaying, activeCityId]);
  const adventureDifficulty=session?.world_state?.difficulty==="infame"?"infame":"normale";
  const progression=session?.world_state?.progression&&typeof session.world_state.progression==="object"&&!Array.isArray(session.world_state.progression)?session.world_state.progression:{};
  const infameOutcome = progression.infame_outcome;
  const infameTraitStatus = progression.infame_traitor_assigned;
  useEffect(() => {
    if (session?.status !== "playing" || adventureDifficulty !== "infame" || typeof infameTraitStatus !== "boolean") {
      announcedInfameDrawRef.current = null;
      return;
    }
    const noticeKey = sessionId + ":" + String(infameTraitStatus);
    if (announcedInfameDrawRef.current === noticeKey) return;
    announcedInfameDrawRef.current = noticeKey;
    setAbilityToast(infameTraitStatus
      ? "Il sorteggio è riuscito: un traditore si nasconde tra voi."
      : "Il sorteggio è fallito: nessun traditore in questa campagna.");
  }, [sessionId, session?.status, adventureDifficulty, infameTraitStatus]);
  const sharedDefeatedLeaderIds=Array.isArray(progression.defeated_faction_leaders)?progression.defeated_faction_leaders:EMPTY_SHARED_LEADER_IDS;
  const residentQuestRecords=progression.resident_quests||{};
  const residentQuestView=getResidentQuestView(residentQuestRecords,activeCityId,activeCity.faction);
  const residentQuestCopy=getResidentQuestCopy(activeCity.faction);
  const collectedResourceNodeIds=useMemo(()=>{
    const collected=progression.collected_nodes;
    if(!collected||typeof collected!=="object"||Array.isArray(collected))return [];
    return Object.keys(collected).filter(nodeId=>nodeId.startsWith(activeCityId+"-resource-"));
  },[progression.collected_nodes,activeCityId]);
  const fieldKits=Number.isInteger(progression.field_kits)?Math.max(0,Math.min(3,progression.field_kits)):0;
  const expeditionMaterials=progression.materials&&typeof progression.materials==="object"&&!Array.isArray(progression.materials)?progression.materials:{};
  const kitRecipe=useMemo(()=>getKitRecipe(expeditionMaterials),[progression.materials]);
  const materialCount=Object.entries(expeditionMaterials).reduce((total,[name,count])=>{
    const amount=Number(count);
    return total+(Object.values(EXPEDITION_MATERIAL_BY_FACTION).includes(name)&&Number.isFinite(amount)?Math.max(0,Math.floor(amount)):0);
  },0);
  const canCraftFieldKit=fieldKits<3&&kitRecipe.remaining===0;
  const savedDungeonRecords = progression.city_dungeon_bosses && typeof progression.city_dungeon_bosses === "object" && !Array.isArray(progression.city_dungeon_bosses) ? progression.city_dungeon_bosses : {};
  const completedDungeonRecords = isPersonalTester
    ? Object.fromEntries(ADVENTURE_WORLD_TRUST_GEM_ORDER.map((districtId) => [districtId, getAdventureCityDungeonBoss(districtId)?.id]).filter(([, bossId]) => !!bossId))
    : savedDungeonRecords;
  const trustGemRecords = ADVENTURE_WORLD_TRUST_GEM_ORDER.map((districtId) => {
    const district = ADVENTURE_WORLD_CITY_OPTIONS.find((city) => city.id === districtId);
    const dungeonBoss = getAdventureCityDungeonBoss(districtId);
    const obtained = !!dungeonBoss && completedDungeonRecords[districtId] === dungeonBoss.id;
    return district ? { ...district, obtained } : null;
  }).filter(Boolean);
  const obtainedTrustGemCount = trustGemRecords.filter((gem) => gem.obtained).length;

  const adventureMenuContent=(
    <div style={{display:"grid",gap:12,color:"#fff4df"}}>
      <details open style={{border:"1px solid #d6b77a88",borderRadius:13,background:"#d6b77a10",overflow:"hidden"}}>
        <summary style={{cursor:"pointer",padding:"13px 14px",fontSize:12,fontWeight:950,letterSpacing:1.2,color:"#f2cb83"}}>💾 SALVA PARTITA · 5 SLOT</summary>
        <div style={{padding:"0 14px 14px",display:"grid",gridTemplateColumns:"repeat(5,minmax(0,1fr))",gap:7}}>
          {[1,2,3,4,5].map((slotNumber) => {
            const saved = savedSlots.find((slot) => slot.slot_number === slotNumber);
            return <button key={slotNumber} type="button" onClick={() => handleSaveGame(slotNumber)} disabled={busy}
              style={{minWidth:0,padding:"10px 4px",borderRadius:10,border:"1px solid "+(saved?"#d6b77a88":"#ffffff25"),background:saved?"#d6b77a20":"#ffffff08",color:TEXT,fontWeight:900,fontSize:11,cursor:busy?"wait":"pointer"}}>
              <span style={{display:"block",fontSize:17,marginBottom:3}}>{saved?"💾":"＋"}</span>
              SLOT {slotNumber}
              <span style={{display:"block",fontSize:8,color:MUTED,marginTop:4}}>{saved?"SOVRASCRIVI":"VUOTO"}</span>
            </button>;
          })}
        </div>
        <p style={{margin:"0 14px 12px",fontSize:10,lineHeight:1.5,color:MUTED}}>Il salvataggio include il mondo condiviso, i progressi della squadra e le posizioni di tutti i giocatori.</p>
      </details>
      <details style={{border:"1px solid #d6b77a55",borderRadius:13,background:"#ffffff08",overflow:"hidden"}}>
        <summary style={{cursor:"pointer",padding:"13px 14px",fontSize:12,fontWeight:950,letterSpacing:1.2,color:"#f2cb83"}}>↻ CARICA PARTITA SALVATA</summary>
        <div style={{padding:"0 14px 14px",display:"grid",gap:7}}>
          {[1,2,3,4,5].map((slotNumber) => {
            const saved = savedSlots.find((slot) => slot.slot_number === slotNumber);
            return <button key={slotNumber} type="button" onClick={() => handleLoadGame(slotNumber)} disabled={!saved || busy}
              style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,padding:"10px 11px",borderRadius:9,border:"1px solid "+(saved?"#d6b77a66":"#ffffff18"),background:saved?"#d6b77a12":"#ffffff05",color:TEXT,textAlign:"left",opacity:saved&&!busy?1:.45,cursor:saved&&!busy?"pointer":"not-allowed"}}>
              <span style={{fontSize:11,fontWeight:900}}>SLOT {slotNumber} · {saved?.title || "VUOTO"}</span>
              <span style={{fontSize:10,color:MUTED}}>{saved?"CARICA →":"—"}</span>
            </button>;
          })}
        </div>
      </details>
      <details style={{border:"1px solid #d6b77a55",borderRadius:13,background:"#ffffff08",overflow:"hidden"}}>
        <summary style={{cursor:"pointer",padding:"13px 14px",fontSize:12,fontWeight:950,letterSpacing:1.2,color:"#f2cb83"}}>🎨 GRAFFITI DI TORSO · {torsoGraffitiProgress.count}/13{torsoGraffitiProgress.torsoUnlocked?" · #65 SBLOCCATO":""}</summary>
        <div style={{padding:"0 14px 14px",display:"grid",gap:9}}>
          <div style={{fontSize:11,color:"#b7c5b5",lineHeight:1.5}}>Trova il simbolo nascosto in ciascuno dei 13 distretti. Quando li avrai raccolti tutti, sbloccherai permanentemente Torso #65.</div>
          <div style={{height:7,borderRadius:99,background:"#ffffff18",overflow:"hidden"}}>
            <div style={{height:"100%",width:(torsoGraffitiProgress.count/13*100)+"%",borderRadius:99,background:"linear-gradient(90deg,#f6a45f,#f2cb83)",transition:"width .25s ease"}} />
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:7}}>
            {ADVENTURE_WORLD_CITY_OPTIONS.map((district)=> {
              const found=torsoGraffitiProgress.districtsFound.includes(district.id);
              return <div key={district.id} style={{display:"flex",alignItems:"center",gap:8,minWidth:0,padding:"8px 9px",borderRadius:10,border:"1px solid "+(found?"#d6b77a99":"#ffffff18"),background:found?"#d6b77a18":"#00000020",opacity:found?1:.62}}>
                <span aria-hidden="true" style={{width:22,height:22,flex:"0 0 22px",display:"grid",placeItems:"center",borderRadius:"50%",background:found?"#d6b77a":"#58615c",color:"#152019",fontSize:12}}>{found?"✓":"·"}</span>
                <strong style={{fontSize:10,color:found?"#fff4df":"#b7c5b5",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{district.city}</strong>
              </div>;
            })}
          </div>
        </div>
      </details>
      <details open style={{border:"1px solid #d6b77a55",borderRadius:13,background:"#ffffff08",overflow:"hidden"}}>
        <summary style={{cursor:"pointer",padding:"13px 14px",fontSize:12,fontWeight:950,letterSpacing:1.2,color:"#f2cb83"}}>🏅 MEDAGLIE DELLA FIDUCIA · {obtainedTrustGemCount}/12</summary>
        <div style={{padding:"0 14px 14px",display:"grid",gap:9}}>
          <div style={{fontSize:11,color:"#b7c5b5",lineHeight:1.5}}>Conquista la medaglia di ogni fazione completando il suo Dungeon. I progressi sono condivisi e sincronizzati online.</div>
          <div style={{height:7,borderRadius:99,background:"#ffffff18",overflow:"hidden"}}>
            <div style={{height:"100%",width:(obtainedTrustGemCount/12*100)+"%",borderRadius:99,background:"linear-gradient(90deg,#7ccf9a,#f2cb83)",transition:"width .25s ease"}} />
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8}}>
            {trustGemRecords.map((gem)=>(
              <div key={gem.id} aria-label={(gem.obtained?"Medaglia conquistata: ":"Medaglia non conquistata: ")+gem.faction} style={{display:"grid",justifyItems:"center",alignContent:"start",gap:4,minWidth:0,padding:"9px 5px 8px",borderRadius:12,border:"1px solid "+(gem.obtained?gem.accent+"aa":"#ffffff18"),background:gem.obtained?"linear-gradient(145deg,"+gem.accent+"24,#00000030)":"#00000020"}}>
                <div style={{filter:gem.obtained?"none":"grayscale(1) opacity(.32)",transform:gem.obtained?"translateY(-1px)":"none",transition:"filter .2s ease,transform .2s ease"}}>
                  <FactionMedal faction={gem.faction}/>
                </div>
                <strong style={{maxWidth:"100%",fontSize:9,color:gem.obtained?"#fff4df":"#aab3aa",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",textTransform:"uppercase",letterSpacing:".04em"}}>{gem.faction}</strong>
                <span style={{fontSize:7,fontWeight:900,letterSpacing:".08em",color:gem.obtained?gem.accent:"#778078"}}>{gem.obtained?"✓ CONQUISTATA":"DA CONQUISTARE"}</span>
              </div>
            ))}
          </div>
        </div>
      </details>
      <details open style={{border:"1px solid #d6b77a55",borderRadius:13,background:"#ffffff08",overflow:"hidden"}}>
        <summary style={{cursor:"pointer",padding:"13px 14px",fontSize:12,fontWeight:950,letterSpacing:1.2,color:"#f2cb83"}}>📜 INCARICHI E PROGRESSI</summary>
        <div style={{padding:"0 14px 14px",display:"grid",gap:10}}>
          <div style={{borderRadius:10,background:"#ffffff08",padding:11}}>
            <div style={{fontSize:10,fontWeight:900,letterSpacing:1,color:"#b7c5b5"}}>INCARICO DI {activeCity.city.toUpperCase()}</div>
            <div style={{fontWeight:900,marginTop:5}}>{residentQuestCopy?.title||"Nessun incarico disponibile"}</div>
            <p style={{fontSize:12,lineHeight:1.5,color:"#d8dfce",margin:"6px 0"}}>{residentQuestCopy?.request||"Esplora il distretto e incontra gli altri Sognatori."}</p>
            <div style={{fontSize:11,color:"#cfe5c5",fontWeight:850}}>
              {residentQuestView.status==="completed"?"✓ COMPLETATO":residentQuestView.status==="ready"?"✓ PRONTO PER LA CONSEGNA":residentQuestView.status==="accepted"?"IN CORSO · "+residentQuestView.progress+"/3 "+residentQuestView.material:"DA ACCETTARE"}
            </div>
            {residentQuestView.status==="accepted"&&<p style={{fontSize:11,color:"#b7c5b5",margin:"5px 0 0"}}>I materiali raccolti dalla squadra restano validi anche se vengono spesi.</p>}
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr",gap:8}}>
            <div style={{background:"#ffffff08",borderRadius:10,padding:10}}>
              <div style={{fontSize:10,color:"#b7c5b5",fontWeight:900}}>KIT DA CAMPO</div>
              <div style={{fontSize:23,fontWeight:950,color:"#cfe5c5"}}>{fieldKits}/3</div>
            </div>
          </div>
          <div style={{borderRadius:10,background:"#ffffff08",padding:11}}>
            <div style={{fontSize:10,fontWeight:900,letterSpacing:1,color:"#b7c5b5",marginBottom:7}}>MATERIALI DI FAZIONE · {materialCount}</div>
            {Object.entries(expeditionMaterials).filter(([name,count])=>Object.values(EXPEDITION_MATERIAL_BY_FACTION).includes(name)&&Number(count)>0).length>0
              ? Object.entries(expeditionMaterials).filter(([name,count])=>Object.values(EXPEDITION_MATERIAL_BY_FACTION).includes(name)&&Number(count)>0).map(([name,count])=><div key={name} style={{display:"flex",justifyContent:"space-between",fontSize:11,padding:"3px 0"}}><span>{name}</span><strong>×{count}</strong></div>)
              : <div style={{fontSize:11,color:"#aab5a8"}}>Nessun materiale raccolto.</div>}
            {canCraftFieldKit&&<button type="button" onClick={() => handleCraftFieldKit()} disabled={busy} style={{width:"100%",marginTop:10,padding:"10px 12px",border:0,borderRadius:9,background:"#d6e5c7",color:"#17251d",fontWeight:950,fontSize:11}}>CREA KIT DA CAMPO · 3 MATERIALI</button>}
          </div>
        </div>
      </details>

    </div>
  );
  const residentQuestDialogView=residentQuestDialog?getResidentQuestView(residentQuestRecords,residentQuestDialog.cityId,residentQuestDialog.faction):null;
  const residentQuestDialogCopy=residentQuestDialog?getResidentQuestCopy(residentQuestDialog.faction):null;

  useEffect(()=>{setResidentQuestDialog(null);},[activeCityId]);


  useEffect(() => {
    if (!sessionId) {
      citySessionRef.current = null;
      lastCityRef.current = null;
      return;
    }
    const nextCityId = normalizeAdventureWorldCityId(session?.world_state?.city_id);
    if (citySessionRef.current !== sessionId) {
      citySessionRef.current = sessionId;
      lastCityRef.current = nextCityId;
      return;
    }
    if (lastCityRef.current !== nextCityId) {
      lastCityRef.current = nextCityId;
      setPosition(getAdventureWorldCitySpawn(nextCityId));
      setRestoreKey((key) => key + 1);
      const nextCity = ADVENTURE_WORLD_CITY_OPTIONS.find((city) => city.id === nextCityId);
      setZone(nextCity?.areaA || "Piazza della Prima Scintilla");
      setAbilityToast("Benvenuti nel distretto " + (nextCity?.city || "Braciombra") + "!");
      setResidentQuestDialog(null);
    }
  }, [sessionId, session?.world_state?.city_id]);

  const runSessionAction = useCallback(async (action) => {
    setBusy(true);
    setError("");
    try {
      const id = await action();
      if (typeof id === "string") setSessionId(id);
      else if (id !== false) await refreshSession();
    } catch (actionError) {
      const message = actionError?.message || "";
      if (message.includes("DISTRICT_LOCKED_BY_TRUST_GEM")) {
        setError("");
        setAbilityToast("ACCESSO NEGATO — Non hai ottenuto abbastanza fiducia.");
      } else {
        setError(message || "Operazione non riuscita.");
      }
    } finally {
      setBusy(false);
    }
  }, [refreshSession]);

  const createSession = () => {
    if (selectedDifficulty === "infame" && maxPlayers < 3) {
      setError("La Modalità Infame richiede almeno 3 giocatori.");
      return;
    }
    return runSessionAction(() => worldSession.createSession({
      playerName: getPlayerName(user),
      characterId: selectedCharacter,
      maxPlayers,
      difficulty: selectedDifficulty,
    }));
  };

  const joinSession = () => runSessionAction(() => worldSession.joinSession({
    roomCode,
    playerName: getPlayerName(user),
    characterId: selectedCharacter,
  }));

  const handleSaveGame = async (slotNumber) => {
    if (!sessionId || !isPlaying) return;
    if (savedSlots.some((slot) => slot.slot_number === slotNumber)
      && !window.confirm("Sovrascrivere lo slot " + slotNumber + " con lo stato attuale del mondo?")) return;
    setBusy(true);
    setError("");
    try {
      await worldSession.saveGame(sessionId, slotNumber);
      await refreshSaveSlots();
      setAbilityToast("Partita salvata nello slot " + slotNumber + "!");
    } catch (saveError) {
      setError(saveError?.message || "Non è stato possibile salvare la partita.");
    } finally {
      setBusy(false);
    }
  };

  const handleLoadGame = async (slotNumber) => {
    setBusy(true);
    setError("");
    try {
      const restoredSessionId = await worldSession.loadSaveGame(slotNumber);
      const [sessionResult, playersResult] = await Promise.all([
        supabase.from("adventure_world_sessions").select("*").eq("id", restoredSessionId).single(),
        supabase.from("adventure_world_players").select("*").eq("session_id", restoredSessionId).order("joined_at"),
      ]);
      if (sessionResult.error || playersResult.error) {
        throw sessionResult.error || playersResult.error;
      }
      const restoredPlayers = playersResult.data || [];
      const mine = restoredPlayers.find((player) => player.user_id === user?.id);
      setSession(sessionResult.data);
      setPlayers(restoredPlayers);
      setSessionId(restoredSessionId);
      if (mine) {
        setSelectedCharacter(mine.character_id);
        const savedPosition = mine.position || {};
        if (Number.isFinite(savedPosition.x) && Number.isFinite(savedPosition.z)) {
          setPosition({ x: savedPosition.x, z: savedPosition.z });
        }
      }
      hydratedSessionRef.current = restoredSessionId;
      setRestoreKey((key) => key + 1);
    } catch (loadError) {
      setError(loadError?.message || "Non è stato possibile caricare la partita.");
    } finally {
      setBusy(false);
    }
  };

  const toggleReady = () => runSessionAction(() => worldSession.setReady(sessionId, !me?.ready));
  const startSession = () => runSessionAction(() => worldSession.startSession(sessionId));

  const leaveSession = () => runSessionAction(async () => {
    await worldSession.leaveSession(sessionId);
    setSessionId(null);
    setSession(null);
    setPlayers([]);
    setResidentQuestDialog(null);
    setPosition({ x: 0, z: 3 });
    hydratedSessionRef.current = null;
    return false;
  });

  const handleAdventureEvent = useCallback((event) => {
    if (!event || typeof event !== "object") return;
    if (event.type === "torso-graffiti" && event.cityId === activeCityId) {
      if (!sessionId) { setError("La raccolta del graffiti richiede una sessione Avventura attiva."); return; }
      worldSession.collectTorsoGraffiti(sessionId, event.cityId).then(async (result) => {
        const next = normalizeTorsoGraffitiProgress(result);
        setTorsoGraffitiProgress(next);
        await refreshTorsoGraffiti();
        setAbilityToast(result?.torso_unlocked
          ? "Hai completato i 13 graffiti! Torso #65 è stato sbloccato."
          : result?.already_collected
            ? "Questo graffiti è già registrato nella tua collezione."
            : "Graffiti di " + (event.city || event.cityId) + " raccolto · " + next.count + "/13");
      }).catch((graffitiError) => setError(graffitiError?.message || "Non è stato possibile registrare il graffiti."));
      return;
    }
    if(event.type==="resident-quest"&&event.cityId===activeCityId&&event.faction){setResidentQuestDialog(event);return;}
    if(event.type==="resident-resource"&&event.cityId===activeCityId&&event.nodeId){
      if(!sessionId){setError("La raccolta richiede una sessione Avventura attiva.");return;}
      worldSession.updateProgression(sessionId,{action:"collect_resource",cityId:event.cityId,nodeId:event.nodeId})
        .then(async result=>{
          await refreshSession();
          const amount=Number.isInteger(result?.amount)?result.amount:1;
          setAbilityToast(result?.already_collected?"Questo nodo è già stato raccolto dalla squadra.":(result?.material||event.material||"Materiale")+" +"+amount+(result?.kit_used?" · Kit +3":"")+" · "+(result?.progress??0)+"/3");
        })
        .catch(progressError=>setError(progressError?.message||"Accetta prima la missione del Sognatore per raccogliere i materiali."));
      return;
    }
    if(event.type==="treasure"&&event.cityId===activeCityId&&event.id){
      if(!sessionId){setError("Lo scrigno richiede una sessione Avventura attiva.");return;}
      worldSession.claimCityTreasure(sessionId,{cityId:event.cityId,treasureId:event.id})
        .then(async result=>{
          await refreshSession();
          setAbilityToast(result?.already_claimed
            ?"La squadra ha già aperto questo scrigno."
            :"Scrigno aperto! +"+(result?.amount||2)+" "+(result?.material||"materiali")+" per la squadra.");
        })
        .catch(treasureError=>setError(treasureError?.message||"Non è stato possibile aprire lo scrigno."));
      return;
    }
    if(event.type==="dungeon-boss"&&event.cityId===activeCityId&&event.dungeonBossId){
      // Accetta soltanto il guardiano registrato per il distretto corrente.
      // Evita eventi obsoleti o associati a un altro distretto (es. Roccotà ad Arabnite).
      const expectedDungeonBoss = getAdventureCityDungeonBoss(activeCityId);
      if(!expectedDungeonBoss || expectedDungeonBoss.id !== event.dungeonBossId) return;
      const defeated=progression.city_dungeon_bosses&&typeof progression.city_dungeon_bosses==="object"?progression.city_dungeon_bosses:{};
      if(defeated[activeCityId]===event.dungeonBossId){setAbilityToast("Questo guardiano è già stato sconfitto dalla squadra.");return;}
      if(!sessionId){setError("La Prova di Fiducia richiede una sessione Avventura attiva.");return;}
      setTrustTrialEvent({...event,city:event.city||activeCity.city});
      return;
    }
    if(event.type==="district-portal"&&normalizePortalCityId(event.cityId)===normalizePortalCityId(activeCityId)){
      const targetCityId = event.targetCityId;
      const normalizedDistrictId = normalizePortalCityId(targetCityId);
      if(!normalizedDistrictId){setAbilityToast("Non ci sono altri distretti da sbloccare in questo portale.");return;}
      // Il controllo client normalizza l'alias Braciombra, mentre l'RPC riceve
      // l'ID originale del catalogo, come previsto dal contratto della sessione.
      if(!["arabnite","demone","braciombra"].includes(normalizedDistrictId) && !isDistrictUnlockedByTrustGems(session?.world_state, event.targetCityId, isPersonalTester)){
        setAbilityToast("ACCESSO NEGATO — Non hai ottenuto abbastanza fiducia.");
        return;
      }
      if(!isHost){setAbilityToast("Chiedi all'host di attivare il portale.");return;}
      if(!sessionId){setError("Il portale richiede una sessione attiva.");return;}
      void runSessionAction(()=>worldSession.setCity(sessionId,event.targetCityId));
      return;
    }
    // Le vecchie sfide del capofazione (event.type === "boss") sono dismesse:
    // nei distretti resta soltanto la prova del dungeon, gestita sopra.
    if (event.type === "boss") return;
    if(event.type==="city-special"&&event.cityId===activeCityId){setAbilityToast(event.dialogue||event.name||"Un luogo speciale del distretto.");return;}
    if (event.type === "wild-sognatore" && event.rosterId) {
      setWildEncounter({ ...event, recruitable: event.recruitable !== false });
    }
    if (event.type === "house" && event.house) {
      setHouseInterior(event.house);
    }
    if (event.type === "arabnite-album") {
      setArabniteAlbumOpen(true);
      return;
    }
    if (event.type === "arabnite-pack" && event.pickupId) {
      supabase.rpc("sognatore_arabnite_collect_pack", {
        p_pickup_id: event.pickupId,
      }).then(({ data, error: packError }) => {
        if (packError) setError(packError.message || "Bustina non disponibile.");
        else setAbilityToast("Bustina Default raccolta! Bustine disponibili: " + (data?.default_packs ?? "—") + ".");
      }).catch((packError) => setError(packError?.message || "Bustina non disponibile."));
      return;
    }
    if (event.type === "fish-caught") {
      setAbilityToast("Ripple ha aggiunto un pesce al tuo inventario.");
      return;
    }
    if (event.type === "arabnite-jar") {
      supabase.rpc("sognatore_arabnite_claim_jar", {
        p_cycle_index: event.cycleIndex,
        p_jar_slot: event.jarSlot,
      }).then(({ error: jarError }) => {
        if (jarError) setError(jarError.message || "Ricompensa del barattolo non disponibile.");
        else setAbilityToast("Barattolo colpito! +1 moneta del bazar.");
      }).catch((jarError) => setError(jarError?.message || "Ricompensa del barattolo non disponibile."));
      return;
    }
  }, [sessionId, activeCityId, refreshSession, refreshTorsoGraffiti, session, isHost, runSessionAction]);

  const handleResidentQuestAction=useCallback(async(action)=>{
    if(!residentQuestDialog||!sessionId||busy)return;
    setBusy(true);setError("");
    try{
      const result=await worldSession.updateProgression(sessionId,{action,cityId:residentQuestDialog.cityId});
      await refreshSession();
      if(action==="accept_quest")setAbilityToast(result?.already_exists?"La missione del Sognatore è già stata accettata dalla squadra.":"Missione accettata: raccogli materiali dai nodi del distretto.");
      else if(result?.already_completed)setAbilityToast("Questo incarico è già stato completato.");
      else if(result?.reward?.type==="field-kit")setAbilityToast("Kit da campo ottenuto · "+result.reward.field_kits+"/3.");
      else if(result?.reward?.type==="materials")setAbilityToast("+3 "+result.reward.material+" · inventario dei materiali condiviso.");
      setResidentQuestDialog(null);
    }catch(actionError){setError(actionError?.message||"Operazione sull'incarico non riuscita.");}
    finally{setBusy(false);}
  },[residentQuestDialog,sessionId,busy,refreshSession]);

  const handleCraftFieldKit=useCallback(async()=>{
    if(!sessionId||busy||!canCraftFieldKit)return;
    setBusy(true);setError("");
    try{
      await worldSession.updateProgression(sessionId,{action:"craft_field_kit",cityId:activeCityId});
      await refreshSession();
      setAbilityToast("Kit da campo preparato · 3 materiali spesi · +3 al prossimo bottino.");
    }catch(craftError){setError(craftError?.message||"Non ci sono materiali sufficienti per creare un kit.");}
    finally{setBusy(false);}
  },[sessionId,busy,canCraftFieldKit,activeCityId,refreshSession]);

  const handleDungeonBossDefeated = useCallback(async (bossId) => {
    if(!sessionId){setError("La vittoria del dungeon richiede una sessione attiva.");return;}
    try{
      const result=await worldSession.completeCityDungeonBoss(sessionId,activeCityId,bossId);
      await refreshSession();
      const reward=result?.reward||{};
      const parts=[];
      if(reward.coins)parts.push("+"+reward.coins+" monete");
      if(reward.xp)parts.push("+"+reward.xp+" XP");
      if(Array.isArray(reward.items))parts.push(...reward.items);
      setAbilityToast((result?.already_defeated?"La squadra aveva già sconfitto il guardiano. ":"Guardiano sconfitto! ")+(parts.join(" · ")||"Progressione condivisa aggiornata."));
    }catch(bossError){setError(bossError?.message||"Non è stato possibile registrare la vittoria del dungeon.");}
  },[sessionId,refreshSession,activeCityId]);

  const handleLeaderDefeated = useCallback(async (leaderId) => {
    setAbilityToast("Prova di fazione superata! Sincronizzo la fiducia per tutta la squadra…");
    if (sessionId) {
      try {
        await worldSession.recordFactionLeaderDefeat(sessionId, leaderId);
        await refreshSession();
      } catch (syncError) {
        setError("La vittoria locale è stata registrata, ma la fiducia della fazione non si è sincronizzata: " + (syncError?.message || "errore Supabase"));
      }
    }
    const { data, error: rewardError } = await supabase.rpc("sognatore_adventure_boss_reward", {
      p_leader_id: leaderId,
    });
    if (rewardError) {
      setError("Vittoria registrata, ma la carta Default non è stata assegnata. Verifica la RPC e i permessi Supabase della migration 202612020003_adventure_boss_card_rewards.sql; non ripetere il combattimento finché non è stato controllato.");
      return;
    }
    if (data?.awarded) {
      setAbilityToast("Carta Default ottenuta: " + String(data.card_id || "").toUpperCase() + " · #" + data.serial_number + ".");
    } else {
      setAbilityToast("Hai già riscosso la carta Default di questa fazione.");
    }
  }, [sessionId, refreshSession]);

  const handleWildClose = useCallback((recruited) => {
    if (recruited) setAbilityToast("Nuovo legame stretto! Il Sognatore è stato aggiunto alla tua collezione.");
    setWildEncounter(null);
  }, []);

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
          <p style={{ color: MUTED, lineHeight: 1.6 }}>Accedi per esplorare i tredici distretti da solo o insieme ad altri quattro giocatori.</p>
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
      <main className="adventure-play-screen" style={{ position: "fixed", inset: 0, overflow: "hidden", background: BACKGROUND, color: TEXT }}>
        <style>{`\n          .adventure-play-screen { min-height: 100dvh; isolation: isolate; }\n          .adventure-hud { position: absolute; top: max(10px, env(safe-area-inset-top)); left: 12px; right: 12px; display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; pointer-events: none; z-index: 20; }\n          .adventure-status { min-width: 0; max-width: min(42vw, 330px); padding: 9px 12px; overflow-wrap: anywhere; }\n          .adventure-status-title { font-size: 11px; }\n          .adventure-status-zone { font-size: 16px; line-height: 1.25; }\n          .adventure-status-meta { font-size: 11px; }\n          .adventure-status-detail { font-size: 10px; }\n          @media (max-width: 640px) {\n            .adventure-hud { top: max(7px, env(safe-area-inset-top)); left: 7px; right: 7px; gap: 6px; align-items: flex-start; }\n            .adventure-status { width: auto; max-width: 46%; padding: 7px 9px; border-radius: 11px; }\n            .adventure-status-title { font-size: 9px; letter-spacing: .7px !important; }\n            .adventure-status-zone { font-size: 13px; line-height: 1.2; overflow-wrap: anywhere; }\n            .adventure-status-meta { font-size: 9px; line-height: 1.35; }\n            .adventure-status-detail { font-size: 9px !important; line-height: 1.3; }\n          }\n        `}</style>
        <div style={{ position: "absolute", inset: 0 }}>
          {!trustTrialEvent && <Lumequieto3D
            cityId={activeCityId}
            stage={0}
            restorePosition={position}
            restoreKey={restoreKey}
            avatarCharacter={activeCharacter}
            worldAbilityCharacterId={activeCharacter?.id}
            onWorldAbilityFeedback={setAbilityToast}
             controlsHidden={campaignPaused || !!challengerEncounter || !!trustTrialEvent || !!wildEncounter || !!houseInterior || arabniteAlbumOpen || !!residentQuestDialog}
             onAdventureEvent={handleAdventureEvent}
            remotePlayers={remotePlayers}
            collectedResourceNodeIds={collectedResourceNodeIds}
            torsoGraffitiDistrictsFound={torsoGraffitiProgress.districtsFound}
            realtimeSync
            onPositionChange={handlePositionChange}
            onLocationChange={setZone}
          />}
        </div>
        {error && <div role="alert" style={{ position: "absolute", left: 12, right: 12, top: 74, background: "#632f2b", color: "#fff1e9", borderRadius: 10, padding: 9, fontSize: 12 }}>{error}</div>}
        {abilityToast && <div role="status" style={{ position: "absolute", left: "50%", bottom: 76, transform: "translateX(-50%)", background: "#17241fee", border: "1px solid #d6b77a", borderRadius: 12, padding: "10px 14px", color: TEXT, fontWeight: 850, fontSize: 13, boxShadow: "0 8px 24px #0008", whiteSpace: "nowrap", maxWidth: "calc(100vw - 24px)", overflow: "hidden", textOverflow: "ellipsis", pointerEvents: "none" }}>{abilityToast}</div>}
        {trustTrialEvent && <AdventureTrustTrialLobby
          event={trustTrialEvent}
          sessionId={sessionId}
          userId={user?.id}
          players={players}
          roster={adventureRoster}
          onClose={() => setTrustTrialEvent(null)}
        />}
        <InfameRolePanel sessionId={sessionId} session={session} cityId={activeCityId} progression={progression} onChanged={refreshSession} />
        {infameOutcome && (
          <div role="dialog" aria-modal="true" aria-labelledby="infame-outcome-title" style={{ position: "absolute", inset: 0, zIndex: 60, display: "grid", placeItems: "center", padding: 18, background: "rgba(4,9,7,.84)", pointerEvents: "auto" }}>
            <section style={{ ...panelStyle, width: "min(100%, 520px)", textAlign: "center", color: TEXT }}>
              <div style={{ color: GOLD, fontSize: 10, fontWeight: 950, letterSpacing: 2 }}>MODALITÀ INFAME · ESITO FINALE</div>
              <h2 id="infame-outcome-title" style={{ color: infameOutcome === "infame_won" ? "#ffb17e" : "#cfe5c5", fontSize: 24, fontWeight: 1000, margin: "12px 0" }}>
                {infameOutcome === "infame_won" ? "LA PROVA DI FAZIONE È ANCORA APERTA" : "VITTORIA DEI SOGNATORI"}
              </h2>
              <p style={{ color: MUTED, fontSize: 13, lineHeight: 1.6 }}>
                {infameOutcome === "infame_won"
                  ? "L'Infame ha completato il piano segreto prima che la squadra superasse le prove di tutte le 11 fazioni."
                  : "La squadra ha superato le prove di tutte le 11 fazioni prima che il piano segreto fosse completato."}
              </p>
              <button type="button" onClick={leaveSession} style={{ ...buttonStyle, width: "100%", marginTop: 12 }}>TORNA AL MENU</button>
            </section>
          </div>
        )}
        <AdventureCampaign
          userKey={user?.id || user?.email}
          player={{ x: position.x || 0, y: position.z || 0 }}
          encounter={challengerEncounter}
          wildEncounter={wildEncounter}
          onClose={() => setChallengerEncounter(null)}
          onWildClose={handleWildClose}
          onPauseChange={setCampaignPaused}
          onRestart={handleRestartCampaign}
          onLeaderDefeated={handleLeaderDefeated}
          onDungeonBossDefeated={handleDungeonBossDefeated}
          difficulty={adventureDifficulty}
          grantAllFactionGems={isPersonalTester}
          sharedDefeatedLeaderIds={sharedDefeatedLeaderIds}
          menuContent={adventureMenuContent}
          hideMenu={!!trustTrialEvent}
          onAbandonSession={leaveSession}
          hideExitMenuAction
        />
        {houseInterior && <AdventureHouseInterior house={houseInterior} avatarCharacter={activeCharacter} onExit={() => setHouseInterior(null)} />}
        {arabniteAlbumOpen && <ArabniteCollectionPanel onClose={() => setArabniteAlbumOpen(false)} />}
        {residentQuestDialog&&residentQuestDialogCopy&&(
          <div role="dialog" aria-modal="true" aria-labelledby="resident-quest-title" style={{position:"absolute",inset:0,zIndex:30,display:"grid",placeItems:"center",padding:18,background:"rgba(4,9,7,.68)"}}>
            <section style={{...panelStyle,width:"min(100%,520px)",color:TEXT}}>
              <div style={{color:GOLD,fontSize:10,fontWeight:950,letterSpacing:2}}>MISSIONE DEL SOGNATORE · {residentQuestDialog.city||activeCity.city}</div>
              <h2 id="resident-quest-title" style={{color:GOLD,fontSize:24,margin:"10px 0"}}>{residentQuestDialogCopy.title}</h2>
              <p style={{color:TEXT,lineHeight:1.65}}>{residentQuestDialogCopy.request}</p>
              {residentQuestDialogView?.status==="accepted"&&<p style={{color:"#cfe5c5"}}>Materiali raccolti dalla squadra: {residentQuestDialogView.progress}/3 {residentQuestDialogView.material}. I progressi restano validi anche se i materiali vengono spesi.</p>}
              {residentQuestDialogView?.status==="ready"&&<p style={{color:"#cfe5c5"}}>La squadra ha raccolto tutto il necessario. Torna dal Sognatore che ti ha affidato la missione per ricevere la ricompensa.</p>}
              {residentQuestDialogView?.status==="completed"&&<p style={{color:"#cfe5c5"}}>{residentQuestDialogCopy.completion}</p>}
              <p style={{color:MUTED,fontSize:12}}>Kit da campo condivisi: {fieldKits}/3. Se l'inventario è pieno, la ricompensa diventa +3 {residentQuestDialogView?.material||"materiali"}.</p>
              <div style={{display:"flex",flexWrap:"wrap",gap:9,marginTop:18}}>
                {residentQuestDialogView?.status==="available"&&<button style={buttonStyle} onClick={()=>handleResidentQuestAction("accept_quest")} disabled={busy}>{busy?"SALVO…":"ACCETTA INCARICO"}</button>}
                {residentQuestDialogView?.status==="ready"&&<button style={buttonStyle} onClick={()=>handleResidentQuestAction("complete_quest")} disabled={busy}>{busy?"CONSEGNO…":"CONSEGNA E RITIRA"}</button>}
                <button style={{...buttonStyle,background:"#45594c",color:TEXT}} onClick={()=>setResidentQuestDialog(null)}>CHIUDI</button>
              </div>
            </section>
          </div>
        )}
      </main>
    );
  }

  return (
    <main style={{ minHeight: "100dvh", background: "radial-gradient(ellipse at 50% -10%, #627d4d 0%, transparent 42%), radial-gradient(ellipse at 90% 45%, #334d37 0%, transparent 35%), linear-gradient(155deg, #17251d 0%, #101713 55%, #090e0b 100%)", color: TEXT, padding: "34px 18px 54px", position: "relative", overflow: "hidden" }}>
      <div style={{ maxWidth: 1120, margin: "0 auto", position: "relative" }}>
        <header style={{ textAlign: "center", marginBottom: 34, padding: "12px 0 8px" }}>
          <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 18 }}>
            <a href="/" style={{ display: "inline-flex", alignItems: "center", gap: 9, padding: "10px 15px", border: "1px solid #d5e5c455", borderRadius: 999, background: "#ffffff0b", color: "#e5efd9", fontSize: 11, fontWeight: 900, letterSpacing: 1, textDecoration: "none", transition: "background .18s ease" }}>
              <span aria-hidden="true" style={{ fontSize: 17, lineHeight: 1 }}>←</span> TORNA ALLA HOME
            </a>
          </div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 9, padding: "7px 13px", border: "1px solid #f2cb8355", borderRadius: 999, background: "#ffffff0b", color: GOLD, fontSize: 10, fontWeight: 950, letterSpacing: 3, textTransform: "uppercase" }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#9bd69b", boxShadow: "0 0 12px #9bd69b" }} /> IL MONDO DEI SOGNATORI
          </div>
          <h1 style={{ margin: "16px 0 9px", fontSize: "clamp(38px,7vw,68px)", lineHeight: .98, fontWeight: 1000, letterSpacing: "-.045em", color: "#fff2d8", textShadow: "0 5px 35px #f0c77c33" }}>L'AVVENTURA <span style={{ color: GOLD }}>TI ASPETTA</span></h1>
          <p style={{ margin: "0 auto", color: "#c5d0bd", fontSize: 15, lineHeight: 1.6, maxWidth: 540 }}>Tredici distretti da esplorare, incontri da vivere e amici da portare con te.</p>
          <div style={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 8, marginTop: 17 }}>
            {["✦ 64 Sognatori", "◉ Multiplayer 1–5", "⌁ Esplorazione libera"].map((item) => <span key={item} style={{ color: "#d8dfce", background: "#ffffff0b", border: "1px solid #ffffff18", borderRadius: 999, padding: "7px 11px", fontSize: 11, fontWeight: 800 }}>{item}</span>)}
          </div>
        </header>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,320px),1fr))", gap: 16 }}>
          <section style={{ ...panelStyle, minHeight: 270, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div style={{ position: "absolute", right: -35, top: -55, width: 190, height: 190, borderRadius: "50%", background: "radial-gradient(circle, #eac57b20, transparent 70%)", pointerEvents: "none" }} />
            <h2 style={{ color: GOLD, fontSize: 13, fontWeight: 950, margin: "0 0 16px", letterSpacing: 2 }}>01 / IL TUO SOGNATORE</h2>
            <label htmlFor="adventure-character" style={{ display: "block", color: MUTED, fontSize: 12, marginBottom: 7 }}>Scegli tra tutto il roster</label>
            <select id="adventure-character" value={selectedCharacter} onChange={(event) => setSelectedCharacter(event.target.value)} style={inputStyle}>
              {adventureRoster.map((character) => <option key={character.id} value={character.id}>{character.nome}{character.numero ? ` #${character.numero}` : ""} · {character.tipo}</option>)}
            </select>
            <div style={{ marginTop: 16, display: "flex", alignItems: "center", gap: 18, minHeight: 132 }}>
              <div style={{ width: 116, height: 132, flex: "0 0 116px", display: "grid", placeItems: "center", borderRadius: 20, background: "radial-gradient(ellipse at 50% 60%, #e8c77b30, #ffffff08 65%)", border: "1px solid #f2cb8333", boxShadow: "inset 0 0 28px #f2cb8310" }}><img src={activeCharacter?.img} alt="" style={{ width: 112, height: 126, objectFit: "contain", imageRendering: "auto", filter: "drop-shadow(0 12px 15px #000b)" }} /></div>
              <div>
                <div style={{ color: GOLD, fontSize: 22, fontWeight: 950, letterSpacing: "-.02em" }}>{activeCharacter?.nome}</div>
                <div style={{ color: MUTED, fontSize: 12 }}>{activeCharacter?.tipo}</div>
                <div style={{ fontSize: 12, marginTop: 9, color: "#d8dfce" }}>Scegli il compagno con cui iniziare il viaggio.</div>
              </div>
            </div>
          </section>

          <section style={{ ...panelStyle, minHeight: 270, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div><h2 style={{ color: GOLD, fontSize: 13, fontWeight: 950, marginTop: 0, letterSpacing: 2 }}>02 / CREA UN MONDO</h2>
            <p style={{ color: MUTED, fontSize: 13, lineHeight: 1.6, margin: "0 0 18px" }}>Diventa host e invita fino a quattro amici nella tua partita.</p>
            <label htmlFor="adventure-difficulty" style={{ display: "block", color: MUTED, fontSize: 12, margin: "0 0 7px" }}>Modalità di gioco · scelta prima di iniziare</label>
            <select id="adventure-difficulty" value={selectedDifficulty} onChange={(event) => { const nextMode = event.target.value; setSelectedDifficulty(nextMode); if (nextMode === "infame") setMaxPlayers((current) => Math.max(3, current)); }} style={{ ...inputStyle, marginBottom: 16 }}>
              <option value="normale">Normale</option>
              <option value="infame">Infame · traditore segreto (50%)</option>
            </select>
            <p style={{ color: MUTED, fontSize: 11, lineHeight: 1.45, margin: "-7px 0 15px" }}>{selectedDifficulty === "infame" ? "Minimo 3 giocatori. Al via il server sorteggia al 50% un alleato segreto tra i Sognatori della squadra di prova. Il ruolo non viene mostrato agli altri." : "La difficoltà viene fissata quando crei il mondo e non si può cambiare durante l'avventura."}</p>
            <label htmlFor="adventure-max-players" style={{ display: "block", color: MUTED, fontSize: 12, marginBottom: 7 }}>Numero massimo giocatori</label>
            <select id="adventure-max-players" value={maxPlayers} onChange={(event) => setMaxPlayers(Number(event.target.value))} style={inputStyle}>
              {[1, 2, 3, 4, 5].map((count) => <option key={count} value={count} disabled={selectedDifficulty === "infame" && count < 3}>{count} {count === 1 ? "giocatore" : "giocatori"}</option>)}
            </select>
            </div><button style={{ ...buttonStyle, width: "100%", marginTop: 22 }} onClick={createSession} disabled={busy}>
              {busy ? "PREPARO IL MONDO…" : "✦  CREA IL MONDO"}
            </button>
          </section>

          <section style={{ ...panelStyle, minHeight: 270, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div><h2 style={{ color: GOLD, fontSize: 13, fontWeight: 950, marginTop: 0, letterSpacing: 2 }}>03 / RAGGIUNGI GLI AMICI</h2>
            <p style={{ color: MUTED, fontSize: 13, lineHeight: 1.6, margin: "0 0 18px" }}>Hai ricevuto un codice? Inseriscilo qui per entrare nella loro avventura.</p>
            <label htmlFor="adventure-room-code" style={{ display: "block", color: MUTED, fontSize: 12, marginBottom: 7 }}>Codice sessione</label>
            <input id="adventure-room-code" value={roomCode} onChange={(event) => setRoomCode(event.target.value.toUpperCase().slice(0, 6))} placeholder="ABC123" maxLength={6} style={{ ...inputStyle, letterSpacing: 4, fontWeight: 900, textAlign: "center" }} />
            </div><button style={{ ...buttonStyle, width: "100%", marginTop: 22, background: "linear-gradient(135deg, #d6e5c7, #8eae84)", borderColor: "#e5f0d477" }} onClick={joinSession} disabled={busy || roomCode.trim().length !== 6}>
              {busy ? "TI STO PORTANDO…" : "ENTRA NEL MONDO  →"}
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
                const character = [...ROSTER, TORSO_65].find((item) => item.id === player.character_id);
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

        <section style={{ ...panelStyle, marginTop: 16 }}>
          <div style={{ color: GOLD, fontSize: 13, fontWeight: 950, letterSpacing: 2 }}>💾 / CARICA PARTITA</div>
          <p style={{ color: MUTED, fontSize: 12, lineHeight: 1.55, margin: "8px 0 14px" }}>Le partite salvate sono condivise con gli altri partecipanti del mondo. Puoi riprendere da qualsiasi dispositivo accedendo al tuo account.</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 9 }}>
            {[1,2,3,4,5].map((slotNumber) => {
              const saved = savedSlots.find((slot) => slot.slot_number === slotNumber);
              return <div key={slotNumber} style={{ border: "1px solid "+(saved?"#d6b77a77":"#ffffff20"), borderRadius: 12, background: saved?"#d6b77a12":"#ffffff06", padding: 11, minWidth: 0 }}>
                <div style={{ color: GOLD, fontSize: 11, fontWeight: 950 }}>SLOT {slotNumber}</div>
                <div style={{ color: saved?TEXT:MUTED, fontSize: 12, fontWeight: 850, marginTop: 6, overflowWrap: "anywhere" }}>{saved?.title || "Slot vuoto"}</div>
                <div style={{ color: MUTED, fontSize: 10, marginTop: 5 }}>{saved ? (saved.player_count || 1)+" giocatori · "+new Date(saved.saved_at).toLocaleString("it-IT") : "Nessun salvataggio"}</div>
                <button type="button" onClick={() => handleLoadGame(slotNumber)} disabled={!saved || busy}
                  style={{ ...buttonStyle, width: "100%", marginTop: 10, padding: "9px 7px", fontSize: 10, opacity: saved && !busy ? 1 : .45, cursor: saved && !busy ? "pointer" : "not-allowed" }}>
                  {busy ? "ATTENDI…" : "CARICA"}
                </button>
              </div>;
            })}
          </div>
        </section>

        {error && (
          <div role="alert" style={{ marginTop: 16, background: "#632f2b", border: "1px solid #d98b7d", borderRadius: 12, color: "#fff1e9", padding: 12, lineHeight: 1.5 }}>
            {error}
          </div>
        )}

        <footer style={{ color: "#91a08e", textAlign: "center", fontSize: 11, marginTop: 24 }}>
          Scegli il tuo Sognatore, viaggia tra 13 distretti e condividi l’esplorazione in tempo reale con il tuo gruppo.
        </footer>
      </div>
    </main>
  );
}
