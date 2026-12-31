import { Heap } from "../maze/heap.ts";
import { DOORS, H, W, at, cellOf, centerOf, facility } from "./map.ts";

/** 문이 지금 막고 있는지. 문 번호로 묻는다. */
export type Shut = (door: number) => boolean;
const NEAR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]] as const;
const free = (x: number, y: number, pass: (door: number) => boolean) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return false;
  const cell = at(x, y);
  return !facility.wall[cell] && !facility.blocked[cell] && (facility.door[cell] < 0 || pass(facility.door[cell]));
};
/** 막힌 칸이면 가장 가까운 빈칸으로. */
export function settle(x: number, y: number, pass: (door: number) => boolean = () => true): number {
  let best = -1;
  let least = Infinity;
  const [cx, cy] = [Math.floor(x), Math.floor(y)];
  for (let r = 0; r < 5 && best < 0; r++)
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r || !free(cx + i, cy + j, pass)) continue;
        const d = Math.hypot(cx + i + 0.5 - x, cy + j + 0.5 - y);
        if (d < least) {
          least = d;
          best = at(cx + i, cy + j);
        }
      }
  return best;
}
const g = new Float64Array(W * H);
const from = new Int32Array(W * H);

/**
 * A*. 여덟 방향으로 가되 모서리를 비스듬히 자르지 않는다. 닫힌 문은 열고 갈 수 있지만 그만큼 늦는다.
 * pass가 거짓인 문(잠긴 문)은 벽이다. 못 가면 null.
 */
export function route(sx: number, sy: number, tx: number, ty: number, pass: (door: number) => boolean, shut: Shut): number[] | null {
  const start = settle(sx, sy, pass);
  const goal = settle(tx, ty, pass);
  if (start < 0 || goal < 0) return null;
  const [gx, gy] = [goal % W, Math.floor(goal / W)];
  const h = (cell: number) => {
    const dx = Math.abs((cell % W) - gx);
    const dy = Math.abs(Math.floor(cell / W) - gy);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };
  g.fill(Infinity);
  from.fill(-1);
  g[start] = 0;
  const open = new Heap(W * H);
  open.push(start, h(start));
  while (open.size) {
    const cell = open.pop();
    if (cell === goal) {
      const path = [cell];
      while (from[path[0]] >= 0) path.unshift(from[path[0]]);
      return path;
    }
    const [x, y] = [cell % W, Math.floor(cell / W)];
    for (const [dx, dy, d] of NEAR) {
      if (!free(x + dx, y + dy, pass)) continue;
      if (dx && dy && (!free(x + dx, y, pass) || !free(x, y + dy, pass))) continue;
      const next = at(x + dx, y + dy);
      const gate = facility.door[next];
      const cost = g[cell] + d + (gate >= 0 && shut(gate) ? 2 : 0);
      if (cost >= g[next] - 1e-9) continue;
      g[next] = cost;
      from[next] = cell;
      open.push(next, cost + h(next));
    }
  }
  return null;
}
/** 두 점 사이가 벽이나 닫힌 문 없이 트여 있는가. 지나는 벽의 수를 세어 돌려준다. */
export function walls(ax: number, ay: number, bx: number, by: number, shut: Shut): number {
  const d = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(1, Math.ceil(d / 0.12));
  let count = 0;
  let inside = false;
  for (let i = 1; i < steps; i++) {
    const cell = cellOf(ax + ((bx - ax) * i) / steps, ay + ((by - ay) * i) / steps);
    const solid = !!facility.wall[cell] || (facility.door[cell] >= 0 && shut(facility.door[cell]));
    if (solid && !inside) count++;
    inside = solid;
  }
  return count;
}
export const sees = (ax: number, ay: number, bx: number, by: number, shut: Shut) => walls(ax, ay, bx, by, shut) === 0;
export { DOORS, centerOf };
