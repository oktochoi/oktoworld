// DON'T SCREAM 글의 숫자를 만든다. node scripts/scream-lab/experiments.mjs [loudness|fourier|noise|hearing|game|room]
import { mkdirSync, writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { Bot } from "../../engines/scream/bots.ts";
import { dft, fft, spectrum } from "../../engines/scream/fft.ts";
import { DT, Game } from "../../engines/scream/game.ts";
import { byDistance, hear } from "../../engines/scream/hearing.ts";
import { DEFAULT_PROFILE, Gauge, HOP, danger, fromDb, percentile, rms, toDb } from "../../engines/scream/level.ts";
import { DOORS, H, W, centerOf, facility } from "../../engines/scream/map.ts";
import { route } from "../../engines/scream/nav.ts";
import { renderRoom } from "../../features/games/dont-scream/tones.ts";

const FS = 48000;
const seeded = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const normal = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const r2 = (v, n = 2) => Number(v.toFixed(n));
const median = (l) => percentile([...l].sort((a, b) => a - b), 0.5);

const labs = {
  /** 소리의 크기: 파형마다의 봉우리와 RMS, 비트 수, 조각의 길이. */
  loudness() {
    const n = FS;
    const r = seeded(1);
    const at = (f) => Float64Array.from({ length: n }, (_, i) => f(i / FS, i));
    const p = (t) => (t * 200) % 1;
    const shapes = { 사인: at((t) => Math.sin(2 * Math.PI * 200 * t)), 네모: at((t) => (p(t) < 0.5 ? 1 : -1)), 세모: at((t) => 1 - 4 * Math.abs(p(t) - 0.5)), "초당 한 번 튀는 딸깍": at((_, i) => (i < 48 ? 1 : 0)), 소음: at(() => r() * 2 - 1) };
    const wave = Object.fromEntries(Object.entries(shapes).map(([k, x]) => { const [a, b] = [rms(x), x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)]; return [k, { peak: r2(b, 3), rms: r2(a, 4), rmsDb: r2(toDb(a)), crestDb: r2(toDb(b) - toDb(a)) }]; }));
    const bits = [4, 8, 12, 16].map((b) => {
      const step = 2 / 2 ** b;
      const x = Float64Array.from({ length: n }, (_, i) => Math.sin(2 * Math.PI * 997 * (i / FS)) * (1 - step));
      const e = x.map((v) => (Math.floor(v / step) + 0.5) * step - v);
      return { bits: b, measured: r2(toDb(rms(x)) - toDb(rms(e))), formula: r2(6.02 * b + 1.76) };
    });
    // 조각의 자리가 달라질 때 RMS가 흔들리는 폭
    const windows = [128, 256, 512, 1024, 2048, 4096].map((size) => {
      const got = [];
      for (let k = 0; k < 400; k++) { const o = (k * 137) % FS; const x = Float64Array.from({ length: size }, (_, i) => Math.sin((2 * Math.PI * 120 * (i + o)) / FS)); got.push(toDb(rms(x))); }
      return { size, ms: r2((size / FS) * 1000, 1), swingDb: r2(Math.max(...got) - Math.min(...got)) };
    });
    // 셈 하나를 게이지로
    const p0 = DEFAULT_PROFILE;
    const gauge = [-58, -53, -50, -45, -40, -35, -30, -24, -18].map((db) => ({ db, gauge: r2(danger(db, p0), 1) }));
    // 표본을 빠뜨리는 방식: 화면 한 번에 1024개를 보면 60fps에서 놓치는 비율
    const missed = [120, 60, 30, 20].map((fps) => ({ fps, kept1024: r2(Math.min(1, 1024 / (FS / fps)), 3) }));
    return { wave, bits, windows, gauge, missed };
  },
  /** 푸리에: 두 방법의 시간과 오차, 새는 정도, 헷갈리는 높이. */
  fourier() {
    const r = seeded(2);
    const speed = [64, 256, 1024, 4096].map((n) => {
      const x = Float64Array.from({ length: n }, () => r() * 2 - 1);
      const time = (f, times) => { f(); const all = []; for (let k = 0; k < times; k++) { const s = performance.now(); f(); all.push(performance.now() - s); } return median(all); };
      const slow = dft(x);
      const [re, im] = [Float64Array.from(x), new Float64Array(n)];
      fft(re, im);
      let worst = 0;
      for (let k = 0; k < n; k++) worst = Math.max(worst, Math.hypot(re[k] - slow.re[k], im[k] - slow.im[k]));
      const reps = n > 1000 ? 9 : 41;
      const inner = 40;
      return { n, multiplyDft: n * n, multiplyFft: (n / 2) * Math.log2(n), dftMs: r2(time(() => dft(x), reps), 3), fftMs: r2(time(() => { for (let i = 0; i < inner; i++) fft(Float64Array.from(x), new Float64Array(n)); }, 41) / inner, 4), worstError: worst.toExponential(1) };
    });
    const n = 1024;
    const bin = FS / n;
    const tone = (f, a = 1) => Float64Array.from({ length: n }, (_, i) => a * Math.sin((2 * Math.PI * f * i) / FS));
    const leak = Object.fromEntries(["rect", "hann", "blackman"].map((w) => {
      const [on, off] = [spectrum(tone(bin * 20), w), spectrum(tone(bin * 20.5), w)];
      return [w, { onPeak: r2(toDb(on[20])), offPeak: r2(toDb(Math.max(...off))), offBins: [2, 5, 10, 40].map((d) => ({ away: d, db: r2(toDb(off[20 + d])) })) }];
    }));
    // 큰 소리 옆의 작은 소리: 40dB 작은 음이 봉우리로 보이는가
    const mix = (w) => { const x = tone(bin * 20.5).map((v, i) => v + 0.01 * Math.sin((2 * Math.PI * bin * 32 * i) / FS)); const s = spectrum(x, w); return { at32: r2(toDb(s[32])), around: r2(toDb(Math.max(s[29], s[35]))) }; };
    const alias = [23000, 25000, 30000, 47000].map((f) => { const x = Float64Array.from({ length: 4096 }, (_, i) => Math.sin((2 * Math.PI * f * i) / FS)); const s = spectrum(x); return { f, seen: r2(([...s].indexOf(Math.max(...s)) * FS) / 4096, 0) }; });
    const resolution = [512, 1024, 2048, 4096, 8192].map((k) => ({ n: k, hz: r2(FS / k, 1), ms: r2((k / FS) * 1000, 1) }));
    const square = [1, 3, 5, 15, 101].map((top) => { let [e, m] = [0, 0]; const c = 20000; for (let i = 0; i < c; i++) { const t = (i + 0.5) / c; let v = 0; for (let k = 1; k <= top; k += 2) v += (4 / Math.PI / k) * Math.sin(2 * Math.PI * k * t); m = Math.max(m, v); e += (v - (t < 0.5 ? 1 : -1)) ** 2; } return { top, terms: (top + 1) / 2, rmsError: r2(Math.sqrt(e / c), 3), peak: r2(m, 3) }; });
    return { bin: r2(bin, 3), speed, leak, small: { rect: mix("rect"), hann: mix("hann") }, alias, resolution, square };
  },
  /** 잡음: 합성한 방에서 거르는 방법마다 몇 번 잘못 켜지는지. */
  noise() {
    const sec = HOP / FS;
    const minutes = 10;
    const scene = (seed, { floor = -58, clicks = 6, whisper = 0, spread = 1.6 } = {}) => {
      const r = seeded(seed);
      const count = Math.round((minutes * 60) / sec);
      const db = Float64Array.from({ length: count }, () => floor - 2 + normal(r) * spread);
      const truth = new Uint8Array(count);
      // 딸깍: 책상을 치거나 단추를 누르는 1~2조각짜리 소리
      for (let i = 0; i < clicks * minutes; i++) { const at = Math.floor(r() * (count - 20)); for (let k = 0; k < 1 + Math.floor(r() * 2); k++) db[at + k] = floor + 14 + r() * 16; }
      for (let i = 0; i < whisper * minutes; i++) { const at = Math.floor(((i + 0.2 + r() * 0.5) / (whisper * minutes)) * count); const long = Math.round(0.8 / sec); for (let k = 0; k < long; k++) { db[at + k] = Math.max(db[at + k], floor + 9 + normal(r) * 2.2); truth[at + k] = 1; } }
      return { db, truth };
    };
    const count = (db, rule) => { let [on, starts] = [false, 0]; for (const v of db) { const next = rule(v, on); if (next && !on) starts++; on = next; } return starts / minutes; };
    const med = (db) => { const w = []; return db.map((v) => { w.push(v); if (w.length > 7) w.shift(); return percentile([...w].sort((a, b) => a - b), 0.5); }); };
    const ema = (db, tau) => { let s = db[0]; return db.map((v) => (s += (v - s) * (1 - Math.exp(-sec / tau)))); };
    const floor = -58;
    const near = (v, on) => v > floor + (on ? 2.5 : 5);
    const table = (o) => { const { db } = scene(7, o); return { "문턱 하나, 바닥+2.5dB": r2(count(db, (v) => v > floor + 2.5), 1), "문턱 하나, 바닥+5dB": r2(count(db, (v) => v > floor + 5), 1), "열림과 닫힘을 따로": r2(count(db, near), 1), "지수 평균 50ms": r2(count(ema(db, 0.05), near), 1), "가운데 값 7개": r2(count(med(db), near), 1) }; };
    const quiet = table({ clicks: 0 });
    const clicky = table({ clicks: 6 });
    const whispers = table({ clicks: 0, whisper: 6 });
    // 짧은 딸깍의 크기가 게이지에 남기는 값
    const click = [1, 2, 3, 4, 8].map((k) => { const g = new Gauge(DEFAULT_PROFILE); let most = 0; for (let i = 0; i < 200; i++) most = Math.max(most, g.push({ rms: fromDb(i >= 50 && i < 50 + k ? -24 : -60), peak: 0, seconds: sec })); return { hops: k, ms: r2(k * sec * 1000, 0), gauge: r2(most, 1) }; });
    // 에어컨이 켜진다
    const drift = (follow) => { const r = seeded(9); const g = new Gauge(DEFAULT_PROFILE); let [on, first] = [0, null]; const total = Math.round(60 / sec); for (let i = 0; i < total; i++) { const t = i * sec; const v = t < 10 ? -60 : -49; g.push({ rms: fromDb(v + normal(r) * 1.2), peak: 0, seconds: sec }); if (!follow) g.floor = DEFAULT_PROFILE.floor; if (t > 10) { on += g.value > 0 ? sec : 0; if (g.value === 0 && t > 11 && first === null) first = r2(t - 10, 1); } } return { onSeconds: r2(on, 1), settledAfter: first, gaugeEnd: r2(g.value, 1) }; };
    // 스피커에서 낸 소리가 돌아온다
    const spill = [0.05, 0.1, 0.2].map((leak) => { const run = (known) => { const g = new Gauge({ ...DEFAULT_PROFILE, leak: known }); let most = 0; for (let i = 0; i < 300; i++) { const out = 0.12 * (0.6 + 0.4 * Math.sin(i / 9)); most = Math.max(most, g.push({ rms: Math.hypot(fromDb(-60), out * leak), peak: 0, seconds: sec }, out)); } return r2(most, 1); }; const voice = () => { const g = new Gauge({ ...DEFAULT_PROFILE, leak }); let v = 0; for (let i = 0; i < 300; i++) v = g.push({ rms: Math.hypot(fromDb(-30), 0.12 * leak), peak: 0, seconds: sec }, 0.12); return r2(v, 1); }; return { leak, ignored: run(0), removed: run(leak), voiceOver: voice() }; });
    // 오르고 내리는 빠르기
    const rise = () => { const g = new Gauge(DEFAULT_PROFILE); for (let i = 0; i < 50; i++) g.push({ rms: fromDb(-60), peak: 0, seconds: sec }); let up = 0; while (g.value < 40) { g.push({ rms: fromDb(-28), peak: 0, seconds: sec }); up++; } for (let i = 0; i < 100; i++) g.push({ rms: fromDb(-28), peak: 0, seconds: sec }); const top = g.value; let down = 0; while (g.value > 5) { g.push({ rms: fromDb(-60), peak: 0, seconds: sec }); down++; } return { upMs: r2(up * sec * 1000, 0), top: r2(top, 1), downMs: r2(down * sec * 1000, 0) }; };
    // 80Hz 아래를 깎으면. Web Audio의 Q는 데시벨이고 기본이 1이다
    const w0 = (2 * Math.PI * 80) / FS, al = Math.sin(w0) / (2 * 10 ** (1 / 20)), c = Math.cos(w0);
    const hp = (x) => { const [b0, b1, b2, a0, a1, a2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al]; let [x1, x2, y1, y2] = [0, 0, 0, 0]; return x.map((v) => { const y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; [x2, x1, y2, y1] = [x1, v, y1, y]; return y; }); };
    const pass = [20, 40, 80, 120, 200, 1000].map((f) => { const x = Float64Array.from({ length: FS }, (_, i) => Math.sin((2 * Math.PI * f * i) / FS)); return { f, db: r2(toDb(rms(hp(x).slice(FS / 2))) - toDb(rms(x))) }; });
    return { quiet, clicky, whispers, click, drift: { fixed: drift(false), follow: drift(true) }, spill, rise: rise(), highpass: pass };
  },
  /** 귀: 거리만 보는 셈과 문을 따라가는 셈. */
  hearing() {
    const cells = [];
    for (let c = 0; c < W * H; c++) if (!facility.wall[c] && !facility.blocked[c] && facility.door[c] < 0) cells.push(c);
    const run = (shut) => { let [n, both, onlyFlat, onlyGraph, over] = [0, 0, 0, 0, 0]; const bend = []; for (let i = 0; i < cells.length; i += 5) for (let j = 2; j < cells.length; j += 7) { if (facility.room[cells[i]] === facility.room[cells[j]]) continue; const [a, b] = [centerOf(cells[i]), centerOf(cells[j])]; const e = { x: a[0], y: a[1], intensity: 62 }; const flat = byDistance(e, b[0], b[1]); const real = hear(e, b[0], b[1], shut); n++; const [f, g] = [flat >= 20, real.level >= 20]; if (f && g) both++; else if (f) onlyFlat++; else if (g) onlyGraph++; over += flat - real.level; if (g && real.via) { const t = Math.atan2(e.x - b[0], -(e.y - b[1])), u = Math.atan2(real.via[0] - b[0], -(real.via[1] - b[1])); bend.push((Math.abs(Math.atan2(Math.sin(t - u), Math.cos(t - u))) * 180) / Math.PI); } } return { pairs: n, heardByDistance: r2(((both + onlyFlat) / n) * 100, 1), heardByDoors: r2(((both + onlyGraph) / n) * 100, 1), meanGap: r2(over / n, 1), bendMedian: r2(median(bend), 0) }; };
    const example = (name, a, b, doors) => { const shut = (d) => !doors.includes(DOORS[d].id); const e = { x: a[0], y: a[1], intensity: 62 }; const g = hear(e, b[0], b[1], shut); return { name, straight: r2(Math.hypot(a[0] - b[0], a[1] - b[1]) * 1.25, 1), around: r2(g.distance * 1.25, 1), byDistance: r2(byDistance(e, b[0], b[1]), 1), byDoors: r2(g.level, 1) }; };
    const speed = (f, n) => { const all = []; for (let k = 0; k < 40; k++) { const s = performance.now(); for (let i = 0; i < n; i++) f(i); all.push(((performance.now() - s) / n) * 1000); } return r2(median(all), 2); };
    const pairs = Array.from({ length: 256 }, (_, i) => [centerOf(cells[(i * 97) % cells.length]), centerOf(cells[(i * 211 + 50) % cells.length])]);
    const closed = () => true;
    return {
      closed: run(closed), open: run(() => false),
      examples: [example("탈의실과 냉각실, 문 닫힘", [18.5, 16.5], [18.5, 23.5], []), example("탈의실과 냉각실, 문 열림", [18.5, 16.5], [18.5, 23.5], ["lockersS", "cooling"]), example("벽 하나를 사이에 둔 복도", [12.8, 14], [16.8, 14], ["lockersN", "lockersS"]), example("같은 복도", [13, 8], [13, 18], [])],
      microseconds: { hear: speed((i) => { const [a, b] = pairs[i & 255]; hear({ x: a[0], y: a[1], intensity: 62 }, b[0], b[1], closed); }, 256), distance: speed((i) => { const [a, b] = pairs[i & 255]; byDistance({ x: a[0], y: a[1], intensity: 62 }, b[0], b[1]); }, 256), route: speed((i) => { const [a, b] = pairs[i & 255]; route(a[0], a[1], b[0], b[1], () => true, closed); }, 64) },
    };
  },
  /** 가상 사람이 노는 판. 물건의 자리를 안다는 점이 사람과 다르다. */
  game() {
    const play = (seed, mode, talk) => { const g = new Game({ mode: "escape", seed, hardness: "normal", floor: 1, scare: 0 }); const bot = new Bot(mode === "careful"); const r = seeded(seed + 5); const spent = {}; let next = 20; let until = 0; while (g.status !== "escaped" && g.status !== "over" && g.time < 900) { if (talk && g.time > next) { until = g.time + 0.8; next = g.time + talk * (0.6 + r() * 0.8); } g.step(bot.step(g), g.time < until ? 62 : 0); g.events.length = 0; spent[g.creature.mood] = (spent[g.creature.mood] ?? 0) + DT; } return { won: g.status === "escaped", time: g.time, chases: g.tally.chases, spent }; };
    const group = (name, mode, talk) => { const all = Array.from({ length: 60 }, (_, i) => play(100 + i, mode, talk)); const time = all.reduce((s, a) => s + a.time, 0); const mood = {}; for (const a of all) for (const [k, v] of Object.entries(a.spent)) mood[k] = (mood[k] ?? 0) + v; return { name, won: all.filter((a) => a.won).length, of: all.length, medianSeconds: r2(median(all.map((a) => a.time)), 0), chasesPerGame: r2(all.reduce((s, a) => s + a.chases, 0) / all.length, 2), mood: Object.fromEntries(Object.entries(mood).map(([k, v]) => [k, r2((v / time) * 100, 1)])) }; };
    return [group("웅크리고 조용히", "careful", 0), group("웅크리지만 60초쯤마다 말함", "careful", 60), group("웅크리지만 20초쯤마다 말함", "careful", 20), group("막 걷고 조용히", "loud", 0)];
  },
  /** 울림: 게임이 쓰는 지하실의 메아리. */
  room() {
    const [left, right] = renderRoom(FS, 2.3);
    // 슈뢰더의 방법: 뒤에서부터 힘을 더한다
    const tail = new Float64Array(left.length);
    let s = 0;
    for (let i = left.length - 1; i >= 0; i--) tail[i] = s += left[i] ** 2;
    const db = (i) => 10 * Math.log10(tail[i] / tail[0]);
    const at = (v) => { let i = 0; while (i < tail.length && db(i) > v) i++; return i / FS; };
    const [a, b] = [at(-5), at(-25)];
    let [xy, xx, yy] = [0, 0, 0];
    for (let i = 0; i < left.length; i++) { xy += left[i] * right[i]; xx += left[i] ** 2; yy += right[i] ** 2; }
    const n = left.length;
    const block = 128;
    return { samples: n, seconds: r2(n / FS, 2), rt60: r2((b - a) * 3, 2), earlyMs: r2(at(-5) * 1000, 0), similar: r2(xy / Math.sqrt(xx * yy), 3), directPerSecond: n * FS, simpleFftPerSecond: Math.round((FS / n) * (2 * (2 ** Math.ceil(Math.log2(2 * n)) / 2) * Math.ceil(Math.log2(2 * n)) + 2 ** Math.ceil(Math.log2(2 * n)))), blockMs: r2((block / FS) * 1000, 2) };
  },
};
mkdirSync(new URL("./results/", import.meta.url), { recursive: true });
const only = process.argv.slice(2);
for (const [name, run] of Object.entries(labs)) {
  if (only.length && !only.includes(name)) continue;
  const out = run();
  writeFileSync(new URL(`./results/${name}.json`, import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
  console.log(`\n# ${name}\n${JSON.stringify(out)}`);
}
