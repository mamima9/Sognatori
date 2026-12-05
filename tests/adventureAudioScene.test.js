import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";
test("each adventure biome has its own music and ambience identity",()=>{const biomes=["forest","lava","circuit","cloud","prairie","sun","candy","ocean","mountain","arcane","crystal","desert","coffee"];const scenes=biomes.map(getAdventureAudioScene);assert.equal(new Set(scenes.map(s=>s.music)).size,biomes.length);assert.equal(new Set(scenes.map(s=>s.ambience)).size,biomes.length);for(const s of scenes){assert.ok(s.musicGain>0&&s.musicGain<=1);assert.ok(s.ambienceGain>=0&&s.ambienceGain<=1);}});
test("unknown biome safely falls back to forest atmosphere",()=>{assert.deepEqual(getAdventureAudioScene("unknown"),getAdventureAudioScene("forest"));});