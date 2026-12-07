import test from "node:test";
import assert from "node:assert/strict";
import { toRemoteWorldPlayers } from "../src/lib/adventureWorldSession.js";

test("remote roster uses a bounded freshness window when timing options are invalid", () => {
  const rows = [{ user_id: "peer", character_id: "talpitrippa", player_name: "Peer", last_seen: new Date(1_000).toISOString(), position: { x: 0, z: 0 } }];
  assert.equal(toRemoteWorldPlayers(rows, { now: 1_000, staleAfterMs: Number.NaN }).length, 1);
  assert.equal(toRemoteWorldPlayers(rows, { now: 1_000, staleAfterMs: -1 }).length, 1);
  assert.equal(toRemoteWorldPlayers(rows, { now: 1_000, staleAfterMs: 0 }).length, 0);
});
