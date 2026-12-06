import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";
test("supported biomes return bounded independent audio gains",()=>{for(const b of ["forest","lava","circuit","cloud","prairie","sun","candy","ocean","mountain","arcane","crystal","desert","coffee"]){const s=getAdventureAudioScene(b);assert.ok(s.music);assert.ok(s.ambience);assert.ok(s.musicGain>=0&&s.musicGain<=1);assert.ok(s.ambienceGain>=0&&s.ambienceGain<=1);}});
test("fallback scene results cannot mutate the shared catalog",()=>{const s=getAdventureAudioScene("not-a-biome");s.musicGain=0;assert.equal(getAdventureAudioScene("not-a-biome").musicGain,0.72);});
