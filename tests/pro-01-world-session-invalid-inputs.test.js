import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldSessionRequest, normalizeWorldPosition } from "../src/lib/adventureWorldSession.js";

test("session request normalization rejects malformed player and capacity values", () => {
  const request = normalizeWorldSessionRequest({ playerName: "\u0000", characterId: "", maxPlayers: 99, difficulty: "impossible" });
  assert.equal(request.playerName, "Player");
  assert.ok(request.maxPlayers <= 5);
  assert.notEqual(request.difficulty, "impossible");
});

test("world position normalization never returns non-finite coordinates", () => {
  const result = normalizeWorldPosition({ x: Number.NaN, y: Number.POSITIVE_INFINITY, z: -4 });
  assert.ok([result.x, result.y, result.z].every(Number.isFinite));
});