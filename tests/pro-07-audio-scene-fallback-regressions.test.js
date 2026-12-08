import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("unknown biome fallback is an isolated mutable copy of the forest defaults", () => {
  const fallback = getAdventureAudioScene("__unknown__");
  const forest = getAdventureAudioScene("forest");
  assert.deepEqual(fallback, forest);
  assert.equal(Object.isFrozen(fallback), false);
  fallback.musicGain = 0;
  assert.equal(getAdventureAudioScene("forest").musicGain, 0.72);
});
