import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldPlayerName } from "../src/lib/adventureWorldSession.js";

test("player name limit never splits a composed emoji grapheme", () => {
  const family = "👨‍👩‍👧‍👦";
  const result = normalizeWorldPlayerName(family.repeat(33));
  const segments = Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(result));
  assert.equal(segments.length, 32);
  assert.equal(result, family.repeat(32));
});

test("player names remove controls while preserving emoji joiners", () => {
  assert.equal(normalizeWorldPlayerName("Manu\u0000\u200BTest"), "ManuTest");
  assert.equal(normalizeWorldPlayerName("👨‍👩‍👧‍👦"), "👨‍👩‍👧‍👦");
});