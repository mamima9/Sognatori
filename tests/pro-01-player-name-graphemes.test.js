import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldPlayerName } from "../src/lib/adventureWorldSession.js";

test("player names are capped at 32 grapheme clusters without splitting emoji", () => {
  const family = "👨‍👩‍👧‍👦";
  const result = normalizeWorldPlayerName(family.repeat(33));
  const parts = Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(result));
  assert.equal(parts.length, 32);
  assert.equal(result, family.repeat(32));
});

test("control and formatting characters are removed before truncation", () => {
  assert.equal(normalizeWorldPlayerName("Manu\\u0000\\u200BTest"), "ManuTest");
});
