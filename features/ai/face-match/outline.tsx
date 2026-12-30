import { OUTLINES, type RegionId } from "@/engines/face/landmarks";
import { cn } from "@/lib/utils";

/** 첫 번째 얼굴은 라임, 두 번째 얼굴은 살구색으로 끝까지 구분한다. */
export const FACE_COLORS = ["#D9FF72", "#FFB68F"] as const;

export function outlinePath(
  points: readonly number[],
  closed: boolean,
  at: (index: number) => readonly [number, number],
) {
  const line = points
    .map((index) => at(index).map((value) => value.toFixed(2)).join(" "))
    .join("L");
  return `M${line}${closed ? "Z" : ""}`;
}

/** 특징점을 이은 얼굴 선. 실제로 찾은 좌표만 그린다. */
export function FaceOutline({
  at,
  color,
  region = null,
  animated = false,
}: {
  at: (index: number) => readonly [number, number];
  color: string;
  /** 정하면 그 부위만 그린다. */
  region?: RegionId | null;
  animated?: boolean;
}) {
  return OUTLINES.filter((outline) => !region || outline.region === region).map(
    ({ points, closed }) => (
      <path
        key={points[0]}
        d={outlinePath(points, closed, at)}
        pathLength={1}
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeLinecap="round"
        className={cn(animated && "face-line")}
      />
    ),
  );
}
