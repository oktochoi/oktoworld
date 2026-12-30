import {
  TILT_DEGREES,
  headTilt,
  isPresent,
  raisedHands,
  reaches,
  type PosePoint,
} from "../../../engines/vision/pose.ts";

export type MissionKind =
  | "left-hand"
  | "right-hand"
  | "both-hands"
  | "tilt-left"
  | "tilt-right"
  | "reach"
  | "hold";

export interface Mission {
  kind: MissionKind;
  /** 이 시간만큼 이어서 해내면 통과한다. */
  holdMs: number;
  /** 손을 넣을 원. 거울처럼 뒤집은 화면의 0~1 좌표다. */
  target: { x: number; y: number; radius: number } | null;
}

export const MISSION_TEXT: Record<MissionKind, string> = {
  "left-hand": "왼손만 드세요",
  "right-hand": "오른손만 드세요",
  "both-hands": "두 손을 드세요",
  "tilt-left": "고개를 왼쪽으로 기울이세요",
  "tilt-right": "고개를 오른쪽으로 기울이세요",
  reach: "파란 원에 손을 넣으세요",
  hold: "두 손을 들고 버티세요",
};

/** 앉아서도 할 수 있고 상체만 보여도 판별되는 것만 골랐다. */
export const CAMERA_MISSIONS: MissionKind[] = [
  "left-hand",
  "right-hand",
  "both-hands",
  "tilt-left",
  "tilt-right",
  "reach",
  "hold",
];
export const KEY_MISSIONS: MissionKind[] = [
  "left-hand",
  "right-hand",
  "both-hands",
  "hold",
];

export function makeMission(kind: MissionKind, random: () => number): Mission {
  return {
    kind,
    holdMs: kind === "hold" ? 2400 : 600,
    target:
      kind === "reach"
        ? {
            // 얼굴이 있는 가운데를 피해 양옆에 둔다.
            x: random() < 0.5 ? 0.14 + random() * 0.08 : 0.78 + random() * 0.08,
            y: 0.24 + random() * 0.26,
            radius: 0.13,
          }
        : null,
  };
}

export function poseMatches(
  { kind, target }: Mission,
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
      return !!target && reaches(pose, target);
  }
}

/** 카메라 없이 할 때 누르고 있는 단추. */
export type KeyPose = "left" | "right" | "both" | null;

export function keyMatches({ kind }: Mission, key: KeyPose): boolean {
  if (kind === "left-hand") return key === "left";
  if (kind === "right-hand") return key === "right";
  return key === "both";
}
