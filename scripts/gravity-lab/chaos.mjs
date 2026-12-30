/**
 * 삼체의 민감함, softening의 영향, 시간 간격을 바꾸는 방법을 비교한다.
 *   node scripts/gravity-lab/chaos.mjs
 */
import { circularSpeed, measure } from "../../engines/gravity/diagnostics.ts";
import { directForces } from "../../engines/gravity/forces.ts";
import { rungeKutta4, velocityVerlet } from "../../engines/gravity/integrators.ts";
import { AU, G, STEP, YEAR } from "../../engines/gravity/units.ts";
import { World } from "../../engines/gravity/world.ts";

const star = (x, y, vx, vy, mass = 700) => ({ kind: "star", mass, radius: 1, x, y, vx, vy });
const build = (...bodies) => {
  const world = new World(4);
  bodies.forEach((body) => world.add(body));
  return world;
};

/**
 * 별 둘이 0.7까지 스치는 순간이 있어 간격이 넓으면 그때 계산이 깨진다.
 * 1/960초로는 에너지가 140배 틀렸고, 1/15360초에서 백만분의 2 안쪽이 된다.
 * 에너지 오차를 함께 적어 혼돈과 계산 실수를 구분한다.
 */
const FINE = 15360;
function diverge(make, index, years) {
  const [a, b] = [make(0), make(1e-6)];
  const e0 = measure(a).energy;
  const marks = [];
  for (let i = 1; i <= FINE * years * YEAR; i++) {
    rungeKutta4(a, 1 / FINE, directForces);
    rungeKutta4(b, 1 / FINE, directForces);
    if (i % (FINE * YEAR) === 0) marks.push(Math.hypot(a.x[index] - b.x[index], a.y[index] - b.y[index]).toExponential(1));
  }
  console.log(`  해마다 ${marks.join("  ")} | 에너지 오차 ${(measure(a).energy / e0 - 1).toExponential(1)}`);
}
const L = 120;
console.log("1. 세 별. 한 별의 출발점을 백만분의 1만 옮기면");
diverge((nudge) => build(star(-L, 0, 3, -20), star(L * 0.8, 40, -8, 24), star(10 + nudge, -90, 5, -4)), 2, 10);
console.log("\n2. 두 물체에서 같은 일을 하면");
diverge((nudge) => build(star(0, 0, 0, 0, 1000), star(AU + nudge, 0, 0, circularSpeed(1000, AU), 1e-6)), 1, 10);

console.log("\n3. 거의 정면으로 스치는 두 별, 간격 1/120초 (Velocity Verlet)");
for (const soft of [0, 0.1, 0.5, 2, 5]) {
  const forces = (world) => {
    world.ax.fill(0);
    world.ay.fill(0);
    const dx = world.x[1] - world.x[0];
    const dy = world.y[1] - world.y[0];
    const k = G / (dx * dx + dy * dy + soft * soft) ** 1.5;
    world.ax[0] = k * world.mass[1] * dx;
    world.ay[0] = k * world.mass[1] * dy;
    world.ax[1] = -k * world.mass[0] * dx;
    world.ay[1] = -k * world.mass[0] * dy;
    world.dirty = false;
    return 0;
  };
  const energy = (w) => {
    const d = Math.sqrt((w.x[1] - w.x[0]) ** 2 + (w.y[1] - w.y[0]) ** 2 + soft * soft);
    return 0.5 * w.mass[0] * (w.vx[0] ** 2 + w.vy[0] ** 2) + 0.5 * w.mass[1] * (w.vx[1] ** 2 + w.vy[1] ** 2) - (G * w.mass[0] * w.mass[1]) / d;
  };
  const w = build(star(-60, 0.4, 0, 0, 500), star(60, -0.4, 0, 0, 500));
  const e0 = energy(w);
  let peak = 0;
  for (let i = 0; i < 120 * YEAR; i++) {
    velocityVerlet(w, STEP, forces);
    peak = Math.max(peak, Math.hypot(w.ax[0], w.ay[0]));
  }
  const strength = 1 - AU ** 3 / (AU ** 2 + soft ** 2) ** 1.5;
  console.log(`  ε=${soft}: 가속도 최대 ${peak.toExponential(1)}, 1년 뒤 에너지 ${(energy(w) / e0).toExponential(2)}배, 1AU에서 힘이 줄어든 비율 ${(strength * 100).toFixed(4)}%`);
}

console.log("\n4. 이심률 0.36 궤도, 1000바퀴. 간격을 고정하거나 흔들기");
const ellipse = () => build(star(0, 0, 0, 0, 1000), star(AU, 0, 0, circularSpeed(1000, AU) * 0.8, 1e-6));
const run = (steps, dt) => {
  const w = ellipse();
  const e0 = measure(w).energy;
  let worst = 0;
  for (let i = 0; i < steps; i++) {
    velocityVerlet(w, dt(i), directForces);
    if (i % 7 === 0) worst = Math.max(worst, Math.abs(measure(w).energy / e0 - 1));
  }
  return `최대 ${worst.toExponential(2)}, 끝 ${(measure(w).energy / e0 - 1).toExponential(2)}`;
};
const total = 7566;
let s = 9;
const random = () => ((s = (s * 48271) % 2147483647) - 1) / 2147483646;
console.log(`  1/60초로 고정: ${run(total * 60, () => 1 / 60)}`);
console.log(`  화면 간격처럼 흔들림(1/60의 0.5~1.5배): ${run(total * 60, () => (0.5 + random()) / 60)}`);
console.log(`  16배속을 dt로: 1/120 × 16초: ${run((total * 120) / 16, () => 16 / 120)}`);
console.log(`  16배속을 횟수로: 1/120초: ${run(total * 120, () => 1 / 120)}`);
