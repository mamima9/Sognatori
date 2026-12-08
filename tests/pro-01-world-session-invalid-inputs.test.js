import test from "node:test";
import assert from "node:assert/strict";
import { ROSTER } from "../src/lib/sognatoriData.js";
import { normalizeWorldSessionRequest, normalizeWorldPosition } from "../src/lib/adventureWorldSession.js";

test("session request normalization rejects invalid character, capacity and difficulty", () => {
  const characterId = ROSTER[0].id;
  assert.throws(() => normalizeWorldSessionRequest({ playerName: "\\u0000", characterId: "" }), /Scegli un Sognatore valido/);
  assert.throws(() => normalizeWorldSessionRequest({ playerName: "Player", characterId, maxPlayers: 99 }), /da 1 a 5 giocatori/);
  assert.throws(() => normalizeWorldSessionRequest({ playerName: "Player", characterId, difficulty: "impossible" }), /Difficoltà Avventura non valida/);
});

test("world position normalization rejects non-finite coordinates instead of returning them", () => {
  assert.throws(() => normalizeWorldPosition({ x: Number.NaN, y: Number.POSITIVE_INFINITY, z: -4 }), /coordinate numeriche finite/);
});
