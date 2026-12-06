import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_AUDIO_BIOMES, getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("every biome scene exposes bounded gains and independent mutable snapshots", () => {
  for (const biome of ADVENTURE_AUDIO_BIOMES) {
    const scene = getAdventureAudioScene(biome);
    assert.ok(scene.music);
    assert.ok(scene.ambience);
    assert.ok(Number.isFinite(scene.musicGain) && scene.musicGain >= 0 && scene.musicGain <= 1);
    assert.ok(Number.isFinite(scene.ambienceGain) && scene.ambienceGain >= 0 && scene.ambienceGain <= 1);
    scene.musicGain = -10;
    assert.notEqual(getAdventureAudioScene(biome).musicGain, -10);
  }
});