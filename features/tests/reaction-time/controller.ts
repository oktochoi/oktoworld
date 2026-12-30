/**
 * 반응속도 측정의 상태 전이와 타이머. 화면과 분리해 가짜 시계로 검사한다.
 *
 * idle → waiting → signal → result
 *          └→ early(신호 전 입력)      └→ 다시 waiting
 */
export type ReactionState =
  | { phase: "idle"; interrupted: boolean }
  | { phase: "waiting" }
  | { phase: "signal" }
  | { phase: "early" }
  | { phase: "result"; ms: number };

export const MIN_DELAY_MS = 1500;
export const MAX_DELAY_MS = 4500;
/** 결과 직후의 연타로 바로 재시작되는 일을 막는다. */
export const RESTART_GUARD_MS = 500;

export interface ReactionDeps {
  now: () => number;
  random: () => number;
  /** 다음 화면을 그리기 직전에 실행한다. 취소 함수를 돌려준다. */
  onNextFrame: (callback: () => void) => () => void;
  /** 상태를 화면에 반영한다. 신호 시각을 재기 전에 DOM 반영을 마쳐야 한다. */
  render: (state: ReactionState) => void;
}

export function createReactionController(deps: ReactionDeps) {
  let state: ReactionState = { phase: "idle", interrupted: false };
  let signalAt = 0;
  let settledAt = Number.NEGATIVE_INFINITY;
  let cancelPending = () => {};

  const set = (next: ReactionState) => {
    state = next;
    deps.render(next);
  };

  const wait = () => {
    cancelPending();
    set({ phase: "waiting" });

    const delay =
      MIN_DELAY_MS + deps.random() * (MAX_DELAY_MS - MIN_DELAY_MS);
    const timer = setTimeout(() => {
      cancelPending = deps.onNextFrame(() => {
        cancelPending = () => {};
        set({ phase: "signal" });
        signalAt = deps.now();
      });
    }, delay);
    cancelPending = () => clearTimeout(timer);
  };

  return {
    /** 누르기 한 번. 반복 입력과 합성 클릭은 호출하는 쪽에서 걸러 낸다. */
    press() {
      const pressedAt = deps.now();

      switch (state.phase) {
        case "waiting":
          cancelPending();
          settledAt = pressedAt;
          set({ phase: "early" });
          return;
        case "signal":
          settledAt = pressedAt;
          set({ phase: "result", ms: pressedAt - signalAt });
          return;
        default:
          if (pressedAt - settledAt < RESTART_GUARD_MS) return;
          wait();
      }
    },
    /** 탭을 숨기거나 화면을 떠날 때. 재던 기록은 버린다. */
    interrupt() {
      cancelPending();
      cancelPending = () => {};
      if (state.phase === "waiting" || state.phase === "signal") {
        set({ phase: "idle", interrupted: true });
      }
    },
  };
}
