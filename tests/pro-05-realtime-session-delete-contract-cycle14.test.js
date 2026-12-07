import test from "node:test";
import assert from "node:assert/strict";
import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";

test("a realtime delete from another session cannot remove a local roster member", () => {
  const players = [{ user_id: "member-1", session_id: "session-a", character_id: "talpitrippa" }];
  const next = applyWorldPlayerChange(players, {
    eventType: "DELETE",
    old: { user_id: "member-1", session_id: "session-b" },
  }, { sessionId: "session-a" });
  assert.deepEqual(next, players);
  assert.notEqual(next, players);
});

test("a delete scoped to the active session removes only its matching member", () => {
  const players = [
    { user_id: "member-1", session_id: "session-a" },
    { user_id: "member-2", session_id: "session-a" },
  ];
  const next = applyWorldPlayerChange(players, {
    eventType: "DELETE", old: { user_id: "member-1", session_id: "session-a" },
  }, { sessionId: "session-a" });
  assert.deepEqual(next.map((player) => player.user_id), ["member-2"]);
});