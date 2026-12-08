import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldPlayerName } from "../src/lib/adventureWorldSession.js";

test("remote player names retain composed emoji and stay within the grapheme limit", () => {
  const family = "👨‍👩‍👧‍👦";
  const normalized = normalizeWorldPlayerName(family.repeat(40));
  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  assert.equal([...segmenter.segment(normalized)].length, 32);
  assert.ok(normalized.includes("‍"));
  assert.equal(normalizeWorldPlayerName("  Manu\n\tLari  "), "Manu Lari");
});
