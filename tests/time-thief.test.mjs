import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { compose, prove, stage, build, offer, PERKS, ROOMS } from "../engines/heist/endless.ts";
import { ACT_KEY, DASH_KEY, POWER_KEY, SNEAK_KEY, way } from "../engines/heist/input.ts";
import { EXTRA, LEVELS } from "../engines/heist/levels.ts";
import { Pilot } from "../engines/heist/pilot.ts";
import { field, ray, sees } from "../engines/heist/sight.ts";
import { print, Sim } from "../engines/heist/sim.ts";
import { A, D, E, G, WON } from "../engines/heist/state.ts";
import { GUARDS, KIT } from "../engines/heist/tuning.ts";
import { createRandom } from "../engines/random.ts";
import { createInput, toFloor } from "../features/games/time-thief/input.ts";
import { allStars, dareLink, empty, opened, parse, readDare, RELICS, settle, STAGES, verdict } from "../features/games/time-thief/records.ts";

const solutions = JSON.parse(readFileSync(new URL("../engines/heist/solutions.json", import.meta.url), "utf8"));
const ALL = [...LEVELS, EXTRA];
const level = (id) => ALL.find((l) => l.id === id);
const slot = (sim, k, f) => sim.dev(sim.plan.index.get(k), f);
const wander = (random) => {
  let code = 0;
  return () => {
    if (random() < 0.06) code = random() < 0.12 ? 0 : 1 + random.int(32) + (random() < 0.2 ? SNEAK_KEY : 0);
    return code | (random() < 0.02 ? DASH_KEY : 0) | (random() < 0.05 ? ACT_KEY : 0);
  };
};
const box = (map, things = {}, more = {}) => ({ id: "t", name: "", goal: "", map, things, slots: 1, energy: 10, par: 9, rewinds: 0, ...more });

test("열세 층 모두 저장해 둔 입력으로 끝까지 풀리고 끝 상태가 끝자리까지 같다", () => {
  assert.equal(LEVELS.length, 12);
  for (const l of ALL) {
    const sim = new Sim(l);
    const { runs, print: want, ticks } = solutions[l.id];
    for (let i = 0; i < runs.length; i += 2) for (let n = 0; n < runs[i + 1]; n++) sim.apply(runs[i]);
    assert.equal(sim.status, WON, l.id);
    assert.equal(sim.tick, ticks, l.id);
    assert.equal(print(sim.s), want, l.id);
    assert.equal(sim.s[G.gems], sim.plan.gems);
  }
});

test("되감으면 분신 칸을 뺀 모든 상태가 그때와 끝자리까지 같다", () => {
  for (const l of ALL)
    for (let seed = 1; seed <= 6; seed++) {
      const random = createRandom(seed * 77);
      const next = wander(random);
      const sim = new Sim({ ...l, energy: 1000, still: undefined });
      const past = new Map([[0, sim.s.slice(0, sim.echo0)]]);
      for (let i = 0; i < 700; i++) {
        if (sim.status !== 0 || random() < 0.01) {
          const back = Math.max(1, random.int(sim.reach()));
          if (sim.reach() < 1) break;
          const to = sim.tick - Math.min(back, sim.reach());
          sim.rewind(back);
          assert.equal(sim.tick, to);
          assert.deepEqual(sim.s.slice(0, sim.echo0), past.get(to), `${l.id} 씨앗 ${seed} 걸음 ${to}`);
        }
        sim.step(next());
        past.set(sim.tick, sim.s.slice(0, sim.echo0));
      }
    }
});

test("입력 기록을 다시 돌리면 되감기와 분신까지 똑같이 되풀이된다", () => {
  for (const id of ["03", "08", "09", "12"]) {
    const random = createRandom(5);
    const next = wander(random);
    const a = new Sim(level(id));
    const log = [];
    for (let i = 0; i < 900; i++) {
      const code = a.status !== 0 || random() < 0.006 ? -(20 + random.int(200)) : next();
      if (code < 0 && a.reach() < 1) break;
      log.push(code);
      a.apply(code);
    }
    const b = new Sim(level(id));
    for (const c of log) b.apply(c);
    assert.equal(print(a.s), print(b.s), id);
    assert.equal(a.ledger.energy, b.ledger.energy);
  }
});

test("누구도 벽과 닫힌 문을 지나지 않는다", () => {
  for (const l of ALL)
    for (let seed = 1; seed <= 4; seed++) {
      const random = createRandom(seed);
      const next = wander(random);
      const sim = new Sim({ ...l, energy: 1000, guards: [] });
      for (let i = 0; i < 1200; i++) {
        if (sim.status !== 0 || random() < 0.008) sim.rewind(30 + random.int(250));
        if (sim.status !== 0) break;
        sim.step(next());
        const { w, cells } = sim.plan;
        const at = (x, y) => cells[Math.floor(y) * w + Math.floor(x)];
        assert.notEqual(at(sim.s[G.x], sim.s[G.y]), 1, `${l.id} ${i}`);
        for (let k = 0; k < 3; k++) if (sim.echo(k, E.live)) assert.notEqual(at(sim.echo(k, E.x), sim.echo(k, E.y)), 1);
      }
    }
});

test("분신은 발판을 누르고, 기록이 끝나면 사라지며 발판도 풀린다", () => {
  const sim = new Sim(level("03"));
  const p = new Pilot(sim);
  p.run([{ go: "a" }, { wait: 60 }, { back: 120 }]);
  assert.equal(slot(sim, "a", D.on), 0);
  p.run([{ until: "a" }]);
  assert.equal(sim.living, 1);
  p.run([{ until: "!a" }]);
  assert.equal(sim.living, 0);
});

test("분신은 보석을 줍거나 출구로 나가지 못한다", () => {
  const sim = new Sim(level("01"));
  const p = new Pilot(sim);
  p.run([{ go: "g" }]);
  assert.equal(sim.s[G.gems], 1);
  p.press(-140);
  assert.equal(sim.s[G.gems], 0);
  for (let i = 0; i < 200; i++) p.press(0);
  assert.equal(sim.s[G.gems], 0);
  assert.equal(slot(sim, "g", D.on), 0);
  p.run([{ go: "g" }]);
  assert.equal(sim.s[G.gems], 1);
});

test("시간 결정은 되감아도 다시 얻지 못한다", () => {
  const map = ["#########", "#@..t...#", "#......X#", "#########"];
  const sim = new Sim(box(map, { t: { type: "crystal" } }));
  const p = new Pilot(sim);
  p.run([{ go: [2.5, 1.5] }, { back: 20 }]);
  p.run([{ go: "t" }]);
  const full = sim.ledger.energy;
  p.press(-60);
  p.run([{ go: "t" }, { back: 60 }, { go: "t" }]);
  assert.ok(Math.abs(sim.ledger.energy - (full - 2)) < 1e-9);
});

test("태어나기 전으로 되감아도 분신은 자기 때에 다시 나타나고 자리 수를 넘지 않는다", () => {
  const sim = new Sim(box(["##########", "#@.......#", "#........#", "#.......X#", "##########"], { q: { type: "mark" } }, { slots: 2, energy: 60 }));
  const p = new Pilot(sim);
  p.run([{ wait: 100 }, { go: [5.5, 1.5] }]);
  const end = sim.tick;
  p.press(-(end - 100));
  assert.equal(sim.tick, 100);
  p.press(0);
  assert.equal(sim.living, 1);
  p.run([{ wait: 5 }, { back: 90 }]);
  assert.equal(sim.living, 0);
  p.press(0);
  assert.equal(sim.living, 1); // 두 번째 분신만
  for (let t = sim.tick; t < 102; t++) p.press(0);
  assert.equal(sim.living, 2);
  for (let i = 0; i < 6; i++) {
    p.run([{ wait: 40 }, { back: 30 }]);
    assert.ok(sim.cast.length <= 2);
    assert.ok(sim.tapes.size <= 2);
  }
});

test("닫힌 문 앞에서 분신은 멈추고 어긋난다", () => {
  const map = ["###########", "#@...D...X#", "#p...######", "###########"];
  const sim = new Sim(box(map, { p: { type: "plate" }, D: { type: "door", need: "!p" } }));
  const p = new Pilot(sim);
  p.run([{ wait: 30 }, { go: [8, 1.5] }]);
  p.press(-(sim.tick - 31));
  p.run([{ go: "p" }, { wait: 80 }]);
  assert.ok(sim.echo(0, E.live) === 1);
  assert.ok(sim.echo(0, E.x) < 5, String(sim.echo(0, E.x)));
  assert.ok(sim.echo(0, E.off) > 0.5);
});

test("부채꼴로 그린 자리와 들키는 자리가 같다", () => {
  const random = createRandom(9);
  let inside = 0;
  for (const l of ALL) {
    const sim = new Sim(l);
    for (let i = 0; i < 3000; i++) {
      const [x, y] = [1 + random() * (sim.plan.w - 2), 1 + random() * (sim.plan.h - 2)];
      const [tx, ty] = [1 + random() * (sim.plan.w - 2), 1 + random() * (sim.plan.h - 2)];
      if (!sim.free(x, y, false) || !sim.free(tx, ty, false)) continue;
      const dir = random() * 6.28;
      const eye = GUARDS.watcher;
      const [dx, dy] = [tx - x, ty - y];
      const d = Math.hypot(dx, dy);
      if (d < 0.5) continue;
      let off = Math.atan2(dy, dx) - dir;
      off -= Math.PI * 2 * Math.round(off / Math.PI / 2);
      const drawn = Math.abs(off) <= eye.half && ray(sim.blocks, x, y, dx / d, dy / d, eye.range) >= d - 1e-6;
      assert.equal(sees(sim.blocks, x, y, dir, eye, tx, ty), drawn);
      inside += drawn ? 1 : 0;
    }
  }
  assert.ok(inside > 100);
});

test("들킨 뒤 되감으면 경비의 눈치와 상태도 그때로 돌아간다", () => {
  const map = ["##########", "#@......w#", "#.......X#", "##########"];
  const sim = new Sim(box(map, { w: { type: "mark" } }, { guards: [{ kind: "watcher", path: "w", face: 4 }] }));
  while (sim.guard(0, A.gauge) < 1) sim.step(way(1, 0));
  assert.equal(sim.s[G.seen], 1);
  sim.rewind(100);
  assert.equal(sim.s[G.seen], 0);
  assert.equal(sim.guard(0, A.gauge), 0);
  assert.equal(sim.guard(0, A.state), 0);
});

test("힘과 기록보다 멀리 되감지 못하고, 쓴 만큼 힘이 준다", () => {
  const sim = new Sim(box(["#####", "#@..#", "#..X#", "#####"], {}, { energy: 3 }));
  for (let i = 0; i < 400; i++) sim.step(0);
  assert.equal(sim.reach(), 180);
  assert.equal(sim.rewind(120), 120);
  assert.ok(Math.abs(sim.ledger.energy - 1) < 1e-9);
  assert.equal(sim.rewind(500), 60);
  assert.equal(sim.reach(), 0);
});

test("능력은 저마다 정한 일만 한다", () => {
  const map = ["##########", "#@..B...X#", "#...######", "##########"];
  const phase = new Sim(box(map, { B: { type: "barrier" } }), { ability: "phase" });
  for (let i = 0; i < 90; i++) phase.step(way(1, 0));
  assert.ok(phase.s[G.x] < 4);
  phase.step(POWER_KEY);
  for (let i = 0; i < 60; i++) phase.step(way(1, 0));
  assert.ok(phase.s[G.x] > 5);
  const swap = new Sim(box(["##########", "#@......X#", "#........#", "##########"]), { ability: "swap" });
  for (let i = 0; i < 100; i++) swap.step(way(1, 0));
  swap.rewind(95);
  for (let i = 0; i < 80; i++) swap.step(0);
  const [mine, echo] = [swap.s[G.x], swap.echo(0, E.x)];
  swap.step(POWER_KEY);
  assert.ok(Math.abs(swap.s[G.x] - echo) < 0.2 && swap.s[G.x] > mine + 2);
  const anchor = new Sim(box(["##########", "#@......X#", "##########"]), { ability: "anchor" });
  anchor.step(POWER_KEY);
  for (let i = 0; i < 100; i++) anchor.step(way(1, 0));
  anchor.step(POWER_KEY);
  assert.ok(anchor.s[G.x] < 1.6);
  const again = anchor.ledger.energy;
  anchor.step(POWER_KEY);
  assert.equal(anchor.ledger.energy, again);
});

test("체크포인트로 돌아가면 힘과 결정이 함께 돌아가 두 번 얻지 못한다", () => {
  const sim = new Sim(box(["###########", "#@.c.t...X#", "###########"], { c: { type: "check" }, t: { type: "crystal" } }));
  const p = new Pilot(sim);
  p.run([{ go: "t" }]);
  assert.equal(sim.ledger.energy, 13);
  assert.ok(sim.retry());
  assert.equal(sim.ledger.energy, 10);
  p.run([{ go: "t" }]);
  assert.equal(sim.ledger.energy, 13);
});

test("두 발판의 층은 혼자서 풀 수 없다: 닫힌 문을 두고는 보석에 닿지 못하고 두 발판은 한 몸으로 누르지 못한다", () => {
  const sim = new Sim(level("03"));
  const { plan } = sim;
  const door = plan.devices.find((d) => d.key === "D").thing;
  assert.deepEqual([door.need, door.latch], ["ab", undefined]);
  assert.ok(!plan.devices.some((d) => d.thing.type === "crate"));
  const [a, b] = ["a", "b"].map((k) => plan.marks.get(k));
  assert.ok(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) > 1.04);
  const far = field(sim.blocks, ...plan.start, false);
  const cell = ([x, y]) => Math.floor(y) * plan.w + Math.floor(x);
  assert.equal(far[cell(plan.marks.get("g"))], Infinity);
  sim.blocks.shut[cell(plan.marks.get("D"))] = 0;
  assert.ok(field(sim.blocks, ...plan.start, false)[cell(plan.marks.get("g"))] < Infinity);
});

test("무한 모드의 판은 같은 씨앗이면 같고, 고른 판은 모두 기본 힘만으로 풀린다", () => {
  const met = new Set();
  for (let seed = 1; seed <= 12; seed++)
    for (const depth of [1, 3, 5, 8]) {
      const s = stage(seed, depth);
      assert.ok(prove(s).ok, `${seed}-${depth}`);
      assert.deepEqual(stage(seed, depth).level.map, s.level.map);
      assert.ok(s.level.map.every((r) => r.length === s.level.map[0].length));
      s.rooms.forEach((r) => met.add(r));
    }
  assert.equal(met.size, ROOMS.length);
});

test("힘은 고른 순서만으로 다시 계산되고 한도를 넘겨 권하지 않는다", () => {
  assert.equal(build(["rewind", "energy", "slot"]).rewind, 360);
  assert.equal(build(["slot", "slot", "slot", "slot"]).slots, 3);
  const have = ["slot", "slot"];
  for (let d = 1; d < 40; d++) {
    const o = offer(3, d, have);
    assert.equal(new Set(o.map((p) => p.id)).size, 3);
    assert.ok(!o.some((p) => p.id === "slot"));
  }
  assert.ok(PERKS.length >= 12);
  assert.equal(KIT.slots, 1);
});

test("장치 번호가 시간 결정의 비트 수를 넘지 않는다", () => {
  for (const l of ALL) assert.ok(new Sim(l).plan.devices.length < 31);
  for (let s = 1; s < 60; s++) assert.ok(new Sim(compose(s, 12, KIT, 10).level).plan.devices.length < 31);
});

const finish = (more) => ({ stage: "01", stars: 1, time: 9, rewinds: 0, spent: 0, most: 0, relic: null, guards: false, ...more });
test("별은 따로 얻어도 모이고, 기록은 더 좋은 쪽만 남는다", () => {
  let s = settle(empty(), finish({ stars: 3, time: 9 })).saved;
  const next = settle(s, finish({ stars: 5, time: 6, rewinds: 1, spent: 2 }));
  s = next.saved;
  assert.deepEqual(s.best["01"], { stars: 7, time: 6, rewinds: 0, spent: 0 });
  assert.deepEqual(next.fresh, ["undo"]);
  assert.equal(allStars(s), 3);
  assert.equal(s.last, "02");
  assert.ok(opened(s, "02") && !opened(s, "03") && !opened(s, "13"));
  for (const relic of Object.keys(RELICS)) s = settle(s, finish({ relic })).saved;
  assert.ok(opened(s, "13") && s.marks.includes("museum"));
  assert.match(verdict(2, 3, false), /세 사람/);
});
test("망가지거나 꾸며 낸 기록은 아는 것만 골라 읽는다", () => {
  assert.deepEqual(parse("{"), empty());
  assert.deepEqual(parse(JSON.stringify({ version: 9, far: 3 })), empty());
  const p = parse(JSON.stringify({ version: 1, best: { "01": { stars: 99, time: 1, rewinds: 0, spent: 0 }, "02": { stars: 7, time: 5, rewinds: 1, spent: 1 }, zz: {} }, relics: ["watch", "nope"], far: -4, last: "77", settings: { volume: 4, music: 0.2, grade: "ultra" } }));
  assert.deepEqual(Object.keys(p.best), ["02"]);
  assert.deepEqual(p.relics, ["watch"]);
  assert.equal(p.far, 0);
  assert.equal(p.last, "01");
  assert.deepEqual(p.settings, { music: 0.2 });
});
test("도전 주소는 되돌아 읽히고 다른 버전과 없는 층은 받지 않는다", () => {
  for (const d of [{ stage: "03" }, { seed: 77 }]) assert.deepEqual(readDare(new URL(dareLink("https://x.test/games/time-thief", d)).search), d);
  for (const q of ["?stage=03&v=2", "?stage=99&v=1", "?stage=13&v=1", "?seed=-1&v=1", "?seed=a&v=1", ""]) assert.equal(readDare(q), null);
});
test("막대가 가리킨 쪽은 등각 화면에서 같은 쪽으로 보인다", () => {
  for (let a = 0; a < 6.28; a += 0.3) {
    const [x, y] = toFloor(Math.cos(a), Math.sin(a));
    // 등각 투영: 오른쪽은 (x - y)/√2, 아래는 (x + y)/√6.
    const seen = Math.atan2((x + y) / Math.sqrt(6), (x - y) / Math.SQRT2);
    assert.ok(Math.abs(Math.sin((seen - a) / 2)) < 1e-9);
  }
  const input = createInput();
  input.key("KeyE", true);
  assert.equal(input.take() & ACT_KEY, ACT_KEY);
  assert.equal(input.take() & ACT_KEY, 0);
});
test("모든 층의 풀이는 별 세 개를 얻는다", () => {
  for (const id of STAGES) {
    const sim = new Sim(level(id), { slots: level(id).slots });
    const { runs } = solutions[id];
    for (let i = 0; i < runs.length; i += 2) for (let n = 0; n < runs[i + 1]; n++) sim.apply(runs[i]);
    assert.equal(sim.status, WON, id);
    assert.ok(sim.tick / 60 <= level(id).par && !sim.s[G.seen], `${id} ${sim.tick / 60} ${sim.s[G.seen]}`);
  }
});
