import { pickNextStar } from "./sky.ts";

/**
 * 별자리 기억의 상태 전이와 타이머. 화면과 분리해 가짜 시계로 검사한다.
 *
 * idle → showing → input → correct → showing(별 하나 추가) …
 *           ↑        └→ wrong → showing(같은 순서) 또는 over(기회 없음)
 * 타이머가 도는 중에 화면을 벗어나면 paused가 되고, 같은 순서를 다시 보여 준다.
 */
export const FIRST_LENGTH = 3;
export const MAX_CHANCES = 3;
export const LEAD_MS = 700;
export const PRESS_MS = 220;
export const WRONG_MS = 1300;
export const NEXT_ROUND_MS = 1100;

/** 별이 늘수록 빨라지되 눈으로 따라갈 수 있는 선에서 멈춘다. */
export function pace(length: number) {
  const level = length - FIRST_LENGTH;
  return {
    lit: Math.max(300, 540 - level * 24),
    gap: Math.max(110, 200 - level * 9),
  };
}

export interface GameState {
  phase:
    | "idle"
    | "showing"
    | "input"
    | "correct"
    | "wrong"
    | "over"
    | "paused";
  sequence: readonly number[];
  /** showing에서는 보여 준 별의 수, input에서는 맞게 누른 별의 수. */
  progress: number;
  lit: number | null;
  /** 잘못 누른 별. */
  missed: number | null;
  chances: number;
  /** 끝까지 맞힌 가장 긴 순서. */
  score: number;
}

export const initialState: GameState = {
  phase: "idle",
  sequence: [],
  progress: 0,
  lit: null,
  missed: null,
  chances: MAX_CHANCES,
  score: 0,
};

export function createSequenceController(deps: {
  random: () => number;
  render: (state: GameState, previous: GameState) => void;
}) {
  let state = initialState;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const set = (next: Partial<GameState>) => {
    const previous = state;
    state = { ...state, ...next };
    deps.render(state, previous);
  };
  const later = (callback: () => void, ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(callback, ms);
  };
  const extend = (sequence: readonly number[]) => [
    ...sequence,
    pickNextStar(sequence.at(-1), deps.random),
  ];

  const show = (index: number) => {
    const { sequence } = state;
    if (index === sequence.length) {
      set({ phase: "input", progress: 0, lit: null });
      return;
    }
    const { lit, gap } = pace(sequence.length);
    set({ lit: sequence[index], progress: index + 1 });
    later(() => {
      set({ lit: null });
      later(() => show(index + 1), gap);
    }, lit);
  };
  const play = () => {
    set({ phase: "showing", progress: 0, lit: null, missed: null });
    later(() => show(0), LEAD_MS);
  };

  const interrupt = () => {
    const running = ["showing", "correct", "wrong"].includes(state.phase);
    if (!running) return;
    clearTimeout(timer);
    set({ phase: "paused", progress: 0, lit: null, missed: null });
  };

  return {
    /** 처음 시작하거나, 끝난 뒤 다시 하거나, 멈춘 순서를 이어서 한다. */
    start() {
      if (state.phase === "idle" || state.phase === "over") {
        let sequence: readonly number[] = [];
        while (sequence.length < FIRST_LENGTH) sequence = extend(sequence);
        set({ ...initialState, sequence });
        play();
      } else if (state.phase === "paused") {
        play();
      }
    },
    press(star: number) {
      if (state.phase !== "input") return;
      const { sequence, chances } = state;

      if (star !== sequence[state.progress]) {
        const left = chances - 1;
        clearTimeout(timer);
        if (left === 0) {
          set({ phase: "over", chances: 0, lit: null, missed: null });
          return;
        }
        set({ phase: "wrong", chances: left, missed: star, lit: null });
        later(play, WRONG_MS);
        return;
      }

      const progress = state.progress + 1;
      if (progress < sequence.length) {
        set({ progress, lit: star });
        later(() => set({ lit: null }), PRESS_MS);
        return;
      }
      set({ phase: "correct", progress, lit: star, score: sequence.length });
      later(() => {
        set({ sequence: extend(sequence) });
        play();
      }, NEXT_ROUND_MS);
    },
    interrupt,
    dispose() {
      interrupt();
      clearTimeout(timer);
    },
  };
}
