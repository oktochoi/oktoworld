import assert from "node:assert/strict";
import { test } from "node:test";
import { createMotionAnalyzer, exposureRatio } from "../engines/vision/motion.ts";
import { createMotionCalibration } from "../engines/vision/motion-calibration.ts";
import { eigenvalues, lucasKanade } from "../engines/vision/optical-flow.ts";
import {
  SUSPICION_MS,
  accumulate,
  effort,
  makeProfile,
  stillness,
} from "../engines/vision/motion-profile.ts";
import { mad, median, percentile, standardDeviation } from "../engines/vision/robust.ts";

const W = 96;
const H = 72;
const ALL = { x: 0, y: 0, width: 1, height: 1 };

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 무늬가 있는 배경 위에 밝은 사각형. shift만큼 오른쪽에 놓고 gain배로 밝게 찍는다. */
function picture({ shift = 0, gain = 1, noise = 0, seed = 1, at = 30 } = {}) {
  const next = random(seed);
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const inside = x >= at + shift && x < at + 24 + shift && y >= 20 && y < 60;
      const texture = 70 + 25 * Math.sin(x * 0.5) + 20 * Math.cos(y * 0.4);
      const sigma = noise * (next() + next() + next() + next() - 2) * 1.73;
      const value = (inside ? 170 + 12 * Math.sin((x - shift) * 0.9) : texture) * gain + sigma;
      const i = (y * W + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = value;
      data[i + 3] = 255;
    }
  }
  return data;
}

const feed = (frames, options, region = ALL) => {
  const analyzer = createMotionAnalyzer({ width: W, height: H, ...options });
  let last = null;
  frames.forEach((frame, i) => (last = analyzer.push(frame, i * 100, region)));
  return last;
};

test("첫 장면은 비교할 것이 없고, 같은 장면은 움직임이 0이다", () => {
  assert.equal(feed([picture()]), null);
  assert.equal(feed([picture(), picture()]).ratio, 0);
});

test("움직이면 비율이 커지고, 많이 움직일수록 더 크다", () => {
  const small = feed([picture(), picture({ shift: 2 })]).ratio;
  const large = feed([picture(), picture({ shift: 8 })]).ratio;
  assert.ok(small > 0.01, `${small}`);
  assert.ok(large > small * 1.5, `${large} ${small}`);
});

test("센서 노이즈는 움직임으로 세지 않는다", () => {
  const frames = Array.from({ length: 12 }, (_, i) => picture({ noise: 6, seed: i + 1 }));
  assert.ok(feed(frames).ratio < 0.002);
  const raw = feed(frames, { blur: false, minNeighbours: 1 }).ratio;
  assert.ok(raw > 0.05, `흐리지 않으면 노이즈가 그대로 남는다: ${raw}`);
});

test("자동 노출로 화면 전체가 밝아져도 움직임으로 세지 않는다", () => {
  const frames = [picture(), picture({ gain: 1.18 })];
  assert.ok(feed(frames).ratio < 0.01);
  assert.ok(feed(frames, { compensateExposure: false }).ratio > 0.2);
  assert.ok(Math.abs(feed(frames).exposure - 1.18) < 0.03);
});

test("노출 보정은 화면 일부가 움직여도 흔들리지 않는다", () => {
  const before = Float32Array.from({ length: 1000 }, (_, i) => 60 + (i % 90));
  const after = before.map((value, i) => (i < 300 ? 200 : value * 1.1));
  assert.ok(Math.abs(exposureRatio(after, before) - 1.1) < 0.02);
});

test("사용자 영역 밖의 움직임은 따로 센다", () => {
  const region = { x: 0.6, y: 0, width: 0.4, height: 1 };
  const reading = feed([picture({ at: 10 }), picture({ at: 10, shift: 6 })], {}, region);
  assert.equal(reading.ratio, 0);
  assert.ok(reading.outside > 0.02);
});

test("카메라가 15장이든 60장이든 같은 움직임은 비슷하게 잰다", () => {
  const measure = (fps) => {
    const analyzer = createMotionAnalyzer({ width: W, height: H });
    let last;
    for (let i = 0; i <= fps; i++) {
      last = analyzer.push(picture({ shift: Math.round((i / fps) * 30) - 15 }), (i * 1000) / fps, ALL);
    }
    return last.ratio;
  };
  const [slow, fast] = [measure(15), measure(60)];
  assert.ok(Math.abs(slow - fast) / fast < 0.5, `${slow} ${fast}`);
});

test("오래 멈췄다 돌아오면 옛날 장면과 비교하지 않는다", () => {
  const analyzer = createMotionAnalyzer({ width: W, height: H });
  analyzer.push(picture(), 0, ALL);
  assert.equal(analyzer.push(picture({ shift: 9 }), 5000, ALL), null);
});

test("카메라를 가리면 대비가 0에 가까워진다", () => {
  const black = new Uint8ClampedArray(W * H * 4).fill(3);
  assert.ok(feed([black, black]).contrast < 1);
  assert.ok(feed([picture(), picture()]).contrast > 15);
});

test("중앙값과 MAD는 튀는 값 하나에 흔들리지 않는다", () => {
  const calm = [1, 2, 3, 2, 1, 2, 3, 2, 2];
  const jerk = [...calm, 100];
  assert.equal(median(calm), median(jerk));
  assert.ok(mad(jerk) <= 1);
  assert.ok(standardDeviation(jerk) > 20);
  assert.equal(percentile([0, 10], 0.25), 2.5);
});

test("개인 기준은 재는 도중 움찔해도 거의 같다", () => {
  const next = random(3);
  const still = Array.from({ length: 60 }, () => 0.004 + next() * 0.006);
  const moving = Array.from({ length: 50 }, () => 0.1 + next() * 0.2);
  const clean = makeProfile(still, moving).profile;
  const twitch = makeProfile([...still.slice(12), ...Array(12).fill(0.3)], moving).profile;
  assert.ok(clean && twitch);
  assert.ok(Math.abs(clean.freezeAt - twitch.freezeAt) / clean.freezeAt < 0.2);
  assert.ok(clean.fullAt > clean.freezeAt * 2);
});

test("잴 수 없는 상황은 기준을 만들지 않고 이유를 알린다", () => {
  assert.deepEqual(makeProfile(Array(50).fill(0.2), Array(50).fill(0.5)), { problem: "noisy" });
  assert.deepEqual(makeProfile(Array(50).fill(0.005), Array(50).fill(0.01)), { problem: "weak" });
});

test("아무리 크게 움직여도 나아가는 힘은 1을 넘지 않는다", () => {
  const profile = { noise: 0.002, freezeAt: 0.02, fullAt: 0.1 };
  assert.equal(effort(0.9, profile), 1);
  assert.equal(effort(0.001, profile), 0);
  assert.equal(stillness(0.04, profile), 2);
});

test("한 장면만 튀면 들키지 않고, 이어서 움직이면 들킨다", () => {
  let suspicion = accumulate(0, 8, 33);
  assert.ok(suspicion > 0 && suspicion < 0.3);
  for (let i = 0; i < 10; i++) suspicion = accumulate(suspicion, 0.4, 33);
  assert.equal(suspicion, 0);
  let elapsed = 0;
  while (suspicion < 1) {
    suspicion = accumulate(suspicion, 1.5, 33);
    elapsed += 33;
  }
  assert.ok(elapsed >= SUSPICION_MS * 0.8 && elapsed < SUSPICION_MS * 1.6, `${elapsed}`);
});

test("의심은 프레임 간격이 달라도 같은 시간에 찬다", () => {
  const time = (dt) => {
    let suspicion = 0;
    let elapsed = 0;
    while (suspicion < 1) {
      suspicion = accumulate(suspicion, 1.6, dt);
      elapsed += dt;
    }
    return elapsed;
  };
  assert.ok(Math.abs(time(16) - time(50)) <= 50);
});

const smooth = (dx, dy) =>
  Float32Array.from({ length: W * H }, (_, i) => {
    const x = (i % W) - dx;
    const y = Math.floor(i / W) - dy;
    return 128 + 40 * Math.sin(x * 0.21) * Math.cos(y * 0.17) + 30 * Math.sin(x * 0.11 + y * 0.23);
  });

test("Optical Flow는 옮긴 방향과 거리를 되찾는다", () => {
  for (const [dx, dy] of [[1.5, -0.8], [5, 3], [0, 0]]) {
    const [{ u, v }] = lucasKanade(smooth(0, 0), smooth(dx, dy), W, H, [{ x: 48, y: 36 }]);
    assert.ok(Math.hypot(u - dx, v - dy) < 0.25, `${u} ${v} / ${dx} ${dy}`);
  }
});

test("한 방향 줄무늬는 작은 고윳값이 0이라 믿을 수 없다고 나온다", () => {
  const stripes = Float32Array.from({ length: W * H }, (_, i) => 128 + 60 * Math.sin((i % W) * 0.4));
  const [{ confidence }] = lucasKanade(stripes, stripes, W, H, [{ x: 48, y: 36 }]);
  assert.ok(confidence < 1e-3);
  assert.deepEqual(eigenvalues(3, 0, 1), [3, 1]);
});

const calibrate = (feedStep, limit = 20000) => {
  const calibration = createMotionCalibration();
  for (let t = 0; t < limit && calibration.step !== "done"; t += 33) {
    const [ratio, usable] = feedStep(calibration, t);
    calibration.push(33, ratio, usable);
  }
  return calibration;
};

test("자리, 정지, 움직임 순서로 재고 개인 기준을 만든다", () => {
  const calibration = calibrate(({ step }) => [step === "moving" ? 0.12 : 0.003, true]);
  assert.equal(calibration.step, "done");
  assert.ok(calibration.profile.freezeAt >= 0.015 && calibration.profile.fullAt > 0.1);
});

test("재는 도중 화면을 벗어나면 처음부터 다시 잰다", () => {
  let left = false;
  const seen = [];
  calibrate((calibration) => {
    if (seen.at(-1) !== calibration.step) seen.push(calibration.step);
    if (calibration.step === "still" && calibration.progress > 0.5 && !left) {
      left = true;
      return [0, false];
    }
    return [calibration.step === "moving" ? 0.1 : 0.002, true];
  });
  assert.deepEqual(seen, ["position", "still", "position", "still", "moving"]);
});

test("가만히 있지 못하면 이유를 남기고 다시 잰다", () => {
  const calibration = calibrate(() => [0.2, true], 9000);
  assert.equal(calibration.profile, null);
  assert.equal(calibration.problem, "noisy");
});
