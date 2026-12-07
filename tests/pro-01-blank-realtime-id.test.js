import test from "node:test";
import assert from "node:assert/strict";
import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";
test("blank realtime user IDs cannot insert phantom roster entries", () => {
  const current = [{ user_id: "player-1", session_id: "room-1" }];
  const next = applyWorldPlayerChange(current, { eventType: "INSERT", new: { user_id: "   ", session_id: "room-1" } }, { sessionId: "room-1" });
  assert.deepEqual(next, current);
});