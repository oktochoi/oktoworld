/**
 * 움직임 판정 실험. 글 '가만히 있는데 왜 움직였다고 할까?'의 표를 다시 만든다.
 * 사용: node scripts/motion-lab/experiment.mjs <extract.py의 출력 폴더>
 *
 * 정답(clips.json의 still·moving)은 알고리즘 값을 보지 않고 프레임을 눈으로 보고 적었다.
 * 자세를 유지하거나 몸이 가라앉는 애매한 프레임은 어느 쪽에도 넣지 않아 채점하지 않는다.
 */
import { readFileSync } from "node:fs";
import { createMotionAnalyzer } from "../../engines/vision/motion.ts";
import { accumulate, freezeThreshold } from "../../engines/vision/motion-profile.ts";
import { mad, mean, median, percentile, standardDeviation } from "../../engines/vision/robust.ts";

const folder = process.argv[2];
const clips = JSON.parse(readFileSync(new URL("./clips.json", import.meta.url)));
const index = JSON.parse(readFileSync(`${folder}/index.json`));
const W = 96;
const H = 72;
const SIZE = W * H * 4;
const REGION = { x: 0.1, y: 0.05, width: 0.8, height: 0.95 };
/** 처음 이만큼을 '가만히 있기'로 보고 기준을 정한 뒤, 나머지로 채점한다. */
const CALIBRATION = [3, 17];

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gaussian = (next) =>
  Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());

/** 원본에 조건을 더한다. 노이즈와 밝기 변화는 계산으로 만든 것이다. */
const CONDITIONS = {
  원본: null,
  "노이즈 σ=6": { sigma: 6 },
  "노이즈 σ=12": { sigma: 12 },
  "밝기 출렁임 ±12%": { sigma: 2, drift: 0.12 },
};
function distort(frame, condition, i, next) {
  if (!condition) return frame;
  const gain = 1 + (condition.drift ?? 0) * Math.sin(i * 0.45);
  const output = new Uint8ClampedArray(SIZE);
  for (let j = 0; j < SIZE; j += 4) {
    const noise = gaussian(next) * condition.sigma;
    for (let c = 0; c < 3; c++) output[j + c] = frame[j + c] * gain + noise;
  }
  return output;
}

const PIPELINES = {
  "차이만": { blur: false, compensateExposure: false, minNeighbours: 1 },
  "+ 흐리게": { compensateExposure: false, minNeighbours: 1 },
  "+ 외톨이 제거": { compensateExposure: false },
  "+ 노출 보정(게임)": {},
};

function series(clip, condition, options) {
  const { fps, frames } = index.find(({ id }) => id === clip.id);
  const raw = readFileSync(`${folder}/${clip.id}.raw`);
  const analyzer = createMotionAnalyzer({ width: W, height: H, ...options });
  const next = random(7);
  const values = [];
  for (let i = 0; i < frames; i++) {
    const frame = distort(raw.subarray(i * SIZE, (i + 1) * SIZE), condition, i, next);
    values.push(analyzer.push(frame, (i * 1000) / fps, REGION)?.ratio ?? 0);
  }
  return { values, dt: 1000 / fps };
}
const inside = (ranges, i) => ranges.some(([a, b]) => i >= a && i <= b);
const labelled = (clip, count) =>
  Array.from({ length: count }, (_, i) =>
    i <= CALIBRATION[1] ? null : inside(clip.moving, i) ? 1 : inside(clip.still, i) ? 0 : null,
  );

const RULES = {
  "고정 0.005": () => 0.005,
  "고정 0.02": () => 0.02,
  "고정 0.08": () => 0.08,
  "평균 + 3σ": (still) => mean(still) + 3 * standardDeviation(still),
  "중앙값 + 6·MAD": (still) => median(still) + 6 * 1.4826 * mad(still),
  // 처음에 만들었다가 버린 기준. 90번째 백분위수가 움찔한 값에 끌려간다.
  "처음 만든 기준": (still) =>
    Math.max(0.012, median(still) + 6 * 1.4826 * mad(still), percentile(still, 0.9) * 1.6),
  "게임의 기준": freezeThreshold,
};
const score = ({ tp, fp, fn, tn }) => {
  const precision = tp / (tp + fp || 1);
  const recall = tp / (tp + fn || 1);
  return { tp, fp, fn, tn, precision, recall, f1: (2 * precision * recall) / (precision + recall || 1) };
};
const percent = (value) => `${(value * 100).toFixed(1)}%`;

const report = { pipeline: {}, rules: {}, twitch: {}, temporal: {}, gap: {}, pixel: {} };

console.log("\n[1] 처리 단계별: 멈춘 구간의 평균 비율 / 움직이는 구간의 평균 비율");
for (const [name, options] of Object.entries(PIPELINES)) {
  report.pipeline[name] = {};
  for (const [label, condition] of Object.entries(CONDITIONS)) {
    const still = [];
    const moving = [];
    for (const clip of clips) {
      const { values } = series(clip, condition, options);
      labelled(clip, values.length).forEach((truth, i) => {
        if (truth !== null) (truth ? moving : still).push(values[i]);
      });
    }
    report.pipeline[name][label] = [mean(still), mean(moving)];
  }
  console.log(name, Object.entries(report.pipeline[name]).map(([k, [a, b]]) => `${k} ${percent(a)}/${percent(b)}`).join("  "));
}

console.log("\n[2] 기준을 정하는 방법별: 프레임 하나씩 채점");
for (const [name, rule] of Object.entries(RULES)) {
  report.rules[name] = {};
  for (const [label, condition] of Object.entries(CONDITIONS)) {
    const count = { tp: 0, fp: 0, fn: 0, tn: 0 };
    for (const clip of clips) {
      const { values } = series(clip, condition, {});
      const threshold = rule(values.slice(CALIBRATION[0], CALIBRATION[1] + 1));
      labelled(clip, values.length).forEach((truth, i) => {
        if (truth === null) return;
        const guess = values[i] > threshold;
        count[truth ? (guess ? "tp" : "fn") : guess ? "fp" : "tn"]++;
      });
    }
    report.rules[name][label] = score(count);
  }
  console.log(name, Object.entries(report.rules[name]).map(([k, s]) => `${k} P${percent(s.precision)} R${percent(s.recall)} F1 ${percent(s.f1)} (fp ${s.fp} fn ${s.fn})`).join("  "));
}

console.log("\n[3] 기준을 재는 동안 한 번 움찔했다면: 기준값이 몇 배가 되는가");
for (const [name, rule] of Object.entries(RULES).slice(3)) {
  const growth = clips.map((clip) => {
    const { values } = series(clip, CONDITIONS["노이즈 σ=12"], {});
    const still = values.slice(CALIBRATION[0], CALIBRATION[1] + 1);
    // 실제로 움직인 구간의 값 두 개를 섞는다.
    const twitch = [...still.slice(2), ...values.slice(clip.moving[0][0] + 8, clip.moving[0][0] + 10)];
    return rule(twitch) / rule(still);
  });
  report.twitch[name] = median(growth);
  console.log(name, `${median(growth).toFixed(1)}배`, growth.map((v) => v.toFixed(1)).join(" "));
}

console.log("\n[4] 시간으로 거르기: 멈춘 구간에서 들켰다고 한 횟수 / 움직임을 알아채기까지 걸린 시간");
const FILTERS = {
  "한 장마다": () => (level) => level > 1,
  "이동 평균 5장": () => {
    const recent = [];
    return (level) => {
      recent.push(level);
      if (recent.length > 5) recent.shift();
      return mean(recent) > 1;
    };
  },
  "지수 이동 평균": () => {
    let value = 0;
    return (level) => (value += 0.25 * (level - value)) > 1;
  },
  "의심 쌓기(게임)": () => {
    let suspicion = 0;
    return (level, dt) => (suspicion = accumulate(suspicion, level, dt)) >= 1;
  },
};
/** 인식이 한 장만 튀는 일을 흉내 낸다. 멈춘 구간 12장마다 한 번 기준의 네 배가 된다. */
const SPIKE = 4;
for (const [name, make] of Object.entries(FILTERS)) {
  let alarms = 0;
  let spikes = 0;
  const delays = [];
  for (const clip of clips) {
    const { values, dt } = series(clip, CONDITIONS["노이즈 σ=6"], {});
    const threshold = RULES["게임의 기준"](values.slice(CALIBRATION[0], CALIBRATION[1] + 1));
    for (const [a, b] of clip.still) {
      const test = make();
      let on = false;
      for (let i = Math.max(a, 3); i <= b; i++) {
        const spike = (i - a) % 12 === 11;
        spikes += spike;
        const now = test(spike ? SPIKE : values[i] / threshold, dt);
        if (now && !on) alarms++;
        on = now;
      }
    }
    const test = make();
    const [a, b] = clip.moving[0];
    for (let i = a; i <= b; i++) {
      if (test(values[i] / threshold, dt)) {
        delays.push((i - a + 1) * dt);
        break;
      }
    }
  }
  report.temporal[name] = { spikes, alarms, delay: median(delays), caught: delays.length };
  console.log(name, `튐 ${spikes}번 중 오탐 ${alarms}번, 알아챈 시간 중앙값 ${median(delays).toFixed(0)}ms, 알아챈 영상 ${delays.length}/${clips.length}`);
}
/** 멈춘 구간과 움직이는 구간의 평균 비율. 둘이 멀수록 기준을 정하기 쉽다. */
function separation(options, condition = CONDITIONS["노이즈 σ=6"]) {
  const still = [];
  const moving = [];
  for (const clip of clips) {
    const { values } = series(clip, condition, options);
    labelled(clip, values.length).forEach((truth, i) => {
      if (truth !== null) (truth ? moving : still).push(values[i]);
    });
  }
  return [mean(still), mean(moving)];
}
console.log("\n[5] 얼마나 지난 장면과 비교할까(노이즈 σ=6): 멈춤 / 움직임 / 배수");
for (const gapMs of [40, 80, 120, 200, 320]) {
  const [a, b] = (report.gap[gapMs] = separation({ gapMs }));
  console.log(`${gapMs}ms`, percent(a), percent(b), (b / a).toFixed(1));
}
console.log("\n[6] 픽셀 문턱값(노이즈 σ=6): 멈춤 / 움직임 / 배수");
for (const pixelThreshold of [3, 6, 12, 20, 40]) {
  const [a, b] = (report.pixel[pixelThreshold] = separation({ pixelThreshold }));
  console.log(pixelThreshold, percent(a), percent(b), (b / a).toFixed(1));
}
if (process.argv[3]) (await import("node:fs")).writeFileSync(process.argv[3], JSON.stringify(report, null, 1));
