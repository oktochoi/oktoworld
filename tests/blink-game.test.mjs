import assert from "node:assert/strict";
import { describe, it } from "node:test";

const { createBlinkDetector, createCalibration } = await import(
  "../engines/vision/blink.ts"
);
const {
  BELL_MS,
  DAWN_MS,
  MAX_DISTANCE,
  WARNING_MS,
  createBlinkGame,
  nightPlan,
} = await import("../features/games/dont-blink/controller.ts");
const { DRY_MS, createKeyEyes } = await import(
  "../features/games/dont-blink/key-eyes.ts"
);

/** random을 고정하면 속임수 여부와 간격을 마음대로 고를 수 있다. */
function setup({ random = () => 0.99 } = {}) {
  const events = [];
  let state;
  const game = createBlinkGame({
    random,
    render: (next) => (state = next),
    emit: (event) => events.push(event),
  });
  const run = (ms, closed = false, faceVisible = true) => {
    for (let t = 0; t < ms; t += 10) game.update(10, { closed, faceVisible });
  };
  const until = (check, closed = false) => {
    for (let t = 0; t < 120000 && !check(); t += 10) {
      game.update(10, { closed: typeof closed === "function" ? closed() : closed, faceVisible: true });
    }
    assert.ok(check(), `도달하지 못함: ${state.phase}`);
  };
  /** 규칙대로만 움직여 다음 밤까지 간다. */
  const survive = () => {
    const night = state.night;
    until(() => state.night > night, () => state.phase === "hide" || state.phase === "warning");
  };
  return { game, events, run, until, survive, state: () => state };
}

describe("깜빡이면 온다 규칙", () => {
  it("귀신이 눈을 뜨고 있을 때 깜빡이면 한 걸음 다가온다", () => {
    const t = setup();
    t.game.start();
    t.run(500);
    t.run(150, true);
    t.run(300);
    assert.equal(t.state().distance, MAX_DISTANCE - 1);
    assert.deepEqual(t.events, ["night", "step"]);
  });

  it("귀신과 함께 깜빡이면 안전하고, 조금 이르거나 늦어도 봐준다", () => {
    for (const eyes of ["drooping", "closed"]) {
      const t = setup();
      t.game.start();
      t.until(() => t.state().ghostEyes === eyes);
      t.run(150, true);
      t.until(() => t.state().ghostEyes === "open");
      assert.equal(t.state().distance, MAX_DISTANCE, eyes);
      assert.equal(t.state().safeBlinks, 1, eyes);
    }
    const late = setup();
    late.game.start();
    late.until(() => late.state().ghostEyes === "closed");
    late.until(() => late.state().ghostEyes === "open");
    late.run(200);
    late.run(150, true);
    assert.equal(late.state().safeBlinks, 1);
    assert.equal(late.state().hits, 0);
  });

  it("감는 척에 속으면 다가온다", () => {
    let fake = false;
    const t = setup({ random: () => (fake ? 0 : 0.99) });
    t.game.start();
    t.survive();
    t.survive();
    assert.equal(t.state().night, 3);
    fake = true;
    t.until(() => t.state().ghostEyes === "drooping");
    const { distance } = t.state();
    t.run(100, true);
    t.until(() => t.state().ghostEyes === "open");
    assert.equal(t.state().distance, distance - 1);
  });

  it("눈을 계속 감고 있으면 계속 다가와 잡힌다", () => {
    const t = setup();
    t.game.start();
    t.run(100);
    t.until(() => t.state().phase === "caught", true);
    assert.equal(t.state().distance, 0);
    assert.equal(t.events.at(-1), "caught");
    t.run(1000, true);
    assert.equal(t.events.filter((e) => e === "caught").length, 1);
  });

  it("붉은 불에는 눈을 감아야 하고 뜨면 다가온다", () => {
    const t = setup();
    t.game.start();
    t.until(() => t.state().phase === "warning");
    t.until(() => t.state().phase === "hide", true);
    t.run(500, true);
    assert.equal(t.state().distance, MAX_DISTANCE);
    t.run(200);
    t.run(200, true);
    assert.equal(t.state().distance, MAX_DISTANCE, "잠깐 튄 값은 봐준다");
    t.run(400);
    assert.equal(t.state().distance, MAX_DISTANCE - 1);
    t.until(() => t.state().phase === "bell", true);
    assert.equal(t.events.at(-1), "bell");
  });

  it("종이 울린 뒤에는 천천히 떠도 되고, 밤을 넘기면 물러난다", () => {
    const t = setup();
    t.game.start();
    t.run(100);
    t.run(100, true);
    assert.equal(t.state().distance, MAX_DISTANCE - 1);
    t.until(() => t.state().phase === "bell", () => t.state().phase !== "stare");
    t.run(BELL_MS / 2, true);
    t.until(() => t.state().phase === "dawn");
    assert.equal(t.state().distance, MAX_DISTANCE);
    assert.equal(t.state().score, 1);
    t.run(DAWN_MS + 20);
    assert.equal(t.state().night, 2);
    assert.equal(t.state().phase, "stare");
  });

  it("얼굴이 안 보이거나 화면을 벗어나면 멈추고, 이어서 할 수 있다", () => {
    const t = setup();
    t.game.start();
    t.run(600, false, false);
    assert.equal(t.state().phase, "stare", "잠깐은 기다린다");
    t.run(800, false, false);
    assert.equal(t.state().pausedBy, "face");
    t.game.resume();
    assert.equal(t.state().phase, "stare");
    t.game.interrupt();
    const { survivedMs } = t.state();
    t.run(5000, true);
    assert.equal(t.state().survivedMs, survivedMs);
    assert.equal(t.state().distance, MAX_DISTANCE);
  });

  it("끝이 없고, 밤이 깊을수록 어려워진다", () => {
    const t = setup();
    t.game.start();
    for (let i = 0; i < 40; i++) t.survive();
    assert.equal(t.state().night, 41);
    for (let night = 2; night <= 60; night++) {
      const [before, now] = [nightPlan(night - 1), nightPlan(night)];
      assert.ok(now.windowMs < before.windowMs);
      assert.ok(now.stareMs > before.stareMs);
      assert.ok(now.fakeChance >= before.fakeChance && now.fakeChance < 0.6);
    }
    assert.ok(WARNING_MS >= 1000, "눈을 감을 시간은 줄이지 않는다");
  });
});

describe("카메라 없이 하는 눈", () => {
  it("오래 뜨고 있으면 저절로 감기고, 깜빡이면 촉촉해진다", () => {
    const eyes = createKeyEyes();
    for (let t = 0; t < DRY_MS - 50; t += 10) assert.equal(eyes.update(10, false), false);
    assert.ok(eyes.dryness > 0.95);
    eyes.update(10, true);
    for (let t = 0; t < 150; t += 10) eyes.update(10, false);
    assert.ok(eyes.dryness < 0.1);
    let forced = false;
    for (let t = 0; t <= DRY_MS + 100; t += 10) forced ||= eyes.update(10, false);
    assert.ok(forced);
  });

  it("아주 짧게 눌러도 깜빡임으로 친다", () => {
    const eyes = createKeyEyes();
    eyes.update(16, true);
    assert.equal(eyes.update(16, false), true);
    for (let t = 0; t < 200; t += 16) eyes.update(16, false);
    assert.equal(eyes.update(16, false), false);
  });
});

describe("깜빡임 판정", () => {
  it("사람마다 다른 범위에 맞춘다", () => {
    const calibration = createCalibration();
    // 눈이 작거나 카메라가 아래에 있으면 떠도 점수가 높다.
    for (let i = 0; i < 40; i++) calibration.push(i === 20 ? 0.7 : 0.3, 33);
    assert.equal(calibration.step, "close");
    for (const value of [0.4, 0.62, 0.7, 0.5, 0.32]) calibration.push(value, 33);
    assert.equal(calibration.step, "done");
    assert.deepEqual(calibration.profile, { open: 0.3, closed: 0.7 });
  });

  it("조금 찡그린 것으로는 맞추기를 끝내지 않는다", () => {
    const calibration = createCalibration();
    for (let i = 0; i < 40; i++) calibration.push(0.1, 33);
    for (const value of [0.2, 0.22, 0.1]) calibration.push(value, 33);
    assert.equal(calibration.step, "close");
  });

  it("기준 근처에서 흔들려도 한 번으로 센다", () => {
    const detector = createBlinkDetector({ open: 0.1, closed: 0.8 });
    let blinks = 0;
    let previous = false;
    for (const value of [0.1, 0.3, 0.5, 0.45, 0.52, 0.44, 0.7, 0.5, 0.4, 0.2, 0.1]) {
      const closed = detector.update(value);
      if (closed && !previous) blinks++;
      previous = closed;
    }
    assert.equal(blinks, 1);
  });
});
