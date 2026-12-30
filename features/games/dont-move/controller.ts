import { accumulate } from "../../../engines/vision/motion-profile.ts";
import type { SensorState } from "../../../engines/vision/motion-sensor.ts";
import {
  chainLength,
  makeMission,
  missionPool,
  type Mission,
  type MissionKind,
} from "./missions.ts";

/**
 * '절대 움직이지 마!'의 규칙. 화면, 소리, 카메라를 모르고 흐른 시간과
 * 이미 눈금을 맞춘 움직임 값만 받는다. 모든 이동과 점수는 시간으로 계산해
 * 화면이 초당 몇 번 그려지든 결과가 같다.
 */
export type Phase =
  | "IDLE"
  | "CAMERA_PERMISSION"
  | "CAMERA_SETUP"
  | "CALIBRATION"
  | "TUTORIAL"
  | "COUNTDOWN"
  | "MOVE"
  | "WARNING"
  | "FREEZE"
  | "MISSION"
  | "BLACKOUT"
  | "PAUSED"
  | "GAME_OVER"
  | "CLEAR"
  | "RESULT";

const PLAYING = ["MOVE", "WARNING", "FREEZE", "MISSION", "BLACKOUT"] as const;
const isPlaying = (phase: Phase) =>
  (PLAYING as readonly Phase[]).includes(phase);

/** 여기에 없는 전환은 일어날 수 없다. IDLE로는 언제든 돌아갈 수 있다. */
export const TRANSITIONS: Record<Phase, readonly Phase[]> = {
  IDLE: ["CAMERA_PERMISSION", "TUTORIAL"],
  CAMERA_PERMISSION: ["CAMERA_SETUP"],
  CAMERA_SETUP: ["CALIBRATION"],
  CALIBRATION: ["TUTORIAL"],
  TUTORIAL: ["COUNTDOWN", "CALIBRATION"],
  COUNTDOWN: ["MOVE", "PAUSED"],
  MOVE: ["WARNING", "PAUSED", "GAME_OVER", "CLEAR", "RESULT"],
  WARNING: ["FREEZE", "PAUSED", "GAME_OVER", "CLEAR", "RESULT"],
  FREEZE: ["MOVE", "MISSION", "BLACKOUT", "PAUSED", "GAME_OVER", "RESULT"],
  MISSION: ["MOVE", "MISSION", "PAUSED", "GAME_OVER", "CLEAR", "RESULT"],
  BLACKOUT: ["MOVE", "PAUSED", "GAME_OVER", "CLEAR", "RESULT"],
  PAUSED: ["COUNTDOWN", "CALIBRATION", "RESULT"],
  GAME_OVER: ["RESULT"],
  CLEAR: ["COUNTDOWN", "RESULT"],
  RESULT: ["COUNTDOWN", "CALIBRATION"],
};

export type Difficulty = "easy" | "normal" | "hard" | "endless";
type Range = readonly [number, number];

interface Rules {
  move: Range;
  warning: number;
  freeze: Range;
  /** 들켜도 되는 횟수. 이보다 많이 들키면 끝난다. */
  allowed: number;
  length: number;
  /** 1m에 주는 시간(초). */
  pace: number;
}

const RULES: Record<Difficulty, Rules> = {
  easy: { move: [4000, 7000], warning: 1500, freeze: [2000, 3000], allowed: 3, length: 40, pace: 1.9 },
  normal: { move: [3000, 5000], warning: 1000, freeze: [2000, 5000], allowed: 2, length: 50, pace: 1.5 },
  hard: { move: [2000, 4000], warning: 700, freeze: [3000, 6000], allowed: 1, length: 60, pace: 2 },
  endless: { move: [3500, 6000], warning: 1300, freeze: [2000, 4000], allowed: 2, length: 40, pace: Infinity },
};

export interface SectorPlan extends Rules {
  timeLimitMs: number;
  missionMs: number;
  blackout: boolean;
}

/** 구역이 깊어질수록 어려워진다. 한계에 가까워지기만 할 뿐 마지막 구역은 없다. */
export function sectorPlan(difficulty: Difficulty, sector: number): SectorPlan {
  const rules = RULES[difficulty];
  const deep = 1 - 0.82 ** (sector - 1);
  const scale = (range: Range, by: number): Range => [range[0] * by, range[1] * by];
  const length = Math.round(rules.length * (1 + 0.6 * deep));
  return {
    ...rules,
    move: scale(rules.move, 1 - 0.35 * deep),
    warning: rules.warning * (1 - 0.55 * deep),
    freeze: scale(rules.freeze, 1 + 0.35 * deep),
    length,
    timeLimitMs: length * rules.pace * 1000,
    missionMs: 7000 - 2500 * deep,
    blackout: difficulty !== "easy" || sector > 1,
  };
}

export const MAX_SPEED = 4.2;
export const COUNTDOWN_MS = 3000;
/** 빨간 눈이 켜진 직후에는 카메라가 늦는 만큼 봐준다. */
export const GRACE_MS = 300;
const STRIKE_COOLDOWN_MS = 1200;
const GAME_OVER_MS = 2600;
const CLEAR_MS = 5000;
/** 정전 중 다음 빛이 오기 전에 이만큼 먼저 알린다. */
export const CUE_MS = 700;
/** 이 값을 넘으면 '움직이는 중'으로 본다. */
const MOVING = 1;

export type PauseReason = "away" | "covered" | "lost" | "unstable" | "user";

export interface GameState {
  phase: Phase;
  difficulty: Difficulty;
  sector: number;
  /** 이 구역에서 나아간 거리(m). */
  position: number;
  sectorLength: number;
  timeLeftMs: number;
  strikes: number;
  allowed: number;
  speed: number;
  /** 0~1. 1이 되면 들킨다. */
  suspicion: number;
  phaseLeftMs: number;
  mission: Mission | null;
  missionProgress: number;
  /** 정전 중 로봇의 빛: 꺼짐, 곧 켜짐, 켜짐. */
  scan: "off" | "cue" | "on";
  streak: number;
  pausedBy: PauseReason | null;
  outcome: "caught" | "time" | "left" | null;
  score: number;
  distance: number;
  survivedMs: number;
  cleared: number;
  missions: number;
  missedMissions: number;
  bestStreak: number;
  freezes: number;
  /** 총 몇 번 들켰는지. */
  detections: number;
  reactionMs: number | null;
}

export type GameEvent =
  | "countdown"
  | "move"
  | "warning"
  | "freeze"
  | "safe"
  | "strike"
  | "mission"
  | "missionDone"
  | "blackout"
  | "cue"
  | "scan"
  | "clear"
  | "gameOver"
  | "pause"
  | "result";

export interface MotionInput {
  /** 나아가는 힘 0~1. */
  effort: number;
  /** 멈춤 기준의 몇 배로 움직이는지. */
  level: number;
  sensor: SensorState;
  /** 지금 미션의 자세를 하고 있는지. */
  held: boolean;
  /** 횟수를 세는 미션에서 얼마나 했는지 0~1. */
  progress?: number;
}

export const initialState: GameState = {
  phase: "IDLE",
  difficulty: "normal",
  sector: 1,
  position: 0,
  sectorLength: RULES.normal.length,
  timeLeftMs: 0,
  strikes: 0,
  allowed: RULES.normal.allowed,
  speed: 0,
  suspicion: 0,
  phaseLeftMs: 0,
  mission: null,
  missionProgress: 0,
  scan: "off",
  streak: 0,
  pausedBy: null,
  outcome: null,
  score: 0,
  distance: 0,
  survivedMs: 0,
  cleared: 0,
  missions: 0,
  missedMissions: 0,
  bestStreak: 0,
  freezes: 0,
  detections: 0,
  reactionMs: null,
};

export const multiplier = (streak: number) => 1 + Math.min(streak, 20) * 0.1;

export function createStealthGame(deps: {
  random: () => number;
  emit: (event: GameEvent, state: GameState) => void;
}) {
  let state: GameState = initialState;
  let missions: MissionKind[] = [];
  let warningScale = 1;
  let plan = sectorPlan("normal", 1);
  /** 게임 안의 시계. 멈춰 있는 동안에는 흐르지 않는다. */
  let clock = 0;
  let phaseSince = 0;
  let phaseUntil = 0;
  let countdownLeft = 0;
  let strikeReadyAt = 0;
  let struckInPhase = false;

  let warnedAt = 0;
  let movingAtWarning = false;
  let lastMovingAt = 0;
  const reactions: number[] = [];

  let freezesSinceMission = 0;
  let blackoutDone = false;
  let scanUntil = 0;
  let lastMission: MissionKind | null = null;
  /** 이미 나온 미션. 한 바퀴를 다 돌 때까지 되풀이하지 않는다. */
  let usedMissions: MissionKind[] = [];
  let chainLeft = 0;
  let missionDone = false;

  const between = ([min, max]: Range) => min + deps.random() * (max - min);
  const set = (next: Partial<GameState>) => {
    state = { ...state, ...next };
  };

  const go = (phase: Phase, next: Partial<GameState> = {}) => {
    if (phase !== "IDLE" && !TRANSITIONS[state.phase].includes(phase)) {
      throw new Error(`${state.phase}에서 ${phase}로 갈 수 없습니다`);
    }
    phaseSince = clock;
    struckInPhase = false;
    set({ phase, ...next });
  };

  const toCountdown = () => {
    countdownLeft = COUNTDOWN_MS;
    go("COUNTDOWN", {
      phaseLeftMs: COUNTDOWN_MS,
      speed: 0,
      suspicion: 0,
      scan: "off",
      mission: null,
      pausedBy: null,
    });
    deps.emit("countdown", state);
  };

  const enterSector = (sector: number) => {
    plan = sectorPlan(state.difficulty, sector);
    blackoutDone = !plan.blackout;
    missionDone = false;
    freezesSinceMission = 0;
    set({
      sector,
      position: 0,
      sectorLength: plan.length,
      timeLeftMs: plan.timeLimitMs,
    });
  };

  const toMove = () => {
    phaseUntil = clock + between(plan.move);
    go("MOVE", { suspicion: 0, scan: "off", mission: null });
    deps.emit("move", state);
  };

  const gameOver = (outcome: "caught" | "time") => {
    phaseUntil = clock + GAME_OVER_MS;
    go("GAME_OVER", { outcome, speed: 0, scan: "off" });
    deps.emit("gameOver", state);
  };

  /** 들켰다. 게임이 끝났으면 참을 돌려준다. */
  const strike = () => {
    const strikes = state.strikes + 1;
    strikeReadyAt = clock + STRIKE_COOLDOWN_MS;
    struckInPhase = true;
    set({
      strikes,
      detections: state.detections + 1,
      suspicion: 0,
      streak: 0,
    });
    if (strikes > state.allowed) {
      gameOver("caught");
      return true;
    }
    deps.emit("strike", state);
    return false;
  };

  const succeed = (points: number) => {
    const streak = state.streak + 1;
    set({
      streak,
      bestStreak: Math.max(state.bestStreak, streak),
      score: state.score + points * multiplier(streak),
    });
  };

  const clearSector = () => {
    if (state.difficulty === "endless") {
      // 끝없는 모드는 문 없이 이어진다. 남은 거리를 다음 구간에 넘긴다.
      const rest = state.position - plan.length;
      set({ cleared: state.sector });
      enterSector(state.sector + 1);
      set({ position: rest });
      return false;
    }
    phaseUntil = clock + CLEAR_MS;
    go("CLEAR", {
      position: plan.length,
      cleared: state.sector,
      speed: 0,
      suspicion: 0,
      scan: "off",
      mission: null,
      score: state.score + 500 * state.sector + (state.timeLeftMs / 1000) * 10,
      // 문을 넘으면 한 번은 잊힌다.
      strikes: Math.max(0, state.strikes - 1),
    });
    deps.emit("clear", state);
    return true;
  };

  /** 앞으로 나아간다. 구역을 벗어났으면 참을 돌려준다. */
  const advance = (dt: number, effort: number, boost = 1) => {
    const target = effort * MAX_SPEED * boost;
    const blend = 1 - Math.exp(-dt / 260);
    const speed = state.speed + (target - state.speed) * blend;
    const step = (speed * dt) / 1000;
    set({
      speed,
      position: state.position + step,
      distance: state.distance + step,
      score: state.score + step * 10 * multiplier(state.streak),
    });
    return state.position >= plan.length && clearSector();
  };

  const coast = (dt: number) => {
    set({ speed: state.speed * Math.exp(-dt / 90) });
  };

  /** 빨간 눈 앞에서의 판정. 게임이 끝났으면 참. */
  const judge = (dt: number, { level, sensor }: MotionInput) => {
    if (sensor !== "ok" || clock < strikeReadyAt) return false;
    const suspicion = accumulate(state.suspicion, level, dt);
    set({ suspicion });
    return suspicion >= 1 && strike();
  };

  const toMission = () => {
    const open = missionPool(missions, state.sector);
    let pool = open.filter((kind) => !usedMissions.includes(kind));
    if (pool.length === 0) {
      usedMissions = [];
      pool = open.length > 1 ? open.filter((kind) => kind !== lastMission) : open;
    }
    const kind = pool[Math.floor(deps.random() * pool.length)];
    usedMissions.push(kind);
    missionDone = true;
    lastMission = kind;
    freezesSinceMission = 0;
    const mission = makeMission(kind, deps.random);
    phaseUntil = clock + plan.missionMs + mission.extraMs;
    go("MISSION", {
      mission,
      missionProgress: 0,
      suspicion: 0,
    });
    deps.emit("mission", state);
  };

  const toBlackout = () => {
    blackoutDone = true;
    phaseUntil = clock + between([8000, 10500]);
    scanUntil = clock + between([1200, 2000]);
    go("BLACKOUT", { scan: "off", suspicion: 0 });
    deps.emit("blackout", state);
  };

  const updateBlackout = (dt: number, input: MotionInput) => {
    if (clock >= scanUntil) {
      if (state.scan === "off") {
        scanUntil = clock + CUE_MS;
        set({ scan: "cue" });
        deps.emit("cue", state);
      } else if (state.scan === "cue") {
        scanUntil = clock + between([1400, 2400]);
        phaseSince = clock;
        set({ scan: "on", suspicion: 0 });
        deps.emit("scan", state);
      } else {
        if (clock >= phaseUntil) {
          if (!struckInPhase) succeed(200);
          deps.emit("safe", state);
          toMove();
          return;
        }
        scanUntil = clock + between([1200, 2200]);
        set({ scan: "off", suspicion: 0 });
      }
    }
    if (state.scan === "on") {
      coast(dt);
      if (clock - phaseSince >= GRACE_MS) judge(dt, input);
    } else {
      advance(dt, input.effort, 1.2);
    }
  };

  const updatePhase = (dt: number, input: MotionInput) => {
    switch (state.phase) {
      case "MOVE":
        if (advance(dt, input.effort)) return;
        if (clock >= phaseUntil) {
          warnedAt = lastMovingAt = clock;
          movingAtWarning = input.level > MOVING;
          phaseUntil = clock + plan.warning * warningScale;
          go("WARNING");
          deps.emit("warning", state);
        }
        break;
      case "WARNING":
        if (input.level > MOVING) lastMovingAt = clock;
        // 욕심을 내면 조금 더 갈 수 있다.
        if (advance(dt, input.effort, 0.6)) return;
        if (clock >= phaseUntil) {
          phaseUntil = clock + between(plan.freeze);
          go("FREEZE", { suspicion: 0 });
          deps.emit("freeze", state);
        }
        break;
      case "FREEZE":
        coast(dt);
        if (clock - phaseSince < GRACE_MS) {
          if (input.level > MOVING) lastMovingAt = clock;
          return;
        }
        if (judge(dt, input)) return;
        if (clock < phaseUntil) return;
        set({ freezes: state.freezes + 1 });
        freezesSinceMission += 1;
        if (!struckInPhase) {
          if (movingAtWarning) {
            reactions.push(lastMovingAt - warnedAt);
            set({
              reactionMs:
                reactions.reduce((sum, value) => sum + value, 0) /
                reactions.length,
            });
          }
          succeed(100);
          deps.emit("safe", state);
        }
        // 구역마다 미션이 적어도 한 번은 나온다.
        if (missions.length > 0 && !missionDone) {
          chainLeft = chainLength(state.sector, deps.random);
          toMission();
        } else if (!blackoutDone && state.position > plan.length * 0.45) toBlackout();
        else if (
          missions.length > 0 &&
          (freezesSinceMission >= 2 || deps.random() < 0.5)
        ) {
          chainLeft = chainLength(state.sector, deps.random);
          toMission();
        } else toMove();
        break;
      case "MISSION": {
        coast(dt);
        const { mission } = state;
        if (!mission) return;
        // 인식이 한두 번 튀어도 처음부터 다시 하지 않게 천천히 줄인다.
        const change = input.held ? dt : -dt * 0.8;
        const missionProgress = Math.min(
          1,
          input.progress ?? Math.max(0, state.missionProgress + change / mission.holdMs),
        );
        set({ missionProgress });
        if (missionProgress >= 1) {
          succeed(250);
          set({ missions: state.missions + 1 });
          deps.emit("missionDone", state);
          chainLeft -= 1;
          if (chainLeft > 0) toMission();
          else toMove();
        } else if (clock >= phaseUntil) {
          set({ missedMissions: state.missedMissions + 1 });
          if (!strike()) toMove();
        }
        break;
      }
      case "BLACKOUT":
        updateBlackout(dt, input);
        break;
    }
  };

  const pause = (reason: PauseReason) => {
    if (!isPlaying(state.phase) && state.phase !== "COUNTDOWN") return;
    // 멈춤으로 위기를 넘기지 못하도록 연속 기록은 끊는다.
    go("PAUSED", { pausedBy: reason, speed: 0, suspicion: 0, streak: 0 });
    deps.emit("pause", state);
  };

  return {
    get state() {
      return state;
    },
    /** 카메라 준비처럼 화면이 정하는 전환. */
    go(phase: "IDLE" | "CAMERA_PERMISSION" | "CAMERA_SETUP" | "CALIBRATION" | "TUTORIAL") {
      go(phase, phase === "IDLE" ? initialState : {});
    },
    start(options: {
      difficulty: Difficulty;
      missions: MissionKind[];
      /** 단추로 할 때는 멈추기가 쉬워서 경고를 줄인다. */
      warningScale?: number;
    }) {
      missions = options.missions;
      warningScale = options.warningScale ?? 1;
      reactions.length = 0;
      strikeReadyAt = clock;
      lastMission = null;
      usedMissions = [];
      const { phase } = state;
      state = { ...initialState, phase, difficulty: options.difficulty };
      enterSector(1);
      set({ allowed: plan.allowed });
      toCountdown();
    },
    pause,
    /** 멈췄던 판을 이어 간다. 기준을 다시 맞춘 뒤에도 기록은 그대로다. */
    resume() {
      if (state.phase === "PAUSED" || state.phase === "TUTORIAL") toCountdown();
    },
    /** 여기까지의 기록으로 끝낸다. */
    finish() {
      if (!isPlaying(state.phase) && state.phase !== "PAUSED" && state.phase !== "CLEAR") {
        return;
      }
      go("RESULT", { outcome: "left", speed: 0, pausedBy: null });
      deps.emit("result", state);
    },
    update(dt: number, input: MotionInput) {
      const { phase } = state;
      if (phase === "COUNTDOWN") {
        countdownLeft -= dt;
        const before = Math.ceil(state.phaseLeftMs / 1000);
        set({ phaseLeftMs: Math.max(0, countdownLeft) });
        if (countdownLeft <= 0) toMove();
        else if (Math.ceil(countdownLeft / 1000) < before) {
          deps.emit("countdown", state);
        }
        return;
      }
      if (phase === "GAME_OVER" || phase === "CLEAR") {
        clock += dt;
        set({ phaseLeftMs: Math.max(0, phaseUntil - clock) });
        if (clock < phaseUntil) return;
        if (phase === "GAME_OVER") {
          go("RESULT");
          deps.emit("result", state);
        } else {
          enterSector(state.sector + 1);
          toCountdown();
        }
        return;
      }
      if (!isPlaying(phase)) return;

      const { sensor } = input;
      if (sensor === "covered" || sensor === "lost" || sensor === "unstable") {
        pause(sensor);
        return;
      }
      clock += dt;
      set({
        survivedMs: state.survivedMs + dt,
        // 시키는 자세를 하는 동안에는 탈출 시간이 줄지 않는다.
        timeLeftMs: state.timeLeftMs - (phase === "MISSION" ? 0 : dt),
      });
      updatePhase(dt, input);
      if (isPlaying(state.phase)) {
        if (state.timeLeftMs <= 0) {
          set({ timeLeftMs: 0 });
          gameOver("time");
        } else {
          set({ phaseLeftMs: Math.max(0, phaseUntil - clock) });
        }
      }
    },
  };
}

export type StealthGame = ReturnType<typeof createStealthGame>;
