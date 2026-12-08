import test from "node:test";
import assert from "node:assert/strict";
import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";

test("DELETE event from another session cannot remove a local member", () => {
  const member = { user_id: "same-user", session_id: "session-a" };
  const result = applyWorldPlayerChange([member], {
    eventType: "DELETE",
    old: { user_id: "same-user", session_id: "session-b" },
  }, { sessionId: "session-a" });
  assert.deepEqual(result, [member]);
});