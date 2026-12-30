// 무대: 조명, 후처리, 입자. 게임 규칙은 모른다
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export { THREE };

export const load = (() => { const l = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); return (name) => l.loadAsync(new URL(`../assets/${name}.glb`, import.meta.url).href); })();

const plain = (g) => { const o = new THREE.BufferGeometry(); for (const n of ["position", "normal", "uv"]) { const a = g.attributes[n]; if (!a) continue; const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c); o.setAttribute(n, new THREE.BufferAttribute(f, a.itemSize)); } if (g.index) o.setIndex(Array.from(g.index.array)); return o.index ? o.toNonIndexed() : o; };
/** 부품을 늘어놓고 한 덩어리로 합쳐 한 번에 그린다 */
export function assemble(kitScene) {
  const parts = {}, list = []; kitScene.updateMatrixWorld(true); let map;
  kitScene.traverse((o) => { if (!o.name.startsWith("part")) return; const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), gs = []; o.traverse((m) => { if (!m.isMesh) return; map ??= m.material.map; gs.push(plain(m.geometry).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld))); }); parts[o.name.replace(/^part:?/, "")] = mergeGeometries(gs); });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  return {
    parts, get map() { return map; },
    put(name, x, y, z, turn = 0, size = .5, tilt = 0) { const g = parts[name]; if (!g) throw new Error("부품 없음: " + name); list.push(g.clone().applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(tilt, turn, 0)), new THREE.Vector3(size, size, size)))); },
    build(mat) { const m = new THREE.Mesh(mergeGeometries(list), mat); list.length = 0; m.castShadow = m.receiveShadow = true; return m; },
  };
}

const GRADE = { uniforms: { tDiffuse: { value: null }, t: { value: 0 }, hurt: { value: 0 }, dim: { value: 0 } }, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float t, hurt, dim; varying vec2 v;
  void main(){ vec2 c = v - .5; float r = dot(c, c); vec2 o = c * r * (.005 + hurt * .04); vec3 k = vec3(texture2D(tDiffuse, v + o).r, texture2D(tDiffuse, v).g, texture2D(tDiffuse, v - o).b);
    float l = dot(k, vec3(.299, .587, .114)); k = mix(vec3(l), k, 1.08); k = mix(k * vec3(.97, .99, 1.05) + vec3(.004, .006, .012), k * vec3(1.04, 1., .95), smoothstep(.05, .6, l)); k = mix(k, k * k * (3. - 2. * k), .22);
    k *= 1. - smoothstep(.25, .75, r) * .3; k = mix(k, k * vec3(1.2, .25, .2), hurt * smoothstep(.05, .5, r)); k *= 1. - dim;
    k += (fract(sin(dot(v * 917. + t, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .022; gl_FragColor = vec4(k, 1.); }` };

export function makeStage(holder, { low = false } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.25; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.domElement.tabIndex = 0; holder.append(r.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .5, 80);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 2 : 4 }), comp = new EffectComposer(r, rt);
  comp.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .6, .86); comp.addPass(bloom); const grade = new ShaderPass(GRADE); comp.addPass(new OutputPass()); comp.addPass(grade);
  let pr = Math.min(devicePixelRatio || 1, low ? 1.4 : 1.75), n = 0, spent = 0, fixed = /[?&]q=high/.test(location.search);
  const size = (fit) => { const w = holder.clientWidth, h = holder.clientHeight; if (!w || !h) return; r.setPixelRatio(pr); r.setSize(w, h, false); comp.setPixelRatio(pr); comp.setSize(w, h); camera.aspect = w / h; fit?.(w / h); camera.updateProjectionMatrix(); };
  return { r, scene, camera, comp, bloom, grade: grade.uniforms, size,
    /** 느린 기기에서는 해상도를 낮춘다 */
    watch(dt, fit) { if (fixed) return; spent += dt; if (++n < 70) return; const a = spent / n; n = spent = 0; if (a < .024) return; if (pr > .8) pr *= .8; else return; size(fit); },
    dispose() { for (const p of comp.passes) p.dispose?.(); comp.dispose(); r.dispose(); } };
}

/** 불씨, 먼지, 파편을 한꺼번에 그리는 입자 */
export function sparks(scene, max = 900) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), siz = new Float32Array(max), P = [], marks = [], g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("c", new THREE.BufferAttribute(col, 4)); g.setAttribute("s", new THREE.BufferAttribute(siz, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 } }, vertexShader: "attribute vec4 c; attribute float s; varying vec4 k; uniform float px; void main(){ k = c; vec4 p = modelViewMatrix * vec4(position, 1.); gl_PointSize = s * px / -p.z; gl_Position = projectionMatrix * p; }", fragmentShader: "varying vec4 k; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., 0., d); gl_FragColor = vec4(k.rgb * k.a * (a * a + smoothstep(.35, 0., d)), 1.); }" });
  const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o);
  return { o, m, /** 이번 장면에만 켜지는 빛무리 */ mark(x, y, z, size, r, gr, b) { marks.push(x, y, z, size, r, gr, b); }, clear() { P.length = 0; }, add(q) { if (P.length >= max) P.shift(); P.push({ g: 0, drag: 1, size: .1, life: 1, sway: 0, ...q, age: 0 }); },
    run(dt, t) { let i = 0; for (let j = P.length - 1; j >= 0; j--) { const p = P[j]; p.age += dt; if (p.age >= p.life) { P.splice(j, 1); continue; } p.vy -= p.g * dt; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= p.g ? 1 : k; p.vz *= k; p.x += (p.vx + Math.sin(t * 2 + j) * p.sway) * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.floor !== undefined && p.y < p.floor) { p.y = p.floor; p.vy *= -.35; p.vx *= .6; p.vz *= .6; } }
      for (const p of P) { const a = p.age / p.life, f = Math.min(1, a * 8) * (1 - a); pos.set([p.x, p.y, p.z], i * 3); col.set([p.r, p.gr, p.b, f * (p.bright ?? 1)], i * 4); siz[i] = p.size * (p.grow ? 1 + a * p.grow : 1); i++; }
      for (let j = 0; j < marks.length && i < max; j += 7) { pos.set(marks.slice(j, j + 3), i * 3); siz[i] = marks[j + 3]; col.set([marks[j + 4], marks[j + 5], marks[j + 6], 1], i * 4); i++; } marks.length = 0;
      g.setDrawRange(0, i); for (const n of ["position", "c", "s"]) g.attributes[n].needsUpdate = true; } };
}
