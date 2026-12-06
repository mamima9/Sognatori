import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldPlayerName } from "../src/lib/adventureWorldSession.js";

test("player-name length limit never splits a Unicode code point", () => {
  const name = normalizeWorldPlayerName("😀".repeat(33));
  assert.equal(Array.from(name).length, 32);
  assert.equal(name, "😀".repeat(32));
  assert.doesNotMatch(name, /\uD800-\uDBFF$/u);
});
