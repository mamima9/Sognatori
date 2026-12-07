import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_AUDIO_BIOMES, getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("every supported biome returns a frozen scene with bounded gain controls", () => {
  assert.equal(ADVENTURE_AUDIO_BIOMES.length, 13);
  for (const biome of ADVENTURE_AUDIO_BIOMES) {
    const scene = getAdventureAudioScene(biome);
    assert.ok(Object.isFrozen(scene));
    assert.ok(scene.music && scene.ambience);
    assert.ok(Number.isFinite(scene.musicGain) && scene.musicGain >= 0 && scene.musicGain <= 1);
    assert.ok(Number.isFinite(scene.ambienceGain) && scene.ambienceGain >= 0 && scene.ambienceGain <= 1);
  }
});

test("unknown biome falls back to forest without sharing mutable state", () => {
  assert.deepEqual(getAdventureAudioScene("__unknown__"), getAdventureAudioScene("forest"));
  assert.notEqual(getAdventureAudioScene("__unknown__"), getAdventureAudioScene("forest"));
});