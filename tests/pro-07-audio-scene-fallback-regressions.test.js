import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("unknown biome uses a safe forest fallback without exposing shared mutable state", () => {
  const fallback = getAdventureAudioScene("__unknown__");
  const forest = getAdventureAudioScene("forest");
  assert.deepEqual(fallback, forest);
  assert.ok(Object.isFrozen(fallback));
  assert.ok(fallback.music && fallback.ambience);
  assert.ok(fallback.musicGain >= 0 && fallback.musicGain <= 1);
  assert.ok(fallback.ambienceGain >= 0 && fallback.ambienceGain <= 1);
  assert.notEqual(fallback, getAdventureAudioScene("forest"));
});
