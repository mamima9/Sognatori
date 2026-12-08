import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalizeWorldPlayerName, applyWorldPlayerChange, normalizeWorldPosition, toRemoteWorldPlayers } from "../src/lib/adventureWorldSession.js";
import { isAdventureWorldPositionBlocked, resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

test("player names normalize compatibility forms and strip controls without splitting emoji graphemes", () => {
  assert.equal(normalizeWorldPlayerName("  Ａ\u0000lice  "), "Alice");
  assert.equal(normalizeWorldPlayerName("Manu\u0000\u200BTest"), "ManuTest");
  const family = "👨‍👩‍👧‍👦";
  assert.equal(normalizeWorldPlayerName(family.repeat(33)), family.repeat(32));
});

test("blank realtime user IDs and explicitly empty session filters cannot corrupt the roster", () => {
  const current = [{ user_id: "keep", session_id: "" }];
  assert.deepEqual(applyWorldPlayerChange(current, { eventType: "INSERT", new: { user_id: "  ", session_id: "" } }, { sessionId: "" }), current);
  assert.deepEqual(applyWorldPlayerChange(current, { eventType: "DELETE", old: { user_id: "keep", session_id: "other" } }, { sessionId: "" }), current);
});

test("large finite yaw remains finite and normalized while positions are clamped", () => {
  const position = normalizeWorldPosition({ x: 12000, y: -4, z: -12000, yaw: 1e308 });
  assert.equal(position.x, 10000);
  assert.equal(position.y, 0);
  assert.equal(position.z, -10000);
  assert.ok(Number.isFinite(position.yaw));
  assert.ok(position.yaw >= -Math.PI && position.yaw <= Math.PI);
});

test("remote roster applies a bounded freshness fallback for invalid timing options", () => {
  const rows = [{ user_id: "peer", character_id: "talpitrippa", player_name: "Peer", last_seen: new Date(1000).toISOString(), position: { x: 0, z: 0 } }];
  assert.equal(toRemoteWorldPlayers(rows, { now: 1000, staleAfterMs: Number.NaN }).length, 1);
  assert.equal(toRemoteWorldPlayers(rows, { now: 1000, staleAfterMs: -1 }).length, 1);
  assert.equal(toRemoteWorldPlayers(rows, { now: 1000, staleAfterMs: 0 }).length, 0);
});

test("adventure error boundary resets captured errors only when reset keys change", async () => {
  const source = await readFile(new URL("../src/components/game/AdventureErrorBoundary.jsx", import.meta.url), "utf8");
  assert.match(source, /previousKeys\.length !== nextKeys\.length/);
  assert.match(source, /nextKeys\.some\(\(key, index\) => !Object\.is\(key, previousKeys\[index\]\)\)/);
  assert.match(source, /if \(this\.state\.error && resetRequested\)/);
});

test("collision solver safely rejects invalid positions and movement deltas", () => {
  assert.deepEqual(resolveAdventureWorldMovement(2, 3, NaN, Infinity), { x: 2, z: 3 });
  assert.deepEqual(resolveAdventureWorldMovement(NaN, NaN, 1, 1), { x: 0, z: 0 });
  assert.deepEqual(resolveAdventureWorldMovement(Infinity, 3, 1, 1), { x: 0, z: 3 });
  assert.equal(isAdventureWorldPositionBlocked(NaN, 0, []), false);
  assert.equal(isAdventureWorldPositionBlocked(0, 0, null), false);
});

test("malformed collider collections and dimensions cannot crash or create phantom blockers", () => {
  assert.equal(isAdventureWorldPositionBlocked(0, 0, [{ x: NaN, z: 0, r: 4 }]), false);
  const result = resolveAdventureWorldMovement(1, 2, 1, 0, { type: "rect", x: 2, z: 2, hw: 1, hd: 1 });
  assert.ok(Math.abs(result.x - 2) < 1e-9);
  assert.ok(Math.abs(result.z - 2) < 1e-9);
  assert.doesNotThrow(() => resolveAdventureWorldMovement(0, 0, 1, 0, [null, {}, { type: "rect", x: 0, z: 0, hw: -1, hd: 1 }]));
});

test("collision solver refuses pathological sweeps before unbounded per-frame work", () => {
  const start = { x: 2, z: -3 };
  assert.deepEqual(resolveAdventureWorldMovement(start.x, start.z, 1000, 0, [], { step: 0.1 }), start);
  assert.deepEqual(resolveAdventureWorldMovement(start.x, start.z, 10000, 0, []), start);
});

test("collision solver accepts absent and null options and recovers reversed bounds", () => {
  const colliders = [{ type: "rect", x: 4, z: 0, hw: 0.5, hd: 1 }];
  assert.deepEqual(resolveAdventureWorldMovement(0, 0, 1, 0, colliders, null), resolveAdventureWorldMovement(0, 0, 1, 0, colliders, {}));
  assert.deepEqual(resolveAdventureWorldMovement(0, 0, -5, 0, [], { minX: 2, maxX: -2 }), { x: -2, z: 0 });
});

test("zero-distance collision updates still restore configured world bounds", () => {
  assert.deepEqual(resolveAdventureWorldMovement(99, -99, 0, 0, [], { minX: -5, maxX: 5, minZ: -6, maxZ: 6 }), { x: 5, z: -6 });
});

test("swept movement stops at solid obstacles and preserves wall sliding", () => {
  const circle = resolveAdventureWorldMovement(0, 0, 2, 0, [{ x: 1, z: 0, r: 0.5 }]);
  assert.ok(circle.x < 0.1);
  const rect = resolveAdventureWorldMovement(2, 0, 3, 0, [{ type: "rect", x: 4, z: 0, hw: 0.5, hd: 1 }]);
  assert.ok(rect.x < 3.1);
  const slide = resolveAdventureWorldMovement(0, 0, 2, 2, [{ type: "rect", x: 1, z: 0, hw: 0.2, hd: 4 }], { radius: 0.1, step: 0.05 });
  assert.ok(slide.x < 0.71);
  assert.ok(slide.z > 1.9);
});
