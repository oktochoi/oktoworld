/**
 * 글과 문서의 표를 만드는 실험. node scripts/laser-lab/experiments.mjs
 * joints.json은 capture.mjs가 촬영물에서 뽑은 관절이다. 가상의 사람은 실제 사람의 기록이 아니다.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { beamsAt, ceaseAt, fireAt, gapAt, makeAttack } from "../../engines/laser/attacks.ts";
import { J, N, PART, RADIUS, blendBody, clearance, copyBody, defaultFit, handOf, headOf, makeBody, pose } from "../../engines/laser/body.ts";
import { Ema, Kalman, MovingAverage, OneEuro } from "../../engines/laser/filters.ts";
import { pointSegment } from "../../engines/laser/geometry.ts";
import { procrustes, similarity } from "../../engines/laser/match.ts";
import { Puppet } from "../../engines/laser/bots.ts";
import { createRandom } from "../../engines/random.ts";

const data = JSON.parse(readFileSync(new URL("./results/joints.json", import.meta.url)));
const out = {};
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const std = (a) => Math.sqrt(mean(a.map((v) => (v - mean(a)) ** 2)));
const round = (v, d = 2) => +v.toFixed(d);
const FPS = 30;

// ── 1. 필터. 참값: 가만히 있을 때의 평균 + 밀어 준 거리
const still = data.moved[0].slice(0, 100);
const unit = mean(still.map((f) => Math.hypot(((f[3][0] - f[4][0]) * 640) / 480, f[3][1] - f[4][1]))) * 480;
const series = (noise, joint) => {
  const raw = data.moved[noise].map((f) => (f[joint][0] * 640) / unit);
  const rest = mean(raw.slice(20, 120));
  return { raw: raw.map((v) => v - rest), truth: data.path.map((p) => p / unit) };
};
const FILTERS = {
  "거르지 않음": () => ({ push: (v) => v }),
  "이동 평균 3장": () => new MovingAverage(3),
  "이동 평균 5장": () => new MovingAverage(5),
  "이동 평균 9장": () => new MovingAverage(9),
  "EMA 0.7": () => new Ema(0.7),
  "EMA 0.4": () => new Ema(0.4),
  "EMA 0.2": () => new Ema(0.2),
  "One Euro(처음 값)": () => new OneEuro(1.6, 1.1),
  "One Euro(게임)": () => new OneEuro(1.6, 12),
  "칼만 q=20": () => new Kalman(20, 0.0004),
  "칼만 q=2": () => new Kalman(2, 0.0004),
};
/** 참값을 몇 ms 늦추면 거른 값과 가장 잘 겹치는가. */
const lagOf = (truth, got, from, to) => {
  let best = [Infinity, 0];
  for (let ms = -60; ms <= 400; ms += 2) {
    const d = (ms / 1000) * FPS;
    let e = 0;
    for (let i = from; i < to; i++) {
      const k = Math.max(0, i - d);
      const lo = Math.floor(k);
      const v = truth[lo] + (truth[Math.min(truth.length - 1, lo + 1)] - truth[lo]) * (k - lo);
      e += (v - got[i]) ** 2;
    }
    if (e < best[0]) best = [e, ms];
  }
  return best[1];
};
out.filters = {};
for (const noise of [0, 8, 20]) {
  out.filters[noise] = Object.entries(FILTERS).map(([name, make]) => {
    const rows = [0, 3, 4].map((joint) => {
      const { raw, truth } = series(noise, joint);
      const f = make();
      const got = raw.map((v, i) => f.push(v, 1 + i / FPS));
      const calm = got.slice(30, 118);
      return {
        jitter: mean(calm.slice(1).map((v, i) => Math.abs(v - calm[i]))) * 100,
        spread: std(calm) * 100,
        sine: lagOf(truth, got, 130, 238),
        dodge: lagOf(truth, got, 255, 415),
        error: Math.sqrt(mean(got.slice(120).map((v, i) => (v - truth[120 + i]) ** 2))) * 100,
      };
    });
    const avg = (k) => mean(rows.map((r) => r[k]));
    return { name, 떨림: round(avg("jitter"), 3), 퍼짐: round(avg("spread"), 3), 사인지연: round(avg("sine"), 0), 회피지연: round(avg("dodge"), 0), 오차: round(avg("error"), 2) };
  });
}
// MediaPipe의 내부 평활을 끈 좌표에 같은 필터를 건다(smooth.mjs). 앞 4초는 정지, 뒤는 좌우 왕복.
{
  const own = JSON.parse(readFileSync(new URL("./results/smooth.json", import.meta.url)));
  out.smooth = own.table;
  const truth = own.path.map((x) => x / own.unit);
  const run = (key, make) => {
    const f = make();
    const base = mean(own.nose[key].slice(20, 118));
    const got = own.nose[key].map((v, i) => f.push((v - base) / own.unit, 1 + i / FPS));
    const calm = got.slice(30, 118);
    return { 떨림: round(mean(calm.slice(1).map((v, i) => Math.abs(v - calm[i]))) * 100, 3), 지연: lagOf(truth, got, 135, 239), 오차: round(Math.sqrt(mean(got.slice(135).map((v, i) => (v - truth[135 + i]) ** 2))) * 100, 2) };
  };
  out.bare = Object.fromEntries(Object.entries({ ...FILTERS, "One Euro(1, 5)": () => new OneEuro(1, 5), "One Euro(0.5, 10)": () => new OneEuro(0.5, 10), "One Euro(0.3, 25)": () => new OneEuro(0.3, 25) }).map(([k, make]) => [k, run("VIDEO 2명", make)]));
  out.bare["MediaPipe 내부 평활"] = run("VIDEO 1명", FILTERS["거르지 않음"]);
  out.bare["내부 평활 + 게임"] = run("VIDEO 1명", FILTERS["One Euro(게임)"]);
}
// 관절마다의 떨림과 거리에 따른 떨림
out.joints = Object.fromEntries([[0, "코"], [1, "귀"], [3, "어깨"], [5, "팔꿈치"], [7, "손목"]].map(([j, name]) => {
  const f = data.moved[8].slice(20, 118);
  const move = (k) => mean(f.slice(1).map((p, i) => Math.hypot((p[k][0] - f[i][k][0]) * 640, (p[k][1] - f[i][k][1]) * 480))) / unit;
  return [name, { 떨림: round(((move(j) + move(j ? j + 1 : 0)) / 2) * 100, 3), 신뢰도: round(mean(f.map((p) => (p[j][2] + p[j ? j + 1 : 0][2]) / 2)), 3) }];
}));
out.zoom = Object.fromEntries(Object.entries(data.zoom).map(([z, frames]) => {
  const seen = frames.slice(20).filter(Boolean);
  if (seen.length < 20) return [z, { 찾은비율: round(seen.length / 70, 2) }];
  const width = mean(seen.map((f) => Math.hypot((f[3][0] - f[4][0]) * 640, (f[3][1] - f[4][1]) * 480)));
  const shake = mean([0, 3, 4].map((j) => mean(seen.slice(1).map((p, i) => Math.hypot((p[j][0] - seen[i][j][0]) * 640, (p[j][1] - seen[i][j][1]) * 480)))));
  return [z, { 찾은비율: round(seen.length / 70, 2), 어깨너비: round(width / 480, 3), 떨림화소: round(shake, 2), 떨림: round((shake / width) * 100, 2), 신뢰도: round(mean(seen.map((f) => f[0][2])), 3) }];
}));
out.cover = Object.fromEntries(Object.entries(data.cover).map(([name, p]) => {
  const base = data.cover["그대로"];
  return [name, p && Object.fromEntries([[0, "코"], [3, "왼 어깨"], [4, "오른 어깨"], [5, "왼 팔꿈치"], [7, "왼 손목"], [8, "오른 손목"]].map(([j, k]) => [k, { 신뢰도: p[j][2], 존재: p[j][3], 벗어남: round((Math.hypot((p[j][0] - base[j][0]) * 640, (p[j][1] - base[j][1]) * 480) / unit) * 100, 1) }]))];
}));
out.speed = data.speed;

// ── 2. 화면이 카메라보다 자주 그릴 때. 마지막 자리에 머물기, 앞질러 그리기, 한 장 늦춰 잇기
{
  const { raw, truth } = series(8, 0);
  const at = (t) => {
    const k = Math.max(0, Math.min(truth.length - 1.001, t * FPS));
    const i = Math.floor(k);
    return truth[i] + (truth[i + 1] - truth[i]) * (k - i);
  };
  out.show = {};
  for (const [name, latency, fps] of [["30fps, 25ms", 0.025, 30], ["15fps, 60ms", 0.06, 15]]) {
    const f = new OneEuro(1.6, 12);
    const step = FPS / fps;
    const seen = [];
    for (let i = 0; i < raw.length; i += step) seen.push({ t: i / FPS, x: f.push(raw[i], 1 + i / FPS), v: f.speed });
    const err = { hold: [], ahead: [], blend: [] };
    const jump = { hold: [], ahead: [], blend: [] };
    const before = {};
    for (let n = 60 * 4; n < 60 * 13.5; n++) {
      const now = n / 60;
      const k = seen.findLastIndex((s) => s.t + latency <= now);
      const [a, b] = [seen[k - 1], seen[k]];
      const got = {
        hold: b.x,
        ahead: b.x + b.v * Math.min(0.09, now - b.t) * 0.7,
        blend: a.x + (b.x - a.x) * Math.min(1, (now - b.t - latency) * fps),
      };
      for (const key of Object.keys(err)) {
        err[key].push((got[key] - at(now)) ** 2);
        if (key in before) jump[key].push(Math.abs(got[key] - before[key] - (at(now) - at(now - 1 / 60))));
        before[key] = got[key];
      }
    }
    out.show[name] = Object.fromEntries(Object.keys(err).map((k) => [k, { 오차: round(Math.sqrt(mean(err[k])) * 100, 2), 걸음차이: round(mean(jump[k]) * 100, 2) }]));
  }
}

// ── 3. 판정 시각. 참값은 1/240초마다 진짜 몸과 진짜 빛을 견준 것
{
  const KINDS = ["sweep", "over", "barrier", "diagonal", "cross", "rotate", "lock", "gate"];
  const rows = [];
  for (const [fps, latency] of [[30, 0.03], [30, 0.08], [20, 0.08], [15, 0.12], [10, 0.12]]) {
    const random = createRandom(fps * 1000 + latency * 100);
    const fit = defaultFit();
    const count = { all: 0, safe: 0, hit: 0 };
    const wrong = { 도착한때: [0, 0], 찍은때: [0, 0], 이어서: [0, 0] };
    for (let n = 0; n < 4000; n++) {
      const kind = KINDS[n % KINDS.length];
      const a = makeAttack({ id: 1, kind, side: n & 8 ? 1 : -1, born: 0, hard: random(), fit, random });
      const p = new Puppet();
      const bodies = [];
      // 피하러 가는 때와 돌아오는 때를 빛이 켜지는 앞뒤로 흩어 놓는다.
      const go = fireAt(a) - 0.45 + random() * 0.6;
      const back = ceaseAt(a) - 0.5 + random() * 0.7;
      const down = kind === "over" || kind === "barrier";
      const far = Math.min(1, a.need * 1.15);
      for (let t = 0; t <= ceaseAt(a) + 0.4; t += 1 / 240) {
        const on = t >= go && t < back;
        p.toLean = on && !down ? (kind === "lock" ? a.side * 0.6 : a.side * far) : 0;
        p.toDuck = on && down ? far : 0;
        bodies.push(copyBody(p.step(fit, 1 / 240, t), makeBody()));
      }
      const body = (t) => bodies[Math.max(0, Math.min(bodies.length - 1, Math.round(t * 240)))];
      let truth = Infinity;
      for (let t = fireAt(a); t <= ceaseAt(a); t += 1 / 240) truth = Math.min(truth, gapAt(a, body(t), t));
      const hit = truth < 0;
      count.all++;
      count[hit ? "hit" : "safe"]++;
      const said = { 도착한때: false, 찍은때: false, 이어서: false };
      const phase = random() / fps;
      let before = null;
      const mid = makeBody();
      for (let t = phase; t <= ceaseAt(a) + 0.35; t += 1 / fps) {
        const b = body(t);
        const come = t + latency;
        if (come >= fireAt(a) && come <= ceaseAt(a) && gapAt(a, b, come) < 0) said.도착한때 = true;
        if (t >= fireAt(a) && t <= ceaseAt(a) && gapAt(a, b, t) < 0) said.찍은때 = true;
        if (before) {
          const steps = Math.min(12, Math.ceil(1 / fps / 0.016));
          for (let k = 1; k <= steps; k++) {
            const s = t - 1 / fps + k / fps / steps;
            if (s >= fireAt(a) && s <= ceaseAt(a) && gapAt(a, blendBody(before, b, k / steps, mid), s) < 0) said.이어서 = true;
          }
        }
        before = b;
      }
      for (const key of Object.keys(said)) {
        if (said[key] && !hit) wrong[key][0]++;
        if (!said[key] && hit) wrong[key][1]++;
      }
    }
    rows.push({ 추론: `${fps}fps`, 지연: `${latency * 1000}ms`, 맞음: count.hit, 피함: count.safe, ...Object.fromEntries(Object.entries(wrong).map(([k, [f, m]]) => [k, { 억울하게: round((f / count.safe) * 100, 1), 놓침: round((m / count.hit) * 100, 1) }])) });
  }
  out.judge = rows;
}

// ── 4. 도형. 점만 보면 얼마나 다르고, 얼마나 드는가
{
  const random = createRandom(12);
  const fit = defaultFit(true);
  const body = makeBody();
  const wrong = { all: 0, hit: 0, miss: 0, over: 0 };
  const beam = { ax: 0, ay: 0, bx: 0, by: 0, r: 0.05 };
  const parts = PART.arms | PART.torso | PART.head | PART.legs;
  for (let n = 0; n < 40000; n++) {
    pose(fit, random() * 2 - 1, random(), ["rest", "left", "right", "up", "out"][random.int(5)], body);
    const [x, y, a] = [random() * 4 - 2, random() * 5 - 1.4, random() * Math.PI];
    const long = 0.2 + random() * 1.2;
    Object.assign(beam, { ax: x - Math.cos(a) * long, ay: y - Math.sin(a) * long, bx: x + Math.cos(a) * long, by: y + Math.sin(a) * long });
    const touch = clearance(body, beam, parts) < 0;
    let near = Infinity;
    for (let i = 0; i < N; i++) near = Math.min(near, pointSegment(body.p[i * 2], body.p[i * 2 + 1], beam.ax, beam.ay, beam.bx, beam.by));
    const dots = near < 0.12 + beam.r;
    wrong.all++;
    if (touch) wrong.hit++;
    if (touch && !dots) wrong.miss++;
    if (!touch && dots) wrong.over++;
  }
  const time = (what, k = 400000) => {
    const run = () => {
      const t = process.hrtime.bigint();
      for (let i = 0; i < k; i++) what(i);
      return Number(process.hrtime.bigint() - t) / k;
    };
    run();
    return round(Math.min(run(), run(), run()), 0);
  };
  const list = [];
  const a = makeAttack({ id: 1, kind: "cross", side: 1, born: 0, hard: 0.5, fit, random });
  let sink = 0;
  out.shapes = {
    점만보면놓침: round((wrong.miss / wrong.hit) * 100, 1),
    점만보면억울: round((wrong.over / (wrong.all - wrong.hit)) * 100, 1),
    맞은비율: round((wrong.hit / wrong.all) * 100, 1),
    점과선분ns: time((i) => (sink += pointSegment(i % 7, 1, 0, 0, 5, 3))),
    머리만ns: time(() => (sink += clearance(body, beam, PART.head))),
    온몸ns: time(() => (sink += clearance(body, beam, parts | PART.hands))),
    빛의자리ns: time((i) => (sink += beamsAt(a, 1.6 + (i % 50) / 100, list))),
  };
  if (sink === 1) console.log(sink);
}

// ── 5. 자세. 서로 다른 자세의 점수, 카메라가 옆에서 볼 때, 크기와 기울기
{
  const fit = defaultFit();
  const ARMS = ["rest", "left", "right", "up", "out"];
  const NAME = { rest: "내린 팔", left: "왼팔 들기", right: "오른팔 들기", up: "만세", out: "두 팔 벌리기" };
  const make = (arms, lean = 0) => pose(fit, lean, 0, arms, makeBody());
  out.pairs = Object.fromEntries(ARMS.map((a) => [NAME[a], Object.fromEntries(ARMS.map((b) => [NAME[b], round(similarity(make(a), make(b)).score, 2)]))]));
  // 몸을 세로축으로 돌리면 가로가 cos만큼 줄고 그만큼 어깨너비도 준다. 깊이가 없는 판판한 자세로 본다.
  const turned = (b, deg, again) => {
    const o = makeBody();
    copyBody(b, o);
    const k = Math.cos((deg * Math.PI) / 180);
    for (let i = 0; i < N; i++) {
      o.p[i * 2] = b.p[i * 2] * (again ? 1 : k);
      o.p[i * 2 + 1] = b.p[i * 2 + 1] / (again ? k : 1);
    }
    return o;
  };
  out.yaw = [0, 15, 30, 45, 60].map((deg) => ({ 각도: deg, ...Object.fromEntries(["up", "out", "left"].map((a) => [NAME[a], round(similarity(turned(make(a), deg), make(a)).score, 3)])) }));
  const flat = (b) => [0, 3, 4, 5, 6, 7, 8].flatMap((j) => [b.p[j * 2], b.p[j * 2 + 1]]);
  out.procrustes = Object.fromEntries(ARMS.map((a) => [NAME[a], round(procrustes(flat(make(a)), flat(make("up"))), 3)]));
  const roll = (b, deg) => {
    const [s, c] = [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
    const o = makeBody();
    copyBody(b, o);
    for (let i = 0; i < N; i++) {
      o.p[i * 2] = b.p[i * 2] * c - b.p[i * 2 + 1] * s;
      o.p[i * 2 + 1] = b.p[i * 2] * s + b.p[i * 2 + 1] * c;
    }
    return o;
  };
  out.roll = [0, 10, 20, 30, 45].map((deg) => ({ 기울기: deg, 게임: round(similarity(roll(make("up"), deg), make("up")).score, 3), 돌림허용: round(procrustes(flat(roll(make("up"), deg)), flat(make("up"))), 3), 돌림금지: round(procrustes(flat(roll(make("up"), deg)), flat(make("up")), false), 3) }));
  // 떨림이 점수를 얼마나 흔드는가
  const random = createRandom(4);
  const g = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  out.wobble = [0.01, 0.03, 0.06, 0.12].map((s) => {
    const list = Array.from({ length: 2000 }, () => {
      const o = makeBody();
      copyBody(make("up"), o);
      for (let i = 0; i < N * 2; i++) o.p[i] += g() * s;
      return similarity(o, make("up")).score;
    });
    return { 흔들림: s, 평균: round(mean(list), 3), 가장낮음: round(Math.min(...list), 3) };
  });
  // DTW: 같은 동작을 다른 빠르기로
  const lift = (seconds, wait = 0, to = 1) => Array.from({ length: 60 }, (_, i) => {
    const t = Math.min(1, Math.max(0, (i / 30 - wait) / seconds));
    return to * t * t * (3 - 2 * t);
  });
  const dtw = (a, b) => {
    const d = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(Infinity));
    d[0][0] = 0;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.abs(a[i - 1] - b[j - 1]) + Math.min(d[i - 1][j], d[i][j - 1], d[i - 1][j - 1]);
    return d[a.length][b.length];
  };
  const base = lift(1);
  const direct = (b) => base.reduce((s, v, i) => s + Math.abs(v - b[i]), 0);
  out.dtw = Object.fromEntries([["0.5초 늦게 시작", lift(1, 0.5)], ["두 배 빠르게", lift(0.5)], ["절반만 들기", lift(1, 0, 0.5)]].map(([name, b]) => [name, { 그대로: round(direct(b), 1), DTW: round(dtw(base, b), 1) }]));
}
writeFileSync(new URL("./results/tables.json", import.meta.url), JSON.stringify(out, null, 1));
for (const n of [0, 8, 20]) console.log(n), console.table(out.filters[n]);
console.table(out.bare);
console.log(JSON.stringify({ ...out, filters: undefined }, null, 0));
void [J, RADIUS, handOf, headOf];
