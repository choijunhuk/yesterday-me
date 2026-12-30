// 카메라 맞춤. 판의 모든 점이 화면 안의 정한 띠에 들어오는 가장 가까운 자리를 구한다
import { THREE } from "./stage3d.js";
const v = new THREE.Vector3(), f = new THREE.Vector3(), u = new THREE.Vector3();
export function frame(points, fov, pitch, ratio, { side = 1, top = .8, bottom = -.8 }, eye, look) {
  const ty = Math.tan(fov * Math.PI / 360), tx = ty * ratio * side, a = top * ty, b = -bottom * ty; f.set(0, -Math.sin(pitch), -Math.cos(pitch)); u.set(0, Math.cos(pitch), -Math.sin(pitch));
  let far = Infinity, low = -Infinity, high = Infinity; for (const [x, y, z] of points) { v.set(0, y, z); const Y = v.dot(u), Z = v.dot(f); far = Math.min(far, Z - Math.abs(x) / tx); low = Math.max(low, Y - a * Z); high = Math.min(high, Y + b * Z); }
  const zc = Math.min(far, (high - low) / (a + b)), yc = (low + a * zc + high - b * zc) / 2; eye.copy(f).multiplyScalar(zc).addScaledVector(u, yc); look.copy(eye).addScaledVector(f, eye.y / Math.sin(pitch));
}
