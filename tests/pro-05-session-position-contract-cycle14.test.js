import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldPosition, toRemoteWorldPlayers } from "../src/lib/adventureWorldSession.js";

test("world positions reject non-finite coordinates and normalize yaw", () => {
  assert.throws(() => normalizeWorldPosition({x:1,y:0,z:NaN}), /coordinate numeriche finite/);
  const position = normalizeWorldPosition({x:12000,y:-4,z:-12000,yaw:Math.PI*3});
  assert.deepEqual(position, {x:10000,y:0,z:-10000,yaw:-Math.PI});
});

test("remote roster excludes self, stale rows and unknown character IDs", () => {
  const now = Date.parse("2026-12-07T01:00:00Z");
  const rows = [
    {user_id:"self",character_id:"talpitrippa",last_seen:new Date(now).toISOString(),position:{x:0,z:0}},
    {user_id:"stale",character_id:"talpitrippa",last_seen:new Date(now-120000).toISOString(),position:{x:0,z:0}},
    {user_id:"bad",character_id:"not-in-roster",last_seen:new Date(now).toISOString(),position:{x:0,z:0}}
  ];
  assert.deepEqual(toRemoteWorldPlayers(rows,{selfId:"self",now}), []);
});