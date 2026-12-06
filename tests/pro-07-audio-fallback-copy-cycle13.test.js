import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_AUDIO_BIOMES, getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("audio scene fallback is isolated and every configured biome resolves", () => {
  assert.equal(ADVENTURE_AUDIO_BIOMES.length, 13);
  const first = getAdventureAudioScene("unknown-biome");
  first.musicGain = 0;
  assert.notEqual(getAdventureAudioScene("unknown-biome").musicGain, 0);
  for (const biome of ADVENTURE_AUDIO_BIOMES) assert.ok(getAdventureAudioScene(biome).music);
});