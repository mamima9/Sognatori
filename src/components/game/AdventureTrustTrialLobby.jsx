import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { openTrustTrial, submitTrustTrialTeam, voteTrustTrialExclusion } from "@/lib/adventureTrustTrial";
import BattlePokemon from "./BattlePokemon";
import TrustTrialBraciombraArena from "./TrustTrialBraciombraArena";
import { calcDamage, effAtt, effDef, effVel } from "@/lib/battleEngine";
import { ROSTER } from "@/lib/sognatoriData";
import TypeChartTable from "./TypeChartTable";

const GOLD = "#f2cb83";
const PANEL = { width:"min(100%,1080px)",maxHeight:"min(96vh,980px)",overflowY:"auto",padding:22,borderRadius:22,border:"1px solid #c8b17a88",background:"radial-gradient(ellipse at 50% 0%,rgba(112,91,49,.35),transparent 42%),linear-gradient(145deg,#17251e,#0b1512)",boxShadow:"0 24px 70px #000d",color:"#fff4df" };
const button = { border:"1px solid #d6b77a88",borderRadius:11,padding:"10px 13px",background:"linear-gradient(135deg,#f8d99a,#d7a95e)",color:"#18231b",fontWeight:900,cursor:"pointer" };
const secondary = { ...button,background:"#ffffff12",color:"#fff4df",border:"1px solid #ffffff30" };
const card = { padding:12,borderRadius:14,background:"#ffffff0c",border:"1px solid #ffffff20" };
const alive = (s) => s && !s.fainted && Number(s.hp)>0;
const displayName = (s) => s?.nome || s?.name || s?.id || "Sognatore";
const selectionCounts = (n) => n===1?[4]:n===2?[2,2]:n===3?[2,1,1]:n===4?[1,1,1,1]:[];
const functionErrorMessage = async (error) => {
  const status = error?.context?.status;
  try {
    const body = await error?.context?.clone?.().json();
    if (body?.error) return `Edge Function ${status || ""}: ${body.error}`.trim();
    if (body?.message) return `Edge Function ${status || ""}: ${body.message}`.trim();
  } catch {}
  return [status ? `HTTP ${status}` : "", error?.message || "Errore Edge Function"].filter(Boolean).join(" · ");
};

export default function AdventureTrustTrialLobby({ event,sessionId,userId,players=[],roster=[],onClose }) {
  const [isMobile,setIsMobile]=useState(()=>typeof window!=="undefined"&&window.matchMedia("(max-width: 640px)").matches);
  useEffect(()=>{
    const media=window.matchMedia("(max-width: 640px)");
    const update=()=>setIsMobile(media.matches);
    update();
    if(media.addEventListener){media.addEventListener("change",update);return()=>media.removeEventListener("change",update);}
    media.addListener(update);return()=>media.removeListener(update);
  },[]);
  const panelStyle={...PANEL,maxHeight:isMobile?"calc(100dvh - 8px)":PANEL.maxHeight,padding:isMobile?9:PANEL.padding,borderRadius:isMobile?15:PANEL.borderRadius};
  const [roomId,setRoomId]=useState(null),[room,setRoom]=useState(null),[members,setMembers]=useState([]);
  const [selectedIds,setSelectedIds]=useState([]),[activeChoiceIds,setActiveChoiceIds]=useState([]),[voteTarget,setVoteTarget]=useState("");
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const [showAffinityTable,setShowAffinityTable]=useState(false),[showFullLog,setShowFullLog]=useState(false);
  const [attackTargetByActor,setAttackTargetByActor]=useState({});
  const [switchActorId,setSwitchActorId]=useState("");
  const [showSognatori,setShowSognatori]=useState(false);
  const [turnEventCursor,setTurnEventCursor]=useState(0);
  const [playedTurnKey,setPlayedTurnKey]=useState("");
  const eventTimerRef=useRef(null);
  const selectionDirtyRef=useRef(false),startingRef=useRef(false),resolvingRef=useRef(false);

  const refresh=useCallback(async(id)=>{
    if(!id)return;
    const [rr,mr]=await Promise.all([
      supabase.from("adventure_trust_trial_rooms").select("*").eq("id",id).single(),
      supabase.from("adventure_trust_trial_players").select("*").eq("room_id",id).order("joined_at")
    ]);
    if(rr.error)throw rr.error;if(mr.error)throw mr.error;
    setRoom(rr.data);setMembers(mr.data||[]);
    if(rr.data?.active_sognatore_ids?.length===2)setActiveChoiceIds(rr.data.active_sognatore_ids);
    const mine=(mr.data||[]).find(p=>p.user_id===userId);
    if(mine&&!selectionDirtyRef.current)setSelectedIds(mine.selected_sognatori||[]);
  },[userId]);

  useEffect(()=>{
    let active=true;setLoading(true);
    openTrustTrial(sessionId,event.cityId,event.dungeonBossId).then(async result=>{
      if(!active)return;if(!result?.room_id)throw new Error("La stanza della prova non è stata creata.");
      setRoomId(result.room_id);await refresh(result.room_id);
    }).catch(e=>{if(active)setError(e?.message||"Impossibile aprire la Prova di Fiducia.");})
      .finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[sessionId,event.cityId,event.dungeonBossId,refresh]);

  useEffect(()=>{
    if(!roomId)return undefined;
    const timer=window.setInterval(()=>refresh(roomId).catch(e=>setError(e?.message||"Aggiornamento non riuscito.")),1100);
    return()=>window.clearInterval(timer);
  },[roomId,refresh]);

  useEffect(()=>{
    if(room?.status!=="battle_ready"||!roomId||startingRef.current)return;
    startingRef.current=true;setBusy(true);
    supabase.functions.invoke("adventure-trust-trial-engine",{body:{mode:"start",roomId}})
      .then(({data,error:invokeError})=>{if(invokeError)throw invokeError;if(data?.error)throw new Error(data.error);return refresh(roomId);})
      .catch(async e=>setError(await functionErrorMessage(e)))
      .finally(()=>{startingRef.current=false;setBusy(false);});
  },[room?.status,roomId,refresh]);

  const me=members.find(p=>p.user_id===userId);
  const activeIds=room?.active_player_ids||[];
  const activeMembers=members.filter(p=>activeIds.includes(p.user_id));
  const isActivePlayer=activeIds.includes(userId);
  const otherSelected=new Set(activeMembers.filter(p=>p.user_id!==userId).flatMap(p=>p.selected_sognatori||[]));
  const playerName=id=>players.find(p=>p.user_id===id)?.character_id||("Giocatore "+String(id).slice(0,6));
  const interactedCount=members.filter(p=>p.interacted_at).length;
  const submittedCount=activeMembers.filter(p=>(p.selected_sognatori||[]).length>0).length;
  const rules=selectionCounts(activeIds.length);
  const requiredChoices=rules.length===0?0:(activeIds.length===3?(selectedIds.length===2?2:1):(rules[activeIds.indexOf(userId)]||0));
  const someoneHasTwo=activeMembers.some(p=>p.user_id!==userId&&(p.selected_sognatori||[]).length===2);
  const canChooseTwo=activeIds.length===3&&!someoneHasTwo;
  const maxChoices=activeIds.length===3?(canChooseTwo?2:1):(rules[activeIds.indexOf(userId)]||0);
  const submittedVotes=members.filter(p=>p.vote_exclude_user_id).length;

  const submitVote=async()=>{
    if(!voteTarget)return;setBusy(true);setError("");
    try{await voteTrustTrialExclusion(roomId,voteTarget);setVoteTarget("");await refresh(roomId);}
    catch(e){setError(e?.message||"Voto non registrato.");}finally{setBusy(false);}
  };
  const submitActiveChoice=async()=>{
    if(activeChoiceIds.length!==2)return;setBusy(true);setError("");
    try{const {error:choiceError}=await supabase.rpc("adventure_trust_trial_submit_active_sognatori",{p_room_id:roomId,p_sognatore_ids:activeChoiceIds});if(choiceError)throw choiceError;await refresh(roomId);}
    catch(e){setError(e?.message||"Scelta dei titolari non registrata.");}finally{setBusy(false);}
  };

  const submitTeam=async()=>{
    if(!selectedIds.length)return;setBusy(true);setError("");
    try{await submitTrustTrialTeam(roomId,selectedIds);selectionDirtyRef.current=false;await refresh(roomId);}
    catch(e){setError(e?.message||"Squadra non registrata.");}finally{setBusy(false);}
  };

  const battle=room?.battle_state||{},playerTeam=battle.player_team||[],enemyTeam=battle.enemy_team||[];
  // La coppia confermata nella stanza è la fonte autorevole: non mostrare mai
  // i quattro membri del roster come titolari, anche con uno stato partita legacy.
  const inBattle=["battle","resolving","won","lost"].includes(room?.status);
  const confirmedStarters=inBattle && Array.isArray(battle.active_player_ids)
    ? battle.active_player_ids
    : (room?.active_sognatore_ids||[]).length===2
      ? room.active_sognatore_ids
      : (battle.active_player_ids||[]).slice(0,2);
  const activeAllies=confirmedStarters.map(id=>playerTeam.find(s=>s.id===id)).filter(Boolean).slice(0,2);
  const activeEnemies=(battle.active_enemy_ids||[]).slice(0,2).map(id=>enemyTeam.find(s=>s.id===id)).filter(Boolean).slice(0,2);
  const playerBench=playerTeam.filter(s=>!activeAllies.some(active=>active.id===s.id));
  const enemyBench=enemyTeam.filter(s=>!activeEnemies.some(active=>active.id===s.id));
  const mySelectedIds=new Set(me?.selected_sognatori||[]);
  const hasLivingPlayerBench=playerBench.some(alive);
  // Mantieni visibile anche lo slot KO: in singolo deve poter ricevere
  // una sostituzione manuale finché resta almeno una riserva viva.
  const myActors=activeAllies.filter(s=>mySelectedIds.has(s.id)&&(alive(s)||hasLivingPlayerBench));
  const submittedActions=battle.actions||{};
  const turnFrames=Array.isArray(battle.last_turn_frames)?battle.last_turn_frames:[];
  const eventFrames=turnFrames.filter(frame=>Boolean(frame?.text));
  const turnEvents=eventFrames.length?eventFrames.map(frame=>frame.text):(Array.isArray(battle.last_turn_log)?battle.last_turn_log.filter(Boolean):[]);
  const turnEventKey=turnEvents.length?String(battle.turn||0)+":"+turnEvents.join("\\u241f"):"";
  // Avvia la riproduzione dal primo frame già al primo render del nuovo turno:
  // evita che il nuovo Custode appaia per un istante prima della scena del KO.
  const effectiveTurnCursor=playedTurnKey===turnEventKey?turnEventCursor:0;
  const currentTurnFrame=turnEventKey?eventFrames[effectiveTurnCursor]:null;
  const eventHp=currentTurnFrame?.hp||(turnEventKey?eventFrames.at(-1)?.hp:null)||battle.last_turn_start_hp||null;
  const removedIds=currentTurnFrame?.removedIds||((turnEventKey&&effectiveTurnCursor>=turnEvents.length)?(eventFrames.at(-1)?.removedIds||[]):[]);
  const isPlayingTurnEvents=Boolean(turnEventKey)&&effectiveTurnCursor<turnEvents.length;
  // Durante la sequenza mantieni in arena gli stessi titolari che erano in campo
  // prima della risoluzione. Il Custode KO resta visibile fino al frame d'ingresso.
  const resolveFrameSwitch=(team,frame)=>{
    if(frame?.kind==="switch"&&frame.incomingId&&frame.outgoingId){
      return {incoming:team.find(s=>s.id===frame.incomingId),outgoing:team.find(s=>s.id===frame.outgoingId)};
    }
    const match=String(frame?.text||"").match(/^Entra\s+(.+?)\s+al posto di\s+(.+?)\.$/i);
    if(match)return {incoming:team.find(s=>displayName(s)===match[1].trim()),outgoing:team.find(s=>displayName(s)===match[2].trim())};
    const alternate=String(frame?.text||"").match(/^(.+?)\s+lascia il campo\.\s*Entra\s+(.+?)\.$/i);
    if(alternate)return {incoming:team.find(s=>displayName(s)===alternate[2].trim()),outgoing:team.find(s=>displayName(s)===alternate[1].trim())};
    return null;
  };
  const inferTurnStartIds=(team,currentIds)=>{
    const ids=[...currentIds];
    [...turnFrames].reverse().forEach(frame=>{
      const change=resolveFrameSwitch(team,frame);
      if(!change?.incoming||!change?.outgoing)return;
      const slot=ids.indexOf(change.incoming.id);
      if(slot>=0)ids[slot]=change.outgoing.id;
    });
    return ids;
  };
  const eventPlayerIds=Array.isArray(battle.last_turn_start_player_ids)?battle.last_turn_start_player_ids:inferTurnStartIds(playerTeam,activeAllies.map(s=>s.id));
  const eventEnemyIds=Array.isArray(battle.last_turn_start_enemy_ids)?battle.last_turn_start_enemy_ids:inferTurnStartIds(enemyTeam,activeEnemies.map(s=>s.id));
  const advanceEventLineup=(team,startIds)=>{
    const ids=[...startIds];
    eventFrames.slice(0,effectiveTurnCursor+1).forEach(frame=>{
      const change=resolveFrameSwitch(team,frame);
      if(!change?.incoming||!change?.outgoing)return;
      const slot=ids.indexOf(change.outgoing.id);
      if(slot>=0)ids[slot]=change.incoming.id;
    });
    return ids;
  };
  const arenaPlayerIds=isPlayingTurnEvents?advanceEventLineup(playerTeam,eventPlayerIds):activeAllies.map(s=>s.id);
  const arenaEnemyIds=isPlayingTurnEvents?advanceEventLineup(enemyTeam,eventEnemyIds):activeEnemies.map(s=>s.id);
  const arenaPlayerLineup=arenaPlayerIds.map(id=>playerTeam.find(s=>s.id===id)).filter(Boolean).slice(0,2);
  const arenaEnemyLineup=arenaEnemyIds.map(id=>enemyTeam.find(s=>s.id===id)).filter(Boolean).slice(0,2);
  const arenaAllies=eventHp?arenaPlayerLineup.map(fighter=>({...fighter,hp:eventHp[fighter.id]??fighter.hp,fainted:removedIds.includes(fighter.id)})):arenaPlayerLineup;
  const arenaEnemies=eventHp?arenaEnemyLineup.map(fighter=>({...fighter,hp:eventHp[fighter.id]??fighter.hp,fainted:removedIds.includes(fighter.id)})):arenaEnemyLineup;
  const replacementPhaseReady=!isPlayingTurnEvents&&Boolean(turnEventKey);
  useEffect(()=>{
    if(!turnEventKey)return;
    if(playedTurnKey!==turnEventKey){
      if(eventTimerRef.current)window.clearTimeout(eventTimerRef.current);
      setPlayedTurnKey(turnEventKey);
      setTurnEventCursor(0);
      return;
    }
    if(turnEventCursor>=turnEvents.length)return;
    const line=turnEvents[turnEventCursor]||"";
    // Ogni evento della Prova di Fiducia resta leggibile e animato per 4 secondi reali.
    eventTimerRef.current=window.setTimeout(()=>setTurnEventCursor(index=>index+1),4000);
    return()=>{if(eventTimerRef.current)window.clearTimeout(eventTimerRef.current);};
  },[turnEventKey,playedTurnKey,turnEventCursor]);
  useEffect(()=>()=>{if(eventTimerRef.current)window.clearTimeout(eventTimerRef.current);},[]);
  const sendAction=async(actor,action)=>{
    if(busy||isPlayingTurnEvents||submittedActions[actor.id])return;setBusy(true);setError("");
    try{
      const {data,error:rpcError}=await supabase.rpc("adventure_trust_trial_submit_action",{p_room_id:roomId,p_actor_id:actor.id,p_action:action});
      if(rpcError)throw rpcError;await refresh(roomId);
      if(data?.ready&&!resolvingRef.current){
        resolvingRef.current=true;
        const {data:resolved,error:resolveError}=await supabase.functions.invoke("adventure-trust-trial-engine",{body:{mode:"resolve",roomId}});
        if(resolveError)throw new Error(await functionErrorMessage(resolveError));if(resolved?.error)throw new Error(resolved.error);await refresh(roomId);
      }
    }catch(e){setError(e?.message||"Mossa non registrata.");}
    finally{resolvingRef.current=false;setBusy(false);}
  };
  const replaceFaintedActor=async(actor,target)=>{
    if(busy)return;setBusy(true);setError("");
    try{
      const {data,error:invokeError}=await supabase.functions.invoke("adventure-trust-trial-engine",{body:{mode:"replace",roomId,actorId:actor.id,targetId:target.id}});
      if(invokeError)throw new Error(await functionErrorMessage(invokeError));
      if(data?.error)throw new Error(data.error);
      await refresh(roomId);
    }catch(e){setError(e?.message||"Sostituzione non riuscita.");}
    finally{setBusy(false);}
  };
  const sendActionRef=useRef(null);
  sendActionRef.current=sendAction;

  const [abandonConfirm,setAbandonConfirm]=useState(false);
  const abandonTrial=async()=>{
    setBusy(true);setError("");
    try{
      const {error:cancelError}=await supabase.rpc("adventure_trust_trial_cancel",{p_room_id:roomId});
      if(cancelError)throw cancelError;
      onClose();
    }catch(e){setError(e?.message||"Impossibile abbandonare la prova.");}
    finally{setBusy(false);setAbandonConfirm(false);}
  };
  const terminal=room?.status==="won"||room?.status==="lost";
  return <div role="dialog" aria-modal="true" aria-label="Prova di Fiducia" style={{position:"absolute",inset:0,zIndex:90,display:"grid",placeItems:"center",padding:isMobile?3:10,background:"rgba(2,7,5,.96)",pointerEvents:"auto"}}>
    <section style={panelStyle}>
      {loading&&<p>Connessione alla prova…</p>}
      {error&&<div role="alert" style={{background:"#7a342d",padding:10,borderRadius:9,fontSize:12,margin:"10px 0"}}>{error}</div>}
      {room&&<>
        {(room.status==="battle"||room.status==="resolving"||terminal)&&<div style={{display:"flex",gap:7,justifyContent:"flex-end",flexWrap:"wrap",marginBottom:8}}>
          <button type="button" aria-label="Abbandona la prova" title="Abbandona la prova" disabled={busy||terminal} onClick={()=>setAbandonConfirm(true)} style={secondary}>🏳️</button>
          <button type="button" title="Log completo" onClick={()=>setShowFullLog(true)} style={secondary}>📜 LOG</button>
          <button type="button" onClick={()=>setShowSognatori(true)} style={secondary}>🔎 SOGNATORI</button>
        </div>}
        {abandonConfirm&&<div role="dialog" aria-modal="true" style={{...card,marginBottom:10,borderColor:"#e99a8a",background:"#3d1c1c"}}>
          <strong>Abbandonare la Prova di Fiducia?</strong>
          <p style={{fontSize:12}}>La prova condivisa terminerà per tutto il gruppo. Non riceverete la Gemma di Fiducia.</p>
          <div style={{display:"flex",gap:8}}>
            <button type="button" disabled={busy} onClick={abandonTrial} style={button}>🏳️ CONFERMA ABBANDONO</button>
            <button type="button" disabled={busy} onClick={()=>setAbandonConfirm(false)} style={secondary}>ANNULLA</button>
          </div>
        </div>}
        {room.status!=="battle"&&room.status!=="resolving"&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:8,margin:"16px 0"}}>
          {members.map(member=><div key={member.user_id} style={{...card,borderColor:member.interacted_at?"#9bcf9b66":"#ffffff20"}}>
            <div style={{fontSize:10,color:"#aeb9aa",letterSpacing:1}}>GIOCATORE {member.user_id===userId?"· TU":""}</div><strong>{playerName(member.user_id)}</strong>
            <div style={{color:member.interacted_at?"#bfe5c0":GOLD,fontSize:10,marginTop:4}}>{member.interacted_at?"HA PARLATO CON IL GUARDIANO":"IN ATTESA DI INTERAZIONE"}</div>
            {member.user_id===room.excluded_player_id&&<div style={{color:"#ffb2a1",fontSize:10,marginTop:5}}>ESCLUSO DAL VOTO</div>}
            {(member.selected_sognatori||[]).length>0&&<div style={{color:GOLD,fontSize:11,marginTop:5}}>{member.selected_sognatori.map(id=>roster.find(s=>s.id===id)?.nome||id).join(" · ")}</div>}
          </div>)}
        </div>}

        {room.status==="waiting_for_players"&&<div style={{...card,textAlign:"center",padding:26}}>
          <div style={{fontSize:34}}>⚔️</div><h3 style={{color:GOLD,margin:"8px 0"}}>Il Guardiano attende il gruppo</h3>
          <p style={{color:"#c5d0c2",fontSize:13}}>La prova si apre quando tutti i giocatori online del gruppo hanno interagito con il boss. Poi verrà composta la squadra di quattro Sognatori.</p>
          <strong style={{color:GOLD}}>{interactedCount}/{members.length} INTERAZIONI CONFERMATE</strong>
        </div>}

        {room.status==="voting"&&<div style={{...card,marginTop:isMobile?8:12,padding:isMobile?9:12}}>
          <h3 style={{color:GOLD,margin:"2px 0 6px"}}>Votazione del gruppo</h3>
          <p style={{color:"#c5d0c2",fontSize:12}}>Siete in cinque: votate chi resterà fuori dalla selezione. Se il risultato è 2–2–1, la votazione viene azzerata e ripetuta.</p>
          {room.last_vote_tie&&<div role="status" style={{background:"#755a2d55",border:"1px solid #d6b77a88",padding:10,borderRadius:9,color:GOLD,fontWeight:900,marginBottom:10}}>PARITÀ 2–2–1 · SI RIPETE LA VOTAZIONE</div>}
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:8}}>
            {members.map(member=><button key={member.user_id} type="button" disabled={busy} onClick={()=>setVoteTarget(member.user_id)} style={{...secondary,textAlign:"left",borderColor:voteTarget===member.user_id?GOLD:"#ffffff30",background:voteTarget===member.user_id?"#d6b77a2a":"#ffffff0c"}}>{playerName(member.user_id)}{member.user_id===room.excluded_player_id?" · escluso":""}</button>)}
          </div>
          <button type="button" disabled={busy||!voteTarget} onClick={submitVote} style={{...button,width:"100%",marginTop:12}}>CONFERMA IL VOTO</button>
          <p style={{color:"#aeb9aa",fontSize:11}}>{submittedVotes}/5 voti registrati. I voti restano segreti.</p>
        </div>}

        {room.status==="team_selection"&&!isActivePlayer&&<div style={{...card,textAlign:"center",padding:22}}><strong style={{color:"#ffb2a1"}}>NON SEI STATO SELEZIONATO PER QUESTA PROVA</strong><p style={{color:"#c5d0c2",fontSize:12}}>Il gruppo ha votato: questa volta assisterai alla sfida come spettatore.</p></div>}
        {room.status==="team_selection"&&isActivePlayer&&<>
          <h3 style={{color:GOLD,margin:"14px 0 4px"}}>Componi la squadra dei quattro Sognatori</h3>
          <p style={{color:"#c5d0c2",fontSize:12,marginTop:0}}>
            {activeIds.length===2?"Ogni giocatore sceglie 2 Sognatori.":activeIds.length===3?"Un giocatore sceglie 2 Sognatori e gli altri 1 ciascuno.":activeIds.length===4?"Ogni giocatore sceglie 1 Sognatore.":"Da solo scegli 4 Sognatori."}
            {" "}Puoi selezionare soltanto dal roster disponibile sul tuo account.
          </p>
          {me?.selected_sognatori?.length>0?<div style={{...card,textAlign:"center",padding:20}}>
            <strong style={{color:"#bfe5c0"}}>SCELTA CONFERMATA</strong>
            <p>{me.selected_sognatori.map(id=>roster.find(s=>s.id===id)?.nome||id).join(" · ")}</p>
            <p style={{color:"#c5d0c2",fontSize:12}}>In attesa che gli altri giocatori confermino la propria parte della squadra…</p>
          </div>:<>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:8,maxHeight:340,overflowY:"auto",padding:2}}>
              {roster.map(character=>{
                const active=selectedIds.includes(character.id),unavailable=otherSelected.has(character.id);
                const full=!active&&selectedIds.length>=maxChoices;
                return <button key={character.id} type="button" disabled={busy||unavailable||full} onClick={()=>{
                  selectionDirtyRef.current=true;
                  setSelectedIds(current=>current.includes(character.id)?current.filter(id=>id!==character.id):[...current,character.id]);
                }} style={{...secondary,textAlign:"left",borderColor:active?GOLD:"#ffffff30",background:active?"#d6b77a2a":"#ffffff0c",opacity:(unavailable||full)?0.38:1}}>
                  {active?"✓ ":""}{displayName(character)}
                  <span style={{display:"block",fontSize:10,opacity:.7}}>{character.tipo||character.fazione||"Sognatore"}{unavailable?" · già scelto":""}</span>
                </button>;
              })}
            </div>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,marginTop:10}}>
              <span style={{fontSize:11,color:"#c5d0c2"}}>Selezionati: {selectedIds.length}/{maxChoices}</span>
              <button type="button" disabled={busy||selectedIds.length!==maxChoices} onClick={submitTeam} style={button}>CONFERMA I MIEI SOGNATORI</button>
            </div>
          </>}
          <p style={{color:"#aeb9aa",fontSize:11}}>Giocatori confermati: {submittedCount}/{activeIds.length} · Sognatori già assegnati: {activeMembers.reduce((n,p)=>n+(p.selected_sognatori||[]).length,0)}/4</p>
        </>}

        {room.status==="active_selection"&&<div style={{...card,marginTop:12}}><h3 style={{color:GOLD}}>Scegliete insieme i 2 titolari da schierare</h3><p style={{color:"#c5d0c2",fontSize:12}}>La squadra di 4 è completa. Tutti i giocatori vedono gli stessi quattro Sognatori e scelgono insieme i 2 titolari. La battaglia parte solo quando tutti confermano la stessa coppia.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:8}}>{(room.active_sognatore_ids||[]).length===2?roster.filter(s=>(room.active_sognatore_ids||[]).includes(s.id)).map(s=><div key={s.id} style={{...card,borderColor:GOLD}}>{displayName(s)} ✓</div>):null}{[...new Set(activeMembers.flatMap(p=>p.selected_sognatori||[]))].map(id=>{const s=roster.find(x=>x.id===id);if(!s)return null;const active=activeChoiceIds.includes(id);return <button key={id} type="button" disabled={busy||(!active&&activeChoiceIds.length>=2)} onClick={()=>setActiveChoiceIds(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id])} style={{...secondary,borderColor:active?GOLD:"#ffffff30",background:active?"#d6b77a2a":"#ffffff0c"}}>{active?"✓ ":""}{displayName(s)}</button>;})}</div><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:10,gap:8}}><span style={{fontSize:11,color:"#c5d0c2"}}>Titolari selezionati: {activeChoiceIds.length}/2 · Conferme: {members.filter(p=>p.active_sognatori_confirmed).length}/{activeIds.length}</span><button type="button" disabled={busy||activeChoiceIds.length!==2} onClick={submitActiveChoice} style={button}>CONFERMA LA SCELTA CONDIVISA</button></div></div>}
        {room.status==="battle_ready"&&<div style={{...card,textAlign:"center",padding:22}}><strong style={{color:"#bfe5c0"}}>2 TITOLARI SCELTI · PREPARAZIONE DEL CAMPO 2 VS 2…</strong></div>}

        {(room.status==="battle"||room.status==="resolving"||terminal)&&<>
          <div style={{marginTop:isMobile?9:18,border:"2px solid #8bb9b0",borderRadius:isMobile?12:18,overflow:"hidden",background:"linear-gradient(180deg,#172c34,#10242b)",boxShadow:"inset 0 0 35px #0008"}}>
            <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr)",minHeight:isMobile?280:330}}>
              <main style={{position:"relative",minWidth:0,minHeight:isMobile?280:undefined,padding:isMobile?5:10,display:"flex",alignItems:"stretch",justifyContent:"center",background:"radial-gradient(ellipse at center,#3d1c17,#100b0d 76%)"}}>
                <TrustTrialBraciombraArena allies={arenaAllies} enemies={arenaEnemies} mobile={isMobile} currentEvent={currentTurnFrame} eventKey={turnEventKey+":"+effectiveTurnCursor}/>
                {isPlayingTurnEvents&&<div key={turnEventKey+":"+turnEventCursor} aria-live="assertive" style={{position:"absolute",left:"5%",right:"5%",top:"42%",transform:"translateY(-50%)",zIndex:8,pointerEvents:"none",display:"grid",placeItems:"center",animation:"trustTrialEventIn .28s ease-out"}}>
                  <div style={{maxWidth:"min(92%,680px)",padding:isMobile?"10px 15px":"14px 22px",borderRadius:14,border:"1px solid #f4d18c",background:"linear-gradient(180deg,rgba(13,23,31,.96),rgba(8,13,20,.94))",boxShadow:"0 8px 28px #000c, inset 0 1px 0 #ffffff20",textAlign:"center",color:"#fff3d7",fontSize:isMobile?13:17,fontWeight:950,lineHeight:1.35,textShadow:"0 2px 4px #000"}}>
                    {turnEvents[turnEventCursor]}
                  </div>
                </div>}
                <style>{`@keyframes trustTrialEventIn{from{opacity:0;transform:translateY(calc(-50% + 12px)) scale(.97)}to{opacity:1;transform:translateY(-50%) scale(1)}}`}</style>
              </main>
            </div>
             
            
          </div>
          {room.status==="battle"&&!isPlayingTurnEvents&&myActors.length>0&&<div style={{...card,marginTop:12}}>
            {myActors.map(actor=>{
              const availableBench=playerBench.filter(alive);
              const actorAlive=alive(actor);
              return <div key={actor.id} style={{marginTop:10}}>
                <div style={{fontSize:isMobile?12:13,fontWeight:900}}>{displayName(actor)}{!actorAlive&&<span style={{color:"#ffaaa0",marginLeft:8}}>KO</span>}</div>
                {submittedActions[actor.id]?<div style={{color:"#bfe5c0",fontSize:11,marginTop:7}}>{`MOSSA INVIATA · ${activeIds.length===1?"RISOLUZIONE DEL TURNO…":"IN ATTESA DEL GRUPPO"}`}</div>:<div style={{display:"flex",flexWrap:"wrap",gap:7,marginTop:8,touchAction:"manipulation"}}>
                  {actorAlive&&<><button disabled={busy} style={{...button,minHeight:46,width:"100%",fontSize:12,marginBottom:8}} onClick={()=>setAttackTargetByActor(current=>({...current,[actor.id]:current[actor.id]?"":"__choose__"}))}>⚔ ATTACCA</button>{attackTargetByActor[actor.id]&&<div style={{...card,marginBottom:8,borderColor:"#d6b77a88",background:"#080f1c"}}>
                    <strong style={{color:GOLD,fontSize:11}}>SCEGLI IL BERSAGLIO</strong>
                    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6,marginTop:8}}>
                      {activeEnemies.filter(alive).map(target=>{const preview=calcDamage(actor,target);const selected=attackTargetByActor[actor.id]===target.id;return <button key={target.id} type="button" disabled={busy} onClick={()=>setAttackTargetByActor(current=>({...current,[actor.id]:target.id}))} style={{...secondary,minHeight:48,borderColor:selected?GOLD:"#ffffff30",background:selected?"#d6b77a30":"#ffffff0c",fontSize:10}}>{displayName(target)}<span style={{display:"block",color:preview.immune?"#ffb2a1":"#bfe5c0",fontWeight:900,marginTop:3}}>{preview.immune?"0 DANNO":`~${preview.dmg} DANNO`}</span></button>;})}
                    </div>
                    <div style={{marginTop:9,padding:8,borderRadius:9,background:"#ffffff08"}}>
                      <div style={{fontSize:10,color:"#c5d0c2",fontWeight:900,marginBottom:6}}>ANTEPRIMA DANNO · SE CAMBIA IL BERSAGLIO</div>
                      {enemyBench.filter(alive).length>0&&<>
                        <div style={{fontSize:10,color:"#bfe5c0",fontWeight:900,marginTop:9}}>PANCHINARI · IPOTESI DI SWITCH</div>
                        {enemyBench.filter(alive).map(target=>{const p=calcDamage(actor,target);return <div key={target.id} style={{display:"flex",justifyContent:"space-between",gap:8,fontSize:11,marginTop:4}}><span>{displayName(target)}</span><strong style={{color:p.immune?"#ffb2a1":"#bfe5c0"}}>{p.immune?"0":`~${p.dmg}`} HP</strong></div>;})}
                      </>}
                      <div style={{fontSize:9,color:"#91a092",marginTop:7}}>Stima basata su ATT, DIF, affinità e abilità difensive attuali. Le abilità attivate durante la risoluzione possono modificare il risultato.</div>
                    </div>
                    <button type="button" disabled={busy||isPlayingTurnEvents||!activeEnemies.some(t=>t.id===attackTargetByActor[actor.id]&&alive(t))} onClick={()=>{const targetId=attackTargetByActor[actor.id];sendAction(actor,{type:"attack",targetId});setAttackTargetByActor(current=>({...current,[actor.id]:""}));}} style={{...button,width:"100%",marginTop:8}}>CONFERMA ATTACCO</button>
                    <button type="button" disabled={busy} onClick={()=>setAttackTargetByActor(current=>({...current,[actor.id]:""}))} style={{...secondary,width:"100%",marginTop:6}}>ANNULLA</button>
                  </div>}
                  <button disabled={busy||isPlayingTurnEvents||actor.protectedLastTurn} style={{...secondary,minHeight:isMobile?44:undefined,flex:isMobile?"1 1 calc(50% - 7px)":undefined,padding:isMobile?"9px 7px":undefined,fontSize:isMobile?10:undefined}} onClick={()=>sendAction(actor,{type:"protect"})}>🛡 PROTEGGI</button></>}
                  {availableBench.length>0&&(actorAlive||replacementPhaseReady)&&<button type="button" disabled={busy||(!actorAlive&&!replacementPhaseReady)} style={{...secondary,borderColor:actorAlive?"#9bcf9b88":"#ffaaa0",minHeight:44,flex:"1 1 calc(50% - 7px)"}} onClick={()=>setSwitchActorId(current=>current===actor.id?"":actor.id)}>{actorAlive?"🔄 SWITCH":"🔄 SCEGLI SOSTITUTO"}</button>}
                  {switchActorId===actor.id&&<div style={{...card,width:"100%",borderColor:"#9bcf9b88"}}>
                    <strong style={{fontSize:11,color:"#bfe5c0"}}>SCEGLI IL PANCHINARO</strong>
                    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:7,marginTop:8}}>
                      {availableBench.map(candidate=><button key={candidate.id} type="button" disabled={busy} style={{...secondary,minHeight:48}} onClick={()=>{setSwitchActorId("");if(!actorAlive){if(replacementPhaseReady)replaceFaintedActor(actor,candidate);}else sendAction(actor,{type:"switch",targetId:candidate.id});}}>{displayName(candidate)}{mySelectedIds.has(candidate.id)?"":" · COMPAGNO"}</button>)}
                    </div>
                    <button type="button" style={{...secondary,width:"100%",marginTop:7}} onClick={()=>setSwitchActorId("")}>ANNULLA</button>
                  </div>}
                </div>}
              </div>;
            })}
          </div>}
          {room.status==="battle"&&!isPlayingTurnEvents&&!isActivePlayer&&<p style={{color:"#d8dfce",fontSize:12}}>Sei spettatore di questa prova: i due titolari scelti dal gruppo stanno combattendo, con gli altri due in panchina.</p>}
          {room.status==="battle"&&!isPlayingTurnEvents&&isActivePlayer&&myActors.length===0&&<p style={{color:"#d8dfce",fontSize:12}}>I tuoi Sognatori sono fuori combattimento. Attendi la risoluzione del turno.</p>}
          {room.status==="resolving"&&<p style={{color:GOLD,textAlign:"center",fontSize:12}}>Il campo Arcade sta risolvendo le mosse del gruppo e dei custodi…</p>}
        </>}
        {room.status==="cancelled"&&<div style={{...card,marginTop:12,textAlign:"center"}}><h3 style={{color:GOLD}}>PROVA ABBANDONATA</h3><p>La prova è terminata senza ricompense.</p><button type="button" onClick={onClose} style={button}>TORNA ALL'OVERWORLD</button></div>}
        {room.status==="won"&&<div style={{...card,marginTop:12,borderColor:"#9bcf9b66",textAlign:"center"}}><h3 style={{color:"#cfe5c5"}}>VITTORIA CONDIVISA</h3><p>Il guardiano è stato sconfitto. La Gemma di Fiducia è stata registrata per la sessione.</p><button type="button" onClick={onClose} style={button}>TORNA ALL'OVERWORLD</button></div>}
        {room.status==="lost"&&<div style={{...card,marginTop:12,borderColor:"#d98a8066",textAlign:"center"}}><h3 style={{color:"#ffb2a1"}}>LA PROVA NON È SUPERATA</h3><p>Potrete tornare nell'overworld e riprovare la prova.</p><button type="button" onClick={onClose} style={button}>TORNA ALL'OVERWORLD</button></div>}
      </>}
      
      {showAffinityTable&&<div role="dialog" aria-modal="true" style={{position:"fixed",inset:0,zIndex:120,display:"grid",placeItems:"center",padding:10,background:"#000d"}} onClick={()=>setShowAffinityTable(false)}>
        <section style={{...card,width:"min(96vw,760px)",maxHeight:"90dvh",overflow:"auto",background:"#101d19",padding:14}} onClick={e=>e.stopPropagation()}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBottom:12}}><strong style={{color:GOLD}}>TABELLA AFFINITÀ</strong><button type="button" onClick={()=>setShowAffinityTable(false)} style={secondary}>CHIUDI ✕</button></div>
          <TypeChartTable />
          <div style={{display:"flex",flexWrap:"wrap",gap:10,justifyContent:"center",fontSize:10,color:"#d6dfd1",marginTop:12}}><span>🟩 +5 vantaggio</span><span>🟧 −3 svantaggio</span><span>✕ inefficace</span><span>· neutro</span></div>
        </section>
      </div>}
      {showSognatori&&<div role="dialog" aria-modal="true" aria-label="Statistiche Sognatori" style={{position:"fixed",inset:0,zIndex:121,display:"grid",placeItems:"center",padding:10,background:"#000d"}} onClick={()=>setShowSognatori(false)}>
        <section style={{...card,width:"min(96vw,760px)",maxHeight:"90dvh",overflowY:"auto",background:"#101d19",padding:14}} onClick={e=>e.stopPropagation()}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12,gap:8}}><strong style={{color:GOLD}}>SOGNATORI · STATISTICHE E ABILITÀ</strong><button type="button" style={secondary} onClick={()=>setShowSognatori(false)}>CHIUDI ✕</button></div>
          {[
            {title:"ALLEATI",team:playerTeam,starters:activeAllies,color:"#9be2a7",background:"linear-gradient(145deg,#173b2b,#10251d)",border:"#70c88a"},
            {title:"CUSTODI",team:enemyTeam,starters:activeEnemies,color:"#ffaaa0",background:"linear-gradient(145deg,#49211f,#2b1415)",border:"#e47c72"}
          ].map(group=>{
            const starters=new Set(group.starters.map(s=>s.id));
            const ordered=[...group.team.filter(s=>starters.has(s.id)),...group.team.filter(s=>!starters.has(s.id))];
            return <div key={group.title} style={{marginBottom:16}}>
              <h3 style={{color:group.color,letterSpacing:2,fontSize:14,margin:"4px 0 9px"}}>{group.title}</h3>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:9}}>
                {ordered.map(fighter=>{
                  const base=ROSTER.find(s=>s.id===(fighter.originalId||fighter.id))||fighter;
                  const isStarter=starters.has(fighter.id);
                  const stats=[["ATT",base.att,effAtt(fighter)],["DIF",base.dif,effDef(fighter)],["VEL",base.vel,effVel(fighter)]];
                  const artwork=base.img||fighter.img||fighter.artwork||fighter.image;
                  return <article key={fighter.id} style={{...card,borderColor:group.border,background:group.background}}>
                    <div style={{display:"flex",alignItems:"center",gap:10}}>
                      {artwork?<img src={artwork} alt={displayName(fighter)} loading="lazy" style={{width:66,height:66,objectFit:"contain",borderRadius:9,background:"#0005",flex:"0 0 66px"}}/>:<div style={{width:66,height:66,display:"grid",placeItems:"center",borderRadius:9,background:"#0005",fontSize:24}}>✨</div>}
                      <div style={{minWidth:0}}>
                        <strong style={{color:"#fff4df",display:"block"}}>{displayName(fighter)}</strong>
                        <span style={{fontSize:10,color:group.color,fontWeight:900}}>{isStarter?"TITOLARE":"PANCHINARO"}</span>
                        <div style={{fontSize:11,color:"#d7d9d0",marginTop:3}}>{fighter.tipo||base.tipo} · HP {fighter.hp}/{fighter.hpMax}</div>
                      </div>
                    </div>
                    <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:5,marginTop:9}}>
                      {stats.map(([label,original,current])=><div key={label} style={{background:"#0003",padding:6,borderRadius:7,fontSize:11,textAlign:"center"}}>
                        <strong>{label}</strong><div style={{color:"#d4d7cf",marginTop:4}}>Base: {original??"—"}</div><div style={{color:group.color,fontWeight:900}}>Attuale: {current}</div>
                      </div>)}
                    </div>
                    <div style={{fontSize:11,marginTop:10}}>
                      <strong style={{color:group.color}}>ABILITÀ · {base.abil||fighter.abil||"Non disponibile"}</strong>
                      <p style={{margin:"5px 0",color:"#e3e7df",lineHeight:1.45}}>{base.abilDesc||fighter.abilDesc||"Descrizione non disponibile."}</p>
                      {fighter.abilityNullified&&<span style={{color:"#ffb2a1"}}>Abilità attualmente annullata</span>}
                    </div>
                  </article>;
                })}
              </div>
            </div>;
          })}
        </section>
      </div>}
      {showFullLog&&<div role="dialog" aria-modal="true" style={{position:"fixed",inset:0,zIndex:120,display:"grid",placeItems:"center",padding:10,background:"#000d"}} onClick={()=>setShowFullLog(false)}>
        <section style={{...card,width:"min(96vw,700px)",maxHeight:"90dvh",overflow:"auto",background:"#101d19",padding:14}} onClick={e=>e.stopPropagation()}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBottom:12}}><strong style={{color:GOLD}}>LOG COMPLETO · {(battle.log||[]).length} EVENTI</strong><button type="button" onClick={()=>setShowFullLog(false)} style={secondary}>CHIUDI ✕</button></div>
          {(battle.log||[]).map((line,i)=><p key={i} style={{fontSize:12,margin:"7px 0",paddingBottom:6,borderBottom:"1px solid #ffffff12",color:"#e5e8dc"}}><span style={{color:GOLD,marginRight:8}}>{i+1}.</span>{line}</p>)}
          {!(battle.log||[]).length&&<p style={{color:"#c5d0c2",fontSize:12}}>Nessun evento registrato.</p>}
        </section>
      </div>}
    </section>
  </div>;
}
