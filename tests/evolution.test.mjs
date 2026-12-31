import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bone, inspect, isPlayable, muscle, node } from "../engines/evolution/creature.ts";
import { createEvolution, makePlan } from "../engines/evolution/evolution.ts";
import { BROKEN, DISTANCE_ONLY, evaluate, score } from "../engines/evolution/fitness.ts";
import { DEFAULTS, adapt, breed, createPicker, cross, diversity, mutate, randomGenes, ranking } from "../engines/evolution/ga.ts";
import { around, reflect, wrap } from "../engines/evolution/genome.ts";
import { Body, STEP } from "../engines/evolution/physics.ts";
import { PRESETS, randomCreature } from "../engines/evolution/presets.ts";
import { createRandom, wave } from "../engines/random.ts";
import { EARTH, GROUNDS, createTerrain } from "../engines/evolution/terrain.ts";

const flat = createTerrain(EARTH);
const quadruped = PRESETS[0].creature;
const genesFor = (creature, seed = 1) => randomGenes(1, creature.muscles.length * 3, createRandom(seed));
const run = (body, seconds) => {
  for (let i = 0; i < seconds / STEP; i++) body.step();
  return body;
};
const momentum = (body, creature) =>
  creature.nodes.reduce(([x, y], { mass }, i) => [x + mass * body.vx[i], y + mass * body.vy[i]], [0, 0]);

describe("난수와 파동", () => {
  it("같은 씨앗은 같은 순서를 내고 상태를 되돌리면 이어진다", () => {
    const a = createRandom(7);
    const b = createRandom(7);
    for (let i = 0; i < 50; i++) assert.equal(a(), b());
    const { state } = a;
    const next = [a(), a.gauss()];
    b.state = state;
    assert.deepEqual([b(), b.gauss()], next);
  });
  it("정규 난수의 평균은 0, 표준편차는 1에 가깝다", () => {
    const random = createRandom(3);
    const list = Array.from({ length: 20000 }, () => random.gauss());
    const mean = list.reduce((a, b) => a + b) / list.length;
    const sd = Math.sqrt(list.reduce((a, b) => a + (b - mean) ** 2, 0) / list.length);
    assert.ok(Math.abs(mean) < 0.03 && Math.abs(sd - 1) < 0.03);
  });
  it("wave는 사인과 백만분의 1 안에서 같다", () => {
    for (let u = -3; u < 3; u += 0.0137) assert.ok(Math.abs(wave(u) - Math.sin(2 * Math.PI * u)) < 1e-6);
  });
});

describe("물리", () => {
  it("공중에서는 근육을 움직여도 수평 운동량이 생기지 않는다", () => {
    const creature = { ...quadruped, nodes: quadruped.nodes.map((n) => ({ ...n })) };
    const body = new Body(creature, flat, { gravity: 0, wake: false });
    body.reset(genesFor(creature));
    // 바닥에 닿은 채 시작하므로 멀리 띄운다.
    for (let i = 0; i < body.nodes; i++) body.y[i] += 50;
    run(body, 5);
    const [px, py] = momentum(body, creature);
    assert.ok(Math.abs(px) < 1e-9 && Math.abs(py) < 1e-9, `${px} ${py}`);
    assert.ok(Math.abs(body.distance) < 1e-9);
    assert.ok(body.energy > 1, "근육은 실제로 일을 했다");
  });
  it("떨어지는 물체는 자유 낙하 공식을 따른다", () => {
    const pair = { name: "", hue: 0, nodes: [node(0, 0), node(0.5, 0)], bones: [bone(0, 1)], muscles: [] };
    const body = new Body(pair, flat, { gravity: 9.8 });
    for (let i = 0; i < 2; i++) body.y[i] += 100;
    const from = body.y[0];
    run(body, 1);
    assert.ok(Math.abs(from - body.y[0] - 4.9) < 0.12, `${from - body.y[0]}`);
  });
  it("근육이 가만히 있으면 제자리에 서 있다", () => {
    const body = new Body(quadruped, flat, { gravity: 9.8 });
    body.reset(new Float64Array(quadruped.muscles.length * 3));
    run(body, 8);
    assert.ok(Math.abs(body.distance) < 0.4, `${body.distance}`);
    for (let i = 0; i < body.nodes; i++) assert.ok(body.y[i] > quadruped.nodes[i].radius - 0.02);
  });
  it("근육 길이가 L0(1 + A sin(2πft + φ))을 따라간다", () => {
    const pair = { name: "", hue: 0, nodes: [node(0, 0), node(1, 0)], bones: [], muscles: [muscle(0, 1, 5000)] };
    const body = new Body(pair, flat, { gravity: 0, maxForce: 1e4 });
    body.reset([1, 0.2, 0.25]);
    for (let i = 0; i < 2; i++) body.y[i] += 5;
    let low = 9;
    let high = 0;
    for (let i = 0; i < 6 / STEP; i++) {
      body.step();
      if (body.time < 1) continue;
      const length = body.x[1] - body.x[0];
      low = Math.min(low, length);
      high = Math.max(high, length);
    }
    assert.ok(Math.abs(low - 0.7) < 0.03 && Math.abs(high - 1.3) < 0.03, `${low} ${high}`);
  });
  it("마찰이 없으면 아무리 움직여도 나아가지 못한다", () => {
    const slick = createTerrain({ ...EARTH, friction: 0 });
    const body = new Body(quadruped, slick, { gravity: 9.8 });
    for (const seed of [1, 2, 3]) {
      body.reset(genesFor(quadruped, seed));
      run(body, 6);
      assert.ok(Math.abs(body.distance) < 1e-6, `${body.distance}`);
    }
  });
  it("비탈에서 마찰이 기울기보다 크면 미끄러지지 않고 작으면 미끄러진다", () => {
    const block = { name: "", hue: 0, nodes: [node(0, 0), node(1, 0.1763)], bones: [bone(0, 1)], muscles: [] };
    const slide = (friction) => run(new Body(block, createTerrain({ ...EARTH, ground: "uphill", slope: 10, friction }), { gravity: 9.8 }), 3).distance;
    assert.ok(Math.abs(slide(1)) < 0.02);
    assert.ok(slide(0.05) < -1);
  });
  it("뼈는 2% 안에서 길이를 지키고 모든 몸이 숫자로 남는다", () => {
    for (const { id, creature } of PRESETS) {
      for (const ground of GROUNDS) {
        const environment = { ...EARTH, ground };
        const body = new Body(creature, createTerrain(environment), { gravity: 9.8 });
        body.reset(genesFor(creature, 5));
        let strain = 0;
        for (let i = 0; i < 6 / STEP; i++) {
          body.step();
          if (i % 40 === 0) strain = Math.max(strain, body.strain());
        }
        assert.ok(Number.isFinite(body.distance + body.energy + body.bounce), `${id} ${ground}`);
        assert.ok(!body.broken && strain < 0.06, `${id} ${ground} ${strain}`);
      }
    }
  });
  it("에너지를 다 쓰면 근육이 멈춘다", () => {
    const body = new Body(quadruped, flat, { gravity: 9.8, budget: 50 });
    body.reset(genesFor(quadruped, 4));
    run(body, 12);
    assert.ok(body.energy >= 50 && body.energy < 53, `${body.energy}`);
    assert.ok(body.drive.every((value) => value === 0));
  });
  it("숫자가 아닌 값이 섞이면 깨진 것으로 보고 꼴찌 점수를 준다", () => {
    const body = new Body(quadruped, flat, { gravity: 9.8 });
    body.reset(genesFor(quadruped));
    body.vx[0] = NaN;
    body.step();
    assert.equal(body.broken, true);
    const result = score(body, DISTANCE_ONLY, 9.8);
    assert.deepEqual([result.fitness, result.distance], [BROKEN, 0]);
  });
});

describe("같은 조건", () => {
  it("같은 유전자는 몇 번째로 재든 끝자리까지 같은 점수를 받는다", () => {
    const body = new Body(quadruped, flat, { gravity: 9.8 });
    const genes = randomGenes(4, 12, createRandom(9));
    const first = evaluate(body, genes, 0, 12, DISTANCE_ONLY, 9.8);
    for (let i = 1; i < 4; i++) evaluate(body, genes, i * 12, 12, DISTANCE_ONLY, 9.8);
    assert.deepEqual(evaluate(body, genes, 0, 12, DISTANCE_ONLY, 9.8), first);
    assert.deepEqual(evaluate(new Body(quadruped, flat, { gravity: 9.8 }), genes, 0, 12, DISTANCE_ONLY, 9.8), first);
  });
});

describe("유전 알고리즘", () => {
  const random = createRandom(11);
  it("위상은 고리로 돌고 나머지는 끝에서 되돌아온다", () => {
    assert.ok(Math.abs(wrap(1.2) - 0.2) < 1e-12 && Math.abs(wrap(-0.2) - 0.8) < 1e-12);
    assert.ok(Math.abs(reflect(1.2) - 0.8) < 1e-12 && Math.abs(reflect(-0.2) - 0.2) < 1e-12);
    assert.ok(Math.abs(around(0.9, 0.1) - 0.2) < 1e-12);
  });
  it("돌연변이를 아무리 해도 유전자는 0~1 안에 있다", () => {
    const genes = randomGenes(1, 30, random);
    for (const kind of ["gaussian", "reset", "adaptive"]) {
      for (let i = 0; i < 300; i++) mutate(genes, 0, 30, 0.8, 0.5, kind, random);
      assert.ok(genes.every((gene) => gene >= 0 && gene <= 1));
    }
  });
  it("돌연변이 확률만큼 바뀐다", () => {
    const genes = randomGenes(1, 10000, random);
    const changed = mutate(genes, 0, 9999, 0.12, 0.1, "gaussian", random);
    assert.ok(Math.abs(changed / 9999 - 0.12) < 0.015);
  });
  it("균등 교배와 한 점 교배는 근육 하나의 유전자를 쪼개지 않는다", () => {
    const pool = new Float64Array(48);
    pool.fill(0.25, 0, 24);
    pool.fill(0.75, 24);
    for (const kind of ["uniform", "one-point"]) {
      const child = new Float64Array(24);
      cross(kind, pool, 0, 24, child, 0, 24, random);
      for (let m = 0; m < 8; m++) assert.ok(child[m * 3] === child[m * 3 + 1] && child[m * 3] === child[m * 3 + 2]);
    }
    const blend = new Float64Array(24);
    cross("arithmetic", pool, 0, 24, blend, 0, 24, random);
    assert.ok(blend.every((gene, g) => g % 3 === 2 || (gene >= 0.25 && gene <= 0.75)));
  });
  it("세 가지 선택 모두 좋은 개체를 더 자주 고르고 깨진 개체는 룰렛에서 빠진다", () => {
    const fitness = [BROKEN, 1, 2, 3, 10];
    for (const selection of ["tournament", "roulette", "rank"]) {
      const pick = createPicker(fitness, ranking(fitness), { ...DEFAULTS, selection }, random);
      const count = [0, 0, 0, 0, 0];
      for (let i = 0; i < 5000; i++) count[pick()]++;
      assert.ok(count[4] > count[1] && count[4] > count[0], `${selection} ${count}`);
      if (selection === "roulette") assert.equal(count[0], 0);
    }
  });
  it("엘리트는 한 글자도 바뀌지 않고 넘어간다", () => {
    const genes = randomGenes(20, 12, random);
    const fitness = Array.from({ length: 20 }, () => random());
    const { genes: next, parents } = breed(genes, fitness, 20, DEFAULTS, 0, random);
    ranking(fitness).slice(0, 2).forEach((who, i) => {
      assert.deepEqual([...next.subarray(i * 12, i * 12 + 12)], [...genes.subarray(who * 12, who * 12 + 12)]);
      assert.equal(parents[i * 2], who);
    });
  });
  it("사람이 고른 부모는 그대로 한 번 더 뛰고 자손의 절반쯤이 물려받는다", () => {
    const genes = randomGenes(40, 12, random);
    const fitness = Array.from({ length: 40 }, (_, i) => i);
    const { genes: next, parents } = breed(genes, fitness, 40, DEFAULTS, 0, random, 0);
    assert.deepEqual([...next.subarray(24, 36)], [...genes.subarray(0, 12)]);
    const heirs = Array.from({ length: 40 }, (_, i) => parents[i * 2]).filter((who) => who === 0).length;
    assert.ok(heirs >= 10 && heirs <= 30, `${heirs}`);
  });
  it("다양성은 무작위 집단에서 1쯤이고 모두 같으면 0이다", () => {
    assert.ok(Math.abs(diversity(randomGenes(100, 30, random), 100) - 1) < 0.06);
    assert.equal(diversity(new Float64Array(300).fill(0.4), 10), 0);
  });
  it("적응형은 기록이 멈춘 뒤에만 세진다", () => {
    const settings = { ...DEFAULTS, mutation: "adaptive" };
    assert.equal(adapt(settings, 2).rate, DEFAULTS.rate);
    assert.ok(adapt(settings, 30).rate > DEFAULTS.rate * 2.9);
    assert.equal(adapt(DEFAULTS, 30).rate, DEFAULTS.rate);
  });
});

describe("진화", () => {
  const plan = makePlan(quadruped, { seed: 5, seconds: 6, settings: { ...DEFAULTS, population: 24 } });
  const go = (evolution, generations) => {
    const list = [];
    for (let i = 0; i < generations; i++) {
      list.push(evolution.summary());
      evolution.advance();
    }
    return list;
  };
  it("같은 씨앗이면 같은 역사가 되풀이된다", () => {
    assert.deepEqual(go(createEvolution(plan), 6), go(createEvolution(plan), 6));
  });
  it("저장했다가 이어도 저장하지 않은 것과 같다", () => {
    const whole = go(createEvolution(plan), 10).slice(5);
    const half = createEvolution(plan);
    go(half, 5);
    const again = createEvolution(plan, JSON.parse(JSON.stringify(half.checkpoint())));
    assert.deepEqual(go(again, 5), whole);
  });
  it("바닥이 그대로면 엘리트 덕분에 최고 기록이 뒷걸음치지 않는다", () => {
    const list = go(createEvolution(plan), 15);
    for (let i = 1; i < list.length; i++) assert.ok(list[i].best >= list[i - 1].best - 1e-9);
  });
  it("씨앗 다섯 개의 가운데 값으로 봐서 20세대 뒤에 평균이 분명히 는다", () => {
    const gains = [1, 2, 3, 4, 5].map((seed) => {
      const list = go(createEvolution({ ...plan, seed }), 20);
      return list[19].meanDistance - list[0].meanDistance;
    });
    assert.ok(gains.sort((a, b) => a - b)[2] > 0.8, `${gains}`);
  });
});

describe("설계도 검사", () => {
  const codes = (creature) => inspect(creature).map(({ code }) => code);
  const base = { name: "", hue: 0, nodes: [node(0, 0), node(1, 0), node(0.5, 0.8)], bones: [bone(0, 1), bone(1, 2)], muscles: [muscle(0, 2)] };
  it("프리셋과 무작위 생명체는 모두 쓸 수 있다", () => {
    for (const { id, creature } of PRESETS) assert.ok(isPlayable(inspect(creature)), id);
    for (let seed = 1; seed <= 200; seed++) assert.ok(isPlayable(inspect(randomCreature(seed))), `무작위 ${seed}`);
  });
  it("잘못된 구조를 하나씩 짚어 낸다", () => {
    assert.deepEqual(codes(base), []);
    assert.deepEqual(codes({ ...base, muscles: [], bones: [...base.bones, bone(0, 2)] }), ["no-muscle"]);
    assert.deepEqual(codes({ ...base, nodes: [...base.nodes, node(2, 2)] }), ["loose-node"]);
    assert.deepEqual(codes({ ...base, bones: [...base.bones, bone(1, 0)] }), ["duplicate"]);
    assert.deepEqual(codes({ ...base, nodes: [node(0, 0), node(0.05, 0), node(0.5, 0.8)] }), ["too-short"]);
    const two = { ...base, nodes: [...base.nodes, node(2, 0), node(2, 1)], bones: [...base.bones, bone(3, 4)] };
    assert.deepEqual(codes(two), ["split"]);
  });
});

describe("지형", () => {
  it("출발하는 곳은 언제나 평평하고 같은 씨앗은 같은 땅이다", () => {
    for (const ground of ["bumpy", "obstacles", "random"]) {
      const a = createTerrain({ ...EARTH, ground, seed: 4 });
      const b = createTerrain({ ...EARTH, ground, seed: 4 });
      for (let x = -3; x <= 1.4; x += 0.1) assert.equal(a.height(x), 0);
      assert.deepEqual(a.heights, b.heights);
      assert.notDeepEqual(a.heights, createTerrain({ ...EARTH, ground, seed: 5 }).heights);
    }
  });
});
