import test from "node:test";
import assert from "node:assert/strict";
import { parse, replay, solve, step, morning, isOpen } from "../src/rules.js";
import { LEVELS } from "../src/levels.js";

test("적어 둔 답으로 실제로 집에 간다", () => {
  LEVELS.forEach((v, n) => { const L = parse(v.rows); assert.equal(replay(L, v.answer).at.at(-1), L.goal, `${n + 1}번째 판`); assert.equal(v.answer.length, v.people); assert.ok(v.answer.every((d) => d.length <= v.len)); });
});
test("사람이 하나라도 적으면 하루 안에 풀 수 없다", () => {
  LEVELS.forEach((v, n) => assert.equal(solve(parse(v.rows), v.people - 1, v.len), null, `${n + 1}번째 판`));
});
test("적어 둔 답보다 짧은 답은 없다", () => {
  LEVELS.forEach((v, n) => { const s = solve(parse(v.rows), v.people, v.len); assert.equal(s.t, v.answer.at(-1).length, `${n + 1}번째 판`); });
});
test("어제는 자리가 아니라 누른 방향을 되풀이한다", () => {
  const L = parse(["a.S.A.G"]); // 혼자면 문에 막히지만, 발판에 누가 있으면 같은 방향키로 지나간다
  assert.equal(replay(L, ["RRRRR"]).at[0], 3); assert.equal(replay(L, ["RRRRR", "LL"]).at[0], L.goal);
});
test("금 간 바닥은 모두 떠난 뒤에 무너지고, 붉은 문은 밟으면 닫힌다", () => {
  const L = parse(["So.G"]); let s = morning(L, 2);
  s = step(L, s, ["R", "W"]); s = step(L, s, ["R", "R"]); assert.equal(s.broken, 0); s = step(L, s, ["W", "R"]); assert.equal(s.broken, 1);
  const M = parse(["xSXG"]); assert.ok(isOpen(M, { at: [1] }, 2)); assert.ok(!isOpen(M, { at: [0] }, 2));
});
