// 하루 줄. 화면을 모른다. days 지난날, today 오늘 걸은 만큼, tail 오늘 적혀 있지만 아직 걷지 않은 걸음, after 고쳐 쓰는 날 뒤에 남겨 둔 날들
export const rowsOf = ({ days, today, tail, after }) => [...days, today + tail, ...after];
/** n번째 날을 펼친다. 앞날이 비어 있으면 갈 수 없다. line은 그날 적힌 걸음 전부 */
export function openDay(book, n) {
  const rows = rowsOf(book); if (n < 0 || n >= rows.length || rows.slice(0, n).some((r) => !r)) return null;
  const after = rows.slice(n + 1); while (after.at(-1) === "") after.pop(); return { days: rows.slice(0, n), line: rows[n], after };
}
/** 펼친 날을 t걸음까지 걸은 것으로 둔다. 나머지는 지우지 않고 앞에 남긴다 */
export const upTo = ({ days, line, after }, t) => ({ days, today: line.slice(0, t), tail: line.slice(t), after });
/** 한 걸음. 적힌 대로 걸으면 뒤가 남고, 다르게 걸으면 그날의 남은 걸음은 지워진다. 뒷날들은 그대로다 */
export const walk = (book, key) => ({ ...book, today: book.today + key, tail: book.tail[0] === key ? book.tail.slice(1) : "" });
/** 하루를 끝낸다. 남겨 둔 날이 있으면 이어 붙이고, 마지막 날은 걸음을 적어 둔 채 아침에 선다 */
export function endDay({ days, today, after }) {
  const next = [...days, today], rest = [...after]; while (rest.length > 1 && rest[0]) next.push(rest.shift()); return { days: next, today: "", tail: rest.shift() ?? "", after: rest };
}
/** 한 걸음 무른다. 무른 걸음은 앞에 남는다. 아침이면 지난밤으로 돌아간다 */
export function back(book) {
  if (book.today) return { ...book, today: book.today.slice(0, -1), tail: book.today.at(-1) + book.tail }; if (!book.days.length) return null;
  const after = book.tail || book.after.length ? [book.tail, ...book.after] : []; return { days: book.days.slice(0, -1), today: book.days.at(-1), tail: "", after };
}
export const turnBook = (book, turn) => ({ days: book.days.map(turn), today: turn(book.today), tail: turn(book.tail), after: book.after.map(turn) });
