import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_AUDIO_BIOMES, getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("audio scene lookup returns isolated settings for all supported biomes", () => {
  assert.equal(ADVENTURE_AUDIO_BIOMES.length, 13);
  const scene = getAdventureAudioScene("forest");
  scene.musicGain = 0;
  assert.equal(getAdventureAudioScene("forest").musicGain, 0.72);
  for (const biome of ADVENTURE_AUDIO_BIOMES) {
    const value = getAdventureAudioScene(biome);
    assert.ok(value.music);
    assert.ok(value.ambience);
    assert.ok(value.musicGain >= 0 && value.musicGain <= 1);
    assert.ok(value.ambienceGain >= 0 && value.ambienceGain <= 1);
  }
});