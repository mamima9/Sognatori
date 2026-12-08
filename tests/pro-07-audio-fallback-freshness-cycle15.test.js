import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("fallback scene snapshots are mutable independent copies", () => {
  const first = getAdventureAudioScene("missing-biome");
  const second = getAdventureAudioScene("missing-biome");
  assert.equal(Object.isFrozen(first), false);
  assert.notEqual(first, second);
  first.musicGain = 0;
  assert.equal(second.musicGain, 0.72);
});
