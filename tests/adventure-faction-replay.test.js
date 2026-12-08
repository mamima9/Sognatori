import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const campaign = readFileSync(new URL("../src/components/game/AdventureCampaign.jsx", import.meta.url), "utf8");

test("completed faction trust trials remain replayable without resetting trust rewards", () => {
  assert.match(campaign, /const alreadyDefeated = encounter\.dungeonBossId \? Boolean\(encounter\.alreadyDefeated\) : false/);
  assert.match(campaign, /setPhase\(alreadyDefeated \? "completed" : "traveler"\)/);
  assert.match(campaign, /if \(encounter\.dungeonBossId && alreadyDefeated/);
  assert.match(campaign, /const alreadyDefeated = \(save\.conqueredLeaders \|\| \[\]\)\.includes\(encounter\.id\)/);
  assert.match(campaign, /if \(!alreadyDefeated\) onLeaderDefeated\?\.\(encounter\.id\)/);
  assert.match(campaign, /setPhase\(!alreadyDefeated && completedCount >= 12 \? "campaignWon" : "rewardDone"\)/);
});
