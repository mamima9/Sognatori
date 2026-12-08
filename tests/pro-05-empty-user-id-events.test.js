import test from "node:test";
import assert from "node:assert/strict";
import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";

test("realtime events with an empty user id cannot alter the roster", () => {
  const players = [{ user_id: "member-1", session_id: "room-1" }];
  const result = applyWorldPlayerChange(players, { eventType: "DELETE", old: { user_id: "", session_id: "room-1" } }, { sessionId: "room-1" });
  assert.equal(result, players);
});
