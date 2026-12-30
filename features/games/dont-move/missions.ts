import {
  TILT_DEGREES,
  crossedArms,
  headShift,
  headTilt,
  handsOnHead,
  handToMouth,
  isPresent,
  raisedHands,
  reaches,
  shoulderWidth,
  wavingHand,
  type PosePoint,
} from "../../../engines/vision/pose.ts";

export type MissionKind =
  | "left-hand"
  | "right-hand"
  | "both-hands"
  | "tilt-left"
  | "tilt-right"
  | "reach"
  | "hold"
  | "hush"
  | "hands-on-head"
  | "cross"
  | "dodge-left"
  | "dodge-right"
  | "duck"
  | "still"
  | "wave"
  | "flap"
  | "chase"
  | "code"
  | "mash";

export interface Target {
  x: number;
  y: number;
  radius: number;
}

export type KeyPose = "left" | "right" | "both" | null;

export interface Mission {
  kind: MissionKind;
  /** 이 시간만큼 이어서 해내면 통과한다. 횟수를 세는 미션에서는 쓰지 않는다. */
  holdMs: number;
  /** 횟수를 세는 미션에서 몇 번 해야 하는지. 0이면 버티는 미션이다. */
  steps: number;
  /** 여러 동작이 필요한 미션에 더 주는 시간. */
  extraMs: number;
  /** 손을 넣을 원들. 거울처럼 뒤집은 화면의 0~1 좌표다. */
  targets: Target[];
  /** 카메라 없이 할 때 차례로 누를 단추. */
  keys: Exclude<KeyPose, null>[];
}

export const MISSION_TEXT: Record<MissionKind, string> = {
  "left-hand": "왼손만 드세요",
  "right-hand": "오른손만 드세요",
  "both-hands": "두 손을 드세요",
  "tilt-left": "고개를 왼쪽으로 기울이세요",
  "tilt-right": "고개를 오른쪽으로 기울이세요",
  reach: "파란 원에 손을 넣으세요",
  hold: "두 손을 들고 버티세요",
  hush: "쉿! 손을 입에 대세요",
  "hands-on-head": "두 손을 머리에 얹으세요",
  cross: "두 팔로 X를 만드세요",
  "dodge-left": "레이저예요! 왼쪽으로 피하세요",
  "dodge-right": "레이저예요! 오른쪽으로 피하세요",
  duck: "머리 위로 레이저! 몸을 숙이세요",
  still: "함정이에요! 꼼짝하지 마세요",
  wave: "손을 들고 크게 흔드세요",
  flap: "두 팔을 세 번 들었다 내리세요",
  chase: "움직이는 원을 손으로 쫓으세요",
  code: "원을 차례대로 짚으세요",
  mash: "문이 닫혀요! 빠르게 두드리세요",
};

/** 앉아서도 할 수 있고 상체만 보여도 판별되는 것만 골랐다. 뒤로 갈수록 나중 구역에서 나온다. */
export const CAMERA_MISSIONS: MissionKind[] = [
  "left-hand",
  "right-hand",
  "both-hands",
  "hush",
  "hands-on-head",
  "reach",
  "dodge-left",
  "dodge-right",
  "wave",
  "tilt-left",
  "tilt-right",
  "still",
  "duck",
  "cross",
  "hold",
  "flap",
  "code",
  "chase",
];
export const KEY_MISSIONS: MissionKind[] = [
  "left-hand",
  "right-hand",
  "both-hands",
  "mash",
  "still",
  "code",
  "hold",
];

/** 첫 구역은 앞의 절반만 쓰고, 세 번째 구역부터는 전부 나온다. */
export const missionPool = (missions: readonly MissionKind[], sector: number) =>
  missions.slice(0, Math.ceil(missions.length * Math.min(1, 0.3 + sector * 0.25)));

/** 세 번째 구역부터는 미션이 잇달아 나올 수 있다. */
export const chainLength = (sector: number, random: () => number) =>
  sector >= 3 && random() < Math.min(0.7, 0.2 + sector * 0.08) ? (sector >= 6 ? 3 : 2) : 1;

const HOLD_MS: Partial<Record<MissionKind, number>> = {
  hold: 2400,
  still: 2600,
  chase: 2200,
  "dodge-left": 450,
  "dodge-right": 450,
  duck: 450,
};
const STEPS: Partial<Record<MissionKind, number>> = { wave: 4, flap: 5, code: 3, mash: 10 };
const EXTRA_MS: Partial<Record<MissionKind, number>> = { code: 2500, flap: 2500, chase: 2500, still: 500 };
const KEY_POSES = ["left", "both", "right"] as const;

export function makeMission(kind: MissionKind, random: () => number): Mission {
  // 얼굴이 있는 가운데를 피해 양옆에 둔다.
  const circle = (left: boolean): Target => ({
    x: left ? 0.14 + random() * 0.08 : 0.78 + random() * 0.08,
    y: 0.24 + random() * 0.26,
    radius: 0.13,
  });
  const first = random() < 0.5;
  let targets: Target[] = [];
  if (kind === "reach") targets = [circle(first)];
  if (kind === "code") targets = [circle(first), circle(!first), circle(first)];
  if (kind === "chase") targets = [{ x: first ? 0.2 : 0.8, y: 0.38, radius: 0.16 }];
  const keys: Mission["keys"] = [];
  while (kind === "code" && keys.length < STEPS.code!) {
    const options = KEY_POSES.filter((pose) => pose !== keys.at(-1));
    keys.push(options[Math.floor(random() * options.length)]);
  }
  return {
    kind,
    holdMs: HOLD_MS[kind] ?? 600,
    steps: STEPS[kind] ?? 0,
    extraMs: EXTRA_MS[kind] ?? 0,
    targets,
    keys,
  };
}

/** 지금 몇 번째 동작까지 했는지. */
export const stepOf = ({ steps }: Mission, progress: number) => Math.round(progress * steps);

/** 자세 한 장만 보고 알 수 있는 미션. 처음 자세와 비교해야 하는 것은 추적기가 맡는다. */
export function poseMatches(
  { kind, targets }: Mission,
  pose: readonly PosePoint[] | null,
): boolean {
  if (!pose || !isPresent(pose)) return false;
  const { left, right } = raisedHands(pose);
  switch (kind) {
    case "left-hand":
      return left && !right;
    case "right-hand":
      return right && !left;
    case "both-hands":
    case "hold":
      return left && right;
    case "tilt-left":
      return headTilt(pose) > TILT_DEGREES;
    case "tilt-right":
      return headTilt(pose) < -TILT_DEGREES;
    case "reach":
      return !!targets[0] && reaches(pose, targets[0]);
    case "hush":
      return handToMouth(pose);
    case "hands-on-head":
      return handsOnHead(pose);
    case "cross":
      return crossedArms(pose);
    default:
      return false;
  }
}

export function keyMatches({ kind }: Mission, key: KeyPose): boolean {
  if (kind === "left-hand") return key === "left";
  if (kind === "right-hand") return key === "right";
  if (kind === "both-hands" || kind === "hold") return key === "both";
  return false;
}

/** 버티는 미션은 held, 횟수를 세는 미션은 progress로 답한다. */
export interface MissionReading {
  held: boolean;
  progress?: number;
}

/** 몸을 어깨너비의 이만큼 옮겨야 피한 것으로 본다. */
const DODGE = 0.35;
const DUCK = 0.35;
/** 손을 흔든 폭이 어깨너비의 이만큼은 되어야 한 번으로 센다. */
const WAVE = 0.25;
const TOUCH_MS = 160;

/** 미션 하나를 처음부터 끝까지 지켜본다. 앞의 자세를 기억해야 하는 것을 여기서 처리한다. */
export function createMissionTracker(mission: Mission) {
  const { kind, steps, targets, keys } = mission;
  let elapsed = 0;
  let done = 0;
  let start: readonly PosePoint[] | null = null;
  let touching = 0;
  let turn: { at: number; direction: number } | null = null;
  let pressed = false;
  const origin = targets[0];

  const count = (): MissionReading => ({ held: false, progress: Math.min(1, done / steps) });
  const target = (): Target | null => {
    if (kind === "chase") {
      const angle = elapsed / 900;
      return {
        ...origin,
        x: origin.x + Math.sin(angle) * 0.05,
        y: origin.y + Math.sin(angle * 0.7) * 0.17,
      };
    }
    return targets[Math.min(done, targets.length - 1)] ?? null;
  };

  return {
    /** 지금 손을 넣을 원. */
    get target() {
      return target();
    },
    get done() {
      return done;
    },
    camera(dt: number, pose: readonly PosePoint[] | null, level: number): MissionReading {
      elapsed += dt;
      if (kind === "still") return { held: level < 1 };
      const seen = pose && isPresent(pose) ? pose : null;
      if (!seen) return steps ? count() : { held: false };
      start ??= seen;
      const unit = shoulderWidth(start);
      switch (kind) {
        case "dodge-left":
          return { held: headShift(start, seen).x > unit * DODGE };
        case "dodge-right":
          return { held: headShift(start, seen).x < -unit * DODGE };
        case "duck":
          return { held: headShift(start, seen).y > unit * DUCK };
        case "chase":
          return { held: reaches(seen, target()!) };
        case "code": {
          touching = reaches(seen, target()!) ? touching + dt : 0;
          if (touching >= TOUCH_MS && done < steps) {
            done += 1;
            touching = 0;
          }
          return count();
        }
        case "flap": {
          const { left, right } = raisedHands(seen);
          // 올림, 내림을 번갈아 다섯 번 바꾸면 세 번 든 것이다.
          const wantsUp = done % 2 === 0;
          if (done < steps && (wantsUp ? left && right : !left && !right)) done += 1;
          return count();
        }
        case "wave": {
          const x = wavingHand(seen);
          if (x === null) {
            turn = null;
            return count();
          }
          if (!turn) turn = { at: x, direction: 0 };
          const moved = x - turn.at;
          const direction = Math.sign(moved);
          if (direction === turn.direction) turn.at = x;
          else if (Math.abs(moved) > unit * WAVE) {
            // 방향이 바뀐 횟수를 센다.
            turn = { at: x, direction };
            if (done < steps) done += 1;
          }
          return count();
        }
        default:
          return { held: poseMatches(mission, seen) };
      }
    },
    keys(dt: number, key: KeyPose, held: boolean, level: number): MissionReading {
      elapsed += dt;
      const down = held || key !== null;
      const fresh = down && !pressed;
      pressed = down;
      if (kind === "still") return { held: !down && level < 1 };
      if (kind === "mash") {
        if (fresh && done < steps) done += 1;
        return count();
      }
      if (kind === "code") {
        // 틀린 단추를 누르면 처음부터 다시 한다.
        if (fresh && key && done < steps) done = key === keys[done] ? done + 1 : 0;
        return count();
      }
      return { held: keyMatches(mission, key) };
    },
  };
}

export type MissionTracker = ReturnType<typeof createMissionTracker>;
