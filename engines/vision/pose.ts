import type { Region } from "./motion.ts";

/** MediaPipe 자세 모델의 점 33개 가운데 쓰는 것. 왼쪽·오른쪽은 화면이 아니라 사람 기준이다. */
export const POSE = {
  nose: 0,
  leftEar: 7,
  rightEar: 8,
  mouthLeft: 9,
  mouthRight: 10,
  leftShoulder: 11,
  rightShoulder: 12,
  leftWrist: 15,
  rightWrist: 16,
  leftIndex: 19,
  rightIndex: 20,
  leftHip: 23,
  rightHip: 24,
} as const;

export interface PosePoint {
  x: number;
  y: number;
  /** 화면 안에서 가려지지 않고 보일 확률. */
  visibility: number;
  /** 화면 안에 있을 확률. 모델이 주지 않으면 없다. */
  presence?: number;
}

/** 영상이 4:3이라 가로 0.1과 세로 0.1의 실제 길이가 다르다. */
const ASPECT = 4 / 3;
const SEEN = 0.5;
/** 어깨너비의 이만큼 위로 손목이 올라가야 든 것으로 본다. */
const RAISED = 0.25;
export const TILT_DEGREES = 14;

export const isPresent = (pose: readonly PosePoint[] | null) =>
  !!pose &&
  [POSE.nose, POSE.leftShoulder, POSE.rightShoulder].every((index) => {
    const { x, y, visibility } = pose[index];
    return visibility > SEEN && x > 0 && x < 1 && y > 0 && y < 1;
  });

export function shoulderWidth(pose: readonly PosePoint[]) {
  const left = pose[POSE.leftShoulder];
  const right = pose[POSE.rightShoulder];
  return Math.hypot((left.x - right.x) * ASPECT, left.y - right.y);
}

/** 손목이 어깨보다 충분히 위에 있는지. 화면 밖으로 나간 손은 알 수 없으니 내린 것으로 본다. */
export function raisedHands(pose: readonly PosePoint[]) {
  const line =
    Math.min(pose[POSE.leftShoulder].y, pose[POSE.rightShoulder].y) -
    shoulderWidth(pose) * RAISED;
  const up = (index: number) =>
    pose[index].visibility > SEEN && pose[index].y < line;
  return { left: up(POSE.leftWrist), right: up(POSE.rightWrist) };
}

/** 고개가 기운 각도. 사람 기준 왼쪽으로 기울이면 양수다. 어깨가 기운 만큼은 뺀다. */
export function headTilt(pose: readonly PosePoint[]) {
  const angle = (a: PosePoint, b: PosePoint) =>
    (Math.atan2(a.y - b.y, Math.abs(a.x - b.x) * ASPECT) * 180) / Math.PI;
  return (
    angle(pose[POSE.leftEar], pose[POSE.rightEar]) -
    angle(pose[POSE.leftShoulder], pose[POSE.rightShoulder])
  );
}

/** 어느 손이든 손끝이 원 안에 있는지. 원은 거울처럼 뒤집어 보여 주는 화면의 좌표다. */
export function reaches(
  pose: readonly PosePoint[],
  target: { x: number; y: number; radius: number },
) {
  return [POSE.leftIndex, POSE.rightIndex, POSE.leftWrist, POSE.rightWrist].some(
    (index) => {
      const { x, y, visibility } = pose[index];
      return (
        visibility > SEEN &&
        Math.hypot((1 - x - target.x) * ASPECT, y - target.y) < target.radius
      );
    },
  );
}

const gap = (a: PosePoint, b: { x: number; y: number }) =>
  Math.hypot((a.x - b.x) * ASPECT, a.y - b.y);
const seenPoints = (pose: readonly PosePoint[], ...indexes: number[]) =>
  indexes.map((index) => pose[index]).filter(({ visibility }) => visibility > SEEN);

/** 어느 손이든 입 가까이 있는지. */
export function handToMouth(pose: readonly PosePoint[]) {
  const [a, b] = [pose[POSE.mouthLeft], pose[POSE.mouthRight]];
  const mouth = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const near = shoulderWidth(pose) * 0.3;
  return seenPoints(pose, POSE.leftIndex, POSE.rightIndex).some((hand) => gap(hand, mouth) < near);
}

/** 두 손이 각각 귀보다 위, 머리 가까이에 있는지. */
export function handsOnHead(pose: readonly PosePoint[]) {
  const near = shoulderWidth(pose) * 0.45;
  return (
    [
      [POSE.leftIndex, POSE.leftWrist, POSE.leftEar],
      [POSE.rightIndex, POSE.rightWrist, POSE.rightEar],
    ] as const
  ).every(([index, wrist, ear]) =>
    seenPoints(pose, index, wrist).some(
      (hand) => hand.y < pose[ear].y && gap(hand, pose[ear]) < near,
    ),
  );
}

/** 두 손목이 몸 앞에서 서로 엇갈렸는지. */
export function crossedArms(pose: readonly PosePoint[]) {
  const [left, right] = [pose[POSE.leftWrist], pose[POSE.rightWrist]];
  if (left.visibility < SEEN || right.visibility < SEEN) return false;
  const unit = shoulderWidth(pose);
  const shoulders = (pose[POSE.leftShoulder].y + pose[POSE.rightShoulder].y) / 2;
  const front = ({ y }: PosePoint) => y > pose[POSE.nose].y - unit * 0.5 && y < shoulders + unit;
  // 평소에는 사람의 왼손이 카메라 영상의 오른쪽에 있다.
  return (right.x - left.x) * ASPECT > unit * 0.15 && front(left) && front(right);
}

/** 처음 자세보다 머리가 옮겨 간 거리. x는 사람 기준 왼쪽, y는 아래쪽이 양수다. */
export function headShift(from: readonly PosePoint[], to: readonly PosePoint[]) {
  return {
    x: (to[POSE.nose].x - from[POSE.nose].x) * ASPECT,
    y: to[POSE.nose].y - from[POSE.nose].y,
  };
}

/** 든 손의 가로 자리. 어깨 위로 든 손이 없으면 null. */
export function wavingHand(pose: readonly PosePoint[]) {
  const { left, right } = raisedHands(pose);
  if (!left && !right) return null;
  return pose[left ? POSE.leftWrist : POSE.rightWrist].x * ASPECT;
}

/** 사람이 있는 네모. 움직임은 이 안에서만 판정해 지나가는 사람과 배경을 뺀다. */
export function bodyRegion(pose: readonly PosePoint[]): Region {
  const unit = shoulderWidth(pose);
  const seen = pose.filter(({ visibility }) => visibility > SEEN);
  const xs = seen.map(({ x }) => x);
  const left = Math.max(0, Math.min(...xs) - (unit * 0.35) / ASPECT);
  const right = Math.min(1, Math.max(...xs) + (unit * 0.35) / ASPECT);
  const top = Math.max(0, Math.min(...seen.map(({ y }) => y)) - unit * 0.45);
  const bottom = Math.min(1, Math.max(...seen.map(({ y }) => y)) + unit * 0.3);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export function blendRegion(from: Region, to: Region, amount: number): Region {
  const mix = (a: number, b: number) => a + (b - a) * amount;
  return {
    x: mix(from.x, to.x),
    y: mix(from.y, to.y),
    width: mix(from.width, to.width),
    height: mix(from.height, to.height),
  };
}
