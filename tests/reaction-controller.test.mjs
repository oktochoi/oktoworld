import assert from "node:assert/strict";
import { beforeEach, describe, it, mock } from "node:test";
import {
  MAX_DELAY_MS,
  MIN_DELAY_MS,
  RESTART_GUARD_MS,
  createReactionController,
} from "../features/tests/reaction-time/controller.ts";

const FRAME_MS = 16;

function setup(random = 0) {
  let clock = 10_000;
  const states = [];
  const controller = createReactionController({
    now: () => clock,
    random: () => random,
    onNextFrame: (callback) => {
      const id = setTimeout(callback, FRAME_MS);
      return () => clearTimeout(id);
    },
    render: (state) => states.push(state),
  });
  return {
    controller,
    states,
    last: () => states.at(-1),
    advance: (ms) => {
      clock += ms;
      mock.timers.tick(ms);
    },
  };
}

describe("반응속도 상태 전이", () => {
  beforeEach(() => {
    mock.timers.reset();
    mock.timers.enable({ apis: ["setTimeout"] });
  });

  it("대기 → 신호 → 입력 순서로 시간을 잰다", () => {
    const t = setup();
    t.controller.press();
    assert.equal(t.last().phase, "waiting");
    t.advance(MIN_DELAY_MS);
    assert.equal(t.last().phase, "waiting", "프레임 전에는 신호가 없다");
    t.advance(FRAME_MS);
    assert.equal(t.last().phase, "signal");
    t.advance(231);
    t.controller.press();
    assert.deepEqual(t.last(), { phase: "result", ms: 231 });
  });

  it("무작위 값에 따라 대기 시간이 최대값까지 늘어난다", () => {
    const t = setup(1);
    t.controller.press();
    t.advance(MAX_DELAY_MS - 1);
    assert.equal(t.last().phase, "waiting");
    t.advance(1);
    t.advance(FRAME_MS);
    assert.equal(t.last().phase, "signal");
  });

  it("신호 전에 누르면 기록하지 않고 예약한 신호도 취소한다", () => {
    const t = setup();
    t.controller.press();
    t.advance(300);
    t.controller.press();
    assert.equal(t.last().phase, "early");
    t.advance(MAX_DELAY_MS * 2);
    assert.equal(t.last().phase, "early");
    assert.ok(!t.states.some(({ phase }) => phase === "result"));
  });

  it("타이머가 끝나고 프레임을 기다리는 사이에 눌러도 이른 입력이다", () => {
    const t = setup();
    t.controller.press();
    t.advance(MIN_DELAY_MS);
    t.controller.press();
    t.advance(1000);
    assert.equal(t.last().phase, "early");
  });

  it("결과 직후의 연타는 무시하고 잠시 뒤에는 다시 시작한다", () => {
    const t = setup();
    t.controller.press();
    t.advance(MIN_DELAY_MS);
    t.advance(FRAME_MS);
    t.advance(200);
    t.controller.press();
    t.advance(RESTART_GUARD_MS - 1);
    t.controller.press();
    assert.equal(t.last().phase, "result");
    t.advance(1);
    t.controller.press();
    assert.equal(t.last().phase, "waiting");
  });

  it("화면을 벗어나면 대기를 취소하고 멈췄다고 알린다", () => {
    const t = setup();
    t.controller.press();
    t.controller.interrupt();
    assert.deepEqual(t.last(), { phase: "idle", interrupted: true });
    t.advance(MAX_DELAY_MS * 2);
    assert.equal(t.last().phase, "idle");
  });

  it("결과를 보는 중에 화면을 벗어나면 결과를 유지한다", () => {
    const t = setup();
    t.controller.press();
    t.advance(MIN_DELAY_MS);
    t.advance(FRAME_MS);
    t.advance(200);
    t.controller.press();
    t.controller.interrupt();
    assert.equal(t.last().phase, "result");
  });
});
