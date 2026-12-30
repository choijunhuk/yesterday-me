// 흙: 작은 덩어리에 색과 빛을 입혀 하나로 합치고, 유약을 바른다. 이 세계의 것은 모두 여기서 구워 낸다
import { THREE } from "./stage3d.js";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), Z = new THREE.Vector3(), C = new THREE.Color();

export function forge() {
  const list = [];
  const self = {
    /** color는 색 하나이거나 (x, y, z)로 색을 고르는 함수. glow는 스스로 내는 빛(음수면 밤에만), gloss는 유약의 윤기 */
    add(geo, color, x = 0, y = 0, z = 0, { turn = [0, 0, 0], size = 1, glow = 0, gloss = .6 } = {}) {
      const src = geo.index ? geo.toNonIndexed() : geo, g = new THREE.BufferGeometry(); for (const n of ["position", "normal"]) g.setAttribute(n, src.attributes[n].clone());
      const s = Array.isArray(size) ? size : [size, size, size]; g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(...turn)), Z.set(...s)));
      const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), fx = new Float32Array(n * 2), fn = typeof color === "function"; C.set(fn ? 0 : color);
      for (let i = 0; i < n; i++) { if (fn) C.set(color(p.getX(i), p.getY(i), p.getZ(i))); col.set([C.r, C.g, C.b], i * 3); fx[i * 2] = glow; fx[i * 2 + 1] = gloss; }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("fx", new THREE.BufferAttribute(fx, 2)); list.push(g); return self;
    },
    box: (w, h, d, c, x, y, z, o) => self.add(slab(w, d, h, o?.r ?? .03), c, x, y, z, o),
    rod: (a, b, h, c, x, y, z, o = {}) => self.add(new THREE.CylinderGeometry(a, b, h, o.sides ?? 16), c, x, y, z, o),
    ball: (r, c, x, y, z, o = {}) => self.add(new THREE.SphereGeometry(r, o.sides ?? 16, 12), c, x, y, z, o),
    /** 이미 구운 덩어리를 옮겨 붙인다 */
    paste(g, x, y, z, k = 1) { list.push(g.applyMatrix4(M.compose(P.set(x, y, z), Q.identity(), Z.setScalar(k)))); return self; },
    done() { const g = mergeGeometries(list); list.length = 0; return g; },
  };
  return self;
}
/** 모서리를 둥글린 판. 밑면이 y=0 */
export function press(shape, high, soft = .03, steps = 3) { const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(.001, high - soft * 2), bevelEnabled: soft > 0, bevelThickness: soft, bevelSize: soft, bevelOffset: -soft, bevelSegments: steps, curveSegments: 10 }).translate(0, 0, soft).rotateX(-Math.PI / 2), o = toCreasedNormals(g, .75), p = o.attributes.position, n = o.attributes.normal; for (let i = 0; i < p.count; i += 3) if (Math.abs(p.getY(i) - high) + Math.abs(p.getY(i + 1) - high) + Math.abs(p.getY(i + 2) - high) < 1e-4) for (let j = 0; j < 3; j++) n.setXYZ(i + j, 0, 1, 0); return o; } // 넓은 윗면에는 모서리의 둥근 결이 번지지 않게 한다
const boxes = new Map();
function slab(w, d, h, r) { const key = [w, d, h, r].join(); if (!boxes.has(key)) { const s = new THREE.Shape(), a = w / 2, b = d / 2, q = Math.min(r, a * .9, b * .9); s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.quadraticCurveTo(a, -b, a, -b + q); s.lineTo(a, b - q); s.quadraticCurveTo(a, b, a - q, b); s.lineTo(-a + q, b); s.quadraticCurveTo(-a, b, -a, b - q); s.lineTo(-a, -b + q); s.quadraticCurveTo(-a, -b, -a + q, -b); boxes.set(key, press(s, h, Math.min(r * .7, h * .4), 2)); } return boxes.get(key); }

/** 발판과 문의 다섯 모양: 동그라미, 세모, 네모, 가위표, 마름모 */
export function sign(k, r) {
  const s = new THREE.Shape(), poly = (p) => { p.forEach(([x, y], i) => { const [a, b] = p.at(i - 1), [c, d] = p[(i + 1) % p.length], q = Math.min(.3, .09 * r / Math.hypot(a - x, b - y) * 2), w = Math.min(.3, .09 * r / Math.hypot(c - x, d - y) * 2), A = [x + (a - x) * q, y + (b - y) * q], B = [x + (c - x) * w, y + (d - y) * w]; i ? s.lineTo(...A) : s.moveTo(...A); s.quadraticCurveTo(x, y, ...B); }); s.closePath(); };
  if (k === "a") s.absarc(0, 0, r, 0, Math.PI * 2); else if (k === "b") poly([90, 210, 330].map((d) => [Math.cos(d * Math.PI / 180) * r * 1.2, Math.sin(d * Math.PI / 180) * r * 1.2 - r * .18]));
  else if (k === "c") poly([[-.88, -.88], [.88, -.88], [.88, .88], [-.88, .88]].map(([x, y]) => [x * r, y * r])); else if (k === "t") poly([[0, -1.18], [1.18, 0], [0, 1.18], [-1.18, 0]].map(([x, y]) => [x * r, y * r]));
  else { const t = .3, o = [[t, t], [1.1, t], [1.1, -t], [t, -t], [t, -1.1], [-t, -1.1], [-t, -t], [-1.1, -t], [-1.1, t], [-t, t], [-t, 1.1], [t, 1.1]].reverse(); poly(o.map(([x, y]) => [(x - y) * .7071 * r, (x + y) * .7071 * r])); }
  return s;
}

/** 유약의 잔금(빙렬)과 흙의 얼룩. 빨강은 금, 초록은 얼룩 */
function crackle(n = 512) {
  const rnd = ((a) => () => (a = (a * 16807) % 2147483647) / 2147483647)(91), pts = Array.from({ length: 90 }, () => [rnd() * n, rnd() * n]), d = new Uint8Array(n * n * 4), wrap = (v) => Math.abs(v) > n / 2 ? n - Math.abs(v) : Math.abs(v), G = 24, blot = Float32Array.from({ length: G * G }, rnd), s = (v) => v * v * (3 - 2 * v);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = 1e9, b = 1e9; const wx = x + Math.sin(y * .05) * 3, wy = y + Math.sin(x * .061) * 3; for (const [px, py] of pts) { const q = wrap(wx - px) ** 2 + wrap(wy - py) ** 2; if (q < a) { b = a; a = q; } else if (q < b) b = q; }
    const X = x / n * G, Y = y / n * G, i = X | 0, j = Y | 0, u = s(X - i), v = s(Y - j), at = (p, q) => blot[(q % G) * G + p % G], m = (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
    d.set([Math.max(0, 1 - (Math.sqrt(b) - Math.sqrt(a)) / 2.2) * 255, m * 255, 0, 255], (y * n + x) * 4);
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/** 유약 재질을 만드는 곳. air는 시각에 따라 바뀌는 빛이고, 하늘이 유약에 비친다 */
export function kiln(air) {
  const crack = { value: crackle() };
  return ({ on = { value: 0 }, ...more } = {}) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, ...more });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, air, { crack, on });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 fx; varying vec2 vFx; varying vec3 vW, vN;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFx = fx; { mat4 k = modelMatrix;\n#ifdef USE_INSTANCING\nk = k * instanceMatrix;\n#endif\nvW = (k * vec4(position, 1.)).xyz; vN = normalize(mat3(k) * normal); }");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vFx; varying vec3 vW, vN; uniform sampler2D crack, occ; uniform vec4 occAt; uniform vec3 skyHi, skyLo; uniform float night, on;")
        .replace("#include <map_fragment>", `vec2 cu = abs(vN.y) > .6 ? vW.xz : abs(vN.x) > abs(vN.z) ? vW.zy : vW.xy; vec4 ck = texture2D(crack, cu * .3); diffuseColor.rgb *= (1. - ck.r * .16 * vFx.y) * (.95 + ck.g * .1);
          float shut = texture2D(occ, (vW.xz - occAt.xy) * occAt.zw).r; diffuseColor.rgb *= mix(1., mix(.5, 1., smoothstep(0., .3, vW.y)), shut * step(-.3, vW.y) * (1. - smoothstep(.27, .3, vW.y)));`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughness - vFx.y * .1 + ck.g * .08, .12, 1.);")
        .replace("#include <opaque_fragment>", "{ vec3 V = normalize(cameraPosition - vW), R = reflect(-V, normalize(vN)); float f = .03 + .5 * pow(1. - max(0., dot(V, normalize(vN))), 4.); outgoingLight += mix(skyLo, skyHi, smoothstep(-.1, .8, R.y)) * f * vFx.y; float g = vFx.x < 0. ? -vFx.x * night : vFx.x; outgoingLight += diffuseColor.rgb * (g * (1. + on * 1.6) + .09); }\n#include <opaque_fragment>");
    };
    m.customProgramCacheKey = () => "glaze"; return m;
  };
}

/** 인물. 오늘의 나는 유약을 바른 인형이고, 어제의 나는 속이 비치는 유리다. 유리에는 번호마다 다른 결이 있다 */
export function figure(src, air, glass = null, grain = 0) {
  const m = src.clone(); m.roughness = .5; m.metalness = 0; const u = { gc: { value: new THREE.Color(glass ?? 0) }, gone: { value: 0 } }; if (glass !== null) { m.transparent = true; m.depthWrite = true; m.map = null; m.color.set(glass); }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, air, u); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; uniform vec3 skyHi, skyLo, gc; uniform float night, gone;")
      .replace("#include <map_fragment>", glass !== null ? "" : "#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .55, .15))) * vec3(1.15, 1.02, .86), .18) * 1.12;")
      .replace("#include <opaque_fragment>", glass !== null ? `float fr = pow(1. - max(0., dot(normalize(vViewPosition), normal)), 1.7), band = ${grain ? "smoothstep(.3, .22, length(fract(vec2(vW.x + vW.z, vW.y) * 9.) - .5))" : "smoothstep(.36, .44, abs(fract(vW.y * 8.) - .5))"}; outgoingLight = mix(gc * (.62 + .5 * outgoingLight), mix(gc, vec3(1.), .6) * 1.5, clamp(fr + band * .3, 0., 1.)); diffuseColor.a = clamp(.42 + fr * .6 + band * .18, 0., .97) * (1. - gone);\n#include <opaque_fragment>`
        : "float fr = pow(1. - max(0., dot(normalize(vViewPosition), normal)), 3.); outgoingLight += mix(skyLo, vec3(1., .86, .6), .3) * fr * .55 + diffuseColor.rgb * night * .22;\n#include <opaque_fragment>"); };
  m.customProgramCacheKey = () => "figure" + (glass !== null ? "g" + grain : ""); m.userData.u = u; return m;
}
