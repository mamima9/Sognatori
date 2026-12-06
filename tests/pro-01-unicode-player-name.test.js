import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldPlayerName } from "../src/lib/adventureWorldSession.js";

test("player-name length limit never splits a Unicode code point", () => {
  const name = normalizeWorldPlayerName("😀".repeat(33));
  assert.equal(Array.from(name).length, 32);
  assert.equal(name, "😀".repeat(32));
});

test("player-name length limit never splits a joined emoji grapheme", () => {
  const family = "👨‍👩‍👧‍👦";
  const name = normalizeWorldPlayerName(family.repeat(33));
  assert.equal(name, family.repeat(32));
});
