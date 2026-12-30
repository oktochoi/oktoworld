/**
 * 같은 궤도를 방법만 바꿔 오래 돌려 본다.
 *   node scripts/gravity-lab/integrators.mjs
 * 별은 질량 1000, 행성은 거의 0이고 거리 100(1AU)에서 원 궤도 속력의 0.8배로 출발한다.
 * 그래서 이심률이 약 0.36인 타원이 되고, 가까워졌다 멀어지는 동안의 오차가 드러난다.
 */
import { writeFileSync } from "node:fs";
import { circularSpeed, measure, orbitAround } from "../../engines/gravity/diagnostics.ts";
import { directForces } from "../../engines/gravity/forces.ts";
import { explicitEuler, leapfrog, rungeKutta4, semiImplicitEuler, velocityVerlet } from "../../engines/gravity/integrators.ts";
import { AU, YEAR } from "../../engines/gravity/units.ts";
import { World } from "../../engines/gravity/world.ts";

const METHODS = { explicitEuler, semiImplicitEuler, velocityVerlet, leapfrog, rungeKutta4 };
const COST = { explicitEuler: 1, semiImplicitEuler: 1, velocityVerlet: 1, leapfrog: 1, rungeKutta4: 4 };

function start() {
  const world = new World(2);
  world.add({ kind: "star", mass: 1000, radius: 1, x: 0, y: 0 });
  world.add({ kind: "rocky", mass: 1e-6, radius: 1, x: AU, y: 0, vy: circularSpeed(1000, AU, 1e-6) * 0.8 });
  return world;
}
const PERIOD = orbitAround(start(), 1, 0).period;

/**
 * 참값. 한 바퀴를 4,096걸음으로 나눈 RK4다. softening 때문에 타원이 조금씩 돌아가서
 * 출발한 자리와 견주면 방법의 오차가 아닌 것까지 섞인다.
 */
const truths = new Map();
function truth(turns) {
  if (!truths.has(turns)) {
    const world = start();
    const dt = PERIOD / 4096;
    for (let i = 0; i < 4096 * turns; i++) rungeKutta4(world, dt, directForces);
    truths.set(turns, [world.x[1] - world.x[0], world.y[1] - world.y[0]]);
  }
  return truths.get(turns);
}

/** 별을 기준으로 한 행성의 에너지 오차와 자리 오차. */
function run(method, stepsPerTurn, turns, sample) {
  const world = start();
  const e0 = measure(world).energy;
  const dt = PERIOD / stepsPerTurn;
  let worst = 0;
  const series = [];
  for (let turn = 1; turn <= turns; turn++) {
    for (let i = 0; i < stepsPerTurn; i++) {
      METHODS[method](world, dt, directForces);
      if (i % 16 === 0) worst = Math.max(worst, Math.abs(measure(world).energy / e0 - 1));
    }
    const r = Math.hypot(world.x[1] - world.x[0], world.y[1] - world.y[0]);
    if (sample && (turn % sample === 0 || turn === 1)) {
      series.push([turn, measure(world).energy / e0 - 1, r]);
    }
    if (r > 1e5) break;
  }
  return { worst, end: measure(world).energy / e0 - 1, drift: Math.hypot(world.x[1] - world.x[0] - truth(turns)[0], world.y[1] - world.y[0] - truth(turns)[1]), series };
}

console.log(`주기 ${PERIOD.toFixed(3)}초, 1년은 ${YEAR}초`);
for (const [steps, turns] of [[256, 1], [256, 100], [256, 1000]]) {
  console.log(`\n한 바퀴 ${steps}걸음, ${turns}바퀴`);
  for (const name of Object.keys(METHODS)) {
    const { worst, end, drift } = run(name, steps, turns);
    console.log(`${name.padEnd(18)} 최대 에너지 오차 ${worst.toExponential(2)}  끝 ${end.toExponential(2)}  자리 어긋남 ${drift.toPrecision(3)}`);
  }
}

console.log("\n힘 계산 횟수를 똑같이 맞추면(한 바퀴 1024번, 1000바퀴)");
for (const name of ["semiImplicitEuler", "velocityVerlet", "leapfrog", "rungeKutta4"]) {
  const { worst, end, drift } = run(name, 1024 / COST[name], 1000);
  console.log(`${name.padEnd(18)} 최대 ${worst.toExponential(2)}  끝 ${end.toExponential(2)}  자리 ${drift.toPrecision(3)}`);
}

console.log("\n걸음 수를 두 배로 늘릴 때 한 바퀴 뒤의 자리 오차");
const table = {};
for (const name of Object.keys(METHODS)) {
  table[name] = [128, 256, 512, 1024, 2048].map((steps) => run(name, steps, 1).drift);
  const order = Math.log2(table[name][3] / table[name][4]);
  console.log(`${name.padEnd(18)} ${table[name].map((v) => v.toPrecision(3)).join("  ")}  차수 ${order.toFixed(2)}`);
}

const out = {
  period: PERIOD,
  drift: table,
  energy: Object.fromEntries(Object.keys(METHODS).map((name) => [name, run(name, 256, 1000, 10).series.map(([t, e]) => [t, e])])),
};
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out));
