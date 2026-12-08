import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";
test("biome audio lookup accepts case and surrounding whitespace",()=>{assert.deepEqual(getAdventureAudioScene("  FOREST "),getAdventureAudioScene("forest"));});
