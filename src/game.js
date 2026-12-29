import { kit, ease, calm, touch } from "./kit.js";
import { DIRS, parse, replay, isOpen } from "./rules.js";
import { LEVELS } from "./levels.js";
import { THREE, load as glb, stone, rim, assemble, makeStage, sparks } from "./stage3d.js";
import { clone as cloneSkin } from "three/addons/utils/SkeletonUtils.js";

const TINT = { a: 0xffa51f, b: 0x19c6ae, c: 0x9a66ff, x: 0xff4a3d }, NOISE2 = `float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n2(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+1.), f.x), f.y); } float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 17.; a *= .5; } return s; }`;
// 시간에 따른 빛: [때, 해의 색, 해의 세기, 하늘빛, 땅빛, 구름 밝은 쪽, 구름 그늘]
const DAY = [[0, 0xffcf9c, 2.1, 0xa9c4f0, 0x9a7a70, 0xf6c9b0, 0x8d6f9e], [.35, 0xfff0d2, 2.35, 0xb4d2f5, 0x8d8372, 0xe9f1fa, 0x3d86cf], [.68, 0xffc67a, 2.3, 0xc2b8ec, 0x9a7058, 0xf5cf9c, 0x8a5c92], [1, 0xff7a3c, 2.2, 0x8a70c8, 0x7a4458, 0xf28a52, 0x3f2168]];
const TIPS = [
  touch ? "가려는 쪽으로 밀면 한 걸음 갑니다. 먼저 노란 발판 위로 가서 하루를 끝내 보세요." : "화살표 키로 한 걸음씩 갑니다. 먼저 노란 발판 위로 가서 하루를 끝내 보세요.",
  "어제의 나는 어제 누른 방향을 그대로 되풀이합니다. 어제는 막혔던 문도 오늘 열려 있으면 지나갑니다.",
  "금 간 바닥은 밟았다가 떠나면 무너집니다.",
  "붉은 문은 거꾸로입니다. 붉은 발판을 밟고 있으면 닫힙니다.",
];

export async function start(root) {
  const k = kit(root, "yesterday-me", "어제의 나", `<button type="button" data-levels></button><div class="sun" role="img"></div>`), small = touch || Math.min(innerWidth, innerHeight) < 620;
  let L, no = 0, days = [], today = "", s, busy = 0, over = false, begun = false, done = new Set(); try { done = new Set(JSON.parse(localStorage.getItem("yesterday-me") || "[]")); } catch {}
  const S = makeStage(k.board, { low: small }), { scene, camera } = S; k.onStop(() => S.dispose()); S.r.toneMappingExposure = 1.0; S.bloom.strength = .3; S.bloom.threshold = 1; camera.far = 260;
  const [garden, stones, body, moves] = await Promise.all([glb("garden"), glb("stones"), glb("traveler"), glb("moves")]);
  const clips = Object.fromEntries(moves.animations.map((c) => [c.name, c])); scene.fog = new THREE.Fog(0xffe2cc, 60, 200);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.25), sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 }); sun.shadow.normalBias = .03; sun.shadow.bias = -.0004; sun.shadow.radius = 4; const fill = new THREE.DirectionalLight(0x9fc4ff, .5); fill.position.set(-6, 5, 8); scene.add(hemi, sun, sun.target, fill);

  // ---------- 구름바다 ----------
  const cloudU = { t: { value: 0 }, lit: { value: new THREE.Color() }, dark: { value: new THREE.Color() }, sun: { value: new THREE.Vector2(.7, .4) } };
  const cloud = (scale, cover, alpha) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { ...cloudU, k: { value: new THREE.Vector3(scale, cover, alpha) } }, vertexShader: "varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }", fragmentShader: `varying vec3 w; uniform float t; uniform vec3 lit, dark, k; uniform vec2 sun; ${NOISE2} void main(){ vec2 p = w.xz * k.x + vec2(t * .012, t * .006); vec2 q = vec2(fb(p), fb(p + 5.2)); float d = fb(p + q * 1.5), e = fb(p + q * 1.5 + sun * .16); float a = smoothstep(k.y, k.y + .28, d); float l = clamp(.5 + (d - e) * 3.4 + (d - .5) * .9, 0., 1.); vec3 c = mix(dark, lit, k.z > 0. ? l * a : .25 + l * .75); c *= .82 + pow(l, 2.) * .22; gl_FragColor = vec4(c, mix(k.z, 1., a) * (k.z > 0. ? 1. : a) * smoothstep(120., 60., length(w.xz))); }` });
  const sea = new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2); for (const [y, a, b, c, o] of [[-13, .07, .42, 1, 0], [-8.5, .11, .52, 0, 1], [-5.4, .16, .6, 0, 2]]) { const m = new THREE.Mesh(sea, cloud(a, b, c)); m.position.y = y; m.renderOrder = o - 10; m.userData.noAO = true; scene.add(m); }

  // ---------- 섬 ----------
  const A = assemble(garden.scene), B = assemble(stones.scene); for (const q of [A.map, B.map]) q.colorSpace = THREE.SRGBColorSpace;
  const plant = new THREE.MeshStandardMaterial({ map: A.map, roughness: .85 }), paving = stone(new THREE.MeshStandardMaterial({ map: B.map, color: 0xffeeda }), { scale: 2, bump: .4, stain: .4, wet: .1 }), ruin = stone(new THREE.MeshStandardMaterial({ map: B.map, color: 0xf3e2d2 }), { scale: 2.4, bump: .6, stain: .5, wet: .1 }), block = stone(new THREE.MeshStandardMaterial({ vertexColors: true }), { scale: 2.2, bump: .8, stain: .55, wet: .05 }), trim = stone(new THREE.MeshStandardMaterial({ color: 0x9d8c7e }), { scale: 3, bump: .5, stain: .5, wet: .1 }), earth = stone(new THREE.MeshStandardMaterial({ vertexColors: true }), { scale: 1.5, bump: .7, stain: .5, wet: 0 });
  const hash = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); }, noise = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (v) => v * v * (3 - 2 * v), a = f(x - X), b = f(y - Y), c = f(z - Z), l = (p, q, w) => p + (q - p) * w; return l(l(l(hash(X, Y, Z), hash(X + 1, Y, Z), a), l(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), a), b), l(l(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), a), l(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), a), b), c); };
  /** 떠 있는 섬: 위는 평평한 풀밭, 아래로 갈수록 뾰족한 바위 */
  function island(w, h, deep, seed) {
    const g = new THREE.IcosahedronGeometry(1, 26), a = g.attributes.position, col = new Float32Array(a.count * 3), c = new THREE.Color();
    for (let i = 0; i < a.count; i++) { let x = a.getX(i), y = a.getY(i), z = a.getZ(i); const r = Math.hypot(x, z) || 1e-4, u = x / r, v = z / r, sq = 1 / (Math.abs(u) ** 5 + Math.abs(v) ** 5) ** .2, n = noise(u * 2.2 + seed, y * 2, v * 2.2 + seed), m = noise(x * 6 + seed, y * 6, z * 6), ridge = 1 - Math.abs(noise(u * 3.6 + seed, y * 2.4 + 4, v * 3.6) * 2 - 1); const top = y > .05, d = Math.max(0, -y), rad = top ? Math.min(1, r * 1.35) : (1 - d ** 1.5 * .9) * (.9 + ridge * .12) ; const edge = .95 + n * .09; const X = u * sq * rad * edge * w, Z = v * sq * rad * edge * h, Y = top ? -.13 + m * .05 - Math.max(0, rad - .93) * .9 : -.16 - d * deep * (.75 + ridge * .5) - m * .16; a.setXYZ(i, X, Y, Z); const green = top || Y > -.32 - n * .3; c.setHex(green ? 0x5f9038 : 0x8d7a6c); if (green) c.lerp(new THREE.Color(n > .5 ? 0x7fa83e : 0x46752f), m * .8); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); const o = new THREE.Mesh(g, earth); o.castShadow = o.receiveShadow = true; return o;
  }
  const swayU = { t: { value: 0 } }, sway = (m, amp) => { m.onBeforeCompile = (q) => { q.uniforms.t = swayU.t; q.vertexShader = q.vertexShader.replace("#include <common>", "#include <common>\nuniform float t;").replace("#include <begin_vertex>", `#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec3 ip = instanceMatrix[3].xyz; transformed.x += sin(t * 1.9 + ip.x * 2.1 + ip.z * 1.3) * ${amp} * position.y * position.y;\n#endif`); q.fragmentShader = q.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(vNormal);"); }; return m; };
  const bladeG = (() => { const p = [], c = []; for (let i = 0; i < 5; i++) { const a = i * 2.4, x = Math.cos(a) * .05, z = Math.sin(a) * .05, w = .022, h = .13 + (i % 3) * .05, bx = Math.cos(a) * .05; p.push(x - w * Math.sin(a), 0, z + w * Math.cos(a), x + w * Math.sin(a), 0, z - w * Math.cos(a), x + bx, h, z + Math.sin(a) * .05); c.push(.13, .27, .06, .13, .27, .06, .4, .6, .15); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); return g; })(), bladeM = sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 }), "1.6");
  const budG = new THREE.IcosahedronGeometry(.032, 1).translate(0, .2, 0), budM = sway(new THREE.MeshStandardMaterial({ roughness: .7 }), ".9");

  // ---------- 빛나는 것 ----------
  const flatV = "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
  const runeM = (c) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: swayU.t, on: { value: 0 }, c: { value: new THREE.Color(c) } }, vertexShader: flatV, fragmentShader: "varying vec2 v; uniform float t, on; uniform vec3 c; void main(){ vec2 p = v - .5; float r = length(p) * 2., a = atan(p.y, p.x); float k = smoothstep(.06, .02, abs(r - .86)) + smoothstep(.04, .01, abs(r - .62)) * step(.3, fract((a + t * (.3 + on)) * 8. / 6.2832)) + smoothstep(.05, .01, abs(r - .34)) + smoothstep(.03, 0., abs(abs(p.x) - abs(p.y))) * step(r, .34); float f = smoothstep(.95, .1, r) * (.35 + on * .4); gl_FragColor = vec4(c * (1. + on * 3.4) * (k * 1.5 + f), clamp(k + f + .32, 0., 1.) * step(r, .94)); }" });
  const veilM = (c) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: swayU.t, up: { value: 1 }, c: { value: new THREE.Color(c) } }, vertexShader: flatV, fragmentShader: `varying vec2 v; uniform float t, up; uniform vec3 c; ${NOISE2} void main(){ float n = fb(vec2(v.x * 4., v.y * 3. - t * .8)), e = smoothstep(.5, .4, abs(v.x - .5)); float cut = smoothstep(up - .02, up - .16, v.y + n * .18); float lines = smoothstep(.75, 1., sin(v.y * 34. - t * 3.)); float a = (.5 + n * .4 + lines * .3) * cut * e; float rimL = smoothstep(.07, 0., abs(v.y + n * .18 - up + .06)) * step(.03, up); gl_FragColor = vec4(c * (1.1 + n * 1.5 + lines + rimL * 5.), clamp(a + rimL, 0., 1.) * step(.015, up)); }` });
  const discG = new THREE.CircleGeometry(.4, 40).rotateX(-Math.PI / 2), veilG = new THREE.PlaneGeometry(.74, .82).translate(0, .41, 0), stripG = new THREE.PlaneGeometry(.74, .1).rotateX(-Math.PI / 2), beamG = new THREE.CylinderGeometry(.33, .36, 1.5, 32, 1, true).translate(0, .75, 0), ringG = new THREE.CylinderGeometry(.42, .46, .09, 40), gemG = new THREE.OctahedronGeometry(.075), beamM = (c) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { on: { value: 0 }, c: { value: new THREE.Color(c) } }, vertexShader: flatV, fragmentShader: "varying vec2 v; uniform float on; uniform vec3 c; void main(){ gl_FragColor = vec4(c * pow(1. - v.y, 2.4) * on * .9, 1.); }" });
  const glowT = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "#fff"); r.addColorStop(.3, "#ffffff66"); r.addColorStop(1, "#fff0"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

  let world = new THREE.Group(), parts = {}, folk = []; scene.add(world);
  const X = (i) => i % L.w - (L.w - 1) / 2, Z = (i) => Math.floor(i / L.w) - (L.h - 1) / 2, mesh = (geo, m, x, y, z, p = world) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const wallG = (() => { const g = new THREE.BoxGeometry(.98, .5, .98, 6, 4, 6).toNonIndexed(), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), n = noise(x * 3 + 9, y * 3, z * 3) - .5; a.setXYZ(i, x * (1 - (Math.abs(y) > .2 ? .04 : 0)) + n * .05, y + (y > .2 ? n * .09 : 0), z * (1 - (Math.abs(y) > .2 ? .04 : 0)) + n * .05); } g.computeVertexNormals(); const col = new Float32Array(a.count * 3), nn = g.attributes.normal, c = new THREE.Color(); for (let i = 0; i < a.count; i++) { const y = a.getY(i), n = noise(a.getX(i) * 5, y * 5, a.getZ(i) * 5), top = nn.getY(i) > .5 || y > .1 + n * .22; c.setHex(top ? (n > .5 ? 0x7da448 : 0x5f8c3c) : (Math.round((y + .25) * 6) % 2 ? 0xa8937f : 0x927f70)); col.set([c.r, c.g, c.b], i * 3); } g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g; })(); // 풀이 덮인 돌벽

  function build() {
    scene.remove(world); world.traverse((o) => { if (o.userData.own) o.geometry.dispose(); }); world = new THREE.Group(); scene.add(world); parts = { plates: [], gates: [], cracks: [] }; const rnd = ((a) => () => (a = (a * 16807) % 2147483647) / 2147483647)(no * 991 + 77), wall = (x, y) => x < 0 || y < 0 || x >= L.w || y >= L.h || L.cells[y * L.w + x] === "#";
    const isle = island(L.w / 2 + 1.25, L.h / 2 + 1.2, 3.4, no * 3.7 + 2); isle.userData.own = true; world.add(isle); const grass = [], buds = [];
    const tuft = (x, z, y, n, r) => { for (let i = 0; i < n; i++) grass.push([x + (rnd() - .5) * r, y, z + (rnd() - .5) * r, .7 + rnd() * .9]); if (rnd() < .5) { const c = [0xb07be8, 0xffffff, 0xff9ec4, 0xffd85a][Math.floor(rnd() * 4)]; for (let i = 0; i < 4; i++) buds.push([x + (rnd() - .5) * r, y, z + (rnd() - .5) * r, .8 + rnd() * .7, c]); } };
    [...L.cells].forEach((c, i) => {
      const cx = i % L.w, cy = Math.floor(i / L.w), x = X(i), z = Z(i), turn = Math.floor(rnd() * 4) * Math.PI / 2;
      if (c === "#") { const o = mesh(wallG, block, x, .2, z); o.rotation.y = turn; o.scale.y = .9 + rnd() * .2; const top = .44; tuft(x, z, top, small ? 5 : 11, .8); if (wall(cx, cy - 1) && rnd() < .55) { const t = rnd(); A.put(t < .4 ? "tree_single_A" : t < .7 ? "tree_single_B" : "rock_single_E", x + (rnd() - .5) * .3, top - .03, z + (rnd() - .5) * .2, rnd() * 6, t < .7 ? .62 + rnd() * .2 : 1.1); } else if (rnd() < .14) B.put("column", x, top - .04, z, 0, .3); return; }
      if (c !== "o") B.put(rnd() < .12 ? "floor_tile_small_weeds_B" : rnd() < .1 ? "floor_tile_small_broken_B" : "floor_tile_small", x, -.025, z, turn, .49);
      if (/[abcx]/.test(c)) { mesh(ringG, trim, x, .035, z); const m = runeM(TINT[c]), o = mesh(discG, m, x, .086, z); o.castShadow = false; o.userData.noAO = true; const b = mesh(beamG, beamM(TINT[c]), x, .08, z); b.castShadow = b.receiveShadow = false; parts.plates.push({ c, i, o, m, b }); }
      if (/[ABCX]/.test(c)) {
        const side = wall(cx - 1, cy) && wall(cx + 1, cy) || !(wall(cx, cy - 1) && wall(cx, cy + 1)), g = new THREE.Group(), col = TINT[c.toLowerCase()]; g.position.set(x, 0, z); g.rotation.y = side ? 0 : Math.PI / 2; world.add(g);
        for (const e of [-1, 1]) { const q = mesh(B.parts.column, ruin, .41 * e, 0, 0, g); q.scale.set(.27, .56, .27); const gem = mesh(gemG, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.6) }), .41 * e, .92, 0, g); gem.castShadow = false; }
        const m = veilM(col), v = mesh(veilG, m, 0, .02, 0, g); v.castShadow = v.receiveShadow = false; v.userData.noAO = true; const st = mesh(stripG, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.5), transparent: true, opacity: .75 }), 0, .035, 0, g); st.castShadow = false; parts.gates.push({ i, m, up: 1, x, z, col });
      }
      if (c === "o") { const g = new THREE.Group(); g.position.set(x, -.025, z); g.rotation.y = turn; world.add(g); const q = mesh(B.parts.floor_tile_small_broken_A, crackM, 0, 0, 0, g); q.scale.setScalar(.49); const pit = mesh(pitG, pitM, x, -.075, z); pit.castShadow = false; pit.userData.noAO = true; parts.cracks.push({ i, g, fall: 0, x, z }); }
      if (c === "S") { const o = mesh(discG, runeM(0x6f7cff), x, .035, z); o.material.uniforms.on.value = .12; o.castShadow = false; o.userData.noAO = true; }
      if (c === "G") { A.put("building_home_B_red", x, .02, z - .12, 0, .74); const l = new THREE.PointLight(0xffb45a, 3.5, 3, 1.6); l.position.set(x, .5, z + .5); world.add(l); const w = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: new THREE.Color(2, 1.2, .5), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); w.scale.setScalar(.9); w.position.set(x, .32, z + .36); world.add(w); parts.home = { x, z, l, w }; }
    });
    for (let i = 0; i < (small ? 150 : 420); i++) { const a = rnd() * 6.283, sq = 1 / (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** .2, q = .84 + rnd() * .12, x = Math.cos(a) * sq * (L.w / 2 + 1.2) * q, z = Math.sin(a) * sq * (L.h / 2 + 1.15) * q; if (Math.abs(x) < L.w / 2 + .02 && Math.abs(z) < L.h / 2 + .02) continue; if (i % 9 === 0) tuft(x, z, -.09, 7, .4); else grass.push([x, -.09, z, .8 + rnd()]); }
    for (const [dx, dz, n, q] of [[-1, -1, "tree_single_B", 1.0], [1, -1, "trees_A_small", .55], [-1, .3, "rock_single_C", 1.6], [1, .55, "rock_single_E", 1.5], [-.35, -1, "tree_single_A", .85], [.45, -1, "tree_single_A", .95], [1, -.3, "tree_single_B", .8], [-1, -.4, "tree_single_A", .9]]) A.put(n, dx * (L.w / 2 + .62), -.12, dz * (L.h / 2 + .6), rnd() * 6, q);
    // 멀리 떠 있는 작은 섬들
    for (const [x, y, z, r, n] of [[-L.w / 2 - 5.2, -3.2, -4.6, 1.5, "building_windmill_red"], [L.w / 2 + 5.6, -4, -3.2, 1.7, "building_church_blue"], [-L.w / 2 - 4.6, -5, 3.4, 1.1, "building_well_red"], [L.w / 2 + 4.4, -5.6, 4.2, 1.0, "tree_single_B"]]) { const o = island(r, r * .85, r * 1.8, x); o.userData.own = true; o.position.set(x, y, z); world.add(o); A.put(n, x, y - .12, z, .3, n.startsWith("tree") ? 1.1 : 1); A.put("tree_single_A", x + r * .55, y - .12, z + r * .2, 1, .8); A.put("rock_single_C", x - r * .5, y - .12, z + r * .35, 2, 1.4); }
    const p = A.build(plant), f = B.build(paving); p.userData.own = f.userData.own = true; world.add(p, f);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), W = new THREE.Vector3(), many = (g, m, list) => { const o = new THREE.InstancedMesh(g, m, list.length); list.forEach(([x, y, z, q, c], i) => { o.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, i * 1.7, 0)), W.setScalar(q))); if (c !== undefined) o.setColorAt(i, new THREE.Color(c)); }); o.receiveShadow = true; o.userData.noAO = true; world.add(o); }; many(bladeG, bladeM, grass); if (buds.length) many(budG, budM, buds);
    folk = Array.from({ length: LEVELS[no].people }, () => person());
  }
  const pitG = new THREE.PlaneGeometry(.98, .98).rotateX(-Math.PI / 2), pitM = new THREE.ShaderMaterial({ vertexShader: flatV, fragmentShader: "varying vec2 v; void main(){ vec2 p = abs(v - .5) * 2.; float e = max(p.x, p.y); gl_FragColor = vec4(mix(vec3(.012, .012, .03), vec3(.1, .07, .06), smoothstep(.72, 1., e)), 1.); }" }); // 무너진 자리
  const crackM = stone(new THREE.MeshStandardMaterial({ map: B.map, color: 0xe0b48e }), { scale: 2.6, bump: 1, stain: .9, wet: 0 });

  // ---------- 나와 어제의 나 ----------
  const packM = new THREE.MeshStandardMaterial({ color: 0xc02f2b, roughness: .8 }), rollM = new THREE.MeshStandardMaterial({ color: 0xd8b98a, roughness: .9 }), packG = new THREE.CapsuleGeometry(.26, .26, 6, 14), rollG = new THREE.CapsuleGeometry(.11, .46, 4, 10).rotateZ(Math.PI / 2);
  const ghostM = new THREE.MeshStandardMaterial({ color: 0x3f8dff, transparent: true, opacity: .55, emissive: 0x1b62ff, emissiveIntensity: .75, roughness: .4 });
  function person() {
    const g = new THREE.Group(), b = cloneSkin(body.scene), solid = [], soft = []; b.scale.setScalar(.46); g.add(b); const back = b.getObjectByName("chest"); if (back) { const p = mesh(packG, packM, 0, .3, -.42, back), r = mesh(rollG, rollM, 0, .66, -.42, back); p.scale.set(1.15, 1, .75); r.scale.setScalar(1); }
    b.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const m = o.material === packM || o.material === rollM ? o.material : rim(o.material, 0xffe0b0, .35); solid.push([o, m]); soft.push([o, null]); }); const gm = rim(ghostM, 0x9fd4ff, 2.6); gm.transparent = true; gm.opacity = .58; soft.forEach((q) => { q[1] = gm; });
    const mix = new THREE.AnimationMixer(b); g.visible = false; world.add(g); g.userData = { solid, soft, mix, from: new THREE.Vector3(), to: new THREE.Vector3(), t: 1, face: 0, now: null, me: null, bump: 0 }; return g;
  }
  let clock = 0; function anim(g, name, { once = false, speed = 1, fade = .12 } = {}) { const u = g.userData, a = u.mix.clipAction(clips[name]); if (!once && u.now === a) return; a.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; if (u.now && u.now !== a) a.crossFadeFrom(u.now, fade, false); a.play(); u.now = a; }
  const glow = sparks(scene, 700), swirl = (x, z, c, n = 26) => { const q = new THREE.Color(c); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = .15 + Math.random() * .3; glow.add({ x: x + Math.cos(a) * r, y: .1 + Math.random() * .7, z: z + Math.sin(a) * r, vx: -Math.sin(a) * .9, vy: .7 + Math.random(), vz: Math.cos(a) * .9, r: q.r * 2.4, gr: q.g * 2.4, b: q.b * 2.4, life: .7 + Math.random() * .4, size: .09, drag: 1.6 }); } };

  const sunEl = root.querySelector(".sun"), pick = root.querySelector("[data-levels]"), len = () => LEVELS[no].len, last = () => days.length === LEVELS[no].people - 1;
  const spread = (list, n) => { const same = list.map((p, i) => i).filter((i) => list[i] === list[n]); if (same.length < 2) return [0, 0]; const a = same.indexOf(n) / same.length * Math.PI * 2; return [Math.cos(a) * .17, Math.sin(a) * .17]; }; // 겹친 사람은 조금씩 비켜 선다

  /** 지금 상태를 화면으로. how: 걸음, 새 아침, 바로 */
  function show(how) {
    const all = [...days, today]; s = replay(L, all, today.length);
    folk.forEach((g, n) => {
      const on = n < all.length, u = g.userData; if (!on) return void (g.visible = false); const fresh = !g.visible, me = n === all.length - 1;
      const [ox, oz] = spread(s.at, n); if (how === "dawn" && !fresh) swirl(g.position.x, g.position.z, 0x8fc4ff); u.from.copy(fresh || how === "dawn" ? new THREE.Vector3(X(s.at[n]) + ox, 0, Z(s.at[n]) + oz) : g.position).setY(0); u.to.set(X(s.at[n]) + ox, 0, Z(s.at[n]) + oz); u.t = how === "step" || how === "back" ? 0 : 1; if (u.t === 1) g.position.copy(u.to);
      g.visible = true; if (u.me !== me) { u.me = me; for (const [o, m] of me ? u.solid : u.soft) o.material = m; } if (how === "step" && u.from.distanceTo(u.to) > .5) { anim(g, "Walking_A", { speed: 2.3, fade: .06 }); u.rest = clock + .24; } else if (how !== "step") anim(g, "Idle");
      const next = me ? null : days[n][today.length], [dx, dz] = DIRS[next ?? "W"]; if (how === "step" && u.from.distanceTo(u.to) > .5) u.face = Math.atan2(u.to.x - u.from.x, u.to.z - u.from.z); if (dx || dz) u.look = Math.atan2(dx, dz); else u.look = undefined;
    });
    for (const p of parts.plates) p.down = s.at.includes(p.i);
    for (const g of parts.gates) { const open = isOpen(L, s, g.i); if (how === "step" && open !== g.open) { k.beep(open ? 520 : 300, .16, "triangle", .07, open ? 1.5 : .6); swirl(g.x, g.z, g.col, 18); } g.open = open; }
    for (const c of parts.cracks) { const b = !!(s.broken >> L.cracks.indexOf(c.i) & 1); if (b && !c.broken) for (let i = 0; i < 24; i++) glow.add({ x: c.x + (Math.random() - .5) * .8, y: 0, z: c.z + (Math.random() - .5) * .8, vx: (Math.random() - .5), vy: .8 + Math.random(), vz: (Math.random() - .5), r: .7, gr: .55, b: .4, life: .8, size: .14, g: 2.5 }); c.broken = b; }
    const left = len() - today.length; sunEl.innerHTML = Array.from({ length: len() }, (_, i) => `<i${i < left ? ' class="left"' : ""}></i>`).join(""); sunEl.setAttribute("aria-label", `오늘 남은 걸음 ${left}`);
    pick.textContent = `${no + 1}번째 판`; undoB.disabled = !today && !days.length; endB.hidden = last(); endB.disabled = !today;
  }
  const say = () => { const y = days.length; k.tip(!y && !today.length && TIPS[no] ? TIPS[no] : last() ? (y > 1 ? "오늘이 마지막 날입니다. 어제들이 도와줍니다." : "오늘이 마지막 날입니다. 어제의 내가 도와줍니다.") : `앞으로 ${LEVELS[no].people - 1 - y}번 더 어제를 만들 수 있습니다.`); };

  let show1 = 0;
  function load(n) { clearTimeout(show1); no = n; over = false; folk = []; L = parse(LEVELS[n].rows); days = []; today = ""; over = false; build(); resize(); show("now"); say(); }
  function go(key) {
    if (!begun || over || k.paused || busy > performance.now() || !L) return;
    if (today.length >= len()) return void stuck();
    const before = s; today += key; show("step"); const me = days.length, [dx, dz] = DIRS[key]; if (dx || dz) folk[me].userData.face = Math.atan2(dx, dz);
    const moved = before.at[me] !== s.at[me]; if (!moved && key !== "W") { folk[me].userData.bump = 1; anim(folk[me], "Interact", { once: true, speed: 2.4 }); folk[me].userData.rest = clock + .4; k.beep(130, .07, "square", .03); } else k.beep(key === "W" ? 220 : 340 + today.length * 14, .06, "sine", .05);
    for (const p of parts.plates) if (s.at.includes(p.i) && !before.at.includes(p.i)) k.beep({ a: 523, b: 587, c: 659, x: 440 }[p.c], .14, "triangle", .07);
    if (s.broken !== before.broken) k.beep(90, .25, "sawtooth", .05, .5);
    busy = performance.now() + 95;
    if (s.at[me] === L.goal) return win();
    if (today.length === len()) last() ? stuck() : setTimeout(() => alive() && sleep(), 420); else if (today.length === 1) say();
  }
  const alive = () => root.contains(k.board) && !over && today.length === len() && !last();
  const stuck = () => { k.tip("해가 졌습니다. 무르기로 몇 걸음 되돌리거나, 어제를 고쳐 보세요."); };
  function sleep() { // 오늘을 어제로 넘긴다
    if (over || last() || !today) return;
    days.push(today); today = ""; busy = performance.now() + 620; night = 1; k.beep(392, .5, "sine", .06, .5); setTimeout(() => k.beep(523, .4, "sine", .06, 1.5), 380); show("dawn"); say();
  }
  function undo() {
    if (over || k.paused) return; if (today) today = today.slice(0, -1); else if (days.length) { today = days.pop(); show("dawn"); return say(); } else return;
    show("back"); say(); k.beep(280, .06, "sine", .04);
  }
  const later = (ms, fn) => setTimeout(() => root.contains(k.board) && fn(), ms);
  function win() {
    over = true; later(200, () => { anim(folk[days.length], "Cheer", { once: true, speed: 1.2 }); folk[days.length].userData.face = 0; folk[days.length].userData.rest = Infinity; for (let i = 0; i < 4; i++) swirl(parts.home.x, parts.home.z, [0xffc04a, 0xff7a9c, 0x7fd0ff, 0xffffff][i], 24); }); done.add(no); try { localStorage.setItem("yesterday-me", JSON.stringify([...done])); } catch {}
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => k.beep(f, .3, "triangle", .07), 120 + i * 110)); k.tip("");
    const end = no === LEVELS.length - 1;
    setTimeout(() => k.panel(end ? `<h2>모든 판을 풀었습니다</h2><p>어제의 나에게 고맙다고 해 주세요.</p><button type="button" class="btn" data-go="list">판 고르기</button>` : `<h2>집에 왔습니다</h2><p>${days.length + 1}일 만에, 오늘은 ${today.length}걸음으로 도착했습니다.</p><button type="button" class="btn" data-go="next">다음 판</button>`, (v) => (v === "next" ? load(no + 1) : list())), 1700);
  }
  function list() { k.panel(`<h2>판 고르기</h2><div class="pick">${LEVELS.map((_, i) => `<button type="button" data-go="${i}" class="${done.has(i) ? "done" : ""}${i === no ? " now" : ""}" aria-label="${i + 1}번째 판${done.has(i) ? ", 풀었음" : ""}">${i + 1}</button>`).join("")}</div><p class="help"><button type="button" data-go="hint">이 판의 첫날 답 보기</button></p>`, (v) => (v === "hint" ? hint() : load(+v))); }
  function hint() { // 첫날만 대신 걸어 준다. 남은 날은 직접 푼다
    load(no); const keys = [...LEVELS[no].answer[0]];
    const next = () => { if (k.paused) return; if (keys.length) { busy = 0; go(keys.shift()); show1 = setTimeout(next, 300); } else sleep(); }; show1 = setTimeout(next, 500);
  }
  pick.addEventListener("click", list);

  const undoB = k.button("무르기", undo); undoB.className = "soft"; const endB = k.button("하루 끝내기", sleep);
  const KEY = { ArrowRight: "R", KeyD: "R", ArrowLeft: "L", KeyA: "L", ArrowDown: "D", KeyS: "D", ArrowUp: "U", KeyW: "U", Space: "W" };
  k.listen(window, "keydown", (e) => {
    if (!begun || e.ctrlKey || e.metaKey || e.altKey || k.paused) return; const onButton = /^(BUTTON|A)$/.test(e.target.tagName);
    if (KEY[e.code] && !(onButton && e.code === "Space")) { e.preventDefault(); go(KEY[e.code]); }
    else if (e.code === "KeyZ" || e.code === "Backspace") { e.preventDefault(); undo(); }
    else if (e.code === "Enter" && !onButton) sleep();
    else if (e.code === "KeyR") load(no);
  });
  // 폰: 밀거나, 가려는 쪽을 누른다. 나를 누르면 기다린다
  let down = null; const el = S.r.domElement, spot = new THREE.Vector3();
  k.listen(el, "pointerdown", (e) => { down = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); });
  k.listen(el, "pointercancel", () => { down = null; });
  k.listen(el, "pointerup", (e) => {
    if (!down || !s || !begun) return; let dx = e.clientX - down[0], dy = e.clientY - down[1]; down = null;
    if (Math.hypot(dx, dy) < 18) { const b = el.getBoundingClientRect(); spot.copy(folk[days.length].position).setY(.25).project(camera); dx = e.clientX - b.left - (spot.x + 1) / 2 * b.width; dy = e.clientY - b.top - (1 - spot.y) / 2 * b.height; if (Math.hypot(dx, dy) < 26) return go("W"); }
    go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "R" : "L") : dy > 0 ? "D" : "U");
  });

  // ---------- 카메라와 시작 화면 ----------
  const eye = new THREE.Vector3(), look = new THREE.Vector3(); let hour = 0, night = 0;
  const fit = (r) => { if (!L) return; camera.fov = 28; const narrow = k.board.clientWidth <= 760, f = 2 * Math.tan(14 * Math.PI / 180), d = Math.max((L.w + (narrow ? 2 : 3)) / (f * r), (L.h * .8 + (narrow ? 5.6 : 3.7)) / f, 12), z = narrow ? d * .03 : .2; eye.set(0, d * .79, d * .62 + z); look.set(0, 0, z); };
  function resize() { S.size(fit); } const ro = new ResizeObserver(() => requestAnimationFrame(() => { resize(); S.comp.render(); })); ro.observe(k.board); k.onStop(() => ro.disconnect());
  const splash = document.createElement("div"); splash.className = "title"; splash.innerHTML = `<div class="key" style="background-image:url(${new URL("../art/title.webp", import.meta.url).href})"></div><div class="copy"><h2>어제의 나</h2><p>해가 지면 다시 같은 아침입니다.<br>어제의 내가 문을 열어 줍니다.</p><button type="button" class="btn">시작</button></div>`; root.append(splash); root.classList.add("intro");
  const enter = () => { if (begun) return; begun = true; root.classList.remove("intro"); splash.classList.add("off"); setTimeout(() => splash.remove(), 900); el.focus({ preventScroll: true }); k.beep(523, .5, "sine", .06, 1.5); }; splash.querySelector("button").addEventListener("click", enter); splash.querySelector("button").focus({ preventScroll: true });
  k.listen(root, "pointermove", (e) => { root.style.setProperty("--mx", (e.clientX / innerWidth - .5).toFixed(3)); root.style.setProperty("--my", (e.clientY / innerHeight - .5).toFixed(3)); });

  load(Math.min(LEVELS.length - 1, [...Array(LEVELS.length).keys()].find((i) => !done.has(i)) ?? 0)); const C = [0, 1, 2, 3, 4].map(() => new THREE.Color()), tmp = new THREE.Color(); let mote = 0;
  k.loop((dt, t) => {
    S.watch(dt, fit); clock += dt; hour += (today.length / len() - hour) * Math.min(1, dt * 3.5); night = Math.max(0, night - dt * 1.4); const dark = calm ? 0 : Math.sin(Math.min(1, night) * Math.PI);
    let i = 1; while (i < DAY.length - 1 && DAY[i][0] < hour) i++; const a = DAY[i - 1], b = DAY[i], q = Math.max(0, Math.min(1, (hour - a[0]) / (b[0] - a[0]))); [1, 3, 4, 5, 6].forEach((n, j) => C[j].setHex(a[n]).lerp(tmp.setHex(b[n]), q)); const dim = 1 - dark * .82;
    sun.color.copy(C[0]); sun.intensity = (a[2] + (b[2] - a[2]) * q) * dim; hemi.color.copy(C[1]); hemi.groundColor.copy(C[2]); hemi.intensity = .95 * (1 - dark * .6); cloudU.lit.value.copy(C[3]).lerp(tmp.setHex(0x2a3a7a), dark * .9); cloudU.dark.value.copy(C[4]).lerp(tmp.setHex(0x0d1440), dark * .9); scene.background ??= new THREE.Color(); scene.background.copy(cloudU.dark.value); scene.fog.color.copy(cloudU.lit.value);
    const an = -1.0 + hour * 2.0; sun.position.set(Math.sin(an) * 14, 5 + Math.cos(an) * 9, 6.5); cloudU.sun.value.set(Math.sin(an), .5).normalize(); cloudU.t.value = t + 40; swayU.t.value = t % 1000;
    folk.forEach((g, n) => { if (!g.visible) return; const u = g.userData; u.mix.update(dt); if (u.t < 1) { u.t = Math.min(1, u.t + dt / .2); g.position.lerpVectors(u.from, u.to, u.t); } if (u.rest && clock > u.rest && u.t >= 1) { u.rest = 0; anim(g, "Idle", { fade: .16 }); if (u.look !== undefined && !u.me) u.face = u.look; }
      let ox = 0, oz = 0; if (u.bump > 0) { u.bump = Math.max(0, u.bump - dt * 5); ox = Math.sin(u.face) * Math.sin(u.bump * Math.PI) * .12; oz = Math.cos(u.face) * Math.sin(u.bump * Math.PI) * .12; if (u.t >= 1) g.position.set(u.to.x + ox, 0, u.to.z + oz); }
      let d = u.face - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += d * Math.min(1, dt * 14); if (!u.me && Math.random() < dt * 7) glow.add({ x: g.position.x + (Math.random() - .5) * .4, y: Math.random() * .8, z: g.position.z + (Math.random() - .5) * .4, vx: 0, vy: .35, vz: 0, r: .5, gr: 1.1, b: 2.4, life: .9, size: .06 }); });
    for (const p of parts.plates) { const v = p.m.uniforms.on; v.value += ((p.down ? 1 : .15) - v.value) * Math.min(1, dt * 9); p.b.material.uniforms.on.value = Math.max(0, v.value - .15); p.o.position.y = .086 - v.value * .025; if (p.down && Math.random() < dt * 14) { tmp.setHex(TINT[p.c]); glow.add({ x: p.o.position.x + (Math.random() - .5) * .6, y: .1, z: p.o.position.z + (Math.random() - .5) * .6, vx: 0, vy: 1, vz: 0, r: tmp.r * 2, gr: tmp.g * 2, b: tmp.b * 2, life: .9, size: .06 }); } }
    for (const g of parts.gates) { g.up += ((g.open ? 0 : 1.12) - g.up) * Math.min(1, dt * 8); g.m.uniforms.up.value = g.up; } for (const c of parts.cracks) { c.fall = c.broken ? c.fall + dt * 1.6 : 0; c.g.position.y = -.025 - c.fall * c.fall * 5; c.g.rotation.x = c.fall * .7; c.g.visible = c.fall < .75; }
    if (parts.home) { parts.home.w.material.opacity = .5 + hour * .5 + Math.sin(t * 5) * .04; parts.home.l.intensity = 2 + hour * 6 + (over ? 6 : 0); if (Math.random() < dt * 5) glow.add({ x: parts.home.x + .2, y: .95, z: parts.home.z - .2, vx: .12, vy: .4, vz: 0, r: .22, gr: .2, b: .2, life: 2, size: .2, grow: 1.4, sway: .1 }); }
    mote += dt * 5; while (mote > 1) { mote--; glow.add({ x: (Math.random() - .5) * (L.w + 3), y: Math.random() * 1.6, z: (Math.random() - .5) * (L.h + 3), vx: .12, vy: .05, vz: 0, r: 1, gr: .85, b: .5, life: 5, size: .04, sway: .16, bright: .55 }); }
    glow.run(dt, t); glow.m.uniforms.px.value = S.r.domElement.height * 2; camera.position.copy(eye); camera.position.x += Math.sin(t * .22) * .22; camera.position.y += Math.sin(t * .31) * .1; camera.lookAt(look); S.grade.t.value = t % 10; S.grade.dim.value = dark * .25; if (begun || t % .3 < .05) S.comp.render();
  });
  return { stop: k.stop, enter, load, go, sleep, undo, get state() { return { no, days, today, s, over, len: len(), people: LEVELS[no].people }; } };
}
