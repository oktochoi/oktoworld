/**
 * 순서 기억의 상태 전이와 타이머. 화면과 분리해 가짜 시계로 검사한다.
 *
 * idle → showing → input → correct → showing(한 칸 추가) …
 *                    └→ over(틀린 칸)
 * showing·correct 중에 화면을 벗어나면 paused가 되고, 같은 순서를 다시 보여 준다.
 */
export const TILE_COUNT = 9;
export const LEAD_MS = 600;
export const LIT_MS = 480;
export const GAP_MS = 200;
export const PRESS_MS = 180;
export const NEXT_ROUND_MS = 800;

export interface SequenceState {
  phase: "idle" | "showing" | "input" | "correct" | "over" | "paused";
  /** 이번에 외울 칸 수. */
  round: number;
  /** 지금까지 맞게 누른 칸 수. */
  progress: number;
  /** 불이 켜진 칸. over에서는 눌렀어야 할 칸이다. */
  lit: number | null;
}

export const initialState: SequenceState = {
  phase: "idle",
  round: 0,
  progress: 0,
  lit: null,
};

export function createSequenceController(deps: {
  random: () => number;
  render: (state: SequenceState) => void;
}) {
  let state = initialState;
  let sequence: number[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  const set = (next: Partial<SequenceState>) => {
    state = { ...state, ...next };
    deps.render(state);
  };
  const later = (callback: () => void, ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(callback, ms);
  };

  const show = (index: number) => {
    if (index === sequence.length) {
      set({ phase: "input", lit: null });
      return;
    }
    set({ lit: sequence[index] });
    later(() => {
      // 같은 칸이 이어져도 두 번으로 보이도록 사이에 불을 끈다.
      set({ lit: null });
      later(() => show(index + 1), GAP_MS);
    }, LIT_MS);
  };
  const play = () => {
    set({ phase: "showing", round: sequence.length, progress: 0, lit: null });
    later(() => show(0), LEAD_MS);
  };
  const addTile = () => {
    sequence = [...sequence, Math.floor(deps.random() * TILE_COUNT)];
  };

  return {
    /** 처음 시작하거나, 끝난 뒤 다시 하거나, 멈춘 라운드를 이어서 한다. */
    start() {
      if (state.phase === "idle" || state.phase === "over") {
        sequence = [];
        addTile();
        play();
      } else if (state.phase === "paused") {
        play();
      }
    },
    press(tile: number) {
      if (state.phase !== "input") return;
      const expected = sequence[state.progress];

      if (tile !== expected) {
        clearTimeout(timer);
        set({ phase: "over", lit: expected });
        return;
      }

      const progress = state.progress + 1;
      if (progress < sequence.length) {
        set({ progress, lit: tile });
        later(() => set({ lit: null }), PRESS_MS);
        return;
      }
      set({ phase: "correct", progress, lit: tile });
      addTile();
      later(play, NEXT_ROUND_MS);
    },
    interrupt() {
      if (state.phase === "showing" || state.phase === "correct") {
        clearTimeout(timer);
        set({ phase: "paused", lit: null });
      }
    },
    dispose() {
      this.interrupt();
      clearTimeout(timer);
    },
  };
}
