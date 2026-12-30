// NEMESIS 글 다섯 편의 수치를 만드는 실험. 상대는 모두 모의 플레이어이고 사람이 아니다.
// node --no-warnings scripts/nemesis-lab/experiments.mjs [predict bandit policy utility aim miss minds memory duel switch]
import { mkdirSync, writeFileSync } from "node:fs";
import { AIMS, ATTACKS } from "../../engines/nemesis/attacks.ts";
import { intercept } from "../../engines/nemesis/aim.ts";
import { Bandit } from "../../engines/nemesis/bandit.ts";
import { Markov, N } from "../../engines/nemesis/markov.ts";
import { Pilot, PILOTS } from "../../engines/nemesis/pilots.ts";
import { ACTIONS, scores, softmax, draw } from "../../engines/nemesis/utility.ts";
import { World } from "../../engines/nemesis/world.ts";
import { createRandom } from "../../engines/random.ts";

const SEVEN = PILOTS.map((p) => p.id).filter((id) => id !== "careful");
const STYLES = ["random", "rules", "linear", "markov", "adaptive"];
const STAGE = 9;
const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const stat = (v) => {
  const m = mean(v);
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, v.length - 1));
  return { n: v.length, mean: m, sd, ci: (1.96 * sd) / Math.sqrt(v.length) };
};
const pct = (s) => `${(s.mean * 100).toFixed(1)}±${(s.ci * 100).toFixed(1)}`;
mkdirSync(new URL("results/", import.meta.url), { recursive: true });
const save = (name, value) => writeFileSync(new URL(`results/${name}.json`, import.meta.url), JSON.stringify(value));

/** 적은 쓰러지지 않고 플레이어는 늘 가득 차 있어, 정한 시간 내내 같은 조건에서 견준다. 20초마다 스테이지가 끝난 것처럼 대응을 다시 정한다. */
function fight({ pilot, style = "adaptive", seed, seconds = 60, memory = null, prepare, each }) {
  const world = new World({ seed: 5000 + seed, stage: STAGE, style, memory, fixed: { hp: 1e9 } });
  prepare?.(world);
  const player = new Pilot(pilot, seed);
  let next = 20;
  while (world.tally.time < seconds) {
    world.step(player.read(world));
    world.events.length = 0;
    each?.(world);
    world.player.hp = world.stats.maxHp;
    if (world.tally.time >= next) {
      world.mind.adapt();
      next += 20;
    }
  }
  return world;
}

const lab = {
  // ── 글 1. 움직임 예측
  predict() {
    const logs = {};
    for (const { id } of PILOTS) {
      logs[id] = [];
      for (let seed = 0; seed < 30; seed++) {
        const list = [];
        fight({
          pilot: id, seed,
          prepare(world) {
            for (const [k, model] of [world.behavior.calm, world.behavior.pressed].entries()) {
              const real = model.observe.bind(model);
              model.observe = (a, b, c) => (list.push([a, b, c, k, world.tally.time]), real(a, b, c));
            }
          },
        });
        logs[id].push(list);
      }
    }
    // 먼저 맞혀 보고 그다음에 배운다.
    const run = (list, make, { split = true, from = 0, to = 1e9 } = {}) => {
      const models = split ? [make(), make()] : [make()];
      let right = 0, n = 0, loss = 0, turns = 0, caught = 0;
      for (const [a, b, c, k, t] of list) {
        const m = models[split ? k : 0];
        if (t >= from && t < to) {
          right += m.guess(a, b) === c;
          loss -= Math.log2(m.probability(a, b, c));
          n++;
          if (b !== c) {
            turns++;
            // 바뀐 순간만 본다. "그대로"를 빼고 고른 1순위가 맞았는가.
            let best = -1;
            for (let j = 0; j < N; j++) if (j !== b && (best < 0 || m.probability(a, b, j) > m.probability(a, b, best))) best = j;
            caught += best === c;
          }
        }
        m.observe(a, b, c);
      }
      return { right: n ? right / n : NaN, loss: loss / n, turn: turns ? caught / turns : NaN, models };
    };
    const rows = [];
    for (const [id, all] of Object.entries(logs)) {
      const score = (make, o) => stat(all.map((l) => run(l, make, o).right));
      const naive = stat(all.map((l) => l.filter(([, b, c]) => b === c).length / l.length));
      const cells = (order) => mean(all.map((l) => run(l, () => new Markov({ order, keep: 1 }), { split: false }).models[0].counts.filter((v) => v > 0).length));
      rows.push({ id, naive, first: score(() => new Markov()), second: score(() => new Markov({ order: 2 })), merged: score(() => new Markov(), { split: false }), cells1: cells(1), cells2: cells(2), samples: mean(all.map((l) => l.length)) });
      const r = rows.at(-1);
      console.log(id.padEnd(11), "그대로", pct(naive), "1차", pct(r.first), "2차", pct(r.second), "안 나눔", pct(r.merged), "쓴 칸", r.cells1.toFixed(0), "/100", r.cells2.toFixed(0), "/1000", "표본", r.samples.toFixed(0));
    }
    const everyone = Object.values(logs).flat();
    const alpha = [0.01, 0.05, 0.1, 0.4, 1, 3, 10].map((a) => ({ alpha: a, loss: stat(everyone.map((l) => run(l, () => new Markov({ alpha: a })).loss)), early: stat(everyone.map((l) => run(l, () => new Markov({ alpha: a }), { to: 10 }).loss)), right: stat(everyone.map((l) => run(l, () => new Markov({ alpha: a })).right)) }));
    for (const a of alpha) console.log("alpha", a.alpha, "손실", a.loss.mean.toFixed(3), "처음 10초", a.early.mean.toFixed(3), "정답", pct(a.right));
    const windows = [];
    for (let t = 0; t < 60; t += 5) {
      const w = (keep, id) => stat(logs[id].map((l) => run(l, () => new Markov({ keep, stay: 4 }), { from: t, to: t + 5 }).right).filter((v) => !Number.isNaN(v)));
      windows.push({ t, forget: w(0.97, "switcher"), keepAll: w(1, "switcher") });
    }
    for (const w of windows) console.log(w.t, "잊음", pct(w.forget), "다 기억", pct(w.keepAll));
    // 버릇을 바꾼 뒤 되찾는 속도: 25~40초의 정답 비율
    const after = [1, 0.99, 0.97, 0.9, 0.7].map((keep) => ({ keep, before: stat(logs.switcher.map((l) => run(l, () => new Markov({ keep, stay: 4 }), { from: 10, to: 25 }).right)), after: stat(logs.switcher.map((l) => run(l, () => new Markov({ keep, stay: 4 }), { from: 25, to: 40 }).right)), steady: stat(everyone.map((l) => run(l, () => new Markov({ keep, stay: 4 })).right)) }));
    for (const a of after) console.log("keep", a.keep, "바꾸기 전", pct(a.before), "바꾼 뒤 15초", pct(a.after), "전체", pct(a.steady));
    // 한 줄을 실제로 보여 주는 표: 원을 도는 플레이어의 첫 전투
    const shown = run(logs.circle[0], () => new Markov({ keep: 1 }), { split: false }).models[0];
    const turn = Object.entries(logs).map(([id, all]) => ({ id, turn: stat(all.map((l) => run(l, () => new Markov({ stay: 4 })).turn).filter((v) => !Number.isNaN(v))) }));
    for (const r of turn) console.log("바뀐 순간", r.id, pct(r.turn));
    const stay = [0, 1, 2, 4, 8, 16].map((s) => {
      const f = (split) => everyone.map((l) => run(l, () => new Markov({ stay: s }), { split }));
      const a = f(true), b = f(false);
      return { stay: s, right: stat(a.map((v) => v.right)), loss: stat(a.map((v) => v.loss)), merged: stat(b.map((v) => v.right)), mergedLoss: stat(b.map((v) => v.loss)) };
    });
    for (const r of stay) console.log("믿음", r.stay, "정답", pct(r.right), "손실", r.loss.mean.toFixed(3), "안 나눔", pct(r.merged), r.mergedLoss.mean.toFixed(3));
    // "그대로"만 말하는 상대. 이어질 확률을 지금까지 센 비율로 내고 나머지는 고르게 나눈다.
    const persist = everyone.map((l) => {
      let same = 1, n = 2, loss = 0;
      for (const [, b, c] of l) {
        const p = same / n;
        loss -= Math.log2(b === c ? p : (1 - p) / (N - 1));
        n++;
        same += b === c;
      }
      return loss / l.length;
    });
    const naiveAll = stat(everyone.map((l) => l.filter(([, b, c]) => b === c).length / l.length));
    console.log("그대로만 말하기: 정답", pct(naiveAll), "손실", stat(persist).mean.toFixed(3));
    save("predict", { rows, alpha, windows, after, stay, turn, persist: { right: naiveAll, loss: stat(persist) }, table: Array.from(shown.counts) });
  },

  // ── 글 2. 밴딧
  bandit() {
    const P = [0.1, 0.18, 0.25, 0.33, 0.45];
    const Q = [0.45, 0.33, 0.25, 0.18, 0.1];
    const T = 1000;
    const RUNS = 2000;
    const make = {
      "아무거나": () => new Bandit(5, { policy: "random", keep: 1 }),
      "탐욕 ε=0": () => new Bandit(5, { policy: "greedy", keep: 1, epsilon: 0 }),
      "탐욕 ε=0.1": () => new Bandit(5, { policy: "greedy", keep: 1, epsilon: 0.1 }),
      "낙관적 시작": () => {
        const b = new Bandit(5, { policy: "greedy", keep: 1, epsilon: 0 });
        for (const a of b.arms) a.tries = a.wins = 5;
        return b;
      },
      UCB1: () => new Bandit(5, { policy: "ucb", keep: 1 }),
      "톰프슨": () => new Bandit(5, { keep: 1 }),
      "톰프슨, 잊음": () => new Bandit(5, { keep: 0.985 }),
    };
    const out = [];
    for (const shift of [false, true]) {
      for (const [name, build] of Object.entries(make)) {
        const regrets = [], best = [], curve = new Float64Array(T / 20), late = [];
        for (let r = 0; r < RUNS; r++) {
          const random = createRandom(r * 7 + 1);
          const b = build();
          let regret = 0, hits = 0, back = 0;
          for (let t = 0; t < T; t++) {
            const p = shift && t >= T / 2 ? Q : P;
            const i = b.choose(random);
            b.learn(i, random() < p[i] ? 1 : 0);
            regret += 0.45 - p[i];
            hits += p[i] === 0.45;
            if (t >= T / 2 && t < T / 2 + 200) back += p[i] === 0.45;
            if (t % 20 === 19) curve[(t - 19) / 20] += regret / RUNS;
          }
          regrets.push(regret);
          best.push(hits / T);
          late.push(back / 200);
        }
        const row = { shift, name, regret: stat(regrets), best: stat(best), back: stat(late), curve: Array.from(curve, (v) => +v.toFixed(2)) };
        out.push(row);
        console.log(shift ? "바뀜" : "그대로", name.padEnd(10), "후회", row.regret.mean.toFixed(1), "±", row.regret.ci.toFixed(1), "(표준편차", row.regret.sd.toFixed(1) + ")", "최선", pct(row.best), "바뀐 뒤 200번", pct(row.back));
      }
    }
    save("bandit", out);
  },
  // 게임 안에서 공격과 조준을 고르는 방법만 바꾼다.
  policy() {
    const out = [];
    for (const policy of ["random", "greedy", "ucb", "thompson"]) {
      const rate = [], damage = [], top = [];
      for (const pilot of SEVEN)
        for (let seed = 0; seed < 30; seed++) {
          const w = fight({ pilot, seed, seconds: 90, prepare: (world) => Object.assign(world.mind, { attacks: new Bandit(ATTACKS.length, { policy, keep: 0.992, epsilon: 0 }), aims: new Bandit(AIMS.length, { policy, keep: 0.985, epsilon: 0.1 }) }) });
          rate.push(w.tally.landed / w.tally.casts);
          damage.push(w.tally.taken / 90);
          const used = w.tally.byAttack.map((r) => r.used);
          top.push(Math.max(...used) / used.reduce((a, b) => a + b, 0));
        }
      out.push({ policy, rate: stat(rate), damage: stat(damage), top: stat(top) });
      console.log(policy.padEnd(9), "적중", pct(out.at(-1).rate), "초당 피해", out.at(-1).damage.mean.toFixed(2), "±", out.at(-1).damage.ci.toFixed(2), "가장 많이 쓴 공격", pct(out.at(-1).top));
    }
    save("policy", out);
  },

  // ── 글 3. 행동 고르기
  utility() {
    const base = { hp: 0.6, prey: 0.7, distance: 0.38, keep: 0.33, success: 0.3, danger: 0.3, hidden: false, settled: 0.3, circling: 0.3, landed: false, rests: 0.2, helpers: 1, shieldReady: true, promise: () => 0.4 };
    const offline = [];
    for (const penalty of [false, true])
      for (const T of [0.02, 0.05, 0.12, 0.3, 1]) {
        const random = createRandom(11);
        const recent = new Float64Array(ACTIONS.length);
        const chosen = new Float64Array(ACTIONS.length);
        let last = null, runs = 0, longest = 0, now = 0;
        const count = 20000;
        for (let k = 0; k < count; k++) {
          const sum = recent.reduce((a, b) => a + b, 0) || 1;
          const i = draw(softmax(scores({ ...base, last: penalty ? last : null, recent: (a) => (penalty ? recent[ACTIONS.indexOf(a)] / sum : 0) }), T), random);
          if (ACTIONS[i] === last) now++;
          else {
            runs++;
            now = 1;
          }
          longest = Math.max(longest, now);
          last = ACTIONS[i];
          for (let j = 0; j < recent.length; j++) recent[j] *= 0.88;
          recent[i]++;
          chosen[i]++;
        }
        const share = Array.from(chosen, (v) => v / count);
        const entropy = -share.reduce((s, p) => s + (p ? p * Math.log2(p) : 0), 0);
        offline.push({ penalty, T, top: Math.max(...share), entropy, run: count / runs, longest, share });
        console.log(penalty ? "반복 줄임" : "그대로", "T", T, "1위 비율", (Math.max(...share) * 100).toFixed(0) + "%", "엔트로피", entropy.toFixed(2), "평균 연속", (count / runs).toFixed(2), "최장", longest);
      }
    // 전투 안: 정한 차례와 점수 고르기가 얼마나 읽히는가. 적의 다음 행동을 1차 마르코프로 맞혀 본다.
    const inGame = [];
    for (const [name, style, T] of [["정한 차례", "rules", 0.12], ["아무거나", "random", 0.12], ["점수 T=0.02", "adaptive", 0.02], ["점수 T=0.12", "adaptive", 0.12], ["점수 T=0.5", "adaptive", 0.5]]) {
      const read = [], damage = [], entropy = [];
      for (const pilot of SEVEN)
        for (let seed = 0; seed < 20; seed++) {
          const list = [];
          const w = fight({ pilot, seed, style, prepare(world) {
            world.mind.temperature = T;
            const real = world.mind.decide.bind(world.mind);
            world.mind.decide = (...a) => { const r = real(...a); list.push(ACTIONS.indexOf(r.action)); return r; };
          } });
          const n = ACTIONS.length;
          const table = new Float64Array(n * n);
          let right = 0;
          for (let k = 1; k < list.length; k++) {
            const row = table.subarray(list[k - 1] * n, list[k - 1] * n + n);
            if (k > 10) right += row.indexOf(Math.max(...row)) === list[k];
            row[list[k]]++;
          }
          read.push(right / (list.length - 11));
          damage.push(w.tally.taken / 60);
          const total = list.length;
          entropy.push(-Array.from({ length: n }, (_, i) => list.filter((v) => v === i).length / total).reduce((s, p) => s + (p ? p * Math.log2(p) : 0), 0));
        }
      inGame.push({ name, read: stat(read), damage: stat(damage), entropy: stat(entropy) });
      const r = inGame.at(-1);
      console.log(name.padEnd(11), "다음 행동을 맞힌 비율", pct(r.read), "초당 피해", r.damage.mean.toFixed(2), "±", r.damage.ci.toFixed(2), "엔트로피", r.entropy.mean.toFixed(2));
    }
    save("utility", { offline, inGame });
  },

  // ── 글 4. 예측 사격
  aim() {
    const out = { ratio: [], turning: [], stable: [] };
    // 등속으로 가는 상대를 겨눈다. 상대의 빠르기 ÷ 탄환의 빠르기를 바꾼다.
    for (const ratio of [0.2, 0.4, 0.6, 0.8, 0.95, 1.05, 1.3, 2]) {
      const random = createRandom(3);
      let solved = 0, direct = 0, led = 0;
      const n = 20000, speed = 300, hit = 18;
      for (let k = 0; k < n; k++) {
        const a = random() * 6.283, d = 150 + random() * 450, b = random() * 6.283;
        const r = [Math.cos(a) * d, Math.sin(a) * d], v = [Math.cos(b) * speed * ratio, Math.sin(b) * speed * ratio];
        const t = intercept(...r, ...v, speed);
        solved += t > 0;
        // 탄환과 상대가 가장 가까워지는 거리. 4초 안에서 본다.
        const closest = (x, y) => {
          const l = Math.hypot(x, y) || 1;
          const w = [v[0] - (x / l) * speed, v[1] - (y / l) * speed];
          const at = Math.max(0, Math.min(4, -(r[0] * w[0] + r[1] * w[1]) / (w[0] ** 2 + w[1] ** 2 || 1)));
          return Math.hypot(r[0] + w[0] * at, r[1] + w[1] * at);
        };
        direct += closest(...r) < hit;
        led += t > 0 && t <= 4 && closest(r[0] + v[0] * t, r[1] + v[1] * t) < hit;
      }
      out.ratio.push({ ratio, solved: solved / n, direct: direct / n, led: led / n });
      console.log("빠르기 비", ratio, "해 있음", (solved / n * 100).toFixed(1), "보이는 자리", (direct / n * 100).toFixed(1), "예측", (led / n * 100).toFixed(1));
    }
    // 상대가 원을 돌면 등속 예측은 거리만큼 틀린다.
    for (const d of [100, 200, 300, 400, 500, 600]) {
      const speed = 340, v = 255, R = 300;
      const errors = Array.from({ length: 360 }, (_, k) => {
        const h = (k * Math.PI) / 180;
        const vx = Math.cos(h) * v, vy = Math.sin(h) * v;
        const t = intercept(d, 0, vx, vy, speed);
        if (t < 0) return null;
        const w = v / R;
        const x = d + R * (Math.sin(h + w * t) - Math.sin(h)), y = R * (Math.cos(h) - Math.cos(h + w * t));
        return [t, Math.hypot(d + vx * t - x, vy * t - y)];
      }).filter(Boolean);
      out.turning.push({ d, time: mean(errors.map((e) => e[0])), miss: mean(errors.map((e) => e[1])) });
      console.log("거리", d, "평균 비행", out.turning.at(-1).time.toFixed(2), "초 어긋남", out.turning.at(-1).miss.toFixed(0), "px");
    }
    // 교과서의 근의 공식과 부호를 맞춘 식. 답을 식에 다시 넣어 남는 오차를 잰다.
    const book = (rx, ry, vx, vy, s) => {
      const a = vx * vx + vy * vy - s * s, b = 2 * (rx * vx + ry * vy), c = rx * rx + ry * ry, D = b * b - 4 * a * c;
      if (D < 0) return -1;
      const t = [(-b + Math.sqrt(D)) / (2 * a), (-b - Math.sqrt(D)) / (2 * a)].filter((x) => x > 0);
      return t.length ? Math.min(...t) : -1;
    };
    for (const gap of [1e-1, 1e-3, 1e-5, 1e-7, 1e-9, 1e-11, 0]) {
      const random = createRandom(5);
      const left = { book: 0, ours: 0 }, lost = { book: 0, ours: 0 };
      let n = 0;
      for (let k = 0; k < 5000; k++) {
        const a = random() * 6.283, b = a + Math.PI + (random() - 0.5) * 2;
        const s = 300, v = s * (1 + (k % 2 ? gap : -gap));
        const q = [Math.cos(a) * 400, Math.sin(a) * 400, Math.cos(b) * v, Math.sin(b) * v];
        n++;
        for (const [name, f] of [["book", book], ["ours", intercept]]) {
          const t = f(...q, s);
          if (!(t > 0) || !Number.isFinite(t)) { lost[name]++; continue; }
          left[name] = Math.max(left[name], Math.abs(Math.hypot(q[0] + q[2] * t, q[1] + q[3] * t) - s * t));
        }
      }
      out.stable.push({ gap, worst: left, lost: { book: lost.book / n, ours: lost.ours / n } });
      console.log("빠르기 차이", gap, "교과서 최대 오차", left.book.toExponential(1), "놓침", (lost.book / n * 100).toFixed(1) + "%", "우리", left.ours.toExponential(1), (lost.ours / n * 100).toFixed(1) + "%");
    }
    save("aim", out);
  },
  // 전투 안에서 조준법을 하나로 고정하고, 겨눈 자리와 실제 자리의 거리를 잰다.
  miss() {
    const out = [];
    for (const pilot of SEVEN)
      for (const aim of AIMS) {
        const miss = [], rate = [];
        for (let seed = 0; seed < 25; seed++) {
          const w = fight({ pilot, seed, prepare: (world) => (world.mind.chooseAim = () => aim.id) });
          const g = w.tally.guesses.filter((v) => v.rx !== undefined).map((v) => Math.hypot(v.rx - v.x, v.ry - v.y)).sort((a, b) => a - b);
          miss.push(g[Math.floor(g.length / 2)]);
          const rows = w.tally.byAttack.filter((_, i) => ATTACKS[i].aimed);
          rate.push(rows.reduce((s, r) => s + r.hit, 0) / rows.reduce((s, r) => s + r.used, 0));
        }
        out.push({ pilot, aim: aim.id, miss: stat(miss), rate: stat(rate) });
        console.log(pilot.padEnd(11), aim.id.padEnd(7), "어긋남", out.at(-1).miss.mean.toFixed(0), "px", "적중", pct(out.at(-1).rate));
      }
    save("miss", out);
  },

  // ── 글 5. 다섯 가지 머리
  minds() {
    const out = [];
    for (const pilot of SEVEN)
      for (const style of STYLES) {
        const rate = [], damage = [], guess = [], fell = [], actions = new Float64Array(ACTIONS.length);
        for (let seed = 0; seed < 50; seed++) {
          let at = 0;
          const w = fight({ pilot, style, seed, each: (world) => { if (!at && world.tally.taken >= 100) at = world.tally.time; } });
          rate.push(w.tally.landed / w.tally.casts);
          damage.push(w.tally.taken);
          guess.push(w.behavior.right / w.behavior.guesses);
          fell.push(at || 60);
          w.mind.chosen.forEach((v, i) => (actions[i] += v));
        }
        const sum = actions.reduce((a, b) => a + b, 0);
        out.push({ pilot, style, rate: stat(rate), damage: stat(damage), guess: stat(guess), time: stat(fell), beaten: fell.filter((t) => t < 60).length / 50, actions: Array.from(actions, (v) => v / sum) });
        const r = out.at(-1);
        console.log(pilot.padEnd(11), style.padEnd(9), "적중", pct(r.rate), "피해", r.damage.mean.toFixed(0), "±", r.damage.ci.toFixed(0), "sd", r.damage.sd.toFixed(0), "100까지", r.time.mean.toFixed(1), "초", (r.beaten * 100).toFixed(0) + "%");
      }
    const total = STYLES.map((style) => {
      const rows = out.filter((r) => r.style === style);
      return { style, rate: mean(rows.map((r) => r.rate.mean)), damage: mean(rows.map((r) => r.damage.mean)), worst: Math.min(...rows.map((r) => r.damage.mean)), beaten: mean(rows.map((r) => r.beaten)) };
    });
    console.log(total);
    save("minds", { rows: out, total, actions: ACTIONS });
  },
  // 같은 플레이어와 이미 싸워 본 기억이 다음 전투의 처음 20초를 바꾸는가.
  memory() {
    const out = [];
    for (const pilot of SEVEN) {
      const cold = [], warm = [], other = [];
      for (let seed = 0; seed < 50; seed++) {
        const learn = (id) => {
          let memory = null;
          for (let k = 0; k < 3; k++) memory = fight({ pilot: id, seed: 900 + seed * 3 + k, memory }).mind.remember(k + 1);
          return memory;
        };
        const go = (memory) => { const w = fight({ pilot, seed, seconds: 20, memory }); return w.tally.taken; };
        cold.push(go(null));
        warm.push(go(learn(pilot)));
        other.push(go(learn(SEVEN[(SEVEN.indexOf(pilot) + 3) % 7])));
      }
      out.push({ pilot, cold: stat(cold), warm: stat(warm), other: stat(other), gain: stat(warm.map((v, i) => v - cold[i])) });
      const r = out.at(-1);
      console.log(pilot.padEnd(11), "처음", r.cold.mean.toFixed(0), "기억", r.warm.mean.toFixed(0), "차이", r.gain.mean.toFixed(1), "±", r.gain.ci.toFixed(1), "남의 기억", r.other.mean.toFixed(0));
    }
    save("memory", out);
  },
  // 실제 규칙 그대로 1:1. 적의 체력은 1,400으로 같고 플레이어는 능력 없이 100으로 싸운다.
  duel() {
    const out = [];
    for (const pilot of SEVEN)
      for (const style of STYLES) {
        let wins = 0;
        const time = [];
        const n = 100;
        for (let seed = 0; seed < n; seed++) {
          const world = new World({ seed: 7000 + seed, stage: STAGE, style, fixed: { hp: 1400 } });
          const player = new Pilot(pilot, seed);
          while (world.status !== "won" && world.status !== "dead" && world.tally.time < 180) {
            world.step(player.read(world));
            world.events.length = 0;
          }
          wins += world.status === "dead";
          time.push(world.tally.time);
        }
        const p = wins / n;
        out.push({ pilot, style, wins: p, ci: 1.96 * Math.sqrt((p * (1 - p)) / n), time: stat(time) });
        console.log(pilot.padEnd(11), style.padEnd(9), "적이 이긴 비율", (p * 100).toFixed(0) + "%", "전투", out.at(-1).time.mean.toFixed(1), "초");
      }
    for (const style of STYLES) console.log(style, mean(out.filter((r) => r.style === style).map((r) => r.wins)).toFixed(3), mean(out.filter((r) => r.style === style).map((r) => r.time.mean)).toFixed(1));
    save("duel", out);
  },
  // 25초에 도는 쪽을 뒤집는 상대. 5초마다 받은 피해.
  switch() {
    const out = [];
    for (const style of ["linear", "markov", "adaptive"]) {
      const bins = Array.from({ length: 12 }, () => []);
      for (let seed = 0; seed < 200; seed++) {
        const w = fight({ pilot: "switcher", style, seed });
        const sum = new Float64Array(12);
        for (const h of w.tally.hits) sum[Math.min(11, Math.floor(h.time / 5))] += h.amount;
        sum.forEach((v, i) => bins[i].push(v));
      }
      out.push({ style, bins: bins.map(stat) });
      console.log(style, out.at(-1).bins.map((b) => b.mean.toFixed(1)).join(" "));
    }
    save("switch", out);
  },
};
const names = process.argv.slice(2);
for (const name of names.length ? names : Object.keys(lab)) {
  const t = Date.now();
  console.log(`\n── ${name}`);
  lab[name]();
  console.log(`(${((Date.now() - t) / 1000).toFixed(0)}초)`);
}
