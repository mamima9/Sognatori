import test from "node:test";
import assert from "node:assert/strict";
import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";

test("explicit empty session filter rejects rows from a named session", () => {
  const current = [{ user_id: "kept", session_id: "" }];
  const result = applyWorldPlayerChange(current, {
    eventType: "INSERT",
    new: { user_id: "foreign", session_id: "session-a", joined_at: "2026-12-06T10:00:00Z" },
  }, { sessionId: "" });
  assert.deepEqual(result, current);
});

test("equal join timestamps use user id as a deterministic roster tie-break", () => {
  const rows = [
    { user_id: "zeta", session_id: "s", joined_at: "2026-12-06T10:00:00Z" },
    { user_id: "alpha", session_id: "s", joined_at: "2026-12-06T10:00:00Z" },
  ];
  const result = applyWorldPlayerChange([], { eventType: "INSERT", new: rows[0] }, { sessionId: "s" });
  const sorted = applyWorldPlayerChange(result, { eventType: "INSERT", new: rows[1] }, { sessionId: "s" });
  assert.deepEqual(sorted.map((row) => row.user_id), ["alpha", "zeta"]);
});