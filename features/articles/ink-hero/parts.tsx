import type { P } from "@/engines/ink/geometry";
import type { Level } from "@/engines/ink/level";
import { THICK } from "@/engines/ink/materials";
import { INK } from "../gravity/plot";

/** 그림 한 칸(1m)의 크기. 세로는 위가 +다. */
export const U = 40;
export const px = (x: number) => Math.round(x * U * 10) / 10;
/** 높이 h미터짜리 그림에서 y의 자리. */
export const py = (y: number, h: number) => Math.round((h - y) * U * 10) / 10;
export const road = (points: readonly P[], h: number) => points.map(([x, y]) => `${px(x)},${py(y, h)}`).join(" ");
export const RED = "#D63F55";
export const GREEN = "#2E7D4F";
export const CORAL = "#FF8C92";
export const SKY = "#CFEBFB";
export const Ball = ({ x, y, r, h, fill = CORAL, turn }: { x: number; y: number; r: number; h: number; fill?: string; turn?: number }) => (
  <g>
    <circle cx={px(x)} cy={py(y, h)} r={r * U} fill={fill} stroke={INK} strokeWidth="2" />
    {turn !== undefined && <line x1={px(x)} y1={py(y, h)} x2={px(x + Math.cos(turn) * r)} y2={py(y + Math.sin(turn) * r, h)} stroke={INK} strokeWidth="2" />}
  </g>
);
/** 무게중심 표시. 게임과 같은 네 조각 원이다. */
export const Center = ({ x, y, h }: { x: number; y: number; h: number }) => (
  <g transform={`translate(${px(x)} ${py(y, h)})`}>
    <circle r="7" fill="#fff" />
    <path d="M0 0V-7A7 7 0 0 1 7 0zM0 0V7A7 7 0 0 1 -7 0z" fill={RED} />
    <circle r="7" fill="none" stroke={INK} strokeWidth="1.5" />
  </g>
);
/** 층의 뼈대만 그린다. 글에서는 무엇이 어디 있는지만 보이면 된다. */
export function Bones({ level, h = 11 }: { level: Level; h?: number }) {
  return (
    <>
      <rect width={10 * U} height={h * U} fill={SKY} />
      {level.items.map((i, k) => {
        if (i.t === "land") return <polygon key={k} points={road(i.p, h)} fill="#C98F62" stroke={INK} strokeWidth="2" />;
        if (i.t === "rock" || i.t === "ball") return <Ball key={k} x={i.x} y={i.y} r={i.r} h={h} fill={i.t === "rock" ? "#9AA3B5" : "#FFCA45"} />;
        if (i.t === "crate") return <rect key={k} x={px(i.x - i.w / 2)} y={py(i.y + i.h / 2, h)} width={i.w * U} height={i.h * U} fill="#E3B26B" stroke={INK} strokeWidth="2" />;
        if (i.t === "domino") return <rect key={k} x={px(i.x - 0.1)} y={py(i.y + i.h, h)} width={0.2 * U} height={i.h * U} fill="#fff" stroke={INK} strokeWidth="1.5" />;
        if (i.t === "gate") return <rect key={k} x={px(i.x - 0.14)} y={py(i.y + i.h, h)} width={0.28 * U} height={i.h * U} fill="#7A5AC9" stroke={INK} strokeWidth="1.5" />;
        if (i.t === "cage") return <rect key={k} x={px(i.x - 0.72)} y={py(i.y + 1.5, h)} width={1.44 * U} height={1.5 * U} fill="none" stroke={INK} strokeWidth="3" strokeDasharray="3 8" />;
        if (i.t === "bell") return <Ball key={k} x={i.x} y={i.y} r={0.42} h={h} fill="#FFCA45" />;
        if (i.t === "nest") return <path key={k} d={`M${px(i.x - 0.7)} ${py(i.y + 0.25, h)}q${0.7 * U} ${0.5 * U} ${1.4 * U} 0`} fill="none" stroke="#8A5A30" strokeWidth="6" strokeLinecap="round" />;
        if (i.t === "plank") return <rect key={k} x={px(i.x - i.w / 2)} y={py(i.y + 0.11, h)} width={i.w * U} height={0.22 * U} fill="#E3B277" stroke={INK} strokeWidth="1.5" transform={`rotate(${(-(i.a ?? 0) * 180) / Math.PI} ${px(i.x)} ${py(i.y, h)})`} />;
        if (i.t === "cloud") return <ellipse key={k} cx={px(i.x)} cy={py(i.y + 0.3, h)} rx={Math.max(0.9, i.w / 2) * U} ry={0.5 * U} fill="#8B93B8" stroke={INK} strokeWidth="2" />;
        if (i.t === "sea") return <rect key={k} y={py(i.y, h)} width={10 * U} height={i.y * U} fill="#55B9E8" opacity=".7" />;
        return null;
      })}
      {level.octos.map((o, k) => <Ball key={k} x={o.x} y={o.y} r={0.42} h={h} />)}
    </>
  );
}
export const Line = ({ points, h, color = INK, width = THICK * U, opacity = 1 }: { points: readonly P[]; h: number; color?: string; width?: number; opacity?: number }) => (
  <polyline points={road(points, h)} fill="none" stroke={color} strokeWidth={width} strokeOpacity={opacity} strokeLinecap="round" strokeLinejoin="round" />
);
