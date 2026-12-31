/**
 * TIME THIEF 글과 문서의 표를 만드는 실험. 게임이 쓰는 엔진을 그대로 불러 잰다.
 *   node --expose-gc scripts/heist-lab/experiments.mjs [store|ghost|sight|solve]
 * 결과는 results/<이름>.json에 남긴다. 시간은 잰 기기에 따라 달라지고, 세어 본 수는 언제나 같다.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { compose, prove } from "../../engines/heist/endless.ts";
import { ACT_KEY, DASH_KEY, SNEAK_KEY } from "../../engines/heist/input.ts";
import { EXTRA, LEVELS } from "../../engines/heist/levels.ts";
import { search } from "../../engines/heist/search.ts";
import { clearLine, ray, sees } from "../../engines/heist/sight.ts";
import { print, Sim } from "../../engines/heist/sim.ts";
import { A, E, G, PLAY, WON } from "../../engines/heist/state.ts";
import { GUARDS, KIT } from "../../engines/heist/tuning.ts";
import { createRandom } from "../../engines/random.ts";

const ALL = [...LEVELS, EXTRA];
const solutions = JSON.parse(readFileSync(new URL("../../engines/heist/solutions.json", import.meta.url), "utf8"));
const round = (v, n = 3) => +v.toFixed(n);
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const codesOf = (id) => {
  const out = [];
  const { runs } = solutions[id];
  for (let i = 0; i < runs.length; i += 2) for (let n = 0; n < runs[i + 1]; n++) out.push(runs[i]);
  return out;
};
const make = (l) => new Sim(l, { slots: l.slots });
/** 한 번의 시간(µs). 다섯 묶음의 가운데 값. */
const time = (n, f) => {
  for (let i = 0; i < Math.min(n, 500); i++) f(i);
  const a = [];
  for (let r = 0; r < 5; r++) {
    const t = performance.now();
    for (let i = 0; i < n; i++) f(i);
    a.push(((performance.now() - t) * 1000) / n);
  }
  return round(median(a));
};
const wander = (random) => {
  let code = 0;
  return () => {
    if (random() < 0.05) code = random() < 0.12 ? 0 : 1 + random.int(32);
    return code | (random() < 0.01 ? DASH_KEY : 0) | (random() < 0.02 ? ACT_KEY : 0) | (random() < 0.1 ? SNEAK_KEY : 0);
  };
};

// ── 1. 저장 방법 ──────────────────────────────────────
function store() {
  const sizes = ALL.map((l) => ({ id: l.id, values: make(l).size }));
  const l = LEVELS.find((q) => q.id === "11");
  const N = 300;
  const sim = make(l);
  const walk = wander(createRandom(5));
  // 잡히면 멈추므로 살아 있는 300걸음을 모은다.
  let states = [];
  let inputs = [];
  while (states.length < N + 1) {
    const code = walk();
    sim.step(code);
    if (sim.status !== PLAY) {
      sim.restart();
      states = [];
      inputs = [];
      continue;
    }
    states.push(sim.s.slice());
    inputs.push(code);
  }
  const W = sim.size;
  // 바뀐 칸만: 걸음마다 [개수 1바이트, (번호 1바이트 + 값 8바이트) × 개수].
  let changed = 0;
  let undo = 0;
  const deltas = [];
  for (let t = 1; t <= N; t++) {
    const d = [];
    for (let i = 0; i < W; i++) if (states[t][i] !== states[t - 1][i]) d.push([i, states[t - 1][i]]);
    deltas.push(d);
    changed += d.length;
    undo += 1 + d.length * 9;
  }
  // 입력만: 같은 입력을 묶어 [입력 2바이트, 되풀이 2바이트].
  let runs = 0;
  inputs.forEach((c, i) => (runs += i === 0 || c !== inputs[i - 1] ? 1 : 0));
  // 이름표 달린 객체로 두었을 때.
  const thing = { tick: 1, player: { x: 1.5, y: 2.5, dir: 0.7, vx: 0, vy: 0, dash: 0, keys: [] }, guards: [{ x: 1, y: 2, dir: 0, state: "patrol", gauge: 0, target: { x: 0, y: 0 } }], devices: l.map.join("").split("").filter((c) => /[a-zA-Z]/.test(c)).map((c, i) => ({ id: c, on: false, t: 0, x: i, y: i, v: 0, n: false })), echoes: [0, 1, 2].map((id) => ({ id, x: 0, y: 0, dir: 0, off: 0, live: false, act: 0, sneak: false })) };
  const cur = new Float64Array(W);
  const ringData = new Float64Array(W * (N + 1));
  const speed = {
    "링 버퍼 저장": time(20000, (i) => ringData.set(states[i % N], (i % N) * W)),
    "링 버퍼 복원": time(20000, (i) => cur.set(ringData.subarray((i % N) * W, (i % N) * W + W))),
    "slice로 새 배열": time(20000, (i) => states[i % N].slice()),
    structuredClone: time(4000, () => structuredClone(thing)),
    "JSON 왕복": time(4000, () => JSON.parse(JSON.stringify(thing))),
    "객체를 JSON으로 바꾸기만": time(4000, () => JSON.stringify(thing)),
  };
  // 바뀐 칸을 이어 붙인 두 배열. 뒤에서부터 옛 값을 되쓴다.
  const from = [0];
  deltas.forEach((d) => from.push(from.at(-1) + d.length));
  const where = Uint8Array.from(deltas.flat().map((d) => d[0]));
  const old = Float64Array.from(deltas.flat().map((d) => d[1]));
  const unwind = (n) => {
    cur.set(states[N]);
    for (let k = from[N] - 1; k >= from[N - n]; k--) cur[where[k]] = old[k];
  };
  for (let i = 0; i < 20000; i++) unwind(300);
  unwind(300);
  if (cur.some((v, i) => v !== states[0][i])) throw new Error("델타 복원이 다르다");
  const back = [60, 150, 300].map((n) => ({
    steps: n,
    ring: time(5000, () => cur.set(ringData.subarray((N - n) * W, (N - n) * W + W))),
    delta: time(8000, () => unwind(n)),
  }));
  // 처음부터 입력을 다시 돌려 목표 순간에 닿는 비용.
  const twin = make(l);
  const calm = inputs.map(() => 0);
  for (let i = 0; i < 20000; i++) twin.step(0);
  const again = [300, 1800, 7200].map((n) => ({
    steps: n,
    ms: round(median([0, 1, 2, 3, 4].map(() => {
      twin.restart();
      const t = performance.now();
      for (let i = 0; i < n; i++) twin.step(calm[i % N]);
      return performance.now() - t;
    })), 2),
  }));
  const step = ALL.map((q) => {
    const s = make(q);
    return { id: q.id, us: time(1500, () => s.step(0)) };
  });
  // 진짜 게임의 되감기 한 번.
  const rewinds = [];
  for (let r = 0; r < 200; r++) {
    const s = make(l);
    for (let i = 0; i < 300; i++) s.step(0);
    const t = performance.now();
    s.rewind(300);
    rewinds.push((performance.now() - t) * 1000);
  }
  // 얕은 복사: 같은 물건을 가리키는 기록.
  const world = { player: { x: 0 } };
  const shallow = [];
  for (let i = 0; i < 5; i++) {
    world.player.x = i;
    shallow.push({ ...world });
  }
  return {
    cpu: cpus()[0].model, node: process.version, sizes, level: l.id, values: W, changed: round(changed / N, 1),
    bytes: { full: W * 8 * (N + 1), float32: W * 4 * (N + 1), delta: undo, input: runs * 4, json: JSON.stringify(thing).length * (N + 1) },
    speed, back, again, step, rewind: round(median(rewinds), 1), shallow: shallow.map((s) => s.player.x),
  };
}

// ── 2. 분신 ───────────────────────────────────────────
function ghost() {
  // 정답 기록을 두 번 돌려 끝 상태의 지문을 견준다.
  let same = 0;
  let total = 0;
  for (const l of ALL) {
    const [a, b] = [make(l), make(l)];
    for (const c of codesOf(l.id)) {
      a.apply(c);
      b.apply(c);
      total++;
      if (print(a.s) === print(b.s)) same++;
    }
  }
  // 끝자리 하나만 다르게 시작한 두 세계.
  const split = [2 ** -40, 1e-6, 1e-3, 1e-2].map((by) => {
    let parted = 0;
    let fates = 0;
    let steps = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const l = LEVELS[1 + (seed % 10)];
      const [a, b] = [make(l), make(l)];
      b.s[G.x] += by;
      const walk = wander(createRandom(seed));
      let worst = 0;
      for (let i = 0; i < 1200 && a.status === PLAY && b.status === PLAY; i++) {
        const c = walk();
        a.step(c);
        b.step(c);
        steps++;
        worst = Math.max(worst, Math.hypot(a.s[G.x] - b.s[G.x], a.s[G.y] - b.s[G.y]));
      }
      if (worst > 0.05) parted++;
      if (a.status !== b.status) fates++;
    }
    return { by, runs: 200, meanSeconds: round(steps / 200 / 60, 1), parted, fates };
  });
  // 닫힌 문 앞에서 k걸음 막혔다가 열릴 때: 기록 자리를 쫓는 분신과 누른 키만 되풀이하는 분신.
  const map = ["##############", "#@.....D.....#", "#......#....X#", "##############"];
  const level = { id: "t", name: "", goal: "", map, things: { D: { type: "door", need: "s" }, s: { type: "switch" } }, slots: 1, energy: 10, par: 9, rewinds: 1 };
  level.map = ["##############", "#@.....D.....#", "#s.....#....X#", "##############"];
  const held = [0, 10, 30, 60, 90].map((k) => {
    const sim = new Sim(level);
    const at = sim.plan.index.get("D");
    const open = (s, on) => {
      s.s[s.dev0 + at * 6 + 1] = on ? 1 : 0;
      s.derive();
    };
    // 문이 열린 세계에서 4초를 걷고, 문이 잠깐 닫힌 세계로 되감는다.
    const path = [];
    let [x, y] = sim.plan.start;
    const v = 3.1 / 60;
    for (let i = 0; i < 200; i++) {
      open(sim, true);
      const [nx, ny] = sim.slide(x, y, v, 0, false, true);
      path.push([nx - x, ny - y, nx, ny]);
      [x, y] = [nx, ny];
    }
    const end = [x, y];
    const [sx, sy] = sim.plan.start;
    let tape = [sx, sy];
    let keys = [sx, sy];
    let met = -1;
    const most = (9.5 / 60) * 1.02;
    for (let i = 0; i < 200; i++) {
      // 분신이 문에 닿을 무렵부터 k걸음 동안 닫혀 있다.
      open(sim, !(i >= 84 && i < 84 + k));
      let [dx, dy] = [path[i][2] - tape[0], path[i][3] - tape[1]];
      const gap = Math.hypot(dx, dy);
      if (gap > most) [dx, dy] = [(dx * most) / gap, (dy * most) / gap];
      const a = sim.slide(...tape, dx, dy, false, true);
      tape = [a[0], a[1]];
      const b = sim.slide(...keys, path[i][0], path[i][1], false, true);
      keys = [b[0], b[1]];
      if (i >= 84 + k && met < 0 && Math.hypot(path[i][2] - tape[0], path[i][3] - tape[1]) < 1e-6) met = i - 84 - k;
    }
    return { closed: k, tape: round(Math.hypot(end[0] - tape[0], end[1] - tape[1]), 2), keys: round(Math.hypot(end[0] - keys[0], end[1] - keys[1]), 2), met };
  });
  // 되감기를 섞어 마구 돌렸을 때 분신이 기록에서 얼마나 벗어나는가.
  let [live, off, runs, twice] = [0, 0, 0, 0];
  for (let seed = 1; seed <= 300; seed++) {
    const l = LEVELS[2 + (seed % 10)];
    const sim = make(l);
    const random = createRandom(seed * 31);
    const walk = wander(random);
    for (let i = 0; i < 900; i++) {
      if (sim.status !== PLAY || random() < 0.006) {
        if (!sim.rewind(60 + random.int(200)) && sim.status !== PLAY) break;
      } else sim.step(walk());
      const gems = sim.plan.devices.filter((d, k) => d.thing.type === "gem" && sim.dev(k, 0)).length;
      if (gems !== sim.s[G.gems]) twice++;
      for (let k = 0; k < 3; k++)
        if (sim.echo(k, E.live)) {
          live++;
          if (sim.echo(k, E.off) >= 0.5) off++;
        }
    }
    runs++;
  }
  return {
    replay: { steps: total, same },
    nudge: split,
    held, wild: { runs, echoSteps: live, lost: off, share: round((100 * off) / live, 2), doubleGems: twice },
  };
}

// ── 3. 시야 ───────────────────────────────────────────
function sight() {
  const random = createRandom(9);
  const eye = GUARDS.watcher;
  const count = { all: 0, range: 0, angle: 0, wall: 0, seen: 0 };
  const samples = [];
  const levels = ALL.filter((l) => l.guards?.length && l.id !== "12").map(make);
  while (count.all < 200000) {
    const sim = levels[random.int(levels.length)];
    const { w, h } = sim.plan;
    const p = [random() * w, random() * h, random() * w, random() * h];
    const free = (x, y) => sim.free(x, y, false);
    if (!free(p[0], p[1]) || !free(p[2], p[3])) continue;
    const dir = random() * Math.PI * 2;
    count.all++;
    const [dx, dy] = [p[2] - p[0], p[3] - p[1]];
    const d = Math.hypot(dx, dy);
    if (d > eye.range) count.range++;
    else if (d >= 0.5 && dx * Math.cos(dir) + dy * Math.sin(dir) < eye.cos * d) count.angle++;
    else if (!clearLine(sim.blocks, ...p)) count.wall++;
    else count.seen++;
    if (samples.length < 40000) samples.push([sim, ...p, dir]);
  }
  // 부채꼴을 n가닥으로 그렸을 때 판정과 그림이 다른 곳. 부채꼴 안쪽(거리와 각도)만 본다.
  const inside = [];
  while (inside.length < 20000) {
    const sim = levels[random.int(levels.length)];
    const [x, y] = [random() * sim.plan.w, random() * sim.plan.h];
    if (!sim.free(x, y, false)) continue;
    const dir = random() * Math.PI * 2;
    const a = dir + (random() * 2 - 1) * eye.half;
    const d = 0.5 + Math.sqrt(random()) * (eye.range - 0.5);
    const [tx, ty] = [x + Math.cos(a) * d, y + Math.sin(a) * d];
    if (!sim.free(tx, ty, false)) continue;
    inside.push([sim, x, y, dir, a, d, tx, ty]);
  }
  const draw = [8, 16, 32, 56, 96, 192].map((n) => {
    let [ghostly, hidden] = [0, 0];
    for (const [sim, x, y, dir, a, d, tx, ty] of inside) {
      const u = ((a - dir + eye.half) / (2 * eye.half)) * n;
      const i = Math.min(n - 1, Math.floor(u));
      const at = (k) => {
        const b = dir - eye.half + (k / n) * 2 * eye.half;
        const r = ray(sim.blocks, x, y, Math.cos(b), Math.sin(b), eye.range);
        return [r * Math.cos(b), r * Math.sin(b)];
      };
      const [p, q] = [at(i), at(i + 1)];
      const [px, py] = [Math.cos(a) * d, Math.sin(a) * d];
      // 삼각형 (0, p, q) 안에 있으면 그려진 자리다.
      const lit = (q[0] - p[0]) * (py - p[1]) - (q[1] - p[1]) * (px - p[0]) >= 0;
      const real = sees(sim.blocks, x, y, dir, eye, tx, ty);
      if (lit && !real) ghostly++;
      if (!lit && real) hidden++;
    }
    return { rays: n, drawnNotSeen: round((100 * ghostly) / inside.length, 2), seenNotDrawn: round((100 * hidden) / inside.length, 2) };
  });
  // 조금씩 걸어가며 벽을 찾는 방법과 칸을 차례로 밟는 방법.
  const march = (b, x, y, dx, dy, max, h) => {
    const { w, cells } = b.plan;
    for (let t = 0; t < max; t += h) {
      const [px, py] = [x + dx * t, y + dy * t];
      const k = cells[Math.floor(py) * w + Math.floor(px)];
      if (k === 1 || k === 5 || b.shut[Math.floor(py) * w + Math.floor(px)]) return t;
    }
    return max;
  };
  const rays = samples.slice(0, 20000).map(([sim, x, y, , , dir]) => [sim.blocks, x, y, Math.cos(dir), Math.sin(dir)]);
  const walls = rays.map(([b, ...r]) => {
    const kinds = b.plan.cells;
    b.plan.cells = kinds.map((k) => (k === 2 || k === 3 ? 0 : k));
    const d = ray(b, ...r, 12, false);
    b.plan.cells = kinds;
    return d;
  });
  const steps = [0.5, 0.2, 0.1, 0.02].map((h) => {
    let missed = 0;
    let far = 0;
    rays.forEach(([b, ...r], i) => {
      const e = march(b, ...r, 12, h) - walls[i];
      if (e > 1) missed++;
      far = Math.max(far, Math.min(e, 12));
    });
    return { step: h, through: missed, worst: round(far, 2), us: time(20000, (i) => march(...rays[i], 12, h)) };
  });
  const cost = {
    ray: time(20000, (i) => ray(...rays[i], 12)),
    sees: time(20000, (i) => { const [sim, x, y, tx, ty, dir] = samples[i]; sees(sim.blocks, x, y, dir, eye, tx, ty); }),
    rayFirst: time(20000, (i) => { const [sim, x, y, tx, ty] = samples[i]; clearLine(sim.blocks, x, y, tx, ty); }),
    cone: time(2000, (i) => { const [b, x, y] = rays[i]; for (let k = 0; k <= 56; k++) { const a = -eye.half + (k / 56) * 2 * eye.half; ray(b, x, y, Math.cos(a), Math.sin(a), eye.range); } }),
  };
  // 되감을 때 경비의 자리만 되돌리고 마음은 두고 오면.
  let [cases, wrong, caught] = [0, 0, 0];
  let away = [];
  for (let seed = 1; cases < 400; seed++) {
    const l = [LEVELS[1], LEVELS[3], LEVELS[6], LEVELS[7], LEVELS[10]][seed % 5];
    const sim = make(l);
    const walk = wander(createRandom(seed * 17));
    for (let i = 0; i < 900 && sim.status === PLAY; i++) sim.step(walk());
    const n = Math.min(sim.reach(), 180);
    if (n < 180 || sim.status !== 1) continue;
    const mind = Array.from({ length: l.guards.length }, (_, g) => [A.state, A.t, A.gauge, A.leg, A.tx, A.ty, A.prey, A.lost, A.look].map((f) => sim.s[sim.guard0 + g * A.size + f]));
    sim.rewind(n);
    const bad = sim.fork();
    mind.forEach((m, g) => [A.state, A.t, A.gauge, A.leg, A.tx, A.ty, A.prey, A.lost, A.look].forEach((f, k) => (bad.s[bad.guard0 + g * A.size + f] = m[k])));
    cases++;
    for (let i = 0; i < 180; i++) {
      sim.step(0);
      bad.step(0);
    }
    const g = sim.guard0;
    const gap = Math.hypot(sim.s[g] - bad.s[g], sim.s[g + 1] - bad.s[g + 1]);
    away.push(gap);
    if (gap > 0.5) wrong++;
    if (bad.status === 1 && sim.status === PLAY) caught++;
  }
  return { filter: count, draw, steps, cost, mind: { cases, moved: wrong, caughtOnlyWhenForgotten: caught, median: round(median(away), 2) } };
}

// ── 4. 풀리는가 ───────────────────────────────────────
function solve() {
  const out = {};
  const find = (id, opt) => {
    const sim = make(ALL.find((l) => l.id === id));
    const t = performance.now();
    const r = search(sim, sim.plan.exit, { via: sim.plan.marks.get("g"), ...opt });
    return { ok: !!r.codes, opened: r.seen, made: r.made, seconds: r.codes ? round(r.codes.length / 60, 1) : null, ms: Math.round(performance.now() - t) };
  };
  out.weight = ["02", "07"].map((id) => ({ id, blind: find(id, { blind: true, limit: 60000 }), w1: find(id, { weight: 1 }), w12: find(id, { weight: 1.2 }), w2: find(id, { weight: 2 }), w4: find(id, { weight: 4 }) }));
  out.chunk = [24, 12, 8, 6].map((chunk) => ({ chunk, ...find("02", { chunk, limit: 60000 }) }));
  // 앞이 막힌 층: 찾지 못한 것인지 없는 것인지.
  out.none = [2000, 8000, 32000].map((limit) => ({ limit, ...find("03", { limit }) }));
  // 마구 누르는 손.
  out.random = ALL.slice(0, 12).map((l) => {
    let [won, first] = [0, 0];
    for (let s = 1; s <= 200; s++) {
      const sim = make(l);
      const random = createRandom(s * 101);
      const walk = wander(random);
      for (let i = 0; i < 3600; i++) {
        if (sim.status === PLAY && random() > 0.004) sim.step(walk());
        else if (sim.status === WON || (!sim.rewind(30 + random.int(270)) && sim.status !== PLAY)) break;
      }
      if (sim.status === WON) won++;
      if (sim.s[G.gems]) first++;
    }
    return { id: l.id, won, gem: first };
  });
  // 짜 맞춘 판이 한 번에 풀리는가.
  const why = {};
  const depth = {};
  const slow = [];
  for (let seed = 1; seed <= 100; seed++)
    for (const d of [1, 2, 3, 4, 5, 6, 8, 12]) {
      const t = performance.now();
      const made = compose(seed * 13, d, KIT, 10);
      const p = prove(made);
      slow.push(performance.now() - t);
      depth[d] ??= { made: 0, ok: 0 };
      depth[d].made++;
      if (p.ok) depth[d].ok++;
      else why[p.why ?? "끝까지 갔지만 나가지 못함"] = (why[p.why ?? "끝까지 갔지만 나가지 못함"] ?? 0) + 1;
    }
  slow.sort((a, b) => a - b);
  out.endless = { depth, why, ms: { median: round(median(slow), 1), p95: round(slow[Math.floor(slow.length * 0.95)], 1), max: Math.round(slow.at(-1)) } };
  // 모든 풀이를 다시 돌리는 데 드는 시간.
  const t = performance.now();
  let steps = 0;
  for (const l of ALL) {
    const sim = make(l);
    for (const c of codesOf(l.id)) {
      sim.apply(c);
      steps++;
    }
    if (sim.status !== WON) throw new Error(l.id);
  }
  out.regress = { steps, ms: round(performance.now() - t, 1) };
  return out;
}

const jobs = { store, ghost, sight, solve };
for (const [name, job] of Object.entries(jobs)) {
  if (process.argv[2] && process.argv[2] !== name) continue;
  const result = job();
  writeFileSync(new URL(`./results/${name}.json`, import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
  console.log(name, JSON.stringify(result));
}
