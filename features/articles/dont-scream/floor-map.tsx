import { DOORS, H, PROPS, ROOMS, W } from "@/engines/scream/map";
import { ORANGE } from "../gravity/plot";

export const CELL = 10;
export const [MAP_W, MAP_H] = [W * CELL, H * CELL];
const solid = PROPS.filter((p) => p.tall > 1.4);
/** 게임의 지하 3층 그대로. 닫힌 문은 주황, 열린 문은 빈 테두리다. */
export function FloorMap({ shut }: { shut: (door: number) => boolean }) {
  return (
    <>
      <rect width={MAP_W} height={MAP_H} fill="#C9CCDA" />
      {ROOMS.map((r) => <rect key={r.id} x={r.x * CELL} y={r.y * CELL} width={r.w * CELL} height={r.h * CELL} fill="#fff" />)}
      {solid.map((p, i) => <rect key={i} x={p.x * CELL} y={p.y * CELL} width={p.w * CELL} height={p.h * CELL} fill="#E4E6EF" />)}
      {DOORS.map((d, i) => d.cells.map(([x, y]) => <rect key={`${d.id}${x}`} x={x * CELL + 0.5} y={y * CELL + 0.5} width={CELL - 1} height={CELL - 1} fill={shut(i) ? ORANGE : "#fff"} stroke={ORANGE} strokeWidth="1" />))}
      {ROOMS.filter((r) => r.w > 5 && r.h > 2).map((r) => <text key={r.id} x={(r.x + r.w / 2) * CELL} y={(r.y + r.h) * CELL - 5} textAnchor="middle" fontSize="11" fontWeight="600" fill="#151723" opacity=".7">{r.name}</text>)}
    </>
  );
}
