import test from "node:test";
import assert from "node:assert/strict";
import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";

test("realtime DELETE from a different session cannot evict a same-user local row", () => {
  const local = { user_id: "same-user", session_id: "local" };
  const result = applyWorldPlayerChange([local], { eventType:"DELETE", old:{user_id:"same-user",session_id:"remote"} }, {sessionId:"local"});
  assert.deepEqual(result, [local]);
});

test("session filter is fail-closed when explicitly empty", () => {
  const current = [{user_id:"u1",session_id:""}];
  const result = applyWorldPlayerChange(current, {eventType:"INSERT",new:{user_id:"u2",session_id:"other"}}, {sessionId:""});
  assert.deepEqual(result,current);
});