import { kit, makeSave, calm, touch } from "./kit.js";
import { DIRS, parse, replay, step, isOpen, turnRows, turnKeys, canArrive } from "./rules.js";
import { enqueue, dayFull, turnQueue } from "./queue.js";
import { rowsOf, openDay, upTo, walk, endDay, back, turnBook } from "./diary.js";
import { outline } from "./motif.js";
import { describe, announce } from "./describe.js";
import { LEVELS, CHAPTERS, OLD } from "./levels.js";
import { THREE, load as glb, makeStage, sparks } from "./stage3d.js";
import { makeWorld, TINT } from "./world.js";
import { makeDay } from "./day.js";
import { figure } from "./clay.js";
import { frame } from "./view.js";
import { makeSound } from "./sound.js";
import { clone as cloneSkin } from "three/addons/utils/SkeletonUtils.js";

const GHOST = [0x49b8f2, 0xf06aa8], NOTE = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.26, 739.99, 880, 987.77]; // 라장조 오음계
const TIPS = {
  one: touch ? "가고 싶은 쪽으로 밀면 한 걸음 갑니다. 집으로 가세요." : "화살표 키로 한 걸음씩 갑니다. 집으로 가세요.", three: "어제의 나는 어제 누른 방향을 그대로 되풀이합니다. 어제 문에 막혔던 걸음도, 오늘 문이 열려 있으면 지나갑니다.", c: "금 간 바닥은 밟았다가 모두 떠나면 무너집니다.", d: "붉은 매화 문은 거꾸로입니다. 매화 발판을 밟고 있으면 닫힙니다.",
  a: "위쪽 줄의 해를 끌면 원하는 걸음으로 되감습니다. 지난날의 줄을 누르면 그날을 고쳐 쓸 수 있습니다.",
  s1: "학 무늬 발판은 스위치입니다. 한 번 밟으면 떠나도 문이 열려 있습니다.", s3: "열려 있던 문도 스위치를 밟으면 닫힙니다. 다시 밟으면 열립니다.", s2: "화살표 바닥에는 화살표 방향으로만 들어설 수 있습니다.", j: "오늘부터는 어제를 두 번 만들 수 있습니다.",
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
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === "#") return; o += `<rect x="${x + .04}" y="${y + .04}" width=".92" height=".92" rx=".14" fill="${c === "o" ? "#d8b793" : "#f7f1e4"}"/>`; const k = c === "Y" || c === "T" ? "t" : c.toLowerCase(); if (/[abcxt]/.test(c)) o += `<path d="${outline(k, .36, x + .5, y + .5)}" fill="${hex(k)}"/>`; else if (/[ABCXTY]/.test(c)) o += `<rect x="${x + .14}" y="${y + .14}" width=".72" height=".72" rx=".1" fill="none" stroke="${hex(k)}" stroke-width=".2"/>`; else if (c === "G") o += `<path d="M${x + .5} ${y + .14}l.38.36v.36h-.76v-.36z" fill="#2f5f86"/>`; else if (c === "S") o += `<circle cx="${x + .5}" cy="${y + .5}" r=".2" fill="#d9a441"/>`; else if (/[<>^v]/.test(c)) o += `<path d="M-.18-.24l.3.24-.3.24" transform="translate(${x + .5} ${y + .5}) rotate(${{ ">": 0, v: 90, "<": 180, "^": 270 }[c]})" fill="none" stroke="#a5825c" stroke-width=".14"/>`; }));
  return `<svg viewBox="-.2 -.2 ${w + .4} ${h + .4}" aria-hidden="true"><rect x="-.2" y="-.2" width="${w + .4}" height="${h + .4}" rx=".4" fill="#7fb09b"/>${o}</svg>`;
}

export async function start(root) {
  const sound = makeSound({ beat: .62, song, bed: (s) => s.drone({ low: 180, high: 700, vol: .03 }) }), k = kit(root, "yesterday-me", "어제의 나", sound), low = touch || Math.min(innerWidth, innerHeight) < 620;
  try { const v = JSON.parse(localStorage.getItem("yesterday-me")); if (Array.isArray(v)) localStorage.setItem("yesterday-me", JSON.stringify({ done: Object.fromEntries(v.filter((i) => OLD[i]).map((i) => [OLD[i], 1])) })); } catch {} // 예전 판의 기록을 옮긴다
  const save = makeSave("yesterday-me", { done: {}, last: "" }), fx = {
    step: (n) => sound.tone(NOTE[n % 10], { long: .5, vol: .05, echo: .5 }), wait: () => sound.tone(196, { long: .18, vol: .05 }), bump: () => { sound.tone(98, { long: .14, vol: .22, slide: .6, echo: .1 }); sound.noise({ long: .06, vol: .08, low: 150, high: 900, echo: .1 }); }, plate: (c) => { const f = { a: 587.33, b: 659.26, c: 739.99, x: 440, t: 880 }[c]; sound.tone(f, { long: 1.1, vol: .1, echo: 1 }); sound.tone(f * 1.5, { at: .07, long: 1, vol: .06, echo: 1 }); },
    door: (open) => { sound.noise({ long: open ? .5 : .28, vol: .1, low: open ? 700 : 200, high: open ? 1800 : 2400, sweep: open ? 3 : .25, attack: open ? .12 : .01, echo: .7 }); sound.tone(open ? 440 : 330, { long: .5, vol: .05, slide: open ? 2 : .5, type: "triangle", echo: 1 }); }, crumble: () => { sound.noise({ long: .7, vol: .25, low: 60, high: 900, sweep: .3, echo: .4 }); sound.tone(70, { long: .4, vol: .25, slide: .5 }); },
    dawn: (n = 8) => { for (let i = 0; i < Math.min(12, n); i++) sound.tone(NOTE[(n - i + 9) % 10], { at: i * .07, long: .16, vol: .03, echo: .4 }); sound.noise({ long: 1.1, vol: .07, low: 300, high: 900, sweep: 4, attack: .5, echo: 1 }); [293.66, 440, 587.33, 739.99].forEach((f, i) => sound.tone(f, { at: .32 + i * .09, long: 1.6, vol: .06, echo: 1 })); }, reel: (n) => sound.tone(NOTE[n % 10] * 2, { long: .09, vol: .028, echo: .5 }), undo: () => sound.tone(370, { long: .16, vol: .05, slide: .7 }), win: () => [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.7].forEach((f, i) => { sound.tone(f, { at: .1 + i * .11, long: 2.2, vol: .08, echo: 1 }); sound.tone(f / 2, { at: .1 + i * .11, long: 1.6, vol: .04, type: "triangle", echo: 1 }); }), pick: () => sound.tone(587.33, { long: .5, vol: .07, echo: 1 }),
  };
  let rew = null, hour = 0, wonAt = 0, replayAt = -1, L, rows, turned = false, no = 0, days = [], today = "", tail = "", after = [], drag = null, s, busy = 0, over = false, demo = false, titled = true, queue = [], rest = 0, timers = []; // rest: 걸음을 다 쓴 뒤 해가 질 때까지 남은 시간
  const later = (ms, fn) => { const id = setTimeout(() => { timers = timers.filter((x) => x !== id); fn(); }, ms); timers.push(id); return id; }, calmDown = () => { timers.forEach(clearTimeout); timers = []; }; k.onStop(calmDown); // 판이 바뀌면 예약해 둔 일도 모두 없앤다
  const S = makeStage(k.board, { low }), { scene, camera } = S; k.onStop(() => { W.dispose(); S.dispose(); }); S.r.toneMappingExposure = .92; S.bloom.strength = .24; S.bloom.radius = .7; S.bloom.threshold = 1.15; camera.far = 260; S.r.domElement.setAttribute("aria-label", "해시계 정원. 화살표 키로 걷고, 스페이스로 기다리고, 엔터로 하루를 끝냅니다"); S.r.domElement.setAttribute("role", "application"); S.r.domElement.setAttribute("aria-describedby", "map");
  root.insertAdjacentHTML("beforeend", `<p class="sr" id="map"></p><p class="sr" aria-live="polite"></p>`); const mapText = k.q("#map"), live = k.q("[aria-live]");
  const [body, moves] = await Promise.all(["traveler", "moves"].map(glb)), clips = Object.fromEntries(moves.animations.map((c) => [c.name, c])), glow = sparks(scene, 1100), D = makeDay(scene, low), W = makeWorld(scene, D, glow);
  const lantern = new THREE.PointLight(0xffb866, 0, 3.4, 1.4); scene.add(lantern); // 밤에는 오늘의 내가 등을 든다

  // ---------- 나와 어제의 나 ----------
  const packM = new THREE.MeshStandardMaterial({ color: 0xc02f2b, roughness: .8 }), rollM = new THREE.MeshStandardMaterial({ color: 0xd8b98a, roughness: .9 }), packG = new THREE.CapsuleGeometry(.26, .26, 6, 14), rollG = new THREE.CapsuleGeometry(.11, .46, 4, 10).rotateZ(Math.PI / 2), ringG = new THREE.RingGeometry(.27, .33, 40).rotateX(-Math.PI / 2), arrowG = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([-.09, 0, .36, .09, 0, .36, 0, 0, .5], 3));
  const ghostM = GHOST.map((c, i) => figure(new THREE.MeshStandardMaterial(), D.air, c, i)), solidM = new Map(), flatM = (c, o = .9) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.5), transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide }), ringM = [...GHOST.map((c) => flatM(c)), flatM(0xffd06a, .85)];
  const badge = GHOST.map((c, i) => { const q = document.createElement("canvas"); q.width = q.height = 96; const g = q.getContext("2d"); g.beginPath(); g.arc(48, 48, 40, 0, 7); g.fillStyle = "#" + new THREE.Color(c).multiplyScalar(.62).getHexString(); g.fill(); g.lineWidth = 6; g.strokeStyle = "#fff"; g.stroke(); g.fillStyle = "#fff"; g.font = "700 56px Pretendard Variable, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(i + 1, 48, 52); const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true, toneMapped: false }); });
  let folk = [], clock = 0;
  function person(n) {
    const g = new THREE.Group(), b = cloneSkin(body.scene), solid = [], soft = []; b.scale.setScalar(.47); g.add(b); const add = (geo, m, p, y) => { const o = new THREE.Mesh(geo, m); o.position.set(0, y, -.42); o.castShadow = o.receiveShadow = true; p.add(o); return o; }, chest = b.getObjectByName("chest"); if (chest) { add(packG, packM, chest, .3).scale.set(1.15, 1, .75); add(rollG, rollM, chest, .66); }
    b.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (!solidM.has(o.material)) solidM.set(o.material, figure(o.material, D.air)); solid.push([o, solidM.get(o.material)]); soft.push([o, ghostM[n % 2]]); });
    const flat = (geo, y) => { const o = new THREE.Mesh(geo, ringM[2]); o.position.y = y; o.renderOrder = 3; g.add(o); return o; }, ring = flat(ringG, .1), arrow = flat(arrowG, .11), tag = new THREE.Sprite(badge[n % 2]); tag.scale.setScalar(.32); tag.position.y = 1.28; tag.renderOrder = 9; g.add(tag);
    g.visible = false; W.root.add(g); g.userData = { n, solid, soft, ring, arrow, tag, mix: new THREE.AnimationMixer(b), from: new THREE.Vector3(), to: new THREE.Vector3(), t: 1, face: 0, now: null, me: null, bump: 0 }; return g;
  }
  function anim(g, name, { once = false, speed = 1, fade = .12 } = {}) { const u = g.userData, a = u.mix.clipAction(clips[name]); if (!once && u.now === a) return; a.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; if (u.now && u.now !== a) a.crossFadeFrom(u.now, fade, false); a.play(); u.now = a; }
  const swirl = (x, z, c, n = 26) => { const q = new THREE.Color(c); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = .15 + Math.random() * .3; glow.add({ x: x + Math.cos(a) * r, y: .1 + Math.random() * .7, z: z + Math.sin(a) * r, vx: -Math.sin(a) * .9, vy: .7 + Math.random(), vz: Math.cos(a) * .9, r: q.r * 2.4, gr: q.g * 2.4, b: q.b * 2.4, life: .7 + Math.random() * .4, size: .09, drag: 1.6 }); } }, dust = (x, z) => { for (let i = 0; i < 5; i++) glow.add({ x: x + (Math.random() - .5) * .2, y: .06, z: z + (Math.random() - .5) * .2, vx: (Math.random() - .5) * .5, vy: .25, vz: (Math.random() - .5) * .5, r: .3, gr: .26, b: .2, life: .45, size: .16, grow: 1 }); };
  const spread = (list, n) => { const same = list.map((p, i) => i).filter((i) => list[i] === list[n]); if (same.length < 2) return [0, 0]; const a = same.indexOf(n) / same.length * 6.283; return [Math.cos(a) * .18, Math.sin(a) * .18]; }; // 겹친 사람은 조금씩 비켜 선다

  // ---------- 화면 ----------
  const level = () => LEVELS[no], last = () => days.length === level().people - 1, title1 = k.q(".hud h1"), chapter = (n) => { let i = n; for (const c of CHAPTERS) { if (i < c.levels.length) return `${c.name} ${i + 1}`; i -= c.levels.length; } };
  k.mid.innerHTML = `<div class="days" role="slider" tabindex="0" aria-label="시간 되감기" aria-valuemin="0"></div>`; const strip = k.q(".days");
  /** 날마다 누른 방향을 한 줄씩 보여 준다. 세로줄이 맞는 칸이 같은 때다 */
  function timeline(t) {
    const all = rowsOf(book()), me = days.length; strip.style.setProperty("--len", level().len); strip.setAttribute("aria-valuemax", all[me].length); strip.setAttribute("aria-valuenow", t); strip.setAttribute("aria-valuetext", `${me + 1}일째, ${t}걸음. 남은 걸음 ${level().len - t}`);
    strip.innerHTML = `<u class="sun"></u>` + all.map((d, n) => `<p class="${n === me ? "me" : "g" + Math.min(n, 1) + (n > me ? " later" : "")}"><b>${n === me && !after.length ? "오늘" : n + 1}</b>${Array.from({ length: level().len }, (_, i) => `<i${d[i] ? ` data-k="${d[i]}"` : ""} class="${i < t ? "past" : i === t ? "now" : ""}${n === me && i >= t && d[i] ? " ahead" : ""}"></i>`).join("")}</p>`).join("");
  }
  // 어제의 내가 앞으로 네 걸음 동안 밟을 자리. 오늘의 내가 지금 자리에 서 있다고 보고 셈하므로, 한 걸음 옮길 때마다 달라진다
  const TRAIL = 4, SUB = 3, dotsM = new THREE.InstancedMesh(new THREE.CircleGeometry(.095, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .92, depthWrite: false }), 4 * TRAIL * SUB), dotAt = new THREE.Matrix4(), dotC = new THREE.Color(); dotsM.frustumCulled = false; dotsM.renderOrder = 3; dotsM.count = 0; scene.add(dotsM);
  function trail(t) {
    let n = 0; if (!over && !titled) { let q = s; const from = s.at.map((p) => [W.X(p), W.Z(p)]);
      for (let i = 0; i < TRAIL && t + i < level().len; i++) { const next = step(L, q, [...days.map((d) => d[t + i] ?? "W"), "W"]);
        for (let g = 0; g < days.length; g++) { if (next.at[g] === q.at[g]) continue; const [ox, oz] = spread(s.at, g), a = [W.X(q.at[g]), W.Z(q.at[g])], b = [W.X(next.at[g]), W.Z(next.at[g])]; for (let j = 1; j <= SUB; j++) { const k = j / SUB, far = i + k; if (far < .5) continue; const size = (j === SUB ? 1.7 : .8) * (1 - far / (TRAIL + 1.6)); dotAt.makeScale(size, 1, size).setPosition(a[0] + (b[0] - a[0]) * k + ox * .6, .1, a[1] + (b[1] - a[1]) * k + oz * .6); dotsM.setMatrixAt(n, dotAt); dotsM.setColorAt(n++, dotC.set([0x0f86cc, 0xd6347f][g % 2])); } }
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
    let rung = false; for (const g of W.parts.gates) { const open = isOpen(L, s, g.i); if (how === "step" && open !== g.open) { if (!rung && !over) fx.door(open); rung = true; swirl(g.x, g.z, g.col, 16); g.hit = 1; } g.open = open; if (how === "now") g.up = open ? 0 : 1; }
    for (const c of W.parts.cracks) { const b = !!(s.broken >> L.cracks.indexOf(c.i) & 1); if (b && !c.broken && how === "step") { if (!over) fx.crumble(); for (let i = 0; i < 26; i++) glow.add({ x: c.x + (Math.random() - .5) * .8, y: 0, z: c.z + (Math.random() - .5) * .8, vx: Math.random() - .5, vy: .8 + Math.random(), vz: Math.random() - .5, r: .7, gr: .55, b: .4, life: .8, size: .14, g: 2.5 }); } c.broken = b; if (how !== "step") c.fall = b ? 1.2 : 0; c.worn = s.at.includes(c.i); }
    trail(t); timeline(t); if (!over) mapText.textContent = describe(L, s, days, level().len - today.length); undoB.disabled = demo || over || (!today && !days.length); endB.hidden = last(); endB.disabled = demo || over || !today; endB.classList.toggle("ready", !last() && s.at[days.length] !== L.start && W.parts.plates.some((p) => p.i === s.at[days.length]));
  }
  const say = () => {
    if (tail && !demo) return k.tip(after.length ? "그날로 돌아왔습니다. 다르게 걸어 고쳐 쓰세요. 뒤의 날들은 그대로 남아 있습니다." : "적어 둔 걸음이 남아 있습니다. 해를 오른쪽으로 끌면 그대로 걷습니다.");
    const y = days.length, left = level().people - 1 - y; if (demo) return k.tip(`첫날의 답입니다.${touch ? "" : " Esc를 누르면 멈춥니다."}`);
    k.tip(!y && TIPS[level().id] ? TIPS[level().id] : level().id === "one" && y ? (canArrive(L, days, level().len) ? "어제의 내가 발판을 밟아 줍니다. 이제 집으로 가세요." : "이대로는 문이 제때 열리지 않습니다. 무르기로 돌아가서, 발판 위에서 하루를 끝내 보세요.") : left ? `앞으로 ${left}번 더 어제를 만들 수 있습니다.` : y > 1 ? "오늘이 마지막 날입니다." : no < 3 ? "오늘이 마지막 날입니다. 어제의 내가 도와줍니다." : "");
  };

  // ---------- 진행 ----------
  const upright = () => k.board.clientWidth / Math.max(1, k.board.clientHeight) < .9;
  const book = () => ({ days, today, tail, after }), setBook = (b) => { ({ days, today, tail, after } = b); };
  function build() { rew = drag = null; const v = level().rows; rows = turned ? turnRows(v) : v; L = parse(rows); for (const g of folk) { g.userData.mix.stopAllAction(); g.userData.mix.uncacheRoot(g.userData.mix.getRoot()); g.traverse((o) => o.skeleton?.dispose()); } folk = []; W.build(L, no + 1, level().len); folk = Array.from({ length: level().people }, (_, n) => person(n)); }
  const wantTurn = () => { const w = level().rows[0].length, h = level().rows.length; return w !== h && upright() === w > h; }; // 세로로 긴 화면에는 세로로 긴 판
  function load(n) {
    if (!LEVELS[n]) return; calmDown(); glow.clear(); demo = over = false; queue = []; rest = busy = 0; wonAt = 0; replayAt = -1; no = n; setBook({ days: [], today: "", tail: "", after: [] }); turned = wantTurn(); build(); hour = calm ? 0 : -.16; swoop = calm ? 0 : 1; near = 0; title1.textContent = chapter(n); show("now"); say(); live.textContent = ""; resize(); save.set({ last: level().id });
  }
  /** 사람이 누른 방향. 앞 걸음이 끝나지 않았으면 차례를 기다린다 */
  function go(key, auto = false, repeat = false) {
    if (titled || over || k.paused || !L || (demo && !auto)) return; if (!auto && (queue.length || rew || drag || busy > performance.now())) { queue = enqueue(queue, key, repeat); return; } act(key);
  }
  function act(key) {
    if (over || !L) return; if (today.length >= level().len) { queue = dayFull(queue); return void (last() && stuck()); }
    const before = s; setBook(walk(book(), key)); show("step"); const me = days.length, g = folk[me], [dx, dz] = DIRS[key]; if (dx || dz) g.userData.face = Math.atan2(dx, dz);
    const moved = before.at[me] !== s.at[me]; if (!moved && key !== "W") { g.userData.bump = 1; anim(g, "Interact", { once: true, speed: 2.4 }); g.userData.rest = clock + .4; fx.bump(); const [x, y] = [before.at[me] % L.w + dx, Math.floor(before.at[me] / L.w) + dz], gate = W.parts.gates.find((q) => q.i === y * L.w + x && x >= 0 && x < L.w); if (gate) { gate.hit = 1; if (level().id === "one" && !days.length) k.tip("발판에서 내려오면 문이 닫힙니다. 발판 위에서 하루를 끝내 보세요."); } } else key === "W" ? fx.wait() : fx.step(today.length);
    busy = performance.now() + 105; live.textContent = announce(L, before, s, key, level().len - today.length); if (s.at[me] === L.goal) return win();
    const early = days.findIndex((_, n) => s.at[n] === L.goal && before.at[n] !== L.goal); if (early >= 0) k.tip(`${days.length > 1 ? `어제의 나 ${early + 1}이 ` : "어제의 내가 "}먼저 집에 왔습니다. 오늘의 내가 집에 와야 끝납니다.`);
    if (today.length === level().len) { queue = dayFull(queue); if (last()) stuck(); else if (!demo && !after.length) rest = .46; }
  }
  const stuck = () => k.tip("해가 졌습니다. 무르기로 되돌아가거나, 어제를 고쳐 보세요.");
  /** 사람이 누른 하루 끝내기. 먼저 누른 걸음을 다 걷고 나서 끝낸다 */
  function sleep() { if (demo || k.paused || drag) return; if (queue.length) queue = enqueue(queue, "E"); else nightfall(); }
  function nightfall() { // 오늘을 어제로 넘긴다
    if (over || last() || !today) return; calmDown(); rest = 0; const was = today.length; setBook(endDay(book())); busy = performance.now() + 300; fx.dawn(was); show("dawn"); rewind(was); say(); live.textContent = `${days.length + 1}일째 아침. ${last() ? "마지막 날입니다." : ""}`;
  }
  /** 하루를 거꾸로 감는다. 규칙은 이미 새 아침이고, 화면만 저녁에서 아침으로 되돌아온다 */
  function rewind(steps) {
    if (calm || !steps) { hour = 0; return; } const past = [...days], states = Array.from({ length: steps + 1 }, (_, t) => replay(L, past, t)); rew = { past, states, steps, t: steps, q: 0, long: .85 + steps * .045, from: hour, last: -1 }; folk[days.length].visible = false;
    folk.forEach((g, n) => { if (n < past.length) { anim(g, "Walking_A", { speed: -2.6, fade: .1 }); g.userData.rest = 0; g.userData.arrow.visible = false; } }); dotsM.count = 0; world(states[steps]);
  }
  // ---------- 시간 끌기: 하루 줄의 해를 잡으면 해와 그림자, 사람들이 그때로 돌아간다 ----------
  const pose = (states, i, f, walkers) => { const A = states[i], B = states[Math.min(states.length - 1, i + 1)]; for (let n = 0; n < walkers; n++) { const g = folk[n], u = g.userData, [ax, az] = spread(A.at, n), [bx, bz] = spread(B.at, n), x0 = W.X(A.at[n]) + ax, z0 = W.Z(A.at[n]) + az, x1 = W.X(B.at[n]) + bx, z1 = W.Z(B.at[n]) + bz; g.position.set(x0 + (x1 - x0) * f, 0, z0 + (z1 - z0) * f); u.t = 1; u.bump = 0; u.to.copy(g.position); if (Math.hypot(x1 - x0, z1 - z0) > .5) u.face = Math.atan2(x1 - x0, z1 - z0); } };
  /** 줄의 가로 자리를 걸음 수로 */
  const slotAt = (px) => { const a = strip.querySelector("i").getBoundingClientRect(); return (px - a.left) / a.width - .5; };
  function grab(n, t) {
    if (over || demo || titled || k.paused || !L) return false; if (rew) { rew = null; hour = 0; show("dawn"); } const was = book(), open = openDay(was, n); if (!open) return false;
    calmDown(); queue = []; rest = 0; const same = n === days.length, from = same ? today.length : open.line.length; setBook(upTo(open, open.line.length)); show("now"); const states = Array.from({ length: open.line.length + 1 }, (_, i) => replay(L, [...days, today], i)), goal = states.findIndex((q) => q.at[n] === L.goal);
    drag = { was, open, states, end: goal < 0 ? open.line.length : goal, t: from, to: from, speed: 0, last: -1, held: true, n }; folk.forEach((g, i) => { if (i <= n) { anim(g, "Walking_A", { fade: .1 }); g.userData.rest = 0; g.userData.arrow.visible = false; } }); dotsM.count = 0; pull(t); k.tip(""); return true;
  }
  const pull = (t) => { drag.to = Math.max(0, Math.min(drag.end, t)); };
  /** 손을 놓는다. 가까운 걸음에 맞춰 서고, 아니면 잡기 전으로 돌아간다 */
  function letGo(keep = true) { if (!drag) return; if (keep) { drag.held = false; drag.to = Math.round(drag.to); return; } setBook(drag.was); drag = null; hour = today.length / level().len; show("now"); say(); }
  function settle() {
    const d = drag; drag = null; setBook(upTo(d.open, d.to)); show("now"); hour = d.to / level().len; for (const g of folk) if (g.visible) anim(g, "Idle", { fade: .16 }); live.textContent = `${days.length + 1}일째, ${d.to}걸음. 남은 걸음 ${level().len - d.to}.`; say(); if (s.at[days.length] === L.goal) win();
  }
  function turnBack(dt) {
    const d = drag, was = d.t; d.t += (d.to - d.t) * (calm ? 1 : Math.min(1, dt * 16)); if (calm) d.t = Math.round(d.t); if (!d.held && Math.abs(d.t - d.to) < .03) d.t = d.to; const v = (d.t - was) / Math.max(dt, .001); d.speed += (v - d.speed) * Math.min(1, dt * 10); const i = Math.min(d.states.length - 1, Math.floor(d.t + 1e-6)); hour = d.t / level().len; pose(d.states, i, d.t - i, d.n + 1);
    for (let n = 0; n <= d.n; n++) { folk[n].userData.now?.setEffectiveTimeScale(Math.max(-4, Math.min(4, d.speed * .5))); if (Math.abs(v) > 1 && !calm) { const c = n === d.n ? [1.5, 1, .35] : (({ r, g, b }) => [r, g, b])(ghostM[n % 2].color), p = folk[n].position; glow.add({ x: p.x + (Math.random() - .5) * .3, y: .15 + Math.random() * .7, z: p.z + (Math.random() - .5) * .3, vx: 0, vy: .1, vz: 0, r: c[0], gr: c[1], b: c[2], life: .8, size: .09 }); } }
    for (let j = 0; j < d.end; j++) { const p = d.states[j].at[d.n]; if (p !== d.states[j + 1].at[d.n]) { const on = j < d.t ? 1 : .35; glow.mark(W.X(p), .14, W.Z(p), .3, 1.3 * on, .85 * on, .3 * on); } }
    if (i !== d.last) { if (d.last >= 0) fx.reel(i); d.last = i; world(d.states[i]); setBook(upTo(d.open, i)); timeline(i); } if (!d.held && d.t === d.to) settle();
  }
  /** 발판, 문, 금 간 바닥을 어느 때의 모습으로 */
  function world(q) { for (const p of W.parts.plates) p.down = q.at.includes(p.i); for (const g of W.parts.gates) g.open = isOpen(L, q, g.i); for (const c of W.parts.cracks) { c.broken = !!(q.broken >> L.cracks.indexOf(c.i) & 1); c.worn = false; } }
  function unwind(dt) {
    rew.q = Math.min(1, rew.q + dt / rew.long * (queue.length ? 3.5 : 1)); const e = rew.q * rew.q * (3 - 2 * rew.q), t = rew.t = rew.steps * (1 - e), i = Math.min(rew.steps - 1, Math.floor(t)), f = t - i, A = rew.states[i], B = rew.states[i + 1]; hour = rew.from * (1 - e);
    rew.past.forEach((d, n) => { const g = folk[n], u = g.userData, [ax, az] = spread(A.at, n), [bx, bz] = spread(B.at, n), x0 = W.X(A.at[n]) + ax, z0 = W.Z(A.at[n]) + az, x1 = W.X(B.at[n]) + bx, z1 = W.Z(B.at[n]) + bz; g.position.set(x0 + (x1 - x0) * f, 0, z0 + (z1 - z0) * f); u.t = 1; u.to.copy(g.position); if (Math.hypot(x1 - x0, z1 - z0) > .5) u.face = Math.atan2(x1 - x0, z1 - z0); const c = n === rew.past.length - 1 ? [1.5, 1, .35] : [ghostM[n % 2].color.r, ghostM[n % 2].color.g, ghostM[n % 2].color.b]; for (let j = 0; j < 2; j++) glow.add({ x: g.position.x + (Math.random() - .5) * .3, y: .15 + Math.random() * .7, z: g.position.z + (Math.random() - .5) * .3, vx: 0, vy: .1, vz: 0, r: c[0], gr: c[1], b: c[2], life: .8, size: .09 }); });
    for (let j = 0; j < rew.steps; j++) { const p = rew.states[j].at.at(-1); if (j < t && p !== rew.states[j + 1].at.at(-1)) glow.mark(W.X(p), .14, W.Z(p), .34, 1.3, .85, .3); } // 걸어온 길이 실처럼 감겨 들어간다
    if (i !== rew.last) { rew.last = i; world(A); timeline(i); }
    if (rew.q >= 1) { rew = null; show("dawn"); dazzle = 1; for (let j = 0; j < 44; j++) { const a = j / 44 * 6.283, [x, z] = [W.X(L.start), W.Z(L.start)]; glow.add({ x, y: .1, z, vx: Math.cos(a) * 2.6, vy: .12, vz: Math.sin(a) * 2.6, r: 1.8, gr: 1.25, b: .6, life: .9, size: .1, drag: 1.6 }); } }
  }
  function undo() {
    if (over || k.paused || demo || drag) return; if (queue.length) { queue = queue.slice(0, -1); return; } if (rew) { rew = null; hour = 0; show("dawn"); } const b = back(book()); if (!b) return; calmDown(); rest = 0; const same = b.days.length === days.length; setBook(b); show(same ? "back" : "dawn"); say(); live.textContent = `무름. 남은 걸음 ${level().len - today.length}.`; fx.undo();
  }
  function win() {
    over = true; wonAt = clock; replayAt = -1; const done = no, steps = today.length, best = steps <= level().answer.at(-1).length, was = Object.keys(save.get().done).length; save.set({ done: { ...save.get().done, [level().id]: Math.max(save.get().done[level().id] ?? 0, best ? 2 : 1) } }); undoB.disabled = endB.disabled = true; k.tip(""); fx.win(); const { home } = W.parts;
    later(200, () => { const g = folk[days.length]; anim(g, "Cheer", { once: true, speed: 1.2 }); g.userData.face = 0; g.userData.rest = Infinity; swirl(home.x, home.z, 0xffc04a, 40); });
    if (!calm) for (let i = 0; i < 34; i++) later(700 + i * 80, () => glow.add({ x: (Math.random() - .5) * (L.w + 2), y: -.1, z: (Math.random() - .5) * (L.h + 2), vx: .05, vy: .55 + Math.random() * .35, vz: 0, r: 2.4, gr: 1.25, b: .4, life: 5, size: .2, drag: 0, sway: .16 })); // 등불이 떠오른다
    const count = Object.keys(save.get().done).length, all = LEVELS.every((v) => save.get().done[v.id]), first = all && was < LEVELS.length, next = LEVELS[done + 1];
    later(calm ? 500 : 2300, () => { near = 1; if (!calm) again(); k.panel(first ? `<h2>모든 아침이 지나갔습니다</h2><p>스물네 번째 집에 불이 켜졌습니다.<br>어제의 나에게 고맙다고 말해 주세요.</p><div class="row"><button type="button" class="btn" data-go="list">판 고르기</button><button type="button" class="ghost" data-go="title">처음 화면</button></div>` : `<h2>${next ? "집에 왔습니다" : "마지막 판을 풀었습니다"}</h2><p>${days.length + 1}일 만에 도착했습니다. 오늘은 ${steps}걸음 걸었습니다.<br>${best ? `<b class="medal">가장 짧은 길</b>` : `가장 짧은 길은 ${level().answer.at(-1).length}걸음입니다.`}</p><div class="row"><button type="button" class="btn" data-go="${next ? "next" : "list"}">${next ? "다음 판" : "판 고르기"}</button><button type="button" class="ghost" data-go="again">다시 하기</button></div>`, (v) => { if (v === "next") load(done + 1); else if (v === "again") load(done); else if (v === "title") { load(done); title(); } else { list(); return true; } }, { kind: "won", wait: 350 }); });
  }
  /** 다 푼 뒤에는 모두의 하루를 뒤에서 되풀이해 보여 준다 */
  function again() { let t = 0; const tick = () => { replayAt = t; if (!over || !k.q(".over.won") || k.q(".over").hidden) return; if (t > today.length) { t = 0; show("dawn", 0); later(900, tick); return; } show(t ? "step" : "dawn", t); if (t++) later(300, tick); else later(700, tick); }; later(5200, tick); }
  function hint() { load(no); demo = true; const keys = [...(turned ? turnKeys(level().answer[0]) : level().answer[0])]; show("now"); say(); const next = () => { if (k.paused) return void later(300, next); if (keys.length) { busy = 0; go(keys.shift(), true); later(360, next); } else { demo = true; busy = 0; const d = today; nightfall(); demo = false; reorient(); if (d) { show("now"); say(); } } }; later(600, next); }

  // ---------- 판 고르기, 메뉴 ----------
  function list(done) {
    const d = save.get().done, count = Object.keys(d).length; let n = 0;
    k.panel(`<div class="maps"><h2>판 고르기</h2><p>${count ? `${LEVELS.length}판 가운데 ${count}판을 풀었습니다.` : "아무 판이나 골라도 됩니다."}</p>${CHAPTERS.map((c) => `<section><h3>${c.name}</h3><div>${c.levels.map((v, i) => { const id = n++, r = d[v.id] ?? 0; return `<button type="button" data-go="${id}" class="map${r ? " done" : ""}${id === no ? " here" : ""}"${id === no ? " data-first" : ""} aria-label="${c.name} ${i + 1}${r === 2 ? ", 가장 짧은 길로 풀었음" : r ? ", 풀었음" : ""}">${mini(v.rows)}<b>${i + 1}</b>${r ? `<i class="${r === 2 ? "sunny" : "ok"}"></i>` : ""}</button>`; }).join("")}</div></section>`).join("")}<div class="row"><button type="button" class="ghost" data-go="back">${titled ? "닫기" : over ? "다시 하기" : "계속하기"}</button></div></div>`, (v) => { if (v === "back") { if (done) { done(); return true; } if (over) load(no); return; } hideTitle(); load(+v); }, { esc: "back", kind: "plain" });
  }
  function menu() { k.panel(`<div class="menu"><h2>잠시 멈춤</h2>${k.volume()}<button type="button" class="btn" data-go="back">계속하기</button><button type="button" class="ghost" data-go="again">이 판 처음부터</button><button type="button" class="ghost" data-go="list">판 고르기</button><button type="button" class="ghost" data-go="hint">첫날의 답 보기</button><button type="button" class="ghost" data-go="rules">규칙과 조작</button><button type="button" class="ghost" data-go="title">처음 화면</button><a href="https://github.com/choijunhuk/yesterday-me">코드 보기</a></div>`, (v) => { if (v === "again") load(no); else if (v === "hint") hint(); else if (v === "title") { load(no); title(); } else if (v === "list") { list(menu); return true; } else if (v === "rules") { rules(); return true; } }, { esc: "back", kind: "plain" }); }
  function rules() { k.panel(`<div class="rules"><h2>규칙과 조작</h2><ul><li>하루에 걸을 수 있는 걸음이 정해져 있습니다. 하루가 끝나면 다시 같은 아침입니다. 오늘의 내가 집에 들어가야 끝납니다.</li><li>어제의 나는 어제 누른 방향을 그대로 되풀이합니다. 위쪽 줄에서 언제 어디로 가는지 볼 수 있습니다.</li><li>위쪽 줄의 해를 끌면 그때로 되감습니다. 지난날의 줄을 누르면 그날을 고쳐 쓰고, 뒤의 날들은 누른 방향 그대로 남습니다.</li><li>문은 무늬가 같은 발판과 이어져 있습니다. 발판을 밟고 있는 동안만 열리고, 붉은 문은 거꾸로 닫힙니다.</li><li>학 무늬 발판은 스위치입니다. 비어 있던 스위치를 밟을 때마다 이어진 문이 뒤바뀝니다.</li><li>금 간 바닥은 밟았다가 모두 떠나면 무너집니다. 화살표 바닥에는 그 방향으로만 들어설 수 있습니다.</li></ul><p>${touch ? "밀면 걷고, 나를 누르면 제자리에서 기다립니다." : "화살표 키나 WASD로 걷고, 스페이스로 기다립니다. Enter 하루 끝내기, Z 무르기, X 다시 걷기, R 처음부터, M 소리"}</p><div class="row"><button type="button" class="btn" data-go="ok">닫기</button></div></div>`, () => { menu(); return true; }, { esc: "ok", kind: "plain" }); }

  let held = false; const undoB = k.button("무르기", (e) => { if (held && e.detail) held = false; else undo(); }, "quiet"), endB = k.button("하루 끝내기", () => sleep(), "main"), focus = () => el.focus({ preventScroll: true }); for (const b of [undoB, endB]) b.addEventListener("click", (e) => { if (e.detail) focus(); });
  { let hold = 0; const off = () => clearInterval(hold); undoB.addEventListener("pointerdown", (e) => { off(); held = false; if (e.button) return; hold = setInterval(() => { if (undoB.disabled) return off(); held = true; undo(); }, 260); }); k.listen(window, "blur", off); for (const n of ["pointerup", "pointerleave", "pointercancel"]) undoB.addEventListener(n, off); k.onStop(off); } // 누르고 있으면 계속 무른다
  const KEY = { ArrowRight: "R", KeyD: "R", ArrowLeft: "L", KeyA: "L", ArrowDown: "D", KeyS: "D", ArrowUp: "U", KeyW: "U", Space: "W" };
  k.listen(window, "keydown", (e) => {
    root.classList.toggle("tabbing", e.code === "Tab");
    if (titled || k.paused || e.ctrlKey || e.metaKey || e.altKey) return; if (e.target === strip && reach(e)) return void e.preventDefault(); if (drag && e.code === "Escape") return letGo(false); const onButton = /^(BUTTON|A)$/.test(e.target.tagName);
    if (KEY[e.code] && !(onButton && e.code === "Space")) { e.preventDefault(); go(KEY[e.code], false, e.repeat); } else if (e.code === "KeyZ" || e.code === "Backspace") { e.preventDefault(); undo(); } else if (e.code === "KeyX") { e.preventDefault(); if (tail && !queue.length) go(tail[0]); }
    else if (e.code === "Enter" && !onButton && !e.repeat) sleep(); else if (e.code === "KeyR" && !e.repeat) load(no); else if (e.code === "Escape" && !e.repeat) demo ? load(no) : over ? 0 : menu();
  });
  /** 줄에 초점이 있을 때: 왼쪽 오른쪽은 시간, 위 아래는 날 */
  function reach(e) { const d = days.length, full = (today + tail).length, now = today.length, to = { ArrowLeft: [d, now - 1], ArrowRight: [d, now + 1], ArrowUp: [d - 1, now], ArrowDown: [d + 1, now], Home: [d, 0], End: [d, full] }[e.code]; if (!to) return false; if (!drag && to[1] >= 0 && grab(...to)) letGo(); return true; }
  let hand = null; k.listen(strip, "pointerdown", (e) => { if (hand !== null || e.button || drag) return; const row = [...strip.querySelectorAll("p")].map((p, n) => { const b = p.getBoundingClientRect(); return [Math.abs((b.top + b.bottom) / 2 - e.clientY), n]; }).sort((a, b) => a[0] - b[0])[0][1]; if (!grab(row, slotAt(e.clientX))) return; e.preventDefault(); hand = e.pointerId; strip.setPointerCapture(hand); strip.classList.add("held"); });
  k.listen(strip, "pointermove", (e) => { if (e.pointerId === hand && drag?.held) pull(slotAt(e.clientX)); });
  for (const n of ["pointerup", "pointercancel"]) k.listen(strip, n, (e) => { if (e.pointerId !== hand) return; hand = null; strip.classList.remove("held"); letGo(n === "pointerup"); if (n === "pointerup") focus(); });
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
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), aim = new THREE.Vector3(), at = new THREE.Vector3(); let swoop = 0, near = 0, close = 0, dazzle = 0;
  const fit = (r) => {
    if (!L) return; camera.fov = 28; if (titled) return stand(r);
    const h = k.board.clientHeight, w = k.board.clientWidth, row = strip.firstElementChild?.offsetHeight ?? 20, top = (strip.offsetTop + level().people * (row + 4) + 14) / h, bottom = (k.q(".foot").offsetHeight + 2) / h, tall = r < .9, [A, B] = W.size, pts = [];
    for (const x of [-1, 1]) { for (const z of [-1, 1]) pts.push([x * (L.w / 2 + .32), .1, z * (L.h / 2 + .3)]); pts.push([x * (A * (tall ? .93 : 1)), .1, 0], [x * L.w * .3, 1.4, -L.h / 2 + .5]); } pts.push([0, .1, B + .35], [0, .35, -B + .4]);
    frame(pts, 28, (tall ? 54 : 47) * Math.PI / 180, r, { side: 1 - 8 / w, top: 1 - top * 2, bottom: -1 + (r > 1.5 ? .05 : Math.min(.4, bottom)) * 2 }, eye, look);
  };
  /** 시작 화면의 자리. 넓은 화면에서는 판을 오른쪽에, 좁은 화면에서는 위에 둔다 */
  const stand = (r) => { r < .9 ? (eye.set(-2.4, 8.2, 20), look.set(0, -3.1, 0)) : (eye.set(-2.9, 3.5, 11), look.set(-1.55, .62, 0)); };
  /** 집에 오면 어제들이 빛이 되어 나에게 돌아온다 */
  function homecoming() { const me = folk[days.length].position; for (let n = 0; n < days.length; n++) { const p = folk[n].position, c = ghostM[n % 2].color; for (let j = 0; j < 3; j++) { const x = p.x + (Math.random() - .5) * .4, y = .1 + Math.random() * .8, z = p.z + (Math.random() - .5) * .4, l = .7 + Math.random() * .5; glow.add({ x, y, z, vx: (me.x - x) / l, vy: (.6 - y) / l + 1.1 * l, vz: (me.z - z) / l, g: 2.2, drag: 0, r: c.r * 2.4, gr: c.g * 2.4, b: c.b * 2.4, life: l, size: .11, bright: 1.5 }); } } }
  function resize() { S.size(fit); }
  const reorient = () => { if (!L || demo || over || turned === wantTurn()) return; if (drag) letGo(false); turned = !turned; setBook(turnBook(book(), turnKeys)); queue = turnQueue(queue); build(); show("now"); resize(); };
  let due = 0; const ro = new ResizeObserver(() => { cancelAnimationFrame(due); due = requestAnimationFrame(() => { if (!titled) reorient(); resize(); S.comp.render(); }); }); k.onStop(() => { ro.disconnect(); cancelAnimationFrame(due); });

  // ---------- 시작 화면 ----------
  const cover = document.createElement("div"); cover.className = "title"; cover.innerHTML = `<div class="copy"></div>`; root.insertBefore(cover, k.q(".over"));
  const SCENE = parse(["#.....G", ".a.S.b.", "#.....#"]);
  const hideTitle = () => { if (!titled) return; titled = false; calmDown(); cover.classList.add("off"); cover.inert = true; root.classList.remove("intro"); swoop = calm ? 0 : 1; };
  function title() {
    titled = true; const d = save.get(), n = Object.keys(d.done).length, c = cover.querySelector(".copy"); root.classList.add("intro"); cover.classList.remove("off"); cover.inert = false; calmDown(); rew = null; over = false; dotsM.count = 0; L = SCENE; swoop = 0; near = close = 0; glow.clear(); aim.set(0, 0, 0);
    for (const g of folk) g.traverse((o) => o.skeleton?.dispose()); W.build(L, 9, 12); folk = [0, 1, 2].map(person); [[1, 1, .45], [5, 1, -.45], [3, 1, .08]].forEach(([x, y, f], n) => { const g = folk[n], u = g.userData, me = n === 2; g.position.set(x - 3, 0, y - 1); u.to.copy(g.position); u.me = me; u.face = g.rotation.y = f; for (const [o, m] of me ? u.solid : u.soft) { o.material = m; o.castShadow = me; } u.ring.material = ringM[me ? 2 : n]; u.arrow.visible = u.tag.visible = false; g.visible = true; anim(g, "Idle"); }); W.parts.plates.forEach((p) => { p.down = true; }); resize();
    c.innerHTML = `<h2>어제의 나</h2><p>해가 지면 다시 같은 아침입니다.<br>어제의 내가 문을 열어 줍니다.</p><div class="row"><button type="button" class="btn" data-go="play">${n ? "이어하기" : "시작"}</button><button type="button" class="ghost" data-go="list">판 고르기</button></div>`; c.querySelector(".btn").focus({ preventScroll: true });
  }
  ro.observe(k.board); k.rest = () => (titled ? null : el); const enter = () => { hideTitle(); load(no); focus(); }; cover.addEventListener("click", (e) => { const v = e.target.closest("[data-go]")?.dataset.go; if (!v) return; sound.start(); fx.pick(); v === "list" ? list() : enter(); }); k.q("[data-menu]").addEventListener("click", () => (titled || over ? 0 : menu()));
  k.listen(root, "pointermove", (e) => { root.style.setProperty("--mx", (e.clientX / innerWidth - .5).toFixed(3)); root.style.setProperty("--my", (e.clientY / innerHeight - .5).toFixed(3)); });
  const start0 = LEVELS.findIndex((v) => !save.get().done[v.id]), old = LEVELS.findIndex((v) => v.id === save.get().last); load(old >= 0 && !save.get().done[LEVELS[old].id] ? old : Math.max(0, start0)); let mote = 0;
  k.loop((dt, t) => {
    S.watch(dt, fit); clock += dt; if (!titled && !k.paused) { if (rew) unwind(dt); if (drag) turnBack(dt); if (rest > 0 && (rest -= dt) <= 0) nightfall(); if (queue.length && !rew && !drag && busy <= performance.now()) { const [q, ...others] = queue; queue = others; q === "E" ? nightfall() : act(q); } } // 메뉴를 연 동안에는 하루도 넘어가지 않는다
    const len = level().len, since = clock - wonAt; let used = rew ? rew.t : drag ? drag.t : today.length, blaze = 0;
    if (titled) { hour = calm ? .7 : -.2 + (t * .042 + .3) % 1.2; used = hour * 12; blaze = .15; }
    else if (over && wonAt) { // 집에 오면 밤이 깊어지며 집에 불이 환해지고, 그다음 처음 보는 아침이 온다
      blaze = calm ? .5 : Math.min(1, since / .9) * (1 - .75 * Math.max(0, Math.min(1, (since - 3.4) / 2.6))); if (since < 2.9) hour += (1 - hour) * Math.min(1, dt * 3.2); else if (replayAt > 0) { hour += (replayAt / len - hour) * Math.min(1, dt * 4); used = replayAt; } else { if (hour > .5 && since < 3.4) hour = -.2; hour = Math.min(.06, hour + dt * .085); if (hour > .5) hour = 0; used = 0; }
    } else if (!rew && !drag) hour = hour < 0 ? Math.min(0, hour + dt * .14 * (today ? 6 : 1)) : hour + (today.length / len - hour) * Math.min(1, dt * 3.5);
    const ratio = k.board.clientWidth / Math.max(1, k.board.clientHeight); D.set(hour, ratio, t); dazzle = Math.max(0, dazzle - dt * 1.9); S.r.toneMappingExposure = .92 + dazzle * dazzle * .5; // 새 아침이 눈부시다
    D.u.spin.value = rew ? Math.sin(rew.q * Math.PI) : drag ? Math.min(1, Math.abs(drag.speed) * .1) : 0; D.u.spinAt.value = rew ? rew.q * rew.q * (3 - 2 * rew.q) : drag ? -hour : 0; if (!titled) strip.style.setProperty("--t", used.toFixed(3)); const gone = over && wonAt && replayAt < 0 ? Math.max(0, Math.min(1, (since - .7) / 1.3)) : 0; for (const m of ghostM) m.userData.u.gone.value = gone; if (gone > 0 && gone < 1 && !calm) homecoming(); W.tick(dt, t, { hour, used, blaze, still: calm });
    folk.forEach((g) => {
      if (!g.visible) return; const u = g.userData; u.mix.update(dt); if (u.t < 1) { u.t = Math.min(1, u.t + dt / .2); const q = 1 - (1 - u.t) ** 2; g.position.lerpVectors(u.from, u.to, q); g.position.y = Math.sin(u.t * Math.PI) * .05; } if (u.rest && clock > u.rest && u.t >= 1) { u.rest = 0; anim(g, "Idle", { fade: .16 }); if (u.look !== undefined && !u.me) u.face = u.look; }
      if (u.bump > 0) { u.bump = Math.max(0, u.bump - dt * 5); const q = Math.sin(u.bump * Math.PI) * .12; if (u.t >= 1) g.position.set(u.to.x + Math.sin(u.face) * q, 0, u.to.z + Math.cos(u.face) * q); }
      const d = u.face - g.rotation.y; g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 14); if (u.look !== undefined) u.arrow.rotation.y = u.look - g.rotation.y; u.tag.position.y = 1.28 + Math.sin(t * 2 + u.n) * .03;
      u.ring.visible = u.me || !(over && wonAt && replayAt < 0 && clock - wonAt > 1.6); u.tag.visible = !titled && !u.me && !(over && wonAt && replayAt < 0 && clock - wonAt > .8); if (!u.me && Math.random() < dt * 5) { const c = ghostM[u.n % 2].color; glow.add({ x: g.position.x + (Math.random() - .5) * .4, y: Math.random() * .8, z: g.position.z + (Math.random() - .5) * .4, vx: 0, vy: .35, vz: 0, r: c.r * 1.8, gr: c.g * 1.8, b: c.b * 1.8, life: .9, size: .05 }); }
    });
    if (!calm) mote += dt * 4; while (mote > 1) { mote--; glow.add({ x: (Math.random() - .5) * (L.w + 3), y: Math.random() * 1.6, z: (Math.random() - .5) * (L.h + 3), vx: .12, vy: .05, vz: 0, r: 1, gr: .85, b: .5, life: 5, size: .035, sway: .16, bright: .5 }); }
    glow.run(dt, t); glow.m.uniforms.px.value = S.r.domElement.height * 2; { const g = folk[titled ? 2 : days.length], n = D.air.night.value; lantern.intensity = n * 3.4 * (1 - blaze * .9); if (g?.visible) lantern.position.set(g.position.x + .25, .75, g.position.z + .3); } swoop = Math.max(0, swoop - dt / 1.5); close += ((over ? near : 0) - close) * Math.min(1, dt * 1.6); const z = swoop ** 3, me = titled ? null : folk[days.length]; at.set(0, 0, 0); if (me && !rew && !drag) at.set(me.position.x * .1, 0, me.position.z * .07); aim.lerp(at, Math.min(1, dt * 3)); camera.position.copy(eye).multiplyScalar(1 + z * .35 + (rew ? Math.sin(rew.q * Math.PI) * .07 : 0)).add(aim); if (titled && !calm) camera.position.x += Math.sin(t * .13) * .8; camera.position.y += z * 5 + (calm ? 0 : Math.sin(t * .31) * .1); camera.position.x += calm ? 0 : Math.sin(t * .22) * .2; at.copy(look).add(aim); if (W.parts.home) { spot.set(W.parts.home.x * .55, -.5, W.parts.home.z * .5 + 1.2); camera.position.lerp(spot.clone().add(eye.clone().multiplyScalar(.74)), close * .8); at.lerp(spot, close * .8); } camera.lookAt(at);
    S.grade.t.value = t % 10; S.comp.render();
  });
  title();
  return { stop: k.stop, k, S, D, W, enter, load, go, sleep, undo, hint, list, menu, title, turnKeys, set hour(v) { hour = v; }, get hour() { return hour; }, get rewinding() { return !!rew; }, get state() { return { book: book(), body: folk[days.length] && [onScreen(.05), onScreen(.8), onScreen(.05, 1)], gates: W.parts.gates.map((g) => [g.c, g.up]), queue, no, days, today, s, L, over, demo, turned, titled, len: level().len, people: level().people, id: level().id, mem: S.r.info.memory }; } };
}
