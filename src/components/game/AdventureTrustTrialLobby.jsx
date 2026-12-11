import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { openTrustTrial, submitTrustTrialTeam, voteTrustTrialExclusion } from "@/lib/adventureTrustTrial";
import BattlePokemon from "./BattlePokemon";
import { calcDamage } from "@/lib/battleEngine";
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
  const [turnSeconds,setTurnSeconds]=useState(60);
  const [showAffinityTable,setShowAffinityTable]=useState(false),[showFullLog,setShowFullLog]=useState(false);
  const [attackTargetByActor,setAttackTargetByActor]=useState({});
  const selectionDirtyRef=useRef(false),startingRef=useRef(false),resolvingRef=useRef(false),autoTurnRef=useRef("");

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
  const confirmedStarters=(room?.active_sognatore_ids||[]).length===2
    ? room.active_sognatore_ids
    : (battle.active_player_ids||[]).slice(0,2);
  const activeAllies=confirmedStarters.map(id=>playerTeam.find(s=>s.id===id)).filter(Boolean).slice(0,2);
  const activeEnemies=(battle.active_enemy_ids||[]).slice(0,2).map(id=>enemyTeam.find(s=>s.id===id)).filter(Boolean).slice(0,2);
  const playerBench=playerTeam.filter(s=>!activeAllies.some(active=>active.id===s.id));
  const enemyBench=enemyTeam.filter(s=>!activeEnemies.some(active=>active.id===s.id));
  const mySelectedIds=new Set(me?.selected_sognatori||[]);
  const myActors=activeAllies.filter(s=>mySelectedIds.has(s.id)&&alive(s));
  const submittedActions=battle.actions||{};
  // Arcade usa un turno di selezione da 60 secondi. Il conto alla rovescia è
  // condiviso sul numero del turno; ogni utente può inviare solo le proprie mosse.
  useEffect(()=>{
    if(room?.status!=="battle"){setTurnSeconds(60);return undefined;}
    setTurnSeconds(60);
    const timer=window.setInterval(()=>setTurnSeconds(value=>Math.max(0,value-1)),1000);
    return ()=>window.clearInterval(timer);
  },[room?.status,battle.turn]);
  useEffect(()=>{
    if(room?.status!=="battle"||turnSeconds!==0||myActors.length===0)return;
    const pending=myActors.filter(actor=>!submittedActions[actor.id]);
    const key=String(battle.turn||room.turn_number||1)+":"+pending.map(actor=>actor.id).sort().join(",");
    if(!pending.length||autoTurnRef.current===key)return;
    autoTurnRef.current=key;
    pending.forEach(actor=>sendActionRef.current?.(actor,{type:"protect"}));
  },[turnSeconds,room?.status,battle.turn,room?.turn_number,myActors.map(actor=>actor.id).join("|"),Object.keys(submittedActions).join("|")]);
  const sendAction=async(actor,action)=>{
    if(busy||submittedActions[actor.id])return;setBusy(true);setError("");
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
  const sendActionRef=useRef(null);
  sendActionRef.current=sendAction;

  const terminal=room?.status==="won"||room?.status==="lost";
  const statusLabel=room?.status==="waiting_for_players"?"ATTESA DEL GRUPPO"
    :room?.status==="voting"?"VOTAZIONE · 5 GIOCATORI"
    :room?.status==="team_selection"?"SCELTA DELLA SQUADRA"
     :room?.status==="active_selection"?"SCELTA DEI TITOLARI"
    :room?.status==="battle_ready"?"PREPARAZIONE CAMPO"
    :room?.status==="resolving"?"TURNO IN CORSO"
    :room?.status==="battle"?"BATTAGLIA 2V2 · TURNO "+(battle.turn||room.turn_number)
    :room?.status==="won"?"VITTORIA CONDIVISA":room?.status==="lost"?"SCONFITTA":(room?.status||"CONNESSIONE").toUpperCase();

  return <div role="dialog" aria-modal="true" aria-labelledby="trust-trial-title" style={{position:"absolute",inset:0,zIndex:90,display:"grid",placeItems:"center",padding:isMobile?3:10,background:"rgba(2,7,5,.96)",pointerEvents:"auto"}}>
    <section style={panelStyle}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
        <div><div style={{color:GOLD,fontSize:10,fontWeight:950,letterSpacing:2}}>PROVA DI FIDUCIA · {event.city||event.cityId}</div>
          <h2 id="trust-trial-title" style={{color:GOLD,fontSize:isMobile?20:26,margin:"7px 0 2px"}}>{event.traveler||event.name||"Il Guardiano"}</h2>
          <div style={{color:"#c5d0c2",fontSize:11}}>SFIDA COOPERATIVA · SQUADRA DA 4 · 2 TITOLARI IN CAMPO CONTRO 2 CUSTODI</div></div>
        <div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:7,flexWrap:"wrap"}}>
          <div style={{border:"1px solid #d6b77a66",borderRadius:12,padding:"9px 13px",color:GOLD,fontSize:11,fontWeight:950}}>{statusLabel}</div>
          {(room?.status==="battle"||room?.status==="resolving"||terminal)&&<>
            <button type="button" onClick={()=>setShowAffinityTable(true)} style={{...secondary,padding:"9px 11px",fontSize:10}}>⚖ TABELLA AFFINITÀ</button>
            <button type="button" onClick={()=>setShowFullLog(true)} style={{...secondary,padding:"9px 11px",fontSize:10}}>📜 LOG COMPLETO</button>
            <button type="button" onClick={onClose} aria-label="Abbandona la prova e torna al distretto" title="Abbandona e torna al distretto" style={{...button,padding:"9px 12px",fontSize:16}}>🏳️</button>
          </>}
        </div>
      </div>
      {loading&&<p>Connessione alla prova…</p>}
      {error&&<div role="alert" style={{background:"#7a342d",padding:10,borderRadius:9,fontSize:12,margin:"10px 0"}}>{error}</div>}
      {room&&<>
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
          {(battle.last_turn_log||[]).filter(Boolean).length>0&&<div aria-live="polite" style={{marginTop:isMobile?8:14,marginBottom:8,padding:isMobile?"8px 10px":"10px 14px",borderRadius:10,border:"1px solid #8bb9b066",background:"linear-gradient(180deg,#102b34,#0b2028)",boxShadow:"inset 0 1px 0 #ffffff12"}}>
            {(battle.last_turn_log||[]).filter(Boolean).map((line,i)=><p key={`${battle.turn}-${i}`} style={{fontSize:isMobile?11:12,lineHeight:1.45,margin:"3px 0",color:"#e5f1ed",fontWeight:600}}>{line}</p>)}
          </div>}
          <div style={{marginTop:isMobile?9:18,border:"2px solid #8bb9b0",borderRadius:isMobile?12:18,overflow:"hidden",background:"linear-gradient(180deg,#172c34,#10242b)",boxShadow:"inset 0 0 35px #0008"}}>
            <div style={isMobile?{display:"grid",gridTemplateColumns:"minmax(0,1fr)",gridTemplateRows:"auto minmax(280px,1fr) auto",gridTemplateAreas:'"enemyBench" "field" "allyBench"',minHeight:0}:{display:"grid",gridTemplateColumns:"minmax(92px,130px) minmax(0,1fr) minmax(92px,130px)",minHeight:330}}>
              <aside style={{gridArea:isMobile?"allyBench":undefined,padding:isMobile?6:9,background:"linear-gradient(180deg,#173b2b,#10251d)",borderRight:isMobile?"none":"2px solid #83b49a",borderTop:isMobile?"2px solid #83b49a":undefined,display:"flex",flexDirection:isMobile?"row":"column",alignItems:isMobile?"center":undefined,gap:8,overflowX:isMobile?"auto":undefined,minWidth:0}}>
                <div style={{color:"#bfe5c0",fontSize:isMobile?9:10,fontWeight:950,textAlign:"center",letterSpacing:1,minWidth:isMobile?72:undefined}}>PANCHINA ALLEATI</div>
                {playerBench.map(s=><div key={s.id} style={{padding:5,minWidth:isMobile?68:undefined,flex:isMobile?"0 0 72px":undefined,borderRadius:9,background:"#ffffff12",border:"1px solid #9bcf9b55",textAlign:"center"}}>
                  <div style={{height:isMobile?48:62,display:"grid",placeItems:"center",overflow:"hidden"}}><BattlePokemon s={s} side="player" mobileCompact={isMobile}/></div>
                  <div style={{fontSize:9,color:"#d8efda",fontWeight:800}}>{displayName(s)}</div>
                </div>)}
                {!playerBench.length&&<div style={{fontSize:10,color:"#aeb9aa",textAlign:"center"}}>Nessuna riserva</div>}
              </aside>
              <main style={{gridArea:isMobile?"field":undefined,position:"relative",minWidth:0,minHeight:isMobile?280:undefined,padding:isMobile?"25px 6px":"15px 6px",display:"flex",flexDirection:isMobile?"column":"column",justifyContent:isMobile?"space-between":"center",background:"repeating-linear-gradient(0deg,transparent 0px,transparent 47px,#ffffff12 48px),linear-gradient(180deg,#2672bd,#15599e 48%,#15599e 52%,#2672bd)"}}>
                <div style={{position:"absolute",inset:"8px 5px",border:"2px solid #ffffff99",borderRadius:12,pointerEvents:"none"}}/>
                <div style={{position:"absolute",left:isMobile?8:"50%",top:isMobile?"50%":8,bottom:isMobile?undefined:8,width:isMobile?"calc(100% - 16px)":2,height:isMobile?2:undefined,background:"#ffffff88",pointerEvents:"none"}}/>
                <div style={{position:"absolute",left:"50%",top:"50%",width:58,height:58,border:"2px solid #ffffff88",borderRadius:"50%",transform:"translate(-50%,-50%)",pointerEvents:"none"}}/>
                <div style={{position:"relative",display:isMobile?"flex":"grid",flexDirection:isMobile?"column":undefined,gridTemplateColumns:isMobile?undefined:"1fr 1fr",alignItems:"center",justifyContent:isMobile?"space-between":undefined,gap:isMobile?10:2,height:isMobile?"100%":undefined}}>
                  <div style={{display:"grid",gridTemplateColumns:isMobile?"repeat(2,minmax(0,1fr))":"1fr",gap:isMobile?5:12,justifyItems:"center",transform:isMobile?"none":"translateX(3px)",order:isMobile?2:undefined}}>
                    {activeAllies.map(s=><div key={s.id} style={{width:"100%",maxWidth:isMobile?undefined:180,minWidth:0,padding:isMobile?3:5,borderRadius:12,background:"#0b241dcc",border:"1px solid #bfe5c088"}}><BattlePokemon s={s} side="player" cinematic mobileCompact={isMobile}/></div>)}
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:isMobile?"repeat(2,minmax(0,1fr))":"1fr",gap:isMobile?5:12,justifyItems:"center",transform:isMobile?"none":"translateX(-3px)",order:isMobile?1:undefined}}>
                    {activeEnemies.map(s=><div key={s.id} style={{width:"100%",maxWidth:isMobile?undefined:180,minWidth:0,padding:isMobile?3:5,borderRadius:12,background:"#321714dd",border:"1px solid #ffb2a188"}}><BattlePokemon s={s} side="enemy" cinematic mobileCompact={isMobile}/></div>)}
                  </div>
                </div>
                <div style={{position:"absolute",top:8,left:10,color:"#d7f0ff",fontSize:9,fontWeight:950,letterSpacing:1}}>ALLEATI</div>
                <div style={{position:"absolute",top:8,right:10,color:"#ffd0c8",fontSize:9,fontWeight:950,letterSpacing:1}}>CUSTODI</div>
              </main>
              <aside style={{gridArea:isMobile?"enemyBench":undefined,padding:isMobile?6:9,background:"linear-gradient(180deg,#43221e,#291613)",borderLeft:isMobile?"none":"2px solid #d98a80",borderBottom:isMobile?"2px solid #d98a80":undefined,display:"flex",flexDirection:isMobile?"row":"column",alignItems:isMobile?"center":undefined,gap:8,overflowX:isMobile?"auto":undefined,minWidth:0}}>
                <div style={{color:"#ffb2a1",fontSize:isMobile?9:10,fontWeight:950,textAlign:"center",letterSpacing:1,minWidth:isMobile?72:undefined}}>PANCHINA CUSTODI</div>
                {enemyBench.map(s=><div key={s.id} style={{padding:5,minWidth:isMobile?68:undefined,flex:isMobile?"0 0 72px":undefined,borderRadius:9,background:"#ffffff12",border:"1px solid #d98a8055",textAlign:"center"}}>
                  <div style={{height:isMobile?48:62,display:"grid",placeItems:"center",overflow:"hidden"}}><BattlePokemon s={s} side="enemy" mobileCompact={isMobile}/></div>
                  <div style={{fontSize:9,color:"#ffd0c8",fontWeight:800}}>{displayName(s)}</div>
                </div>)}
                {!enemyBench.length&&<div style={{fontSize:10,color:"#d8b8b2",textAlign:"center"}}>Nessuna riserva</div>}
              </aside>
            </div>
            <div style={{display:"flex",justifyContent:"space-between",gap:8,padding:isMobile?"6px 8px":"7px 12px",background:"#071a20",fontSize:isMobile?8:10,fontWeight:950,letterSpacing:1}}>
              <span style={{color:"#bfe5c0"}}>SQUADRA GIOCATORI · {activeAllies.length} IN CAMPO</span>
              <span style={{color:"#ffb2a1"}}>SQUADRA CUSTODI · {activeEnemies.length} IN CAMPO</span>
            </div>
          </div>
          {room.status==="battle"&&myActors.length>0&&<div style={{...card,marginTop:12}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,marginTop:6}}>
              <span style={{color:"#c5d0c2",fontSize:11}}>TIMER TURNO · {turnSeconds}s</span>
              <span style={{color:turnSeconds<=10?"#ffb2a1":GOLD,fontWeight:900,fontSize:12}}>{turnSeconds<=10?"ULTIMI SECONDI":"60 SECONDI · COME ARCADE"}</span>
            </div>
            <div style={{height:5,background:"#ffffff18",borderRadius:8,overflow:"hidden",marginTop:5}}><div style={{height:"100%",width:(turnSeconds/60*100)+"%",background:turnSeconds<=10?"#e58b79":"#d6b77a",transition:"width 1s linear"}}/></div>
            {myActors.map(actor=>{
              const availableBench=playerBench.filter(alive);
              return <div key={actor.id} style={{marginTop:10}}>
                <div style={{fontSize:isMobile?12:13,fontWeight:900}}>{displayName(actor)}</div>
                {submittedActions[actor.id]?<div style={{color:"#bfe5c0",fontSize:11,marginTop:7}}>MOSSA INVIATA · IN ATTESA DEL GRUPPO</div>:<div style={{display:"flex",flexWrap:"wrap",gap:7,marginTop:8,touchAction:"manipulation"}}>
                  <button disabled={busy} style={{...button,minHeight:46,width:"100%",fontSize:12,marginBottom:8}} onClick={()=>setAttackTargetByActor(current=>({...current,[actor.id]:current[actor.id]?"":"__choose__"}))}>⚔ ATTACCA</button>{attackTargetByActor[actor.id]&&<div style={{...card,marginBottom:8,borderColor:"#d6b77a88",background:"#080f1c"}}>
                    <strong style={{color:GOLD,fontSize:11}}>SCEGLI IL BERSAGLIO</strong>
                    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6,marginTop:8}}>
                      {activeEnemies.filter(alive).map(target=>{const preview=calcDamage(actor,target);const selected=attackTargetByActor[actor.id]===target.id;return <button key={target.id} type="button" disabled={busy} onClick={()=>setAttackTargetByActor(current=>({...current,[actor.id]:target.id}))} style={{...secondary,minHeight:48,borderColor:selected?GOLD:"#ffffff30",background:selected?"#d6b77a30":"#ffffff0c",fontSize:10}}>{displayName(target)}<span style={{display:"block",color:preview.immune?"#ffb2a1":"#bfe5c0",fontWeight:900,marginTop:3}}>{preview.immune?"0 DANNO":`~${preview.dmg} DANNO`}</span></button>;})}
                    </div>
                    <div style={{marginTop:9,padding:8,borderRadius:9,background:"#ffffff08"}}>
                      <div style={{fontSize:10,color:"#c5d0c2",fontWeight:900,marginBottom:6}}>ANTEPRIMA DANNO · SE CAMBIA IL BERSAGLIO</div>
                      <div style={{fontSize:10,color:"#ffd0c8",fontWeight:900}}>TITOLARI AVVERSARI</div>
                      {activeEnemies.filter(alive).map(target=>{const p=calcDamage(actor,target);return <div key={target.id} style={{display:"flex",justifyContent:"space-between",gap:8,fontSize:11,marginTop:4}}><span>{displayName(target)}</span><strong style={{color:p.immune?"#ffb2a1":"#bfe5c0"}}>{p.immune?"0":`~${p.dmg}`} HP</strong></div>;})}
                      {enemyBench.filter(alive).length>0&&<>
                        <div style={{fontSize:10,color:"#bfe5c0",fontWeight:900,marginTop:9}}>PANCHINARI · IPOTESI DI SWITCH</div>
                        {enemyBench.filter(alive).map(target=>{const p=calcDamage(actor,target);return <div key={target.id} style={{display:"flex",justifyContent:"space-between",gap:8,fontSize:11,marginTop:4}}><span>{displayName(target)}</span><strong style={{color:p.immune?"#ffb2a1":"#bfe5c0"}}>{p.immune?"0":`~${p.dmg}`} HP</strong></div>;})}
                      </>}
                      <div style={{fontSize:9,color:"#91a092",marginTop:7}}>Stima basata su ATT, DIF, affinità e abilità difensive attuali. Le abilità attivate durante la risoluzione possono modificare il risultato.</div>
                    </div>
                    <button type="button" disabled={busy||!activeEnemies.some(t=>t.id===attackTargetByActor[actor.id]&&alive(t))} onClick={()=>{const targetId=attackTargetByActor[actor.id];sendAction(actor,{type:"attack",targetId});setAttackTargetByActor(current=>({...current,[actor.id]:""}));}} style={{...button,width:"100%",marginTop:8}}>CONFERMA ATTACCO</button>
                    <button type="button" disabled={busy} onClick={()=>setAttackTargetByActor(current=>({...current,[actor.id]:""}))} style={{...secondary,width:"100%",marginTop:6}}>ANNULLA</button>
                  </div>}
                  <button disabled={busy||actor.protectedLastTurn} style={{...secondary,minHeight:isMobile?44:undefined,flex:isMobile?"1 1 calc(50% - 7px)":undefined,padding:isMobile?"9px 7px":undefined,fontSize:isMobile?10:undefined}} onClick={()=>sendAction(actor,{type:"protect"})}>🛡 PROTEGGI</button>
                  {availableBench.map(candidate=><button key={candidate.id} disabled={busy} style={{...secondary,borderColor:"#9bcf9b88",minHeight:isMobile?44:undefined,flex:isMobile?"1 1 calc(50% - 7px)":undefined,padding:isMobile?"9px 7px":undefined,fontSize:isMobile?10:undefined}} onClick={()=>sendAction(actor,{type:"switch",targetId:candidate.id})}>🔄 DAI IL CAMBIO · {displayName(candidate)}{mySelectedIds.has(candidate.id)?"":" · COMPAGNO"}</button>)}
                </div>}
              </div>;
            })}
          </div>}
          {room.status==="battle"&&!isActivePlayer&&<p style={{color:"#d8dfce",fontSize:12}}>Sei spettatore di questa prova: i due titolari scelti dal gruppo stanno combattendo, con gli altri due in panchina.</p>}
          {room.status==="battle"&&isActivePlayer&&myActors.length===0&&<p style={{color:"#d8dfce",fontSize:12}}>I tuoi Sognatori sono fuori combattimento. Attendi la risoluzione del turno.</p>}
          {room.status==="resolving"&&<p style={{color:GOLD,textAlign:"center",fontSize:12}}>Il campo Arcade sta risolvendo le mosse del gruppo e dei custodi…</p>}
        </>}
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
