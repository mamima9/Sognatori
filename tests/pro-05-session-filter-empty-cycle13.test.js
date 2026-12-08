import test from "node:test";
import assert from "node:assert/strict";
import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";

test("an explicitly empty session filter rejects rows from named sessions", () => {
  const current = [{ user_id: "player-1", session_id: "session-a" }];
  const result = applyWorldPlayerChange(current, {
    eventType: "INSERT",
    new: { user_id: "player-2", session_id: "session-b" },
  }, { sessionId: "" });
  assert.deepEqual(result, current);
});