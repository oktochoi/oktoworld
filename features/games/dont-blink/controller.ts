/**
 * '깜빡이면 온다'의 규칙. 화면, 소리, 카메라를 모르고 시간과 눈의 상태만 받는다.
 *
 * stare(노려보기) → warning(불이 붉어짐) → hide(눈 감고 버티기) → bell(종)
 *   → stare(같은 밤의 다음 차례) 또는 dawn(밤을 넘김) → 다음 밤 …
 * 거리가 0이 되면 caught. 마지막 밤은 없다.
 */
export const MAX_DISTANCE = 6;
export const DROOP_MS = 380;
/** 귀신이 눈을 다시 뜬 뒤 이 시간까지는 함께 깜빡인 것으로 봐준다. */
export const SAFE_AFTER_MS = 250;
/** 눈을 계속 감고 있으면 이만큼 뒤부터 다가온다. */
export const HOLD_MS = 700;
export const HOLD_REPEAT_MS = 650;
export const WARNING_MS = 1500;
/** 눈을 감아야 할 때 이만큼 뜨고 있으면 다가온다. 인식이 잠깐 튀는 것은 봐준다. */
export const PEEK_MS = 260;
export const PEEK_REPEAT_MS = 700;
export const BELL_MS = 1600;
export const DAWN_MS = 3000;
const HIT_COOLDOWN_MS = 500;
const FACE_LOST_MS = 1200;
const FACE_LOST_HIDING_MS = 2500;

/** 밤이 깊어질수록 어려워진다. 어느 값도 멈추지 않고 한계에 가까워지기만 한다. */
export function nightPlan(night: number) {
  const deep = night - 1;
  return {
    /** 한 밤에 노려보기와 숨기를 몇 번 하는지. */
    rounds: night < 4 ? 1 : 2,
    stareMs: 8000 + 3000 * Math.log(night + 1),
    /** 귀신이 눈을 감고 있는 시간. */
    windowMs: 450 + 750 * 0.9 ** deep,
    /** 감는 척하다 다시 뜰 확률. */
    fakeChance: night < 3 ? 0 : 0.6 - 0.45 * 0.92 ** (night - 3),
    /** 종소리가 아닌 소리로 속일 확률. */
    falseBellChance: night < 4 ? 0 : 0.7 - 0.3 * 0.9 ** (night - 4),
    hideMs: [3200, 5000 + 1500 * Math.log(night + 1)] as const,
    recover: night < 5 ? 2 : 1,
  };
}

/** "첫 번째", "두 번째"처럼 읽는다. 열 번째부터는 숫자로 적는다. */
export function ordinal(count: number) {
  const names = ["첫", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉"];
  return `${names[count - 1] ?? count} 번째`;
}

export type Phase =
  | "idle"
  | "stare"
  | "warning"
  | "hide"
  | "bell"
  | "dawn"
  | "caught"
  | "paused";

export interface GameState {
  phase: Phase;
  night: number;
  distance: number;
  ghostEyes: "open" | "drooping" | "closed";
  /** 넘긴 밤의 수. */
  score: number;
  /** 귀신과 함께 깜빡인 횟수. */
  safeBlinks: number;
  /** 귀신을 다가오게 한 횟수. */
  hits: number;
  survivedMs: number;
  /** 멈춘 이유. 얼굴이 안 보이면 다시 보일 때 이어서 한다. */
  pausedBy: "away" | "face" | null;
}

export type GameEvent =
  | "night"
  | "safe"
  | "step"
  | "red"
  | "falseBell"
  | "bell"
  | "dawn"
  | "caught";

export interface EyeInput {
  closed: boolean;
  /** 카메라에 얼굴이 보이는지. 카메라를 쓰지 않으면 항상 참이다. */
  faceVisible: boolean;
}

export const initialState: GameState = {
  phase: "idle",
  night: 0,
  distance: MAX_DISTANCE,
  ghostEyes: "open",
  score: 0,
  safeBlinks: 0,
  hits: 0,
  survivedMs: 0,
  pausedBy: null,
};

export function createBlinkGame(deps: {
  random: () => number;
  render: (state: GameState) => void;
  emit: (event: GameEvent, state: GameState) => void;
}) {
  let state = initialState;
  /** 게임 안의 시계. 멈춰 있는 동안에는 흐르지 않는다. */
  let clock = 0;
  let phaseUntil = 0;
  let round = 0;

  let ghostUntil = 0;
  let ghostFakes = false;
  let ghostOpenedAt = -Infinity;
  /** 직전에 정말로 눈을 감았다 떴는지. 속임수 뒤에는 봐주지 않는다. */
  let ghostJustSlept = false;

  let wasClosed = false;
  /** 귀신의 눈이 감기는 도중에 깜빡여서 결과를 기다리는 중인지. */
  let pendingBlink = false;
  let holdHitAt = Infinity;
  let openSince = 0;
  let peekHitAt = 0;
  let falseBellAt = Infinity;
  let nextHitAt = 0;
  let faceLostFor = 0;

  const between = (min: number, max: number) =>
    min + deps.random() * (max - min);

  const set = (next: Partial<GameState>) => {
    state = { ...state, ...next };
    deps.render(state);
  };

  const hit = () => {
    if (clock < nextHitAt) return;
    nextHitAt = clock + HIT_COOLDOWN_MS;
    const distance = state.distance - 1;
    if (distance > 0) {
      set({ distance, hits: state.hits + 1 });
      deps.emit("step", state);
    } else {
      set({ distance, hits: state.hits + 1, phase: "caught" });
      deps.emit("caught", state);
    }
  };

  const safe = () => {
    set({ safeBlinks: state.safeBlinks + 1 });
    deps.emit("safe", state);
  };

  const openGhost = (slept: boolean, first = false) => {
    ghostOpenedAt = clock;
    ghostJustSlept = slept;
    // 첫 차례에는 규칙을 익힐 수 있게 빨리 한 번 감아 준다.
    ghostUntil = clock + (first ? 1800 : between(2200, 4500));
  };

  const startStare = () => {
    pendingBlink = false;
    holdHitAt = clock + HOLD_MS;
    phaseUntil = clock + nightPlan(state.night).stareMs;
    openGhost(false, state.night === 1);
    set({ phase: "stare", ghostEyes: "open", pausedBy: null });
  };

  const startNight = (night: number) => {
    round = 0;
    set({ night });
    startStare();
    deps.emit("night", state);
  };

  const updateGhost = () => {
    if (clock < ghostUntil) return;
    if (state.ghostEyes === "open") {
      ghostFakes = deps.random() < nightPlan(state.night).fakeChance;
      ghostUntil = clock + DROOP_MS;
      set({ ghostEyes: "drooping" });
    } else if (state.ghostEyes === "drooping") {
      const blinked = pendingBlink;
      pendingBlink = false;
      if (ghostFakes) {
        openGhost(false);
        holdHitAt = clock + HOLD_MS;
        set({ ghostEyes: "open" });
        if (blinked) hit();
      } else {
        ghostUntil = clock + nightPlan(state.night).windowMs;
        set({ ghostEyes: "closed" });
        if (blinked) safe();
      }
    } else {
      openGhost(true);
      holdHitAt = clock + HOLD_MS;
      set({ ghostEyes: "open" });
    }
  };

  const updateStare = (closed: boolean) => {
    updateGhost();
    if (state.phase !== "stare") return;

    if (closed && !wasClosed) {
      holdHitAt = clock + HOLD_MS;
      const late =
        ghostJustSlept && clock - ghostOpenedAt <= SAFE_AFTER_MS;
      if (state.ghostEyes === "drooping") pendingBlink = true;
      else if (state.ghostEyes === "closed" || late) safe();
      else hit();
    } else if (closed && state.ghostEyes === "open" && clock >= holdHitAt) {
      holdHitAt = clock + HOLD_REPEAT_MS;
      hit();
    }
    if (state.phase !== "stare") return;

    if (clock >= phaseUntil && state.ghostEyes === "open" && !closed) {
      phaseUntil = clock + WARNING_MS;
      set({ phase: "warning" });
      deps.emit("red", state);
    }
  };

  const updateHide = (closed: boolean) => {
    if (closed) {
      openSince = clock;
    } else if (clock - openSince >= PEEK_MS && clock >= peekHitAt) {
      peekHitAt = clock + PEEK_REPEAT_MS;
      hit();
      if (state.phase !== "hide") return;
    }
    if (clock >= falseBellAt) {
      falseBellAt = Infinity;
      deps.emit("falseBell", state);
    }
    if (clock >= phaseUntil) {
      phaseUntil = clock + BELL_MS;
      set({ phase: "bell" });
      deps.emit("bell", state);
    }
  };

  const updatePhase = (closed: boolean) => {
    const plan = nightPlan(state.night);
    switch (state.phase) {
      case "stare":
        updateStare(closed);
        break;
      case "warning":
        if (clock >= phaseUntil) {
          const length = between(...plan.hideMs);
          phaseUntil = clock + length;
          falseBellAt =
            deps.random() < plan.falseBellChance
              ? clock + length * between(0.35, 0.7)
              : Infinity;
          openSince = clock;
          peekHitAt = clock;
          set({ phase: "hide" });
        }
        break;
      case "hide":
        updateHide(closed);
        break;
      case "bell":
        if (clock < phaseUntil) break;
        round += 1;
        if (round < plan.rounds) {
          startStare();
        } else {
          phaseUntil = clock + DAWN_MS;
          set({
            phase: "dawn",
            score: state.night,
            distance: Math.min(MAX_DISTANCE, state.distance + plan.recover),
          });
          deps.emit("dawn", state);
        }
        break;
      case "dawn":
        if (clock >= phaseUntil) startNight(state.night + 1);
        break;
    }
  };

  const running = () =>
    state.phase !== "idle" &&
    state.phase !== "caught" &&
    state.phase !== "paused";

  return {
    start() {
      state = initialState;
      wasClosed = false;
      faceLostFor = 0;
      nextHitAt = clock;
      startNight(1);
    },
    /** 화면을 벗어나면 멈춘다. */
    interrupt() {
      if (running()) set({ phase: "paused", pausedBy: "away" });
    },
    /** 멈췄던 차례를 처음부터 다시 한다. 거리는 그대로 둔다. */
    resume() {
      if (state.phase !== "paused") return;
      faceLostFor = 0;
      startStare();
    },
    update(dt: number, { closed, faceVisible }: EyeInput) {
      if (!running()) return;

      faceLostFor = faceVisible ? 0 : faceLostFor + dt;
      const limit = state.phase === "hide" ? FACE_LOST_HIDING_MS : FACE_LOST_MS;
      if (faceLostFor >= limit) {
        set({ phase: "paused", pausedBy: "face" });
        return;
      }

      clock += dt;
      state = { ...state, survivedMs: state.survivedMs + dt };
      // 얼굴이 잠깐 안 보이는 동안에는 마지막 상태를 이어 간다.
      const eyes = faceVisible ? closed : wasClosed;
      updatePhase(eyes);
      wasClosed = eyes;
    },
  };
}

export type BlinkGame = ReturnType<typeof createBlinkGame>;
