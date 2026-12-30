import { kit, makeSave, calm, touch } from "./kit.js";
import { DIRS, parse, replay, step, isOpen, turnRows, turnKeys, canArrive } from "./rules.js";
import { enqueue, dayFull, turnQueue } from "./queue.js";
import { describe, announce } from "./describe.js";
import { LEVELS, CHAPTERS, OLD } from "./levels.js";
import { THREE, load as glb, rim, makeStage, sparks } from "./stage3d.js";
import { makeWorld, TINT } from "./world.js";
import { makeSound } from "./sound.js";
import { clone as cloneSkin } from "three/addons/utils/SkeletonUtils.js";

const GHOST = [0x4fb4ff, 0xff74c8], NOTE = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.26, 739.99, 880, 987.77]; // 라장조 오음계
const TIPS = {
  one: touch ? "가고 싶은 쪽으로 밀면 한 걸음 갑니다. 집으로 가세요." : "화살표 키로 한 걸음씩 갑니다. 집으로 가세요.", three: "어제의 나는 어제 누른 방향을 그대로 되풀이합니다. 어제 문에 막혔던 걸음도, 오늘 문이 열려 있으면 지나갑니다.", c: "금 간 바닥은 밟았다가 모두 떠나면 무너집니다.", d: "붉은 문은 거꾸로입니다. 붉은 발판을 밟고 있으면 닫힙니다.",
  s1: "마름모 발판은 스위치입니다. 한 번 밟으면 떠나도 문이 열려 있습니다.", s3: "열려 있던 문도 스위치를 밟으면 닫힙니다. 다시 밟으면 열립니다.", s2: "화살표 바닥에는 화살표 방향으로만 들어설 수 있습니다.", j: "오늘부터는 어제를 두 번 만들 수 있습니다.",
};
// 느린 칼림바. 낮에는 밝은 화음, 여덟 박마다 바탕 화음이 바뀐다
const CHORDS = [[146.83, 220, 293.66], [123.47, 185, 293.66], [98, 146.83, 246.94], [110, 164.81, 277.18]];
const song = ({ tone, at }, n) => {
  const c = CHORDS[Math.floor(n / 12) % 4]; if (n % 12 === 0) c.forEach((f, i) => { tone(f, { at: at + i * .15, long: 9, attack: 2.6, type: "triangle", vol: .035, cut: 700, echo: .8 }); tone(f * 2.003, { at: at + i * .15, long: 8, attack: 3.2, vol: .014, echo: 1 }); });
  if (Math.random() < [.62, .18, .4, .22][n % 4]) { const f = NOTE[Math.floor(Math.random() * 7)]; tone(f, { at, long: 1.5, vol: .045, echo: 1 }); tone(f * 3.01, { at, long: .22, vol: .01, echo: .6 }); }
};

/** 판을 위에서 본 작은 지도 */
function mini(rows) {
  const w = rows[0].length, h = rows.length, hex = (c) => "#" + TINT[c].toString(16).padStart(6, "0"); let o = "";
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === "#") return; o += `<rect x="${x + .04}" y="${y + .04}" width=".92" height=".92" rx=".14" fill="${c === "o" ? "#c99a72" : "#f7e6cb"}"/>`; const k = c === "Y" || c === "T" ? "t" : c.toLowerCase(); if (/[abcxt]/.test(c)) o += `<circle cx="${x + .5}" cy="${y + .5}" r=".3" fill="${hex(k)}"/>`; else if (/[ABCXTY]/.test(c)) o += `<rect x="${x + .14}" y="${y + .14}" width=".72" height=".72" rx=".1" fill="none" stroke="${hex(k)}" stroke-width=".2"/>`; else if (c === "G") o += `<path d="M${x + .5} ${y + .14}l.38.36v.36h-.76v-.36z" fill="#e0413a"/>`; else if (c === "S") o += `<circle cx="${x + .5}" cy="${y + .5}" r=".2" fill="#6f7cff"/>`; else if (/[<>^v]/.test(c)) o += `<path d="M-.18-.24l.3.24-.3.24" transform="translate(${x + .5} ${y + .5}) rotate(${{ ">": 0, v: 90, "<": 180, "^": 270 }[c]})" fill="none" stroke="#a5825c" stroke-width=".14"/>`; }));
  return `<svg viewBox="-.2 -.2 ${w + .4} ${h + .4}" aria-hidden="true"><rect x="-.2" y="-.2" width="${w + .4}" height="${h + .4}" rx=".4" fill="#6f9c45"/>${o}</svg>`;
}

export async function start(root) {
  const sound = makeSound({ beat: .62, song, bed: (s) => s.drone({ low: 180, high: 700, vol: .03 }) }), k = kit(root, "yesterday-me", "어제의 나", sound), low = touch || Math.min(innerWidth, innerHeight) < 620;
  try { const v = JSON.parse(localStorage.getItem("yesterday-me")); if (Array.isArray(v)) localStorage.setItem("yesterday-me", JSON.stringify({ done: Object.fromEntries(v.filter((i) => OLD[i]).map((i) => [OLD[i], 1])) })); } catch {} // 예전 판의 기록을 옮긴다
  const save = makeSave("yesterday-me", { done: {}, last: "" }), fx = {
    step: (n) => sound.tone(NOTE[n % 10], { long: .5, vol: .05, echo: .5 }), wait: () => sound.tone(196, { long: .18, vol: .05 }), bump: () => { sound.tone(98, { long: .14, vol: .22, slide: .6, echo: .1 }); sound.noise({ long: .06, vol: .08, low: 150, high: 900, echo: .1 }); }, plate: (c) => { const f = { a: 587.33, b: 659.26, c: 739.99, x: 440, t: 880 }[c]; sound.tone(f, { long: 1.1, vol: .1, echo: 1 }); sound.tone(f * 1.5, { at: .07, long: 1, vol: .06, echo: 1 }); },
    door: (open) => { sound.noise({ long: open ? .5 : .28, vol: .1, low: open ? 700 : 200, high: open ? 1800 : 2400, sweep: open ? 3 : .25, attack: open ? .12 : .01, echo: .7 }); sound.tone(open ? 440 : 330, { long: .5, vol: .05, slide: open ? 2 : .5, type: "triangle", echo: 1 }); }, crumble: () => { sound.noise({ long: .7, vol: .25, low: 60, high: 900, sweep: .3, echo: .4 }); sound.tone(70, { long: .4, vol: .25, slide: .5 }); },
    dawn: () => { sound.noise({ long: 1.1, vol: .07, low: 300, high: 900, sweep: 4, attack: .5, echo: 1 }); [293.66, 440, 587.33, 739.99].forEach((f, i) => sound.tone(f, { at: .32 + i * .09, long: 1.6, vol: .06, echo: 1 })); }, undo: () => sound.tone(370, { long: .16, vol: .05, slide: .7 }), win: () => [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.7].forEach((f, i) => { sound.tone(f, { at: .1 + i * .11, long: 2.2, vol: .08, echo: 1 }); sound.tone(f / 2, { at: .1 + i * .11, long: 1.6, vol: .04, type: "triangle", echo: 1 }); }), pick: () => sound.tone(587.33, { long: .5, vol: .07, echo: 1 }),
  };
  let L, rows, turned = false, no = 0, days = [], today = "", s, busy = 0, over = false, demo = false, titled = true, queue = [], rest = 0, timers = []; // rest: 걸음을 다 쓴 뒤 해가 질 때까지 남은 시간
  const later = (ms, fn) => { const id = setTimeout(() => { timers = timers.filter((x) => x !== id); fn(); }, ms); timers.push(id); return id; }, calmDown = () => { timers.forEach(clearTimeout); timers = []; }; k.onStop(calmDown); // 판이 바뀌면 예약해 둔 일도 모두 없앤다
  const S = makeStage(k.board, { low }), { scene, camera } = S; k.onStop(() => { W.dispose(); S.dispose(); }); S.r.toneMappingExposure = 1.02; S.bloom.strength = .26; S.bloom.threshold = 1; camera.far = 260; S.r.domElement.setAttribute("aria-label", "섬. 화살표 키로 걷고, 스페이스로 기다리고, 엔터로 하루를 끝냅니다"); S.r.domElement.setAttribute("role", "application"); S.r.domElement.setAttribute("aria-describedby", "map");
  root.insertAdjacentHTML("beforeend", `<p class="sr" id="map"></p><p class="sr" aria-live="polite"></p>`); const mapText = k.q("#map"), live = k.q("[aria-live]");
  const [garden, stones, body, moves] = await Promise.all(["garden", "stones", "traveler", "moves"].map(glb)), clips = Object.fromEntries(moves.animations.map((c) => [c.name, c])), glow = sparks(scene, 1100), W = makeWorld(scene, garden, stones, low, glow);

  // ---------- 나와 어제의 나 ----------
  const packM = new THREE.MeshStandardMaterial({ color: 0xc02f2b, roughness: .8 }), rollM = new THREE.MeshStandardMaterial({ color: 0xd8b98a, roughness: .9 }), packG = new THREE.CapsuleGeometry(.26, .26, 6, 14), rollG = new THREE.CapsuleGeometry(.11, .46, 4, 10).rotateZ(Math.PI / 2), ringG = new THREE.RingGeometry(.27, .33, 40).rotateX(-Math.PI / 2), arrowG = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([-.09, 0, .36, .09, 0, .36, 0, 0, .5], 3));
  const ghostM = GHOST.map((c) => { const col = new THREE.Color(c), m = rim(new THREE.MeshStandardMaterial({ color: col, transparent: true, emissive: col, emissiveIntensity: .5, roughness: .4 }), col.clone().lerp(new THREE.Color(0xffffff), .5), 2.4); m.transparent = true; m.opacity = .62; return m; }), solidM = new Map(), flatM = (c, o = .9) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.5), transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide }), ringM = [...GHOST.map((c) => flatM(c)), flatM(0xffd06a, .85)];
  const badge = GHOST.map((c, i) => { const q = document.createElement("canvas"); q.width = q.height = 96; const g = q.getContext("2d"); g.beginPath(); g.arc(48, 48, 40, 0, 7); g.fillStyle = "#" + new THREE.Color(c).multiplyScalar(.62).getHexString(); g.fill(); g.lineWidth = 6; g.strokeStyle = "#fff"; g.stroke(); g.fillStyle = "#fff"; g.font = "700 56px Pretendard Variable, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(i + 1, 48, 52); const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true, toneMapped: false }); });
  let folk = [], clock = 0; const white = new THREE.Color(0xffffff);
  function person(n) {
    const g = new THREE.Group(), b = cloneSkin(body.scene), solid = [], soft = []; b.scale.setScalar(.47); g.add(b); const add = (geo, m, p, y) => { const o = new THREE.Mesh(geo, m); o.position.set(0, y, -.42); o.castShadow = o.receiveShadow = true; p.add(o); return o; }, chest = b.getObjectByName("chest"); if (chest) { add(packG, packM, chest, .3).scale.set(1.15, 1, .75); add(rollG, rollM, chest, .66); }
    b.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (!solidM.has(o.material)) solidM.set(o.material, o.material === packM || o.material === rollM ? o.material : rim(o.material, 0xffe0b0, .4)); solid.push([o, solidM.get(o.material)]); soft.push([o, ghostM[n % 2]]); });
    const flat = (geo, y) => { const o = new THREE.Mesh(geo, ringM[2]); o.position.y = y; o.userData.noAO = true; o.renderOrder = 3; g.add(o); return o; }, ring = flat(ringG, .1), arrow = flat(arrowG, .11), tag = new THREE.Sprite(badge[n % 2]); tag.scale.setScalar(.3); tag.position.y = 1.28; tag.renderOrder = 9; g.add(tag);
    g.visible = false; W.root.add(g); g.userData = { n, solid, soft, ring, arrow, tag, mix: new THREE.AnimationMixer(b), from: new THREE.Vector3(), to: new THREE.Vector3(), t: 1, face: 0, now: null, me: null, bump: 0 }; return g;
  }
  function anim(g, name, { once = false, speed = 1, fade = .12 } = {}) { const u = g.userData, a = u.mix.clipAction(clips[name]); if (!once && u.now === a) return; a.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; if (u.now && u.now !== a) a.crossFadeFrom(u.now, fade, false); a.play(); u.now = a; }
  const swirl = (x, z, c, n = 26) => { const q = new THREE.Color(c); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = .15 + Math.random() * .3; glow.add({ x: x + Math.cos(a) * r, y: .1 + Math.random() * .7, z: z + Math.sin(a) * r, vx: -Math.sin(a) * .9, vy: .7 + Math.random(), vz: Math.cos(a) * .9, r: q.r * 2.4, gr: q.g * 2.4, b: q.b * 2.4, life: .7 + Math.random() * .4, size: .09, drag: 1.6 }); } }, dust = (x, z) => { for (let i = 0; i < 5; i++) glow.add({ x: x + (Math.random() - .5) * .2, y: .06, z: z + (Math.random() - .5) * .2, vx: (Math.random() - .5) * .5, vy: .25, vz: (Math.random() - .5) * .5, r: .3, gr: .26, b: .2, life: .45, size: .16, grow: 1 }); };
  const spread = (list, n) => { const same = list.map((p, i) => i).filter((i) => list[i] === list[n]); if (same.length < 2) return [0, 0]; const a = same.indexOf(n) / same.length * 6.283; return [Math.cos(a) * .18, Math.sin(a) * .18]; }; // 겹친 사람은 조금씩 비켜 선다

  // ---------- 화면 ----------
  const level = () => LEVELS[no], last = () => days.length === level().people - 1, title1 = k.q(".hud h1"), chapter = (n) => { let i = n; for (const c of CHAPTERS) { if (i < c.levels.length) return `${c.name} ${i + 1}`; i -= c.levels.length; } };
  k.mid.innerHTML = `<div class="days" role="img"></div>`; const strip = k.q(".days");
  /** 날마다 누른 방향을 한 줄씩 보여 준다. 세로줄이 맞는 칸이 같은 때다 */
  function timeline(t) {
    const all = [...days, today]; strip.style.setProperty("--len", level().len); strip.setAttribute("aria-label", `${days.length + 1}일째, 오늘 남은 걸음 ${level().len - today.length}`);
    strip.innerHTML = all.map((d, n) => { const me = n === days.length; return `<p class="${me ? "me" : "g" + n}"><b>${me ? "오늘" : n + 1}</b>${Array.from({ length: level().len }, (_, i) => `<i${d[i] ? ` data-k="${d[i]}"` : ""} class="${i < t ? "past" : i === t ? "now" : ""}"></i>`).join("")}</p>`; }).join("");
  }
  // 어제의 내가 앞으로 네 걸음 동안 밟을 자리. 오늘의 내가 지금 자리에 서 있다고 보고 셈하므로, 한 걸음 옮길 때마다 달라진다
  const TRAIL = 4, SUB = 3, dotsM = new THREE.InstancedMesh(new THREE.CircleGeometry(.095, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .92, depthWrite: false }), 4 * TRAIL * SUB), dotAt = new THREE.Matrix4(), dotC = new THREE.Color(); dotsM.frustumCulled = false; dotsM.userData.noAO = true; dotsM.renderOrder = 3; dotsM.count = 0; scene.add(dotsM);
  function trail(t) {
    let n = 0; if (!over && !titled) { let q = s; const from = s.at.map((p) => [W.X(p), W.Z(p)]);
      for (let i = 0; i < TRAIL && t + i < level().len; i++) { const next = step(L, q, [...days.map((d) => d[t + i] ?? "W"), "W"]);
        for (let g = 0; g < days.length; g++) { if (next.at[g] === q.at[g]) continue; const [ox, oz] = spread(s.at, g), a = [W.X(q.at[g]), W.Z(q.at[g])], b = [W.X(next.at[g]), W.Z(next.at[g])]; for (let j = 1; j <= SUB; j++) { const k = j / SUB, far = i + k; if (far < .5) continue; const size = (j === SUB ? 1.7 : .8) * (1 - far / (TRAIL + 1.6)); dotAt.makeScale(size, 1, size).setPosition(a[0] + (b[0] - a[0]) * k + ox * .6, .1, a[1] + (b[1] - a[1]) * k + oz * .6); dotsM.setMatrixAt(n, dotAt); dotsM.setColorAt(n++, dotC.set(GHOST[g % 2]).lerp(white, .42)); } }
        q = next; } }
    dotsM.count = n; dotsM.instanceMatrix.needsUpdate = true; if (dotsM.instanceColor) dotsM.instanceColor.needsUpdate = true;
  }
  /** 지금 상태를 화면으로. how: 걸음 step, 무르기 back, 새 아침 dawn, 바로 now */
  function show(how, t = today.length) {
    const all = [...days, today]; s = replay(L, all, t);
    folk.forEach((g, n) => {
      const u = g.userData; if (n >= all.length) return void (g.visible = false); const fresh = !g.visible, me = n === all.length - 1, [ox, oz] = spread(s.at, n), x = W.X(s.at[n]) + ox, z = W.Z(s.at[n]) + oz; if (how === "dawn" && !fresh) swirl(g.position.x, g.position.z, GHOST[Math.min(n, 1)]);
      if (fresh || how === "dawn" || how === "now") g.position.set(x, 0, z); u.from.copy(g.position).setY(0); u.to.set(x, 0, z); u.t = u.from.distanceTo(u.to) > .01 ? 0 : 1; g.visible = true;
      if (u.me !== me) { u.me = me; for (const [o, m] of me ? u.solid : u.soft) { o.material = m; o.castShadow = me; } u.ring.material = u.arrow.material = ringM[me ? 2 : n]; u.tag.visible = !me; }
      const far = u.from.distanceTo(u.to) > .5; if (how === "step" && far) { anim(g, "Walking_A", { speed: 2.3, fade: .06 }); u.rest = clock + .24; u.face = Math.atan2(u.to.x - u.from.x, u.to.z - u.from.z); if (me) dust(u.from.x, u.from.z); } else if (how !== "step") anim(g, "Idle");
      const [dx, dz] = DIRS[(me ? null : days[n][t]) ?? "W"]; u.look = dx || dz ? Math.atan2(dx, dz) : undefined; u.arrow.visible = u.look !== undefined; if (u.look !== undefined) u.arrow.rotation.y = 0;
    });
    for (const p of W.parts.plates) { const d = s.at.includes(p.i); if (how === "step" && d && !p.down) { p.hit = 1; if (!over) fx.plate(p.c); W.link(p.c); } p.down = d; }
    let rung = false; for (const g of W.parts.gates) { const open = isOpen(L, s, g.i); if (how === "step" && open !== g.open) { if (!rung && !over) fx.door(open); rung = true; swirl(g.x, g.z, g.col, 16); g.hit = 1; } g.open = open; if (how === "now") g.up = open ? 0 : 1.12; }
    for (const c of W.parts.cracks) { const b = !!(s.broken >> L.cracks.indexOf(c.i) & 1); if (b && !c.broken && how === "step") { if (!over) fx.crumble(); for (let i = 0; i < 26; i++) glow.add({ x: c.x + (Math.random() - .5) * .8, y: 0, z: c.z + (Math.random() - .5) * .8, vx: Math.random() - .5, vy: .8 + Math.random(), vz: Math.random() - .5, r: .7, gr: .55, b: .4, life: .8, size: .14, g: 2.5 }); } c.broken = b; if (how !== "step") c.fall = b ? 1 : 0; c.worn = s.at.includes(c.i); }
    trail(t); timeline(t); if (!over) mapText.textContent = describe(L, s, days, level().len - today.length); undoB.disabled = demo || over || (!today && !days.length); endB.hidden = last(); endB.disabled = demo || over || !today; endB.classList.toggle("ready", !last() && s.at[days.length] !== L.start && W.parts.plates.some((p) => p.i === s.at[days.length]));
  }
  const say = () => {
    const y = days.length, left = level().people - 1 - y; if (demo) return k.tip(`첫날의 답입니다.${touch ? "" : " Esc를 누르면 멈춥니다."}`);
    k.tip(!y && TIPS[level().id] ? TIPS[level().id] : level().id === "one" && y ? (canArrive(L, days, level().len) ? "어제의 내가 발판을 밟아 줍니다. 이제 집으로 가세요." : "이대로는 문이 제때 열리지 않습니다. 무르기로 돌아가서, 발판 위에서 하루를 끝내 보세요.") : left ? `앞으로 ${left}번 더 어제를 만들 수 있습니다.` : y > 1 ? "오늘이 마지막 날입니다." : no < 3 ? "오늘이 마지막 날입니다. 어제의 내가 도와줍니다." : "");
  };

  // ---------- 진행 ----------
  const upright = () => k.board.clientWidth / Math.max(1, k.board.clientHeight) < .9;
  function build() { const v = level().rows; rows = turned ? turnRows(v) : v; L = parse(rows); for (const g of folk) { g.userData.mix.stopAllAction(); g.userData.mix.uncacheRoot(g.userData.mix.getRoot()); g.traverse((o) => o.skeleton?.dispose()); } folk = []; W.build(L, no + 1); folk = Array.from({ length: level().people }, (_, n) => person(n)); }
  const wantTurn = () => { const w = level().rows[0].length, h = level().rows.length; return w !== h && upright() === w > h; }; // 세로로 긴 화면에는 세로로 긴 판
  function load(n) {
    if (!LEVELS[n]) return; calmDown(); glow.clear(); demo = over = false; queue = []; rest = busy = 0; night = 0; no = n; days = []; today = ""; turned = wantTurn(); build(); hour = 0; swoop = calm ? 0 : 1; near = 0; title1.textContent = chapter(n); show("now"); say(); live.textContent = ""; resize(); save.set({ last: level().id });
  }
  /** 사람이 누른 방향. 앞 걸음이 끝나지 않았으면 차례를 기다린다 */
  function go(key, auto = false, repeat = false) {
    if (titled || over || k.paused || !L || (demo && !auto)) return; if (!auto && (queue.length || busy > performance.now())) { queue = enqueue(queue, key, repeat); return; } act(key);
  }
  function act(key) {
    if (over || !L) return; if (today.length >= level().len) { queue = dayFull(queue); return void (last() && stuck()); }
    const before = s; today += key; show("step"); const me = days.length, g = folk[me], [dx, dz] = DIRS[key]; if (dx || dz) g.userData.face = Math.atan2(dx, dz);
    const moved = before.at[me] !== s.at[me]; if (!moved && key !== "W") { g.userData.bump = 1; anim(g, "Interact", { once: true, speed: 2.4 }); g.userData.rest = clock + .4; fx.bump(); const [x, y] = [before.at[me] % L.w + dx, Math.floor(before.at[me] / L.w) + dz], gate = W.parts.gates.find((q) => q.i === y * L.w + x && x >= 0 && x < L.w); if (gate) { gate.hit = 1; if (level().id === "one" && !days.length) k.tip("발판에서 내려오면 문이 닫힙니다. 발판 위에서 하루를 끝내 보세요."); } } else key === "W" ? fx.wait() : fx.step(today.length);
    busy = performance.now() + 105; live.textContent = announce(L, before, s, key, level().len - today.length); if (s.at[me] === L.goal) return win();
    const early = days.findIndex((_, n) => s.at[n] === L.goal && before.at[n] !== L.goal); if (early >= 0) k.tip(`${days.length > 1 ? `어제의 나 ${early + 1}이 ` : "어제의 내가 "}먼저 집에 왔습니다. 오늘의 내가 집에 와야 끝납니다.`);
    if (today.length === level().len) { queue = dayFull(queue); if (last()) stuck(); else if (!demo) rest = .46; }
  }
  const stuck = () => k.tip("해가 졌습니다. 무르기로 되돌아가거나, 어제를 고쳐 보세요.");
  /** 사람이 누른 하루 끝내기. 먼저 누른 걸음을 다 걷고 나서 끝낸다 */
  function sleep() { if (demo || k.paused) return; if (queue.length) queue = enqueue(queue, "E"); else nightfall(); }
  function nightfall() { // 오늘을 어제로 넘긴다
    if (over || last() || !today) return; calmDown(); rest = 0; days.push(today); today = ""; busy = performance.now() + 560; night = 1; fx.dawn(); show("dawn"); say(); live.textContent = `${days.length + 1}일째 아침. ${last() ? "마지막 날입니다." : ""}`;
  }
  function undo() {
    if (over || k.paused || demo) return; if (queue.length) { queue = queue.slice(0, -1); return; } if (!today && !days.length) return; calmDown(); rest = 0; if (today) { today = today.slice(0, -1); show("back"); } else { today = days.pop(); show("dawn"); } say(); live.textContent = `무름. 남은 걸음 ${level().len - today.length}.`; fx.undo();
  }
  function win() {
    over = true; const done = no, steps = today.length, best = steps <= level().answer.at(-1).length, was = Object.keys(save.get().done).length; save.set({ done: { ...save.get().done, [level().id]: Math.max(save.get().done[level().id] ?? 0, best ? 2 : 1) } }); undoB.disabled = endB.disabled = true; k.tip(""); fx.win(); const { home } = W.parts;
    later(200, () => { const g = folk[days.length]; anim(g, "Cheer", { once: true, speed: 1.2 }); g.userData.face = 0; g.userData.rest = Infinity; [0xffc04a, 0xff7a9c, 0x7fd0ff, 0xffffff].forEach((c) => swirl(home.x, home.z, c, 22)); });
    if (!calm) for (let i = 0; i < 26; i++) later(300 + i * 90, () => glow.add({ x: (Math.random() - .5) * (L.w + 2), y: -.1, z: (Math.random() - .5) * (L.h + 2), vx: .05, vy: .55 + Math.random() * .35, vz: 0, r: 2.4, gr: 1.25, b: .4, life: 5, size: .2, drag: 0, sway: .16 })); // 등불이 떠오른다
    const count = Object.keys(save.get().done).length, all = LEVELS.every((v) => save.get().done[v.id]), first = all && was < LEVELS.length, next = LEVELS[done + 1];
    later(calm ? 500 : 1500, () => { near = 1; if (!calm) again(); k.panel(first ? `<h2>모든 아침이 지나갔습니다</h2><p>스물네 번째 집에 불이 켜졌습니다.<br>어제의 나에게 고맙다고 말해 주세요.</p><div class="row"><button type="button" class="btn" data-go="list">판 고르기</button><button type="button" class="ghost" data-go="title">처음 화면</button></div>` : `<h2>${next ? "집에 왔습니다" : "마지막 판을 풀었습니다"}</h2><p>${days.length + 1}일 만에 도착했습니다. 오늘은 ${steps}걸음 걸었습니다.<br>${best ? `<b class="medal">가장 짧은 길</b>` : `가장 짧은 길은 ${level().answer.at(-1).length}걸음입니다.`}</p><div class="row"><button type="button" class="btn" data-go="${next ? "next" : "list"}">${next ? "다음 판" : "판 고르기"}</button><button type="button" class="ghost" data-go="again">다시 하기</button></div>`, (v) => { if (v === "next") load(done + 1); else if (v === "again") load(done); else if (v === "title") { load(done); title(); } else { list(); return true; } }, { kind: "won", wait: 350 }); });
  }
  /** 다 푼 뒤에는 모두의 하루를 뒤에서 되풀이해 보여 준다 */
  function again() { let t = 0; const tick = () => { if (!over || !k.q(".over.won") || k.q(".over").hidden) return; if (t > today.length) { t = 0; show("dawn", 0); later(900, tick); return; } show(t ? "step" : "dawn", t); if (t++) later(300, tick); else later(700, tick); }; later(1400, tick); }
  function hint() { load(no); demo = true; const keys = [...(turned ? turnKeys(level().answer[0]) : level().answer[0])]; show("now"); say(); const next = () => { if (k.paused) return void later(300, next); if (keys.length) { busy = 0; go(keys.shift(), true); later(360, next); } else { demo = true; busy = 0; const d = today; nightfall(); demo = false; reorient(); if (d) { show("now"); say(); } } }; later(600, next); }

  // ---------- 판 고르기, 메뉴 ----------
  function list(done) {
    const d = save.get().done, count = Object.keys(d).length; let n = 0;
    k.panel(`<div class="maps"><h2>판 고르기</h2><p>${count ? `${LEVELS.length}판 가운데 ${count}판을 풀었습니다.` : "아무 판이나 골라도 됩니다."}</p>${CHAPTERS.map((c) => `<section><h3>${c.name}</h3><div>${c.levels.map((v, i) => { const id = n++, r = d[v.id] ?? 0; return `<button type="button" data-go="${id}" class="map${r ? " done" : ""}${id === no ? " here" : ""}"${id === no ? " data-first" : ""} aria-label="${c.name} ${i + 1}${r === 2 ? ", 가장 짧은 길로 풀었음" : r ? ", 풀었음" : ""}">${mini(v.rows)}<b>${i + 1}</b>${r ? `<i class="${r === 2 ? "sunny" : "ok"}"></i>` : ""}</button>`; }).join("")}</div></section>`).join("")}<div class="row"><button type="button" class="ghost" data-go="back">${titled ? "닫기" : over ? "다시 하기" : "계속하기"}</button></div></div>`, (v) => { if (v === "back") { if (done) { done(); return true; } if (over) load(no); return; } hideTitle(); load(+v); }, { esc: "back", kind: "plain" });
  }
  function menu() { k.panel(`<div class="menu"><h2>잠시 멈춤</h2>${k.volume()}<button type="button" class="btn" data-go="back">계속하기</button><button type="button" class="ghost" data-go="again">이 판 처음부터</button><button type="button" class="ghost" data-go="list">판 고르기</button><button type="button" class="ghost" data-go="hint">첫날의 답 보기</button><button type="button" class="ghost" data-go="rules">규칙과 조작</button><button type="button" class="ghost" data-go="title">처음 화면</button><a href="https://github.com/choijunhuk/yesterday-me">코드 보기</a></div>`, (v) => { if (v === "again") load(no); else if (v === "hint") hint(); else if (v === "title") { load(no); title(); } else if (v === "list") { list(menu); return true; } else if (v === "rules") { rules(); return true; } }, { esc: "back", kind: "plain" }); }
  function rules() { k.panel(`<div class="rules"><h2>규칙과 조작</h2><ul><li>하루에 걸을 수 있는 걸음이 정해져 있습니다. 하루가 끝나면 다시 같은 아침입니다. 오늘의 내가 집에 들어가야 끝납니다.</li><li>어제의 나는 어제 누른 방향을 그대로 되풀이합니다. 위쪽 줄에서 언제 어디로 가는지 볼 수 있습니다.</li><li>문은 무늬가 같은 발판과 이어져 있습니다. 발판을 밟고 있는 동안만 열리고, 붉은 문은 거꾸로 닫힙니다.</li><li>마름모 발판은 스위치입니다. 비어 있던 스위치를 밟을 때마다 이어진 문이 뒤바뀝니다.</li><li>금 간 바닥은 밟았다가 모두 떠나면 무너집니다. 화살표 바닥에는 그 방향으로만 들어설 수 있습니다.</li></ul><p>${touch ? "밀면 걷고, 나를 누르면 제자리에서 기다립니다." : "화살표 키나 WASD로 걷고, 스페이스로 기다립니다. Enter 하루 끝내기, Z 무르기, R 처음부터, M 소리"}</p><div class="row"><button type="button" class="btn" data-go="ok">닫기</button></div></div>`, () => { menu(); return true; }, { esc: "ok", kind: "plain" }); }

  let held = false; const undoB = k.button("무르기", (e) => { if (held && e.detail) held = false; else undo(); }, "quiet"), endB = k.button("하루 끝내기", () => sleep(), "main"), focus = () => el.focus({ preventScroll: true }); for (const b of [undoB, endB]) b.addEventListener("click", (e) => { if (e.detail) focus(); });
  { let hold = 0; const off = () => clearInterval(hold); undoB.addEventListener("pointerdown", (e) => { off(); held = false; if (e.button) return; hold = setInterval(() => { if (undoB.disabled) return off(); held = true; undo(); }, 260); }); k.listen(window, "blur", off); for (const n of ["pointerup", "pointerleave", "pointercancel"]) undoB.addEventListener(n, off); k.onStop(off); } // 누르고 있으면 계속 무른다
  const KEY = { ArrowRight: "R", KeyD: "R", ArrowLeft: "L", KeyA: "L", ArrowDown: "D", KeyS: "D", ArrowUp: "U", KeyW: "U", Space: "W" };
  k.listen(window, "keydown", (e) => {
    root.classList.toggle("tabbing", e.code === "Tab");
    if (titled || k.paused || e.ctrlKey || e.metaKey || e.altKey) return; const onButton = /^(BUTTON|A)$/.test(e.target.tagName);
    if (KEY[e.code] && !(onButton && e.code === "Space")) { e.preventDefault(); go(KEY[e.code], false, e.repeat); } else if (e.code === "KeyZ" || e.code === "Backspace") { e.preventDefault(); undo(); }
    else if (e.code === "Enter" && !onButton && !e.repeat) sleep(); else if (e.code === "KeyR" && !e.repeat) load(no); else if (e.code === "Escape" && !e.repeat) demo ? load(no) : over ? 0 : menu();
  });
  // 폰: 밀거나, 가려는 쪽을 누른다. 나를 누르면 기다린다
  let down = null; const el = S.r.domElement, spot = new THREE.Vector3();
  k.listen(el, "pointerdown", (e) => { if (down || e.button) return; down = { id: e.pointerId, x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); }); k.listen(el, "pointercancel", (e) => { if (down?.id === e.pointerId) down = null; }); // 먼저 닿은 손가락 하나만 본다
  /** 지금 내가 서 있는 자리의 화면 좌표. 높이 up은 발에서 머리까지 */
  const onScreen = (up, dx = 0) => { const b = el.getBoundingClientRect(); spot.copy(folk[days.length].position); spot.x += dx; spot.y = up; spot.project(camera); return [b.left + (spot.x + 1) / 2 * b.width, b.top + (1 - spot.y) / 2 * b.height]; };
  k.listen(el, "pointerup", (e) => {
    if (down?.id !== e.pointerId) return; let dx = e.clientX - down.x, dy = e.clientY - down.y; down = null; if (!s || titled) return; focus();
    if (Math.hypot(dx, dy) < 18) { // 발에서 머리까지 몸 위를 누르면 기다리기
      const feet = onScreen(.05), head = onScreen(.8), tile = Math.abs(onScreen(.05, 1)[0] - feet[0]); dx = e.clientX - feet[0]; dy = e.clientY - feet[1]; const below = Math.max(0, dy), above = Math.max(0, head[1] - e.clientY); if (Math.hypot(dx, below + above) < Math.max(16, tile * .27)) return go("W"); }
    go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "R" : "L") : dy > 0 ? "D" : "U");
  });

  // ---------- 카메라 ----------
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), aim = new THREE.Vector3(), at = new THREE.Vector3(); let hour = 0, night = 0, swoop = 0, near = 0, close = 0;
  const fit = (r) => { if (!L) return; const h = k.board.clientHeight, row = strip.firstElementChild?.offsetHeight ?? 20, top = (strip.offsetTop + level().people * (row + 4) + 22) / h, bottom = (k.q(".foot").offsetHeight + 4) / h, room = Math.max(.35, 1 - top - bottom), f = 2 * Math.tan(14 * Math.PI / 180), d = Math.max((L.w + (r < .9 ? 1.3 : 2)) / (f * r), (L.h * .8 + 2.1) / (f * room), 9.5), z = d * f * (bottom - top) * .5 / .79; camera.fov = 28; look.set(0, 0, z); eye.set(0, d * .79, d * .62 + z); };
  function resize() { S.size(fit); }
  const reorient = () => { if (!L || demo || over || turned === wantTurn()) return; turned = !turned; days = days.map(turnKeys); today = turnKeys(today); queue = turnQueue(queue); build(); show("now"); resize(); };
  let due = 0; const ro = new ResizeObserver(() => { cancelAnimationFrame(due); due = requestAnimationFrame(() => { reorient(); resize(); cv.width = innerWidth; cv.height = innerHeight; if (!titled) S.comp.render(); }); }); k.onStop(() => { ro.disconnect(); cancelAnimationFrame(due); });

  // ---------- 시작 화면 ----------
  const cover = document.createElement("div"); cover.className = "title"; cover.innerHTML = `<div class="key" style="background-image:url(${new URL("../art/title.webp", import.meta.url).href})"></div><canvas aria-hidden="true"></canvas><div class="copy"></div>`; root.insertBefore(cover, k.q(".over")); const cv = cover.querySelector("canvas"), g2 = cv.getContext("2d"), bits = Array.from({ length: 60 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: .4 + Math.random(), p: i % 3 === 0 }));
  const hideTitle = () => { if (!titled) return; titled = false; cover.classList.add("off"); cover.inert = true; root.classList.remove("intro"); swoop = calm ? 0 : 1; };
  function title() {
    titled = true; const d = save.get(), n = Object.keys(d.done).length, c = cover.querySelector(".copy"); root.classList.add("intro"); cover.classList.remove("off"); cover.inert = false; cv.width = innerWidth; cv.height = innerHeight;
    c.innerHTML = `<h2>어제의 나</h2><p>해가 지면 다시 같은 아침입니다.<br>어제의 내가 문을 열어 줍니다.</p><div class="row"><button type="button" class="btn" data-go="play">${n ? "이어하기" : "시작"}</button><button type="button" class="ghost" data-go="list">판 고르기</button></div>`; c.querySelector(".btn").focus({ preventScroll: true });
  }
  ro.observe(k.board); k.rest = () => (titled ? null : el); const enter = () => { hideTitle(); focus(); }; cover.addEventListener("click", (e) => { const v = e.target.closest("[data-go]")?.dataset.go; if (!v) return; sound.start(); fx.pick(); v === "list" ? list() : enter(); }); k.q("[data-menu]").addEventListener("click", () => (titled || over ? 0 : menu()));
  k.listen(root, "pointermove", (e) => { root.style.setProperty("--mx", (e.clientX / innerWidth - .5).toFixed(3)); root.style.setProperty("--my", (e.clientY / innerHeight - .5).toFixed(3)); });
  const petals = (dt, t) => { g2.clearRect(0, 0, cv.width, cv.height); for (const b of bits) { b.y += dt * (b.p ? .035 : -.02) * b.z; b.x += dt * (b.p ? .03 : .004) * b.z + Math.sin(t + b.z * 9) * .0002; if (b.y > 1.03) { b.y = -.03; b.x = Math.random() * 1.1 - .1; } if (b.y < -.04) { b.y = 1.03; b.x = Math.random(); } const x = b.x * cv.width, y = b.y * cv.height, q = b.z * cv.height / 260; g2.save(); g2.translate(x, y); if (b.p) { g2.rotate(t * b.z + b.z * 20); g2.fillStyle = `rgba(214,160,255,${.35 + b.z * .3})`; g2.beginPath(); g2.ellipse(0, 0, q * 1.7, q * (.4 + .5 * Math.abs(Math.sin(t * 1.4 * b.z))), 0, 0, 7); g2.fill(); } else { const r = g2.createRadialGradient(0, 0, 0, 0, 0, q * 2.4); r.addColorStop(0, `rgba(255,232,170,${.5 + .4 * Math.sin(t * 2 + b.z * 30)})`); r.addColorStop(1, "rgba(255,210,120,0)"); g2.fillStyle = r; g2.fillRect(-q * 3, -q * 3, q * 6, q * 6); } g2.restore(); } };

  const start0 = LEVELS.findIndex((v) => !save.get().done[v.id]), old = LEVELS.findIndex((v) => v.id === save.get().last); load(old >= 0 && !save.get().done[LEVELS[old].id] ? old : Math.max(0, start0)); let mote = 0;
  k.loop((dt, t) => {
    if (titled) { if (!calm || t % .5 < .03) petals(calm ? 0 : dt, t); return; } S.watch(dt, fit); clock += dt; if (!k.paused) { if (rest > 0 && (rest -= dt) <= 0) nightfall(); if (queue.length && busy <= performance.now()) { const [q, ...others] = queue; queue = others; q === "E" ? nightfall() : act(q); } } // 메뉴를 연 동안에는 하루도 넘어가지 않는다
    hour += (today.length / level().len - hour) * Math.min(1, dt * 3.5); night = Math.max(0, night - dt * 1.7); const dark = calm ? 0 : Math.sin(Math.min(1, night) * Math.PI); W.tick(dt, t, hour, dark, over);
    folk.forEach((g) => {
      if (!g.visible) return; const u = g.userData; u.mix.update(dt); if (u.t < 1) { u.t = Math.min(1, u.t + dt / .2); const q = 1 - (1 - u.t) ** 2; g.position.lerpVectors(u.from, u.to, q); g.position.y = Math.sin(u.t * Math.PI) * .05; } if (u.rest && clock > u.rest && u.t >= 1) { u.rest = 0; anim(g, "Idle", { fade: .16 }); if (u.look !== undefined && !u.me) u.face = u.look; }
      if (u.bump > 0) { u.bump = Math.max(0, u.bump - dt * 5); const q = Math.sin(u.bump * Math.PI) * .12; if (u.t >= 1) g.position.set(u.to.x + Math.sin(u.face) * q, 0, u.to.z + Math.cos(u.face) * q); }
      const d = u.face - g.rotation.y; g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 14); if (u.look !== undefined) u.arrow.rotation.y = u.look - g.rotation.y; u.tag.position.y = 1.28 + Math.sin(t * 2 + u.n) * .03;
      if (!u.me && Math.random() < dt * 5) { const c = ghostM[u.n % 2].color; glow.add({ x: g.position.x + (Math.random() - .5) * .4, y: Math.random() * .8, z: g.position.z + (Math.random() - .5) * .4, vx: 0, vy: .35, vz: 0, r: c.r * 1.8, gr: c.g * 1.8, b: c.b * 1.8, life: .9, size: .05 }); }
    });
    mote += dt * 5; while (mote > 1) { mote--; glow.add({ x: (Math.random() - .5) * (L.w + 3), y: Math.random() * 1.6, z: (Math.random() - .5) * (L.h + 3), vx: .12, vy: .05, vz: 0, r: 1, gr: .85, b: .5, life: 5, size: .035, sway: .16, bright: .5 }); }
    glow.run(dt, t); glow.m.uniforms.px.value = S.r.domElement.height * 2; swoop = Math.max(0, swoop - dt / 1.5); close += ((over ? near : 0) - close) * Math.min(1, dt * 1.6); const z = swoop ** 3, me = folk[days.length]; if (me) at.set(me.position.x * .1, 0, me.position.z * .07); aim.lerp(at, Math.min(1, dt * 3)); camera.position.copy(eye).multiplyScalar(1 + z * .5).add(aim); camera.position.y += z * 5 + (calm ? 0 : Math.sin(t * .31) * .1); camera.position.x += calm ? 0 : Math.sin(t * .22) * .2; at.copy(look).add(aim); if (W.parts.home) { spot.set(W.parts.home.x * .55, -.5, W.parts.home.z * .5 + 1.2); camera.position.lerp(spot.clone().add(eye.clone().multiplyScalar(.74)), close * .8); at.lerp(spot, close * .8); } camera.lookAt(at);
    S.grade.t.value = t % 10; S.grade.dim.value = dark * .2; S.comp.render();
  });
  title();
  return { stop: k.stop, enter, load, go, sleep, undo, hint, list, menu, title, turnKeys, get state() { return { body: folk[days.length] && [onScreen(.05), onScreen(.8), onScreen(.05, 1)], gates: W.parts.gates.map((g) => [g.c, g.up]), queue, no, days, today, s, L, over, demo, turned, titled, len: level().len, people: level().people, id: level().id, mem: S.r.info.memory }; } };
}
