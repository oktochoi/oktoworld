import assert from "node:assert/strict";
import test from "node:test";
import { intercept } from "../engines/nemesis/aim.ts";
import { ATTACKS, AIMS } from "../engines/nemesis/attacks.ts";
import { Bandit, beta } from "../engines/nemesis/bandit.ts";
import { LAG } from "../engines/nemesis/behavior.ts";
import { Bullets, CAPACITY, KIND } from "../engines/nemesis/bullets.ts";
import { begin } from "../engines/nemesis/foe.ts";
import { Heat } from "../engines/nemesis/heat.ts";
import { DASH, IDLE, Markov, N, classify } from "../engines/nemesis/markov.ts";
import { CEILING, Mind, parseMemory } from "../engines/nemesis/mind.ts";
import { Pilot, autoAim } from "../engines/nemesis/pilots.ts";
import { DT, FORMS, H, HARDEST, W, formOf, tier } from "../engines/nemesis/rules.ts";
import { BASE, EVOLUTIONS, LIMITS, UPGRADES, compute, offers, ready } from "../engines/nemesis/upgrades.ts";
import { ACTIONS, scores, softmax } from "../engines/nemesis/utility.ts";
import { STILL, World } from "../engines/nemesis/world.ts";
import { createRandom } from "../engines/random.ts";

const play = (world, pilot, ticks) => {
  for (let i = 0; i < ticks; i++) {
    world.step(pilot.read(world));
    world.events.length = 0;
  }
};
const fightWorld = (options) => {
  const world = new World({ seed: 7, ...options });
  while (world.status === "intro") world.step(STILL);
  return world;
};

test("움직임 상태는 여덟 방향과 멈춤, 대시로 나뉜다", () => {
  assert.equal(classify(250, 0, false), 0);
  assert.equal(classify(0, 250, false), 2);
  assert.equal(classify(-180, -180, false), 5);
  assert.equal(classify(10, 10, false), IDLE);
  assert.equal(classify(900, 0, true), DASH);
});

test("전이 확률은 직접 센 값과 같고 한 줄의 합은 1이다", () => {
  const m = new Markov({ alpha: 0.5, keep: 1 });
  for (const next of [0, 0, 0, 2]) m.observe(0, 0, next);
  assert.ok(Math.abs(m.probability(0, 0, 0) - 3.5 / 9) < 1e-12);
  assert.ok(Math.abs(m.probability(0, 0, 2) - 1.5 / 9) < 1e-12);
  // 본 적 없는 전이도 0이 아니다.
  assert.ok(m.probability(0, 0, 7) > 0);
  for (const model of [m, new Markov({ order: 2 })]) {
    for (let i = 0; i < N; i++) {
      let sum = 0;
      for (let j = 0; j < N; j++) sum += model.probability(3, i, j);
      assert.ok(Math.abs(sum - 1) < 1e-12);
    }
  }
});

test("버릇이 바뀌면 옛 전이는 옅어지고 새 전이를 따라간다", () => {
  const m = new Markov();
  for (let i = 0; i < 100; i++) m.observe(0, 0, 0);
  for (let i = 0; i < 40; i++) m.observe(0, 0, 4);
  assert.equal(m.guess(0, 0), 4);
  const still = new Markov({ keep: 1 });
  for (let i = 0; i < 100; i++) still.observe(0, 0, 0);
  for (let i = 0; i < 40; i++) still.observe(0, 0, 4);
  assert.equal(still.guess(0, 0), 0);
});

test("기대 이동은 한 방향으로만 가는 상대를 그대로 따라간다", () => {
  const m = new Markov({ alpha: 1e-9, keep: 1 });
  m.observe(0, 0, 0);
  const [x, y] = m.drift(0, 0, 0.5, 0.2, 200, 0);
  assert.ok(Math.abs(x - 100) < 0.01 && Math.abs(y) < 0.01);
});

test("등속으로 가는 상대와 만나는 시각을 정확히 푼다", () => {
  const random = createRandom(3);
  let solved = 0;
  for (let k = 0; k < 2000; k++) {
    const [rx, ry, vx, vy, s] = [random.gauss() * 300, random.gauss() * 300, random.gauss() * 200, random.gauss() * 200, 100 + random() * 500];
    const t = intercept(rx, ry, vx, vy, s);
    if (t < 0) continue;
    solved++;
    assert.ok(Math.abs(Math.hypot(rx + vx * t, ry + vy * t) - s * t) < 1e-6 * (1 + s * t));
  }
  assert.ok(solved > 1500);
  // 탄환보다 빨리 멀어지는 상대는 맞힐 수 없다.
  assert.equal(intercept(100, 0, 300, 0, 200), -1);
  // 빠르기가 같으면 일차식으로 푼다.
  assert.ok(Math.abs(intercept(100, 0, -200, 0, 200) - 0.25) < 1e-9);
});

test("베타 표본의 평균은 a/(a+b)에 가깝다", () => {
  const random = createRandom(9);
  for (const [a, b] of [[1, 1], [8, 2], [0.5, 3]]) {
    let sum = 0;
    for (let i = 0; i < 20000; i++) sum += beta(a, b, random);
    assert.ok(Math.abs(sum / 20000 - a / (a + b)) < 0.01);
  }
});

test("밴딧은 잘 통하는 쪽을 더 고르되 나머지도 버리지 않는다", () => {
  const random = createRandom(4);
  const bandit = new Bandit(4, { keep: 0.985 });
  const rates = [0.1, 0.2, 0.6, 0.15];
  const used = [0, 0, 0, 0];
  for (let i = 0; i < 2000; i++) {
    const arm = bandit.choose(random);
    used[arm]++;
    bandit.learn(arm, random() < rates[arm] ? 1 : 0);
  }
  assert.equal(used.indexOf(Math.max(...used)), 2);
  assert.ok(used[2] > 1000);
  assert.ok(used.every((n) => n > 20));
  // 쿨타임인 팔은 고르지 않고, 고르지 않았다고 성적이 바뀌지도 않는다.
  assert.equal(bandit.choose(random, () => false), -1);
  for (let i = 0; i < 50; i++) assert.notEqual(bandit.choose(random, (k) => k !== 2), 2);
});

test("히트맵은 반감기마다 절반이 되고 가장 오래 머문 칸을 찾는다", () => {
  const heat = new Heat(10);
  heat.add(0.1, 0.1, 1);
  const first = Heat.index(0.1, 0.1);
  const before = heat.cells[first];
  for (let i = 0; i < 10; i++) heat.add(0.9, 0.9, 1);
  assert.ok(Math.abs(heat.cells[first] - before / 2) < 1e-6);
  const hot = heat.hottest();
  assert.ok(hot.x > 0.85 && hot.y > 0.85);
});

test("탄환 창고는 넘치지 않고 지운 자리를 되쓴다", () => {
  const b = new Bullets();
  const shot = { kind: KIND.shot, damage: 1, r: 4, life: 1 };
  for (let i = 0; i < CAPACITY; i++) assert.equal(b.add(i, 0, 0, 0, shot), i);
  assert.equal(b.add(0, 0, 0, 0, shot), -1);
  b.remove(5);
  assert.equal(b.count, CAPACITY - 1);
  assert.equal(b.x[5], CAPACITY - 1);
});

test("행동 점수: 멀면 다가가고, 할 수 없는 행동은 0점이다", () => {
  const base = { hp: 1, prey: 1, distance: 0.33, keep: 0.33, success: 0.3, danger: 0, hidden: false, settled: 0, circling: 0, landed: false, rests: 0, helpers: 0, shieldReady: false, last: null, recent: () => 0, promise: () => 0.4 };
  const at = (s, a) => scores({ ...base, ...s })[ACTIONS.indexOf(a)];
  assert.ok(at({ distance: 0.8 }, "chase") > at({}, "chase"));
  assert.ok(at({ distance: 0.1, hp: 0.2 }, "retreat") > at({ distance: 0.1 }, "retreat"));
  assert.equal(at({}, "shield"), 0);
  assert.equal(at({ promise: () => -1 }, "dash"), 0);
  assert.ok(at({ last: "attack" }, "attack") < at({}, "attack"));
  const p = softmax(scores(base), 0.12);
  assert.ok(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  assert.equal(p[ACTIONS.indexOf("shield")], 0);
});

test("능력은 서른 가지가 넘고, 끝까지 올려도 한계를 벗어나지 않는다", () => {
  assert.ok(UPGRADES.length >= 30);
  assert.equal(new Set(UPGRADES.map((u) => u.id)).size, UPGRADES.length);
  const full = Object.fromEntries(UPGRADES.map((u) => [u.id, u.max]));
  for (const build of [{}, full, Object.fromEntries(UPGRADES.map((u) => [u.id, 99]))]) {
    const s = compute(build);
    for (const [key, [low, high]] of Object.entries(LIMITS)) assert.ok(s[key] >= low && s[key] <= high && Number.isFinite(s[key]), key);
  }
  // (기본 + 더하기) × (1 + 늘리기) 순서를 지킨다.
  assert.ok(Math.abs(compute({ power: 2, velocity: 1 }).damage - BASE.damage * 1.42) < 1e-9);
});

test("진화는 두 능력이 요구 레벨에 닿아야 나오고, 카드에 반드시 실린다", () => {
  assert.equal(EVOLUTIONS.length, 8);
  for (const e of EVOLUTIONS) {
    for (const [i, id] of e.needs.entries()) assert.ok(UPGRADES.find((u) => u.id === id).max >= e.levels[i]);
    const build = { [e.needs[0]]: e.levels[0], [e.needs[1]]: e.levels[1] };
    assert.deepEqual(ready(build, []).map((x) => x.id), [e.id]);
    assert.equal(ready({ ...build, [e.needs[1]]: e.levels[1] - 1 }, []).length, 0);
    const list = offers(build, [], 5, createRandom(1));
    assert.ok(list.some((o) => o.type === "evolution" && o.id === e.id));
    assert.equal(ready(build, [e.id]).length, 0);
  }
  const random = createRandom(5);
  for (let i = 0; i < 300; i++) {
    const list = offers({}, [], 1 + (i % 30), random);
    assert.equal(list.length, 3);
    assert.equal(new Set(list.map((o) => o.id)).size, 3);
  }
});

test("모든 공격은 경고를 거친 뒤에만 피해를 준다", () => {
  for (const [i, attack] of ATTACKS.entries()) {
    const world = fightWorld({ stage: 30, fixed: { hp: 1e9 } });
    // 지형의 위험은 빼고 공격만 본다.
    world.arena.zones = [];
    world.arena.barrier = null;
    world.arena.blocks = [];
    world.foe.rest = 1e9;
    world.foe.y = 200;
    world.player.y = 560;
    const cast = begin(world, i);
    assert.ok(attack.phases.every((v) => v > 0), attack.id);
    let warned = 0;
    let least = Infinity;
    for (let k = 0; k < 60 * 8; k++) {
      const before = world.tally.hits.length;
      world.player.hp = world.stats.maxHp;
      world.step(STILL);
      if (cast.part === 1) warned += DT;
      if (world.tally.hits.length > before) least = Math.min(least, cast.part);
    }
    assert.ok(cast.fired && cast.done, attack.id);
    assert.ok(warned > attack.phases[1] - 0.05, attack.id);
    assert.ok(least >= 2, attack.id);
    // 가만히 서 있으면 겨누는 공격은 맞는다.
    if (attack.aimed) assert.ok(cast.hits > 0, `${attack.id} 빗나감`);
  }
});

test("한 번에 체력의 정한 몫보다 많이 잃지 않고, 대시하는 동안은 맞지 않는다", () => {
  const world = fightWorld({ stage: 60 });
  world.hurt(1e6, "blast", -1, 0, 0);
  assert.ok(Math.abs(world.player.hp - world.stats.maxHp * (1 - HARDEST)) < 1e-9);
  assert.equal(world.hurt(50, "blast", -1, 0, 0), false);
  for (let i = 0; i < 40; i++) world.player.safe = 0;
  const other = fightWorld();
  other.step({ ...STILL, x: 1, dash: true });
  assert.ok(other.player.dash > 0);
  assert.equal(other.hurt(50, "blast", -1, 0, 0), false);
});

test("적은 플레이어의 지금 입력을 모른다: 0.2초 동안은 무엇을 눌러도 적이 똑같이 움직인다", () => {
  const make = () => {
    const world = new World({ seed: 21, stage: 7, fixed: { hp: 1e9 } });
    play(world, new Pilot("circle", 1), 60 * 12);
    return world;
  };
  const [a, b] = [make(), make()];
  const state = (w) => JSON.stringify([w.foe.x, w.foe.y, w.foe.angle, w.foe.action, w.casts.map((c) => [c.attack, c.part, c.angle]), w.random.state]);
  assert.equal(state(a), state(b));
  // 플레이어의 탄환이 적에게 닿으면 결과가 달라지는 것이 당연하므로 쏘지 않는다. 가까이 부딪힐 일도 없게 떼어 놓는다.
  for (const w of [a, b]) {
    for (let i = w.bullets.count - 1; i >= 0; i--) w.bullets.remove(i);
    w.dangers = [];
    w.mobs = [];
    w.player.safe = 9;
  }
  let split = -1;
  for (let k = 0; k < 90; k++) {
    a.step({ ...STILL, x: 1 });
    b.step({ ...STILL, x: -1, y: 1 });
    if (split < 0 && state(a) !== state(b)) split = k;
    if (k < LAG) assert.equal(state(a), state(b), `${k}걸음 만에 알아챘다`);
  }
  assert.ok(split >= LAG);
});

test("조준은 배운 버릇을 따라 달라진다", () => {
  const mind = new Mind();
  const seen = { x: 640, y: 600, vx: 0, vy: 0, dashing: false, hp: 1 };
  for (let i = 0; i < 20; i++) mind.behavior.dodge[1] += 1;
  // 적이 위에서 내려다볼 때 적의 오른쪽은 화면의 왼쪽이다.
  assert.ok(mind.aim("dodge", seen, 640, 200, 400, 0, true)[0] < 560);
  mind.behavior.dodge.fill(0);
  mind.behavior.dodge[0] = 5;
  assert.ok(mind.aim("dodge", seen, 640, 200, 400, 0, true)[0] > 720);
  assert.deepEqual(mind.aim("direct", seen, 640, 200, 400, 0, true), [640, 600]);
  for (const aim of AIMS) for (const v of mind.aim(aim.id, { ...seen, x: 5, vx: -900 }, 640, 200, 50, 1, true)) assert.ok(Number.isFinite(v));
});

test("보여 준 대응 전략이 다음 전투에서 실제로 쓰인다", () => {
  const world = fightWorld({ stage: 6, fixed: { hp: 1e9 } });
  play(world, new Pilot("rightward", 1), 60 * 70);
  world.mind.adapt();
  assert.equal(world.mind.plan.side, 0, "마주 본 오른쪽으로 피하는 버릇");
  const { plans, facts } = world.mind.report(null);
  assert.ok(plans.some((p) => p.text.includes("오른쪽 퇴로")));
  assert.ok(facts[0].text.startsWith("공격받을 때 오른쪽으로 피한 비율"));
  // 직선 탄환에 그쪽 탄환이 덧붙는다.
  const count = (side) => {
    const w = fightWorld({ stage: 6, fixed: { hp: 1e9 } });
    w.mind.plan = { ...w.mind.plan, side };
    w.foe.rest = 1e9;
    const cast = begin(w, 0);
    let most = 0;
    for (let k = 0; k < 90; k++) {
      w.player.hp = 100;
      w.step(STILL);
      most = Math.max(most, w.bullets.count);
    }
    assert.ok(cast.fired);
    return most;
  };
  assert.ok(count(0) > count(-1));
});

test("표본이 모자라면 수치 대신 학습 중이라고 한다", () => {
  const { facts } = new Mind().report(null);
  assert.ok(facts.every((f) => f.thin && f.text.includes("학습 중")));
});

test("기억은 요약만 남고, 상한을 넘지 않으며, 망가진 글은 버린다", () => {
  const world = fightWorld({ stage: 8, fixed: { hp: 1e9 } });
  play(world, new Pilot("aggressive", 2), 60 * 120);
  let memory = world.mind.remember(1);
  const text = JSON.stringify(memory);
  assert.ok(text.length < 4000, `${text.length}자`);
  assert.ok(!/"(x|y|path|keys?|input)"/.test(text));
  assert.deepEqual(parseMemory(JSON.parse(text)), memory);
  for (let k = 0; k < 50; k++) {
    const mind = new Mind();
    mind.recall(memory);
    for (let i = 0; i < 500; i++) mind.learn(0, "linear", 1);
    memory = mind.remember(k);
  }
  const mind = new Mind();
  mind.recall(memory);
  assert.ok(mind.attacks.arms.every((a) => a.tries <= CEILING.arm + 1e-9));
  for (let i = 0; i < N; i++) assert.ok(mind.behavior.calm.mass(i, i) <= CEILING.row + 1e-9);
  // 아무리 이겨도 다른 공격을 시험할 여지가 남는다.
  const random = createRandom(1);
  const picks = Array.from({ length: 4000 }, () => mind.attacks.choose(random));
  assert.ok(picks.some((i) => i !== 0));
  for (const bad of [null, {}, { ...memory, version: 2 }, { ...memory, calm: [1] }, { ...memory, dodge: [1, 2, 3, 4, "x"] }, { ...memory, attacks: memory.attacks.map(() => [1, 9]) }]) assert.equal(parseMemory(bad), null);
});

test("새로 시작하면 능력치는 처음으로 돌아가고 배운 것만 이어진다", () => {
  const a = new World({ seed: 1, stage: 12 });
  play(a, new Pilot("circle", 1), 60 * 60);
  const b = new World({ seed: 1, memory: a.mind.remember(1) });
  assert.equal(b.foe.max, tier(1).hp);
  assert.equal(b.tier.damage, 1);
  assert.ok(b.behavior.calm.counts.some((v) => v > 0));
});

test("형태가 바뀌면 크기와 장갑, 공격의 수도 바뀐다", () => {
  assert.deepEqual([1, 5, 10, 15, 20, 30, 99].map(formOf), [0, 1, 2, 3, 4, 5, 5]);
  assert.equal(new Set(FORMS.map((f) => `${f.r}/${f.speed}`)).size, FORMS.length);
  assert.equal(new World({ seed: 1, stage: 10 }).foe.plates.length, 6);
  assert.equal(new World({ seed: 1, stage: 15 }).mobs.filter((m) => m.kind === "clone").length, 2);
  const copied = new World({ seed: 1, stage: 20, build: { multishot: 3, laser: 1 } }).foe.copied;
  assert.deepEqual(copied, ["fan", "beam"]);
});

test("같은 씨앗과 같은 조작이면 결과가 끝까지 같다", () => {
  const run = () => {
    const world = new World({ seed: 99, stage: 11, build: { multishot: 2, orbit: 3, homing: 2, drone: 1 } });
    play(world, new Pilot("careful", 3), 60 * 45);
    return [world.foe.hp, world.player.hp, world.player.x, world.bullets.count, world.random.state];
  };
  assert.deepEqual(run(), run());
});

test("모든 능력과 진화를 갖고 오래 싸워도 값이 망가지지 않는다", () => {
  const build = Object.fromEntries(UPGRADES.map((u) => [u.id, u.max]));
  const world = new World({ seed: 5, stage: 30, build, fixed: { hp: 6e4 } });
  world.evolved = EVOLUTIONS.map((e) => e.id);
  const pilot = new Pilot("careful", 1);
  const kinds = new Set();
  let most = 0;
  for (let k = 0; k < 60 * 240 && world.status !== "won"; k++) {
    const input = pilot.read(world);
    input.dash = k % 100 === 0;
    if (k % 300 === 0) input.skill = true;
    world.step(input);
    if (world.player.hp < 60) world.player.hp = 60;
    for (const e of world.events) kinds.add(e.type);
    world.events.length = 0;
    most = Math.max(most, world.bullets.count);
    assert.ok(Number.isFinite(world.player.x + world.player.y + world.foe.x + world.foe.y + world.foe.hp + world.player.hp));
    assert.ok(world.player.x >= 0 && world.player.x <= W && world.player.y >= 0 && world.player.y <= H);
    assert.ok(world.player.hp <= world.stats.maxHp + 1e-6);
  }
  assert.ok(most < CAPACITY);
  for (const type of ["laser", "slash", "strike", "hole", "morph", "terrain", "explosion", "lightning"]) assert.ok(kinds.has(type), type);
});

test("자동 조준은 가까운 적을 겨눈다", () => {
  const world = fightWorld();
  world.player.x = 640;
  world.player.y = 600;
  world.foe.x = 640;
  world.foe.y = 200;
  world.foe.vx = world.foe.vy = 0;
  assert.ok(Math.abs(autoAim(world) + Math.PI / 2) < 0.01);
});
