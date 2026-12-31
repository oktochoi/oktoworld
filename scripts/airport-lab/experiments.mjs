/**
 * AIRPORT SECURITY의 글과 문서에 적은 표를 만든다. node scripts/airport-lab/experiments.mjs
 * 난수의 씨앗을 고정한 실험이며 가상 요원의 기록은 사람의 기록이 아니다. 시간은 기기마다 다르다.
 */
import { writeFileSync } from "node:fs";
import os from "node:os";
import { makeBag } from "../../engines/airport/baggage.ts";
import { live, SKILLS, work } from "../../engines/airport/bots.ts";
import { newCareer } from "../../engines/airport/career.ts";
import { ITEMS } from "../../engines/airport/items.ts";
import { guillotine, maxRects, pack1d, shelf } from "../../engines/airport/packing.ts";
import { exponential, simulate, theory } from "../../engines/airport/queueing.ts";
import { rulesFor } from "../../engines/airport/rulebook.ts";
import { conflicts, judge, makeRule, PLACES } from "../../engines/airport/rules.ts";
import { Shift } from "../../engines/airport/shift.ts";
import { UPGRADES } from "../../engines/airport/upgrades.ts";
import { createRandom } from "../../engines/random.ts";

const only = process.argv[2];
const out = { machine: `${os.cpus()[0].model}, Node ${process.version}` };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const r2 = (v, d = 2) => +v.toFixed(d);
const lands = Object.keys(PLACES);
const part = (name, run) => (!only || only === name) && ((out[name] = run()), console.log(name, JSON.stringify(out[name], null, 1)));

part("blend", () => {
  const over = (s, a, d) => s.map((v, i) => v * a + d[i] * (1 - a));
  const list = [[[240, 138, 36], 0.6], [[47, 123, 232], 0.6], [[138, 92, 240], 0.6]];
  const paper = [237, 249, 251];
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  const colors = orders.map((o) => o.reduce((d, i) => over(...list[i], d), paper).map(Math.round));
  const spread = Math.max(...colors.flatMap((a) => colors.map((b) => Math.hypot(...a.map((v, i) => v - b[i])))));
  const absorb = [[0.03, 0.36, 1.05], [1.15, 0.5, 0.05], [0.42, 0.98, 0.03]];
  const light = orders.map((o) => o.reduce((d, i) => d.map((v, k) => v * Math.exp(-absorb[i][k])), paper).map(Math.round));
  // 8비트 칸에 얇은 층을 여러 번 겹쳤을 때
  const layers = [10, 50, 200].map((n) => {
    const a = 1 - 0.5 ** (1 / n);
    let exact = 255;
    let byte = 255;
    for (let i = 0; i < n; i++) {
      exact *= 1 - a;
      byte = Math.round(byte * (1 - a));
    }
    return { n, exact: r2(exact, 1), byte };
  });
  // 가장자리: 투명한 이웃(검정으로 저장)과 절반씩 섞을 때
  const straight = { rgb: [240, 138, 36].map((v) => v / 2), a: 0.5 };
  const wrong = over(straight.rgb, 0.5, [255, 255, 255]).map(Math.round);
  const right = [240, 138, 36].map((v) => Math.round(v * 0.5 + 255 * 0.5));
  return { colors, spread: r2(spread, 1), light, layers, edge: { wrong, right } };
});

part("line", () => {
  const rows = [];
  for (const [name, how, sorted] of [["Next Fit", "next", false], ["First Fit", "first", false], ["Best Fit", "best", false], ["First Fit Decreasing", "first", true], ["Best Fit Decreasing", "best", true]]) {
    const random = createRandom(5);
    let bins = 0;
    let least = 0;
    let time = 0;
    for (let i = 0; i < 400; i++) {
      const sizes = Array.from({ length: 200 }, () => 1 + random.int(100));
      const t = performance.now();
      bins += pack1d(sizes, 100, how, sorted).length;
      time += performance.now() - t;
      least += Math.ceil(sizes.reduce((a, b) => a + b, 0) / 100);
    }
    rows.push({ name, bins: r2(bins / 400, 1), over: r2((bins / least - 1) * 100, 1), us: r2((time / 400) * 1000, 0) });
  }
  return rows;
});
part("exact", () => {
  // 물건을 나누는 모든 방법을 빠짐없이 본다. 나누는 방법의 수는 벨 수다.
  const all = (sizes) => {
    const left = [];
    let best = Infinity;
    let ways = 0;
    const walk = (i) => {
      if (i === sizes.length) {
        ways++;
        if (left.every((v) => v >= 0)) best = Math.min(best, left.length);
        return;
      }
      for (let b = 0; b < left.length; b++) {
        left[b] -= sizes[i];
        walk(i + 1);
        left[b] += sizes[i];
      }
      left.push(100 - sizes[i]);
      walk(i + 1);
      left.pop();
    };
    walk(0);
    return { best, ways };
  };
  const random = createRandom(3);
  const make = (n) => Array.from({ length: n }, () => 1 + random.int(60));
  const cost = [6, 8, 10, 12].map((n) => {
    const t = performance.now();
    const { ways } = all(make(n));
    return { n, ways, ms: r2(performance.now() - t, 2) };
  });
  const same = Object.fromEntries(["next", "first", "best", "firstSorted"].map((k) => [k, 0]));
  for (let i = 0; i < 1000; i++) {
    const sizes = make(8);
    const { best } = all(sizes);
    for (const how of ["next", "first", "best"]) if (pack1d(sizes, 100, how).length === best) same[how]++;
    if (pack1d(sizes, 100, "first", true).length === best) same.firstSorted++;
  }
  return { cost, same: Object.fromEntries(Object.entries(same).map(([k, v]) => [k, r2(v / 10, 1)])), trap: { ffd: pack1d([4, 4, 3, 3, 3, 3], 10, "first", true), best: 2 } };
});
part("flat", () => {
  const items = ITEMS.filter((i) => i.category !== "box");
  const rows = [];
  for (const density of [0.6, 0.7, 0.8, 0.9]) {
    const row = { density };
    for (const [name, pack] of Object.entries({ shelf, guillotine, maxRects })) {
      const random = createRandom(9);
      let all = 0;
      let fill = 0;
      let time = 0;
      const n = 2000;
      for (let k = 0; k < n; k++) {
        const list = [];
        let area = 0;
        while (area < density * 117) {
          const i = items[random.int(items.length)];
          if (area + i.w * i.h > (density + 0.05) * 117) continue;
          area += i.w * i.h;
          list.push({ w: i.w, h: i.h, turn: true });
        }
        const t = performance.now();
        const p = pack(13, 9, list);
        time += performance.now() - t;
        if (!p.missed.length) all++;
        fill += p.placed.reduce((s, q) => s + q.w * q.h, 0) / 117;
      }
      row[name] = { all: r2((all / n) * 100, 1), fill: r2((fill / n) * 100, 1), us: r2((time / n) * 1000, 1) };
    }
    rows.push(row);
  }
  return rows;
});
part("bags", () => [1, 5, 12, 40].map((day) => {
  const t = performance.now();
  const bags = Array.from({ length: 400 }, (_, i) => makeBag({ id: i, seed: i * 31 + day, day, to: lands[i % 7], rules: rulesFor((i % 20) + 1, day) }));
  return { day, things: r2(mean(bags.map((b) => b.things.length)), 1), ms: r2((performance.now() - t) / 400, 2) };
}));

part("queue", () => {
  const one = [0.5, 0.7, 0.8, 0.9, 0.95].map((busy) => {
    const th = theory(busy, 1, 1);
    const sims = Array.from({ length: 8 }, (_, i) => simulate(createRandom(i + 1), busy, 1, 1, 200_000));
    return { busy, line: r2(th.line), time: r2(th.time), simTime: r2(mean(sims.map((s) => s.time))), low: r2(Math.min(...sims.map((s) => s.time))), high: r2(Math.max(...sims.map((s) => s.time))), fixed: r2(mean(Array.from({ length: 4 }, (_, i) => simulate(createRandom(i + 1), busy, 1, 1, 200_000, { fixed: true }).time))) };
  });
  // 1분에 5명, 한 사람에 30초
  const many = [3, 4, 5, 6].map((c) => {
    const [rate, serve] = [5 / 60, 1 / 30];
    const th = theory(rate, serve, c);
    const pool = mean(Array.from({ length: 6 }, (_, i) => simulate(createRandom(i + 9), rate, serve, c, 120_000).time));
    const split = mean(Array.from({ length: 6 }, (_, i) => simulate(createRandom(i + 9), rate, serve, c, 120_000, { split: true }).time));
    return { c, busy: r2(th.busy), wait: r2(th.wait), time: r2(th.time, 1), pool: r2(pool, 1), split: r2(split, 1), splitTheory: r2(theory(rate / c, serve, 1).time, 1) };
  });
  const short = [30, 100, 1000].map((n) => { const t = Array.from({ length: 400 }, (_, i) => simulate(createRandom(i + 1), 0.9, 1, 1, n, { warm: 0 }).time); return { n, mean: r2(mean(t)), low: r2([...t].sort((a, b) => a - b)[20]), high: r2([...t].sort((a, b) => a - b)[380]) }; });
  return { one, many, short };
});
part("poisson", () => {
  // 간격을 지수분포에서 뽑아 이어 붙이고 1분마다 몇 명인지 센다
  const random = createRandom(11);
  const minutes = 100_000;
  const counts = new Array(16).fill(0);
  let t = 0;
  let minute = 0;
  let n = 0;
  while (minute < minutes) {
    t += exponential(random, 1 / 5);
    while (Math.floor(t) > minute && minute < minutes) {
      counts[Math.min(15, n)]++;
      n = 0;
      minute++;
    }
    n++;
  }
  let p = Math.exp(-5);
  return counts.slice(0, 13).map((c, k) => { if (k) p *= 5 / k; return { k, theory: r2(p * 100, 1), sim: r2((c / minutes) * 100, 1) }; });
});
part("shift", () => {
  const rows = [];
  for (const day of [1, 4, 8, 15, 30]) for (const name of ["처음 온 사람", "익숙한 사람"]) {
    const list = Array.from({ length: 24 }, (_, i) => work({ ...newCareer(i + 1), day, rank: Math.min(8, day >> 2) }, SKILLS[name], createRandom(i + 40)));
    rows.push({ day, name, gap: r2(Shift.interval(day), 1), handled: r2(mean(list.map((s) => s.work.handled)), 1), waited: r2(mean(list.map((s) => s.work.waited / Math.max(1, s.work.handled))), 1), complaints: r2(mean(list.map((s) => s.work.complaints)), 1), right: r2(mean(list.map((s) => s.work.correct / Math.max(1, s.work.handled))) * 100, 0) });
  }
  return rows;
});

part("economy", () => {
  const base = UPGRADES.map((u) => u.costs);
  const total = base.flat().reduce((a, b) => a + b, 0);
  const test = (name, k, skill = "익숙한 사람") => {
    UPGRADES.forEach((u, i) => (u.costs = base[i].map((c) => c * k)));
    const runs = Array.from({ length: 12 }, (_, i) => live(i + 1, SKILLS[skill], 30));
    const owned = (d) => mean(runs.map((r) => Object.values(r.career.gear).reduce((a, b) => a + b, 0) * (d ? 1 : 0)));
    const row = { name, rank5: median(runs.map((r) => r.ranks[4] ?? 99)), top: median(runs.map((r) => r.ranks[8] ?? 99)), steps: r2(owned(1), 1), left: Math.round(mean(runs.map((r) => r.career.money)) / 1000) * 1000 };
    UPGRADES.forEach((u, i) => (u.costs = base[i]));
    return row;
  };
  const runs = Array.from({ length: 12 }, (_, i) => live(i + 1, SKILLS["익숙한 사람"], 26));
  const daily = [1, 3, 5, 8, 12, 16, 20, 24].map((d) => ({ day: d, net: Math.round(mean(runs.map((r) => r.days[d - 1].net)) / 1000) * 1000, upkeep: Math.round(mean(runs.map((r) => -(r.days[d - 1].slip.find((l) => l.id === "upkeep")?.amount ?? 0))) / 100) * 100 }));
  return { total, stages: base.flat().length, prices: [test("절반 값", 0.5), test("지금 값", 1), test("두 배 값", 2), test("네 배 값", 4)], daily, skills: Object.keys(SKILLS).map((n) => ({ name: n, ranks: live(3, SKILLS[n], 30).ranks })) };
});

part("rules", () => {
  // 우선순위를 모두 같게 하면 차례에 따라 답이 얼마나 바뀌는가
  let flips = 0;
  let mixed = 0;
  let bags = 0;
  for (let seed = 1; seed <= 60; seed++) for (const day of [8, 14, 22]) {
    const rules = rulesFor(seed, day);
    for (let i = 0; i < 12; i++) {
      const to = lands[(seed + i) % 7];
      const { things } = makeBag({ id: i, seed: seed * 100 + i, day, to, rules });
      const flat = rules.map((r) => ({ ...r, priority: 1 }));
      const a = judge(things, to, flat).verdict;
      const b = judge(things, to, [...flat].reverse()).verdict;
      bags++;
      if (a !== b) flips++;
      if (judge(things, to, [...rules].reverse()).verdict !== judge(things, to, rules).verdict) mixed++;
    }
  }
  const drafts = [];
  for (const item of ITEMS.slice(0, 34)) for (const action of ["reject", "special", "allow"]) for (const when of [{}, { to: "moon" }, { to: "lime" }, ...item.colors.slice(0, 2).map((color) => ({ color })), { unchecked: true }, { over: 2 }]) drafts.push(makeRule({ target: { item: item.id }, when, action }, 1));
  for (const tag of ["fruit", "gold", "alien", "screen", "wear", "ancient"]) for (const action of ["reject", "special"]) drafts.push(makeRule({ target: { tag }, when: {}, action }, 1));
  const found = conflicts(drafts).length;
  // 특별 처리의 밑점수를 낮춰 거절의 띠와 겹치면 충돌이 생긴다
  const bands = [40, 30, 20, 10].map((base) => ({ base, found: conflicts(drafts.map((r) => (r.action === "special" ? { ...r, priority: r.priority - 40 + base } : r))).length }));
  const flatPairs = conflicts(drafts.map((r) => ({ ...r, priority: 1 }))).length;
  const { things } = makeBag({ id: 1, seed: 4, day: 30, to: "moon", rules: rulesFor(1, 30) });
  const speed = [7, 50, 500].map((n) => {
    const list = drafts.filter((_, i) => i % Math.max(1, Math.floor(drafts.length / n)) === 0).slice(0, n);
    for (let i = 0; i < 2000; i++) judge(things, "moon", list);
    const t = performance.now();
    for (let i = 0; i < 4000; i++) judge(things, "moon", list);
    return { n: list.length, us: r2(((performance.now() - t) / 4000) * 1000, 1) };
  });
  return { bags, flips, mixed, drafts: drafts.length, pairs: (drafts.length * (drafts.length - 1)) / 2, found, bands, flatPairs, things: things.length, speed };
});

if (!only) writeFileSync(new URL("./results/tables.json", import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
