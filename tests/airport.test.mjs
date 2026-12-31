import assert from "node:assert/strict";
import { test } from "node:test";
import { CLEAR, SHARE, clear, fair, makeBag, needsOpen, ROOM } from "../engines/airport/baggage.ts";
import { live, SKILLS } from "../engines/airport/bots.ts";
import { addLane, assign, build, buy, canPromote, fire, hire, applicants, newCareer, parseCareer, priceOf, promote, settle, train } from "../engines/airport/career.ts";
import { payslip, promotable, RANKS, review, total } from "../engines/airport/economy.ts";
import { plan, STORIES, storyOf } from "../engines/airport/events.ts";
import { deep, ITEMS } from "../engines/airport/items.ts";
import { guillotine, maxRects, pack1d, shelf } from "../engines/airport/packing.ts";
import { Cast, KINDS, MOODS } from "../engines/airport/people.ts";
import { draftRule, rulesFor } from "../engines/airport/rulebook.ts";
import { conflicts, hidden, judge, makeRule, PLACES, sure } from "../engines/airport/rules.ts";
import { FULL, Shift } from "../engines/airport/shift.ts";
import { perks, UPGRADES, upkeep } from "../engines/airport/upgrades.ts";
import { createRandom } from "../engines/random.ts";
import { fromFile, parse, toFile } from "../features/games/airport-security/records.ts";

const lands = Object.keys(PLACES);
const thing = (id, more = {}) => ({ key: Math.random(), id, color: null, sticker: null, alive: false, inside: null, x: 2, y: 2, angle: 0, layer: 0, ...more });
const setup = (more = {}) => ({ seed: 11, day: 6, rank: 2, gear: {}, trust: 60, satisfaction: 70, ...more });
/** 정답대로 일한다. until에 이를 때까지 0.05초씩 흐른다. */
function run(shift, { until = () => false, choose = 0, answer = (v) => v } = {}) {
  for (let i = 0; i < 40_000 && shift.status !== "done" && !until(shift); i++) {
    shift.update(0.05);
    if (shift.card) shift.choose(shift.card.choices[choose] ?? shift.card.choices[0]);
    if (shift.jam || shift.slime) shift.tap();
    if (until(shift)) break;
    if (shift.canDecide()) {
      const { bag, p } = shift.now;
      if (needsOpen(bag, p.to, shift.rules) && shift.stage === "scan") shift.open();
      else shift.decide(answer(judge(bag.things, p.to, shift.rules).verdict));
    }
  }
  return shift;
}

test("물건은 30가지가 넘고 저마다 자료가 갖춰져 있다", () => {
  assert.ok(ITEMS.length >= 34);
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
  assert.equal(new Set(ITEMS.map((i) => i.name)).size, ITEMS.length);
  for (const i of ITEMS) {
    assert.ok(i.w >= 1 && i.h >= 1 && i.w <= 8 && i.h <= 6, i.id);
    assert.ok(i.note.length > 4, i.id);
  }
});

test("날마다의 규칙에는 서로 부딪치는 짝이 없고 가리키는 물건이 있다", () => {
  for (let seed = 1; seed <= 60; seed++)
    for (const day of [1, 2, 3, 5, 8, 14, 30, 90]) {
      const rules = rulesFor(seed, day);
      assert.deepEqual(conflicts(rules), []);
      assert.equal(new Set(rules.map((r) => r.id)).size, rules.length);
      assert.ok(rules.length >= 2 && rules.length <= 8);
      for (const r of rules) assert.ok(r.text.length > 3 && r.since <= day);
    }
});
test("같은 무게로 다른 처분을 내리는 규칙은 충돌로 잡힌다", () => {
  const a = makeRule({ target: { item: "duck" }, when: { color: "yellow" }, action: "reject" }, 1);
  const b = { ...makeRule({ target: { item: "duck" }, when: {}, action: "special" }, 1), priority: a.priority };
  assert.equal(conflicts([a, b]).length, 1);
  assert.equal(conflicts([a, makeRule({ target: { item: "duck" }, when: { to: "moon" }, action: "allow" }, 1)]).length, 0);
});
test("근무 중에 생긴 규칙도 이미 있는 규칙과 부딪치지 않는다", () => {
  for (let seed = 1; seed < 80; seed++) {
    const rules = rulesFor(seed, 7);
    const more = draftRule(createRandom(seed), 7, rules, ["except"]);
    if (more) assert.deepEqual(conflicts([...rules, more]), []);
  }
});

test("판정: 예외가 가장 먼저고 특별 처리가 거절보다 앞선다", () => {
  const rule = (target, when, action) => makeRule({ target, when, action }, 1);
  const rules = [rule({ tag: "fruit" }, {}, "reject"), rule({ item: "banana" }, { to: "moon" }, "allow"), rule({ item: "egg" }, {}, "special")];
  assert.equal(judge([thing("banana")], "cloud", rules).verdict, "reject");
  assert.equal(judge([thing("banana")], "moon", rules).verdict, "pass");
  assert.equal(judge([thing("banana"), thing("egg")], "cloud", rules).verdict, "special");
  assert.equal(judge([thing("socks")], "cloud", rules).verdict, "pass");
});
test("판정: 개수, 색, 확인표, 살아 있음, 상자 속", () => {
  const one = (when, action = "reject", item = "duck") => [makeRule({ target: { item }, when, action }, 1)];
  const ducks = (n) => Array.from({ length: n }, () => thing("duck"));
  assert.equal(judge(ducks(3), "moon", one({ over: 3 })).verdict, "pass");
  assert.equal(judge(ducks(4), "moon", one({ over: 3 })).verdict, "reject");
  assert.equal(judge([thing("console", { color: "blue" })], "moon", one({ color: "blue" }, "special", "console")).verdict, "special");
  assert.equal(judge([thing("console", { color: "red" })], "moon", one({ color: "blue" }, "special", "console")).verdict, "pass");
  assert.equal(judge([thing("camera", { sticker: true })], "moon", one({ unchecked: true }, "reject", "camera")).verdict, "pass");
  assert.equal(judge([thing("camera", { sticker: false })], "moon", one({ unchecked: true }, "reject", "camera")).verdict, "reject");
  assert.equal(judge([thing("doll", { alive: true })], "moon", one({ alive: true }, "special", "doll")).verdict, "special");
  assert.equal(judge([thing("lockbox", { inside: thing("duck") })], "moon", one({})).verdict, "reject");
});
test("색 규칙이 걸린 물건은 열기 전에는 알 수 없다고 본다", () => {
  const rules = [makeRule({ target: { item: "cap" }, when: { color: "red" }, action: "reject" }, 1)];
  assert.ok(hidden(rules[0]));
  assert.equal(sure([thing("cap", { color: "blue" })], "moon", rules), false);
  assert.equal(sure([thing("socks", { color: "red" })], "moon", rules), true);
  assert.equal(sure([thing("lockbox", { inside: thing("socks") })], "moon", rules), false);
});

test("만들어진 가방은 방 안에 있고 까닭이 되는 물건이 가려지지 않는다", () => {
  let n = 0;
  for (const day of [1, 3, 6, 12, 40])
    for (let i = 0; i < 160; i++) {
      const rules = rulesFor(i + 1, day);
      const to = lands[i % lands.length];
      const bag = makeBag({ id: i, seed: i * 977 + day, day, to, rules });
      const { w, h } = ROOM[bag.size];
      assert.ok(fair(bag, to, rules), `${day}/${i}`);
      for (const t of bag.things) assert.ok(t.x > 0 && t.x < w && t.y > 0 && t.y < h);
      for (const c of judge(bag.things, to, rules).causes) {
        const outer = bag.things.find((t) => [...deep([t])].includes(c.thing));
        assert.ok(clear(outer, bag.things) >= CLEAR);
      }
      assert.equal(new Set([...deep(bag.things)].map((t) => t.key)).size, [...deep(bag.things)].length);
      n++;
    }
  assert.equal(n, 800);
});
test("원하는 정답의 가방을 만들 수 있고 세 답이 고루 나온다", () => {
  const count = { pass: 0, reject: 0, special: 0 };
  for (let i = 0; i < 900; i++) {
    const rules = rulesFor((i % 30) + 1, 8);
    count[judge(makeBag({ id: i, seed: i + 5, day: 8, to: "octo", rules }).things, "octo", rules).verdict]++;
  }
  for (const v of ["pass", "reject", "special"]) assert.ok(Math.abs(count[v] / 900 - SHARE[v]) < 0.09, `${v} ${count[v]}`);
});
test("같은 씨앗은 같은 가방과 같은 하루를 만든다", () => {
  const make = () => makeBag({ id: 1, seed: 99, day: 9, to: "moon", rules: rulesFor(3, 9) });
  assert.deepEqual(make(), make());
  const a = run(new Shift(setup()));
  const b = run(new Shift(setup()));
  assert.deepEqual(a.work, b.work);
});

test("승객의 겉모습과 기분은 정답과 관계가 없다", () => {
  const by = {};
  for (let seed = 1; seed <= 260; seed++) {
    const s = new Shift(setup({ seed, day: 6 }));
    s.update(0.05);
    const v = s.now;
    const verdict = judge(v.bag.things, v.p.to, s.rules).verdict;
    for (const key of [`mood:${v.p.mood}`, `skin:${v.p.looks.skin > 0.5}`]) {
      by[key] ??= [0, 0];
      by[key][0]++;
      by[key][1] += verdict === "pass" ? 0 : 1;
    }
  }
  // 표본이 작은 묶음은 우연히 흔들리므로 표준 오차의 네 배까지를 같다고 본다
  for (const [key, [n, bad]] of Object.entries(by)) assert.ok(Math.abs(bad / n - 0.5) < 4 * Math.sqrt(0.25 / n), `${key} ${bad}/${n}`);
});
test("승객은 열한 종류, 성격은 일곱 가지이고 대사가 바로 되풀이되지 않는다", () => {
  assert.equal(Object.keys(KINDS).length, 11);
  assert.equal(Object.keys(MOODS).length, 7);
  const cast = new Cast(4, 9);
  let before = "";
  for (let i = 0; i < 60; i++) {
    const { text } = cast.reply("pass");
    if (i % 5) assert.notEqual(text, before);
    before = text;
  }
});

test("기다림이 참을성을 넘으면 민원이 한 번만 생긴다", () => {
  const s = new Shift(setup({ day: 9 }));
  for (let i = 0; i < 3000 && s.status !== "done"; i++) {
    s.update(0.05);
    if (s.card) s.choose(s.card.choices[0]);
  }
  assert.ok(s.work.complaints > 0);
  assert.ok(s.queue.length <= FULL + 1);
  assert.equal(s.queue.filter((v) => v.p.complained).length <= s.work.complaints, true);
  assert.ok(s.satisfaction < 70);
});
test("여는 데는 시간이 들고 여는 동안에는 판정할 수 없다", () => {
  const s = run(new Shift(setup()), { until: (x) => x.stage === "scan" && x.now });
  s.open();
  assert.equal(s.stage, "opening");
  assert.equal(s.decide("pass"), null);
  for (let i = 0; i < 100; i++) s.update(0.05);
  assert.equal(s.stage, "open");
});
test("맞히면 연속과 신뢰가 오르고 틀리면 끊긴다", () => {
  const ready = (x) => x.now && x.stage === "scan" && x.status === "run";
  const s = run(new Shift(setup({ day: 1 })), { until: ready });
  const right = judge(s.now.bag.things, s.now.p.to, s.rules).verdict;
  const trust = s.trust;
  assert.equal(s.decide(right).correct, true);
  assert.equal(s.combo, 1);
  assert.ok(s.trust > trust);
  run(s, { until: ready });
  const next = judge(s.now.bag.things, s.now.p.to, s.rules).verdict;
  assert.equal(s.decide(next === "pass" ? "reject" : "pass").correct, false);
  assert.equal(s.combo, 0);
});

test("사건 열여섯 가지는 고를 것이 있고 어느 것을 골라도 하루가 끝난다", () => {
  assert.equal(STORIES.length, 16);
  for (const story of STORIES)
    story.choices.forEach((choice, at) => {
      const s = new Shift(setup({ day: 9, seed: 5 }));
      s.card = storyOf(story.id);
      s.status = "card";
      s.choose(choice);
      run(s);
      assert.equal(s.status, "done", `${story.id}/${at}`);
      assert.ok(Number.isFinite(s.work.bonus) && s.trust >= 0 && s.trust <= 100);
    });
});
test("미룬 점검은 다음 근무의 고장을 부른다", () => {
  const jam = (flags) => Array.from({ length: 400 }, (_, i) => plan(createRandom(i), 8, 170, [], new Set(flags))).filter((p) => p.some((e) => e.id === "jam")).length;
  assert.ok(jam(["deferred"]) > jam([]) * 2);
});
test("새 규정이 붙은 뒤의 가방도 판정할 수 있다", () => {
  for (let seed = 1; seed < 25; seed++) {
    const s = new Shift(setup({ seed, day: 8 }));
    s.card = storyOf("notice");
    s.status = "card";
    s.choose(s.card.choices[0]);
    for (const v of s.queue) assert.ok(fair(v.bag, v.p.to, s.rules));
    assert.deepEqual(conflicts(s.rules), []);
  }
});

test("급여명세서의 줄을 더하면 받는 돈이고 최저 보장이 있다", () => {
  const base = { handled: 20, correct: 20, missed: 0, blamed: 0, streak: 20, complaints: 0, bonus: 0, tips: 0, waited: 0 };
  const good = payslip(0, base, {});
  assert.equal(total(good), good.reduce((s, l) => s + l.amount, 0));
  assert.equal(good.find((l) => l.id === "base").amount, 80_000);
  assert.ok(total(good) > 80_000);
  const awful = payslip(0, { ...base, correct: 0, missed: 20, streak: 0, complaints: 9 }, { clarity: 3 });
  assert.equal(total(awful), 32_000);
  assert.deepEqual(RANKS.map((r) => r.pay), [80_000, 120_000, 180_000, 250_000, 350_000, 500_000, 750_000, 1_000_000, 2_000_000]);
});
test("승진은 모든 조건을 채워야 하고 기록이 새로 시작된다", () => {
  const n = RANKS[0].need;
  assert.ok(promotable(review(0, { handled: n.handled, correct: n.handled, events: 0 }, n.trust, n.satisfaction)));
  assert.ok(!promotable(review(0, { handled: n.handled - 1, correct: n.handled - 1, events: 0 }, 100, 100)));
  assert.ok(!promotable(review(8, { handled: 999, correct: 999, events: 99 }, 100, 100)));
  const c = { ...newCareer(1), record: { handled: 40, correct: 40, events: 3 }, trust: 90, satisfaction: 90 };
  assert.ok(canPromote(c));
  const up = promote(c);
  assert.equal(up.rank, 1);
  assert.equal(up.money, 120_000);
  assert.equal(up.record.handled, 0);
  assert.equal(promote(newCareer(1)).rank, 0);
});
test("장비는 돈과 직급이 있어야 사고 효과와 유지비가 따라온다", () => {
  const c = { ...newCareer(1), money: 100_000 };
  const bought = buy(c, "clarity");
  assert.equal(bought.money, 10_000);
  assert.equal(bought.gear.clarity, 1);
  assert.equal(buy(bought, "clarity"), bought);
  assert.equal(buy({ ...c, money: 1e9 }, "dog").gear.dog, undefined);
  assert.equal(priceOf(c, "dog").locked, true);
  assert.equal(upkeep({ clarity: 1 }), 1_800);
  assert.ok(perks({ tools: 2 }).open < perks({}).open && perks({ zoom: 2 }).zoom > perks({}).zoom && perks({ speed: 3 }).travel < perks({}).travel);
  for (const u of UPGRADES) {
    assert.equal(u.costs.length, u.gains.length);
    assert.ok(u.costs.every((v, i) => !i || v > u.costs[i - 1]));
  }
});

test("경영: 검색대, 고용, 근무표, 교육, 시설이 돈과 직급을 따른다", () => {
  let c = { ...newCareer(3), rank: 8, money: 1e8 };
  assert.equal(addLane(newCareer(3)).ops.lanes, 0);
  c = addLane(addLane(c));
  assert.equal(c.ops.lanes, 2);
  const [a, b] = applicants(c);
  c = hire(hire(c, a), b);
  assert.equal(c.ops.staff.length, 2);
  c = assign(assign(c, 0, 1, a.id), 1, 1, a.id);
  assert.deepEqual([c.ops.roster[0][1], c.ops.roster[1][1]], [null, a.id]);
  const before = c.ops.staff[0].speed;
  assert.equal(train(c, a.id, "speed").ops.staff[0].speed, before + 1);
  assert.equal(build(c, "shop").ops.levels.shop, 1);
  c = assign(c, 0, 0, b.id);
  const shift = run(new Shift({ ...c, day: 9 }));
  const { ops } = settle(c, shift);
  assert.equal(ops.lanes.length, 2);
  assert.ok(ops.cost > 0 && ops.fame >= 0 && ops.fame <= 100);
  assert.equal(fire(c, a.id).ops.roster[1][1], null);
});

test("저장: 그대로 되살아나고 깨지거나 낯선 값은 걸러진다", () => {
  let c = { ...newCareer(7), money: 5_000_000, rank: 4 };
  c = buy(addLane(c), "zoom");
  c = settle(c, run(new Shift({ ...c, day: 1 }))).career;
  c.dex.sort((a, b) => ITEMS.findIndex((i) => i.id === a) - ITEMS.findIndex((i) => i.id === b));
  assert.deepEqual(parseCareer(JSON.parse(JSON.stringify(c))), c);
  assert.deepEqual(fromFile(toFile(c)), c);
  assert.deepEqual(parse(JSON.stringify({ version: 1, career: c, settings: { volume: 0.4, music: 9, muted: true } })), { version: 1, career: c, settings: { volume: 0.4, muted: true } });
  for (const bad of ["", "null", "{", "[]", '{"kind":"other","career":{}}']) assert.equal(fromFile(bad), null);
  const odd = parseCareer({ ...c, rank: 99, money: "많이", gear: { clarity: 50, laser: 3 }, dex: ["duck", "bomb"], day: -4, trust: NaN });
  assert.equal(odd.rank, 8);
  assert.equal(odd.money, 0);
  assert.deepEqual(odd.gear, { clarity: 3 });
  assert.deepEqual(odd.dex, ["duck"]);
  assert.equal(odd.day, 1);
  assert.equal(odd.trust, 55);
});
test("저장: 1판의 기록을 2판으로 올린다", () => {
  const { ops, ...old } = { ...newCareer(9), day: 6, money: 420_000 };
  delete old.satisfaction;
  const up = parseCareer({ ...old, version: 1 });
  assert.equal(up.version, 2);
  assert.equal(up.day, 6);
  assert.equal(up.money, 420_000);
  assert.equal(up.satisfaction, 70);
  assert.deepEqual(up.ops, ops);
  assert.equal(parseCareer({ ...old, version: 3 }), null);
});

test("채우기: 물건이 겹치지 않고 방을 벗어나지 않는다", () => {
  const r = createRandom(8);
  for (let i = 0; i < 120; i++) {
    const list = Array.from({ length: 3 + r.int(9) }, (_, key) => ({ key, w: 1 + r.int(5), h: 1 + r.int(5), turn: true }));
    for (const [name, pack] of Object.entries({ maxRects, guillotine, shelf })) {
      const { placed, missed } = pack(13, 9, list);
      assert.equal(placed.length + missed.length, list.length, name);
      placed.forEach((a, k) => {
        assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= 13 && a.y + a.h <= 9, name);
        for (const b of placed.slice(k + 1)) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, name);
      });
    }
  }
});

test("채우기: 한 줄 상자는 넘치지 않고 큰 것부터 넣으면 대체로 덜 쓴다", () => {
  const r = createRandom(3);
  let plain = 0;
  let sorted = 0;
  for (let i = 0; i < 200; i++) {
    const sizes = Array.from({ length: 40 }, () => 1 + r.int(60));
    for (const how of ["first", "best", "next"]) {
      const bins = pack1d(sizes, 100, how);
      assert.equal(bins.flat().length, sizes.length);
      assert.ok(bins.every((b) => b.reduce((a, c) => a + c, 0) <= 100));
    }
    plain += pack1d(sizes, 100, "first").length;
    sorted += pack1d(sizes, 100, "first", true).length;
  }
  assert.ok(sorted < plain);
});

test("균형: 꼼꼼한 사람이 가장 멀리 가고 찍기만 해서는 승진하지 못한다", { timeout: 60_000 }, () => {
  const after = (name) => [1, 2, 3, 4].map((seed) => live(seed, SKILLS[name], 24).career.rank).reduce((a, b) => a + b, 0) / 4;
  const steady = after("익숙한 사람");
  assert.ok(steady >= 5 && steady > after("처음 온 사람") && steady > after("안 열어 보기"));
  assert.ok(steady >= after("늘 열어 보기"));
  const s = run(new Shift(setup({ day: 1, rank: 0 })), { answer: () => "pass" });
  assert.ok(s.work.correct / s.work.handled < RANKS[0].need.accuracy + 0.15);
});
