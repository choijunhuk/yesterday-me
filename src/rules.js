// 어제의 나: 규칙만 담은 파일. 화면을 모른다.
// 모두가 같은 아침, 같은 자리에서 출발한다. 어제의 나는 발자국이 아니라 '누른 방향'을 그대로 되풀이한다.
//   #  벽      .  바닥     S  시작    G  집
//   a b c    발판      A B C  같은 글자의 발판을 누가 밟고 있는 동안만 열리는 문
//   x        발판      X      평소에 열려 있다가 x를 밟으면 닫히는 문
//   t        스위치    T Y    빈 스위치를 누가 밟을 때마다 뒤바뀌는 문. T는 닫힌 채로, Y는 열린 채로 시작한다
//   > < ^ v  한쪽 길. 화살표 방향으로만 들어설 수 있다
//   o        금 간 바닥. 밟았다가 떠나면 무너진다
export const DIRS = { R: [1, 0], L: [-1, 0], D: [0, 1], U: [0, -1], W: [0, 0] };
const WAY = { ">": "R", "<": "L", "^": "U", v: "D" };

export function parse(rows) {
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length, cells = rows.map((r) => r.padEnd(w, "#")).join("");
  return { w, h, cells, start: cells.indexOf("S"), goal: cells.indexOf("G"), switch: cells.indexOf("t"), cracks: [...cells].flatMap((c, i) => (c === "o" ? [i] : [])) };
}
export const morning = (level, people = 1) => ({ at: Array(people).fill(level.start), broken: 0, flip: 0 });

/** 지금 열려 있는 문인가. 문이 아니면 참 */
export function isOpen(level, s, cell) {
  const c = level.cells[cell];
  if (c === "T") return !!s.flip;
  if (c === "Y") return !s.flip;
  if (!/[ABCX]/.test(c)) return true;
  const pressed = s.at.some((p) => level.cells[p] === c.toLowerCase());
  return c === "X" ? !pressed : pressed;
}
export function target(level, s, from, key) {
  const [dx, dy] = DIRS[key] ?? DIRS.W, x = from % level.w + dx, y = Math.floor(from / level.w) + dy;
  if (x < 0 || y < 0 || x >= level.w || y >= level.h) return from;
  const to = y * level.w + x, c = level.cells[to];
  if (c === "#" || !isOpen(level, s, to)) return from;
  if (to !== from && WAY[c] && WAY[c] !== key) return from;
  if (c === "o" && s.broken >> level.cracks.indexOf(to) & 1) return from;
  return to;
}
/** 모두가 동시에 한 걸음. 문은 걸음을 떼기 전의 발판을 보고 정한다 */
export function step(level, s, keys) {
  const at = s.at.map((p, i) => target(level, s, p, keys[i])); let broken = s.broken;
  s.at.forEach((p, i) => { if (at[i] !== p && level.cells[p] === "o" && !at.includes(p)) broken |= 1 << level.cracks.indexOf(p); });
  const flip = level.switch >= 0 && at.includes(level.switch) && !s.at.includes(level.switch) ? s.flip ^ 1 : s.flip;
  return { at, broken, flip };
}
/** days: 어제들과 오늘 누른 키. t걸음 뒤의 모습. 마지막이 오늘의 나다 */
export function replay(level, days, t = Infinity) {
  let s = morning(level, days.length);
  for (let i = 0; i < Math.min(t, Math.max(0, ...days.map((d) => d.length))); i++) s = step(level, s, days.map((d) => d[i] ?? "W"));
  return s;
}

/** 가로와 세로를 맞바꾼 같은 판. 세로로 긴 화면에서 쓴다 */
const TURN = { ">": "v", v: ">", "<": "^", "^": "<" }, TURNKEY = { R: "D", D: "R", L: "U", U: "L", W: "W" };
export const turnRows = (rows) => { const w = Math.max(...rows.map((r) => r.length)); return Array.from({ length: w }, (_, x) => rows.map((r) => { const c = r[x] ?? "#"; return TURN[c] ?? c; }).join("")); };
export const turnKeys = (keys) => [...keys].map((q) => TURNKEY[q]).join("");

/** 가장 짧은 풀이. 사람 수를 정해 두고 모두의 자리를 한꺼번에 넓이 우선으로 찾는다 */
export function solve(level, people, limit = 30, cap = 3e6) {
  const keys = Object.keys(DIRS), first = morning(level, people), id = (s) => [...s.at].sort((a, b) => a - b).join() + "/" + s.broken + "/" + s.flip;
  let edge = [{ s: first, from: null, k: null }]; const seen = new Set([id(first)]);
  const moves = [[]]; for (let i = 0; i < people; i++) { const n = moves.length; for (let j = 0; j < n; j++) { const m = moves.shift(); for (const k of keys) moves.push([...m, k]); } }
  for (let t = 1; t <= limit && edge.length; t++) {
    const next = [];
    for (const e of edge) for (const k of moves) {
      const s = step(level, e.s, k), q = id(s); if (seen.has(q)) continue;
      seen.add(q); const node = { s, from: e, k };
      const win = s.at.indexOf(level.goal);
      if (win >= 0) { const days = Array.from({ length: people }, () => ""); for (let n = node; n.from; n = n.from) n.k.forEach((c, i) => { days[i] = c + days[i]; }); days.push(...days.splice(win, 1)); return { t, days, seen: seen.size }; }
      if (seen.size > cap) return null; next.push(node);
    }
    edge = next;
  }
  return null;
}
/** 어제들을 그대로 두고, 오늘 걸을 수 있는 걸음 안에 집에 갈 수 있는가 */
export function canArrive(level, days, len) {
  let edge = [morning(level, days.length + 1)]; const me = days.length;
  for (let t = 0; t < len && edge.length; t++) {
    const next = new Map(); for (const s of edge) for (const k of Object.keys(DIRS)) { const q = step(level, s, [...days.map((d) => d[t] ?? "W"), k]); if (q.at[me] === level.goal) return true; next.set(q.at.join() + "/" + q.broken + "/" + q.flip, q); } edge = [...next.values()];
  }
  return false;
}
