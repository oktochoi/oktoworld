/**
 * 글과 문서에 적은 수치를 다시 잰다. 결과는 results/experiments.json에 남긴다.
 *   node --expose-gc scripts/ink-lab/experiments.mjs
 */
import { writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { Box, Circle, World } from "../../engines/ink/planck.ts";
import { make, play } from "../../engines/ink/generate.ts";
import { addMass, dist, massOf, pathLength, resample, segmentDistance, simplify, smooth } from "../../engines/ink/geometry.ts";
import { DREAMS, LEVELS } from "../../engines/ink/levels.ts";
import { INKS, THICK } from "../../engines/ink/materials.ts";
import { decode } from "../../engines/ink/replay.ts";
import { Sim, STEP } from "../../engines/ink/sim.ts";
import { costOf, Pen, refine, SPACING } from "../../engines/ink/stroke.ts";
import solutions from "../../engines/ink/solutions.json" with { type: "json" };
import { createRandom } from "../../engines/random.ts";

const out = { machine: `${cpus()[0].model}, Node ${process.version}` };
const round = (v, n = 3) => Math.round(v * 10 ** n) / 10 ** n;
const time = (f, n = 41) => {
  const list = [];
  for (let i = 0; i < n; i++) {
    const t = performance.now();
    f();
    list.push(performance.now() - t);
  }
  return round(list.sort((a, b) => a - b)[n >> 1], 4);
};
const pick = (list, q) => list.slice().sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))];
const free = () => true;
/** 손으로 그은 듯한 선. 굽이치는 길에 떨림을 얹는다. */
const hand = (n, shake = 0.004, seed = 3) => {
  const r = createRandom(seed);
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return [1 + 8 * t + Math.sin(t * 21) * 0.25 + (r() - 0.5) * shake * 2, 5 + Math.sin(t * 9) * 1.2 + Math.sin(t * 27) * 0.18 + (r() - 0.5) * shake * 2];
  });
};
/** 원래 점에서 줄인 선까지의 가장 먼 거리. */
const far = (raw, line) => Math.max(...raw.map((p) => Math.min(...line.slice(1).map((q, i) => segmentDistance(p, line[i], q)))));

// ── 1. 획에서 물체까지 ──
console.error('1. 획에서 물체까지');
out.pipeline = [100, 1000, 10_000].map((n) => {
  const raw = hand(n);
  const pen = () => {
    const p = new Pen("normal", 99, free);
    for (const q of raw) p.add(q);
    return p;
  };
  const kept = pen().points;
  const even = resample(kept, SPACING);
  const soft = smooth(even);
  const { line } = refine(kept);
  return {
    raw: n, near: kept.length, even: even.length, line: line.length,
    penMs: time(pen), resampleMs: time(() => resample(kept, SPACING)), smoothMs: time(() => smooth(even)), simplifyMs: time(() => simplify(soft, 0.02)), refineMs: time(() => refine(kept)),
    bodyMs: time(() => new Sim({ ...LEVELS[0], items: [] }, [{ ink: "normal", tick: 0, points: line }])), rawLength: round(pathLength(raw)), length: round(pathLength(line)), far: round(far(kept, line), 4),
  };
});
{
  // 같은 손놀림을 서로 다른 빠르기로 받은 경우
  const path = (t) => [1 + 8 * t, 5 + Math.sin(t * 9) * 1.2];
  out.rate = [30, 60, 120, 240, 1000].map((hz) => {
    const n = Math.round(hz * 1.2);
    const pen = new Pen("normal", 99, free);
    for (let i = 0; i <= n; i++) pen.add(path(i / n));
    const s = pen.finish(0);
    return { hz, events: n + 1, cost: round(costOf(s)), points: s.points.length };
  });
}
{
  // 겹친 자리를 두 번 세는 질량과 정확한 질량
  const raw = hand(2000, 0);
  out.overlap = [0.4, 0.2, 0.1, 0.05].map((step) => {
    const line = resample(raw, step);
    const exact = massOf(line, THICK, 1).mass;
    const naive = line.slice(1).reduce((s, p, i) => s + dist(line[i], p) * THICK, 0) + line.length * Math.PI * (THICK / 2) ** 2;
    return { step, pieces: line.length - 1, exact: round(exact), naive: round(naive), ratio: round(naive / exact, 2) };
  });
}
{
  // 한 획의 토막 수와 한 걸음의 시간
  const raw = hand(6000, 0);
  out.pieces = [10, 30, 100, 300].map((n) => {
    const line = resample(raw, pathLength(raw) / n);
    const world = () => {
      const sim = new Sim({ ...LEVELS[0], items: LEVELS[0].items.slice(0, 1) });
      for (let i = 0; i < 2; i++) sim.draw({ ink: "normal", tick: 0, points: line.map(([x, y]) => [x, y + i * 3.4 - 0.6]) });
      return sim;
    };
    const sim = world();
    const list = [];
    for (let i = 0; i < 240; i++) {
      const t = performance.now();
      sim.step();
      list.push(performance.now() - t);
    }
    return { pieces: line.length - 1, stepMs: round(pick(list, 0.5)), p95: round(pick(list, 0.95)), buildMs: time(world, 9) };
  });
}

// ── 2. 점 줄이기 ──
console.error('2. 점 줄이기');
{
  const raw = hand(10_000);
  out.epsilon = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5].map((e) => {
    const line = simplify(raw, e);
    return { e, points: line.length, far: round(far(raw, line), 4), length: round(pathLength(line) / pathLength(hand(10_000, 0)), 3) };
  });
  const clean = hand(10_000, 0);
  out.clean = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1].map((e) => ({ e, points: simplify(clean, e).length, far: round(far(clean, simplify(clean, e)), 4) }));
  const few = simplify(clean, 0.01);
  const even = Array.from({ length: few.length }, (_, i) => clean[Math.round((i / (few.length - 1)) * (clean.length - 1))]);
  out.sameCount = { points: few.length, rdp: round(far(clean, few), 4), even: round(far(clean, even), 4) };
  // 굽은 곳과 곧은 곳이 섞인 그림에서는 차이가 커진다.
  const house = resample([[2, 2], [2, 5], [5, 7.5], [8, 5], [8, 2], [2, 2]], 0.002);
  const roof = simplify(house, 0.01);
  const flat = Array.from({ length: roof.length }, (_, i) => house[Math.round((i / (roof.length - 1)) * (house.length - 1))]);
  out.house = { raw: house.length, points: roof.length, rdp: round(far(house, roof), 4), even: round(far(house, flat), 3) };
  out.rdpTime = [100, 1000, 10_000, 100_000].map((n) => ({ n, hand: time(() => simplify(hand(n), 0.01), 15) - time(() => hand(n), 15) }));
  // 가장 나쁜 경우: 가를 때마다 한 점씩만 떨어져 나간다. 돌아갈수록 폭이 커지는 톱니
  const worst = (n) => Array.from({ length: n }, (_, i) => [i / 1000, (i % 2 ? 1 : -1) * (1 + i / n)]);
  out.rdpWorst = [100, 1000, 10_000].map((n) => ({ n, ms: time(() => simplify(worst(n), 0.001), 7), points: simplify(worst(n), 0.001).length }));
  out.shake = [0, 0.002, 0.005, 0.01, 0.02].map((s) => ({ shake: s, straight: simplify(hand(1000, s), 0.02).length, smoothed: refine(hand(1000, s)).line.length }));
}

// ── 3. 무게중심 ──
console.error('3. 무게중심');
{
  const slope = (half, high, ink = "normal", top = "normal") => {
    // 발 사이가 2half, 막대 높이가 high인 ㅗ 모양을 기운 판 위에 놓고 넘어지는 각을 찾는다.
    const parts = [{ ink, points: [[-half, 0], [half, 0]] }, { ink: top, points: [[0, 0], [0, high]] }];
    const list = parts.map((s) => massOf(s.points, THICK, INKS[s.ink].density));
    const mass = list.reduce((s, m) => s + m.mass, 0);
    const cy = list.reduce((s, m) => s + m.mass * m.y, 0) / mass;
    const theory = Math.atan(half / (cy + THICK / 2));
    const falls = (angle) => {
      const world = new World({ gravity: { x: 10 * Math.sin(angle), y: -10 * Math.cos(angle) } });
      world.createBody().createFixture({ shape: new Box(60, 1, { x: 0, y: -1 }), friction: 10 });
      const body = world.createBody({ type: "dynamic", position: { x: 0, y: THICK / 2 } });
      for (const s of parts) {
        const [a, b] = s.points;
        const long = dist(a, b);
        body.createFixture({ shape: new Box(a[0] === b[0] ? THICK / 2 : long / 2, a[0] === b[0] ? long / 2 : THICK / 2, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }), density: 1, friction: 10 });
      }
      const inertia = list.reduce((s, m) => s + m.inertia + m.mass * (m.x ** 2 + (m.y - cy) ** 2), 0);
      body.setMassData({ mass, center: { x: 0, y: cy }, I: inertia + mass * cy * cy });
      for (let i = 0; i < 900; i++) world.step(STEP, 10, 4);
      return Math.abs(body.getAngle()) > 0.5;
    };
    let [lo, hi] = [0, Math.PI / 2];
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      if (falls(mid)) hi = mid;
      else lo = mid;
    }
    return { half, high, base: ink, top, center: round(cy + THICK / 2), theory: round((theory * 180) / Math.PI, 1), measured: round((lo * 180) / Math.PI, 1) };
  };
  // 발끝을 축으로 휙 돌려 놓고, 넘어가는 가장 작은 빠르기를 찾아 들어 올릴 에너지와 견준다.
  const topple = (base, top, half = 1, high = 2) => {
    const parts = [{ ink: base, points: [[-half, THICK / 2], [half, THICK / 2]] }, { ink: top, points: [[0, THICK / 2], [0, high + THICK / 2]] }];
    const list = parts.map((s) => massOf(s.points, THICK, INKS[s.ink].density));
    const all = addMass(list);
    const pivot = all.inertia + all.mass * (half ** 2 + all.y ** 2);
    const energy = all.mass * 10 * (Math.hypot(half, all.y) - all.y);
    const falls = (spin) => {
      const world = new World({ gravity: { x: 0, y: -10 } });
      world.createBody().createFixture({ shape: new Box(60, 1, { x: 0, y: -1 }), friction: 10 });
      const body = world.createBody({ type: "dynamic", position: { x: 0, y: all.y } });
      body.createFixture({ shape: new Box(half, THICK / 2, { x: 0, y: THICK / 2 - all.y }), density: 1, friction: 10 });
      body.createFixture({ shape: new Box(THICK / 2, high / 2, { x: 0, y: high / 2 + THICK / 2 - all.y }), density: 1, friction: 10 });
      body.setMassData({ mass: all.mass, center: { x: 0, y: 0 }, I: all.inertia });
      // 오른쪽 발끝을 축으로 시계 방향
      body.setAngularVelocity(-spin);
      body.setLinearVelocity({ x: spin * all.y, y: spin * half });
      for (let i = 0; i < 600; i++) world.step(STEP, 10, 4);
      return Math.abs(body.getAngle()) > 0.8;
    };
    let [lo, hi] = [0, 20];
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (falls(mid)) hi = mid;
      else lo = mid;
    }
    return { base, top, mass: round(all.mass, 2), energy: round(energy, 2), measured: round((pivot * hi * hi) / 2, 2), spin: round(hi, 2) };
  };
  out.topple = [topple("normal", "normal"), topple("normal", "steel"), topple("steel", "normal")];
  out.tip = [slope(1, 1), slope(1, 2), slope(1, 3), slope(0.5, 2), slope(1.5, 2), slope(1, 2, "steel", "normal"), slope(1, 2, "normal", "steel")];
}

// ── 4. 튐과 미끄러짐 ──
console.error('4. 튐과 미끄러짐');
{
  const drop = (e, hz = 60, high = 3) => {
    const world = new World({ gravity: { x: 0, y: -10 } });
    world.createBody().createFixture({ shape: new Box(20, 1, { x: 0, y: -1 }), restitution: 0 });
    const ball = world.createBody({ type: "dynamic", position: { x: 0, y: high + 0.3 }, bullet: true });
    ball.createFixture({ shape: new Circle(0.3), density: 1, restitution: e });
    const tops = [];
    let last = 0;
    for (let i = 0; i < hz * 12; i++) {
      world.step(1 / hz, 10, 4);
      const v = ball.getLinearVelocity().y;
      if (last > 0 && v <= 0) tops.push(ball.getPosition().y - 0.3);
      last = v;
    }
    return tops;
  };
  out.drop = [0.02, 0.2, 0.4, 0.6, 0.8, 0.86, 1].map((e) => ({ e, theory: round(e * e * 3, 2), first: round(drop(e)[0] ?? 0, 2), second: round(drop(e)[1] ?? 0, 2), third: round(drop(e)[2] ?? 0, 2) }));
  out.dropRate = [30, 60, 120, 240, 960].map((hz) => ({ hz, first: round(drop(0.8, hz)[0]), theory: 1.92 }));
  out.bounces = [0.4, 0.6, 0.86].map((e) => ({ e, count: drop(e).length }));
  // 느린 충돌은 튀지 않는다.
  out.slowDrop = [0.02, 0.04, 0.06, 0.1, 0.2].map((h) => ({ h, speed: round(Math.sqrt(20 * h), 2), first: round(drop(0.86, 60, h)[0] ?? 0, 3) }));
  const slide = (mu, angle) => {
    const world = new World({ gravity: { x: 10 * Math.sin(angle), y: -10 * Math.cos(angle) } });
    world.createBody().createFixture({ shape: new Box(200, 1, { x: 0, y: -1 }), friction: mu });
    const body = world.createBody({ type: "dynamic", position: { x: 0, y: 0.2 } });
    body.createFixture({ shape: new Box(0.5, 0.2), density: 1, friction: mu });
    for (let i = 0; i < 120; i++) world.step(STEP, 10, 4);
    return body.getPosition().x;
  };
  out.friction = [0.1, 0.3, 0.55, 0.8].map((mu) => {
    let [lo, hi] = [0, Math.PI / 2];
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (slide(mu, mid) > 0.02) hi = mid;
      else lo = mid;
    }
    return { mu, theory: round((Math.atan(mu) * 180) / Math.PI, 1), measured: round((lo * 180) / Math.PI, 1) };
  });
  out.slide = [0, 0.3, 0.55].map((mu) => {
    const a = Math.PI / 6;
    return { mu, theory: round(Math.max(0, 0.5 * 10 * (Math.sin(a) - mu * Math.cos(a)) * 4), 2), measured: round(slide(mu, a), 2) };
  });
  // 게임의 돌을 잉크마다의 판에 떨어뜨린다.
  out.inks = Object.keys(INKS).map((ink) => {
    const level = { ...LEVELS[0], items: [LEVELS[0].items[0], { t: "rock", x: 2.5, y: 5.6, r: 0.4 }], time: 99 };
    const sim = new Sim(level, [{ ink, tick: 0, points: [[1.3, 2.1], [3.7, 2.1]] }]);
    let [top, low, broke] = [0, false, false];
    for (let i = 0; i < 200; i++) {
      for (const e of sim.step()) broke ||= e.k === "break";
      sim.events = [];
      const rock = sim.things.find((t) => t.kind === "rock");
      if (!rock) break;
      if (rock.body.getLinearVelocity().y > 0.05) low = true;
      if (low) top = Math.max(top, rock.body.getPosition().y - 0.4 - 2.19);
    }
    return { ink, bounce: INKS[ink].bounce, rise: round(Math.max(0, top), 2), broke };
  });
}

// ── 5. 퍼즐 검증 ──
console.error('5. 퍼즐 검증');
const all = [...LEVELS, ...DREAMS];
{
  const best = (l) => decode(solutions[l.id][0], l);
  const t = performance.now();
  let steps = 0;
  for (const l of all) for (const c of solutions[l.id]) steps += play(l, decode(c, l)).end;
  for (const l of all) steps += play(l, []).end;
  out.verify = { solutions: all.reduce((s, l) => s + solutions[l.id].length, 0), steps, ms: round(performance.now() - t, 0) };
  const prints = all.map((l) => new Set(Array.from({ length: 100 }, () => play(l, best(l)).print())).size);
  out.same = { runs: 100, distinct: Math.max(...prints) };
  // 화면이 갱신되는 때를 제멋대로 바꿔도 걸음 수가 같으면 결과가 같다.
  const r = createRandom(5);
  // 하는 도중에 그은 획은 적어 둔 걸음에 넣는다.
  const late = (sim, l) => best(l).forEach((k) => k.tick && k.tick === sim.tick && sim.draw(k));
  const paced = (l) => {
    const sim = new Sim(l, best(l).filter((k) => !k.tick));
    let acc = 0;
    while (sim.status === "run") {
      acc += 1 / (24 + r() * 120);
      while (acc >= STEP && sim.status === "run") {
        acc -= STEP;
        late(sim, l);
        sim.step();
      }
    }
    return sim.print();
  };
  out.frames = all.every((l) => paced(l) === play(l, best(l)).print());
  // 걸음의 길이가 화면을 따라가면
  const loose = (l, hz) => {
    const sim = new Sim(l, best(l).filter((k) => !k.tick));
    // 물리뿐 아니라 제한 시간, 구름, 걷는 힘도 같은 걸음으로 센다.
    sim.dt = 1 / hz;
    while (sim.status === "run" && sim.tick < 25 * hz) {
      best(l).forEach((k) => k.tick && Math.round((k.tick / 60) * hz) === sim.tick && sim.draw(k));
      sim.step();
    }
    return sim.status === "won" ? "" : l.id;
  };
  out.loose = [30, 60, 90, 120, 144].map((hz) => ({ hz, lost: all.map((l) => loose(l, hz)).filter(Boolean) }));
  // 화면의 점에 맞춰 반올림된 좌표
  out.pixels = [24, 34, 39, 60, 69, 110].map((px) => ({ px, won: all.filter((l) => play(l, best(l).map((s) => ({ ...s, points: refine(s.points.map(([x, y]) => [Math.round(x * px) / px, Math.round(y * px) / px])).line }))).status === "won").length, ink: round(Math.max(...all.map((l) => Math.abs(1 - best(l).reduce((a, s) => a + pathLength(s.points.map(([x, y]) => [Math.round(x * px) / px, Math.round(y * px) / px])), 0) / best(l).reduce((a, s) => a + pathLength(s.points), 0)))) * 100, 2) }));
  // 저장된 풀이를 떨리는 손으로 다시 긋고 허용값만 바꿔 물체로 만든다.
  out.coarse = [0.005, 0.02, 0.05, 0.1, 0.2, 0.4].map((e) => {
    const shaky = createRandom(17);
    let [points, strokes] = [0, 0];
    const lost = all.filter((l) => {
      const redrawn = best(l).map((s) => ({ ...s, points: refine(resample(s.points, 0.013).map(([x, y]) => [x + (shaky() - 0.5) * 0.008, y + (shaky() - 0.5) * 0.008]), { epsilon: e }).line }));
      for (const s of redrawn) [points, strokes] = [points + s.points.length, strokes + 1];
      return play(l, redrawn).status !== "won";
    }).map((l) => l.id);
    return { e, points: round(points / strokes, 1), won: all.length - lost.length, lost };
  });
  out.error = [0.02, 0.05, 0.1, 0.2, 0.4].map((e) => {
    const rates = all.map((l) => {
      let [won, legal] = [0, 0];
      const probe = new Sim(l);
      for (let i = 0; i < 100; i++) {
        const s = best(l).map((k) => {
          const [dx, dy] = [(r() - 0.5) * 2 * e, (r() - 0.5) * 2 * e];
          return { ...k, points: k.points.map(([x, y]) => [x + dx, y + dy]) };
        });
        if (s.some((k) => k.points.some((p, j) => j && !probe.free(k.points[j - 1], p)))) continue;
        legal++;
        if (play(l, s).status === "won") won++;
      }
      return legal ? won / legal : NaN;
    }).filter(Number.isFinite);
    return { e, mean: round((rates.reduce((a, b) => a + b, 0) / rates.length) * 100, 1), worst: round(Math.min(...rates) * 100, 0) };
  });
  // 아무렇게나 그은 그림이 푸는 비율. 퍼즐이 얼마나 까다로운지 가늠한다.
  const scribble = (l) => {
    const probe = new Sim(l);
    const ink = l.inks[Math.floor(r() * l.inks.length)];
    for (let k = 0; k < 60; k++) {
      const pen = new Pen(ink, l.ink * (0.4 + r() * 0.6), probe.free);
      let [x, y, a] = [0.8 + r() * 8.4, 1.5 + r() * 7, r() * 6.28];
      const bend = (r() - 0.5) * 0.5;
      pen.add([x, y]);
      for (let i = 0; i < 80 && !pen.dry && !pen.blocked; i++) {
        a += bend + (r() - 0.5) * 0.3;
        pen.add([(x += Math.cos(a) * 0.15), (y += Math.sin(a) * 0.15)]);
      }
      const s = pen.finish(0);
      if (s && costOf(s) > 0.8) return s;
    }
    return null;
  };
  out.random = all.map((l) => {
    let [won, n] = [0, 0];
    for (let i = 0; i < 200; i++) {
      const s = scribble(l);
      if (!s) continue;
      n++;
      if (play(l, [s]).status === "won") won++;
    }
    return { id: l.id, won, n };
  });
  const [ms, rejected] = [[], []];
  for (let i = 1; i <= 500; i++) {
    const s = performance.now();
    rejected.push(make(i * 104729, 1 + (i % 20)).rejected);
    ms.push(performance.now() - s);
  }
  out.make = { n: 500, median: round(pick(ms, 0.5), 1), p95: round(pick(ms, 0.95), 1), max: round(Math.max(...ms), 1), rejected: rejected.reduce((a, b) => a + b, 0) };
}

// ── 성능 ──
console.error('성능');
{
  const crowd = (n) => {
    const sim = new Sim({ ...LEVELS[0], time: 1e6, items: LEVELS[0].items.slice(0, 1) });
    for (let i = 0; i < n; i++) sim.round(i % 2 ? "rock" : "ball", 0.6 + (i % 14) * 0.62, 3 + Math.floor(i / 14) * 0.75, 0.28);
    sim.step();
    sim.status = "won";
    const list = [];
    let most = 0;
    for (let i = 0; i < 600; i++) {
      const s = performance.now();
      sim.step();
      sim.events = [];
      list.push(performance.now() - s);
      most = Math.max(most, sim.world.getContactCount());
    }
    return { bodies: n, contacts: most, median: round(pick(list, 0.5)), p95: round(pick(list, 0.95)), max: round(Math.max(...list), 2) };
  };
  out.bodies = [10, 100, 200].map(crowd);
  if (globalThis.gc) {
    const l = LEVELS[4];
    const s = decode(solutions["05"][0], l);
    const heap = () => {
      gc();
      gc();
      return process.memoryUsage().heapUsed / 2 ** 20;
    };
    for (let i = 0; i < 50; i++) play(l, s);
    const before = heap();
    for (let i = 0; i < 500; i++) play(l, s);
    out.heap = { restarts: 500, before: round(before, 2), after: round(heap(), 2) };
  }
}
writeFileSync(new URL("./results/experiments.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify(out, (k, v) => (Array.isArray(v) && typeof v[0] === "object" ? v.map((o) => Object.entries(o).map(([a, b]) => `${a}=${b}`).join(" ")) : v), 1));
