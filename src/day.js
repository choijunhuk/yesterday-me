// 하루의 빛: 아침, 한낮, 노을, 밤. 걸음을 쓴 만큼 시각이 흐르고, 해와 하늘과 그림자가 모두 여기서 나온다
import { THREE } from "./stage3d.js";
// [때, 해의 색, 세기, 높이(도), 방위(도), 하늘 위, 하늘 아래, 하늘빛 세기]. 방위는 왼쪽이 음수이고, 해는 늘 판 너머에 있다
const KEYS = [
  [-.2, 0xa9c2ff, 1.5, 48, -34, 0x0a1236, 0x2a4680, .95], // 해 뜨기 전
  [-.12, 0xff8a6a, .25, 5, -78, 0x2a3676, 0xa8688a, .55],
  [-.05, 0xffa07c, 1.7, 12, -72, 0x6f93c4, 0xffb99c, .85],
  [0, 0xffc894, 2.7, 26, -64, 0x7cc0dc, 0xffcfb4, 1.0],
  [.28, 0xfff1da, 2.75, 60, -14, 0x46a2d8, 0xcdeef0, .98],
  [.5, 0xffc06a, 3.2, 34, 38, 0x5c93c8, 0xffd488, 1.0],
  [.68, 0xff7a30, 3.7, 15, 62, 0x6c4f9c, 0xff8a3c, 1.0],
  [.79, 0xff4f2a, 3.4, 9, 72, 0x4a3a8c, 0xff5a38, .92],
  [.87, 0xe04a70, .8, 6, 78, 0x282a70, 0xc8486c, .85],
  [.895, 0x9db8ff, .2, 40, -38, 0x1c2560, 0x7c4c84, .85],
  [1, 0xa9c2ff, 1.5, 48, -34, 0x0a1236, 0x2a4680, .95],
];
const FRAG = `varying vec2 v; uniform vec3 skyHi, skyLo, nextHi, nextLo, sunC; uniform vec2 sunAt, moonAt; uniform float night, late, big, ratio, spin, spinAt, t, sunOn; float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){
  vec2 q = v * vec2(ratio, 1.), s = q - sunAt * vec2(ratio, 1.), m = q - moonAt * vec2(ratio, 1.); float side = smoothstep(.25, -.95, v.x + (v.y - .2) * -.25), dark = mix(night, late, side); // 해의 반대쪽 하늘에는 밤이 먼저 와 있다
  vec3 c = mix(mix(skyLo, skyHi, smoothstep(-1.1, 1., v.y)), mix(nextLo, nextHi, smoothstep(-1.2, .7, v.y)), side) * 1.12; float r = length(s) / big;
  c += sunC * sunOn * (exp(-r * 1.5) * (.22 + (big - 1.) * .45) + exp(-r * 6.) * .5) + mix(vec3(1.), sunC, .35) * sunOn * smoothstep(.092, .086, r) * 2.2;
  for (int i = 1; i < 5; i++) c += sunC * sunOn * smoothstep(.006, .0, abs(r - .1 - float(i) * .085)) * .16 / float(i); // 해를 두른 눈금 고리
  // 별. 되감는 동안에는 하늘이 돌아간 자국이 가는 활꼴로 남는다
  vec2 k = q - vec2(0., 1.15); float R = length(k), a = atan(k.x, -k.y) / 6.2832, ring = floor(R * 22.), w = 26. + ring * 3., x = a * w + h(vec2(ring, 3.)) * 9., id = floor(x), dv = (fract(R * 22.) - .3 - .4 * h(vec2(id, ring + 5.))) / 22., du = (fract(x) - .5) * 6.2832 * R / w, sz = .0016 + .0026 * h(vec2(ring, id));
  float star = step(.62, h(vec2(id, ring))) * smoothstep(sz, sz * .3, length(vec2(du, dv))) * dark * (.7 + .3 * sin(t * 2. + id * 5.));
  float w2 = 3. + floor(ring * .5), y = a * w2 + h(vec2(ring, 8.)) * 7. + spinAt * 1.6, f = fract(y), arc = step(.45, h(vec2(floor(y), ring + 2.))) * smoothstep(.0032, .0008, abs(dv)) * f * f * smoothstep(1., .985, f) * spin;
  c += vec3(.85, .93, 1.) * star + mix(vec3(1.), sunC, .5) * arc * (.35 + .5 * night);
  float mr = length(m); c += vec3(.75, .86, 1.) * max(night, late * late) * (smoothstep(.075, .07, mr) * smoothstep(.052, .058, length(m - vec2(.035, .018))) * 1.3 + exp(-mr * 5.) * .12);
  gl_FragColor = vec4(c, 1.);
}`;
export function makeDay(scene, small) {
  const C = (n) => ({ value: new THREE.Color(n) }), air = { skyHi: C(0), skyLo: C(0), night: { value: 0 }, sunD: { value: new THREE.Vector3(0, 1, 0) }, sheen: C(0), occ: { value: null }, occAt: { value: new THREE.Vector4(0, 0, 1, 1) } };
  const sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1), fill = new THREE.DirectionalLight(0xffffff, .5); fill.position.set(-2, 6, 9);
  sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 50 }); sun.shadow.normalBias = .035; sun.shadow.bias = -.0005; sun.shadow.radius = 4; scene.add(hemi, sun, sun.target, fill);
  const u = { skyHi: air.skyHi, skyLo: air.skyLo, nextHi: C(0), nextLo: C(0), late: { value: 0 }, big: { value: 1 }, night: air.night, sunC: C(0), sunAt: { value: new THREE.Vector2() }, moonAt: { value: new THREE.Vector2() }, sunOn: { value: 1 }, ratio: { value: 1 }, spin: { value: 0 }, spinAt: { value: 0 }, t: { value: 0 } };
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: "varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 1., 1.); }", fragmentShader: FRAG })); back.frustumCulled = false; back.renderOrder = -10; scene.add(back);
  const A = new THREE.Color(), B = new THREE.Color(), mix = (o, a, b, q) => o.copy(A.setHex(a)).lerp(B.setHex(b), q);
  return {
    air, u, sun,
    /** hour: 0 아침에서 1 밤까지, 음수는 해 뜨기 전. ratio는 화면의 가로세로 비 */
    set(hour, ratio, t) {
      const at = (v) => { let i = 1; while (i < KEYS.length - 1 && KEYS[i][0] < v) i++; const a = KEYS[i - 1], b = KEYS[i]; return [a, b, Math.max(0, Math.min(1, (v - a[0]) / (b[0] - a[0])))]; }, [a, b, q] = at(hour), n = (j) => a[j] + (b[j] - a[j]) * q, step = (p, r, v) => { const k = Math.max(0, Math.min(1, (v - p) / (r - p))); return k * k * (3 - 2 * k); };
      const dusk = step(.56, .8, hour), next = at(Math.min(1, hour + dusk * .24)); mix(u.nextHi.value, next[0][5], next[1][5], next[2]); mix(u.nextLo.value, next[0][6], next[1][6], next[2]);
      mix(sun.color, a[1], b[1], q); sun.intensity = n(2); const el = n(3) * Math.PI / 180, az = n(4) * Math.PI / 180; sun.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el) * .55 - .22).normalize().multiplyScalar(22);
      mix(air.skyHi.value, a[5], b[5], q); mix(air.skyLo.value, a[6], b[6], q); hemi.color.copy(air.skyHi.value).lerp(air.skyLo.value, .35); hemi.color.lerp(A.setHex(0xe8fff4), .3).lerp(A.setHex(0x6f7cff), dusk * .55 * (1 - step(.86, 1, hour))); // 노을에는 그늘이 푸르러야 주홍빛이 산다
      hemi.groundColor.copy(air.skyLo.value).multiplyScalar(.7); hemi.intensity = n(7) * 1.25; fill.color.copy(air.skyLo.value).lerp(A.setHex(0xffffff), .4).lerp(A.setHex(0x7f9cff), dusk * .75); fill.position.set(-2 - dusk * 7, 6 - dusk * 2, 9 - dusk * 5); fill.intensity = n(7) * (.62 + dusk * .35);
      air.night.value = hour < 0 ? step(-.03, -.16, hour) : step(.76, .95, hour); u.late.value = hour < 0 ? air.night.value : step(.62, .82, hour); u.big.value = 1 + step(.5, .8, hour) * .75; u.sunC.value.copy(sun.color); air.sunD.value.copy(sun.position).normalize(); air.sheen.value.copy(sun.color).multiplyScalar(dusk * u.big.value * .6 * Math.max(0, Math.min(1, (.93 - hour) / .12))); u.sunOn.value = Math.max(0, Math.min(1, (.91 - hour) / .04, (hour + .14) / .05)); u.ratio.value = ratio; u.t.value = t % 1000;
      const w = Math.min(1.12, hour / .8), tall = ratio < .9, an = Math.PI * (1 - w); u.sunAt.value.set(Math.cos(an) * (tall ? .78 : .84), (tall ? .42 : .02) + Math.sin(an) * (tall ? .3 : .78)); u.moonAt.value.set(tall ? -.62 : -.76, tall ? .62 : .5);
    },
  };
}
