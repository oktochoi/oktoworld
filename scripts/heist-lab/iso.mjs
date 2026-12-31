/** 등각 카메라의 수. 손으로 유도한 식과 Three.js의 행렬이 같은지 견준다. node scripts/heist-lab/iso.mjs */
import { writeFileSync } from "node:fs";
import * as THREE from "three";
import { toFloor } from "../../features/games/time-thief/input.ts";
import { createRandom } from "../../engines/random.ts";

const round = (v, n = 4) => +v.toFixed(n);
const high = 5;
const ratio = 1.6;
const cam = new THREE.OrthographicCamera(-high * ratio, high * ratio, high, -high, 0.1, 120);
cam.position.set(1, 1, 1).multiplyScalar(30);
cam.lookAt(0, 0, 0);
cam.updateMatrixWorld();
const random = createRandom(4);
// 화면 오른쪽 = (x - z)/√2, 화면 위 = (2y - x - z)/√6.
let worst = 0;
for (let i = 0; i < 100000; i++) {
  const [x, y, z] = [random() * 20 - 10, random() * 4, random() * 20 - 10];
  const p = new THREE.Vector3(x, y, z).project(cam);
  worst = Math.max(worst, Math.abs(p.x * high * ratio - (x - z) / Math.SQRT2), Math.abs(p.y * high - (2 * y - x - z) / Math.sqrt(6)));
}
const long = (v) => {
  const p = new THREE.Vector3(...v).project(cam);
  return Math.hypot(p.x * high * ratio, p.y * high);
};
// 화면에서 막대가 가리킨 쪽과 실제로 걸어간 쪽의 어긋남.
const miss = (fix) => {
  let [most, at, sum] = [0, 0, 0];
  for (let d = 0; d < 360; d++) {
    const a = (d * Math.PI) / 180;
    const [x, z] = toFloor(Math.cos(a), Math.sin(a), fix);
    const seen = Math.atan2((x + z) / Math.sqrt(6), (x - z) / Math.SQRT2);
    const e = Math.abs(Math.atan2(Math.sin(seen - a), Math.cos(seen - a))) * (180 / Math.PI);
    sum += e;
    if (e > most) [most, at] = [e, d];
  }
  return { most: round(most, 1), at, mean: round(sum / 360, 1) };
};
// 24비트 깊이 한 칸이 세계의 얼마인가. 가까운 면과 먼 면은 같게 둔다.
const [near, far] = [0.1, 120];
const bit = 2 ** -24;
const depth = [1, 10, 52, 110].map((d) => ({
  at: d,
  ortho: (far - near) * bit,
  perspective: (bit * d * d * (far - near)) / (far * near),
}));
// 칸의 앞뒤(x + z)만 보고 화가처럼 차례로 그릴 때, 두 칸 이상 긴 물건에서 틀리는 짝.
let [pairs, wrong] = [0, 0];
while (pairs < 100000) {
  const box = () => {
    const [w, d] = [1 + random.int(5), 1 + random.int(5)];
    const slim = random() < 0.5 ? [w, 1] : [1, d];
    const [x, z] = [random.int(14), random.int(14)];
    return { x0: x, z0: z, x1: x + slim[0], z1: z + slim[1] };
  };
  const [a, b] = [box(), box()];
  if (a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1) continue;
  // 화면에서 바닥의 그림자가 겹치는 짝만 센다.
  const span = (q) => [q.x0 - q.z1, q.x1 - q.z0];
  const [p, r] = [span(a), span(b)];
  if (p[1] <= r[0] || r[1] <= p[0]) continue;
  // 참: 어느 축으로든 완전히 앞에 있으면 앞이다.
  const front = (m, n) => m.x0 >= n.x1 || m.z0 >= n.z1;
  if (front(a, b) === front(b, a)) continue;
  pairs++;
  const key = (q) => q.x0 + q.x1 + q.z0 + q.z1;
  if (key(a) === key(b) || key(a) > key(b) !== front(a, b)) wrong++;
}
const out = {
  worst, axis: { x: round(long([1, 0, 0])), y: round(long([0, 1, 0])), z: round(long([0, 0, 1])), want: round(Math.sqrt(2 / 3)) },
  tile: { wide: round(new THREE.Vector3(1, 0, -1).length() * 1), high: round(long([1, 0, 1])), across: round(long([1, 0, -1])) },
  pitch: round((Math.asin(1 / Math.sqrt(3)) * 180) / Math.PI, 3),
  view: Array.from(cam.matrixWorldInverse.elements, (v) => round(v)), projection: Array.from(cam.projectionMatrix.elements, (v) => round(v, 5)),
  stick: { plain: miss(false), fixed: miss(true) }, depth, painter: { pairs, wrong, share: round((100 * wrong) / pairs, 1) },
};
writeFileSync(new URL("./results/iso.json", import.meta.url), `${JSON.stringify(out, null, 2)}\n`);
console.log(JSON.stringify(out));
