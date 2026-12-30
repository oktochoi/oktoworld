import assert from "node:assert/strict";
import { beforeEach, describe, it, mock } from "node:test";
import {
  GAP_MS,
  LEAD_MS,
  LIT_MS,
  NEXT_ROUND_MS,
  createSequenceController,
} from "../features/sequence-memory/controller.ts";

/** tiles 순서대로 칸이 뽑히는 게임을 만든다. */
function setup(tiles) {
  const queue = [...tiles];
  const states = [];
  const controller = createSequenceController({
    random: () => (queue.shift() + 0.5) / 9,
    render: (state) => states.push(state),
  });
  return {
    controller,
    states,
    last: () => states.at(-1),
    watch: (count) => {
      mock.timers.tick(LEAD_MS);
      for (let i = 0; i < count; i++) {
        mock.timers.tick(LIT_MS);
        mock.timers.tick(GAP_MS);
      }
    },
  };
}

describe("순서 기억 상태 전이", () => {
  beforeEach(() => {
    mock.timers.reset();
    mock.timers.enable({ apis: ["setTimeout"] });
  });

  it("맞히면 앞 순서를 유지한 채 한 칸 늘어난다", () => {
    const t = setup([4, 4]);
    t.controller.start();
    t.watch(1);
    assert.equal(t.last().phase, "input");
    t.controller.press(4);
    assert.equal(t.last().phase, "correct");
    mock.timers.tick(NEXT_ROUND_MS);
    const from = t.states.length;
    t.watch(2);
    assert.deepEqual(
      t.states.slice(from).map(({ lit }) => lit),
      [4, null, 4, null, null],
      "같은 칸이 이어져도 사이에 꺼진다",
    );
    assert.equal(t.last().round, 2);
  });

  it("보여 주는 동안의 입력은 무시한다", () => {
    const t = setup([2]);
    t.controller.start();
    t.controller.press(0);
    assert.equal(t.last().phase, "showing");
  });

  it("틀리면 눌렀어야 할 칸을 켜고, 다시 하면 한 칸부터 시작한다", () => {
    const t = setup([2, 5]);
    t.controller.start();
    t.watch(1);
    t.controller.press(3);
    assert.equal(t.last().phase, "over");
    assert.equal(t.last().lit, 2);
    t.controller.start();
    assert.equal(t.last().phase, "showing");
    assert.equal(t.last().round, 1);
  });

  it("화면을 벗어나면 멈추고 같은 순서를 다시 보여 준다", () => {
    const t = setup([7]);
    t.controller.start();
    mock.timers.tick(LEAD_MS);
    t.controller.interrupt();
    mock.timers.tick(60_000);
    assert.equal(t.last().phase, "paused");
    t.controller.start();
    t.watch(1);
    t.controller.press(7);
    assert.equal(t.last().phase, "correct");
  });

  it("누르는 차례에 화면을 벗어나도 그대로 이어서 누른다", () => {
    const t = setup([1, 3]);
    t.controller.start();
    t.watch(1);
    t.controller.interrupt();
    assert.equal(t.last().phase, "input");
  });
});
