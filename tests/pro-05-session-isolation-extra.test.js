import test from "node:test";
import assert from "node:assert/strict";
import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";

test("foreign session realtime events leave the current roster untouched", () => {
  const roster = [{ user_id: "u1", session_id: "session-a" }];
  const result = applyWorldPlayerChange(roster, { eventType: "INSERT", new: { user_id: "u2", session_id: "session-b" } }, { sessionId: "session-a" });
  assert.equal(result, roster);
  assert.deepEqual(result, [{ user_id: "u1", session_id: "session-a" }]);
});
