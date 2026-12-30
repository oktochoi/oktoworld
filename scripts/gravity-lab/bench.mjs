/**
 * 힘 계산 한 번에 걸리는 시간. 직접 합과 Barnes-Hut을 견준다.
 *   node scripts/gravity-lab/bench.mjs
 * 원반 모양으로 흩어 놓은 천체를 쓴다. 가운데 별 하나가 질량의 대부분이다.
 */
import os from "node:os";
import { createBarnesHut } from "../../engines/gravity/barnes-hut.ts";
import { directForces } from "../../engines/gravity/forces.ts";
import { World } from "../../engines/gravity/world.ts";
import { mulberry32 } from "../../features/lab/gravity/random.ts";

function disk(n) {
  const random = mulberry32(42);
  const world = new World(n);
  world.add({ kind: "star", mass: 1000, radius: 20, x: 0, y: 0 });
  while (world.count < n) {
    const r = Math.sqrt(40 ** 2 + random() * (400 ** 2 - 40 ** 2));
    const a = random() * Math.PI * 2;
    world.add({ kind: "asteroid", mass: 0.001 + random() * 0.02, radius: 0.8, x: r * Math.cos(a), y: r * Math.sin(a) });
  }
  return world;
}

/** 같은 일을 여러 번 하고 가운데 값을 고른다. 처음 몇 번은 컴파일 때문에 느려서 버린다. */
function time(solve, world) {
  for (let i = 0; i < 40; i++) solve(world);
  const samples = [];
  const until = performance.now() + 500;
  while (performance.now() < until || samples.length < 15) {
    const start = performance.now();
    solve(world);
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  return samples[samples.length >> 1];
}

/** 직접 합을 참값으로 보고 천체마다 가속도가 얼마나 다른지 센다. */
function error(theta, world) {
  directForces(world);
  const ax = world.ax.slice(0, world.count);
  const ay = world.ay.slice(0, world.count);
  createBarnesHut(theta)(world);
  // 작용과 반작용이 지켜지면 모든 힘의 합은 0이다. 남은 크기를 힘의 크기 합으로 나눈다.
  let [fx, fy, size] = [0, 0, 0];
  for (let i = 0; i < world.count; i++) {
    fx += world.mass[i] * world.ax[i];
    fy += world.mass[i] * world.ay[i];
    size += world.mass[i] * Math.hypot(world.ax[i], world.ay[i]);
  }
  const errors = Array.from(ax, (value, i) => Math.hypot(value - world.ax[i], ay[i] - world.ay[i]) / Math.hypot(value, ay[i]));
  errors.sort((a, b) => a - b);
  return { mean: errors.reduce((a, b) => a + b) / errors.length, p99: errors[Math.floor(errors.length * 0.99)], leftover: Math.hypot(fx, fy) / size };
}

console.log(`${os.cpus()[0].model}, Node ${process.version}`);
console.log("\n천체 수 | 쌍의 수 | 직접 합 ms | BH(0.5) ms | BH(1.0) ms");
for (const n of [10, 50, 100, 200, 300, 400, 500, 700, 1000, 2000, 4000]) {
  const world = disk(n);
  const row = [directForces, createBarnesHut(0.5), createBarnesHut(1)].map((solve) => time(solve, world).toFixed(4));
  console.log(`${n} | ${(n * (n - 1)) / 2} | ${row.join(" | ")}`);
}

console.log("\n천체 1000개, theta에 따른 시간과 오차");
const world = disk(1000);
for (const theta of [0, 0.3, 0.5, 0.7, 1, 1.5]) {
  const { mean, p99, leftover } = error(theta, world);
  console.log(`${theta} | ${time(createBarnesHut(theta), world).toFixed(3)}ms | 평균 ${(mean * 100).toFixed(4)}% | 99% ${(p99 * 100).toFixed(3)}% | 남은 힘 ${(leftover * 100).toFixed(3)}%`);
}

console.log("\n메모리를 놓는 방법에 따른 직접 합(천체 1000개)");
const objects = Array.from({ length: world.count }, (_, i) => ({ x: world.x[i], y: world.y[i], ax: 0, ay: 0, mass: world.mass[i] }));
const [G, SOFT] = [274.155677808, 0.25];
const objectPairs = () => {
  for (const body of objects) body.ax = body.ay = 0;
  for (let i = 0; i < objects.length; i++) {
    const a = objects[i];
    for (let j = i + 1; j < objects.length; j++) {
      const b = objects[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy + SOFT;
      const k = G / (d2 * Math.sqrt(d2));
      a.ax += k * b.mass * dx;
      a.ay += k * b.mass * dy;
      b.ax -= k * a.mass * dx;
      b.ay -= k * a.mass * dy;
    }
  }
};
/** 읽기 쉬운 벡터 객체를 쌍마다 새로 만드는 방식. */
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const scale = (v, k) => ({ x: v.x * k, y: v.y * k });
const allocating = () => {
  for (const a of objects) {
    let sum = { x: 0, y: 0 };
    for (const b of objects) {
      if (a === b) continue;
      const d = sub(b, a);
      const part = scale(d, (G * b.mass) / (d.x ** 2 + d.y ** 2 + SOFT) ** 1.5);
      sum = { x: sum.x + part.x, y: sum.y + part.y };
    }
    a.ax = sum.x;
    a.ay = sum.y;
  }
};
console.log(`TypedArray, 쌍을 한 번씩: ${time(directForces, world).toFixed(3)}ms`);
console.log(`객체 배열, 쌍을 한 번씩: ${time(objectPairs, world).toFixed(3)}ms`);
console.log(`벡터 객체를 매번 만들고 쌍을 두 번씩: ${time(allocating, world).toFixed(3)}ms`);
