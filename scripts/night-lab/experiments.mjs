/**
 * NIGHT SHIFT 글에 쓰는 실험. node --no-warnings scripts/night-lab/experiments.mjs [이름…]
 * 결과는 results/<이름>.json에 남는다. 게임의 엔진과 게임이 내려받는 그림을 그대로 쓴다.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import sharp from "sharp";
import { ANOMALIES, BY_ID } from "../../engines/night/anomalies.ts";
import { blur, clean, components, difference, dilate, grain, gray, mse, psnr, ssim } from "../../engines/night/compare.ts";
import { BREACH, LEVELS, PROCESS } from "../../engines/night/levels.ts";
import { makePlan } from "../../engines/night/plan.ts";
import { SCENES } from "../../engines/night/scenes.ts";
import { Shift, report } from "../../engines/night/shift.ts";
import { createRandom } from "../../engines/random.ts";

const ROOT = new URL("../../public/games/night-shift/", import.meta.url).pathname;
const W = 640;
const H = 360;
const round = (value, digits = 3) => Number(value.toFixed(digits));
const quantile = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(q * list.length))];
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

// ── 그림 ──
const cache = new Map();
/** 정상 모습 위에 조각을 얹어 게임과 같은 장면을 만들고 반으로 줄여 밝기만 남긴다. */
async function scene(room, frame) {
  const key = `${room}/${frame}`;
  if (cache.has(key)) return cache.get(key);
  let image = sharp(`${ROOT}${room}/base.webp`);
  const { width, height } = await image.metadata();
  if (frame) {
    const [x, y, w, h] = SCENES[room].patches[frame].box;
    const patch = await sharp(`${ROOT}${room}/${frame}.webp`).resize(Math.round(w * width), Math.round(h * height), { fit: "fill" }).toBuffer();
    image = sharp(await image.composite([{ input: patch, left: Math.round(x * width), top: Math.round(y * height) }]).png().toBuffer());
  }
  const { data } = await image.removeAlpha().resize(W, H).raw().toBuffer({ resolveWithObject: true });
  const out = gray(data, W, H, 3);
  cache.set(key, out);
  return out;
}
/** 게임에 나오는 조각 전부. 형광등 떨림과 CAM 09는 뺀다. */
const PATCHES = [...new Map(ANOMALIES.flatMap((a) => a.progressionStages.map((s) => [`${s.camera ?? a.cameraId}/${s.frame}`, { room: s.camera ?? a.cameraId, frame: s.frame, name: a.name, kind: a.category }]))).values()];
const add = (g, f) => ({ ...g, data: g.data.map((v, i) => Math.min(255, Math.max(0, f(v, i)))) });
const tune = (target, make) => {
  let [lo, hi] = [0, 100];
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (make(mid).error < target) lo = mid;
    else hi = mid;
  }
  return make((lo + hi) / 2);
};
const shift = (g, dx, dy) => ({ ...g, data: g.data.map((_, i) => g.data[Math.min(H - 1, Math.max(0, Math.floor(i / W) + dy)) * W + Math.min(W - 1, Math.max(0, (i % W) + dx))]) });

// ── 사건표 ──
/** 규칙 없이 고르게 뽑은 밤. 사건의 수와 시간대는 같은 씨앗의 진짜 밤에 맞춘다. */
function loose(seed, level) {
  const random = createRandom(seed ^ 0x5bd1e995);
  const { night, quiet, cameras } = LEVELS[level];
  const pool = ANOMALIES.filter((a) => a.cameraId === "any" || cameras.includes(a.cameraId));
  return makePlan(seed, level)
    .entries.map(() => {
      const a = pool[random.int(pool.length)];
      return { at: quiet + random() * (night - 14 - quiet), camera: a.cameraId === "any" ? cameras[random.int(cameras.length)] : a.cameraId, id: a.id };
    })
    .sort((a, b) => a.at - b.at);
}
function shape(nights) {
  const count = { sameCamera: 0, sameKind: 0, pairs: 0, repeat: 0, entries: 0 };
  const gaps = [];
  const busiest = [];
  const silent = [];
  let clash = 0;
  for (const entries of nights) {
    const seen = new Set();
    entries.forEach((e, i) => {
      count.entries++;
      if (!e.id.startsWith("any/") && seen.has(e.id)) count.repeat++;
      seen.add(e.id);
      if (!i) return;
      const p = entries[i - 1];
      count.pairs++;
      gaps.push(e.at - p.at);
      if (p.camera === e.camera) count.sameCamera++;
      if (BY_ID.get(p.id).category === BY_ID.get(e.id).category) count.sameKind++;
    });
    busiest.push(Math.max(...entries.map((e) => entries.filter((o) => o.at >= e.at && o.at < e.at + 40).length)));
    silent.push(Math.max(...entries.slice(1).map((e, i) => e.at - entries[i].at)));
    if (entries.some((e, i) => i && e.at - entries[i - 1].at < 3)) clash++;
  }
  return {
    nights: nights.length,
    perNight: round(count.entries / nights.length, 1),
    sameCamera: round((count.sameCamera / count.pairs) * 100, 1),
    sameKind: round((count.sameKind / count.pairs) * 100, 1),
    repeatPerNight: round(count.repeat / nights.length, 2),
    gapMedian: round(quantile(gaps, 0.5), 1),
    busiest40s: { mean: round(mean(busiest), 2), max: Math.max(...busiest) },
    longestSilence: { mean: round(mean(silent), 1), max: round(Math.max(...silent), 1) },
    nightsWithin3s: round((clash / nights.length) * 100, 1),
  };
}
/** 차례로 돌려 보며 정해진 비율로 알아채는 가상 근무자. tests/night-shift.test.mjs의 것과 같다. */
function guard(seed, skill) {
  const r = createRandom(seed);
  let until = 0;
  const known = new Map();
  return (s) => {
    if (s.active.some((a) => a.breach !== null && a.breach < BREACH - 3)) s.lockDoor();
    if ((s.cam09 && s.elapsed - s.cam09.since > 5) || (s.dolls && s.elapsed - s.dolls.since > 6)) s.cutLines();
    if (s.elapsed < until || s.sending) return;
    for (const a of s.active.filter((x) => x.camera === s.viewing && x.breach === null)) {
      const key = `${a.uid}:${a.stage}:${Math.floor(s.elapsed / 12)}`;
      if (!known.has(key)) known.set(key, r() < skill / (a.anomaly.severity === 2 ? 1.5 : 1));
      if (known.get(key) && s.canReport) {
        s.report(r() < 0.93 ? a.anomaly.category : "gone");
        until = s.elapsed + PROCESS + 1;
        return;
      }
    }
    const cams = s.rules.cameras;
    s.look(cams[(cams.indexOf(s.viewing) + 1) % cams.length]);
    until = s.elapsed + 2.2 + r() * 1.6;
  };
}

const experiments = {
  /** 가중치대로 뽑히는지. 10만 번. */
  weights() {
    const items = [["의자", 1], ["조명", 1], ["방문자", 0.55], ["멈춘 화면", 2]];
    const total = items.reduce((s, [, w]) => s + w, 0);
    const random = createRandom(7);
    const hits = items.map(() => 0);
    const n = 100000;
    for (let i = 0; i < n; i++) {
      let pick = random() * total;
      hits[items.findIndex(([, w]) => (pick -= w) <= 0)]++;
    }
    return items.map(([name, w], i) => ({ name, weight: w, expected: round((w / total) * 100, 2), drawn: round((hits[i] / n) * 100, 2) }));
  },
  /** 규칙이 있는 밤과 없는 밤의 모양. */
  plans() {
    const seeds = Array.from({ length: 2000 }, (_, i) => i * 7919 + 13);
    const out = {};
    for (const level of ["easy", "normal", "hard"]) out[level] = { rules: shape(seeds.map((s) => makePlan(s, level).entries)), loose: shape(seeds.map((s) => loose(s, level))) };
    return out;
  },
  /** 씨앗이 같으면 같은 밤, 다르면 다른 밤. */
  seeds() {
    const n = 20000;
    const all = new Set();
    const first = new Set();
    let same = 0;
    for (let s = 0; s < n; s++) {
      const a = JSON.stringify(makePlan(s, "hard"));
      if (s < 2000 && a === JSON.stringify(makePlan(s, "hard"))) same++;
      const { entries } = JSON.parse(a);
      all.add(entries.map((e) => e.id + e.camera).join());
      first.add(entries.slice(0, 3).map((e) => e.id + e.camera).join());
    }
    return { nights: n, repeated: same, of: 2000, different: all.size, differentFirstThree: first.size };
  },
  /** 종류별 비율과 한 밤 동안의 밀도. */
  mix() {
    const kinds = {};
    const thirds = [0, 0, 0];
    let total = 0;
    const ids = {};
    for (let s = 0; s < 5000; s++)
      for (const e of makePlan(s * 31 + 5, "hard").entries) {
        const { category } = BY_ID.get(e.id);
        kinds[category] = (kinds[category] ?? 0) + 1;
        ids[e.id] = (ids[e.id] ?? 0) + 1;
        thirds[Math.min(2, Math.floor((e.at / LEVELS.hard.night) * 3))]++;
        total++;
      }
    const listed = Object.fromEntries(Object.keys(kinds).map((k) => [k, ANOMALIES.filter((a) => a.category === k).length]));
    return { perNight: round(total / 5000, 1), thirds: thirds.map((t) => round(t / 5000, 2)), kinds: Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ kind: k, listed: listed[k], share: round((n / total) * 100, 1) })), never: ANOMALIES.filter((a) => !ids[a.id]).map((a) => a.id), rarest: Object.entries(ids).sort((a, b) => a[1] - b[1]).slice(0, 5), commonest: Object.entries(ids).sort((a, b) => b[1] - a[1]).slice(0, 5) };
  },
  /** 알아채는 비율이 다른 가상 근무자가 얼마나 버티는지. */
  guards() {
    const out = [];
    for (const level of ["easy", "normal", "hard"])
      for (const skill of [0, 0.3, 0.5, 0.7, 0.85, 1]) {
        let survived = 0;
        const found = [];
        const missed = [];
        const n = 200;
        for (let s = 0; s < n; s++) {
          const night = new Shift({ seed: s * 7919 + 3, level });
          const act = skill ? guard(s, skill) : () => {};
          while (!night.ending) {
            act(night);
            night.step(0.05);
            night.events.length = 0;
          }
          const r = report(night);
          if (night.ending !== "handover" && night.ending !== "visitor" && night.ending !== "worker") survived++;
          found.push(r.found);
          missed.push(r.missed);
        }
        out.push({ level, skill, survived: round((survived / n) * 100, 1), found: round(mean(found), 1), missed: round(mean(missed), 1) });
      }
    return out;
  },

  /** 같은 MSE를 가진 서로 다른 변화. */
  async sameError() {
    const base = await scene("lobby");
    const random = createRandom(3);
    const normal = Float32Array.from({ length: W * H }, () => random.gauss());
    const real = await scene("lobby", "chair-door");
    const target = mse(base, real);
    const row = (name, g) => {
      const error = mse(base, g);
      return { name, mse: round(error, 2), psnr: round(psnr(error), 2), ssim: round(ssim(base, g).mean, 4) };
    };
    const matched = (make) => tune(target, (k) => ({ g: make(k), error: mse(base, make(k)) })).g;
    const list = [
      ["base", "정상", base],
      ["chair", "의자가 문 앞으로 옮겨짐", real],
      ["bright", "전체를 고르게 밝게", matched((k) => add(base, (v) => v + k))],
      ["noise", "모든 화소에 잡음", matched((k) => add(base, (v, i) => v + k * normal[i]))],
      ["blur", "흐리게", matched((k) => blur(base, 0.05 + k / 4))],
    ];
    // 글에 싣는 그림. 잰 것과 같은 값을 그대로 저장한다.
    const folder = new URL("../../public/articles/image-difference/", import.meta.url).pathname;
    mkdirSync(folder, { recursive: true });
    for (const [key, , g] of list) await sharp(Buffer.from(Uint8Array.from(g.data, Math.round)), { raw: { width: W, height: H, channels: 1 } }).webp({ quality: 80 }).toFile(`${folder}${key}.webp`);
    return list.slice(1).map(([key, name, g]) => ({ key, ...row(name, g) }));
  },
  /** 모든 이상현상의 크기를 세 가지 자로 잰다. */
  async sizes() {
    const rows = [];
    for (const p of PATCHES) {
      const a = await scene(p.room);
      const b = await scene(p.room, p.frame);
      const error = mse(a, b);
      const changed = difference(a, b, 12).data.reduce((s, v) => s + v, 0) / (W * H);
      rows.push({ id: `${p.room}/${p.frame}`, name: p.name, kind: p.kind, changed: round(changed * 100, 3), mse: round(error, 2), psnr: round(psnr(error), 1), ssim: round(ssim(a, b).mean, 4) });
    }
    rows.sort((x, y) => x.mse - y.mse);
    const order = (key, sign) => new Map([...rows].sort((x, y) => sign * (x[key] - y[key])).map((r, i) => [r.id, i]));
    const spearman = (p, q) => {
      const n = rows.length;
      return round(1 - (6 * rows.reduce((s, r) => s + (p.get(r.id) - q.get(r.id)) ** 2, 0)) / (n * (n * n - 1)), 3);
    };
    const byMse = order("mse", 1);
    return { count: rows.length, median: { changed: quantile(rows.map((r) => r.changed), 0.5), mse: quantile(rows.map((r) => r.mse), 0.5) }, under1percent: rows.filter((r) => r.changed < 1).length, rankMseSsim: spearman(byMse, order("ssim", -1)), rankMseChanged: spearman(byMse, order("changed", 1)), rows };
  },
  /** 잡음 낀 두 장을 견줄 때 단계마다 얼마나 찾고 얼마나 헛짚는지. */
  async detect() {
    const random = createRandom(11);
    const sigma = 6;
    const methods = {
      "문턱만": { sigma: 0, open: 0, close: 0, least: 1 },
      "흐린 뒤 문턱": { sigma: 1.6, open: 0, close: 0, least: 1 },
      "문턱과 열기·닫기": { sigma: 0, open: 1, close: 2, least: 1 },
      "흐리고 열고 닫고 작은 덩어리 버리기": { sigma: 1.6, open: 1, close: 2, least: 24 },
    };
    const cases = [];
    for (const p of PATCHES) {
      const a = await scene(p.room);
      const b = await scene(p.room, p.frame);
      // 잡음 없는 두 장의 차이를 정답으로 삼는다. 가장자리의 한두 화소는 틀렸다고 하지 않는다.
      const truth = clean(difference(blur(a, 1), blur(b, 1), 5), 0, 1);
      cases.push({ id: `${p.room}/${p.frame}`, truth, wide: dilate(dilate(truth)), a: grain(a, sigma, random), b: grain(b, sigma, random), same: grain(a, sigma, random) });
    }
    const out = [];
    for (const [name, m] of Object.entries(methods)) {
      const ready = (g) => (m.sigma ? blur(g, m.sigma) : g);
      const pairs = cases.map((c) => [ready(c.a), ready(c.b), ready(c.same), c]);
      for (const threshold of [6, 10, 14, 20, 28, 40]) {
        let hit = 0;
        let alarm = 0;
        const blobs = [];
        const missed = [];
        const precision = [];
        const recall = [];
        for (const [a, b, same, c] of pairs) {
          const mask = clean(difference(a, b, threshold), m.open, m.close);
          const kept = new Uint8Array(W * H);
          for (const blob of components(mask, m.least)) for (let y = blob.y; y < blob.y + blob.height; y++) for (let x = blob.x; x < blob.x + blob.width; x++) kept[y * W + x] |= mask.data[y * W + x];
          let [on, right, real, got] = [0, 0, 0, 0];
          for (let i = 0; i < kept.length; i++) {
            on += kept[i];
            right += kept[i] & c.wide.data[i];
            real += c.truth.data[i];
            got += c.truth.data[i] & kept[i];
          }
          const p = on ? right / on : 0;
          precision.push(p);
          recall.push(got / real);
          // 가리킨 곳의 절반 이상이 맞으면 찾은 것으로 친다.
          if (on >= 4 && p >= 0.5) hit++;
          else missed.push(c.id);
          const wrong = components(clean(difference(a, same, threshold), m.open, m.close), m.least);
          blobs.push(wrong.length);
          if (wrong.length) alarm++;
        }
        out.push({ name, threshold, found: round((hit / cases.length) * 100, 1), precision: round(mean(precision) * 100, 1), recall: round(mean(recall) * 100, 1), falseScenes: round((alarm / cases.length) * 100, 1), falseBlobs: round(mean(blobs), 1), missed: missed.length <= 12 ? missed : missed.length });
      }
    }
    return { sigma, scenes: cases.length, rows: out };
  },
  /** 카메라가 한 화소 흔들리거나 형광등이 떨리면. */
  async nuisance() {
    const rooms = ["lobby", "hallway", "office", "cafeteria", "parking", "laboratory", "storage", "entrance"];
    const rows = [];
    for (const room of rooms) {
      const a = await scene(room);
      const changed = (b) => round((difference(a, b, 12).data.reduce((s, v) => s + v, 0) / (W * H)) * 100, 2);
      const moved = shift(a, 1, 0);
      let best = { error: Infinity };
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const error = mse(a, shift(moved, dx, dy));
        if (error < best.error) best = { error, dx, dy };
      }
      const row = { room, shift1px: { changed: changed(moved), mse: round(mse(a, moved), 2) }, aligned: { dx: best.dx, dy: best.dy, mse: round(best.error, 2) } };
      if (SCENES[room].patches.flicker) {
        const b = await scene(room, "flicker");
        const gain = mean(a.data) / mean(b.data);
        const level = add(b, (v) => v * gain);
        row.flicker = { changed: changed(b), mse: round(mse(a, b), 2), changedAfterGain: changed(level), mseAfterGain: round(mse(a, level), 2) };
      }
      rows.push(row);
    }
    return rows;
  },
  /** 640×360 한 쌍에 드는 시간. */
  async cost() {
    const a = await scene("lobby");
    const b = await scene("lobby", "chair-door");
    const time = (f) => {
      for (let i = 0; i < 20; i++) f();
      const list = [];
      for (let i = 0; i < 60; i++) {
        const t = performance.now();
        f();
        list.push(performance.now() - t);
      }
      return round(quantile(list, 0.5), 2);
    };
    const mask = difference(a, b, 12);
    return { cpu: cpus()[0].model, node: process.version, ms: { mse: time(() => mse(a, b)), ssim: time(() => ssim(a, b)), blur: time(() => blur(a, 1.6)), difference: time(() => difference(a, b, 12)), clean: time(() => clean(mask, 1, 2)), components: time(() => components(mask)) } };
  },
  /** 조각으로 나누어 담으면 얼마나 줄어드는지, 잡음이 압축을 얼마나 어렵게 하는지. */
  async bytes() {
    let whole = 0;
    let patches = 0;
    let bases = 0;
    let n = 0;
    for (const [room, s] of Object.entries(SCENES)) {
      bases += s.bytes;
      for (const p of Object.values(s.patches)) {
        patches += p.bytes;
        n++;
      }
      for (const key of Object.keys(s.patches)) {
        const [x, y] = s.patches[key].box;
        const base = sharp(`${ROOT}${room}/base.webp`);
        const { width, height } = await base.metadata();
        const top = await sharp(`${ROOT}${room}/${key}.webp`).toBuffer();
        const m = await sharp(top).metadata();
        const flat = await base.composite([{ input: top, left: Math.min(Math.round(x * width), width - m.width), top: Math.min(Math.round(y * height), height - m.height) }]).png().toBuffer();
        whole += (await sharp(flat).webp({ quality: 84, effort: 6 }).toBuffer()).length;
      }
    }
    const random = createRandom(5);
    const { data, info } = await sharp(`${ROOT}hallway/base.webp`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const noisy = [0, 2, 4, 8, 12].map(async (sigma) => {
      const dirty = Buffer.from(data.map((v) => Math.min(255, Math.max(0, v + sigma * random.gauss()))));
      return { sigma, kb: round((await sharp(dirty, { raw: info }).webp({ quality: 84 }).toBuffer()).length / 1024, 1) };
    });
    return { frames: n, basesKB: round(bases / 1024, 0), patchesKB: round(patches / 1024, 0), wholeKB: round(whole / 1024, 0), noise: await Promise.all(noisy) };
  },
};

const wanted = process.argv.slice(2);
mkdirSync(new URL("./results/", import.meta.url), { recursive: true });
for (const [name, run] of Object.entries(experiments)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const result = await run();
  writeFileSync(new URL(`./results/${name}.json`, import.meta.url), `${JSON.stringify(result, null, 1)}\n`);
  console.log(name, JSON.stringify(result.rows ? { ...result, rows: `${result.rows.length}줄` } : result));
}
