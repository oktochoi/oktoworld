/**
 * ECHO 글에 쓰는 실험. node --expose-gc scripts/echo-lab/experiments.mjs [이름…]
 * 결과는 results/<이름>.json에 남는다. 게임이 쓰는 엔진을 그대로 불러 돌린다.
 */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { sweep } from "../../engines/echo/collide.ts";
import { createPilot } from "../../engines/echo/pilot.ts";
import { Echo, Recording } from "../../engines/echo/recording.ts";
import { DASH, DT, HIT, MOVE, seconds } from "../../engines/echo/rules.ts";
import { World } from "../../engines/echo/world.ts";
import { createRandom } from "../../engines/random.ts";
import { FixedClock } from "../../features/games/echo/clock.ts";
import { machine, quantile, stats } from "../maze-lab/shared.mjs";

const round = (value, digits = 4) => Number(value.toFixed(digits));
/** 자동 조종이 실제로 누른 입력과 그때의 걸음별 자리. */
function play(seed, { ticks = seconds(60), mode = "practice", delay = 6 } = {}) {
  const world = new World({ mode, seed });
  const pilot = createPilot({ delay });
  const inputs = [];
  const xs = [];
  const ys = [];
  while (world.tick < ticks && !world.death) {
    const { x, y, dash } = pilot(world);
    inputs.push({ x, y, dash });
    world.step({ x, y, dash });
    xs.push(world.x);
    ys.push(world.y);
  }
  return { world, inputs, xs, ys };
}
const print = (world) => `${world.tick}|${world.score}|${world.x}|${world.y}|${world.stats.distance}|${world.echoes.map(({ x, y, phase }) => `${x},${y},${phase}`).join(";")}`;

const experiments = {
  /** 기록의 간격을 넓히고 곧게 이었을 때 원래 길에서 벗어나는 거리. */
  spacing() {
    const runs = Array.from({ length: 100 }, (_, i) => play(1000 + i));
    return [60, 30, 20, 12, 10, 6, 4].map((rate) => {
      const every = 60 / rate;
      const errors = [];
      for (const { xs, ys } of runs)
        for (let i = 0; i < Math.floor((xs.length - 1) / every) * every; i++) {
          const a = Math.floor(i / every) * every;
          const t = (i - a) / every;
          errors.push(Math.hypot(xs[a] + (xs[a + every] - xs[a]) * t - xs[i], ys[a] + (ys[a + every] - ys[a]) * t - ys[i]));
        }
      errors.sort((a, b) => a - b);
      const mean = errors.reduce((sum, value) => sum + value, 0) / errors.length;
      return { rate, bytes: rate * 10 * 9, mean: round(mean), median: round(quantile(errors, 0.5)), p99: round(quantile(errors, 0.99)), max: round(errors.at(-1)), overHit: round((errors.filter((e) => e > HIT).length / errors.length) * 100) };
    });
  },
  /** Float32로 적으면서 잃는 거리. */
  rounding() {
    let max = 0;
    for (let i = 0; i < 100; i++) for (const list of Object.values((({ xs, ys }) => ({ xs, ys }))(play(1000 + i)))) for (const value of list) max = Math.max(max, Math.abs(Math.fround(value) - value));
    return { max };
  },
  /** 입력만 다시 넣었을 때 같은 판이 되는가. 규칙이 조금 바뀌거나 입력이 한 번 어긋나면 어떻게 되는가. */
  async inputs() {
    const same = { runs: 0, equal: 0 };
    for (let i = 0; i < 200; i++) {
      const { world, inputs } = play(2000 + i, { mode: "classic", ticks: seconds(120) });
      const again = new World({ mode: "classic", seed: 2000 + i });
      for (const input of inputs) again.step(input);
      same.runs++;
      if (print(world) === print(again)) same.equal++;
    }
    const drift = async (name, make) => {
      const at = [1, 5, 10, 20, 30, 60];
      const gaps = at.map(() => []);
      for (let i = 0; i < 100; i++) {
        const { inputs, xs, ys } = play(3000 + i);
        const { world, feed } = await make(3000 + i, inputs);
        for (let k = 0; k < inputs.length; k++) {
          world.step(feed(k));
          const j = at.indexOf((k + 1) / 60);
          if (j >= 0) gaps[j].push(Math.hypot(world.x - xs[k], world.y - ys[k]));
        }
      }
      return { name, at, median: gaps.map((list) => round(quantile(list.sort((a, b) => a - b), 0.5), 2)), p95: gaps.map((list) => round(quantile(list, 0.95), 2)) };
    };
    const Other = await patched([["speed: 330", "speed: 333"]]);
    return {
      same,
      drift: [
        await drift("속도를 330에서 333으로 고친 뒤 옛 입력을 넣음", (seed, inputs) => ({ world: new Other({ mode: "practice", seed }), feed: (k) => inputs[k] })),
        await drift("모든 입력이 한 걸음 늦게 들어감", (seed, inputs) => ({ world: new World({ mode: "practice", seed }), feed: (k) => inputs[Math.max(0, k - 1)] })),
        await drift("같은 판을 100걸음마다 한 걸음씩 입력을 빠뜨림", (seed, inputs) => ({ world: new World({ mode: "practice", seed }), feed: (k) => (k % 100 === 99 ? { x: 0, y: 0, dash: false } : inputs[k]) })),
      ],
    };
  },
  /** 기록의 끝과 처음은 얼마나 떨어져 있는가. */
  seam() {
    const gaps = [];
    for (let i = 0; i < 100; i++) for (const { tape } of play(1000 + i).world.echoes) gaps.push(Math.hypot(tape.x[0] - tape.x[tape.length - 1], tape.y[0] - tape.y[tape.length - 1]));
    const summary = stats(gaps);
    // 이만큼을 한 걸음에 이으면 그 걸음의 속도는 거리 × 60이다. 지나는 길 위의 사람은 피할 수 없다.
    return { ...summary, speedMedian: summary.median * 60, overReach: round((gaps.filter((gap) => gap > HIT * 2).length / gaps.length) * 100, 1) };
  },
  /** 같은 1시간을 담는 데 드는 메모리와 분신을 한 걸음 옮기는 데 드는 시간. */
  memory() {
    if (!globalThis.gc) throw new Error("--expose-gc가 필요합니다");
    const count = 360;
    const length = 600;
    // 앞서 잰 것이 스택에 남아 함께 재이지 않도록 전역에 두고 비운다.
    const measure = (make) => {
      const runs = [];
      for (let i = 0; i < 7; i++) {
        globalThis.kept = null;
        gc();
        gc();
        const before = process.memoryUsage();
        globalThis.kept = make();
        gc();
        gc();
        const after = process.memoryUsage();
        runs.push(after.heapUsed - before.heapUsed + after.arrayBuffers - before.arrayBuffers);
      }
      globalThis.kept = null;
      return quantile(runs.sort((a, b) => a - b), 0.5);
    };
    const typed = measure(() => Array.from({ length: count }, () => new Recording(length, 1)));
    const objects = measure(() => Array.from({ length: count }, () => Array.from({ length }, (_, i) => ({ x: i + 0.5, y: i * 1.5 + 0.25, flags: 0 }))));
    const timed = measure(() => Array.from({ length: count }, () => Array.from({ length }, (_, i) => ({ time: i / 60 + 0.001, x: i + 0.5, y: i * 1.5 + 0.25, vx: i * 0.3 + 0.1, vy: i * 0.7 + 0.1, dash: false }))));
    const speed = [10, 100, 1000].map((n) => {
      const echoes = Array.from({ length: n }, (_, i) => new Echo(i, new Recording(length, 1), 0));
      const times = [];
      for (let i = 0; i < 400; i++) {
        const t = process.hrtime.bigint();
        for (const echo of echoes) echo.advance(0.45, 0);
        times.push(Number(process.hrtime.bigint() - t) / 1000);
      }
      return { echoes: n, medianUs: round(quantile(times.slice(100).sort((a, b) => a - b), 0.5), 2) };
    });
    return { echoes: count, samples: length, expected: count * length * 9, typed, objects, timed, speed };
  },
  /** 반드시 부딪히는 두 원을 던지고 방법마다 몇 번을 놓치는지 센다. */
  tunnel() {
    const random = createRandom(77);
    const reach = HIT * 2;
    const n = 200_000;
    const rows = [];
    for (const [name, speed, rate] of [
      ["걷기와 걷기", MOVE.speed * 2, 60],
      ["대시와 걷기", DASH.speed + MOVE.speed, 60],
      ["대시와 대시", DASH.speed * 2, 60],
      ["대시와 대시, 초당 30걸음", DASH.speed * 2, 30],
      ["대시의 네 배인 총알", 4320, 60],
      ["대시의 여덟 배인 총알", 8640, 60],
    ]) {
      const step = speed / rate;
      const missed = { ends: 0, half: 0, quarter: 0, sweep: 0 };
      for (let i = 0; i < n; i++) {
        // 스치는 정도(중심에서 벗어난 거리)와 첫 자리를 고르게 뽑는다.
        const y = (random() * 2 - 1) * reach;
        const x0 = -reach - random() * step;
        const seen = { ends: false, half: false, quarter: false, sweep: false };
        for (let x = x0; x < reach + step; x += step) {
          for (const [key, parts] of [["ends", 1], ["half", 2], ["quarter", 4]]) for (let p = 1; p <= parts; p++) if ((x + (step * p) / parts) ** 2 + y * y < reach * reach) seen[key] = true;
          if (sweep(x, y, step, 0, reach) >= 0) seen.sweep = true;
        }
        for (const key in missed) if (!seen[key]) missed[key]++;
      }
      rows.push({ name, speed, rate, step: round(step, 1), chanceOfMiss: Object.fromEntries(Object.entries(missed).map(([key, value]) => [key, round((value / n) * 100, 2)])), theory: round(theory(step, reach) * 100, 2) });
    }
    return { pairs: n, reach, rows };
  },
  /** 실제 판에서 처음 닿은 순간. 끝점 검사였다면 그 걸음에 알아챘을까, 끝내 놓쳤을까. */
  inGame() {
    let contacts = 0;
    let late = 0;
    let never = 0;
    const depth = [];
    for (let seed = 0; seed < 400; seed++) {
      const world = new World({ mode: "practice", seed: 5000 + seed });
      const pilot = createPilot({ delay: 12 });
      const open = new Map();
      while (world.tick < seconds(90)) {
        world.step(pilot(world));
        for (const echo of world.echoes) {
          const x = world.px - echo.px;
          const y = world.py - echo.py;
          const now = Math.hypot(world.x - echo.x, world.y - echo.y);
          const t = sweep(x, y, world.x - echo.x - x, world.y - echo.y - y, HIT * 2);
          const last = open.get(echo);
          // 처음으로 돌아가 내 위에 나타난 것은 부딪힌 것이 아니다. 게임도 이때는 봐준다.
          if (echo.protect > 0) {
            open.delete(echo);
            continue;
          }
          if (t < 0) {
            if (last && !last.seen) never++;
            open.delete(echo);
          } else if (!last) {
            contacts++;
            const seen = now < HIT * 2;
            if (!seen) late++;
            open.set(echo, { seen });
            // 끝점까지 가서야 알았다면 이미 이만큼 파고든 뒤다.
            depth.push(HIT * 2 - now);
          } else if (now < HIT * 2) last.seen = true;
        }
      }
    }
    return { games: 400, contacts, late, never, depth: stats(depth.filter((value) => value > 0)) };
  },
  /** 네모로 재면 원보다 얼마나 더 닿았다고 하는가. */
  box() {
    const random = createRandom(9);
    let box = 0;
    let circle = 0;
    for (let i = 0; i < 2_000_000; i++) {
      const x = (random() * 2 - 1) * 2;
      const y = (random() * 2 - 1) * 2;
      box++;
      if (x * x + y * y < 4) circle++;
    }
    return { box, circle, falseShare: round((1 - circle / box) * 100, 2), theory: round((1 - Math.PI / 4) * 100, 2) };
  },
  /** 한 쌍을 재는 데 드는 시간(ns). */
  cost() {
    const random = createRandom(4);
    const n = 100_000;
    const data = Float64Array.from({ length: n * 4 }, (_, i) => (random() * 2 - 1) * (i % 4 < 2 ? 500 : 12));
    const methods = {
      hypot: (x, y) => Math.hypot(x, y) < 34,
      sqrt: (x, y) => Math.sqrt(x * x + y * y) < 34,
      squared: (x, y) => x * x + y * y < 1156,
      box: (x, y) => Math.abs(x) < 34 && Math.abs(y) < 34,
      sweep: (x, y, dx, dy) => sweep(x, y, dx, dy, 34) >= 0,
    };
    return Object.entries(methods).map(([name, test]) => {
      const times = [];
      let hits = 0;
      for (let run = 0; run < 60; run++) {
        hits = 0;
        const t = process.hrtime.bigint();
        for (let i = 0; i < data.length; i += 4) if (test(data[i], data[i + 1], data[i + 2], data[i + 3])) hits++;
        times.push(Number(process.hrtime.bigint() - t) / n);
      }
      return { name, hits, medianNs: round(quantile(times.slice(20).sort((a, b) => a - b), 0.5), 2) };
    });
  },
  /** 근의 공식을 그대로 쓴 것과 바꿔 쓴 것의 차이. 모든 계산을 32비트로 했을 때. */
  roots() {
    const f = Math.fround;
    const random = createRandom(12);
    const errors = { plain: [], stable: [] };
    for (let i = 0; i < 100_000; i++) {
      // 거의 맞닿은 채 빠르게 다가오는 둘. b가 크고 c가 아주 작다.
      const gap = 10 ** (-4 + random() * 4);
      const x = -(34 + gap);
      const dx = 5 + random() * 40;
      const y = 0;
      const exact = gap / dx;
      if (exact > 1) continue;
      const [X, D, R] = [f(x), f(dx), 34];
      const c = f(f(X * X) + f(y * y) - f(R * R));
      const a = f(D * D);
      const b = f(X * D);
      const root = f(Math.sqrt(f(f(b * b) - f(a * c))));
      const real = (Math.abs(X) - 34) / D;
      if (real <= 0) continue;
      errors.plain.push(Math.abs(f(f(-b - root) / a) - real) / real);
      errors.stable.push(Math.abs(f(c / f(-b + root)) - real) / real);
    }
    return Object.fromEntries(Object.entries(errors).map(([key, list]) => [key, stats(list)]));
  },
  /** 부딪히는 반지름을 바꾸면 같은 자동 조종이 얼마나 오래 사는가. */
  async hitbox() {
    const rows = [];
    for (const size of [10, 14, 17, 21, 25]) {
      const Other = await patched([["export const HIT = 17", `export const HIT = ${size}`]]);
      const times = [];
      for (let i = 0; i < 300; i++) {
        const world = new Other({ mode: "classic", seed: 7000 + i });
        const pilot = createPilot({ delay: 12 });
        while (!world.death && world.tick < seconds(300)) world.step(pilot(world));
        times.push(world.time);
      }
      rows.push({ size, areaShare: round((size / 25) ** 2 * 100, 1), ...stats(times) });
    }
    return rows;
  },
  /** 살아남은 판에서 보이는 몸은 겹쳤는데 판정은 닿지 않은 횟수. */
  forgiven() {
    let games = 0;
    let saved = 0;
    let total = 0;
    for (let i = 0; i < 300; i++) {
      const world = new World({ mode: "classic", seed: 7000 + i });
      const pilot = createPilot({ delay: 12 });
      const touching = new Set();
      while (!world.death && world.tick < seconds(300)) {
        world.step(pilot(world));
        for (const echo of world.echoes) {
          const far = Math.hypot(world.x - echo.x, world.y - echo.y);
          if (echo.armed && !world.untouchable && far < 50 && far > HIT * 2) {
            if (!touching.has(echo)) saved++;
            touching.add(echo);
          } else if (far > 50) touching.delete(echo);
        }
      }
      games++;
      total += world.time;
    }
    return { games, saved, perGame: round(saved / games, 2), perMinute: round((saved / total) * 60, 2) };
  },
  /** 화면 주사율마다 같은 1초를 네 가지 방법으로 계산한다. */
  rates() {
    const rows = [];
    for (const fps of [30, 60, 75, 120, 144, 240]) {
      const dt = 1 / fps;
      // 가속(1초) 뒤 손을 떼고 멈출 때까지.
      const run = (advance) => {
        let v = 0;
        let x = 0;
        let to90 = null;
        for (let i = 0; i < fps; i++) {
          v = advance(v, MOVE.speed, dt, true);
          x += v * dt;
          if (to90 === null && v >= MOVE.speed * 0.9) to90 = (i + 1) * dt * 1000;
        }
        const ran = x;
        for (let i = 0; i < fps * 2; i++) {
          v = advance(v, 0, dt, false);
          x += v * dt;
        }
        return { ran: round(ran, 1), slid: round(x - ran, 1), to90: round(to90 ?? -1, 1) };
      };
      // 장면마다 정해진 거리를 더하는 방법.
      const count = round(fps * (MOVE.speed / 60), 1);
      const perFrame = run((v, want, _, on) => v + (want - v) * (on ? MOVE.gain : MOVE.brake));
      const naive = run((v, want, h, on) => v + (want - v) * Math.min(1, (on ? MOVE.gain : MOVE.brake) * 60 * h));
      const exact = run((v, want, h, on) => v + (want - v) * (1 - (1 - (on ? MOVE.gain : MOVE.brake)) ** (60 * h)));
      rows.push({ fps, count, perFrame, naive, exact });
    }
    return rows;
  },
  /** 고정 간격: 주사율과 흔들림이 달라도 규칙은 같은 판을 만드는가. */
  fixed() {
    const rows = [];
    const script = play(4242, { mode: "classic", ticks: seconds(60), delay: 4 });
    const end = script.inputs.length;
    for (const [fps, jitter] of [[30, 0], [60, 0], [60, 0.3], [75, 0], [120, 0], [144, 0], [144, 0.3], [240, 0]]) {
      const random = createRandom(31);
      const clock = new FixedClock();
      const world = new World({ mode: "classic", seed: 4242 });
      let now = 0;
      let frames = 0;
      let left = 0;
      const steps = {};
      while (world.tick < end) {
        const dt = (1 / fps) * (1 + (random() * 2 - 1) * jitter);
        now += dt;
        frames++;
        const n = clock.advance(dt);
        steps[n] = (steps[n] ?? 0) + 1;
        for (let i = 0; i < n && world.tick < end; i++) world.step(script.inputs[world.tick]);
        left = Math.max(left, Math.abs(now - world.tick * DT));
      }
      rows.push({ fps, jitter, frames, steps, maxLagMs: round(left * 1000, 2), equal: print(world) === print(script.world) });
    }
    // 같은 입력을 시간으로 적고 장면이 시작할 때 읽으면, 화면이 느릴수록 늦게 반영된다.
    const timed = [30, 60, 120, 144, 240].map((fps) => {
      const gaps = [];
      for (let seed = 0; seed < 60; seed++) {
        const base = play(8000 + seed, { ticks: seconds(20) });
        const clock = new FixedClock();
        const world = new World({ mode: "practice", seed: 8000 + seed });
        for (let frame = 1; world.tick < base.inputs.length; frame++) {
          const n = clock.advance(1 / fps);
          const input = base.inputs[Math.min(base.inputs.length - 1, Math.floor(((frame - 1) / fps) * 60 + 1e-6))];
          for (let i = 0; i < n && world.tick < base.inputs.length; i++) world.step(input);
        }
        gaps.push(Math.hypot(world.x - base.xs.at(-1), world.y - base.ys.at(-1)));
      }
      return { fps, after20s: stats(gaps) };
    });
    return { rows, timed };
  },
  /** 0.1ms로 반올림된 시각을 받을 때 한 장면에 몇 걸음이 도는가. */
  beat() {
    const run = (fps, advance) => {
      const steps = {};
      let last = 0;
      for (let frame = 1; frame <= fps * 60; frame++) {
        const now = Math.round((frame / fps) * 10_000) / 10_000;
        const n = advance(now - last);
        last = now;
        steps[n] = (steps[n] ?? 0) + 1;
      }
      return steps;
    };
    const plain = () => {
      let left = 0;
      return (dt) => {
        left += dt;
        const n = Math.floor(left / DT);
        left -= n * DT;
        return n;
      };
    };
    return [60, 59.94, 120, 144].map((fps) => {
      const clock = new FixedClock();
      return { fps, plain: run(fps, plain()), clock: run(fps, (dt) => clock.advance(dt)) };
    });
  },
  /** 규칙 한 걸음을 계산하는 데 실제로 드는 시간. 1/60초(16,667µs)와 견준다. */
  step() {
    return [1, 10, 50, 100, 200].map((n) => {
      const world = new World({ mode: "practice", seed: 11 });
      const pilot = createPilot({ delay: 6 });
      while (world.echoes.length < n) world.step(pilot(world));
      const input = { x: 1, y: 0, dash: false };
      const times = [];
      for (let i = 0; i < 500; i++) {
        input.x = i % 120 < 60 ? 1 : -1;
        const t = process.hrtime.bigint();
        world.step(input);
        times.push(Number(process.hrtime.bigint() - t) / 1000);
      }
      times.sort((a, b) => a - b);
      return { echoes: n, medianUs: round(quantile(times, 0.5), 1), p99Us: round(quantile(times, 0.99), 1) };
    });
  },
  /** 시간을 더해 가는 것과 걸음을 세는 것. */
  float() {
    const f = Math.fround;
    return [1, 10, 60].map((minutes) => {
      let single = 0;
      let double = 0;
      const ticks = minutes * 3600;
      const h = f(1 / 60);
      for (let i = 0; i < ticks; i++) {
        single = f(single + h);
        double += 1 / 60;
      }
      return { minutes, ticks, float32ErrorMs: round((single - ticks / 60) * 1000, 3), float64ErrorMs: (double - ticks / 60) * 1000 };
    });
  },
  /** 계산 한 걸음이 비싸질 때 한 장면의 걸음 수. 실제로 그 시간만큼 CPU를 쓴다. */
  spiral() {
    const burn = (ms) => {
      const end = performance.now() + ms;
      while (performance.now() < end);
    };
    const run = (cost, cap) => {
      let left = 0;
      let last = performance.now();
      const frames = [];
      let ticks = 0;
      burn(17);
      const began = performance.now();
      for (let i = 0; i < 14 && performance.now() - began < 4000; i++) {
        const now = performance.now();
        left += (now - last) / 1000;
        last = now;
        let n = Math.floor(left / DT);
        left -= n * DT;
        if (n > cap) {
          n = cap;
          left = 0;
        }
        for (let k = 0; k < n; k++) burn(cost);
        ticks += n;
        // 화면은 가장 빨라도 1/60초마다 그린다.
        burn(Math.max(0, 1000 / 60 - (performance.now() - now)));
        frames.push({ steps: n, ms: round(performance.now() - now, 1) });
      }
      const real = (performance.now() - began) / 1000;
      return { cost, cap: Number.isFinite(cap) ? cap : "없음", frames, gameSpeed: round((ticks * DT) / real, 2) };
    };
    return [run(8, Infinity), run(25, Infinity), run(25, 6), run(25, 2)];
  },
  /** 60걸음을 144Hz 화면에 그릴 때 장면마다 움직인 거리. */
  blend() {
    return [75, 144, 240].map((fps) => {
      const clock = new FixedClock();
      let x = 0;
      let px = 0;
      const seen = { raw: [], smooth: [] };
      let a = 0;
      let b = 0;
      for (let i = 0; i < fps * 10; i++) {
        for (let n = clock.advance(1 / fps); n > 0; n--) {
          px = x;
          x += MOVE.speed * DT;
        }
        const smooth = px + (x - px) * clock.alpha;
        if (i > fps) {
          seen.raw.push(x - a);
          seen.smooth.push(smooth - b);
        }
        a = x;
        b = smooth;
      }
      return { fps, raw: stats(seen.raw), smooth: stats(seen.smooth), still: round((seen.raw.filter((d) => d === 0).length / seen.raw.length) * 100, 1) };
    });
  },
  /** 조작의 느낌을 숫자로. 엔진에 실제로 키를 넣고 잰다. */
  async response() {
    const rows = [];
    for (const [gain, brake] of [[0.06, 0.05], [0.12, 0.1], [0.24, 0.2], [0.5, 0.45], [1, 1]]) {
      const Other = await patched([["gain: 0.24", `gain: ${gain}`], ["brake: 0.2", `brake: ${brake}`]]);
      const world = new Other({ mode: "pure", seed: 1 });
      const go = { x: 1, y: 0, dash: false };
      const x0 = world.x;
      const first = [];
      let to90 = 0;
      while (world.vx < MOVE.speed * 0.9) {
        world.step(go);
        to90++;
        first.push(round(world.x - x0, 1));
      }
      while (world.tick < 40) world.step(go);
      const from = world.x;
      let stop = 0;
      while (Math.abs(world.vx) > 15) {
        world.step({ x: 0, y: 0, dash: false });
        stop++;
      }
      const slid = world.x - from;
      while (world.tick < 110) world.step({ x: -1, y: 0, dash: false });
      // 반대로 꺾어 다시 90%에 닿을 때까지.
      const side = world.x;
      let turn = 0;
      let over = 0;
      while (world.vx < MOVE.speed * 0.9) {
        world.step(go);
        turn++;
        over = Math.min(over, world.x - side);
      }
      rows.push({ gain, brake, to90Ms: round((to90 / 60) * 1000), stopMs: round((stop / 60) * 1000), slid: round(slid, 1), turnMs: round((turn / 60) * 1000), overshoot: round(-over, 1), firstStep: first[0] });
    }
    return rows;
  },
  /** 짧게 누른 대시가 사라지는 비율. 장면마다 지금 눌렸는지만 물을 때와 눌린 일을 적어 둘 때. */
  taps() {
    const random = createRandom(55);
    return [30, 60, 144].flatMap((fps) =>
      [10, 20, 30, 50].map((press) => {
        let lost = 0;
        let kept = 0;
        const wait = [];
        const n = 100_000;
        for (let i = 0; i < n; i++) {
          const down = random() / fps;
          const up = down + press / 1000;
          // 다음 장면이 시작할 때 읽는다.
          const read = 1 / fps;
          if (up < read) lost++;
          else kept++;
          wait.push((read - down) * 1000);
        }
        return { fps, pressMs: press, lostPolling: round((lost / (lost + kept)) * 100, 1), lostLatched: 0, waitMeanMs: round(wait.reduce((a, b) => a + b, 0) / n, 1) };
      }),
    );
  },
};

/** 끝점만 볼 때 놓칠 확률. 현의 길이가 한 걸음보다 짧으면 그 차이만큼 놓친다. */
function theory(step, reach) {
  let sum = 0;
  const n = 20_000;
  for (let i = 0; i < n; i++) {
    const y = ((i + 0.5) / n) * reach;
    sum += Math.max(0, 1 - (2 * Math.sqrt(reach * reach - y * y)) / step);
  }
  return sum / n;
}
/** 규칙의 숫자만 바꾼 엔진. 저장소의 파일은 건드리지 않고 임시 복사본을 불러온다. */
const made = [];
async function patched(changes) {
  const dir = mkdtempSync(join(tmpdir(), "echo-lab-"));
  made.push(dir);
  cpSync(new URL("../../engines/", import.meta.url), join(dir, "engines"), { recursive: true });
  const path = join(dir, "engines/echo/rules.ts");
  let text = readFileSync(path, "utf8");
  for (const [from, to] of changes) {
    if (!text.includes(from)) throw new Error(`규칙에 ${from}이 없습니다`);
    text = text.replace(from, to);
  }
  writeFileSync(path, text);
  return (await import(pathToFileURL(join(dir, "engines/echo/world.ts")).href)).World;
}

const names = process.argv.slice(2);
try {
  for (const name of names.length ? names : Object.keys(experiments)) {
    const began = performance.now();
    const result = await experiments[name]();
    writeFileSync(new URL(`results/${name}.json`, import.meta.url), `${JSON.stringify({ ...machine(), result }, null, 1)}\n`);
    console.log(name, `${((performance.now() - began) / 1000).toFixed(1)}초`);
  }
} finally {
  for (const dir of made) rmSync(dir, { recursive: true, force: true });
}
