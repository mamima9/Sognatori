import test from "node:test";
import assert from "node:assert/strict";
import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";

test("players with equal join timestamps are ordered by stable user ID", () => {
  const rows = [
    { user_id: "z-player", session_id: "room-a", joined_at: "2026-12-07T10:00:00Z" },
    { user_id: "a-player", session_id: "room-a", joined_at: "2026-12-07T10:00:00Z" },
  ];
  const result = applyWorldPlayerChange([], { eventType: "INSERT", new: rows[0] }, { sessionId: "room-a" });
  const ordered = applyWorldPlayerChange(result, { eventType: "INSERT", new: rows[1] }, { sessionId: "room-a" });
  assert.deepEqual(ordered.map(player => player.user_id), ["a-player", "z-player"]);
});