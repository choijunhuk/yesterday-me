// 빠르게 누른 조작을 순서대로 담아 두는 줄. 화면을 모른다. 방향은 R L U D W, 하루 끝내기는 E
import { turnKeys } from "./rules.js";
const MOST = 24;
/** 누르고 있어서 되풀이된 키는 줄이 비었을 때만 받는다. 손을 뗀 뒤에도 계속 걷지 않게 */
export const enqueue = (queue, key, repeat = false) => ((repeat && queue.length) || queue.length >= MOST ? queue : [...queue, key]);
/** 오늘 걸음을 다 썼다. 남은 방향은 버리고, 하루 끝내기부터 그 뒤는 남긴다 */
export const dayFull = (queue) => { const i = queue.indexOf("E"); return i < 0 ? [] : queue.slice(i); };
/** 판을 돌리면 기다리던 방향도 함께 돌린다 */
export const turnQueue = (queue) => queue.map((q) => (q === "E" ? q : turnKeys(q)));
