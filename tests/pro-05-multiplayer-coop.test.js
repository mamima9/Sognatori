import test from "node:test"; import assert from "node:assert/strict"; import { toRemoteWorldPlayers } from "../src/lib/adventureWorldSession.js";
test("remote players with implausibly future timestamps are ignored",()=>{const now=Date.parse("2026-12-05T18:00:00Z");const rows=[{user_id:"future",player_name:"Future",character_id:"talpitrippa",position:{x:0,z:0},last_seen:new Date(now+60000).toISOString()}];assert.deepEqual(toRemoteWorldPlayers(rows,{now}),[]);});

import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";
test("realtime DELETE events from another room cannot remove a local player",()=>{const players=[{user_id:"u1",session_id:"room-a"},{user_id:"u2",session_id:"room-a"}];assert.deepEqual(applyWorldPlayerChange(players,{eventType:"DELETE",old:{user_id:"u1",session_id:"room-b"}},{sessionId:"room-a"}),players);});
