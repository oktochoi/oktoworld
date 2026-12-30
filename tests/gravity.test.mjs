import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createBarnesHut } from "../engines/gravity/barnes-hut.ts";
import { COLLAPSE_MASS, IGNITION_MASS, createCollider, merge } from "../engines/gravity/collisions.ts";
import { circularSpeed, hostBody, measure, orbitAround, orbitVelocity } from "../engines/gravity/diagnostics.ts";
import { directForces } from "../engines/gravity/forces.ts";
import {
  explicitEuler,
  leapfrog,
  rungeKutta4,
  semiImplicitEuler,
  velocityVerlet,
} from "../engines/gravity/integrators.ts";
import { createPredictor } from "../engines/gravity/predict.ts";
import { createSimulation, createStepper } from "../engines/gravity/simulation.ts";
import { AU, G, SOLAR_MASS, STEP, YEAR } from "../engines/gravity/units.ts";
import { World } from "../engines/gravity/world.ts";
import { PRESETS, buildWorld, findPreset } from "../features/lab/gravity/presets.ts";

const close = (actual, expected, tolerance, message) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message ?? ""} ${actual} ≠ ${expected} (±${tolerance})`);
const rock = (x, y, vx = 0, vy = 0, mass = 1, radius = 1) => ({ kind: "rocky", mass, radius, x, y, vx, vy });
const world = (...bodies) => {
  const result = new World(4);
  bodies.forEach((body) => result.add(body));
  return result;
};
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** 1AU 원 궤도. */
const earthOrbit = () =>
  world(rock(0, 0, 0, 0, SOLAR_MASS, 5), rock(AU, 0, 0, circularSpeed(SOLAR_MASS, AU, 1e-9), 1e-9, 1));
const run = (w, seconds, step = STEP, integrate = velocityVerlet) => {
  const steps = Math.round(seconds / step);
  for (let i = 0; i < steps; i++) integrate(w, step, directForces);
  return w;
};

describe("중력", () => {
  it("서로를 향해 당기고 작용과 반작용의 크기가 같다", () => {
    const w = world(rock(0, 0, 0, 0, 10), rock(30, 40, 0, 0, 3));
    directForces(w);
    assert.ok(w.ax[0] > 0 && w.ay[0] > 0 && w.ax[1] < 0 && w.ay[1] < 0);
    close(w.ax[0] * 10, -w.ax[1] * 3, 1e-9);
    close(w.ay[0] * 10, -w.ay[1] * 3, 1e-9);
    close(Math.hypot(w.ax[0], w.ay[0]), (G * 3) / 2500, 1e-4);
    close(w.ay[0] / w.ax[0], 4 / 3, 1e-12);
  });

  it("거리가 두 배면 힘은 4분의 1이다", () => {
    const pull = (d) => {
      const w = world(rock(0, 0), rock(d, 0));
      directForces(w);
      return w.ax[0];
    };
    close(pull(100) / pull(200), 4, 0.001);
  });

  it("같은 자리에 있어도 무한대가 되지 않는다", () => {
    const w = world(rock(5, 5), rock(5, 5));
    assert.ok(Number.isFinite(directForces(w)));
    assert.equal(w.ax[0], 0);
  });

  it("1AU 궤도는 정한 1년에 한 바퀴를 돈다", () => {
    const orbit = orbitAround(earthOrbit(), 1, 0);
    close(orbit.period, YEAR, 0.002);
    const w = run(earthOrbit(), YEAR);
    close(Math.hypot(w.x[1] - AU, w.y[1]), 0, 0.1);
  });
});

describe("적분", () => {
  it("원 궤도가 100년 뒤에도 원이다", () => {
    const w = earthOrbit();
    let [near, far] = [Infinity, 0];
    for (let i = 0; i < (100 * YEAR) / STEP; i++) {
      velocityVerlet(w, STEP, directForces);
      const r = Math.hypot(w.x[1] - w.x[0], w.y[1] - w.y[0]);
      near = Math.min(near, r);
      far = Math.max(far, r);
    }
    assert.ok(far - near < 0.02, `${near} ~ ${far}`);
  });

  it("방법마다 오차의 차수가 맞다", () => {
    // 이심률이 있는 궤도에서 간격을 절반으로 줄여 오차가 줄어드는 비율을 본다.
    const start = () => world(rock(0, 0, 0, 0, SOLAR_MASS, 5), rock(AU, 0, 0, 40, 1e-9, 1));
    const truth = run(start(), 6, 1 / 4096, rungeKutta4);
    const error = (method, h) => {
      const w = run(start(), 6, h, method);
      return Math.hypot(w.x[1] - truth.x[1], w.y[1] - truth.y[1]);
    };
    for (const [method, order] of [
      [explicitEuler, 1],
      [semiImplicitEuler, 1],
      [velocityVerlet, 2],
      [leapfrog, 2],
      [rungeKutta4, 4],
    ]) {
      const h = order === 1 ? 1 / 1024 : 1 / 64;
      const measured = Math.log2(error(method, h) / error(method, h / 2));
      close(measured, order, 0.35, method.name);
    }
  });

  it("운동량, 각운동량을 지키고 에너지는 조금만 흔들린다", () => {
    const w = buildWorld(findPreset("solar").build(seeded(1)));
    const before = measure(w);
    const stepper = createStepper();
    let worst = 0;
    for (let i = 0; i < (20 * YEAR) / STEP; i++) {
      stepper.step(w, STEP, () => assert.fail("부딪히면 안 된다"));
      if (i % 200 === 0) worst = Math.max(worst, Math.abs(measure(w).energy / before.energy - 1));
    }
    const after = measure(w);
    close(after.momentumX, 0, 1e-8);
    close(after.momentumY, 0, 1e-8);
    close(after.angular / before.angular, 1, 1e-10);
    assert.ok(worst < 1e-5, `에너지 오차 ${worst}`);
  });
});

describe("Barnes-Hut", () => {
  const cloud = (n) => {
    const random = seeded(7);
    const w = new World(n);
    for (let i = 0; i < n; i++) w.add(rock(random() * 800, random() * 800, 0, 0, random() * 5 + 0.1, 0.5));
    return w;
  };
  it("theta가 0이면 직접 계산과 같다", () => {
    const [a, b] = [cloud(200), cloud(200)];
    directForces(a);
    createBarnesHut(0)(b);
    for (let i = 0; i < 200; i++) close(b.ax[i], a.ax[i], 1e-7 * (1 + Math.abs(a.ax[i])));
  });
  it("theta가 0.5면 평균 오차가 2%보다 작다", () => {
    const [a, b] = [cloud(600), cloud(600)];
    directForces(a);
    createBarnesHut(0.5)(b);
    let sum = 0;
    for (let i = 0; i < 600; i++) {
      sum += Math.hypot(a.ax[i] - b.ax[i], a.ay[i] - b.ay[i]) / Math.hypot(a.ax[i], a.ay[i]);
    }
    assert.ok(sum / 600 < 0.02, `${sum / 600}`);
  });
  it("같은 자리에 겹친 천체가 있어도 끝난다", () => {
    const w = world(rock(1, 1), rock(1, 1), rock(1, 1), rock(9, 9));
    createBarnesHut(0.5)(w);
    assert.ok(Number.isFinite(w.ax[0]));
  });
});

describe("충돌", () => {
  it("질량, 운동량, 부피, 질량중심을 지키고 운동 에너지를 잃는다", () => {
    const w = world(rock(0, 0, 3, 1, 4, 2), rock(2, 1, -5, 2, 1, 1));
    const before = measure(w);
    const result = merge(w, 0, 1);
    const after = measure(w);
    assert.equal(w.count, 1);
    close(after.mass, before.mass, 1e-12);
    close(after.momentumX, before.momentumX, 1e-12);
    close(after.momentumY, before.momentumY, 1e-12);
    close(after.centerX, before.centerX, 1e-12);
    close(w.radius[0] ** 3, 9, 1e-9);
    close(before.kinetic - after.kinetic, result.lostEnergy, 1e-9);
    assert.ok(result.lostEnergy > 0);
  });

  it("한 단계에 상대를 뛰어넘는 속도여도 놓치지 않는다", () => {
    const w = world(rock(-500, 0, 120000, 0, 1, 1), rock(0, 0, 0, 0, 100, 1));
    let hits = 0;
    createStepper().step(w, STEP, () => hits++);
    assert.equal(hits, 1);
    assert.equal(w.count, 1);
  });

  it("스쳐 지나가면 합치지 않는다", () => {
    const w = world(rock(-10, 3, 1200, 0), rock(0, 0));
    velocityVerlet(w, STEP, directForces);
    createCollider()(w, STEP, () => assert.fail("닿지 않았다"));
  });

  it("블랙홀은 더 무거운 별도 삼키고 반지름은 질량에 비례해 커진다", () => {
    const w = world({ ...rock(0, 0, 0, 0, 100, 2), kind: "star" }, { ...rock(1, 0, 0, 0, 50, 1), kind: "blackhole" });
    const result = merge(w, 0, 1);
    assert.equal(result.kind, "blackhole");
    close(w.radius[0], 3, 1e-12);
  });

  it("많이 먹은 가스 거인은 별이 되고 무거운 중성자별은 무너진다", () => {
    const giant = world({ ...rock(0, 0, 0, 0, IGNITION_MASS - 1), kind: "gas" }, rock(1, 0, 0, 0, 2));
    assert.equal(merge(giant, 0, 1).became, "dwarf");
    const neutron = world({ ...rock(0, 0, 0, 0, COLLAPSE_MASS - 1), kind: "neutron" }, rock(1, 0, 0, 0, 2));
    assert.equal(merge(neutron, 0, 1).became, "blackhole");
  });
});

describe("시계", () => {
  it("화면 주기가 달라도 결과가 같다", () => {
    const go = (frames) => {
      const w = earthOrbit();
      const simulation = createSimulation(w, { now: () => 0 });
      for (let i = 0; i < frames * 4; i++) simulation.advance(1 / frames);
      return w;
    };
    const [a, b] = [go(120), go(30)];
    assert.ok(Math.abs(a.time - b.time) <= STEP * 1.5);
    const w = a.time < b.time ? a : b;
    const other = w === a ? b : a;
    while (w.time < other.time - 1e-9) {
      velocityVerlet(w, STEP, directForces);
      w.time += STEP;
    }
    close(w.x[1], other.x[1], 1e-9);
  });

  it("빠르게 돌리면 간격이 아니라 단계 수가 는다", () => {
    const simulation = createSimulation(earthOrbit(), { now: () => 0 });
    simulation.speed = 8;
    simulation.advance(1 / 60);
    assert.equal(simulation.steps, 16);
  });

  it("오래 멈췄다 돌아와도 한꺼번에 따라잡지 않는다", () => {
    const simulation = createSimulation(earthOrbit(), { now: () => 0 });
    simulation.advance(60);
    assert.ok(simulation.steps <= 12);
  });

  it("계산이 밀리면 버리고 느려졌다고 알린다", () => {
    let time = 0;
    const simulation = createSimulation(earthOrbit(), { now: () => (time += 5) });
    simulation.speed = 16;
    for (let i = 0; i < 40; i++) simulation.advance(1 / 60);
    assert.ok(simulation.steps < 16 && simulation.pace < 0.5);
  });
});

describe("예측", () => {
  it("실제로 던졌을 때와 거의 같고 원래 세계를 바꾸지 않는다", () => {
    const w = buildWorld(findPreset("solar").build(seeded(1)));
    const before = w.clone();
    const body = rock(230, 30, -5, 34, 0.5, 3);
    const { points, count, hit } = createPredictor({ budget: 1000 })(w, body, { seconds: 10 });
    assert.equal(hit, null);
    assert.deepEqual(w.x.slice(0, w.count), before.x.slice(0, w.count));
    const id = w.add(body);
    run(w, 10);
    const i = w.indexOf(id);
    close(Math.hypot(points[count * 2 - 2] - w.x[i], points[count * 2 - 1] - w.y[i]), 0, 2);
  });
  it("별에 떨어지면 부딪힐 자리를 알려 준다", () => {
    const w = world(rock(0, 0, 0, 0, 1000, 20));
    const { hit } = createPredictor({ budget: 1000 })(w, rock(100, 0));
    assert.ok(hit && Math.hypot(hit.x, hit.y) < 25 && hit.targetId === w.id[0]);
  });
});

describe("궤도 찾기", () => {
  it("달은 태양이 더 세게 당겨도 지구를 돈다고 본다", () => {
    const w = world(rock(0, 0, 0, 0, 1000, 20), rock(300, 0, 0, 0, 3, 3));
    assert.equal(hostBody(w, 306, 0, 0.01), 1);
    assert.equal(hostBody(w, 200, 0, 0.01), 0);
  });
  it("자동 공전으로 놓은 천체는 원을 돈다", () => {
    const w = world(rock(10, 20, 3, -4, 1000, 20));
    const { vx, vy } = orbitVelocity(w, 150, 20, 1);
    w.add(rock(150, 20, vx, vy));
    close(orbitAround(w, 1, 0).eccentricity, 0, 1e-3);
  });
  it("벗어나는 천체는 주기가 없다", () => {
    const w = world(rock(0, 0, 0, 0, 1000, 20), rock(100, 0, 0, 200));
    assert.equal(orbitAround(w, 1, 0).period, null);
  });
});

describe("세계", () => {
  it("숫자가 아닌 값과 음수를 거부한다", () => {
    for (const bad of [{ mass: 0 }, { mass: NaN }, { radius: -1 }, { x: Infinity }]) {
      assert.throws(() => new World().add({ ...rock(0, 0), ...bad }), RangeError);
    }
  });
  it("지워도 나머지의 순서와 이름이 남는다", () => {
    const w = new World(1);
    const ids = ["가", "나", "다"].map((name, i) => w.add({ ...rock(i * 10, 0), name }));
    w.removeAt(1);
    assert.deepEqual([w.read(0).name, w.read(1).name, w.count], ["가", "다", 2]);
    assert.equal(w.indexOf(ids[1]), -1);
  });
});

describe("준비된 우주", () => {
  for (const preset of PRESETS) {
    // 소행성끼리의 충돌은 자연스러운 일이라 큰 천체만 본다.
    it(`${preset.label}: 큰 천체가 오래 버틴다`, () => {
      for (const seed of preset.id === "random" ? Array.from({ length: 40 }, (_, i) => i + 1) : [1]) {
        const w = buildWorld(preset.build(seeded(seed)));
        const { momentumX, momentumY } = measure(w);
        close(Math.hypot(momentumX, momentumY), 0, 1e-6);
        const big = () => Array.from({ length: w.count }, (_, i) => w.kindAt(i)).filter((k) => k !== "asteroid").length;
        const start = big();
        const all = w.count;
        const stepper = createStepper();
        const years = all > 60 ? 6 : 40;
        for (let i = 0; i < (years * YEAR) / STEP; i++) {
          stepper.step(w, STEP, () => {});
          if (i === 240) assert.ok(w.count >= all - all * 0.03, `시작하자마자 ${all - w.count}개 충돌`);
        }
        assert.equal(big(), start, `씨앗 ${seed}`);
        assert.ok(w.isFinite());
        for (let i = 1; i < w.count; i++) {
          if (w.kindAt(i) !== "asteroid") {
            assert.ok(Math.hypot(w.x[i], w.y[i]) < 1500, `${w.read(i).name} 튕겨 나감 (씨앗 ${seed})`);
          }
        }
      }
    });
  }
});
