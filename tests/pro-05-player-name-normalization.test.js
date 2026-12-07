import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldPlayerName } from "../src/lib/adventureWorldSession.js";

test("player name normalization removes controls while preserving joined emoji", () => {
  assert.equal(normalizeWorldPlayerName(" Ａlice\u0000\u200B Bob "), "Alice Bob");
  assert.equal(normalizeWorldPlayerName("👨‍👩‍👧‍👦"), "👨‍👩‍👧‍👦");
});
