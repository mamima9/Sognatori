import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldPlayerName } from "../src/lib/adventureWorldSession.js";

test("player names normalize compatibility characters and remove control bytes", () => {
  assert.equal(normalizeWorldPlayerName("  Ａlice\n\tBob\u0000  "), "Alice Bob");
});
test("player names remain bounded and empty names receive a safe fallback", () => {
  assert.equal(normalizeWorldPlayerName("x".repeat(80)).length, 32);
  assert.equal(normalizeWorldPlayerName("\u0000 \n"), "Player");
});
