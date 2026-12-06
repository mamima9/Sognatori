import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldSessionRequest } from "../src/lib/adventureWorldSession.js";

test("session creation rejects invalid roster ids before returning a request", () => {
  assert.throws(() => normalizeWorldSessionRequest({ characterId: "not-a-sognatore" }), TypeError);
});

test("session creation enforces player capacity and supported difficulty", () => {
  assert.throws(() => normalizeWorldSessionRequest({ characterId: "talpitrippa", maxPlayers: 0 }), RangeError);
  assert.throws(() => normalizeWorldSessionRequest({ characterId: "talpitrippa", maxPlayers: 6 }), RangeError);
  assert.throws(() => normalizeWorldSessionRequest({ characterId: "talpitrippa", difficulty: "impossibile" }), TypeError);
});