import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldPlayerName } from "../src/lib/adventureWorldSession.js";

test("player-name limit never splits a multi-code-point emoji grapheme", () => {
  const family = "👨‍👩‍👧‍👦";
  const result = normalizeWorldPlayerName(family.repeat(33));
  assert.equal(result, family.repeat(32));
  assert.equal(Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(result)).length, 32);
});

test("player names normalize compatibility forms and strip control characters", () => {
  assert.equal(normalizeWorldPlayerName("  Ａ\u0000lice  "), "Alice");
});