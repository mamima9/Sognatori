import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase/client";
import { useAuth } from "@/lib/AuthContext";
import { ROSTER, ROSTER_AVVENTURA } from "@/lib/sognatoriData";
import DreamClashArena from "@/components/game/DreamClashArena";
import TypeChartTable from "@/components/game/TypeChartTable";
import { setMusicMode } from "@/components/game/GlobalMusicPlayer";
import { calcDamage, effAtt, effDef, effVel } from "@/lib/battleEngine";
import { preloadAdventureGLBModels } from "@/lib/adventureGLBModels";

const MODES = [
  { id: "1vcpu", title: "Solo vs CPU", subtitle: "Un giocatore controlla tutti e quattro i Sognatori contro l'IA", players: "1 giocatore" },
  { id: "2vcpu", title: "Co-op vs CPU", subtitle: "Due amici controllano due Sognatori ciascuno contro l'IA", players: "2 giocatori" },
  { id: "2v1", title: "2 vs 1", subtitle: "Due giocatori contro un avversario singolo", players: "3 giocatori" },
  { id: "2v2", title: "2 vs 2", subtitle: "Due squadre, due giocatori per lato", players: "4 giocatori" },
];
const ROOM_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const makeCode = () => Array.from({ length: 6 }, () => ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)]).join("");
const alive = (s) => Boolean(s && !s.fainted && Number(s.hp) > 0);
const nameOf = (s) => s?.nome || s?.name || "Sognatore";
const errorText = (e) => e?.message || "Operazione non riuscita. Riprova.";

function FighterCard({ fighter, active = false, side = "alpha", onClick, disabled = false, badge }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className={`relative min-w-0 rounded-xl border p-2 text-left transition ${active ? "border-violet-300 bg-violet-500/15" : "border-white/10 bg-white/5 hover:bg-white/10"} disabled:opacity-40 disabled:cursor-not-allowed`}>
      <div className="aspect-square rounded-lg bg-black/25 overflow-hidden mb-2 flex items-center justify-center">
        <img src={fighter?.img} alt={nameOf(fighter)} className="w-full h-full object-contain" loading="lazy" />
      </div>
      <div className="text-xs font-bold truncate">{nameOf(fighter)}</div>
      <div className="text-[10px] text-slate-400 truncate">{fighter?.tipo || fighter?.fazione || "Sognatore"}</div>
      {badge && <span className="absolute right-2 top-2 rounded-full bg-violet-200 px-2 py-0.5 text-[9px] font-black text-slate-950">{badge}</span>}
    </button>
  );
}

function TeamLineup({ title, team, activeIds, color = "violet", displayHp = null }) {
  const active = (activeIds || []).map((id) => team.find((s) => s.id === id)).filter(Boolean);
  const bench = team.filter((s) => !activeIds?.includes(s.id));
  const border = color === "rose" ? "border-rose-400/30" : "border-emerald-400/30";
  return (
    <section className={`rounded-2xl border ${border} bg-slate-950/60 p-3`}>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-xs font-black uppercase tracking-widest">{title}</h3>
        <span className="text-[10px] text-slate-400">Titolari {active.length}/2</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {active.map((s) => {
          const hp = Math.max(0, Number(displayHp?.[s.id] ?? s.hp) || 0);
          const maxHp = Number(s.maxHp) || 20;
          return <div key={s.id} className="rounded-xl bg-white/5 p-2">
            <div className="flex items-center gap-2">
              <img src={s.img} alt="" className="h-10 w-10 object-contain" />
              <div className="min-w-0 flex-1"><div className="truncate text-xs font-bold">{nameOf(s)}</div><div className="text-[10px] text-slate-400">{hp}/{maxHp} HP</div></div>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/40"><div className="h-full rounded-full bg-emerald-400 transition-all duration-500" style={{width: Math.max(0, Math.min(100, hp / maxHp * 100)) + "%"}}/></div>
          </div>;
        })}
      </div>
      {bench.length>0&&<div className="mt-2 flex flex-wrap gap-1">{bench.map(s=><span key={s.id} className="rounded-md bg-white/5 px-2 py-1 text-[10px] text-slate-400">{nameOf(s)} · panchina</span>)}</div>}
    </section>
  );
}

export default function DreamClash() {
  const { user } = useAuth();
  const [guestUser, setGuestUser] = useState(null);
  const [guestAuthLoading, setGuestAuthLoading] = useState(!user);
  const [guestAuthError, setGuestAuthError] = useState("");
  const guestInitRef = useRef(null);
  const activeUser = user || guestUser;
  const navigate = useNavigate();

  const initializeGuestSession = useCallback(async () => {
    if (guestInitRef.current) return guestInitRef.current;
    const task = (async () => {
      setGuestAuthLoading(true);
      setGuestAuthError("");
      try {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        let nextUser = sessionData.session?.user || null;
        if (!nextUser) {
          const { data, error } = await supabase.auth.signInAnonymously({
            options: { data: { display_name: "Ospite Dream Clash" } },
          });
          if (error) throw error;
          nextUser = data?.user || null;
        }
        if (!nextUser) throw new Error("Non è stato possibile avviare la sessione ospite.");
        setGuestUser(nextUser);
        return nextUser;
      } catch (error) {
        setGuestAuthError(errorText(error) + " Verifica che Anonymous Sign-Ins sia abilitato in Supabase → Authentication → Sign In / Providers.");
        throw error;
      } finally {
        setGuestAuthLoading(false);
      }
    })();
    guestInitRef.current = task;
    try {
      return await task;
    } catch (error) {
      guestInitRef.current = null;
      throw error;
    }
  }, []);

  useEffect(() => {
    if (user) {
      setGuestUser(null);
      setGuestAuthError("");
      setGuestAuthLoading(false);
      return;
    }
    initializeGuestSession().catch(() => {});
  }, [user, initializeGuestSession]);
  const [screen,setScreen] = useState("menu");
  const [loadingProgress,setLoadingProgress] = useState(0);
  const [isMobile,setIsMobile] = useState(false);
  const [mode,setMode] = useState("1vcpu");
  const [roomId,setRoomId] = useState(null);
  const [visibleFrame,setVisibleFrame] = useState(0);
  const [roomCode,setRoomCode] = useState("");
  const [joinCode,setJoinCode] = useState("");
  const [room,setRoom] = useState(null);
  const [members,setMembers] = useState([]);
  const [selectedIds,setSelectedIds] = useState([]);
  const [activeChoiceIds,setActiveChoiceIds] = useState([]);
  const [pendingTarget,setPendingTarget] = useState({});
  const [attackTargetByActor,setAttackTargetByActor] = useState({});
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [showLog,setShowLog] = useState(false);
  const [showAffinity,setShowAffinity] = useState(false);
  const [showRoster,setShowRoster] = useState(false);
  const [showMoves,setShowMoves] = useState(false);
  const [openedMovesTurn,setOpenedMovesTurn] = useState(null);
  const [showInfoMenu,setShowInfoMenu] = useState(false);
  const announcedTurnRef = useRef(1);
  const [confirmAbandon,setConfirmAbandon] = useState(false);
  const [showBattleResult,setShowBattleResult] = useState(false);
  const terminalHandledRef=useRef(false);
  const startRef=useRef(false),resolveRef=useRef(false),mountedRef=useRef(true);

  const roster=useMemo(()=>[...(ROSTER_AVVENTURA||[])].filter((s)=>s?.id&&!s.preferNonCombat&&!s.dataPending),[]);
  const me=members.find((p)=>p.user_id===activeUser?.id);
  const mySide=me?.side||"alpha";
  const mySideMembers=members.filter((p)=>p.side===mySide);
  const sidePlayers=members.filter((p)=>p.side===mySide).length;
  const teamRequired=sidePlayers===1?4:2;
  const activeRequired=sidePlayers===1?2:1;
  const myTeam=me?.selected_sognatori||selectedIds;
  const myActive=me?.active_sognatore_ids||activeChoiceIds;
  const sideA=members.filter(p=>p.side==="alpha");
  const sideB=members.filter(p=>p.side==="beta");
  const playerName=(p)=>p?.user_id===activeUser?.id?"Tu":p?.user_name||("Giocatore "+String(p?.user_id||"").slice(0,5));
  const battle=room?.battle_state||{};
  const alphaTeam=battle.player_team||[];
  const betaTeam=battle.enemy_team||[];
  const alphaActive=battle.active_player_ids||[];
  const betaActive=battle.active_enemy_ids||[];
  const ownTeam=mySide==="alpha"?alphaTeam:betaTeam;
  const ownActiveIds=mySide==="alpha"?alphaActive:betaActive;
  const otherTeam=mySide==="alpha"?betaTeam:alphaTeam;
  const otherActiveIds=mySide==="alpha"?betaActive:alphaActive;
  const otherActiveFighters=otherActiveIds.map(id=>otherTeam.find(s=>s.id===id)).filter(alive);
  const otherBench=otherTeam.filter(s=>!otherActiveIds.includes(s.id));
  const myFighters=ownTeam.filter(s=>s.ownerId===activeUser?.id);
  const myActors=ownActiveIds.map(id=>ownTeam.find(s=>s.id===id)).filter(s=>s&&s.ownerId===activeUser?.id);
  const myBench=myFighters.filter(s=>!ownActiveIds.includes(s.id)&&alive(s));
  const actionKey=mySide==="alpha"?"actions":"enemy_actions";
  const mySubmitted=battle[actionKey]||{};
  const isBattle=["battle","resolving","won","lost","finished","completed"].includes(room?.status);
  const allLog=battle.log||[];
  const lastTurnLogKey=(battle.last_turn_log||[]).join("|");
  const playbackKey=String(battle.turn||1)+":"+lastTurnLogKey;
  const [completedPlaybackKey,setCompletedPlaybackKey]=useState("");
  const turnFrames=Array.isArray(battle.last_turn_frames)?battle.last_turn_frames:[];
  const turnAnimating=["battle","resolving","won","lost","finished","completed"].includes(room?.status)&&visibleFrame<turnFrames.length;
  const currentTurnFrame=turnAnimating?turnFrames[visibleFrame]:null;
  const currentTurnMessage=currentTurnFrame?.text||"";
  const displayHp=turnFrames.length?turnFrames[Math.min(visibleFrame,turnFrames.length-1)]?.hp:null;
  const advanceArenaLineup=(team,startIds,frames,throughIndex)=>{
    const ids=[...(startIds||[])];
    frames.slice(0,throughIndex+1).forEach(frame=>{
      if(frame?.kind!=="switch"||!frame.outgoingId||!frame.incomingId)return;
      const slot=ids.indexOf(frame.outgoingId);
      if(slot>=0)ids[slot]=frame.incomingId;
    });
    return ids;
  };
  const arenaAlphaIds=turnAnimating
    ?advanceArenaLineup(alphaTeam,battle.last_turn_start_player_ids||alphaActive,turnFrames,visibleFrame)
    :alphaActive;
  const arenaBetaIds=turnAnimating
    ?advanceArenaLineup(betaTeam,battle.last_turn_start_enemy_ids||betaActive,turnFrames,visibleFrame)
    :betaActive;
  const visualHp=currentTurnFrame?.hp||displayHp||null;
  // Una volta annunciato il KO, lo stato resta attivo per tutti i frame
  // successivi del turno: non deve rialzarsi tra un evento e l'altro.
  const visualRemovedIds=turnAnimating
    ?turnFrames.slice(0,visibleFrame+1).flatMap(frame=>frame?.removedIds||[])
    :[];
  // I titolari KO restano nella formazione anche dopo l'ultimo frame:
  // l'arena deve poter completare l'animazione di riassorbimento prima
  // che il giocatore scelga il sostituto dalla panchina.
  const buildArenaFighters=(team,ids)=>ids.map(id=>team.find(s=>s.id===id)).filter(Boolean)
    .map(s=>{
      const hp=visualHp?.[s.id]??s.hp;
      const fainted=turnAnimating?visualRemovedIds.includes(s.id):!alive({...s,hp});
      return {...s,hp,fainted};
    });
  const arenaAllies=buildArenaFighters(alphaTeam,arenaAlphaIds);
  const arenaEnemies=buildArenaFighters(betaTeam,arenaBetaIds);
  const myKoActors=ownActiveIds.map(id=>ownTeam.find(s=>s.id===id)).filter(s=>s&&s.ownerId===activeUser?.id&&!alive(s));
  const sideHasUnfilledKo=(team,activeIds)=>activeIds.some(id=>{
    const actor=team.find(s=>s.id===id);
    return actor&&!alive(actor)&&team.some(s=>alive(s)&&!activeIds.includes(s.id));
  });
  const activeActionsComplete=(team,activeIds,actions)=>{
    const living=activeIds.map(id=>team.find(s=>s.id===id)).filter(alive);
    return living.length>0&&living.every(s=>Boolean(actions?.[s.id]));
  };
  const alphaActionsComplete=activeActionsComplete(alphaTeam,alphaActive,battle.actions||{});
  const betaActionsComplete=activeActionsComplete(betaTeam,betaActive,battle.enemy_actions||{});
  const myActionsComplete=activeActionsComplete(ownTeam,ownActiveIds,mySubmitted);
  const canResolveTurn=room?.status==="battle"&&!turnAnimating&&alphaActionsComplete
    &&!sideHasUnfilledKo(alphaTeam,alphaActive)
    &&(battle.enemy_is_cpu||(betaActionsComplete&&!sideHasUnfilledKo(betaTeam,betaActive)));

  const refresh=useCallback(async(id=roomId)=>{
    if(!id||!activeUser)return;
    const [rr,pp]=await Promise.all([
      supabase.from("dream_clash_rooms").select("*").eq("id",id).single(),
      supabase.from("dream_clash_players").select("*").eq("room_id",id).order("joined_at")
    ]);
    if(rr.error)throw rr.error;if(pp.error)throw pp.error;
    if(!mountedRef.current)return;
    setRoom(rr.data);setMembers(pp.data||[]);
    if(rr.data.status==="cancelled"){
      setError("La stanza è stata annullata.");
      window.localStorage.removeItem("dream-clash-room-id");
      setRoomId(null);setScreen("menu");return;
    }
    const mine=(pp.data||[]).find(p=>p.user_id===activeUser.id);
    if(mine){if(mine.selected_sognatori?.length)setSelectedIds(mine.selected_sognatori);if(mine.active_sognatore_ids?.length)setActiveChoiceIds(mine.active_sognatore_ids);}
    if(["battle","resolving","won","lost","finished","completed"].includes(rr.data.status)||["won","lost"].includes(rr.data.battle_state?.result))setScreen(current=>current==="loading"?"loading":"battle");
    else if(rr.data.status==="battle_ready"){setLoadingProgress(0);setScreen("loading");}
    else if(rr.data.status==="active_selection")setScreen("starters");
    else if(rr.data.status==="team_selection")setScreen("team");
    else setScreen("lobby");
  },[roomId,activeUser]);

  useEffect(()=>{mountedRef.current=true;return()=>{mountedRef.current=false;};},[]);
  // Precarica i modelli mentre il giocatore sceglie la squadra/titolari:
  // quando si apre l'arena, rete e parsing GLB sono già stati anticipati.
  useEffect(()=>{
    if(!["team","starters","battle"].includes(screen))return;
    const ids=[
      ...(screen==="team"||screen==="starters"?myTeam:[]),
      ...activeChoiceIds,
      ...arenaAllies.map((fighter)=>fighter.originalId||fighter.id),
      ...arenaEnemies.map((fighter)=>fighter.originalId||fighter.id),
    ].filter(Boolean);
    if(ids.length)preloadAdventureGLBModels(ids);
  },[screen,myTeam,activeChoiceIds,arenaAllies,arenaEnemies]);

  useEffect(()=>{
    const media=window.matchMedia("(max-width: 640px)");
    const update=()=>setIsMobile(media.matches);
    update();
    if(media.addEventListener){media.addEventListener("change",update);return()=>media.removeEventListener("change",update);}
    media.addListener(update);return()=>media.removeListener(update);
  },[]);
  useEffect(()=>{
    setMusicMode(screen==="battle"?"battle":"main");
    return()=>setMusicMode("main");
  },[screen]);
  useEffect(()=>{
    if(!activeUser)return;
    const saved=window.localStorage.getItem("dream-clash-room-id");
    if(saved&&!roomId)setRoomId(saved);
  },[activeUser,roomId]);
  useEffect(()=>{
    if(roomId)window.localStorage.setItem("dream-clash-room-id",roomId);
    else window.localStorage.removeItem("dream-clash-room-id");
  },[roomId]);
  useEffect(()=>{setVisibleFrame(0);setCompletedPlaybackKey("");},[playbackKey]);
  const battleResult=battle.result==="won"||battle.result==="lost"?battle.result:null;
  const localVictory=battleResult?(mySide==="alpha"?battleResult==="won":battleResult==="lost"):null;
  const terminalRoom=Boolean(battleResult||["won","lost","finished","completed"].includes(room?.status));
  useEffect(()=>{
    // Il risultato server arriva insieme ai frame, ma non va mostrato finché
    // il client non ha riprodotto l’intera sequenza di attacchi e KO del turno.
    if(!terminalRoom||turnAnimating||!turnFrames.length||completedPlaybackKey!==playbackKey||terminalHandledRef.current)return;
    terminalHandledRef.current=true;
    setShowMoves(false);
    setShowBattleResult(true);
    const timer=window.setTimeout(()=>{
      window.localStorage.removeItem("dream-clash-room-id");
      setRoomId(null);
      setRoom(null);
      setMembers([]);
      setShowBattleResult(false);
      setScreen("menu");
      navigate("/dream-clash",{replace:true});
    },4000);
    return()=>window.clearTimeout(timer);
  },[terminalRoom,turnAnimating,turnFrames.length,completedPlaybackKey,playbackKey,navigate]);
  useEffect(()=>{
    if(screen!=="battle"||room?.status!=="battle")return;
    const turn=Number(battle.turn)||1;
    if(turn!==announcedTurnRef.current){
      announcedTurnRef.current=turn;
      setShowMoves(false);
      setOpenedMovesTurn(null);
    }
  },[screen,room?.status,battle.turn]);
  useEffect(()=>{
    if(!turnAnimating)return;
    const timer=window.setTimeout(()=>{
      const next=Math.min(visibleFrame+1,turnFrames.length);
      setVisibleFrame(next);
      if(next>=turnFrames.length)setCompletedPlaybackKey(playbackKey);
    },4000);
    return()=>window.clearTimeout(timer);
  },[turnAnimating,visibleFrame,turnFrames.length,playbackKey]);
  useEffect(()=>{
    if(!roomId)return;
    let active=true;
    const tick=async()=>{try{if(active)await refresh(roomId);}catch(e){if(active)setError(errorText(e));}};
    tick();const timer=window.setInterval(tick,1200);
    return()=>{active=false;window.clearInterval(timer);};
  },[roomId,refresh]);

  useEffect(()=>{
    if(room?.status!=="battle_ready"||!roomId||startRef.current)return;
    startRef.current=true;setBusy(true);
    supabase.functions.invoke("dream-clash-engine",{body:{mode:"start",roomId}})
      .then(({data,error:e})=>{if(e)throw e;if(data?.error)throw new Error(data.error);return refresh(roomId);})
      .catch(e=>setError(errorText(e)))
      .finally(()=>{startRef.current=false;setBusy(false);});
  },[room?.status,roomId,refresh]);

  useEffect(()=>{
    if(screen!=="loading")return;
    if(room?.status==="battle"||["resolving","won","lost","finished","completed"].includes(room?.status)){
      setLoadingProgress(100);
      const timer=window.setTimeout(()=>setScreen("battle"),350);
      return()=>window.clearTimeout(timer);
    }
    setLoadingProgress(0);
    const timer=window.setInterval(()=>setLoadingProgress(value=>Math.min(90,value+2)),100);
    return()=>window.clearInterval(timer);
  },[screen,room?.status]);

  useEffect(()=>{if(myActionsComplete)setShowMoves(false);},[myActionsComplete]);

  useEffect(()=>{
    if(!canResolveTurn||!roomId||resolveRef.current)return;
    resolveRef.current=true;
    supabase.functions.invoke("dream-clash-engine",{body:{mode:"resolve",roomId}})
      .then(({data,error:e})=>{if(e)throw e;if(data?.error)throw new Error(data.error);return refresh(roomId);})
      .catch(e=>setError(errorText(e)))
      .finally(()=>{resolveRef.current=false;});
  },[canResolveTurn,roomId,refresh,battle.turn]);

  const enterRoom=(id,code="")=>{terminalHandledRef.current=false;setShowBattleResult(false);setRoomId(id);setRoomCode(code);setError("");setSelectedIds([]);setActiveChoiceIds([]);setScreen("lobby");};
  const findPublic=async(selectedMode)=>{
    if(!activeUser)return setError("Preparazione della sessione ospite in corso. Riprova tra un istante.");
    setBusy(true);setError("");setMode(selectedMode);
    try{const {data,error:e}=await supabase.rpc("dream_clash_find_public_match",{p_mode:selectedMode});if(e)throw e;enterRoom(data.room_id,"");}
    catch(e){setError(errorText(e));}finally{setBusy(false);}
  };
  const createPrivate=async(selectedMode)=>{
    if(!activeUser)return setError("Preparazione della sessione ospite in corso. Riprova tra un istante.");
    setBusy(true);setError("");setMode(selectedMode);
    try{const code=makeCode();const {data,error:e}=await supabase.rpc("dream_clash_create_room",{p_mode:selectedMode,p_room_code:code});if(e)throw e;enterRoom(data.room_id,code);}
    catch(e){setError(errorText(e));}finally{setBusy(false);}
  };
  const joinPrivate=async()=>{
    if(!activeUser)return setError("Preparazione della sessione ospite in corso. Riprova tra un istante.");
    setBusy(true);setError("");
    try{const {data,error:e}=await supabase.rpc("dream_clash_join_room",{p_room_code:joinCode.trim().toUpperCase()});if(e)throw e;enterRoom(data.room_id,joinCode.trim().toUpperCase());}
    catch(e){setError(errorText(e));}finally{setBusy(false);}
  };
  const leaveRoom=async()=>{
    if(!roomId)return;
    setBusy(true);
    let succeeded=false;
    try{const {error:e}=await supabase.rpc("dream_clash_leave_room",{p_room_id:roomId});if(e)throw e;succeeded=true;}
    catch(e){setError(errorText(e));}
    finally{
      if(succeeded){window.localStorage.removeItem("dream-clash-room-id");setRoomId(null);setRoom(null);setMembers([]);setScreen("menu");}
      setConfirmAbandon(false);setBusy(false);
    }
  };
  const setCpuDifficulty=async(level)=>{
    if(!roomId||busy||!["1vcpu","2vcpu"].includes(room?.mode))return;
    setBusy(true);setError("");
    try{
      const {error:e}=await supabase.rpc("dream_clash_set_cpu_difficulty",{p_room_id:roomId,p_level:level});
      if(e)throw e;
      await refresh(roomId);
    }catch(e){setError(errorText(e));}finally{setBusy(false);}
  };
  const submitTeam=async()=>{
    if(selectedIds.length!==teamRequired)return;
    setBusy(true);setError("");
    try{const {error:e}=await supabase.rpc("dream_clash_submit_team",{p_room_id:roomId,p_sognatore_ids:selectedIds});if(e)throw e;await refresh(roomId);}
    catch(e){setError(errorText(e));}finally{setBusy(false);}
  };
  const submitStarters=async()=>{
    if(activeChoiceIds.length!==activeRequired)return;
    setBusy(true);setError("");
    try{const {error:e}=await supabase.rpc("dream_clash_submit_active",{p_room_id:roomId,p_sognatore_ids:activeChoiceIds});if(e)throw e;await refresh(roomId);}
    catch(e){setError(errorText(e));}finally{setBusy(false);}
  };
  const sendAction=async(actor,action)=>{
    if(busy||turnAnimating||mySubmitted[actor.id])return;
    setBusy(true);setError("");
    try{
      const {data,error:e}=await supabase.rpc("dream_clash_submit_action",{p_room_id:roomId,p_actor_id:actor.id,p_action:action});
      if(e)throw e;
      await refresh(roomId);
    }catch(e){setError(errorText(e));}
    finally{setBusy(false);}
  };
  const replaceFainted=async(actor,target)=>{
    if(busy)return;setBusy(true);setError("");
    try{const {data,error:e}=await supabase.functions.invoke("dream-clash-engine",{body:{mode:"replace",roomId,side:mySide,actorId:actor.id,targetId:target.id}});if(e)throw e;if(data?.error)throw new Error(data.error);await refresh(roomId);}
    catch(e){setError(errorText(e));}finally{setBusy(false);}
  };
  const togglePick=(id,setter,current,max)=>setter(current.includes(id)?current.filter(x=>x!==id):current.length<max?[...current,id]:current);

  if (!activeUser) return <main className="min-h-screen bg-slate-950 text-white grid place-items-center p-6"><div className="max-w-md text-center"><div className="text-5xl mb-4">⚡</div><h1 className="text-3xl font-black">DREAM CLASH</h1>{guestAuthLoading ? <p className="my-4 text-sm text-slate-300">Preparazione della partita ospite…</p> : <><p className="my-4 text-sm text-rose-300">{guestAuthError || "Non è stato possibile avviare la sessione ospite."}</p><button onClick={() => initializeGuestSession().catch(() => {})} className="rounded-xl bg-violet-600 px-6 py-3 font-bold">RIPROVA</button></>}<Link to="/" className="block mt-4 text-xs text-slate-400">Torna alla Home</Link></div></main>;

  return <main className={screen==="battle" ? "fixed inset-0 z-40 overflow-hidden bg-[#100b20] text-white" : "min-h-[100dvh] bg-[radial-gradient(ellipse_at_50%_0%,#4c1d95_0%,transparent_45%),linear-gradient(160deg,#090b1d,#111827_55%,#090b1d)] text-white px-3 py-5 sm:px-6 sm:py-8"}>
    <div className={screen==="battle" ? "h-full w-full" : "mx-auto max-w-6xl"}>
      {error&&<div role="alert" className="mb-4 rounded-xl border border-rose-400/30 bg-rose-950/60 p-3 text-sm text-rose-100">{error}<button onClick={()=>setError("")} className="float-right">✕</button></div>}

      {screen==="menu"&&<div className="mx-auto max-w-4xl">
        <header className="mb-8 text-center"><div className="text-5xl">⚡</div><h1 className="mt-2 text-4xl sm:text-6xl font-black tracking-tight bg-gradient-to-r from-fuchsia-300 via-violet-200 to-cyan-200 bg-clip-text text-transparent">DREAM CLASH</h1><p className="mx-auto mt-3 max-w-xl text-sm text-slate-300">Forma la tua squadra, invita gli amici o trova avversari online. Le battaglie sono sincronizzate dal server.</p></header>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">{MODES.map(m=><section key={m.id} className={`rounded-2xl border p-4 ${mode===m.id?"border-violet-300/60 bg-violet-500/10":"border-white/10 bg-slate-950/60"}`}><div className="flex items-center justify-between"><h2 className="text-xl font-black">{m.title}</h2><span className="text-[10px] text-violet-200">{m.players}</span></div><p className="my-3 min-h-10 text-xs leading-5 text-slate-400">{m.subtitle}</p><div className="grid gap-2">{m.id==="1vcpu"?<button disabled={busy} onClick={()=>createPrivate(m.id)} className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-3 text-xs font-black disabled:opacity-40">GIOCA DA SOLO</button>:<><button disabled={busy} onClick={()=>findPublic(m.id)} className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-3 text-xs font-black disabled:opacity-40">TROVA PARTITA PUBBLICA</button><button disabled={busy} onClick={()=>createPrivate(m.id)} className="rounded-xl border border-white/15 bg-white/5 px-3 py-3 text-xs font-bold disabled:opacity-40">CREA STANZA PRIVATA</button></>}</div></section>)}</div>
        <section className="mx-auto mt-4 max-w-xl rounded-2xl border border-white/10 bg-slate-950/70 p-4"><h3 className="mb-2 text-sm font-bold">Hai un codice invito?</h3><div className="flex gap-2"><input value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g,"").slice(0,6))} maxLength={6} placeholder="CODICE" className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/30 px-3 py-3 text-center font-black tracking-[.25em] outline-none focus:border-violet-400"/><button disabled={busy||joinCode.length!==6} onClick={joinPrivate} className="rounded-xl bg-fuchsia-600 px-5 text-xs font-black disabled:opacity-40">ENTRA</button></div></section>
      </div>}

      {screen==="loading"&&room&&<section className="mx-auto grid min-h-[65dvh] max-w-2xl place-items-center rounded-3xl border border-violet-300/20 bg-slate-950/75 p-6 text-center sm:p-8">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-black tracking-wide text-white">Caricamento...</h1>
          <div className="mt-6 h-3 w-full overflow-hidden rounded-full border border-violet-200/20 bg-white/10 shadow-inner">
            <div className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 via-violet-400 to-cyan-300 shadow-[0_0_18px_rgba(167,139,250,.65)] transition-[width] duration-100 ease-linear" style={{width: `${loadingProgress}%`}} />
          </div>
          <div className="mt-3 text-sm font-black tabular-nums text-violet-100">{loadingProgress}%</div>
        </div>
      </section>}

      {screen==="lobby"&&room&&<section className="mx-auto max-w-2xl rounded-3xl border border-violet-300/20 bg-slate-950/75 p-5 text-center sm:p-8">
        <div className="text-4xl">🛡️</div><h1 className="mt-2 text-2xl font-black">STANZA IN ATTESA</h1><p className="mt-2 text-sm text-slate-400">{MODES.find(m=>m.id===room.mode)?.subtitle}</p>
        {room.room_code&&<div className="my-5"><div className="text-[10px] font-bold tracking-widest text-slate-400">CODICE INVITO</div><div className="mt-1 text-4xl font-black tracking-[.3em] text-violet-200">{room.room_code}</div><button onClick={()=>navigator.clipboard?.writeText(room.room_code)} className="mt-2 rounded-lg bg-white/10 px-3 py-1.5 text-xs">Copia codice</button></div>}
        <div className="my-6 grid grid-cols-2 gap-3 text-left"><div className="rounded-xl border border-emerald-400/20 bg-emerald-500/5 p-3"><div className="mb-2 text-[10px] font-black tracking-widest text-emerald-300">SQUADRA ALPHA</div>{sideA.map(p=><div key={p.user_id} className="py-1 text-sm">{playerName(p)} {p.user_id===activeUser.id?"· Tu":""}</div>)}</div><div className="rounded-xl border border-rose-400/20 bg-rose-500/5 p-3"><div className="mb-2 text-[10px] font-black tracking-widest text-rose-300">SQUADRA BETA</div>{room.mode==="2vcpu"||room.mode==="1vcpu"?<div className="py-1 text-sm text-slate-400">CPU</div>:sideB.map(p=><div key={p.user_id} className="py-1 text-sm">{playerName(p)} {p.user_id===activeUser.id?"· Tu":""}</div>)}</div></div>
        <p className="mb-5 text-xs text-slate-400">Giocatori connessi: {members.length}/{room.mode==="1vcpu"?1:room.mode==="1vcpu"?1:room.mode==="2vcpu"?2:room.mode==="2v1"?3:4}. La selezione squadra si aprirà quando tutti i posti saranno occupati.</p>
        <button onClick={leaveRoom} disabled={busy} className="rounded-xl border border-white/15 px-5 py-3 text-xs font-bold">ESCI DALLA STANZA</button>
      </section>}

      {screen==="team"&&room&&<section className="rounded-3xl border border-violet-300/20 bg-slate-950/75 p-4 sm:p-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><div className="text-[10px] font-black tracking-[.3em] text-fuchsia-300">FASE 1 · COMPOSIZIONE</div><h1 className="mt-1 text-2xl font-black">Scegli i tuoi Sognatori</h1><p className="mt-1 text-xs text-slate-400">La tua squadra: {teamRequired} carte. Seleziona in ordine: i titolari verranno scelti nella fase successiva.</p></div><div className="rounded-xl bg-violet-500/15 px-4 py-2 text-sm font-black text-violet-200">{selectedIds.length}/{teamRequired}</div></div>
        {["1vcpu","2vcpu"].includes(room.mode)&&<div className="mb-5 rounded-2xl border border-amber-300/20 bg-amber-500/5 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="text-xs font-black tracking-widest text-amber-200">DIFFICOLTÀ CPU</div><p className="mt-1 text-[11px] text-slate-400">La CPU sceglierà quattro Custodi in base ai counter della vostra squadra.</p></div><div className="rounded-lg bg-amber-300/10 px-3 py-1.5 text-sm font-black text-amber-100">LIVELLO {room.cpu_difficulty||5}/10</div></div>
          <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-10">{Array.from({length:10},(_,i)=>i+1).map(level=><button key={level} type="button" disabled={busy||Boolean(members.some(p=>p.selected_sognatori?.length))} onClick={()=>setCpuDifficulty(level)} className={`rounded-lg border py-2 text-sm font-black transition ${Number(room.cpu_difficulty||5)===level?"border-amber-200 bg-amber-300 text-slate-950":"border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"} disabled:opacity-40`}>{level}</button>)}</div>
          <p className="mt-2 text-[10px] text-slate-400">{Number(room.cpu_difficulty||5)===10?"Incubo: i quattro Custodi con il matchup migliore contro il vostro team.":Number(room.cpu_difficulty||5)>=7?"Difficoltà alta: Custodi scelti per sfruttare le vostre debolezze.":"La difficoltà viene condivisa da tutta la squadra e applicata all'avvio della battaglia."}</p>
        </div>}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">{roster.map(s=><FighterCard key={s.id} fighter={s} active={selectedIds.includes(s.id)} badge={selectedIds.includes(s.id)?String(selectedIds.indexOf(s.id)+1):null} disabled={busy||(!selectedIds.includes(s.id)&&selectedIds.length>=teamRequired)} onClick={()=>togglePick(s.id,setSelectedIds,selectedIds,teamRequired)}/>)}</div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><div className="text-xs text-slate-400">{members.filter(p=>p.selected_sognatori?.length).length}/{members.length} giocatori hanno confermato la squadra</div><button onClick={submitTeam} disabled={busy||selectedIds.length!==teamRequired} className="rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 px-6 py-3 text-xs font-black disabled:opacity-40">CONFERMA SQUADRA</button></div>
      </section>}

      {screen==="starters"&&room&&<section className="mx-auto max-w-3xl rounded-3xl border border-violet-300/20 bg-slate-950/75 p-4 sm:p-6">
        <div className="text-[10px] font-black tracking-[.3em] text-fuchsia-300">FASE 2 · TITOLARI</div><h1 className="mt-1 text-2xl font-black">Chi scende in campo?</h1><p className="mt-2 text-xs text-slate-400">Scegli {activeRequired} titolar{activeRequired===1?"e":"i"} tra i tuoi Sognatori. Gli altri resteranno in panchina.</p>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">{myTeam.map(id=>roster.find(s=>s.id===id)).filter(Boolean).map(s=><FighterCard key={s.id} fighter={s} active={activeChoiceIds.includes(s.id)} badge={activeChoiceIds.includes(s.id)?"TITOLARE":null} disabled={busy||(!activeChoiceIds.includes(s.id)&&activeChoiceIds.length>=activeRequired)} onClick={()=>togglePick(s.id,setActiveChoiceIds,activeChoiceIds,activeRequired)}/>)}</div>
        <div className="mt-5 flex items-center justify-between gap-3"><span className="text-xs text-slate-400">{members.filter(p=>p.active_sognatore_ids?.length).length}/{members.length} conferme</span><button onClick={submitStarters} disabled={busy||activeChoiceIds.length!==activeRequired} className="rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 px-6 py-3 text-xs font-black disabled:opacity-40">CONFERMA TITOLARI</button></div>
      </section>}

      {screen==="battle"&&room&&isBattle&&<div className="fixed inset-0 h-[100dvh] w-full overflow-hidden bg-[#100b20]">
        <div className="absolute inset-0">
          <DreamClashArena fullscreen allies={arenaAllies} enemies={arenaEnemies} mobile={isMobile} turnNumber={battle.turn||1} currentEvent={currentTurnFrame} eventKey={turnAnimating?`${battle.turn||1}:${visibleFrame}:${lastTurnLogKey}`:""} isPlayingEvents={turnAnimating} eventText={currentTurnMessage}/>

        </div>
        <div className="absolute bottom-[max(14px,env(safe-area-inset-bottom))] right-2 z-30 flex items-center gap-1.5">
          <button type="button" onClick={()=>{setOpenedMovesTurn(Number(battle.turn)||1);setShowMoves(v=>!v);}} className={`h-10 w-10 rounded-xl border border-violet-200/50 bg-violet-700/95 text-lg shadow-lg backdrop-blur-md transition-all duration-300 ${!turnAnimating&&openedMovesTurn!==(Number(battle.turn)||1)?"animate-pulse ring-4 ring-amber-300 shadow-[0_0_22px_8px_rgba(251,191,36,.75)] scale-110":"ring-0"}`} aria-label="Lotta">⚔️</button>
          <div className="relative"><button type="button" onClick={()=>setShowInfoMenu(v=>!v)} className="h-10 w-10 rounded-xl border border-cyan-100/50 bg-slate-900/95 text-lg shadow-lg backdrop-blur-md" aria-label="Informazioni">ℹ️</button>
            {showInfoMenu&&<div className="absolute bottom-12 right-0 z-50 w-48 rounded-2xl border border-white/15 bg-slate-950/95 p-2 shadow-2xl">
              <button onClick={()=>{setShowInfoMenu(false);setShowAffinity(true);}} className="w-full rounded-xl px-3 py-3 text-left text-sm font-bold hover:bg-white/10">📊 Affinità</button>
              <button onClick={()=>{setShowInfoMenu(false);setShowLog(true);}} className="w-full rounded-xl px-3 py-3 text-left text-sm font-bold hover:bg-white/10">📜 Log</button>
              <button onClick={()=>{setShowInfoMenu(false);setShowRoster(true);}} className="w-full rounded-xl px-3 py-3 text-left text-sm font-bold hover:bg-white/10">🔎 Sognatori</button>
            </div>}
          </div>
          <button type="button" onClick={()=>setConfirmAbandon(true)} className="h-10 w-10 rounded-xl border border-rose-200/50 bg-rose-700/95 text-lg shadow-lg backdrop-blur-md" aria-label="Abbandona">🏳️</button>
        </div>
        {showMoves&&room.status==="battle"&&<section className="absolute inset-x-0 bottom-0 z-40 max-h-[78dvh] overflow-y-auto rounded-t-3xl border-t border-violet-200/30 bg-slate-950/95 p-4 pb-24 shadow-2xl">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-black tracking-wider">LOTTA · LE TUE MOSSE</h2><button onClick={()=>setShowMoves(false)} className="rounded-lg bg-white/10 px-3 py-2 text-xs font-bold">CHIUDI ✕</button></div>
          {myActors.filter(alive).length===0&&myKoActors.length===0&&<p className="text-xs text-slate-400">In attesa della prossima azione.</p>}
          {myKoActors.length>0&&<div className="mb-3 rounded-xl border border-rose-400/30 bg-rose-950/25 p-3"><div className="mb-2 text-[10px] font-black tracking-widest text-rose-200">SOSTITUZIONE · SOGNATORE KO</div>{myKoActors.map(actor=><div key={actor.id} className="mb-2 last:mb-0"><div className="mb-2 text-xs font-bold text-rose-100">{nameOf(actor)} è RIBALTATO</div><div className="flex flex-wrap gap-2">{myBench.filter(alive).map(s=><button key={s.id} disabled={busy||turnAnimating} onClick={()=>replaceFainted(actor,s)} className="rounded-lg bg-violet-500/20 px-3 py-2 text-xs font-bold">{nameOf(s)}</button>)}</div></div>)}</div>}
          <div className="grid gap-3 md:grid-cols-2">{myActors.filter(alive).map(actor=>{
            const submitted=mySubmitted[actor.id];
            const bench=myBench.filter(alive);
            if(!alive(actor))return <div key={actor.id} className="rounded-xl border border-rose-400/30 bg-rose-950/30 p-3"><div className="font-bold">{nameOf(actor)} è KO</div><p className="my-2 text-xs text-slate-300">Scegli un sostituto dalla tua panchina.</p><div className="flex flex-wrap gap-2">{bench.map(s=><button key={s.id} disabled={busy||turnAnimating} onClick={()=>replaceFainted(actor,s)} className="rounded-lg bg-violet-500/20 px-3 py-2 text-xs">{nameOf(s)}</button>)}</div></div>;
            return <div key={actor.id} className="rounded-xl border border-white/10 bg-white/5 p-3"><div className="mb-2 flex items-center gap-2"><img src={actor.img} alt="" className="h-9 w-9 object-contain"/><div><div className="text-sm font-bold">{nameOf(actor)}</div><div className="text-[10px] text-slate-400">{actor.hp}/{actor.maxHp||20} HP</div></div></div>
              {submitted?<div className="rounded-lg bg-emerald-500/10 p-2 text-xs text-emerald-200">✓ Mossa inviata · in attesa degli altri giocatori</div>:<div className="space-y-2"><div className="flex gap-2"><button disabled={busy||turnAnimating} onClick={()=>setPendingTarget(p=>({...p,[actor.id]:"attack"}))} className="flex-1 rounded-lg bg-rose-500/20 py-2 text-xs font-bold">⚔️ ATTACCA</button><button disabled={busy||turnAnimating||actor.protectedLastTurn} onClick={()=>sendAction(actor,{type:"protect"})} className="flex-1 rounded-lg bg-sky-500/20 py-2 text-xs font-bold disabled:opacity-30">🛡️ PROTEGGI</button><button disabled={busy||turnAnimating||!bench.length||actor.cannotSwitch} onClick={()=>setPendingTarget(p=>({...p,[actor.id]:"switch"}))} className="flex-1 rounded-lg bg-violet-500/20 py-2 text-xs font-bold">🔄 CAMBIA</button></div>
                {pendingTarget[actor.id]==="attack"&&<div className="mt-2 rounded-xl border border-rose-300/25 bg-slate-950/80 p-3">
                  <strong className="text-[11px] font-black text-rose-200">SCEGLI IL BERSAGLIO</strong>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {otherActiveFighters.map(target=>{
                      const preview=calcDamage(actor,target);
                      const selected=attackTargetByActor[actor.id]===target.id;
                      return <button key={target.id} type="button" disabled={busy||turnAnimating}
                        onClick={()=>setAttackTargetByActor(current=>({...current,[actor.id]:target.id}))}
                        className={`min-h-12 rounded-lg border px-2 py-2 text-[10px] font-bold transition ${selected?"border-amber-300 bg-amber-300/15":"border-white/15 bg-white/5 hover:bg-white/10"}`}>
                        {nameOf(target)}
                        <span className={`mt-1 block font-black ${preview.immune?"text-rose-300":"text-emerald-200"}`}>{preview.immune?"0 DANNO":`~${preview.dmg} DANNO`}</span>
                      </button>;
                    })}
                  </div>
                  <div className="mt-3 rounded-lg bg-white/5 p-2">
                    <div className="mb-2 text-[10px] font-black text-slate-300">ANTEPRIMA DANNO · SE CAMBIA IL BERSAGLIO</div>
                    {otherBench.filter(alive).length>0&&<>
                      <div className="mt-2 text-[10px] font-black text-emerald-200">PANCHINARI · IPOTESI DI SWITCH</div>
                      {otherBench.filter(alive).map(target=>{
                        const preview=calcDamage(actor,target);
                        return <div key={target.id} className="mt-1 flex justify-between gap-2 text-[11px]">
                          <span>{nameOf(target)}</span>
                          <strong className={preview.immune?"text-rose-300":"text-emerald-200"}>{preview.immune?"0":`~${preview.dmg}`} HP</strong>
                        </div>;
                      })}
                    </>}
                    <p className="mt-2 text-[9px] leading-4 text-slate-400">Stima basata su ATT, DIF, affinità e abilità difensive attuali. Le abilità attivate durante la risoluzione possono modificare il risultato.</p>
                  </div>
                  <button type="button" disabled={busy||turnAnimating||!otherActiveFighters.some(target=>target.id===attackTargetByActor[actor.id])}
                    onClick={()=>{
                      const targetId=attackTargetByActor[actor.id];
                      setPendingTarget(current=>({...current,[actor.id]:null}));
                      setAttackTargetByActor(current=>({...current,[actor.id]:""}));
                      sendAction(actor,{type:"attack",targetId});
                    }}
                    className="mt-2 w-full rounded-lg bg-gradient-to-r from-rose-600 to-orange-500 px-3 py-3 text-xs font-black text-white disabled:opacity-40">CONFERMA ATTACCO</button>
                  <button type="button" disabled={busy} onClick={()=>{setPendingTarget(current=>({...current,[actor.id]:null}));setAttackTargetByActor(current=>({...current,[actor.id]:""}));}}
                    className="mt-2 w-full rounded-lg bg-white/10 px-3 py-2 text-xs font-bold text-slate-200">ANNULLA</button>
                </div>}
                {pendingTarget[actor.id]==="switch"&&<div className="flex flex-wrap gap-2">{bench.map(target=><button key={target.id} disabled={busy||turnAnimating} onClick={()=>{setPendingTarget(p=>({...p,[actor.id]:null}));sendAction(actor,{type:"switch",targetId:target.id});}} className="rounded-lg border border-violet-300/20 bg-violet-500/10 px-3 py-2 text-xs">{nameOf(target)}</button>)}</div>}
              </div>}
            </div>;
          })}</div>
          <p className="mt-3 text-center text-[10px] text-slate-500">Le mosse vengono risolte dal server quando entrambe le squadre hanno confermato.</p>
        </section>}
        {room.status==="resolving"&&<div className="absolute top-4 left-1/2 z-30 -translate-x-1/2 rounded-xl bg-violet-950/90 px-4 py-2 text-xs font-bold text-violet-100 shadow-xl">Risoluzione del turno…</div>}
        {showBattleResult&&<div className="absolute inset-0 z-[200] grid place-items-center bg-slate-950/80 p-5 backdrop-blur-sm"><div className={`w-full max-w-sm rounded-3xl border p-7 text-center shadow-2xl ${localVictory?"border-emerald-300/60 bg-emerald-950/90":"border-rose-300/60 bg-rose-950/90"}`}><div className="text-6xl">{localVictory?"🏆":"💔"}</div><h2 className="mt-4 text-3xl font-black tracking-wider">{localVictory?"VITTORIA!":"SCONFITTA"}</h2><p className="mt-2 text-sm text-slate-200">{localVictory?"La squadra avversaria non ha più Sognatori.":"La tua squadra non ha più Sognatori."}</p><p className="mt-5 text-xs font-bold text-white/70">Ritorno a Dream Clash…</p></div></div>}
      </div>}
    </div>
    {confirmAbandon&&<div className="fixed inset-0 z-[510] grid place-items-center bg-black/85 p-4"><div className="w-full max-w-sm rounded-2xl border border-rose-300/30 bg-slate-950 p-5"><div className="text-3xl">🏳️</div><h2 className="mt-2 text-lg font-black">Abbandonare la partita?</h2><p className="my-3 text-xs leading-5 text-slate-400">La tua squadra perderà per forfait e gli avversari riceveranno la vittoria.</p><div className="flex gap-2"><button onClick={leaveRoom} disabled={busy} className="flex-1 rounded-xl bg-rose-600 px-3 py-3 text-xs font-black">CONFERMA</button><button onClick={()=>setConfirmAbandon(false)} className="flex-1 rounded-xl bg-white/10 px-3 py-3 text-xs font-bold">ANNULLA</button></div></div></div>}
    {showAffinity&&<div className="fixed inset-0 z-[500] grid place-items-center bg-black/85 p-3" onClick={()=>setShowAffinity(false)}><div className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-violet-300/30 bg-slate-950 p-4" onClick={e=>e.stopPropagation()}><div className="mb-3 flex items-center justify-between"><h2 className="font-black">TABELLA DELLE AFFINITÀ</h2><button onClick={()=>setShowAffinity(false)}>✕</button></div><TypeChartTable/></div></div>}
    {showRoster&&<div role="dialog" aria-modal="true" aria-label="Statistiche Sognatori" className="fixed inset-0 z-[500] grid place-items-center bg-black/85 p-2 sm:p-4" onClick={()=>setShowRoster(false)}>
      <section className="max-h-[94dvh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-emerald-300/30 bg-[radial-gradient(ellipse_at_50%_0%,rgba(55,120,75,.22),transparent_42%),linear-gradient(145deg,#17251e,#0b1512)] p-3 text-white shadow-2xl sm:p-5" onClick={e=>e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-black tracking-wide text-emerald-100">SOGNATORI · STATISTICHE E ABILITÀ</h2><button type="button" className="rounded-lg border border-white/20 px-3 py-2 text-xs font-bold" onClick={()=>setShowRoster(false)}>CHIUDI ✕</button></div>
        {[
          {title:"ALLEATI",team:ownTeam,activeIds:ownActiveIds,color:"text-emerald-200",border:"border-emerald-400/80",background:"bg-gradient-to-br from-emerald-950 to-green-950/70",accent:"text-emerald-200"},
          {title:"CUSTODI",team:otherTeam,activeIds:otherActiveIds,color:"text-rose-200",border:"border-rose-400/80",background:"bg-gradient-to-br from-rose-950 to-red-950/70",accent:"text-rose-200"}
        ].map(group=>{
          const starters=new Set(group.activeIds||[]);
          const ordered=[...group.team.filter(s=>starters.has(s.id)),...group.team.filter(s=>!starters.has(s.id))];
          return <section key={group.title} className="mb-5">
            <h3 className={`mb-2 text-sm font-black tracking-[.18em] ${group.color}`}>{group.title}</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {ordered.map(fighter=>{
                const base=ROSTER.find(s=>s.id===(fighter.originalId||fighter.id))||fighter;
                const isStarter=starters.has(fighter.id);
                const stats=[["ATT",base.att,effAtt(fighter)],["DIF",base.dif,effDef(fighter)],["VEL",base.vel,effVel(fighter)]];
                const artwork=base.img||fighter.img||fighter.artwork||fighter.image;
                const maxHp=Number(fighter.hpMax||fighter.maxHp)||20;
                const isKo=!alive(fighter);
                return <article key={fighter.id} className={`relative rounded-2xl border p-3 shadow-lg ${isKo?"border-rose-400/80 bg-gradient-to-br from-rose-950 to-slate-950 opacity-90":`${group.border} ${group.background}`}`}>
                  {isKo&&<span className="absolute right-2 top-2 rounded-full border border-rose-300/70 bg-rose-600 px-2 py-1 text-[9px] font-black tracking-wider text-white">KO · RIBALTATO</span>}
                  <div className="flex items-center gap-3">
                    {artwork?<img src={artwork} alt={nameOf(fighter)} loading="lazy" className="h-[68px] w-[68px] shrink-0 rounded-xl bg-black/30 object-contain"/>:<div className="grid h-[68px] w-[68px] shrink-0 place-items-center rounded-xl bg-black/30 text-2xl">✨</div>}
                    <div className="min-w-0 flex-1"><strong className="block truncate text-base">{nameOf(fighter)}</strong><span className={`text-[10px] font-black ${group.accent}`}>{isStarter?"TITOLARE":"PANCHINARO"}</span><div className="mt-1 text-[11px] text-slate-200">{fighter.tipo||base.tipo||fighter.fazione||"Sognatore"} · HP {Math.max(0,Number(fighter.hp)||0)}/{maxHp}</div></div>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-1.5">
                    {stats.map(([label,original,current])=><div key={label} className="rounded-lg bg-black/25 px-1.5 py-2 text-center"><strong className="text-xs">{label}</strong><div className="mt-1 text-[10px] text-slate-300">Base: {original??"—"}</div><div className={`mt-0.5 text-xs font-black ${group.accent}`}>Attuale: {current}</div></div>)}
                  </div>
                  <div className="mt-3 text-[11px]"><strong className={group.accent}>ABILITÀ · {base.abil||fighter.abil||"Non disponibile"}</strong><p className="mt-1 leading-relaxed text-slate-100">{base.abilDesc||fighter.abilDesc||fighter.abil2Desc||"Descrizione non disponibile."}</p>{fighter.abilityNullified&&<span className="mt-1 block font-bold text-rose-200">Abilità attualmente annullata</span>}</div>
                </article>;
              })}
            </div>
          </section>;
        })}
      </section>
    </div>}
    {showLog&&<div className="fixed inset-0 z-[500] grid place-items-center bg-black/80 p-4" onClick={()=>setShowLog(false)}><div className="max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-violet-300/30 bg-slate-950 p-4" onClick={e=>e.stopPropagation()}><div className="mb-3 flex items-center justify-between"><h2 className="font-black">LOG COMPLETO</h2><button onClick={()=>setShowLog(false)}>✕</button></div><div className="space-y-2">{allLog.map((line,i)=><div key={i} className="rounded-lg bg-white/5 p-2 text-xs text-slate-200">{line}</div>)}</div></div></div>}
  </main>;
}
