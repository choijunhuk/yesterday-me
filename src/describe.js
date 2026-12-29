// 판을 글로 옮긴다. 화면을 볼 수 없는 사람이 듣는 설명이다
import { isOpen } from "./rules.js";
const SHAPE = { a: "동그라미", b: "세모", c: "네모", x: "가위표", t: "마름모" }, WAY = { ">": "오른쪽", "<": "왼쪽", "^": "위쪽", v: "아래쪽" }, KEY = { R: "오른쪽", L: "왼쪽", U: "위쪽", D: "아래쪽", W: "기다림" };
const PLAIN = { "#": "벽", ".": "바닥", S: "출발점", G: "집" };

export const place = (L, i) => `${Math.floor(i / L.w) + 1}줄 ${i % L.w + 1}칸`;
export function cellName(L, s, i) {
  const c = L.cells[i]; if (PLAIN[c]) return PLAIN[c]; if (WAY[c]) return `${WAY[c]}으로만 들어서는 길`; if (c === "t") return "마름모 스위치";
  if (c === "o") return s.broken >> L.cracks.indexOf(i) & 1 ? "무너진 바닥" : "금 간 바닥"; if (SHAPE[c]) return `${SHAPE[c]} 발판`;
  return `${SHAPE[c === "Y" ? "t" : c.toLowerCase()]} 문 ${isOpen(L, s, i) ? "열림" : "닫힘"}`;
}
const runs = (list) => list.reduce((o, x, i) => { const p = o.at(-1); if (p && p.x === x) p.b = i; else o.push({ x, a: i, b: i }); return o; }, []);

/** 판 전체와 모두의 자리. days는 어제들이 누른 방향 */
export function describe(L, s, days, left) {
  const rows = Array.from({ length: L.h }, (_, y) => `${y + 1}줄: ${runs(Array.from({ length: L.w }, (_, x) => cellName(L, s, y * L.w + x))).map((r) => `${r.a + 1}${r.b > r.a ? `~${r.b + 1}` : ""}칸 ${r.x}`).join(", ")}.`);
  const ghosts = days.map((d, n) => `어제 ${n + 1}은 ${place(L, s.at[n])}. 누른 방향은 ${runs([...d]).map((r) => `${KEY[r.x]} ${r.b - r.a + 1}번`).join(", ")}.`);
  return [`가로 ${L.w}칸, 세로 ${L.h}줄.`, ...rows, `나는 ${place(L, s.at.at(-1))}. 남은 걸음 ${left}.`, ...ghosts].join(" ");
}
/** 한 걸음 뒤에 바뀐 것만 짧게 */
export function announce(L, was, s, key, left) {
  const me = s.at.length - 1, o = [key === "W" ? "기다림" : `${KEY[key]}${was.at[me] === s.at[me] ? " 막힘" : ""}`]; o[0] += `, ${place(L, s.at[me])}.`;
  const changed = [...L.cells].flatMap((c, i) => (/[ABCXTYo]/.test(c) && cellName(L, was, i) !== cellName(L, s, i) ? [cellName(L, s, i)] : [])); if (changed.length) o.push(`${[...new Set(changed)].join(", ")}.`);
  s.at.slice(0, me).forEach((p, n) => { if (p !== was.at[n]) o.push(`어제 ${n + 1}, ${place(L, p)}.`); }); o.push(`남은 걸음 ${left}.`); return o.join(" ");
}
