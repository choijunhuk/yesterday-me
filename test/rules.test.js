import test from "node:test";
import assert from "node:assert/strict";
import { parse, replay, solve, step, morning, isOpen, turnRows, turnKeys, canArrive } from "../src/rules.js";
import { enqueue, dayFull, turnQueue } from "../src/queue.js";
import { describe, announce } from "../src/describe.js";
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
test("어제를 그대로 두고 오늘 집에 갈 수 있는지 안다", () => {
  const v = LEVELS[0], L = P(v); assert.ok(canArrive(L, ["R"], v.len)); assert.ok(!canArrive(L, ["RR"], v.len)); assert.ok(!canArrive(L, ["RRRRRR"], v.len)); assert.ok(!canArrive(L, [], v.len));
  for (const q of LEVELS) { const M = P(q); assert.ok(canArrive(M, q.answer.slice(0, -1), q.len), name(q)); assert.ok(!canArrive(M, q.answer.slice(0, -1), q.answer.at(-1).length - 1), name(q)); }
});
test("빠르게 누른 방향은 순서대로 모두 남는다", () => {
  let q = []; for (const c of "RUR") q = enqueue(q, c); q = enqueue(q, "E"); q = enqueue(q, "L"); assert.equal(q.join(""), "RUREL");
  assert.deepEqual(enqueue(["R"], "R", true), ["R"]); assert.deepEqual(enqueue([], "R", true), ["R"]); // 누르고 있던 키는 쌓이지 않는다
  assert.deepEqual(dayFull(["R", "U"]), []); assert.deepEqual(dayFull(["R", "E", "U"]), ["E", "U"]); assert.deepEqual(turnQueue(["R", "E", "U"]), ["D", "E", "L"]);
});
test("판과 걸음을 글로 옮긴다", () => {
  const L = parse(["a.S.A.G"]), days = ["LL"]; let s = morning(L, 2); assert.match(describe(L, s, days, 10), /1줄: 1칸 동그라미 발판, 2칸 바닥, 3칸 출발점, 4칸 바닥, 5칸 동그라미 문 닫힘, 6칸 바닥, 7칸 집\. 나는 1줄 3칸\. 남은 걸음 10\. 어제 1은 1줄 3칸\. 누른 방향은 왼쪽 2번\./);
  let n = step(L, s, ["L", "R"]); assert.equal(announce(L, s, n, "R", 9), "오른쪽, 1줄 4칸. 어제 1, 1줄 2칸. 남은 걸음 9."); s = n; n = step(L, s, ["L", "R"]); assert.equal(announce(L, s, n, "R", 8), "오른쪽 막힘, 1줄 4칸. 동그라미 문 열림. 어제 1, 1줄 1칸. 남은 걸음 8.");
  for (const v of LEVELS) { const M = P(v), t = describe(M, morning(M, v.people), v.answer.slice(0, -1), v.len); assert.doesNotMatch(t, /undefined/); assert.ok(t.length < 1500, `${name(v)} ${t.length}`); }
});
