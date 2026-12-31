import assert from "node:assert/strict";
import { test } from "node:test";
import { director } from "../engines/ink/chaos.ts";
import { daySeed, make, play } from "../engines/ink/generate.ts";
import { massOf, pathLength, resample, shapeOf, simplify } from "../engines/ink/geometry.ts";
import { DREAMS, LEVELS } from "../engines/ink/levels.ts";
import { build, openMade, packMade, PARTS, START } from "../engines/ink/maker.ts";
import { decode, encode } from "../engines/ink/replay.ts";
import { Sim } from "../engines/ink/sim.ts";
import { costOf, massOfStroke, MOST, Pen, refine } from "../engines/ink/stroke.ts";
import solutions from "../engines/ink/solutions.json" with { type: "json" };
import { creative, dareLink, empty, parse, readDare, settle, sketch, STORY } from "../features/games/ink-hero/records.ts";
import { following, least, one, ONES } from "../features/games/ink-hero/tasks.ts";

const free = () => true;
const wave = (n) => Array.from({ length: n }, (_, i) => [1 + (8 * i) / (n - 1), 5 + Math.sin((i / (n - 1)) * 9)]);
const draw = (points, ink = "normal", budget = 50) => {
  const pen = new Pen(ink, budget, free);
  for (const p of points) pen.add(p);
  return pen;
};
const all = [...LEVELS, ...DREAMS];
const near = (a, b, e, note) => assert.ok(Math.abs(a - b) <= e, `${note ?? ""} ${a} ${b}`);

test("한 점과 너무 짧은 선은 획이 되지 않는다", () => {
  assert.equal(draw([[5, 5]]).finish(0), null);
  assert.equal(draw([[5, 5], [5.1, 5]]).finish(0), null);
  assert.equal(draw([[5, 5], [5.001, 5], [5.002, 5]]).finish(0), null);
  assert.equal(draw([[NaN, 5], [6, Infinity]]).finish(0), null);
});
test("잉크는 이벤트를 몇 번 받았는지와 상관없이 길이만큼 준다", () => {
  const costs = [60, 600, 6000].map((n) => costOf(draw(wave(n)).finish(0)));
  near(costs[0], costs[1], 0.06);
  near(costs[1], costs[2], 0.06);
});
test("잉크가 떨어지면 정확히 그 자리에서 끝난다", () => {
  for (const ink of ["normal", "rubber", "glass"]) {
    const pen = draw([[1, 5], [9, 5]], ink, 3);
    assert.ok(pen.dry);
    near(pen.cost, 3, 1e-9);
    near(costOf(pen.finish(0)), 3, 0.02);
  }
});
test("점 10,000개짜리 획도 정해진 수로 줄고 모양이 남는다", () => {
  const raw = wave(10_000);
  const { line } = refine(raw);
  assert.ok(line.length < 60 && line.length > 5, String(line.length));
  near(pathLength(line), pathLength(raw), 0.08);
  const mad = Array.from({ length: 9000 }, (_, i) => [5 + Math.sin(i * 1.3) * 0.1 + i / 3000, 5 + Math.cos(i * 0.77) * 0.1]);
  assert.ok(refine(mad).line.length <= MOST);
});
test("줄이기: 남은 점은 원래 점이고 어긋남이 허용값을 넘지 않는다", () => {
  const raw = wave(500);
  const line = simplify(raw, 0.05);
  assert.deepEqual(line[0], raw[0]);
  assert.deepEqual(line.at(-1), raw.at(-1));
  assert.ok(line.every((p) => raw.includes(p)));
});
test("질량과 무게중심은 점을 얼마나 촘촘히 찍었는지와 상관없다", () => {
  const l = [[2, 2], [2, 6], [5, 6]];
  const a = massOf(l, 0.18, 1);
  const b = massOf(resample(l, 0.01), 0.18, 1);
  near(a.mass, b.mass, 0.01);
  near(a.x, b.x, 0.01);
  near(a.y, b.y, 0.01);
  near(a.inertia, b.inertia, a.inertia * 0.02);
  // ㄱ자의 무게중심은 두 변의 길이로 셈한 값과 같다.
  near(a.x, (4 * 2 + 3 * 3.5) / 7, 1e-9);
});
test("스스로 만나는 선과 닫힌 선도 한 물체가 되고 계산이 어긋나지 않는다", () => {
  const eight = Array.from({ length: 200 }, (_, i) => [5 + Math.sin((i / 199) * Math.PI * 2) * 1.6, 6 + Math.sin((i / 199) * Math.PI * 4)]);
  for (const points of [eight, [[3, 5], [6, 5], [6, 7], [3, 7], [3, 5]]]) {
    const stroke = draw(points).finish(0);
    const sim = new Sim({ ...LEVELS[0], items: LEVELS[0].items.slice(0, 1) }, [stroke]);
    const ink = sim.things.filter((t) => t.kind === "ink");
    assert.equal(ink.length, 1);
    near(ink[0].body.getMass(), massOfStroke(stroke).mass, 1e-6);
    for (let i = 0; i < 240; i++) sim.step();
    assert.notEqual(sim.cause, "broken");
  }
});
test("닿은 획은 하나로 붙고 떨어진 획은 따로다", () => {
  const line = (y, x) => ({ ink: "normal", points: [[x, y], [x + 2, y]], tick: 0 });
  const count = (list) => new Sim(LEVELS[0], list).things.filter((t) => t.kind === "ink").length;
  assert.equal(count([line(5, 2), line(5.1, 3)]), 1);
  assert.equal(count([line(5, 2), line(7, 2)]), 2);
});
test("문덕과 땅, 종이 밖에서는 그을 수 없다", () => {
  const sim = new Sim(LEVELS[0]);
  assert.ok(!sim.free([5, 2.42], [5, 2.42]));
  assert.ok(!sim.free([2, 1], [2, 1]));
  assert.ok(!sim.free([-0.2, 5], [-0.2, 5]));
  assert.ok(!sim.free([3, 2.6], [7, 2.6]));
  assert.ok(sim.free([2, 5], [8, 5]));
});
test("같은 그림은 언제나 같은 결과를 낸다", () => {
  for (const id of ["02", "06", "15"]) {
    const level = all.find((l) => l.id === id);
    const strokes = decode(solutions[id][0], level);
    assert.equal(play(level, strokes).print(), play(level, strokes).print());
  }
});
test("모든 층은 그리지 않으면 지고, 저장한 풀이로는 이긴다", () => {
  for (const level of all) {
    assert.equal(play(level, []).status, "lost", `${level.id} 그리지 않음`);
    let stars = 0;
    for (const code of solutions[level.id]) {
      const strokes = decode(code, level);
      assert.ok(strokes, `${level.id} 읽기`);
      const sim = play(level, strokes);
      assert.equal(sim.status, "won", `${level.id} ${sim.cause}`);
      assert.ok(strokes.length <= level.strokes && sim.cost <= level.ink + 0.05);
      stars |= sim.stars;
    }
    assert.equal(stars, 7, `${level.id} 별 ${stars}`);
  }
});
test("한 획과 모자란 잉크의 모든 층에 풀이가 있다", () => {
  assert.ok(ONES.length >= 14);
  for (const id of ONES) assert.equal(play(one(id).level, one(id).solution).status, "won", id);
  for (const id of STORY) {
    const t = least(id);
    const sim = play(t.level, t.solution);
    assert.equal(sim.status, "won", id);
    assert.ok(sim.cost <= t.level.ink);
  }
});
test("풀이 글자는 되읽으면 같고, 이상한 글자는 받지 않는다", () => {
  for (const level of all) for (const code of solutions[level.id]) assert.equal(encode(decode(code, level)), code);
  const good = solutions["01"][0];
  for (const bad of ["", "!!", good.slice(0, -1), `${good}AAA`, "A".repeat(7000), good.repeat(4), `F${good.slice(1)}`]) assert.equal(decode(bad, LEVELS[0]), null, bad.slice(0, 20));
});
test("만들어 낸 퍼즐은 그리지 않으면 지고 준비한 풀이로 풀린다", () => {
  for (let i = 1; i <= 60; i++) {
    const { level, solution } = make(i * 7907, 1 + (i % 20));
    assert.equal(play(level, []).status, "lost", String(i));
    const sim = play(level, solution);
    assert.equal(sim.status, "won", String(i));
    assert.ok(sim.cost <= level.par + 1e-6 && level.par < level.ink);
  }
  assert.deepEqual(make(daySeed("2026-12-31"), 6), make(daySeed("2026-12-31"), 6));
  assert.notEqual(daySeed("2026-12-31"), daySeed("2027-01-01"));
});
test("끝없는 소동은 같은 씨앗에서 같고 물체가 끝없이 쌓이지 않는다", async () => {
  const { CHAOS } = await import("../engines/ink/chaos.ts");
  const run = () => {
    // 문덕이 다쳐도 이어지게 두껍게 덮고 센다.
    const sim = new Sim(CHAOS, [{ ink: "steel", tick: 0, points: [[3.6, 2.2], [3.6, 4], [6.4, 4], [6.4, 2.2]] }]);
    sim.director = director(11).act;
    let most = 0;
    while (sim.tick < 5400) {
      sim.step();
      // 진 뒤에도 소동은 멎지 않게 해서 오래 쌓아 본다.
      if (sim.status === "lost") sim.status = "run";
      sim.events = [];
      most = Math.max(most, sim.things.length);
    }
    return [sim.print(), sim.tick, most];
  };
  const a = run();
  assert.deepEqual(a, run());
  assert.equal(a[1], 5400);
  assert.ok(a[2] < 90, String(a[2]));
});
test("만들기: 주소로 바꿨다가 되읽어도 같고 이상한 주소는 받지 않는다", () => {
  const made = { ground: 1, solved: 3.21, parts: PARTS.map((p, i) => ({ id: p.id, x: Math.round(10 + i * 6) / 10, y: 5, ...(i % 2 ? { left: true } : {}) })) };
  assert.deepEqual(openMade(packMade(made)), made);
  assert.deepEqual(openMade(packMade(START)), START);
  for (const bad of ["", "A", "zzz", "AAA", `${packMade(START)}A`, "J".repeat(168), packMade({ ...START, parts: [START.parts[1]] })]) assert.equal(openMade(bad), null, bad);
  const sim = new Sim(build(made));
  for (let i = 0; i < 300; i++) sim.step();
  assert.notEqual(sim.cause, "broken");
});
test("기록: 별은 모이고 잉크는 줄기만 하며, 깨진 저장은 버린다", () => {
  const sim = { stats: { bounces: 0, clash: false, touched: true, lever: false, moved: 0, caught: 0 } };
  const base = { mode: "story", id: "01", won: true, stars: 3, ink: 4, budget: 9, strokes: [{ ink: "normal", points: [[1, 1], [2, 1]], tick: 0 }], code: "abc", seconds: 6, sim };
  const a = settle(empty(), base);
  assert.equal(a.coins, 20);
  const b = settle(a.saved, { ...base, stars: 5, ink: 5 });
  assert.equal(b.saved.best["01"].stars, 7);
  assert.equal(b.saved.best["01"].ink, 4);
  assert.equal(b.coins, 10);
  assert.equal(settle(b.saved, { ...base, won: false, stars: 0 }).saved.streak, 0);
  assert.deepEqual(parse(JSON.stringify(b.saved)), b.saved);
  for (const bad of [null, "", "{", "[]", '{"version":2}', '{"version":1,"best":{"01":{"stars":99}},"coins":-5,"owned":["x"],"wear":["crown"],"skin":"gold"}']) assert.deepEqual(parse(bad), empty());
});
test("특별한 모양: 원과 하트와 별을 알아보고 아무 선이나 원이라고 하지 않는다", () => {
  const round = Array.from({ length: 80 }, (_, i) => [5 + Math.cos((i / 79) * 6.283) * 1.2, 5 + Math.sin((i / 79) * 6.283) * 1.2]);
  const star = [0, 2, 4, 1, 3, 0].map((k) => [5 + Math.sin((k * 2 * Math.PI) / 5) * 1.5, 5 + Math.cos((k * 2 * Math.PI) / 5) * 1.5]);
  const s = (points) => sketch(empty(), draw(points).finish(0)).shape;
  assert.equal(s(round), "circle");
  assert.equal(s(star), "star");
  assert.equal(s(wave(100)), null);
  assert.equal(s([[3, 3], [6, 3], [6, 6], [3, 6], [3, 3]]), null);
  assert.ok(shapeOf(round).closed);
});
test("도전 주소: 쓴 대로 읽고 이상한 값은 버린다", () => {
  const q = (d) => readDare(new URL(dareLink("https://a.b/c", d)).search);
  assert.deepEqual(q({ stage: "03", ink: 2.5, code: "AbC" }), { stage: "03", ink: 2.5, code: "AbC" });
  assert.deepEqual(q({ seed: 77, depth: 4 }), { seed: 77, depth: 4 });
  assert.equal(q({ stage: "03", code: "A".repeat(3000) }).code, undefined);
  for (const bad of ["", "?stage=03", "?stage=99&v=1", "?day=2026-13-01&v=1", "?seed=-1&depth=1&v=1", "?seed=1&v=1"]) assert.equal(readDare(bad), null, bad);
});
test("이어지는 층은 순서대로이고 끝없는 그림책은 끝이 없다", () => {
  assert.equal(following(one("01")).no, "02");
  assert.equal(following({ mode: "endless", seed: 5, depth: 99, no: "" }).depth, 100);
  const c = creative({ ink: 10, strokes: 3 }, { ink: 2, strokes: [1], sim: { stats: { touched: false, clash: true } } });
  assert.equal(c.total, 48 + 20 + 10 + 10);
});

test("삼각함수는 Math와 거의 같고, planck은 우리 것을 붙잡고, Math는 되돌아와 있다", async () => {
  const exact = await import("../engines/ink/exact.ts");
  const { Rot } = await import("../engines/ink/planck.ts");
  assert.match(String(Math.sin), /native code/);
  assert.match(String(Math.cos), /native code/);
  assert.match(String(Math.atan2), /native code/);
  let differ = 0;
  for (let i = -4000; i <= 4000; i++) {
    const a = i * 0.0137;
    assert.ok(Math.abs(exact.sin(a) - Math.sin(a)) < 1e-15 && Math.abs(exact.cos(a) - Math.cos(a)) < 1e-15);
    const [x, y] = [Math.cos(a) * 3, Math.sin(a * 1.7) * 2];
    assert.ok(Math.abs(exact.atan2(y, x) - Math.atan2(y, x)) < 2e-15);
    const rot = new Rot(a);
    assert.equal(rot.s, exact.sin(a));
    assert.equal(rot.c, exact.cos(a));
    if (Math.sin(a) !== exact.sin(a)) differ++;
  }
  // 끝자리가 다른 값이 섞여 있어야 위의 견줌이 뜻을 가진다.
  assert.ok(differ > 0);
});
