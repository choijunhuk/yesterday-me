// 해시계 정원: 청자 판에 백자 길을 새기고, 발판과 문, 나무와 집을 얹는다. 판이 바뀌면 쓴 것을 모두 버린다
import { THREE } from "./stage3d.js";
import { forge, press, sign, kiln } from "./clay.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const TINT = { a: 0xf29a17, b: 0x2457d6, c: 0x9440c8, x: 0xdc3324, t: 0x55a51c };
const plateOf = (c) => (c === "Y" ? "t" : c.toLowerCase()), WALL = .3;
const LOOK = { jade: 0x93bab0, deep: 0x5b9088, white: 0xf4eee2, grout: 0x9db3a4, brass: 0xd9a441, pine: 0x2f7561, bloom: 0xf2b6b6, roof: 0x2f5f86 };
export const hash = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };

/** 바닥 칸들의 둘레를 한 바퀴씩 따라간다. 바깥 둘레는 청자에 뚫을 구멍, 안쪽 둘레는 길 가운데 남은 섬이 된다 */
function outlines(L) {
  const floor = (x, y) => x >= 0 && y >= 0 && x < L.w && y < L.h && L.cells[y * L.w + x] !== "#", D = [[1, 0], [0, 1], [-1, 0], [0, -1]], from = new Map(), put = (x, y, d) => { const k = x + "," + y; (from.get(k) ?? from.set(k, []).get(k)).push(d); };
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) if (floor(x, y)) { if (!floor(x, y - 1)) put(x, y, 0); if (!floor(x + 1, y)) put(x + 1, y, 1); if (!floor(x, y + 1)) put(x + 1, y + 1, 2); if (!floor(x - 1, y)) put(x, y + 1, 3); }
  const loops = [];
  for (const [key, list] of from) while (list.length) {
    let [x, y] = key.split(",").map(Number), d = list.pop(); const sx = x, sy = y, d0 = d, turns = []; // 모퉁이만 적는다
    for (;;) { x += D[d][0]; y += D[d][1]; const home = x === sx && y === sy, next = from.get(x + "," + y), e = [1, 0, 3].map((q) => (d + q) % 4).find((q) => next.includes(q) || home && q === d0); if (home && e === d0) { if (d !== d0) turns.push([x, y, d, d0]); break; } next.splice(next.indexOf(e), 1); if (e !== d) turns.push([x, y, d, e]); d = e; }
    const pts = turns.map(([a, b, p, q]) => { const m = D[(p + 1) % 4], n = D[(q + 1) % 4]; return [a + (m[0] + n[0]) * .025 - L.w / 2, -(b + (m[1] + n[1]) * .025 - L.h / 2)]; }); let area = 0; pts.forEach(([a, b], i) => { const [c, e] = pts[(i + 1) % pts.length]; area += a * e - c * b; }); loops.push({ pts, isle: area > 0 });
  }
  return loops;
}
function rounded(path, pts, r) { pts.forEach(([x, y], i) => { const [a, b] = pts.at(i - 1), [c, d] = pts[(i + 1) % pts.length], p = Math.min(.49, r / Math.hypot(a - x, b - y)), q = Math.min(.49, r / Math.hypot(c - x, d - y)); const A = [x + (a - x) * p, y + (b - y) * p]; i ? path.lineTo(...A) : path.moveTo(...A); path.quadraticCurveTo(x, y, x + (c - x) * q, y + (d - y) * q); }); path.closePath(); return path; }

export function makeWorld(scene, day, glow) {
  const bake = kiln(day.air), glaze = bake(), leaf = bake();
  const halo = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "#fff"); r.addColorStop(.3, "#ffffff66"); r.addColorStop(1, "#fff0"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const mesh = (g, m, x, y, z, p, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; p.add(o); return o; };

  // ---------- 두고두고 쓰는 조각 ----------
  const shapes = {}, plateG = {}, slabG = {}, rough = (seed, r, n) => { const g = new THREE.SphereGeometry(r, 16, 11), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + Math.sin(x * n + seed) * Math.sin(y * n * 1.1 + seed * 2) * Math.sin(z * n + seed * 3) * .1; a.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; };
  for (const k of "abcxt") {
    shapes[k] = [press(sign(k, k === "x" ? .4 : .34), .075, .02), press(sign(k, k === "x" ? .22 : .19), .02, .006, 1), press(sign(k, .115), .06, .012, 2)];
    plateG[k] = forge().add(shapes[k][0], TINT[k], 0, 0, 0, { glow: -.55, gloss: 1 }).add(shapes[k][1], 0xfff6e6, 0, .068, 0, { glow: -.9 }).done();
    // 문은 색 유약을 바른 판. 앞뒤와 윗면에 발판과 같은 무늬를 상감한다
    for (const turnTop of [0, -Math.PI / 2]) { const S = forge().box(.78, .54, .34, TINT[k], 0, 0, 0, { r: .06, glow: -.4, gloss: 1 }); for (const e of [-1, 1]) S.add(shapes[k][2], 0xfff6e6, e * .22, .5, 0, { turn: [0, turnTop, 0], size: [.92, 1, .92], glow: -.9 }); for (const e of [0, 1]) S.add(shapes[k][1], 0xfff6e6, 0, .27, e ? -.166 : .166, { turn: [e ? -Math.PI / 2 : Math.PI / 2, 0, 0], size: 1.05, glow: -.9 }); slabG[k + turnTop] = S.done(); }
  }
  const tile = (() => { const s = new THREE.Shape(); rounded(s, [[-.475, -.475], [.475, -.475], [.475, .475], [-.475, .475]], .07); return press(s, .07, .018, 2); })(), shard = [0, 1, 2, 3].map((i) => { const s = new THREE.Shape(), m = [.04, -.06], c = [[-.46, -.46], [.46, -.46], [.46, .46], [-.46, .46]], a = c[i], b = c[(i + 1) % 4], t = .5 + (i % 2 ? .12 : -.1), h = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], z = c[(i + 3) % 4], u = .5 + ((i + 3) % 2 ? .12 : -.1), g = [z[0] + (a[0] - z[0]) * u, z[1] + (a[1] - z[1]) * u], mid = [(a[0] + b[0] + z[0]) / 3 * .3, 0]; s.moveTo(...a); s.lineTo(...h); s.lineTo((h[0] + m[0]) / 2 + .03, (h[1] + m[1]) / 2 - .03); s.lineTo(...m); s.lineTo((g[0] + m[0]) / 2 - .03, (g[1] + m[1]) / 2 + .02); s.lineTo(...g); s.closePath(); return press(s, .07, .014, 1); });
  const petal = new THREE.CircleGeometry(.05, 10).scale(1, .5, 1).rotateX(-Math.PI / 2), dot = new THREE.CircleGeometry(.036, 12).rotateX(-Math.PI / 2);
  const crane = (() => { const s = new THREE.Shape(), b = new THREE.Shape(), flat = (q) => new THREE.ShapeGeometry(q, 8).rotateX(-Math.PI / 2); s.moveTo(.62, .06); s.quadraticCurveTo(.44, .0, .3, .02); s.quadraticCurveTo(.2, .04, .14, .08); s.quadraticCurveTo(.16, .3, -.04, .52); s.quadraticCurveTo(-.1, .3, -.12, .08); s.quadraticCurveTo(-.2, .04, -.3, .03); s.quadraticCurveTo(-.2, -.05, -.12, -.06); s.quadraticCurveTo(-.12, -.26, -.22, -.42); s.quadraticCurveTo(.04, -.28, .1, -.05); s.quadraticCurveTo(.26, -.05, .4, -.03); s.quadraticCurveTo(.54, .01, .62, .06); b.moveTo(-.28, .02); b.lineTo(-.62, .05); b.lineTo(-.62, .025); b.lineTo(-.28, -.02); return [flat(s), flat(b)]; })();
  const chevron = (() => { const s = new THREE.Shape(); s.moveTo(-.1, -.24); s.lineTo(.02, -.24); s.lineTo(.2, 0); s.lineTo(.02, .24); s.lineTo(-.1, .24); s.lineTo(.08, 0); s.closePath(); return press(s, .02, .005, 1); })();
  const cloudG = (() => { const F = forge(); for (const [x, y, z, r] of [[0, 0, 0, 1], [1.05, -.12, .1, .74], [-1.1, -.14, .05, .8], [.45, .32, -.1, .72], [-.45, .28, .1, .66], [1.8, -.28, 0, .46], [-1.85, -.28, 0, .5]]) F.ball(r, 0xfdf6ec, x, y, z, { size: [1, .74, .85], gloss: .25, sides: 18 }); return F.done(); })(), clouds = new THREE.InstancedMesh(cloudG, leaf, 13), sky = Array.from({ length: 13 }, (_, i) => { const a = i / 13 * 6.283 + hash(i, 1, 1), r = 9.5 + hash(i, 2, 2) * 6; return { x: Math.cos(a) * r * 1.25, z: Math.sin(a) * r * .8 - 1.5, y: -5.5 - hash(i, 3, 3) * 5, s: .7 + hash(i, 4, 4) * 1.1, v: .06 + hash(i, 5, 5) * .08 }; }); clouds.frustumCulled = false; scene.add(clouds);
  const starG = forge().add(press(sign("a", .068), .055, .014, 2), 0xffffff, 0, 0, 0, { gloss: 1 }).done(), motes = new THREE.MeshStandardMaterial({ roughness: .3, metalness: .3 });

  /** 소나무, 둥근 나무, 매화. 도자 인형처럼 덩어리로만 빚는다 */
  function tree(F, kind, x, y, z, s, q) {
    const at = (a, b, c) => [x + a * s, y + b * s, z + c * s], o = (size, gloss = 1) => ({ size: size.map((v) => v * s), gloss, turn: [0, q * 6, 0] });
    if (kind === 0) { F.rod(.05, .08, .5, 0x8a5a44, ...at(0, .22, 0), { size: s, sides: 9 }); for (const [a, b, c, r] of [[0, .5, 0, .34], [.1, .74, .02, .26], [-.04, .95, 0, .18]]) F.add(rough(q * 9 + b, r, 9), (X, Y) => tmp.setHex(LOOK.pine).lerp(tmp2.setHex(LOOK.jade), Math.max(0, Math.min(1, (Y - y) / s - .35)) * .5), ...at(a, b, c), o([1, .52, 1])); }
    else if (kind === 1) { F.rod(.045, .07, .34, 0x8a5a44, ...at(0, .15, 0), { size: s, sides: 9 }); F.add(rough(q * 5, .3, 8), LOOK.deep, ...at(0, .5, 0), o([1, 1.12, 1])); }
    else { F.rod(.045, .075, .46, 0x6b4638, ...at(0, .2, 0), { size: s, sides: 9, turn: [0, 0, .1] }); for (const [a, b, c, r] of [[0, .62, 0, .23], [.2, .52, .06, .17], [-.2, .54, -.02, .18], [.02, .5, .18, .16], [.05, .8, -.02, .15]]) F.add(rough(q + a, r, 11), b > .7 ? 0xfbe0da : LOOK.bloom, ...at(a, b, c), o([1, .86, 1], .5)); }
  }
  const tmp = new THREE.Color(), tmp2 = new THREE.Color();
  /** 집. 흰 벽에 쪽빛 지붕, 문과 창에서 불빛이 샌다. 뒤에 길이 있으면 작게 지어 가리지 않는다 */
  function house(H, x, z, k) {
    const F = forge(), at = (a, b, c) => [a, b, c]; F.box(.9, .07, .6, LOOK.white, ...at(0, 0, 0), { r: .04 }).box(.7, .5, .4, 0xfffaf0, ...at(0, .06, 0), { r: .04 }); for (const e of [-.33, .33]) F.rod(.03, .034, .5, 0xa3472f, ...at(e, .31, .22), { sides: 10 });
    const roof = new THREE.Shape(); roof.moveTo(-.56, .09); roof.quadraticCurveTo(-.3, .06, -.13, .33); roof.lineTo(.13, .33); roof.quadraticCurveTo(.3, .06, .56, .09); roof.quadraticCurveTo(.3, -.03, 0, -.03); roof.quadraticCurveTo(-.3, -.03, -.56, .09); const R = new THREE.ExtrudeGeometry(roof, { depth: .56, bevelEnabled: true, bevelThickness: .03, bevelSize: .025, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -.28); F.add(R, LOOK.roof, ...at(0, .56, .02), { gloss: 1 }); for (let i = -4; i <= 4; i++) F.rod(.014, .014, .56, 0x3f78a4, ...at(i * .055, .78 - Math.abs(i) * .008 + .09, .02), { turn: [Math.PI / 2, 0, 0], sides: 6, gloss: 1 }); F.rod(.035, .035, .64, 0x24496a, ...at(0, .915, .02), { turn: [Math.PI / 2, 0, 0], sides: 8, gloss: 1 });
    F.box(.24, .33, .02, 0xffb04a, ...at(0, .07, .202), { r: .02, glow: .9 }).box(.03, .33, .03, 0x7a3a24, ...at(0, .07, .206), { r: .005 }); for (const e of [-.23, .23]) F.add(press(sign("a", .07), .02, .004, 1), 0xffb04a, ...at(e, .34, .196), { turn: [Math.PI / 2, 0, 0], glow: .9 }); H.paste(F.done(), x, .02, z - (k < 1 ? .35 : .4), k);
  }

  let root = new THREE.Group(), own = [], L = null, parts = {}, links = []; scene.add(root); const keep = (x) => { own.push(x); return x; };
  const W = { X: (i) => i % L.w - (L.w - 1) / 2, Z: (i) => Math.floor(i / L.w) - (L.h - 1) / 2, get root() { return root; }, get parts() { return parts; }, halo };
  /** 판을 감싸는 해시계의 둘레. 둥글지만 네모난 길에 바싹 붙는다 */
  const RN = 2.7, oval = (a, b, t) => { const c = Math.cos(t), s = Math.sin(t), k = 1 / (Math.abs(c) ** RN + Math.abs(s) ** RN) ** (1 / RN); return [c * k * a, s * k * b]; };
  W.span = (level) => { const w = level.w / 2 + .12, h = level.h / 2 + .12, k = 2 ** (1 / RN); return [w * k + .42, h * k + .42]; };

  W.build = (level, seed, len) => {
    scene.remove(root); own.forEach((x) => x.dispose()); own = []; links = []; L = level; root = new THREE.Group(); scene.add(root); parts = { plates: [], gates: [], cracks: [], home: null, lamps: [], marks: null }; const { X, Z } = W, F = forge(), T = forge(), wall = (x, y) => x < 0 || y < 0 || x >= L.w || y >= L.h || L.cells[y * L.w + x] === "#", [A, B] = W.span(L), rnd = ((a) => () => (a = (a * 16807) % 2147483647) / 2147483647)(seed * 991 + 77);

    // 그늘 지도: 벽이 가까운 바닥은 조금 어둡다
    { const n = 14, m = 2, w = (L.w + m * 2) * n, h = (L.h + m * 2) * n; let a = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = wall(Math.floor(x / n) - m, Math.floor(y / n) - m) ? 1 : 0; for (let r = 0; r < 2; r++) for (const [dx, dy] of [[1, 0], [0, 1]]) { const b = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let q = -3; q <= 3; q++) s += a[Math.min(h - 1, Math.max(0, y + dy * q)) * w + Math.min(w - 1, Math.max(0, x + dx * q))]; b[y * w + x] = s / 7; } a = b; } const d = new Uint8Array(w * h * 4); a.forEach((v, i) => { d[i * 4] = v * 255; d[i * 4 + 3] = 255; }); const t = keep(new THREE.DataTexture(d, w, h)); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; day.air.occ.value = t; day.air.occAt.value.set(-L.w / 2 - m, -L.h / 2 - m, 1 / (L.w + m * 2), 1 / (L.h + m * 2)); }

    // 청자 판과 그 아래 굽
    const disc = new THREE.Shape(), N = 120; for (let i = 0; i < N; i++) { const [x, z] = oval(A, B, i / N * 6.28319); i ? disc.lineTo(x, z) : disc.moveTo(x, z); } disc.closePath(); for (const { pts, isle } of outlines(L)) isle ? F.add(press(rounded(new THREE.Shape(), pts, .16), WALL + .1, .05), LOOK.jade, 0, -.1, 0, { gloss: 1 }) : disc.holes.push(rounded(new THREE.Path(), pts, .13)); F.add(press(disc, WALL + .1, .05), LOOK.jade, 0, -.1, 0, { gloss: 1 });
    { const P = [], I = [], prof = [[1, -.02], [1.075, -.02], [1.09, .07], [1.115, .1], [1.14, .06], [1.14, -.12], [1.1, -.3], [1.02, -.62], [.86, -1.02], [.62, -1.4], [.44, -1.58], [.4, -1.72], [.46, -1.86], [.46, -1.94], [0, -1.94]]; for (const [k, y] of prof) for (let i = 0; i <= N; i++) { const [x, z] = oval(A - .5 + k * .5 * 1, B - .5 + k * .5, -i / N * 6.28319); const q = k >= 1 ? 1 : k; P.push((k >= 1 ? x + Math.sign(x) * 0 + x / A * (k - 1) * 3 : oval(A, B, -i / N * 6.28319)[0] * q), y, (k >= 1 ? z + z / B * (k - 1) * 3 : oval(A, B, -i / N * 6.28319)[1] * q)); } for (let r = 0; r < prof.length - 1; r++) for (let i = 0; i < N; i++) { const a = r * (N + 1) + i, b = a + N + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
      F.add(g, (x, y, z) => { if (y > -.13) return LOOK.white; const a = Math.atan2(z / B, x / A) * 14 / Math.PI, p = Math.abs(a - Math.round(a)) * 2, e = (y + 1.5) / 1.3, line = Math.abs(p - Math.sqrt(Math.max(0, 1 - e * e)) * .86); return y < -1.55 ? LOOK.white : e < 1 && line < .1 ? LOOK.white : tmp.setHex(LOOK.jade).lerp(tmp2.setHex(LOOK.deep), Math.max(0, -y) * .5); }, 0, 0, 0, { gloss: 1 }); }
    F.box(L.w + .3, .04, L.h + .3, LOOK.grout, 0, -.1, 0, { gloss: 0 });

    // 상감: 길을 따라 도는 흰 선과 검은 선, 빈자리의 국화
    const inlay = (pts, off, w, c) => { const n = pts.length, q = (o) => pts.map(([x, y], i) => { const [a, b] = pts.at(i - 1), [e, d] = pts[(i + 1) % n], u = Math.hypot(x - a, y - b) || 1, v = Math.hypot(e - x, d - y) || 1, m = [(y - b) / u, -(x - a) / u], k = [(d - y) / v, -(e - x) / v], s = 1 / Math.max(.3, 1 + m[0] * k[0] + m[1] * k[1]); return [x - (m[0] + k[0]) * o * s, y - (m[1] + k[1]) * o * s]; }), A0 = q(off), B0 = q(off + w), P = [], I = []; for (let i = 0; i < n; i++) { P.push(A0[i][0], 0, -A0[i][1], B0[i][0], 0, -B0[i][1]); const a = i * 2, b = (i + 1) % n * 2; I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); F.add(g, c, 0, WALL + .003, 0, { gloss: 1 }); };
    for (const { pts } of outlines(L)) { const r = rounded(new THREE.Path(), pts, .13).getPoints(6).map((p) => [p.x, p.y]).filter((p, i, l) => i < l.length - 1 && Math.hypot(p[0] - l.at(i - 1)[0], p[1] - l.at(i - 1)[1]) > .004); inlay(r, .085, .022, LOOK.white); inlay(r, .125, .01, 0x3c4a4a); }
    { const r = Array.from({ length: 90 }, (_, i) => oval(A - .13, B - .13, i / 90 * 6.28319)); inlay(r, 0, .03, LOOK.white); inlay(r, .05, .012, 0x3c4a4a); }
    const mum = (x, z, s) => { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; F.add(petal, LOOK.white, x + Math.cos(a) * .1 * s, WALL + .003, z + Math.sin(a) * .1 * s, { turn: [0, -a, 0], size: s, gloss: 1 }); } F.add(dot, 0x3c4a4a, x, WALL + .004, z, { size: s, gloss: 1 }); };
    // 앞마당에는 구름 사이를 나는 학
    for (const [t, r, s, a] of [[1.12, .5, .8, .5], [1.98, .5, .72, 2.75], [1.55, .42, .6, .2]]) { const [x, z] = oval(L.w / 2 * r + A * (1 - r), L.h / 2 * .5 + B * .5, t); if (B - L.h / 2 > .55) { F.add(crane[0], LOOK.white, x, WALL + .003, z, { turn: [0, a, 0], size: s, gloss: 1 }).add(crane[1], 0x3c4a4a, x, WALL + .005, z, { turn: [0, a, 0], size: s, gloss: 1 }); } }
    for (const [t, s] of [[.8, .9], [1.34, .8], [1.76, .9], [2.3, .85]]) { const [x, z] = oval((L.w / 2 + A) / 2 + .02, (L.h / 2 + B) / 2 + .02, t); mum(x, z, s); }
    const spots = [];
    [...L.cells].forEach((c, i) => {
      const cx = i % L.w, cy = Math.floor(i / L.w), x = X(i), z = Z(i); if (c === "#") { if (wall(cx, cy - 1)) spots.push([x, z]); return; }
      if (c !== "o") F.add(tile, tmp.setHex(LOOK.white).multiplyScalar(.95 + hash(i, seed, 1) * .07).getHex(), x, -.07, z, { gloss: .35 });
      if (/[abcxt]/.test(c)) { const on = { value: 0 }, g = new THREE.Group(); g.position.set(x, 0, z); root.add(g); F.add(press(sign(c, c === "x" ? .455 : .395), .022, .008, 1), LOOK.brass, x, 0, z, { gloss: 1, glow: -.25 }); mesh(plateG[c], keep(bake({ on })), 0, .015, 0, g); parts.plates.push({ c, i, x, z, g, on, hit: 0 }); }
      if (/[ABCXTY]/.test(c)) {
        const side = wall(cx - 1, cy) && wall(cx + 1, cy) || !(wall(cx, cy - 1) && wall(cx, cy + 1)), k = plateOf(c), on = { value: 0 }, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = side ? 0 : Math.PI / 2; root.add(g);
        for (const e of [-1, 1]) { const px = side ? x + e * .44 : x, pz = side ? z : z + e * .44; F.rod(.05, .062, .66, LOOK.white, px, .33, pz, { sides: 14 }).rod(.085, .085, .04, LOOK.brass, px, .67, pz, { gloss: 1 }).add(shapes[k][2], TINT[k], px, .84, pz + .02, { turn: [1.05, 0, 0], size: 1.25, gloss: 1, glow: -1 }); }
        F.add(shapes[k][1], TINT[k], x, .001, z + (side ? .33 : 0), { size: .7, glow: -1.2 }).add(shapes[k][1], TINT[k], x + (side ? 0 : .33), .001, z - (side ? .33 : 0), { size: .7, glow: -1.2 }); if (!side) F.add(shapes[k][1], TINT[k], x - .33, .001, z, { size: .7, glow: -1.2 }); F.box(side ? .8 : .36, .004, side ? .36 : .8, 0x5d6f68, x, 0, z, { r: .02 });
        const v = mesh(slabG[k + (side ? 0 : -Math.PI / 2)], keep(bake({ on })), 0, 0, 0, g); parts.gates.push({ c, k, i, on, up: 1, x, z, col: TINT[k], hit: 0, v });
      }
      if (c === "o") { const g = new THREE.Group(); g.position.set(x, -.07, z); root.add(g); const on = { value: 0 }, m = keep(bake({ on })), S = shard.map((q, n) => mesh(keep(forge().add(q, n % 2 ? 0xe3d3bc : 0xeee0cb, 0, 0, 0, { gloss: .3 }).done()), m, 0, 0, 0, g)); F.box(.95, .01, .95, LOOK.brass, x, -.06, z, { gloss: 0, r: .02 }).box(.86, .01, .86, 0x1b1f22, x, -.055, z, { gloss: 0, r: .02 }); parts.cracks.push({ i, g, S, on, fall: 0, x, z }); }
      if (/[<>^v]/.test(c)) { const a = { ">": 0, "^": Math.PI / 2, "<": Math.PI, v: -Math.PI / 2 }[c]; for (const e of [-.17, .1]) F.add(chevron, LOOK.brass, x + Math.cos(a) * e, -.004, z - Math.sin(a) * e, { turn: [0, a, 0], gloss: 1, glow: -.8, size: [1.05, 1, 1.25] }); }
      if (c === "S") { F.add(new THREE.TorusGeometry(.33, .016, 6, 40).rotateX(Math.PI / 2), LOOK.brass, x, .004, z, { gloss: 1, glow: -.5 }); for (let n = 0; n < 8; n++) F.rod(.012, .012, .02, LOOK.brass, x + Math.cos(n * .785) * .42, .004, z + Math.sin(n * .785) * .42, { gloss: 1, glow: -.5, sides: 8 }); }
      if (c === "G") { house(T, x, z, wall(cx, cy - 1) ? 1 : .68); const l = new THREE.PointLight(0xffa850, 3, 4.5, 1.5); l.position.set(x, .75, z + .62); root.add(l); const w = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: halo, color: new THREE.Color(1.6, .95, .4), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }))); w.position.set(x, .3, z + .1); w.scale.setScalar(1.2); root.add(w); parts.home = { x, z, l, w }; }
    });

    // 둘레의 나무와 등, 뒤쪽 가운데의 바늘
    for (const [x, z] of spots) if (rnd() > .66) mum(x, z, 1.15); else { const q = rnd(); tree(T, q < .5 ? 0 : q < .78 ? 1 : 2, x + (rnd() - .5) * .22, WALL - .02, z - .08 + (rnd() - .5) * .16, .8 + rnd() * .22, rnd()); }
    for (const [t, k, s] of [[-2.72, 0, 1.12], [-2.3, 2, 1], [-1.98, 0, .9], [-1.18, 1, .92], [-.86, 0, 1.15], [-.42, 2, .96], [-2.98, 1, .85], [-.14, 1, .8]]) { const [x, z] = oval(A - .42, B - .42, t + (rnd() - .5) * .08), cx = Math.floor(x + L.w / 2), cy = Math.floor(z + L.h / 2); if (wall(cx, cy)) tree(T, k, x, WALL - .02, z, s, rnd()); }
    for (const t of [.62, 2.52, -2.62, -.52]) { const [x, z] = oval(A + .02, B + .02, t); T.box(.2, .07, .2, LOOK.white, x, WALL - .12, z, { r: .03 }).rod(.045, .06, .3, LOOK.white, x, WALL + .08, z, { sides: 10 }).box(.17, .14, .17, 0xffb655, x, WALL + .22, z, { r: .03, glow: -2.6 }).rod(.02, .17, .09, LOOK.roof, x, WALL + .41, z, { sides: 4, gloss: 1, turn: [0, .785, 0] }).ball(.028, LOOK.brass, x, WALL + .47, z, { gloss: 1 }); parts.lamps.push([x, WALL + .29, z]); }
    { const z = -B + .36, s = new THREE.Shape(); s.moveTo(-.09, 0); s.quadraticCurveTo(-.03, .7, 0, 1.75); s.quadraticCurveTo(.03, .7, .09, 0); s.closePath(); T.add(new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelThickness: .018, bevelSize: .014, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, -.025), LOOK.brass, 0, WALL, z, { gloss: 1, glow: -.12 }).rod(.2, .25, .1, LOOK.white, 0, WALL + .03, z, { sides: 28 }).ball(.06, LOOK.brass, 0, WALL + 1.8, z, { gloss: 1, glow: -.6 }); parts.tip = [0, WALL + 1.8, z]; }
    // 앞 테두리의 눈금. 하루에 걸을 수 있는 걸음만큼 놓이고, 걸을 때마다 왼쪽부터 어두워진다
    { const o = parts.marks = keep(new THREE.InstancedMesh(starG, motes, len)), m = new THREE.Matrix4(); for (let i = 0; i < len; i++) { const f = len > 1 ? i / (len - 1) : .5, a = Math.PI - (.42 + f * (Math.PI - .84)), [x, z] = oval(A + .28, B + .28, a); o.setMatrixAt(i, m.makeTranslation(x, .08, z)); o.setColorAt(i, tmp.setHex(0xffffff)); } o.userData.len = len; o.receiveShadow = true; root.add(o); }
    mesh(keep(F.done()), glaze, 0, 0, 0, root); mesh(keep(T.done()), glaze, 0, 0, 0, root); W.size = [A, B];
  };
  W.dispose = () => own.forEach((x) => x.dispose());
  /** 발판에서 문까지 빛이 달려간다 */
  W.link = (k) => { for (const p of parts.plates) if (p.c === k) for (const g of parts.gates) if (g.k === k) links.push({ a: p, b: g, t: 0, col: new THREE.Color(TINT[k]) }); };
  const m4 = new THREE.Matrix4(), gold = new THREE.Color(1.9, 1.2, .35), ash = new THREE.Color(.16, .2, .19), bright = new THREE.Color();
  /** hour는 0 아침에서 1 밤, used는 오늘 쓴 걸음(되감는 동안에는 소수), blaze는 집에 불이 환한 정도 */
  W.tick = (dt, t, { hour, used, blaze, still }) => {
    const night = day.air.night.value;
    for (const p of parts.plates) { p.on.value += ((p.down ? 1 : 0) - p.on.value) * Math.min(1, dt * 10); p.hit = Math.max(0, p.hit - dt * 2.2); p.g.position.y = -.045 * p.on.value; if (p.down) { tmp.setHex(p.c === "b" ? 0x5b8cff : TINT[p.c]); glow.mark(p.x, .12, p.z, 1.3 + p.hit, tmp.r * .5, tmp.g * .5, tmp.b * .5); } }
    for (const g of parts.gates) { g.up += ((g.open ? 0 : 1) - g.up) * Math.min(1, dt * (g.open ? 9 : 14)); g.hit = Math.max(0, g.hit - dt * 3); g.on.value = g.hit * 2; g.v.position.y = -.075 - (1 - g.up) * .5 + .075 * g.up; g.v.visible = g.up > .02; }
    for (const c of parts.cracks) { c.fall = Math.max(0, Math.min(1.2, c.fall + dt * (c.broken ? 1.7 : -3.2))); c.S.forEach((o, n) => { const f = Math.max(0, c.fall - n * .07); o.position.set(0, -f * f * 4.5, 0); o.rotation.set(f * (n % 2 ? 1.1 : -.8), 0, f * (n > 1 ? .9 : -1)); o.visible = f < .85; }); c.g.position.x = c.x + (c.worn && !c.broken && !still ? Math.sin(t * 40) * .006 : 0); }
    links = links.filter((l) => { const was = l.t; l.t += dt * 3.2; for (let s = was; s < Math.min(1, l.t); s += .03) { const h = Math.sin(s * Math.PI) * .5; glow.add({ x: l.a.x + (l.b.x - l.a.x) * s, y: .15 + h, z: l.a.z + (l.b.z - l.a.z) * s, vx: 0, vy: .1, vz: 0, r: l.col.r * 3, gr: l.col.g * 3, b: l.col.b * 3, life: .5, size: .11 }); } if (l.t >= 1) l.b.hit = 1; return l.t < 1; });
    const o = parts.marks; if (o) { for (let i = 0; i < o.count; i++) { const f = Math.max(0, Math.min(1, used - i)); o.setColorAt(i, bright.copy(gold).multiplyScalar(1 + night * .8).lerp(ash, f)); } o.instanceColor.needsUpdate = true; }
    if (parts.home) { const f = 1 + Math.sin(t * 5) * .04; parts.home.w.material.opacity = Math.min(1, (.12 + night * .6 * (1 - blaze * .72) + blaze * .06) * f); parts.home.w.scale.setScalar(1.1 + blaze * 2.6); parts.home.l.intensity = (1.2 + night * 4 + blaze * 5) * f; parts.home.l.distance = 4.5 + blaze * 6; if (!still && Math.random() < dt * 3) glow.add({ x: parts.home.x + .16, y: .98, z: parts.home.z - .3, vx: .1, vy: .35, vz: 0, r: .22, gr: .2, b: .2, life: 2, size: .16, grow: 1.4, sway: .1 }); }
    if (night > .02) for (const [x, y, z] of parts.lamps) { glow.mark(x, y, z, 1.2, .9 * night, .5 * night, .18 * night); }
    if (hour < .9 && parts.tip) glow.mark(...parts.tip, .5, day.sun.color.r * .5, day.sun.color.g * .5, day.sun.color.b * .5);
    sky.forEach((c, i) => { if (!still) { c.x += dt * c.v; if (c.x > 22) c.x = -22; } clouds.setMatrixAt(i, m4.makeScale(c.s, c.s, c.s).setPosition(c.x, c.y, c.z)); }); clouds.instanceMatrix.needsUpdate = true;
  };
  return W;
}
