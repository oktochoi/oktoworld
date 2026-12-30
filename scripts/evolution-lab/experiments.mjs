/**
 * EVOLUTION 글에 쓴 실험. 게임과 같은 엔진을 그대로 불러 쓴다.
 *   node --no-warnings scripts/evolution-lab/experiments.mjs [이름 …]
 * 이름을 적지 않으면 모두 돌린다. 원본 결과는 results/<이름>.json에 남는다.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { createEvolution, makePlan } from "../../engines/evolution/evolution.ts";
import { DEFAULTS, breed, diversity, mutate, randomGenes } from "../../engines/evolution/ga.ts";
import { DISTANCE_ONLY, evaluate } from "../../engines/evolution/fitness.ts";
import { Body, STEP } from "../../engines/evolution/physics.ts";
import { PRESETS } from "../../engines/evolution/presets.ts";
import { createRandom } from "../../engines/random.ts";
import { HINT, createGa, createQ, stepsToSolve } from "../../features/articles/evolution/grid-world.ts";
import { EARTH, createTerrain } from "../../engines/evolution/terrain.ts";

const creature = (id) => PRESETS.find((item) => item.id === id).creature;
const FLAT = createTerrain(EARTH);
const SECONDS = 12;
const range = (n, from = 1) => Array.from({ length: n }, (_, i) => i + from);
const round = (value, digits = 4) => Number(value.toFixed(digits));

/** 유전 알고리즘 한 판. 세대마다 1등과 평균을 적는다. */
function evolve({ body = "quadruped", seed, generations = 50, settings = {}, weights = DISTANCE_ONLY }) {
  const e = createEvolution(makePlan(creature(body), { seed, weights, settings: { ...DEFAULTS, ...settings } }));
  const out = { best: [], mean: [], diversity: [] };
  let record = -Infinity;
  let champion = null;
  for (let g = 1; g <= generations; g++) {
    const s = e.summary();
    if (s.best > record) {
      record = s.best;
      const all = e.evaluate();
      champion = all.reduce((a, b) => (b.fitness > a.fitness ? b : a));
    }
    out.best.push(round(record));
    out.mean.push(round(s.mean));
    out.diversity.push(round(s.diversity));
    if (g < generations) e.advance();
  }
  return { ...out, champion: { distance: round(champion.distance), energy: round(champion.energy, 1), bounce: round(champion.bounce) } };
}

/** 같은 횟수만큼 재어 보는 다른 방법들. 40번을 한 세대로 쳐서 적는다. */
function rival({ method, seed, generations = 50 }) {
  const body = new Body(creature("quadruped"), FLAT, { gravity: 9.8 });
  const n = body.muscles * 3;
  const random = createRandom(seed);
  const reflect = (v) => {
    const t = v - 2 * Math.floor(v / 2);
    return t > 1 ? 2 - t : t;
  };
  const test = (genes) => evaluate(body, genes, 0, SECONDS, DISTANCE_ONLY, 9.8).fitness;
  const fresh = () => Array.from({ length: n }, () => random());
  let now = fresh();
  let value = test(now);
  let record = value;
  const best = [];
  if (method === "es") {
    // 가우스 잡음을 양쪽으로 더해 본 점수 차이로 기울기를 어림하는 진화 전략. 한 세대에 20쌍.
    const sigma = 0.1;
    const rate = 0.08;
    for (let g = 0; g < generations; g++) {
      const pairs = range(20).map(() => {
        const noise = Array.from({ length: n }, () => random.gauss());
        const plus = test(now.map((v, i) => reflect(v + sigma * noise[i])));
        const minus = test(now.map((v, i) => reflect(v - sigma * noise[i])));
        record = Math.max(record, plus, minus);
        return { noise, plus, minus };
      });
      const all = pairs.flatMap(({ plus, minus }) => [plus, minus]).sort((a, b) => a - b);
      const rank = (v) => all.indexOf(v) / (all.length - 1) - 0.5;
      const step = Array.from({ length: n }, (_, i) => pairs.reduce((sum, p) => sum + (rank(p.plus) - rank(p.minus)) * p.noise[i], 0) / pairs.length);
      now = now.map((v, i) => reflect(v + (rate / sigma) * step[i] * 0.5));
      best.push(round(record));
    }
    return { best };
  }
  for (let k = 1; k < 40 * generations; k++) {
    const next = method === "random" ? fresh() : now.map((v) => (random() < 0.12 ? reflect(v + random.gauss() * 0.15) : v));
    const score = test(next);
    if (method === "climb" && score >= value) {
      now = next;
      value = score;
    }
    record = Math.max(record, score);
    if ((k + 1) % 40 === 0) best.push(round(record));
  }
  return { best };
}

/** 목표를 다르게 적어 주면 무엇이 나오는가. */
function goal({ kind, seed, generations = 40 }) {
  const body = new Body(creature("quadruped"), FLAT, { gravity: 9.8 });
  const n = body.muscles * 3;
  const random = createRandom(seed);
  const run = (genes, offset) => {
    body.reset(genes, offset);
    let path = 0;
    let peak = 0;
    let high = 0;
    let air = 0;
    const steps = Math.round(SECONDS / STEP);
    for (let i = 0; i < steps; i++) {
      const x = body.centerX;
      const y = body.centerY;
      body.step();
      const d = Math.hypot(body.centerX - x, body.centerY - y);
      path += d;
      if (d / STEP > peak) peak = d / STEP;
      if (body.centerY > high) high = body.centerY;
      if (!body.touching.some(Boolean)) air++;
    }
    return { distance: body.distance, path, peak, high, air: air / steps };
  };
  let genes = randomGenes(DEFAULTS.population, n, random);
  let record = null;
  for (let g = 0; g < generations; g++) {
    const all = range(DEFAULTS.population, 0).map((i) => run(genes, i * n));
    const fitness = all.map((item) => item[kind]);
    const top = fitness.indexOf(Math.max(...fitness));
    if (!record || fitness[top] > record[kind]) record = all[top];
    genes = breed(genes, fitness, DEFAULTS.population, DEFAULTS, 0, random).genes;
  }
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [key, round(value)]));
}

/** 물리에 허점이 있을 때: 처음에 만든 센 근육과 감쇠 없는 몸. 1등을 더 잘게 다시 계산해 본다. */
function loophole({ options, seed, generations = 40 }) {
  const make = (extra = {}) => new Body(creature("quadruped"), FLAT, { gravity: 9.8, ...options, ...extra });
  const body = make();
  const n = body.muscles * 3;
  const random = createRandom(seed);
  let genes = randomGenes(DEFAULTS.population, n, random);
  let record = -Infinity;
  let champion = null;
  let mean = 0;
  for (let g = 0; g < generations; g++) {
    const fitness = range(DEFAULTS.population, 0).map((i) => evaluate(body, genes, i * n, SECONDS, DISTANCE_ONLY, 9.8).fitness);
    const alive = fitness.filter((v) => v > -999);
    mean = alive.reduce((a, b) => a + b, 0) / alive.length;
    const top = fitness.indexOf(Math.max(...fitness));
    if (fitness[top] > record) {
      record = fitness[top];
      champion = Array.from(genes.subarray(top * n, (top + 1) * n));
    }
    genes = breed(genes, fitness, DEFAULTS.population, DEFAULTS, 0, random).genes;
  }
  const again = (b, g = champion) => {
    b.reset(g);
    let air = 0;
    const steps = Math.round(SECONDS / b.dt);
    for (let i = 0; i < steps; i++) {
      b.step();
      if (!b.touching.some(Boolean)) air++;
    }
    return { distance: round(b.distance, 2), air: round(air / steps, 3) };
  };
  const nudged = range(20).map((k) => {
    const r = createRandom(k);
    return again(body, champion.map((v) => Math.min(1, Math.max(0, v + (r() - 0.5) * 2e-3)))).distance;
  });
  return { record: round(record, 2), mean: round(mean, 2), same: again(make()), half: again(make({ step: STEP / 2 })), quarter: again(make({ step: STEP / 4 })), nudged };
}

/** 애벌레의 모든 근육에 같은 박자를 주고, 이웃한 근육의 시작 시점만 어긋나게 한다. */
function wavePhase({ body, shift, frequency, amplitude, friction = 1 }) {
  const c = creature(body);
  const b = new Body(c, friction === 1 ? FLAT : createTerrain({ ...EARTH, friction }), { gravity: 9.8 });
  // 근육을 가운데의 x 순서로 세워 앞뒤로 물결이 흐르게 한다.
  const x = c.muscles.map((m) => (c.nodes[m.a].x + c.nodes[m.b].x) / 2);
  const back = Math.min(...x);
  const gap = 0.44;
  const genes = c.muscles.flatMap((m, i) => {
    const top = c.nodes[m.a].y > 0.2 ? 0.5 : 0;
    const p = ((x[i] - back) / gap) * shift + top;
    return [amplitude, frequency, p - Math.floor(p)];
  });
  return round(evaluate(b, genes, 0, SECONDS, DISTANCE_ONLY, 9.8).distance, 3);
}

/** 계산 간격을 바꾸면 같은 몸짓의 결과가 얼마나 달라지는가. 30세대까지 키운 1등을 쓴다. */
function timestep({ body, seed }) {
  const e = createEvolution(makePlan(creature(body), { seed }));
  for (let g = 1; g < 30; g++) e.advance();
  const { champion } = e.summary();
  return [60, 120, 240, 480, 960, 1920, 3840].map((hz) => {
    const b = new Body(creature(body), FLAT, { gravity: 9.8, step: 1 / hz });
    b.reset(champion);
    let strain = 0;
    for (let i = 0; i < SECONDS * hz; i++) {
      b.step();
      if (i % Math.ceil(hz / 60) === 0) strain = Math.max(strain, b.strain());
    }
    return { hz, distance: round(b.distance, 2), strain: round(strain), broken: b.broken };
  });
}

/**
 * 질량 1kg 둘을 뼈(60,000N/m)로 잇고 1% 늘인 채 놓는다. 감쇠도 중력도 없다.
 * 1초 동안 늘어난 비율의 최댓값. 바른 답은 처음의 1%다.
 */
function spring({ method, hz }) {
  const h = 1 / hz;
  const k = 60_000;
  let d = 0.01;
  let v = 0;
  let worst = 0;
  for (let i = 0; i < hz; i++) {
    const a = -2 * k * d; // 두 질량의 상대 가속도: k(w1 + w2)d
    if (method === "explicit") {
      const next = d + v * h;
      v += a * h;
      d = next;
    } else if (method === "semi") {
      v += a * h;
      d += v * h;
    } else {
      const guess = d + v * h;
      const next = guess - (2 * guess) / (2 + 1 / (k * h * h));
      v = (next - d) / h;
      d = next;
    }
    worst = Math.max(worst, Math.abs(d));
  }
  return { worst: Number(worst.toPrecision(4)), last: Number(Math.abs(d).toPrecision(4)) };
}

/** 세대마다의 1등에게 자식을 200마리씩 낳게 해, 부모보다 멀리 간 자식의 비율을 센다. */
function children({ seed, generation, strength }) {
  const e = createEvolution(makePlan(creature("quadruped"), { seed }));
  for (let g = 1; g < generation; g++) e.advance();
  const parent = Float64Array.from(e.summary().champion);
  const body = new Body(creature("quadruped"), FLAT, { gravity: 9.8 });
  const run = (genes) => evaluate(body, genes, 0, SECONDS, DISTANCE_ONLY, 9.8).distance;
  const from = run(parent);
  const random = createRandom(seed * 1000 + generation);
  const change = [];
  while (change.length < 200) {
    const child = Float64Array.from(parent);
    if (mutate(child, 0, child.length, DEFAULTS.rate, strength, "gaussian", random)) change.push(run(child) - from);
  }
  change.sort((a, b) => a - b);
  return { parent: round(from, 2), better: change.filter((v) => v > 0).length / 200, median: round((change[99] + change[100]) / 2, 2), top: round(change[199], 2) };
}

/** 다양성은 무리를 어디까지 데려가나: 무작위 출발점 비교에 쓰는 처음 집단의 값. */
function first({ seed }) {
  const n = creature("quadruped").muscles.length * 3;
  return round(diversity(randomGenes(40, n, createRandom(seed)), 40));
}

/** 작은 격자 세계에서 가장 짧은 길을 찾을 때까지 걸은 걸음 수. */
const grid = ({ method, seed, hint }) => stepsToSolve(method === "q" ? createQ : createGa, seed, hint);

const RUN = { spring, children, grid, evolve, rival, goal, loophole, wavePhase, timestep, first };
const seeds = range(20);
const PLANS = {
  basics: () => [
    ...seeds.map((seed) => ["evolve", { name: "ga", seed }]),
    ...seeds.map((seed) => ["evolve", { name: "no-selection", seed, settings: { tournament: 1, elites: 0 } }]),
    ...seeds.map((seed) => ["evolve", { name: "no-elite", seed, settings: { elites: 0 } }]),
    ...seeds.map((seed) => ["evolve", { name: "no-crossover", seed, settings: { mix: 0 } }]),
  ],
  rivals: () => ["random", "climb", "es"].flatMap((method) => seeds.map((seed) => ["rival", { name: method, method, seed }])),
  bodies: () => PRESETS.flatMap(({ id }) => range(10).map((seed) => ["evolve", { name: id, body: id, seed }])),
  weights: () => [
    ...[0, 0.02, 0.05, 0.1, 0.2, 0.3].map((energy) => ({ distance: 1, energy, stability: 0 })),
    ...[0.5, 1, 2, 4].map((stability) => ({ distance: 1, energy: 0, stability })),
  ].flatMap((weights) => range(10).map((seed) => ["evolve", { name: `e${weights.energy}-s${weights.stability}`, seed, weights, generations: 40 }])),
  goals: () => ["distance", "path", "peak", "high"].flatMap((kind) => range(10).map((seed) => ["goal", { name: kind, kind, seed }])),
  loopholes: () => [["now", {}], ["no-damping", { damping: 0 }], ["strong", { damping: 0, maxForce: 260, wake: false }]].flatMap(([name, options]) => range(10).map((seed) => ["loophole", { name, options, seed }])),
  mutation: () => [0, 0.01, 0.03, 0.06, 0.12, 0.25, 0.5, 1].flatMap((rate) => seeds.map((seed) => ["evolve", { name: `r${rate}`, seed, settings: { rate } }])),
  strength: () => [0.02, 0.05, 0.15, 0.3, 0.5].flatMap((strength) => seeds.map((seed) => ["evolve", { name: `s${strength}`, seed, settings: { strength } }])),
  kinds: () => ["gaussian", "reset", "adaptive"].flatMap((mutation) => seeds.map((seed) => ["evolve", { name: mutation, seed, settings: { mutation } }])),
  pressure: () => [1, 2, 3, 5, 10, 20].flatMap((tournament) => seeds.map((seed) => ["evolve", { name: `t${tournament}`, seed, settings: { tournament } }])),
  grid: () => [0, HINT].flatMap((hint) => ["q", "ga"].flatMap((method) => range(50).map((seed) => ["grid", { name: `${method}-${hint ? "hint" : "sparse"}`, method, seed, hint }]))),
  still: () => [0.5, 1].flatMap((energy) => range(10).map((seed) => ["evolve", { name: `e${energy}-s0`, seed, weights: { distance: 1, energy, stability: 0 }, generations: 40 }])),
  waves: () => ["caterpillar", "worm"].flatMap((body) => range(41, 0).flatMap((i) => [0.35, 0.6].map((frequency) => ["wavePhase", { name: `${body}-${frequency}`, body, shift: (i - 20) / 40, frequency, amplitude: 1 }]))),
  friction: () => [0, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 0.7, 1, 1.5, 2].map((friction) => ["wavePhase", { name: "caterpillar", body: "caterpillar", shift: -0.2, frequency: 0.6, amplitude: 1, friction }]),
  beats: () => [0.1, 0.2, 0.4, 0.6, 0.8, 1].flatMap((amplitude) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((frequency) => ["wavePhase", { name: "caterpillar", body: "caterpillar", shift: -0.2, frequency, amplitude }])),
  springs: () => ["explicit", "semi", "xpbd"].flatMap((method) => [60, 120, 240, 480, 960].map((hz) => ["spring", { name: method, method, hz }])),
  children: () => [1, 10, 30].flatMap((generation) => [0.02, 0.05, 0.15, 0.3, 0.5].flatMap((strength) => range(10).map((seed) => ["children", { name: `g${generation}-s${strength}`, seed, generation, strength }]))),
  timestep: () => PRESETS.flatMap(({ id }) => range(3).map((seed) => ["timestep", { name: id, body: id, seed }])),
};

if (!isMainThread) {
  parentPort.on("message", ([i, kind, options]) => parentPort.postMessage([i, RUN[kind](options)]));
} else {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PLANS);
  const folder = new URL("./results/", import.meta.url);
  mkdirSync(folder, { recursive: true });
  const workers = range(Math.max(1, availableParallelism() - 2)).map(() => new Worker(new URL(import.meta.url)));
  for (const name of names) {
    const jobs = PLANS[name]();
    const results = new Array(jobs.length);
    const began = Date.now();
    let next = 0;
    let done = 0;
    await new Promise((resolve, reject) => {
      const feed = (worker) => next < jobs.length && worker.postMessage([next, ...jobs[next++]]);
      for (const worker of workers) {
        worker.removeAllListeners("message");
        worker.on("message", ([i, result]) => {
          results[i] = { ...jobs[i][1], result };
          done++;
          if (done === jobs.length) resolve();
          else feed(worker);
        });
        worker.once("error", reject);
        feed(worker);
      }
    });
    writeFileSync(new URL(`${name}.json`, folder), `[\n${results.map((item) => JSON.stringify(item)).join(",\n")}\n]\n`);
    console.log(name, jobs.length, `${((Date.now() - began) / 1000).toFixed(0)}초`);
  }
  await Promise.all(workers.map((worker) => worker.terminate()));
}
