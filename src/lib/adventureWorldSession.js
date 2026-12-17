import { ROSTER, TORSO_65 } from "./sognatoriData.js";
import { ADVENTURE_WORLD_CITY_IDS, normalizeAdventureWorldCityId } from "./adventureWorldCities.js";
import { RESIDENT_QUEST_CITY_IDS } from "./cityxiv/residentQuests.js";

const ROSTER_BY_ID = new Map([...ROSTER, TORSO_65].map((character) => [character.id, character]));
const ADVENTURE_WORLD_FACTION_LEADER_IDS = new Set([
  "demone", "robot", "natura", "nuvola", "umano", "luce",
  "dolce", "marino", "orso", "mago", "salato", "amargenta",
]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ROOM_CODE_PATTERN = /^[A-Z0-9]{6}$/;
const TWO_PI = Math.PI * 2;

export const ADVENTURE_WORLD_SESSION_LIMITS = Object.freeze({
  minPlayers: 1,
  maxPlayers: 5,
  staleAfterMs: 90_000,
  clientPositionIntervalMs: 250,
  serverPositionIntervalMs: 200,
});

export function normalizeWorldPlayerName(value) {
  const name = typeof value === "string" ? value.normalize("NFKC").replace(/\p{Cc}/gu, (character) => /\s/u.test(character) ? " " : "").replace(/\p{Cf}/gu, (character) => character === "\u200D" ? character : "").replace(/\s+/g, " ").trim() : "";
  const normalized = name || "Player";
  const graphemes = typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(normalized), (part) => part.segment)
    : Array.from(normalized);
  return graphemes.slice(0, 32).join("");
}

export function normalizeWorldSessionRequest({ playerName, characterId, maxPlayers = 5, difficulty = "normale" } = {}) {
  if (typeof characterId !== "string" || !ROSTER_BY_ID.has(characterId)) {
    throw new TypeError("Scegli un Sognatore valido.");
  }
  if (!Number.isInteger(maxPlayers)
    || maxPlayers < ADVENTURE_WORLD_SESSION_LIMITS.minPlayers
    || maxPlayers > ADVENTURE_WORLD_SESSION_LIMITS.maxPlayers) {
    throw new RangeError("Una sessione Avventura può contenere da 1 a 5 giocatori.");
  }

  if (difficulty !== "normale" && difficulty !== "infame") {
    throw new TypeError("Difficoltà Avventura non valida.");
  }

  return {
    playerName: normalizeWorldPlayerName(playerName),
    characterId,
    maxPlayers,
    difficulty,
  };
}

export function normalizeWorldRoomCode(value) {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!ROOM_CODE_PATTERN.test(code)) {
    throw new TypeError("Il codice stanza deve contenere 6 caratteri.");
  }
  return code;
}

export function applyWorldPlayerChange(players, payload, { sessionId = null } = {}) {
  const current = Array.isArray(players) ? players : [];
  const eventType = payload?.eventType;
  const row = eventType === "DELETE" ? payload?.old : payload?.new;
  if (!row || typeof row.user_id !== "string" || !row.user_id.trim()) return current;
  if (sessionId !== null && sessionId !== undefined && row.session_id !== sessionId) return current;

  if (eventType === "DELETE") {
    return current.filter((player) => player?.user_id !== row.user_id);
  }
  if (eventType !== "INSERT" && eventType !== "UPDATE") return current;

  const next = current.filter((player) => player?.user_id !== row.user_id);
  next.push(row);
  return next.sort((a, b) => String(a?.joined_at || "").localeCompare(String(b?.joined_at || "")) || String(a?.user_id || "").localeCompare(String(b?.user_id || "")));
}

export function normalizeWorldPosition(position) {
  if (!position || typeof position !== "object" || Array.isArray(position)) {
    throw new TypeError("Posizione del giocatore non valida.");
  }
  const { x, y = 0, z, yaw = 0 } = position;
  if (![x, y, z, yaw].every(Number.isFinite)) {
    throw new TypeError("La posizione deve contenere coordinate numeriche finite.");
  }

  // atan2 avoids precision loss from adding PI to very large but finite angles.
  const wrappedYaw = ((yaw % TWO_PI) + TWO_PI) % TWO_PI;
  const normalizedYaw = wrappedYaw >= Math.PI ? wrappedYaw - TWO_PI : wrappedYaw;
  return {
    x: Math.max(-10_000, Math.min(10_000, x)),
    y: Math.max(0, Math.min(1_000, y)),
    z: Math.max(-10_000, Math.min(10_000, z)),
    yaw: normalizedYaw,
  };
}

export function toRemoteWorldPlayers(rows, {
  selfId = null,
  now = Date.now(),
  staleAfterMs = ADVENTURE_WORLD_SESSION_LIMITS.staleAfterMs,
} = {}) {
  if (!Array.isArray(rows)) return [];
  const safeNow = Number.isFinite(now) ? now : Date.now();
  const safeStaleAfterMs = Number.isFinite(staleAfterMs) && staleAfterMs >= 0
    ? Math.min(staleAfterMs, 10 * 60_000)
    : ADVENTURE_WORLD_SESSION_LIMITS.staleAfterMs;

  return rows
    .filter((row) => row && typeof row.user_id === "string" && row.user_id.trim() && row.user_id !== selfId)
    .sort((a, b) => String(a?.joined_at || "").localeCompare(String(b?.joined_at || "")) || String(a?.user_id || "").localeCompare(String(b?.user_id || "")))
    .filter((row) => {
      const seenAt = Date.parse(row.last_seen || "");
      return Number.isFinite(seenAt) && seenAt <= safeNow + 5_000 && safeNow - seenAt < safeStaleAfterMs;
    })
    .flatMap((row) => {
      const character = ROSTER_BY_ID.get(row.character_id);
      if (!character) return [];
      try {
        return [{
          id: row.user_id,
          name: normalizeWorldPlayerName(row.player_name),
          character_id: row.character_id,
          img: character.img,
          position: normalizeWorldPosition(row.position),
        }];
      } catch {
        return [];
      }
    });
}

function assertSessionId(sessionId) {
  if (typeof sessionId !== "string" || !UUID_PATTERN.test(sessionId)) {
    throw new TypeError("ID sessione non valido.");
  }
}

export function createAdventureWorldSessionClient(supabase) {
  if (!supabase || typeof supabase.rpc !== "function" || typeof supabase.channel !== "function" || typeof supabase.removeChannel !== "function") {
    throw new TypeError("Client Supabase non valido.");
  }

  const rpc = async (name, args = {}) => {
    const { data, error } = await supabase.rpc(name, args);
    if (error) throw error;
    return data;
  };

  return Object.freeze({
    createSession(input) {
      const request = normalizeWorldSessionRequest(input);
      return rpc("adventure_world_create_session", {
        p_player_name: request.playerName,
        p_character_id: request.characterId,
        p_max_players: request.maxPlayers,
        p_difficulty: request.difficulty,
      });
    },

    joinSession({ roomCode, playerName, characterId } = {}) {
      if (typeof characterId !== "string" || !ROSTER_BY_ID.has(characterId)) {
        throw new TypeError("Scegli un Sognatore valido.");
      }
      return rpc("adventure_world_join_session", {
        p_room_code: normalizeWorldRoomCode(roomCode),
        p_player_name: normalizeWorldPlayerName(playerName),
        p_character_id: characterId,
      });
    },

    setReady(sessionId, ready) {
      assertSessionId(sessionId);
      if (typeof ready !== "boolean") throw new TypeError("Stato di conferma non valido.");
      return rpc("adventure_world_set_ready", {
        p_session_id: sessionId,
        p_ready: ready,
      });
    },

    startSession(sessionId) {
      assertSessionId(sessionId);
      return rpc("adventure_world_start_session", { p_session_id: sessionId });
    },

    pingSession(sessionId) {
      assertSessionId(sessionId);
      return rpc("adventure_world_ping", { p_session_id: sessionId });
    },

    resumeSession() {
      return rpc("adventure_world_resume_session");
    },

    leaveSession(sessionId) {
      assertSessionId(sessionId);
      return rpc("adventure_world_leave_session", { p_session_id: sessionId });
    },

    getTorsoGraffitiProgress() {
      return rpc("adventure_world_get_torso_graffiti_progress");
    },

    resetTorsoGraffitiProgress() {
      return rpc("adventure_world_reset_torso_graffiti_progress");
    },

    collectTorsoGraffiti(sessionId, districtId) {
      assertSessionId(sessionId);
      if (typeof districtId !== "string" || !ADVENTURE_WORLD_CITY_IDS.includes(districtId)) {
        throw new TypeError("Distretto del graffiti non valido.");
      }
      return rpc("adventure_world_collect_torso_graffiti", {
        p_session_id: sessionId,
        p_district_id: districtId,
      });
    },

    recordFactionLeaderDefeat(sessionId, leaderId) {
      assertSessionId(sessionId);
      if (typeof leaderId !== "string" || !ADVENTURE_WORLD_FACTION_LEADER_IDS.has(leaderId)) {
        throw new TypeError("Capo fazione non valido.");
      }
      return rpc("adventure_world_record_trust_gem", {
        p_session_id: sessionId,
        p_leader_id: leaderId,
      });
    },

    getInfameRole(sessionId) {
      assertSessionId(sessionId);
      return rpc("adventure_world_get_infame_role", { p_session_id: sessionId });
    },

    sabotageInfameQuest(sessionId, cityId) {
      assertSessionId(sessionId);
      if (typeof cityId !== "string" || normalizeAdventureWorldCityId(cityId) !== cityId || !ADVENTURE_WORLD_CITY_IDS.includes(cityId)) {
        throw new TypeError("Scegli una città valida per il sabotaggio.");
      }
      return rpc("adventure_world_infame_sabotage", {
        p_session_id: sessionId,
        p_city_id: cityId,
      });
    },

    setCity(sessionId, cityId) {
      assertSessionId(sessionId);
      if (typeof cityId !== "string" || normalizeAdventureWorldCityId(cityId) !== cityId || !ADVENTURE_WORLD_CITY_IDS.includes(cityId)) {
        throw new TypeError("Scegli una città valida.");
      }
      return rpc("adventure_world_set_city", { p_session_id: sessionId, p_city_id: cityId });
    },


    recordLumequietoEvent(sessionId,{eventType,stage,eventId}={}) {
      assertSessionId(sessionId);
      if(!["explore","clue"].includes(eventType))throw new TypeError("Evento Lumequieto non valido.");
      if(!Number.isInteger(stage)||stage<0||stage>3)throw new TypeError("Capitolo Lumequieto non valido.");
      const allowed=eventType==="explore"
        ? ["Piazza","Sentiero delle Lanterne","Bosco","Radura dei Sussurri","Archivio","Sala delle Rune","Sala del Sigillo","Cerchio Vivente"]
        : ["lanternKeeper","townGuide","cartographer","archivist","sealWatcher"];
      if(typeof eventId!=="string"||!allowed.includes(eventId))throw new TypeError("Indizio o zona Lumequieto non riconosciuti.");
      return rpc("adventure_world_record_lumequieto_event",{
        p_session_id:sessionId,p_event_type:eventType,p_stage:stage,p_event_id:eventId,
      });
    },

    advanceLumequietoStage(sessionId, expectedStage, nextStage) {
      assertSessionId(sessionId);
      if (!Number.isInteger(expectedStage) || !Number.isInteger(nextStage)
        || expectedStage < 0 || expectedStage > 2 || nextStage !== expectedStage + 1) {
        throw new TypeError("Passaggio di capitolo Lumequieto non valido.");
      }
      return rpc("adventure_world_advance_lumequieto_stage", {
        p_session_id: sessionId,
        p_expected_stage: expectedStage,
        p_next_stage: nextStage,
      });
    },

    completeLumequietoBoss(sessionId, bossId) {
      assertSessionId(sessionId);
      const allowed = ["forest-guardian", "archive-sentinel", "living-seal"];
      if (typeof bossId !== "string" || !allowed.includes(bossId)) {
        throw new TypeError("Boss di Lumequieto non riconosciuto.");
      }
      return rpc("adventure_world_complete_lumequieto_boss", {
        p_session_id: sessionId,
        p_boss_id: bossId,
      });
    },

    completeCityDungeonBoss(sessionId, cityId, bossId) {
      assertSessionId(sessionId);
      if (typeof cityId !== "string" || !ADVENTURE_WORLD_CITY_IDS.includes(cityId) || cityId === "lumequieto" || cityId === "arabnite") {
        throw new TypeError("Città del dungeon non riconosciuta.");
      }
      if (typeof bossId !== "string" || bossId !== ({
        demone:"braciombra-warden",robot:"ferrovia-warden",natura:"verdelume-warden",
        nuvola:"altacielo-warden",umano:"crocevia-warden",luce:"auroria-warden",
        dolce:"zuccheria-warden",marino:"marequieto-warden",orso:"zannaforte-warden",
        mago:"arcania-warden",salato:"salmastra-warden",
        amargenta:"amargenta-warden",
      })[cityId]) {
        throw new TypeError("Boss del dungeon cittadino non riconosciuto.");
      }
      return rpc("adventure_world_complete_city_dungeon_boss", {
        p_session_id: sessionId,
        p_city_id: cityId,
        p_boss_id: bossId,
      });
    },

    updatePosition(sessionId, position) {
      assertSessionId(sessionId);
      const safePosition = normalizeWorldPosition(position);
      return rpc("adventure_world_update_position", {
        p_session_id: sessionId,
        p_x: safePosition.x,
        p_y: safePosition.y,
        p_z: safePosition.z,
        p_yaw: safePosition.yaw,
      });
    },

    updateProgression(sessionId,{action,cityId,nodeId=null}={}){
      assertSessionId(sessionId);
      if(!["accept_quest","collect_resource","complete_quest","craft_field_kit"].includes(action))throw new TypeError("Azione di progressione non valida.");
      if(action==="craft_field_kit"){
        if(!ADVENTURE_WORLD_CITY_IDS.includes(cityId))throw new TypeError("Città non valida per il crafting.");
      }else if(!RESIDENT_QUEST_CITY_IDS.includes(cityId))throw new TypeError("Città senza incarichi residenti.");
      if(action==="collect_resource"){
        const validNodes=[1,2,3].map(index=>cityId+"-resource-"+String(index).padStart(2,"0"));
        if(!validNodes.includes(nodeId))throw new TypeError("Nodo di raccolta non valido.");
      }else if(nodeId!==null)throw new TypeError("Un nodo è richiesto soltanto per la raccolta.");
      return rpc("adventure_world_apply_progression",{p_session_id:sessionId,p_action:action,p_city_id:cityId,p_node_id:nodeId});
    },

    claimCityTreasure(sessionId,{cityId,treasureId}={}) {
      assertSessionId(sessionId);
      if(!RESIDENT_QUEST_CITY_IDS.includes(cityId))throw new TypeError("Città senza scrigni di città.");
      if(treasureId!==cityId+"-city-chest")throw new TypeError("Scrigno di città non valido.");
      return rpc("adventure_world_claim_city_treasure",{p_session_id:sessionId,p_city_id:cityId,p_treasure_id:treasureId});
    },

    listSaveGames() {
      return rpc("adventure_world_list_save_slots");
    },

    saveGame(sessionId, slotNumber) {
      assertSessionId(sessionId);
      if (!Number.isInteger(slotNumber) || slotNumber < 1 || slotNumber > 5) {
        throw new RangeError("Scegli uno slot di salvataggio da 1 a 5.");
      }
      return rpc("adventure_world_save_slot", { p_session_id: sessionId, p_slot_number: slotNumber });
    },

    loadSaveGame(slotNumber) {
      if (!Number.isInteger(slotNumber) || slotNumber < 1 || slotNumber > 5) {
        throw new RangeError("Scegli uno slot di salvataggio da 1 a 5.");
      }
      return rpc("adventure_world_load_slot", { p_slot_number: slotNumber });
    },

    subscribe(sessionId,{
      onSessionChange = () => {},
      onPlayersChange = () => {},
      onStatus = () => {},
      onGraffitiChange = () => {},
      userId = null,
    } = {}) {
      assertSessionId(sessionId);
      const channel = supabase
        .channel(`adventure-world:${sessionId}`)
        .on("postgres_changes", {
          event: "*",
          schema: "public",
          table: "adventure_world_sessions",
          filter: `id=eq.${sessionId}`,
        }, onSessionChange)
        .on("postgres_changes", {
          event: "*",
          schema: "public",
          table: "adventure_world_players",
          filter: `session_id=eq.${sessionId}`,
        }, onPlayersChange);

      if (typeof userId === "string" && UUID_PATTERN.test(userId)) {
        channel.on("postgres_changes", { event: "*", schema: "public", table: "adventure_player_graffiti", filter: `user_id=eq.${userId}` }, onGraffitiChange);
        channel.on("postgres_changes", { event: "*", schema: "public", table: "adventure_player_unlocks", filter: `user_id=eq.${userId}` }, onGraffitiChange);
      }
      channel.subscribe(onStatus);

      return () => {
        void supabase.removeChannel(channel);
      };
    },
  });
}
