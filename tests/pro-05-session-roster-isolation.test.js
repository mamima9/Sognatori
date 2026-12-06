import test from "node:test";
import assert from "node:assert/strict";
import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";

test("session-scoped DELETE events cannot remove another session member", () => {
  const current = [{ user_id: "u1", session_id: "session-a" }];
  const next = applyWorldPlayerChange(current, {
    eventType: "DELETE",
    old: { user_id: "u1", session_id: "session-b" },
  }, { sessionId: "session-a" });
  assert.deepEqual(next, current);
});

test("equal join timestamps have deterministic user-id ordering", () => {
  const next = applyWorldPlayerChange([{ user_id: "z", joined_at: "2026-01-01" }], {
    eventType: "INSERT",
    new: { user_id: "a", session_id: "s", joined_at: "2026-01-01" },
  });
  assert.deepEqual(next.map((row) => row.user_id), ["a", "z"]);
});
