import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldRoomCode, normalizeWorldSessionRequest } from "../src/lib/adventureWorldSession.js";

test("room codes normalize case and whitespace but reject malformed tokens", () => {
  assert.equal(normalizeWorldRoomCode("  ab12cd "), "AB12CD");
  for (const value of ["", "ABCDE", "ABCDEFG", "AB-123", null]) {
    assert.throws(() => normalizeWorldRoomCode(value), TypeError);
  }
});

test("session creation accepts only a roster character and the supported difficulty", () => {
  const request = normalizeWorldSessionRequest({ playerName: "  Manu  ", characterId: "talpitrippa", maxPlayers: 5, difficulty: "infame" });
  assert.deepEqual(request, { playerName: "Manu", characterId: "talpitrippa", maxPlayers: 5, difficulty: "infame" });
  assert.throws(() => normalizeWorldSessionRequest({ characterId: "not-a-sognatore" }), TypeError);
  assert.throws(() => normalizeWorldSessionRequest({ characterId: "talpitrippa", difficulty: "impossibile" }), TypeError);
});