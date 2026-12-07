import test from "node:test";
import assert from "node:assert/strict";
import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";
test("unknown realtime event types leave the roster untouched", () => {
  const roster = [{ user_id: "p1", session_id: "room" }];
  const result = applyWorldPlayerChange(roster, { eventType: "TRUNCATE", new: { user_id: "p2", session_id: "room" } }, { sessionId: "room" });
  assert.equal(result, roster);
});