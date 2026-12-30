import type { MissionKind } from "./missions";

type Point = [number, number];
interface Drawing {
  /** 화면 왼쪽 팔과 오른쪽 팔의 팔꿈치와 손. 거울처럼 내 왼팔이 왼쪽에 보인다. */
  left?: [Point, Point];
  right?: [Point, Point];
  tilt?: number;
  shift?: Point;
  extra?: string;
}

const DOWN = { left: [[17, 62], [18, 76]], right: [[63, 62], [62, 76]] } satisfies Drawing;
const UP = { left: [[12, 36], [16, 14]], right: [[68, 36], [64, 14]] } satisfies Drawing;

const DRAWINGS: Partial<Record<MissionKind, Drawing>> = {
  "left-hand": { ...DOWN, left: UP.left },
  "right-hand": { ...DOWN, right: UP.right },
  "both-hands": UP,
  hold: UP,
  "tilt-left": { ...DOWN, tilt: -34 },
  "tilt-right": { ...DOWN, tilt: 34 },
  hush: { ...DOWN, right: [[62, 62], [43, 35]] },
  "hands-on-head": { left: [[12, 30], [32, 14]], right: [[68, 30], [48, 14]] },
  cross: { left: [[20, 66], [54, 48]], right: [[60, 66], [26, 48]] },
  "dodge-left": { ...DOWN, shift: [-12, 0], extra: "M58 4V78" },
  "dodge-right": { ...DOWN, shift: [12, 0], extra: "M22 4V78" },
  duck: { ...DOWN, shift: [0, 16], extra: "M4 16H76" },
  still: DOWN,
  wave: { ...DOWN, right: UP.right, extra: "M52 6C56 2 72 2 76 6" },
  flap: { ...UP, extra: "M6 26V50M2 45L6 51L10 45M74 26V50M70 45L74 51L78 45" },
};

export const hasFigure = (kind: MissionKind) => kind in DRAWINGS;

/** 어떤 자세인지 한눈에 보이는 그림. 글을 다 읽기 전에 따라 할 수 있게 한다. */
export function MissionFigure({ kind, className }: { kind: MissionKind; className?: string }) {
  const drawing = DRAWINGS[kind];
  if (!drawing) return null;
  const { left, right, tilt = 0, shift = [0, 0], extra } = drawing;
  const arm = (from: Point, [elbow, hand]: [Point, Point]) =>
    `M${from.join(" ")}L${elbow.join(" ")}L${hand.join(" ")}`;
  return (
    <svg viewBox="0 0 80 80" aria-hidden="true" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {extra && <path d={extra} stroke="#FF8096" strokeWidth="4" />}
      <g transform={`translate(${shift.join(" ")})`} stroke="#fff" strokeWidth="6">
        <path d="M24 48Q40 40 56 48V80H24z" fill="#52B8FF" stroke="none" />
        <g transform={`rotate(${tilt} 40 46)`} stroke="none">
          <ellipse cx="40" cy="27" rx="10" ry="12.5" fill="#fff" />
          <path d="M35.5 26V28M44.5 26V28" stroke="#090D14" strokeWidth="3" />
        </g>
        {[left && arm([25, 49], left), right && arm([55, 49], right)].map(
          (d, index) =>
            d && (
              <g key={index}>
                <path d={d} stroke="#090D14" strokeWidth="11" />
                <path d={d} />
              </g>
            ),
        )}
      </g>
    </svg>
  );
}
