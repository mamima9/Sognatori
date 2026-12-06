import test from "node:test";
import assert from "node:assert/strict";
import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";

test("an explicitly empty session filter rejects rows from named sessions", () => {
  const current = [{ user_id: "keep", session_id: "" }];
  const foreignDelete = {
    eventType: "DELETE",
    old: { user_id: "keep", session_id: "another-session" },
  };
  assert.deepEqual(applyWorldPlayerChange(current, foreignDelete, { sessionId: "" }), current);
});
