import { mad, median, percentile } from "./robust.ts";

/**
 * 사람과 방마다 다른 움직임의 크기를 같은 눈금으로 바꾼다.
 * 가만히 있을 때 잰 값으로 '멈춤'의 기준을, 가볍게 움직일 때 잰 값으로 '힘껏'의 기준을 정한다.
 */
export interface MotionProfile {
  /** 가만히 있어도 나오는 값. */
  noise: number;
  /** 이보다 크면 움직였다고 본다. */
  freezeAt: number;
  /** 이만큼 움직이면 가장 빠르게 나아간다. */
  fullAt: number;
}

/** 이 아래는 카메라가 아무리 조용해도 사람의 떨림과 구분되지 않는다. */
export const MIN_FREEZE = 0.015;
/** 가만히 있을 때 이보다 많이 움직이면 기준을 정할 수 없다. */
export const MAX_STILL = 0.08;

/** MAD를 표준편차와 같은 크기로 맞추는 값. */
const NORMAL_MAD = 1.4826;

export type ProfileProblem = "noisy" | "weak";

/**
 * 가만히 있을 때의 값에서 '움직였다'의 경계를 정한다. 재는 동안 한 번 움찔해도
 * 중앙값과 MAD는 거의 바뀌지 않는다. 노이즈가 0에 붙어 MAD가 0이면 최소값을 쓴다.
 */
export const freezeThreshold = (still: readonly number[]) =>
  Math.max(MIN_FREEZE, median(still) + 6 * NORMAL_MAD * mad(still));

export function makeProfile(
  still: readonly number[],
  moving: readonly number[],
): { profile: MotionProfile } | { problem: ProfileProblem } {
  const noise = median(still);
  const freezeAt = freezeThreshold(still);
  if (freezeAt > MAX_STILL) return { problem: "noisy" };
  const strong = percentile(moving, 0.7);
  if (strong < freezeAt * 1.6) return { problem: "weak" };
  return { profile: { noise, freezeAt, fullAt: Math.max(strong, freezeAt * 2.5) } };
}

/** 1이면 멈춤 기준에 닿은 것이고, 클수록 크게 움직인 것이다. */
export const stillness = (ratio: number, { freezeAt }: MotionProfile) =>
  ratio / freezeAt;

/** 나아가는 데 쓰는 0~1 값. 아무리 크게 움직여도 1을 넘지 않는다. */
export const effort = (ratio: number, { freezeAt, fullAt }: MotionProfile) =>
  Math.min(1, Math.max(0, (ratio - freezeAt * 0.7) / (fullAt - freezeAt * 0.7)));

/** 이만큼 이어서 움직이면 들킨다. 크게 움직이면 더 빨리 찬다. */
export const SUSPICION_MS = 420;
const COOL_MS = 700;
const MAX_WEIGHT = 2.2;

/**
 * 한 장면만 보고 판정하지 않는다. 기준을 넘은 시간을 모으고, 멈추면 천천히 비운다.
 * level은 stillness의 값이다. 0~1의 의심을 돌려준다.
 */
export function accumulate(suspicion: number, level: number, dt: number) {
  const change =
    level > 1
      ? (dt / SUSPICION_MS) * Math.min(MAX_WEIGHT, 0.6 + (level - 1) * 0.8)
      : -dt / COOL_MS;
  return Math.min(1, Math.max(0, suspicion + change));
}
