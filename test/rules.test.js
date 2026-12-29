import test from "node:test";
import assert from "node:assert/strict";
import { parse, replay, solve, step, morning, isOpen, turnRows, turnKeys } from "../src/rules.js";
import { LEVELS, CHAPTERS, OLD } from "../src/levels.js";
const P = (v) => parse(v.rows), name = (v) => `${v.id} 판`;

test("적어 둔 답으로 실제로 집에 간다", () => {
  for (const v of LEVELS) { const L = P(v); assert.equal(replay(L, v.answer).at.at(-1), L.goal, name(v)); assert.equal(v.answer.length, v.people); assert.ok(v.answer.every((d) => d.length && d.length <= v.len), name(v)); }
});
test("사람이 하나라도 적으면 하루 안에 풀 수 없다", () => { for (const v of LEVELS) assert.equal(solve(P(v), v.people - 1, v.len), null, name(v)); });
test("적어 둔 답보다 짧은 답은 없다", () => { for (const v of LEVELS) assert.equal(solve(P(v), v.people, v.len).t, v.answer.at(-1).length, name(v)); });
test("새로 넣은 판은 문, 금 간 바닥, 한쪽 길이 하나하나 쓸모 있다", () => {
  for (const v of LEVELS.filter((q) => !OLD.includes(q.id))) {
    const L = P(v), t = v.answer.at(-1).length, swap = (i, c) => { const cells = L.cells.slice(0, i) + c + L.cells.slice(i + 1); return parse(Array.from({ length: L.h }, (_, y) => cells.slice(y * L.w, (y + 1) * L.w))); };
    [...L.cells].forEach((c, i) => { if (!/[ABCXTYo<>^v]/.test(c)) return; assert.equal(solve(swap(i, "#"), v.people, t), null, `${name(v)}의 ${c}를 막아도 풀린다`); const M = swap(i, "."); assert.ok(solve(M, v.people, t)?.t !== t || solve(M, v.people - 1, v.len), `${name(v)}의 ${c}가 없어도 똑같다`); });
  }
});
test("판의 이름은 겹치지 않고, 예전 기록을 옮길 이름이 모두 있다", () => { const ids = LEVELS.map((v) => v.id); assert.equal(new Set(ids).size, ids.length); assert.ok(OLD.every((id) => ids.includes(id))); assert.equal(CHAPTERS.reduce((n, c) => n + c.levels.length, 0), 24); });
test("모든 판은 가로세로를 바꿔도 같은 판이다", () => {
  for (const v of LEVELS) { const T = parse(turnRows(v.rows)); assert.deepEqual(turnRows(turnRows(v.rows)), v.rows); assert.equal(turnKeys(turnKeys("RLUDW")), "RLUDW"); assert.equal(replay(T, v.answer.map(turnKeys)).at.at(-1), T.goal, name(v)); }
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
test("스위치는 비어 있다가 밟힐 때만 바뀌고, 떠나도 그대로다", () => {
  const L = parse(["StTYG"]); let s = morning(L, 2); assert.ok(!isOpen(L, s, 2)); assert.ok(isOpen(L, s, 3));
  s = step(L, s, ["R", "W"]); assert.equal(s.flip, 1); assert.ok(isOpen(L, s, 2)); assert.ok(!isOpen(L, s, 3)); // 밟으면 T가 열리고 Y가 닫힌다
  s = step(L, s, ["W", "R"]); assert.equal(s.flip, 1); // 누가 서 있는 스위치를 또 밟아도 그대로
  s = step(L, s, ["L", "L"]); assert.equal(s.flip, 1); s = step(L, s, ["R", "R"]); assert.equal(s.flip, 0); // 둘이 함께 밟으면 한 번
});
test("한쪽 길은 화살표 방향으로만 들어선다", () => {
  const L = parse(["S>.", ".^.", "..G"]); assert.equal(replay(L, ["R"]).at[0], 1); assert.equal(replay(L, ["RRL"]).at[0], 2); assert.equal(replay(L, ["RD"]).at[0], 1); assert.equal(replay(L, ["DDRU"]).at[0], 4); assert.equal(replay(L, ["DR"]).at[0], 3);
});
