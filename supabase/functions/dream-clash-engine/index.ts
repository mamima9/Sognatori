import { createClient } from "npm:@supabase/supabase-js@2";
import {
  initBattleSognatore, onEntryDual, aiChooseActions, orderActions, reorderActions,
  processActionDual, applyEndOfTurnDual, resetStatsOnBench, calcDamage,
} from "../../../src/lib/battleEngine.js";
import { ROSTER, ROSTER_AVVENTURA, TORSO_65 } from "../../../src/lib/sognatoriData.js";
import { bm } from "../../../src/lib/battleMessages.js";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const alive = (s: any) => Boolean(s && !s.fainted && Number(s.hp) > 0);

function activeAndBench(team: any[], activeIds: string[]) {
  const active = activeIds.map((id) => team.find((s) => s.id === id)).filter(Boolean);
  const bench = team.filter((s) => !activeIds.includes(s.id));
  return { active, bench };
}

function resolveBattleTurn(state: any) {
  const playerTeam = clone(state.player_team);
  const enemyTeam = clone(state.enemy_team);
  const player = activeAndBench(playerTeam, state.active_player_ids);
  const enemy = activeAndBench(enemyTeam, state.active_enemy_ids);
  const pActive = player.active;
  const pBench = player.bench;
  const eActive = enemy.active;
  const eBench = enemy.bench;
  const playerIdsBeforeSwitch = pActive.map((s) => s.id);
  const enemyIdsBeforeSwitch = eActive.map((s) => s.id);
  const turnStartHp = Object.fromEntries([...pActive, ...pBench, ...eActive, ...eBench].filter(Boolean).map((s) => [s.id, Math.max(0, Number(s.hp) || 0)]));
  const logs: string[] = [];
  const frames: any[] = [];
  const snapshotHp = () => Object.fromEntries([...pActive, ...pBench, ...eActive, ...eBench].filter(Boolean).map((s) => [s.id, Math.max(0, Number(s.hp) || 0)]));
  const recordEvents = (lines: string[], visual: any = {}) => {
    const hp = snapshotHp();
    lines.forEach((text) => frames.push({ text, hp, removedIds: [], ...visual }));
  };
  const recordActionEvents = (lines: string[], visual: any = {}, hpBefore: Record<string, number> = {}) => {
    const hpAfter = snapshotHp();
    const fighters = [...pActive, ...eActive].filter(Boolean);
    const target = fighters.find((fighter) => fighter.id === visual.targetId);
    const attacker = fighters.find((fighter) => fighter.id === visual.attackerId);
    const knockedOut = fighters.filter((fighter) =>
      Number(hpBefore[fighter.id] ?? 0) > 0 && Number(hpAfter[fighter.id] ?? 0) <= 0
    );
    if (visual.kind === "attack" && attacker && target) {
      const damage = Math.max(0, Number(visual.dmg) || 0);
      const secondaryHits = (visual.damageEvents || [])
        .filter((event: any) => event?.targetId && event.targetId !== target.id && Number(event.dmg) > 0)
        .map((event: any) => {
          const fighter = fighters.find((entry) => entry.id === event.targetId);
          return fighter ? fighter.nome + " perde " + Math.max(0, Number(event.dmg) || 0) + " HP." : "";
        }).filter(Boolean);
      const extraDetails = lines.map((line) => {
        let detail = String(line || "").trim();
        const attackPrefix = attacker.nome + " attacca " + target.nome;
        if (detail.toLocaleLowerCase().startsWith(attackPrefix.toLocaleLowerCase())) {
          detail = detail.slice(attackPrefix.length).trim();
        }
        return detail
          .replace(/\(?\d+\s+danni?\)?/gi, "")
          .replace(/\s*\(?[^()!.]+(?:è RIBALTATO!|RIBALTATO!)\)?/gi, "")
          .replace(/^[-—:·\s]+/, "")
          .trim();
      }).filter((detail) => detail && detail !== String(lines[0] || "").trim() && !/^[-—:·\s]+$/.test(detail));
      const koText = knockedOut.map((fighter) => fighter.nome + " è RIBALTATO!").join(" ");
      const parts = [
        attacker.nome + " attacca " + target.nome + " — " + damage + " danni.",
        ...secondaryHits,
        ...extraDetails,
        koText,
      ].filter(Boolean);
      frames.push({
        text: parts.join(" "),
        hp: hpAfter,
        removedIds: knockedOut.map((fighter) => fighter.id),
        ...visual,
      });
      return;
    }

    lines.forEach((line) => {
      const detail = String(line || "").trim();
      if (detail && visual.kind !== "attack") {
        frames.push({ text: detail, hp: hpAfter, removedIds: [], ...visual });
      }
    });
  };
  const mIt = bm("it");
  const mEn = bm("en");

  const playerActions = state.actions || {};
  const enemyActions = state.enemy_is_cpu
    ? aiChooseActions(eActive, pActive, eBench)
    : eActive.map((actor) => ({ ...(state.enemy_actions?.[actor.id] || {}), actorId: actor.id }));

  const switchSide = (active: any[], bench: any[], actions: any[], byId = false) => {
    // Le scelte sono simultanee: ogni azione conserva il bersaglio scelto
    // dalla panchina iniziale. La risoluzione, però, è sequenziale.
    // Se un bersaglio è già entrato grazie a uno switch precedente,
    // il titolare appena uscito da quello switch prende il suo posto.
    const originalActive = [...active];
    const originalBench = [...bench];
    const displacedByIncomingId = new Map<string, any>();
    const resolved: Array<{ outgoing: any; incoming: any }> = [];

    actions.forEach((action, index) => {
      if (!action || action.type !== "switch") return;
      const slot = byId ? originalActive.findIndex((s) => s?.id === action.actorId) : index;
      if (slot < 0 || !originalActive[slot]) return;
      const outgoing = active[slot];
      if (!outgoing || outgoing.fainted || !alive(outgoing)) return;

      const selectedId = action.targetId || originalBench[action.benchIdx]?.id;
      if (!selectedId) return;
      let benchIndex = bench.findIndex((s) => s?.id === selectedId && alive(s));
      if (benchIndex < 0) {
        const fallback = displacedByIncomingId.get(selectedId);
        if (fallback && alive(fallback)) benchIndex = bench.findIndex((s) => s?.id === fallback.id && alive(s));
      }
      if (benchIndex < 0) return;

      const incoming = bench[benchIndex];
      resetStatsOnBench(outgoing);
      incoming.protectedLastTurn = false;
      incoming.protectedThisTurn = false;
      active[slot] = incoming;
      bench[benchIndex] = outgoing;
      displacedByIncomingId.set(incoming.id, outgoing);
      resolved.push({ outgoing, incoming });
    });

    // Le abilità d'ingresso vengono attivate dopo aver risolto tutti gli switch.
    resolved.forEach(({ outgoing, incoming }) => {
      const switchLine = outgoing.nome + " lascia il campo. Entra " + incoming.nome + ".";
      const switchVisual = {
        kind: "switch",
        outgoingId: outgoing.id,
        incomingId: incoming.id,
        faction: incoming.tipo || incoming.fazione || "",
      };
      logs.push(switchLine);
      recordEvents([switchLine], switchVisual);
      const entry = onEntryDual(incoming, active, active === pActive ? eActive : pActive, mIt, mEn);
      const entryLogs = entry.log_it || [];
      logs.push(...entryLogs);
      if (entryLogs.length) recordEvents(entryLogs);
    });
  };

  const playerActionList = pActive.map((actor) => ({ ...(playerActions[actor.id] || {}), actorId: actor.id }));
  switchSide(pActive, pBench, playerActionList, true);
  switchSide(eActive, eBench, enemyActions, false);

  playerActionList.forEach((action) => {
    const actor = pActive.find((s) => s.id === action.actorId);
    if (action.type === "protect" && actor && !actor.protectedLastTurn && !actor.fainted) {
      actor.protectedThisTurn = true;
      if (actor.abilKey === "crunchypat_avalanche" && !actor.abilityNullified) {
        actor.statMods.att = (actor.statMods.att || 0) + 1;
        actor.statMods.dif = (actor.statMods.dif || 0) + 1;
        actor.statMods.vel = (actor.statMods.vel || 0) + 1;
      }
      const line = mIt.protects(actor.nome); logs.push(line); recordEvents([line], { kind: "protect", actorId: actor.id, faction: actor.tipo || actor.fazione || "" });
    }
  });
  enemyActions.forEach((action, index) => {
    const actor = eActive[index];
    if (action?.type === "protect" && actor && !actor.protectedLastTurn && !actor.fainted) {
      actor.protectedThisTurn = true;
      if (actor.abilKey === "crunchypat_avalanche" && !actor.abilityNullified) {
        actor.statMods.att = (actor.statMods.att || 0) + 1;
        actor.statMods.dif = (actor.statMods.dif || 0) + 1;
        actor.statMods.vel = (actor.statMods.vel || 0) + 1;
      }
      const line = mIt.protects(actor.nome); logs.push(line); recordEvents([line], { kind: "protect", actorId: actor.id, faction: actor.tipo || actor.fazione || "" });
    }
  });

  const playerAttacks = [];
  playerActionList.forEach((action) => {
    if (action.type !== "attack") return;
    const attacker = pActive.find((s) => s.id === action.actorId);
    let target = eActive.find((s) => s.id === action.targetId && !s.fainted);
    if (!target) {
      const originalSlot = enemyIdsBeforeSwitch.indexOf(action.targetId);
      if (originalSlot >= 0 && alive(eActive[originalSlot])) target = eActive[originalSlot];
    }
    if (attacker && target) playerAttacks.push({ attacker, target });
  });
  const enemyAttacks = [];
  enemyActions.forEach((action, index) => {
    if (action?.type !== "attack") return;
    const attacker = eActive[index];
    let target = pActive.find((s) => s.id === action.targetId && !s.fainted);
    if (!target) {
      const originalSlot = playerIdsBeforeSwitch.indexOf(action.targetId);
      if (originalSlot >= 0 && alive(pActive[originalSlot])) target = pActive[originalSlot];
    }
    if (attacker && target) enemyAttacks.push({ attacker, target });
  });

  let remainingActions = orderActions(pActive, eActive, playerAttacks, enemyAttacks);
  while (remainingActions.length > 0) {
    const action = remainingActions.shift();
    // Un'azione scelta a inizio turno non viene eseguita se l'attaccante
    // è stato KO da un attacco più veloce. Non mostrare neppure la preparazione.
    if (!action?.attacker || !alive(action.attacker)) continue;
    // Se il bersaglio originario è già KO, usa lo stesso retarget del motore;
    // se non esistono bersagli vivi, l'azione non produce eventi.
    if (!alive(action.target)) {
      const replacementTarget = (action.enemies || []).find((fighter: any) => alive(fighter));
      if (!replacementTarget) continue;
      action.target = replacementTarget;
    }
    // Keep the pre-impact HP visible while the attack is being announced.
    // Damage is reflected only in the following impact frame, after the
    // action engine has actually resolved this individual attack.
    const hpBeforeAction = snapshotHp();
    const announcedTarget = action.target;
    if (action.attacker && announcedTarget) {
      frames.push({
        text: action.attacker.nome + " si prepara ad attaccare " + announcedTarget.nome + ".",
        hp: hpBeforeAction,
        removedIds: [],
        kind: "attack_prepare",
        attackerId: action.attacker.id,
        targetId: announcedTarget.id,
        faction: action.attacker.tipo || action.attacker.fazione || "",
      });
    }
    const result = processActionDual(action, mIt, mEn);
    const actionLogs = result.log_it || [];
    logs.push(...actionLogs);
    const hitEvent = (result.events || []).find((event: any) => event?.targetId) || null;
    // This frame carries the post-impact HP and is synchronized with the
    // attack explanation/projectile; no future attack's damage is shown early.
    recordActionEvents(actionLogs, {
      kind: "attack",
      attackerId: action.attacker?.id || null,
      targetId: hitEvent?.targetId || action.target?.id || null,
      dmg: Math.max(0, Number(hitEvent?.dmg) || 0),
      efficacy: hitEvent?.efficacy || "normal",
      damageEvents: result.events || [],
      faction: action.attacker?.tipo || action.attacker?.fazione || "",
    }, hpBeforeAction);
    remainingActions = reorderActions(remainingActions);
  }
  const endTurn = applyEndOfTurnDual([...pActive, ...eActive], mIt, mEn);
  logs.push(...(endTurn.log_it || []));
  recordEvents(endTurn.log_it || []);

  const refill = (active: any[], bench: any[], opponents: any[]) => {
    active.forEach((s, slot) => {
      if (!s?.fainted) return;
      const next = bench.findIndex((candidate) => candidate && !candidate.fainted && candidate.hp > 0);
      if (next < 0) return;
      const incoming = bench[next];
      bench[next] = s;
      active[slot] = incoming;
      incoming.protectedLastTurn = false;
      incoming.protectedThisTurn = false;
      const refillLogs = ["Entra " + incoming.nome + " al posto di " + s.nome + "."];
      const entry = onEntryDual(incoming, active, opponents, mIt, mEn);
      refillLogs.push(...(entry.log_it || []));
      logs.push(...refillLogs);
      // Il rimpiazzo automatico è un evento di questo turno: aggiorna subito
      // lo slot visivo e anima l'ingresso nel frame corretto, non al turno dopo.
      recordEvents(refillLogs, {
        kind: "switch",
        outgoingId: s.id,
        incomingId: incoming.id,
        faction: incoming.tipo || incoming.fazione || "",
      });
    });
  };
  // I Sognatori del giocatore non vengono sostituiti automaticamente:
  // il titolare KO resta nello slot e il giocatore sceglie manualmente
  // quale riserva far entrare con SWITCH. I Custodi mantengono l'auto-refill.
  if (state.enemy_is_cpu) refill(eActive, eBench, pActive);

  const nextPlayerTeam = [...pActive, ...pBench];
  const nextEnemyTeam = [...eActive, ...eBench];
  // Normalizza ogni KO anche per mosse ad area, contraccolpi e abilità:
  // HP a zero significa sempre KO, senza dipendere dal flag lasciato
  // da una singola diramazione del motore di combattimento.
  [...nextPlayerTeam, ...nextEnemyTeam].forEach((fighter) => {
    if (fighter && Number(fighter.hp) <= 0) {
      fighter.hp = 0;
      fighter.fainted = true;
    }
  });
  const playersAlive = nextPlayerTeam.some((s) => alive(s));
  const enemiesAlive = nextEnemyTeam.some((s) => alive(s));
  const result = !enemiesAlive ? "won" : !playersAlive ? "lost" : "continue";
  return {
    ...state,
    player_team: nextPlayerTeam,
    enemy_team: nextEnemyTeam,
    active_player_ids: pActive.map((s) => s.id),
    active_enemy_ids: eActive.map((s) => s.id),
    actions: {},
    enemy_actions: {},
    turn: Number(state.turn || 1) + 1,
    turn_started: true,
    log: [...(state.log || []), `TURNO ${Number(state.turn || 1)}`, ...logs].slice(-120),
    last_turn_log: logs,
    last_turn_frames: frames,
    last_turn_start_hp: turnStartHp,
    // Conserva gli ID dei titolari presenti all'inizio del turno: il client
    // deve poter mostrare il Custode KO fino al completamento della sua animazione.
    last_turn_start_player_ids: playerIdsBeforeSwitch,
    last_turn_start_enemy_ids: enemyIdsBeforeSwitch,
    result,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = req.headers.get("Authorization");
  if (!url || !anon || !serviceKey || !authorization) return json({ error: "MISSING_CONFIGURATION_OR_AUTH" }, 401);

  const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json({ error: "AUTH_REQUIRED" }, 401);
  const service = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${serviceKey}` } },
  });

  let resolvingRoomId: string | null = null;
  try {
    const body = await req.json();
    const { mode, roomId, actorId: requestActorId, targetId: requestTargetId } = body;
    if (!roomId || typeof roomId !== "string") return json({ error: "ROOM_REQUIRED" }, 400);
    const { data: member } = await userClient.from("dream_clash_players")
      .select("room_id").eq("room_id", roomId).eq("user_id", authData.user.id).maybeSingle();
    if (!member) return json({ error: "NOT_A_DREAM_CLASH_MEMBER" }, 403);

    if (mode === "start") {
      const { data: room, error: roomError } = await userClient.from("dream_clash_rooms")
        .select("id,status,mode,cpu_difficulty").eq("id", roomId).single();
      if (roomError) throw roomError;
      if (room.status === "battle") return json({ ok: true, status: "battle" });
      if (room.status !== "battle_ready") return json({ error: "DREAM_CLASH_NOT_READY" }, 409);

      const { data: members, error: membersError } = await userClient.from("dream_clash_players")
        .select("user_id,side,selected_sognatori,active_sognatore_ids,joined_at")
        .eq("room_id", roomId).order("joined_at");
      if (membersError) throw membersError;
      const alphaMembers = (members || []).filter((p) => p.side === "alpha");
      const betaMembers = (members || []).filter((p) => p.side === "beta");
      const alphaIds = alphaMembers.flatMap((p) => p.selected_sognatori || []);
      const betaIds = betaMembers.flatMap((p) => p.selected_sognatori || []);
      const activeAlpha = alphaMembers.flatMap((p) => p.active_sognatore_ids || []);
      const activeBeta = betaMembers.flatMap((p) => p.active_sognatore_ids || []);
      if (alphaIds.length !== 4 || activeAlpha.length !== 2) throw new Error("ALPHA_TEAM_NOT_READY");
      const enemyIsCpu = room.mode === "2vcpu" || room.mode === "1vcpu";
      if (!enemyIsCpu && (betaIds.length !== 4 || activeBeta.length !== 2)) throw new Error("BETA_TEAM_NOT_READY");

      const rosterById = new Map([...ROSTER, ...ROSTER_AVVENTURA, TORSO_65].filter(Boolean).map((s) => [s.id, s]));
      const buildOwned = (ids: string[], ownerById: Map<string, string>) => ids.map((id) => {
        const character = rosterById.get(id);
        if (!character) throw new Error("UNKNOWN_SOGNATORE:" + id);
        return initBattleSognatore({ ...character, id: character.id, ownerId: ownerById.get(id) || null });
      });
      const alphaOwners = new Map(alphaMembers.flatMap((p) => (p.selected_sognatori || []).map((id) => [id, p.user_id] as [string,string])));
      const playerTeam = buildOwned(alphaIds, alphaOwners);
      let enemyTeam: any[];
      let enemyOwners = new Map<string,string>();
      if (enemyIsCpu) {
        const excluded = new Set(alphaIds);
        const pool = [...ROSTER, ...ROSTER_AVVENTURA].filter((s, i, all) =>
          s && !excluded.has(s.id) && !s.preferNonCombat && !s.dataPending &&
          all.findIndex((candidate) => candidate?.id === s.id) === i
        );
        const difficultyLevel = Math.max(1, Math.min(10, Number(room.cpu_difficulty) || 5));
        const evaluated = pool.map((character) => {
          const fighter = initBattleSognatore({
            ...character, id: character.id + "-dream-cpu-eval-" + roomId.slice(0,8),
            originalId: character.id, ownerId: null,
          });
          const outgoing = playerTeam.reduce((sum, ally) => sum + Math.max(0, Number(calcDamage(fighter, ally)?.dmg) || 0), 0);
          const incoming = playerTeam.reduce((sum, ally) => sum + Math.max(0, Number(calcDamage(ally, fighter)?.dmg) || 0), 0);
          const pressure = playerTeam.reduce((sum, ally) => {
            const damage = Math.max(0, Number(calcDamage(fighter, ally)?.dmg) || 0);
            return sum + (damage >= 8 ? 2 : damage >= 5 ? 1 : 0);
          }, 0);
          return { character, fighter, score: outgoing * 1.15 - incoming * 0.35 + pressure * 2 };
        }).sort((a, b) => b.score - a.score || String(a.character.id).localeCompare(String(b.character.id)));
        if (evaluated.length < 4) throw new Error("CPU_ROSTER_UNAVAILABLE");
        // Il livello sceglie una fascia di qualità dei counter: 1 usa una fascia
        // meno efficace, 10 prende i quattro candidati con il miglior matchup.
        const windowStart = Math.round(((10 - difficultyLevel) / 9) * (evaluated.length - 4));
        const chosen = evaluated.slice(windowStart, windowStart + 4);
        enemyTeam = chosen.map(({ character }, index) => initBattleSognatore({
          ...character, id: character.id + "-dream-cpu-" + roomId.slice(0,8) + "-" + index,
          originalId: character.id, ownerId: null,
        }));
        // I due Custodi titolari sono i due counter con il punteggio più alto
        // all'interno della fascia scelta; gli altri restano in panchina.
        enemyTeam.sort((a, b) => {
          const score = (fighter: any) => {
            const outgoing = playerTeam.reduce((sum, ally) => sum + Math.max(0, Number(calcDamage(fighter, ally)?.dmg) || 0), 0);
            const incoming = playerTeam.reduce((sum, ally) => sum + Math.max(0, Number(calcDamage(ally, fighter)?.dmg) || 0), 0);
            return outgoing * 1.15 - incoming * 0.35;
          };
          return score(b) - score(a);
        });
      } else {
        enemyOwners = new Map(betaMembers.flatMap((p) => (p.selected_sognatori || []).map((id) => [id, p.user_id] as [string,string])));
        enemyTeam = buildOwned(betaIds, enemyOwners);
      }
      const activePlayerTeam = activeAlpha.map((id) => playerTeam.find((s) => s.id === id)).filter(Boolean);
      const activeEnemyIds = enemyIsCpu ? enemyTeam.slice(0, 2).map((s) => s.id) : activeBeta;
      const activeEnemyTeam = activeEnemyIds.map((id) => enemyTeam.find((s) => s.id === id)).filter(Boolean);
      if (activePlayerTeam.length !== 2 || activeEnemyTeam.length !== 2) throw new Error("DREAM_CLASH_REQUIRES_TWO_ACTIVE_PER_SIDE");

      const state: any = {
        version: 1, mode: room.mode, enemy_is_cpu: enemyIsCpu, difficulty_level: enemyIsCpu ? Math.max(1, Math.min(10, Number(room.cpu_difficulty) || 5)) : null,
        turn: 1, turn_started: false, revision: 1,
        player_team: playerTeam, enemy_team: enemyTeam,
        active_player_ids: activeAlpha, active_enemy_ids: activeEnemyIds,
        actions: {}, enemy_actions: {},
        log: ["TURNO 1", "DREAM CLASH: la battaglia ha inizio."],
        result: "continue",
      };
      const mIt = bm("it");
      const mEn = bm("en");
      const entryLogs: string[] = [];
      const entryFrames: any[] = [];
      const snapshotEntryHp = () => Object.fromEntries(
        [...playerTeam, ...enemyTeam].filter(Boolean).map((fighter) => [fighter.id, Math.max(0, Number(fighter.hp) || 0)])
      );
      activePlayerTeam.forEach((s) => {
        const lines = onEntryDual(s, activePlayerTeam, activeEnemyTeam, mIt, mEn).log_it || [];
        entryLogs.push(...lines);
        lines.forEach((text: string) => entryFrames.push({ text, hp: snapshotEntryHp(), removedIds: [], kind: "effect" }));
      });
      activeEnemyTeam.forEach((s) => {
        const lines = onEntryDual(s, activeEnemyTeam, activePlayerTeam, mIt, mEn).log_it || [];
        entryLogs.push(...lines);
        lines.forEach((text: string) => entryFrames.push({ text, hp: snapshotEntryHp(), removedIds: [], kind: "effect" }));
      });
      state.log.push(...entryLogs);
      state.last_turn_log = ["DREAM CLASH: la battaglia ha inizio.", ...entryLogs];
      state.last_turn_frames = entryFrames;
      const { error } = await service.rpc("dream_clash_start_battle_internal", {
        p_room_id: roomId, p_battle_state: state,
      });
      if (error && !String(error.message).includes("already")) throw error;
      return json({ ok: true, status: "battle" });
    }

    if (mode === "replace") {
      const side = body.side === "beta" ? "beta" : "alpha";
      const tableTeam = side === "alpha" ? "player_team" : "enemy_team";
      const tableActive = side === "alpha" ? "active_player_ids" : "active_enemy_ids";
      const { data: room, error: roomError } = await service.from("dream_clash_rooms")
        .select("id,status,battle_state,updated_at").eq("id", roomId).single();
      if (roomError) throw roomError;
      if (room.status !== "battle") return json({ error: "BATTLE_NOT_ACCEPTING_REPLACEMENTS" }, 409);
      const state = clone(room.battle_state);
      const team = state[tableTeam] || [];
      const outgoing = team.find((s: any) => s.id === requestActorId);
      const incoming = team.find((s: any) => s.id === requestTargetId);
      if (!outgoing || !incoming || outgoing.ownerId !== authData.user.id || incoming.ownerId !== authData.user.id) {
        return json({ error: "NOT_YOUR_SOGNATORE" }, 403);
      }
      if (!(state[tableActive] || []).includes(requestActorId) || alive(outgoing)) {
        return json({ error: "REPLACEMENT_REQUIRES_FAINTED_ACTIVE_SOGNATORE" }, 400);
      }
      if (!alive(incoming) || (state[tableActive] || []).includes(requestTargetId)) {
        return json({ error: "INVALID_SWITCH_TARGET" }, 400);
      }
      const lineup = activeAndBench(team, state[tableActive] || []);
      const slot = lineup.active.findIndex((s: any) => s.id === requestActorId);
      const benchIndex = lineup.bench.findIndex((s: any) => s.id === requestTargetId);
      if (slot < 0 || benchIndex < 0) return json({ error: "INVALID_REPLACEMENT_SLOT" }, 400);
      const defeated = lineup.active[slot];
      const entrant = lineup.bench[benchIndex];
      lineup.active[slot] = entrant;
      lineup.bench[benchIndex] = defeated;
      entrant.protectedLastTurn = false;
      entrant.protectedThisTurn = false;
      const otherTeamKey = side === "alpha" ? "enemy_team" : "player_team";
      const otherActiveKey = side === "alpha" ? "active_enemy_ids" : "active_player_ids";
      const opponents = activeAndBench(state[otherTeamKey] || [], state[otherActiveKey] || []);
      const entry = onEntryDual(entrant, lineup.active, opponents.active, bm("it"), bm("en"));
      const lines = [entrant.nome + " entra in campo al posto di " + defeated.nome + ".", ...(entry.log_it || [])];
      state[tableTeam] = [...lineup.active, ...lineup.bench];
      state[tableActive] = lineup.active.map((s: any) => s.id);
      const all = [...(state.player_team || []), ...(state.enemy_team || [])];
      const hp = Object.fromEntries(all.filter(Boolean).map((s: any) => [s.id, Math.max(0, Number(s.hp) || 0)]));
      state.log = [...(state.log || []), ...lines].slice(-120);
      state.last_turn_log = lines;
      state.last_turn_frames = lines.map((text: string) => ({ text, hp }));
      state.last_turn_start_hp = hp;
      const { data: updated, error: updateError } = await service.from("dream_clash_rooms")
        .update({ battle_state: state, updated_at: new Date().toISOString() })
        .eq("id", roomId).eq("status", "battle").eq("updated_at", room.updated_at).select("id").maybeSingle();
      if (updateError) throw updateError;
      if (!updated) return json({ error: "STATE_CHANGED_RETRY" }, 409);
      return json({ ok: true, status: "battle", replacement: requestTargetId, log: lines });
    }

    if (mode === "resolve") {
      const { data: claim, error: claimError } = await service.rpc("dream_clash_claim_resolution", { p_room_id: roomId });
      if (claimError) {
        if (String(claimError.message).includes("INCOMPLETE")) return json({ ok: true, waiting: true });
        throw claimError;
      }
      resolvingRoomId = roomId;
      const previous = claim.battle_state;
      const next = resolveBattleTurn(previous);
      const { error: commitError } = await service.rpc("dream_clash_commit_resolution", {
        p_room_id: roomId,
        p_expected_revision: claim.revision,
        p_battle_state: next,
        p_result: next.result,
      });
      if (commitError) throw commitError;
      resolvingRoomId = null;
      return json({ ok: true, status: next.result === "continue" ? "battle" : next.result, turn: next.turn, log: next.log });
    }
    return json({ error: "UNKNOWN_MODE" }, 400);
  } catch (error: any) {
    if (resolvingRoomId) {
      await service.rpc("dream_clash_release_resolution", { p_room_id: resolvingRoomId }).catch(() => undefined);
    }
    console.error("dream-clash-engine", error);
    return json({ error: error?.message || "DREAM_CLASH_ENGINE_FAILED" }, 400);
  }
});
