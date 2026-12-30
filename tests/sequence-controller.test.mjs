import assert from "node:assert/strict";
import { beforeEach, describe, it, mock } from "node:test";

const {
  FIRST_LENGTH,
  LEAD_MS,
  NEXT_ROUND_MS,
  WRONG_MS,
  createSequenceController,
  pace,
} = await import("../features/games/sequence-memory/controller.ts");
const { constellationName, createSky, pickNextStar, seededRandom, SKY_SIZE } =
  await import("../features/games/sequence-memory/sky.ts");

function setup() {
  const states = [];
  const controller = createSequenceController({
    random: seededRandom(3),
    render: (state) => states.push(state),
  });
  const last = () => states.at(-1);
  return {
    controller,
    states,
    last,
    watch: () => {
      const { sequence } = last();
      const { lit, gap } = pace(sequence.length);
      mock.timers.tick(LEAD_MS);
      for (let i = 0; i < sequence.length; i++) {
        mock.timers.tick(lit);
        mock.timers.tick(gap);
      }
    },
    solve: () => last().sequence.forEach((star) => controller.press(star)),
    miss: () => {
      const { sequence, progress } = last();
      controller.press((sequence[progress] + 1) % 9);
    },
  };
}

describe("별자리 기억 상태 전이", () => {
  beforeEach(() => {
    mock.timers.reset();
    mock.timers.enable({ apis: ["setTimeout"] });
  });

  it("순서대로 보여 준 뒤 입력을 받는다", () => {
    const t = setup();
    t.controller.start();
    t.watch();
    assert.equal(t.last().phase, "input");
    const shown = t.states
      .filter(({ phase, lit }) => phase === "showing" && lit !== null)
      .map(({ lit }) => lit);
    assert.deepEqual(shown, t.last().sequence);
  });

  it("맞히면 앞 순서를 유지한 채 별이 하나 늘어난다", () => {
    const t = setup();
    t.controller.start();
    const first = t.last().sequence;
    t.watch();
    t.solve();
    assert.equal(t.last().phase, "correct");
    assert.equal(t.last().score, FIRST_LENGTH);
    mock.timers.tick(NEXT_ROUND_MS);
    assert.equal(t.last().sequence.length, FIRST_LENGTH + 1);
    assert.deepEqual(t.last().sequence.slice(0, FIRST_LENGTH), first);
  });

  it("보여 주는 동안의 입력은 무시한다", () => {
    const t = setup();
    t.controller.start();
    t.controller.press(t.last().sequence[0]);
    assert.equal(t.last().phase, "showing");
  });

  it("틀리면 같은 순서를 다시 보여 주고 세 번째에 끝난다", () => {
    const t = setup();
    t.controller.start();
    const first = t.last().sequence;
    for (const left of [2, 1]) {
      t.watch();
      t.miss();
      assert.equal(t.last().phase, "wrong");
      assert.equal(t.last().chances, left);
      mock.timers.tick(WRONG_MS);
      assert.deepEqual(t.last().sequence, first);
    }
    t.watch();
    t.miss();
    assert.equal(t.last().phase, "over");
    t.controller.start();
    assert.equal(t.last().chances, 3);
    assert.equal(t.last().sequence.length, FIRST_LENGTH);
  });

  it("화면을 벗어나면 멈추고 같은 순서를 다시 보여 준다", () => {
    const t = setup();
    t.controller.start();
    const first = t.last().sequence;
    mock.timers.tick(LEAD_MS);
    t.controller.interrupt();
    mock.timers.tick(60_000);
    assert.equal(t.last().phase, "paused");
    t.controller.start();
    t.watch();
    assert.deepEqual(t.last().sequence, first);
    t.solve();
    assert.equal(t.last().phase, "correct");
  });
});

describe("밤하늘", () => {
  it("같은 별을 연달아 뽑지 않고 나머지는 고르게 뽑는다", () => {
    const counts = Array(9).fill(0);
    for (let i = 0; i < 8; i++) counts[pickNextStar(4, () => i / 8)]++;
    assert.deepEqual(counts, [1, 1, 1, 1, 0, 1, 1, 1, 1]);
  });

  it("별이 판 안에 있고 서로 떨어져 있다", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const stars = createSky(seededRandom(seed));
      stars.forEach((a, i) => {
        assert.ok(a.x > 20 && a.x < SKY_SIZE - 20 && a.y > 20 && a.y < SKY_SIZE - 20);
        stars.slice(i + 1).forEach((b) => {
          assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 70);
        });
      });
    }
  });

  it("같은 순서에는 같은 이름을 붙인다", () => {
    assert.equal(constellationName([1, 2, 3]), constellationName([1, 2, 3]));
    assert.match(constellationName([4, 0, 8, 2]), /자리$/);
  });
});
