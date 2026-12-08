import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_AUDIO_BIOMES, getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("every supported biome returns an isolated mutable scene with bounded gain controls", () => {
  assert.equal(ADVENTURE_AUDIO_BIOMES.length, 13);
  for (const biome of ADVENTURE_AUDIO_BIOMES) {
    const scene = getAdventureAudioScene(biome);
    assert.equal(Object.isFrozen(scene), false);
    assert.ok(scene.music && scene.ambience);
    assert.ok(Number.isFinite(scene.musicGain) && scene.musicGain >= 0 && scene.musicGain <= 1);
    assert.ok(Number.isFinite(scene.ambienceGain) && scene.ambienceGain >= 0 && scene.ambienceGain <= 1);
    scene.musicGain = 0;
    assert.notEqual(getAdventureAudioScene(biome).musicGain, 0);
  }
});
