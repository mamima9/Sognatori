import test from "node:test";
import assert from "node:assert/strict";
import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";

test("equal joined_at timestamps are ordered by stable user id", () => {
  const rows = [
    { user_id: "z-player", session_id: "session-a", joined_at: "2026-12-06T10:00:00Z" },
    { user_id: "a-player", session_id: "session-a", joined_at: "2026-12-06T10:00:00Z" },
  ];
  const result = applyWorldPlayerChange([], {
    eventType: "INSERT",
    new: rows[0],
  }, { sessionId: "session-a" });
  const completed = applyWorldPlayerChange(result, {
    eventType: "INSERT",
    new: rows[1],
  }, { sessionId: "session-a" });
  assert.deepEqual(completed.map((player) => player.user_id), ["a-player", "z-player"]);
});

test("an explicitly empty session filter fails closed", () => {
  const current = [{ user_id: "existing", session_id: "session-a" }];
  const result = applyWorldPlayerChange(current, {
    eventType: "INSERT",
    new: { user_id: "foreign", session_id: "session-b" },
  }, { sessionId: "" });
  assert.deepEqual(result, current);
});
