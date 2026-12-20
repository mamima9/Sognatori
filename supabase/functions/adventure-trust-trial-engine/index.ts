import { createClient } from "npm:@supabase/supabase-js@2";
import {
  initBattleSognatore, onEntryDual, aiChooseActions, orderActions, reorderActions,
  processActionDual, applyEndOfTurnDual, resetStatsOnBench,
} from "../../../src/lib/battleEngine.js";
import { ROSTER, ROSTER_AVVENTURA, ROSTER_AMARGENTA, ROSTER_ARABNITE, TORSO_65 } from "../../../src/lib/sognatoriData.js";
import { getAdventureCityDungeonBoss } from "../../../src/lib/adventureCityDungeonBosses.js";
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
  const recordActionEvents = (lines: string[], visual: any = {}) => {
    const hp = snapshotHp();
    lines.forEach((line) => {
      const koMatch = line.match(/(?:\\s+([^.!]+?) è RIBALTATO!)|(?:\\s*\\(([^()]+?) RIBALTATO!\\))/i);
      if (!koMatch) {
        frames.push({ text: line, hp, removedIds: [], ...visual });
        return;
      }
      const defeatedName = (koMatch[1] || koMatch[2] || "").trim();
      const actionText = line.replace(koMatch[0], "").trim();
      if (actionText) frames.push({ text: actionText, hp, removedIds: [], ...visual });
      const defeated = [...pActive, ...eActive].find((fighter) => fighter?.nome === defeatedName);
      frames.push({ text: defeatedName + " è RIBALTATO!", hp, removedIds: defeated ? [defeated.id] : [], kind: "ko", targetId: defeated?.id || null });
    });
  };
  const mIt = bm("it");
  const mEn = bm("en");

  const playerActions = state.actions || {};
  const enemyActions = aiChooseActions(eActive, pActive, eBench);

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

      const selectedId = byId ? action.targetId : originalBench[action.benchIdx]?.id;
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
    const result = processActionDual(action, mIt, mEn);
    const actionLogs = result.log_it || [];
    logs.push(...actionLogs);
    const hitEvent = (result.events || []).find((event: any) => event?.targetId) || null;
    recordActionEvents(actionLogs, {
      kind: "attack",
      attackerId: action.attacker?.id || null,
      targetId: hitEvent?.targetId || action.target?.id || null,
      dmg: Math.max(0, Number(hitEvent?.dmg) || 0),
      efficacy: hitEvent?.efficacy || "normal",
      faction: action.attacker?.tipo || action.attacker?.fazione || "",
    });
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
      recordEvents(refillLogs);
    });
  };
  // I Sognatori del giocatore non vengono sostituiti automaticamente:
  // il titolare KO resta nello slot e il giocatore sceglie manualmente
  // quale riserva far entrare con SWITCH. I Custodi mantengono l'auto-refill.
  refill(eActive, eBench, pActive);

  const nextPlayerTeam = [...pActive, ...pBench];
  const nextEnemyTeam = [...eActive, ...eBench];
  const playersAlive = nextPlayerTeam.some((s) => s && !s.fainted && s.hp > 0);
  const enemiesAlive = nextEnemyTeam.some((s) => s && !s.fainted && s.hp > 0);
  const result = !enemiesAlive ? "won" : !playersAlive ? "lost" : "continue";
  return {
    ...state,
    player_team: nextPlayerTeam,
    enemy_team: nextEnemyTeam,
    active_player_ids: pActive.map((s) => s.id),
    active_enemy_ids: eActive.map((s) => s.id),
    actions: {},
    turn: Number(state.turn || 1) + 1,
    log: [...(state.log || []), "TURNO " + Math.max(1, Number(state.turn) || 1), ...logs].slice(-120),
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
    const { mode, roomId, actorId: requestActorId, targetId: requestTargetId } = await req.json();
    if (!roomId || typeof roomId !== "string") return json({ error: "ROOM_REQUIRED" }, 400);
    const { data: member } = await userClient.from("adventure_trust_trial_players")
      .select("room_id").eq("room_id", roomId).eq("user_id", authData.user.id).maybeSingle();
    if (!member) return json({ error: "NOT_A_TRUST_TRIAL_MEMBER" }, 403);

    if (mode === "start") {
      const { data: room, error: roomError } = await userClient.from("adventure_trust_trial_rooms")
        .select("id,status,district_id,boss_id,active_player_ids,active_sognatore_ids").eq("id", roomId).single();
      if (roomError) throw roomError;
      if (room.status === "battle") return json({ ok: true, status: "battle" });
      if (room.status !== "battle_ready") return json({ error: "TRUST_TRIAL_NOT_READY" }, 409);
      const { data: members, error: membersError } = await userClient.from("adventure_trust_trial_players")
        .select("user_id,selected_sognatori,joined_at").eq("room_id", roomId).order("joined_at");
      if (membersError) throw membersError;
      const assignments = (members || []).filter((p) => room.active_player_ids.includes(p.user_id));
      const ids = assignments.flatMap((p) => p.selected_sognatori || []);
      const activeCount = assignments.length;
      const selectionCounts = assignments.map((p) => (p.selected_sognatori || []).length).sort((a,b) => b-a);
      const expected = activeCount === 1 ? [4] : activeCount === 2 ? [2,2] : activeCount === 3 ? [2,1,1] : activeCount === 4 ? [1,1,1,1] : [];
      if (activeCount < 1 || activeCount > 4 || selectionCounts.length !== expected.length || selectionCounts.some((n,i) => n !== expected[i]) || ids.length !== 4 || new Set(ids).size !== 4) throw new Error("TRUST_TRIAL_REQUIRES_FOUR_UNIQUE_SOGNATORI");
      const chosenActiveIds = room.active_sognatore_ids || [];
      if (chosenActiveIds.length !== 2 || chosenActiveIds.some((id) => !ids.includes(id))) throw new Error("TRUST_TRIAL_REQUIRES_TWO_ACTIVE_SOGNATORI");
      // In co-op ogni titolare appartiene a un giocatore diverso: con 2
      // giocatori ciascuno controlla il proprio lato; con 3/4 i titolari
      // agiscono mentre chi ha solo riserve attende il proprio switch.
      const activeOwners = chosenActiveIds.map((id) =>
        assignments.find((p) => (p.selected_sognatori || []).includes(id))?.user_id
      );
      if (
        activeOwners.some((id) => !id) ||
        (activeCount > 1 && new Set(activeOwners).size !== 2) ||
        (activeCount === 1 && activeOwners.some((id) => id !== assignments[0]?.user_id))
      ) {
        throw new Error("TRUST_TRIAL_STARTERS_MUST_BELONG_TO_VALID_PLAYERS");
      }
      const playerTeam = ids.map((id) => {
        const character = id === TORSO_65.id ? TORSO_65 : ROSTER.find((s) => s.id === id);
        if (!character) throw new Error("UNKNOWN_SOGNATORE:" + id);
        return initBattleSognatore({ ...character, id: character.id, ownerId: assignments.find((p) => p.selected_sognatori.includes(id))?.user_id });
      });
      const boss = getAdventureCityDungeonBoss(room.district_id);
      if (!boss || boss.id !== room.boss_id) throw new Error("INVALID_DUNGEON_BOSS");
      const enemyPool = boss.faction === "Amaro" ? ROSTER_AMARGENTA : boss.faction === "Arabnite" ? ROSTER_ARABNITE : ROSTER_AVVENTURA.filter((s) => (s.tipo || s.fazione) === boss.faction);
      if (!enemyPool.length) throw new Error("DUNGEON_CUSTODIAN_ROSTER_UNAVAILABLE");
      const enemyTeam = Array.from({ length: 4 }, (_, index) => {
        const base = enemyPool[index % enemyPool.length];
        return initBattleSognatore({ ...base, id: base.id + "-custode-" + room.district_id + "-" + index, originalId: base.id });
      });
      if (enemyTeam.length !== 4) throw new Error("DUNGEON_CUSTODIAN_TEAM_UNAVAILABLE");
      const activePlayerTeam = chosenActiveIds.map((id) => playerTeam.find((s) => s.id === id)).filter(Boolean);
      const activeEnemyTeam = enemyTeam.slice(0, 2);
      if (activePlayerTeam.length !== 2 || activeEnemyTeam.length !== 2) throw new Error("TRUST_TRIAL_REQUIRES_TWO_VS_TWO");
      const state = {
        version: 1, turn: 1, revision: 1,
        player_team: playerTeam, enemy_team: enemyTeam,
        active_player_ids: chosenActiveIds,
        active_enemy_ids: activeEnemyTeam.map((s) => s.id),
        actions: {}, log: ["TURNO 1", "La Prova di Fiducia ha inizio. Due Sognatori titolari affrontano due custodi, mentre gli altri restano in panchina."],
        result: "continue",
      };
      const mIt = bm("it");
      const mEn = bm("en");
      const entryLogs = [];
      activePlayerTeam.forEach((s) => {
        const entry = onEntryDual(s, activePlayerTeam, activeEnemyTeam, mIt, mEn);
        entryLogs.push(...(entry.log_it || []));
      });
      activeEnemyTeam.forEach((s) => {
        const entry = onEntryDual(s, activeEnemyTeam, activePlayerTeam, mIt, mEn);
        entryLogs.push(...(entry.log_it || []));
      });
      state.log.push(...entryLogs);
      state.last_turn_log = ["La Prova di Fiducia ha inizio.", ...entryLogs];
      const ownerMap = Object.fromEntries(playerTeam.map((s) => [s.id, s.ownerId]));
      const { error } = await service.rpc("adventure_trust_trial_start_battle_internal", {
        p_room_id: roomId, p_battle_state: state, p_owner_map: ownerMap,
      });
      if (error && !String(error.message).includes("already")) throw error;
      return json({ ok: true, status: "battle" });
    }

    if (mode === "replace") {
      const { data: room, error: roomError } = await service.from("adventure_trust_trial_rooms")
        .select("id,status,battle_state,updated_at").eq("id", roomId).single();
      if (roomError) throw roomError;
      if (room.status !== "battle") return json({ error: "TRUST_TRIAL_NOT_ACCEPTING_REPLACEMENTS" }, 409);
      const state = clone(room.battle_state);
      const outgoingId = requestActorId;
      const targetId = requestTargetId;
      const outgoing = (state.player_team || []).find((s: any) => s.id === outgoingId);
      const incoming = (state.player_team || []).find((s: any) => s.id === targetId);
      if (!outgoing || !incoming || outgoing.ownerId !== authData.user.id || incoming.ownerId !== authData.user.id) {
        return json({ error: "NOT_YOUR_SOGNATORE" }, 403);
      }
      if (!(state.active_player_ids || []).includes(outgoingId) || alive(outgoing)) {
        return json({ error: "REPLACEMENT_REQUIRES_FAINTED_ACTIVE_SOGNATORE" }, 400);
      }
      if (!alive(incoming) || (state.active_player_ids || []).includes(targetId)) {
        return json({ error: "INVALID_TRUST_TRIAL_SWITCH_TARGET" }, 400);
      }
      const player = activeAndBench(state.player_team, state.active_player_ids);
      const slot = player.active.findIndex((s: any) => s.id === outgoingId);
      const benchIndex = player.bench.findIndex((s: any) => s.id === targetId);
      if (slot < 0 || benchIndex < 0) return json({ error: "INVALID_TRUST_TRIAL_REPLACEMENT_SLOT" }, 400);
      const defeated = player.active[slot];
      const entrant = player.bench[benchIndex];
      player.active[slot] = entrant;
      player.bench[benchIndex] = defeated;
      entrant.protectedLastTurn = false;
      entrant.protectedThisTurn = false;
      const enemy = activeAndBench(state.enemy_team, state.active_enemy_ids || []);
      const entry = onEntryDual(entrant, player.active, enemy.active, bm("it"), bm("en"));
      const lines = [entrant.nome + " entra in campo al posto di " + defeated.nome + ".", ...(entry.log_it || [])];
      state.player_team = [...player.active, ...player.bench];
      state.active_player_ids = player.active.map((s: any) => s.id);
      state.enemy_team = [...enemy.active, ...enemy.bench];
      const hp = Object.fromEntries([...player.active, ...player.bench, ...enemy.active, ...enemy.bench].filter(Boolean).map((s: any) => [s.id, Math.max(0, Number(s.hp) || 0)]));
      state.last_turn_log = lines;
      state.last_turn_start_hp = hp;
      state.last_turn_frames = lines.map((text: string) => ({ text, hp }));
      const { data: updated, error: updateError } = await service.from("adventure_trust_trial_rooms")
        .update({ battle_state: state, updated_at: new Date().toISOString() })
        .eq("id", roomId).eq("status", "battle").eq("updated_at", room.updated_at).select("id").maybeSingle();
      if (updateError) throw updateError;
      if (!updated) return json({ error: "TRUST_TRIAL_STATE_CHANGED_RETRY" }, 409);
      return json({ ok: true, status: "battle", replacement: targetId, log: lines });
    }

    if (mode === "resolve") {
      const { data: claim, error: claimError } = await service.rpc("adventure_trust_trial_claim_resolution_internal", { p_room_id: roomId });
      if (claimError) {
        if (String(claimError.message).includes("INCOMPLETE")) return json({ ok: true, waiting: true });
        throw claimError;
      }
      resolvingRoomId = roomId;
      const previous = claim.battle_state;
      const next = resolveBattleTurn(previous);
      const { error: commitError } = await service.rpc("adventure_trust_trial_commit_resolution_internal", {
        p_room_id: roomId,
        p_expected_revision: claim.revision,
        p_battle_state: next,
        p_result: next.result,
      });
      if (commitError) throw commitError;
      resolvingRoomId = null;
      let reward = null;
      if (next.result === "won") {
        const { data, error } = await userClient.rpc("adventure_trust_trial_claim_reward", { p_room_id: roomId });
        if (error) throw error;
        reward = data;
      }
      return json({ ok: true, status: next.result === "continue" ? "battle" : next.result, turn: next.turn, log: next.log, reward });
    }
    return json({ error: "UNKNOWN_MODE" }, 400);
  } catch (error: any) {
    if (resolvingRoomId) {
      await service.rpc("adventure_trust_trial_release_resolution_internal", { p_room_id: resolvingRoomId }).catch(() => undefined);
    }
    console.error("adventure-trust-trial-engine", error);
    return json({ error: error?.message || "TRUST_TRIAL_ENGINE_FAILED" }, 400);
  }
});
