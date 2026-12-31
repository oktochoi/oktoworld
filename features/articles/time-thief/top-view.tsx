import type { Plan } from "@/engines/heist/level";
import type { Blocks } from "@/engines/heist/sight";

export const TEAL = "#0E8F83";
export const VIOLET = "#7A4FD0";
export const RED = "#D92D4A";
/** 위에서 내려다본 전시실. 한 칸이 20이다. */
export const CELL = 20;
export function Floor({ plan, blocks }: { plan: Plan; blocks?: Blocks }) {
  const at = (x: number, y: number) => y * plan.w + x;
  const tiles = (test: (k: number, i: number) => boolean) => {
    let d = "";
    for (let y = 0; y < plan.h; y++) for (let x = 0; x < plan.w; x++) if (test(plan.cells[at(x, y)], at(x, y))) d += `M${x * CELL} ${y * CELL}h${CELL}v${CELL}h-${CELL}z`;
    return d;
  };
  const rounds = [];
  for (let y = 0; y < plan.h; y++) for (let x = 0; x < plan.w; x++) if (plan.cells[at(x, y)] === 2 || plan.cells[at(x, y)] === 3) rounds.push([x + 0.5, y + 0.5]);
  return (
    <>
      <rect width={plan.w * CELL} height={plan.h * CELL} fill="#F8F8F3" />
      <path d={tiles((_, i) => (i % plan.w) % 2 === Math.floor(i / plan.w) % 2)} fill="#ECEAF4" />
      <path d={tiles((k) => k === 1 || k === 5)} fill="#3B4270" />
      <path d={tiles((k) => k === 4)} fill="#B9BAD0" />
      {blocks && <path d={tiles((_, i) => blocks.shut[i] === 1)} fill="#D9A441" />}
      {rounds.map(([x, y]) => <circle key={`${x},${y}`} cx={x * CELL} cy={y * CELL} r={0.36 * CELL} fill="#8D92B8" />)}
    </>
  );
}
export function Person({ x, y, dir = 0, color, faded }: { x: number; y: number; dir?: number; color: string; faded?: boolean }) {
  return (
    <g transform={`translate(${x * CELL} ${y * CELL}) rotate(${(dir * 180) / Math.PI})`} opacity={faded ? 0.6 : 1}>
      <circle r={7} fill={color} stroke="#fff" strokeWidth="1.5" />
      <path d="M3-3L8 0L3 3" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}
