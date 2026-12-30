import test from "node:test";
import assert from "node:assert/strict";
import { rowsOf, openDay, upTo, walk, endDay, back, turnBook } from "../src/diary.js";
import { LEVELS } from "../src/levels.js";
import { parse, replay, turnKeys } from "../src/rules.js";
const book = (days, today = "", tail = "", after = []) => ({ days, today, tail, after });

test("되감아도 적어 둔 걸음은 남고, 같은 길을 걸으면 이어지고, 다르게 걸으면 지워진다", () => {
  let b = upTo(openDay(book([], "RRDD"), 0), 1); assert.deepEqual(b, book([], "R", "RDD")); b = walk(b, "R"); assert.deepEqual(b, book([], "RR", "DD")); assert.deepEqual(walk(b, "L"), book([], "RRL"));
});
test("지난날을 고쳐 써도 뒷날은 누른 방향 그대로 남는다", () => {
  let b = upTo(openDay(book(["LL", "UU"], "RD"), 0), 1); assert.deepEqual(b, book([], "L", "L", ["UU", "RD"])); assert.deepEqual(rowsOf(b), ["LL", "UU", "RD"]);
  b = endDay(walk(b, "D")); assert.deepEqual(b, book(["LD", "UU"], "", "RD"));
});
test("앞날이 비어 있으면 뒷날로 갈 수 없고, 빈 뒷날은 버린다", () => { assert.equal(openDay(book([], "", "", ["UU"]), 1), null); assert.equal(openDay(book(["L"], "R"), 2), null); assert.deepEqual(openDay(book(["L"]), 0).after, []); });
test("무르기는 하루 앞까지 거슬러 가고, 무른 걸음을 잃지 않는다", () => {
  let b = book(["LL"], "R"); b = back(b); assert.deepEqual(b, book(["LL"], "", "R")); b = back(b); assert.deepEqual(b, book([], "LL", "", ["R"])); b = back(b); assert.deepEqual(rowsOf(b), ["LL", "R"]); assert.equal(back(book([])), null);
});
test("화면을 돌리면 적어 둔 걸음도 함께 돈다", () => { const b = book(["RD"], "L", "U", ["DW"]); assert.deepEqual(turnBook(b, turnKeys), book(["DR"], "U", "L", ["RW"])); assert.deepEqual(turnBook(turnBook(b, turnKeys), turnKeys), b); });
test("날을 고쳐 써서 얻는 판은 처음부터 다시 걸어도 얻을 수 있다. 하루 걸음과 사람 수를 넘지 않는다", () => {
  let n = 7; const rnd = (k) => (n = (n * 16807) % 2147483647) % k;
  for (const v of LEVELS) for (let r = 0; r < 12; r++) {
    let b = book([]); const L = parse(v.rows);
    for (let i = 0; i < 90; i++) { const q = rnd(10); if (q < 6) { if (b.today.length < v.len) b = walk(b, "RLUDW"[rnd(5)]); } else if (q === 6) { if (b.today && b.days.length < v.people - 1) b = endDay(b); } else if (q === 7) b = back(b) ?? b; else { const o = openDay(b, rnd(v.people)); if (o) b = upTo(o, rnd(o.line.length + 1)); }
      const rows = rowsOf(b); assert.ok(rows.length <= v.people && rows.every((d) => d.length <= v.len) && b.days.every(Boolean)); }
    let c = book([]); for (const [i, d] of [...b.days, b.today].entries()) { for (const k of d) c = walk(c, k); if (i < b.days.length) c = endDay(c); } assert.deepEqual(replay(L, [...c.days, c.today]), replay(L, [...b.days, b.today]));
  }
});
