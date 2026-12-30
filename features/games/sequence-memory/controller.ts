import { pickNextStar } from "./sky.ts";

/**
 * 별자리 기억의 상태 전이와 타이머. 화면과 분리해 가짜 시계로 검사한다.
 *
 * idle → showing → input → correct → showing(다음 레벨, 새 순서) …
 *           ↑        └→ wrong → showing(같은 순서) 또는 over(기회 없음)
 * 마지막 레벨은 없다. 별 수는 계속 늘고 속도는 계속 빨라진다.
 * 타이머가 도는 중에 화면을 벗어나면 paused가 되고, 같은 순서를 다시 보여 준다.
 */
export const MAX_CHANCES = 3;
/** 이만큼 레벨을 깰 때마다 잃은 기회를 하나 되찾는다. */
export const RECOVER_EVERY = 3;
export const LEAD_MS = 700;
export const PRESS_MS = 220;
export const WRONG_MS = 1300;
export const NEXT_ROUND_MS = 1100;

/** 3, 4, 5개로 시작하고 그 뒤로는 두 레벨마다 하나씩 끝없이 늘어난다. */
export function lengthFor(level: number) {
  return level <= 3 ? level + 2 : 5 + Math.ceil((level - 3) / 2);
}

/** 레벨마다 빨라진다. 눈으로 볼 수 있는 한계에 가까워질 뿐 멈추지는 않는다. */
export function pace(level: number) {
  const slowdown = 0.93 ** (level - 1);
  return { lit: 220 + 320 * slowdown, gap: 80 + 120 * slowdown };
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
  level: number;
  /** 이번 레벨의 순서. 레벨마다 처음부터 새로 뽑는다. */
  sequence: readonly number[];
  /** showing에서는 보여 준 별의 수, input에서는 맞게 누른 별의 수. */
  progress: number;
  lit: number | null;
  /** 잘못 누른 별. */
  missed: number | null;
  chances: number;
  /** 이번 판에서 깬 레벨 수. */
  score: number;
  /** 방금 기회를 되찾았는지. */
  recovered: boolean;
}

export const initialState: GameState = {
  phase: "idle",
  level: 0,
  sequence: [],
  progress: 0,
  lit: null,
  missed: null,
  chances: MAX_CHANCES,
  score: 0,
  recovered: false,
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
  const drawSequence = (level: number) => {
    const sequence: number[] = [];
    while (sequence.length < lengthFor(level)) {
      sequence.push(pickNextStar(sequence.at(-1), deps.random));
    }
    return sequence;
  };

  const show = (index: number) => {
    const { sequence } = state;
    if (index === sequence.length) {
      set({ phase: "input", progress: 0, lit: null });
      return;
    }
    const { lit, gap } = pace(state.level);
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
  const nextLevel = () => {
    const level = state.level + 1;
    set({ level, sequence: drawSequence(level), recovered: false });
    play();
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
        state = initialState;
        nextLevel();
      } else if (state.phase === "paused") {
        // 맞힌 직후에 멈췄다면 깬 레벨을 되풀이하지 않고 넘어간다.
        if (state.score === state.level) nextLevel();
        else play();
      }
    },
    press(star: number) {
      if (state.phase !== "input") return;
      const { level, sequence, chances } = state;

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
      const recovered = level % RECOVER_EVERY === 0 && chances < MAX_CHANCES;
      set({
        phase: "correct",
        progress,
        lit: star,
        score: level,
        recovered,
        chances: recovered ? chances + 1 : chances,
      });
      later(nextLevel, NEXT_ROUND_MS);
    },
    interrupt,
    dispose() {
      interrupt();
      clearTimeout(timer);
    },
  };
}
