// 상감 무늬 다섯. 접시의 둘레와 안에 새긴 그림이 함께 달라서, 색을 못 봐도 짝이 읽힌다
//   a 국화(잔 꽃잎 둘레)  b 물결(네모 접시)  c 구름(뭉게 둘레)  x 매화(다섯 잎)  t 학(마름꽃)
import { THREE } from "./stage3d.js";
const TAU = Math.PI * 2, polar = (r, n = 84) => { const s = new THREE.Shape(); for (let i = 0; i < n; i++) { const a = i / n * TAU, q = r(a); i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; };
/** 겹친 동그라미들의 바깥 둘레. 가운데에서 보이는 가장 먼 자리를 잇는다 */
const lobes = (list) => (a) => Math.max(...list.map(([x, y, r]) => { const c = Math.cos(a) * x + Math.sin(a) * y, d = c * c - x * x - y * y + r * r; return d < 0 ? 0 : c + Math.sqrt(d); }));
const CLOUD = [[0, 0, .5], [-.56, -.14, .44], [.56, -.14, .44], [0, .34, .56], [-.2, -.34, .4], [.2, -.34, .4]], PLUM = Array.from({ length: 5 }, (_, i) => { const a = Math.PI / 2 + i * TAU / 5; return [Math.cos(a) * .52, Math.sin(a) * .52, .47]; });
const EDGE = { a: (a) => .9 + .1 * Math.abs(Math.cos(a * 7)), b: (a) => .92 / (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** .2, c: lobes(CLOUD), x: lobes(PLUM), t: (a) => 1.14 / (Math.abs(Math.cos(a)) ** .92 + Math.abs(Math.sin(a)) ** .92) ** (1 / .92) };
/** 접시의 둘레. r은 반지름 */
export const dish = (k, r) => polar((a) => EDGE[k](a) * r);

const flat = (s) => new THREE.ShapeGeometry(s, 8).rotateX(-Math.PI / 2), blob = (x, y, r) => { const s = new THREE.Shape(); s.absarc(x, y, r, 0, TAU); return s; };
/** 붓으로 그은 줄. 끝으로 갈수록 가늘어진다 */
const stroke = (pts, w, thin = .35) => { const A = [], B = []; pts.forEach(([x, y], i) => { const [a, b] = pts[Math.max(0, i - 1)], [c, d] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(c - a, d - b) || 1, q = i / (pts.length - 1), h = w / 2 * (thin + (1 - thin) * Math.sin(Math.min(1, q * 1.3) * Math.PI) ** .5); A.push(new THREE.Vector2(x - (d - b) / l * h, y + (c - a) / l * h)); B.unshift(new THREE.Vector2(x + (d - b) / l * h, y - (c - a) / l * h)); }); return new THREE.Shape([...A, ...B]); };
const curl = (x, y, r, from, turns, dir) => Array.from({ length: 26 }, (_, i) => { const q = i / 25, a = from + dir * q * turns * TAU, d = r * (1 - q * .78); return [x + Math.cos(a) * d, y + Math.sin(a) * d]; });
const rim = (k, r, w) => { const s = polar((a) => EDGE[k](a) * r); s.holes.push(polar((a) => EDGE[k](a) * (r - w))); return s; };
const crane = () => { const s = new THREE.Shape(), b = new THREE.Shape(); s.moveTo(.62, .06); s.quadraticCurveTo(.44, .0, .3, .02); s.quadraticCurveTo(.2, .04, .14, .08); s.quadraticCurveTo(.16, .3, -.04, .52); s.quadraticCurveTo(-.1, .3, -.12, .08); s.quadraticCurveTo(-.2, .04, -.3, .03); s.quadraticCurveTo(-.2, -.05, -.12, -.06); s.quadraticCurveTo(-.12, -.26, -.22, -.42); s.quadraticCurveTo(.04, -.28, .1, -.05); s.quadraticCurveTo(.26, -.05, .4, -.03); s.quadraticCurveTo(.54, .01, .62, .06); b.moveTo(-.28, .02); b.lineTo(-.62, .05); b.lineTo(-.62, .025); b.lineTo(-.28, -.02); return [flat(s), flat(b)]; };
export const CRANE = crane();
const petal = (a, from, to, w) => { const s = new THREE.Shape(), p = (d, e) => [Math.cos(a) * d - Math.sin(a) * e, Math.sin(a) * d + Math.cos(a) * e]; s.moveTo(...p(from, 0)); s.quadraticCurveTo(...p(from + (to - from) * .6, w), ...p(to, w * .35)); s.quadraticCurveTo(...p(to + w * .35, 0), ...p(to, -w * .35)); s.quadraticCurveTo(...p(from + (to - from) * .6, -w), ...p(from, 0)); return s; };
const wave = (y, w) => stroke(Array.from({ length: 40 }, (_, i) => { const q = i / 39; return [-.72 + q * 1.44, y + Math.sin(q * TAU * 2) * .12]; }), w, .5);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** 흰 흙과 검은 흙으로 새길 조각들. 반지름 1에 맞춰 그렸고 위를 본다 */
export const INLAY = {
  a: { light: [...many(14, (i) => petal(i / 14 * TAU, .26, .76, .125))].map(flat), dark: [flat(blob(0, 0, .15))] },
  b: { light: [wave(.4, .17), wave(0, .17), wave(-.4, .17)].map(flat), dark: [] },
  c: { light: [stroke(curl(-.42, -.08, .34, -1.2, 1.35, -1), .13), stroke(curl(.42, -.08, .34, Math.PI + 1.2, 1.35, 1), .13), stroke(curl(0, .42, .34, -1.9, 1.3, 1), .13)].map(flat), dark: [] },
  x: { light: PLUM.map(([x, y]) => flat(blob(x * .86, y * .86, .29))), dark: [flat(blob(0, 0, .13)), ...many(5, (i) => { const a = Math.PI / 2 + i * TAU / 5; return flat(stroke([[Math.cos(a) * .12, Math.sin(a) * .12], [Math.cos(a) * .36, Math.sin(a) * .36]], .05, .8)); })] },
  t: { light: [CRANE[0].clone().scale(1.18, 1, 1.18)], dark: [CRANE[1].clone().scale(1.18, 1, 1.18)] },
};
for (const k in INLAY) INLAY[k].rim = flat(rim(k, .93, .055));
/** 화면 글자와 작은 지도에 쓰는 둘레 */
export const outline = (k, r, x, y) => { let d = ""; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, q = EDGE[k](a) * r; d += `${i ? "L" : "M"}${(x + Math.cos(a) * q).toFixed(2)} ${(y - Math.sin(a) * q).toFixed(2)}`; } return d + "z"; };
