import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { ROSTER } from "../src/lib/sognatoriData.js";
import {
  ADVENTURE_WORLD_SESSION_LIMITS,
  applyWorldPlayerChange,
  createAdventureWorldSessionClient,
  normalizeWorldPosition,
  normalizeWorldRoomCode,
  normalizeWorldSessionRequest,
  toRemoteWorldPlayers,
} from "../src/lib/adventureWorldSession.js";

const SESSION_ID = "2d931f7d-2f4d-4c8a-9c2a-0f7d9d4f1b3a";

function createSupabaseMock() {
  const calls = [];
  const subscriptions = [];
  const removed = [];
  const channel = {
    on(event, filter, callback) {
      subscriptions.push({ event, filter, callback });
      return this;
    },
    subscribe(callback) {
      callback?.("SUBSCRIBED");
      return this;
    },
  };
  return {
    calls,
    subscriptions,
    removed,
    rpc: async (name, args) => {
      calls.push({ name, args });
      return { data: name.endsWith("resume_session") ? SESSION_ID : true, error: null };
    },
    channel: (name) => {
      calls.push({ channel: name });
      return channel;
    },
    removeChannel: async (value) => {
      removed.push(value);
    },
  };
}

test("session creation accepts solo and cooperative sizes from one to five", () => {
  for (let maxPlayers = 1; maxPlayers <= 5; maxPlayers += 1) {
    assert.equal(normalizeWorldSessionRequest({
      playerName: "  Manu  ",
      characterId: "piocino",
      maxPlayers,
    }).maxPlayers, maxPlayers);
  }
  assert.equal(ADVENTURE_WORLD_SESSION_LIMITS.maxPlayers, 5);
  assert.throws(() => normalizeWorldSessionRequest({
    characterId: "not-real",
    maxPlayers: 2,
  }), /Sognatore valido/);
  assert.throws(() => normalizeWorldSessionRequest({
    characterId: "piocino",
    maxPlayers: 6,
  }), /da 1 a 5/);
});

test("room codes and player names are normalized before RPC calls", async () => {
  assert.equal(normalizeWorldRoomCode(" ab12cd "), "AB12CD");
  assert.throws(() => normalizeWorldRoomCode("ABC"), /6 caratteri/);
  const supabase = createSupabaseMock();
  const client = createAdventureWorldSessionClient(supabase);
  await client.joinSession({ roomCode: "ab12cd", playerName: "  Manu  ", characterId: "piocino" });
  assert.deepEqual(supabase.calls[0], {
    name: "adventure_world_join_session",
    args: { p_room_code: "AB12CD", p_player_name: "Manu", p_character_id: "piocino" },
  });
});

test("world positions are finite, bounded and normalize yaw", () => {
  assert.deepEqual(normalizeWorldPosition({ x: 20_000, z: -20_000, y: -4, yaw: Math.PI * 3 }), {
    x: 10_000,
    y: 0,
    z: -10_000,
    yaw: -Math.PI,
  });
  assert.throws(() => normalizeWorldPosition({ x: Infinity, z: 0 }), /finite/);
  assert.throws(() => normalizeWorldPosition(null), /non valida/);
});

test("remote players are filtered by identity, freshness and the 64-character roster", () => {
  const now = Date.parse("2026-12-02T13:00:00.000Z");
  const recent = new Date(now - 10_000).toISOString();
  const stale = new Date(now - ADVENTURE_WORLD_SESSION_LIMITS.staleAfterMs - 1).toISOString();
  const rows = [
    { user_id: "self", character_id: "piocino", last_seen: recent, position: { x: 1, z: 2 } },
    { user_id: "remote", player_name: "Ospite", character_id: "gunvallo", last_seen: recent, position: { x: 3, y: 1, z: 4, yaw: 0.5 } },
    { user_id: "stale", character_id: "piocino", last_seen: stale, position: { x: 0, z: 0 } },
    { user_id: "unknown", character_id: "not-real", last_seen: recent, position: { x: 0, z: 0 } },
    { user_id: "invalid-position", character_id: "piocino", last_seen: recent, position: { x: NaN, z: 0 } },
  ];
  const remote = toRemoteWorldPlayers(rows, { selfId: "self", now });
  assert.equal(remote.length, 1);
  assert.equal(remote[0].id, "remote");
  assert.equal(remote[0].character_id, "gunvallo");
  assert.equal(remote[0].position.y, 1);
  assert.equal(remote[0].position.yaw, 0.5);
  assert.ok(ROSTER.some((character) => character.id === remote[0].character_id));
});

test("the SQL-side character allowlist stays exactly aligned with the full roster", () => {
  const migration = readFileSync(
    new URL("../supabase/migrations/202612020001_unified_avventura_world_sessions.sql", import.meta.url),
    "utf8",
  );
  const allowlist = migration.match(/array\[([\s\S]*?)\]::text\[\]/);
  assert.ok(allowlist, "migration must expose a static, reviewable character allowlist");
  const sqlIds = [...allowlist[1].matchAll(/'([^']+)'/g)].map((match) => match[1]).sort();
  const rosterIds = ROSTER.map((character) => character.id).sort();
  assert.equal(rosterIds.length, 64);
  assert.deepEqual(sqlIds, rosterIds);
});

test("the realtime adapter uses member-filtered Postgres Changes and cleans up its channel", () => {
  const supabase = createSupabaseMock();
  const client = createAdventureWorldSessionClient(supabase);
  const statuses = [];
  const cleanup = client.subscribe(SESSION_ID, { onStatus: (status) => statuses.push(status) });

  assert.deepEqual(statuses, ["SUBSCRIBED"]);
  assert.deepEqual(supabase.calls[0], { channel: `adventure-world:${SESSION_ID}` });
  assert.deepEqual(supabase.subscriptions.map((item) => item.filter.table), [
    "adventure_world_sessions",
    "adventure_world_players",
  ]);
  assert.ok(supabase.subscriptions.every((item) => item.filter.filter.endsWith(SESSION_ID)));
  cleanup();
  assert.equal(supabase.removed.length, 1);
});

test("realtime player changes update local session state without a refetch", () => {
  const sessionId = "session-a";
  const initial = [
    { session_id: sessionId, user_id: "host", player_name: "Host", joined_at: "2026-12-02T10:00:00Z" },
    { session_id: sessionId, user_id: "guest", player_name: "Guest", joined_at: "2026-12-02T10:01:00Z" },
  ];
  const moved = applyWorldPlayerChange(initial, {
    eventType: "UPDATE",
    new: { ...initial[1], position: { x: 4, y: 5, z: 2, yaw: 1.2 } },
  }, { sessionId });
  assert.equal(moved.length, 2);
  assert.deepEqual(moved[1].position, { x: 4, y: 5, z: 2, yaw: 1.2 });
  assert.equal(initial[1].position, undefined);

  const joined = applyWorldPlayerChange(moved, {
    eventType: "INSERT",
    new: { session_id: sessionId, user_id: "late", player_name: "Late", joined_at: "2026-12-02T10:02:00Z" },
  }, { sessionId });
  assert.deepEqual(joined.map((player) => player.user_id), ["host", "guest", "late"]);

  const left = applyWorldPlayerChange(joined, {
    eventType: "DELETE",
    old: { session_id: sessionId, user_id: "guest" },
  }, { sessionId });
  assert.deepEqual(left.map((player) => player.user_id), ["host", "late"]);
  assert.equal(applyWorldPlayerChange(left, {
    eventType: "UPDATE",
    new: { session_id: "another-session", user_id: "intruder" },
  }, { sessionId }), left);
});

test("shared city travel accepts only the fourteen canonical cities", async () => {
  const supabase = createSupabaseMock();
  const client = createAdventureWorldSessionClient(supabase);
  await client.setCity(SESSION_ID, "arabnite");
  assert.deepEqual(supabase.calls[0], {
    name: "adventure_world_set_city",
    args: { p_session_id: SESSION_ID, p_city_id: "arabnite" },
  });
  assert.throws(() => client.setCity(SESSION_ID, "unknown"), /città valida/);
  assert.throws(() => client.setCity("invalid", "lumequieto"), /ID sessione/);
  assert.equal(supabase.calls.length, 1);
});

test("hidden vein RPC wrappers validate the city, zone and choice before calling Supabase", async () => {
  const supabase = createSupabaseMock();
  const client = createAdventureWorldSessionClient(supabase);
  await client.discoverHiddenVein(SESSION_ID, { cityId: "natura", zoneId: "prato" });
  await client.chooseHiddenVein(SESSION_ID, "deep");

  assert.deepEqual(supabase.calls, [
    {
      name: "adventure_world_discover_hidden_vein",
      args: { p_session_id: SESSION_ID, p_city_id: "natura", p_zone_id: "prato" },
    },
    {
      name: "adventure_world_choose_hidden_vein",
      args: { p_session_id: SESSION_ID, p_choice: "deep" },
    },
  ]);
  assert.throws(() => client.discoverHiddenVein(SESSION_ID, { cityId: "arabnite", zoneId: "prato" }), /Città senza vene/);
  assert.throws(() => client.discoverHiddenVein(SESSION_ID, { cityId: "natura", zoneId: "deep" }), /Zona di vena/);
  assert.throws(() => client.chooseHiddenVein(SESSION_ID, "grant-999"), /Scelta della vena/);
  assert.equal(supabase.calls.length, 2);
});

test("field-kit crafting uses its dedicated server-authoritative RPC", async () => {
  const supabase = createSupabaseMock();
  const client = createAdventureWorldSessionClient(supabase);

  await client.updateProgression(SESSION_ID, { action: "craft_field_kit", cityId: "natura" });
  assert.deepEqual(supabase.calls[0], {
    name: "adventure_world_craft_field_kit",
    args: { p_session_id: SESSION_ID },
  });
  assert.throws(
    () => client.updateProgression(SESSION_ID, { action: "craft_field_kit", cityId: "unknown" }),
    /Città non valida/,
  );
  assert.throws(
    () => client.updateProgression(SESSION_ID, { action: "craft_field_kit", cityId: "natura", nodeId: "natura-resource-01" }),
    /non accetta un nodo/,
  );
  assert.equal(supabase.calls.length, 1);
});

test("field-kit crafting migration validates membership and consumes exactly three faction materials", () => {
  const migration = readFileSync(
    new URL("../supabase/migrations/202612030002_adventure_world_craft_field_kit.sql", import.meta.url),
    "utf8",
  );
  assert.match(migration, /adventure_world_craft_field_kit/);
  assert.match(migration, /auth\.uid\(\)/);
  assert.match(migration, /NOT_A_SESSION_MEMBER/);
  assert.match(migration, /SESSION_NOT_ACTIVE/);
  assert.match(migration, /v_remaining integer := 3/);
  assert.match(migration, /INSUFFICIENT_FIELD_KIT_MATERIALS/);
  assert.match(migration, /FIELD_KIT_CAP_REACHED/);
  assert.match(migration, /grant execute .* to authenticated/i);
  assert.doesNotMatch(migration, /delete from public\.(sognatore|profiles|adventure_world_players)/i);
});

test("position RPCs are validated client-side before reaching Supabase", async () => {
  const supabase = createSupabaseMock();
  const client = createAdventureWorldSessionClient(supabase);
  await client.updatePosition(SESSION_ID, { x: 4, y: 2, z: -3, yaw: 1 });
  assert.deepEqual(supabase.calls[0], {
    name: "adventure_world_update_position",
    args: { p_session_id: SESSION_ID, p_x: 4, p_y: 2, p_z: -3, p_yaw: 1 },
  });
  assert.throws(() => client.updatePosition("invalid", { x: 0, z: 0 }), /ID sessione/);
  assert.equal(supabase.calls.length, 1);
});

test("session RPCs support solo and five-player rooms without City XIV turn state", async () => {
  const supabase = createSupabaseMock();
  const client = createAdventureWorldSessionClient(supabase);
  await client.createSession({ playerName: "Manu", characterId: "vudele", maxPlayers: 1 });
  await client.setReady(SESSION_ID, true);
  await client.startSession(SESSION_ID);
  await client.pingSession(SESSION_ID);
  const resumed = await client.resumeSession();

  assert.equal(resumed, SESSION_ID);
  assert.deepEqual(supabase.calls.map((call) => call.name), [
    "adventure_world_create_session",
    "adventure_world_set_ready",
    "adventure_world_start_session",
    "adventure_world_ping",
    "adventure_world_resume_session",
  ]);
  assert.equal(supabase.calls[0].args.p_max_players, 1);
  assert.equal(supabase.calls[0].args.p_character_id, "vudele");
});

test("leaving a session calls the dedicated membership-only RPC", async () => {
  const supabase = createSupabaseMock();
  const client = createAdventureWorldSessionClient(supabase);
  await client.leaveSession(SESSION_ID);
  assert.deepEqual(supabase.calls[0], {
    name: "adventure_world_leave_session",
    args: { p_session_id: SESSION_ID },
  });
});

test("every SQL function in the world-session migration has a balanced dollar-quoted body", () => {
  const migration = readFileSync(
    new URL("../supabase/migrations/202612020001_unified_avventura_world_sessions.sql", import.meta.url),
    "utf8",
  );
  const declarations = migration.split("create or replace function public.adventure_world_").slice(1);
  assert.ok(declarations.length >= 10, "migration should declare the complete world-session RPC set");
  for (const declaration of declarations) {
    const functionName = declaration.split("(")[0].trim();
    assert.ok(declaration.includes("as $$"), `${functionName} must open a $$ function body`);
    assert.ok(declaration.includes(String.fromCharCode(10) + String.fromCharCode(36, 36) + ";"), `${functionName} must close its $$ function body`);
  }
});
