import { COLUMN, LOW, PIT, STATUE, VOID, WALL, type Plan } from "./level.ts";

/** 빛과 눈길을 막는 것. 기둥과 조각상은 원, 벽과 닫힌 문은 칸 전체, 상자는 작은 네모다. */
export const COLUMN_R = 0.36;
export const STATUE_R = 0.4;
export const CRATE_R = 0.42;
export interface Blocks {
  plan: Plan;
  /** 닫힌 문이 있는 칸. */
  shut: Uint8Array;
  crates: Float64Array;
  count: number;
}
const circle = (ox: number, oy: number, dx: number, dy: number, cx: number, cy: number, r: number) => {
  const [mx, my] = [ox - cx, oy - cy];
  const b = mx * dx + my * dy;
  const c = mx * mx + my * my - r * r;
  if (c <= 0) return 0;
  const d = b * b - c;
  if (b > 0 || d < 0) return Infinity;
  return -b - Math.sqrt(d);
};
const box = (ox: number, oy: number, dx: number, dy: number, cx: number, cy: number, r: number) => {
  let low = 0;
  let high = Infinity;
  for (const [o, d, c] of [[ox, dx, cx], [oy, dy, cy]]) {
    if (Math.abs(d) < 1e-12) {
      if (Math.abs(o - c) > r) return Infinity;
      continue;
    }
    const a = (c - r - o) / d;
    const b = (c + r - o) / d;
    low = Math.max(low, Math.min(a, b));
    high = Math.min(high, Math.max(a, b));
  }
  return low <= high ? low : Infinity;
};
/**
 * (dx, dy)는 길이 1. 처음 막히는 곳까지의 거리를 준다. 지나는 칸을 차례로 밟는다(Amanatides–Woo).
 * 판정과 그림이 이 함수 하나를 함께 쓰므로 부채꼴이 비춘 곳과 들키는 곳이 어긋나지 않는다.
 */
export function ray(b: Blocks, ox: number, oy: number, dx: number, dy: number, max: number, crates = true): number {
  const { w, h, cells } = b.plan;
  let cx = Math.floor(ox);
  let cy = Math.floor(oy);
  const sx = dx > 0 ? 1 : -1;
  const sy = dy > 0 ? 1 : -1;
  const ex = Math.abs(1 / dx);
  const ey = Math.abs(1 / dy);
  let nx = dx === 0 ? Infinity : (dx > 0 ? cx + 1 - ox : ox - cx) * ex;
  let ny = dy === 0 ? Infinity : (dy > 0 ? cy + 1 - oy : oy - cy) * ey;
  let best = max;
  if (crates)
    for (let i = 0; i < b.count; i++) {
      const t = box(ox, oy, dx, dy, b.crates[i * 2], b.crates[i * 2 + 1], CRATE_R);
      if (t > 0 && t < best) best = t;
    }
  let t = 0;
  while (t < best) {
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) return t;
    const at = cy * w + cx;
    const kind = cells[at];
    if (kind === WALL || kind === VOID || b.shut[at]) return t;
    if (kind === COLUMN || kind === STATUE) {
      const hit = circle(ox, oy, dx, dy, cx + 0.5, cy + 0.5, kind === COLUMN ? COLUMN_R : STATUE_R);
      if (hit < best) best = hit;
    }
    if (nx < ny) {
      t = nx;
      nx += ex;
      cx += sx;
    } else {
      t = ny;
      ny += ey;
      cy += sy;
    }
  }
  return best;
}
export const clearLine = (b: Blocks, ax: number, ay: number, bx: number, by: number) => {
  const d = Math.hypot(bx - ax, by - ay);
  return d < 1e-6 || ray(b, ax, ay, (bx - ax) / d, (by - ay) / d, d) >= d - 1e-6;
};
export interface Eye {
  range: number;
  /** 시야각 절반의 코사인. 각을 재지 않고 내적과 견준다. */
  cos: number;
  half: number;
}
/** 거리 → 각도(내적) → 가림 차례로 본다. 싼 것부터 물어 대부분을 앞에서 돌려보낸다. */
export function sees(b: Blocks, x: number, y: number, dir: number, eye: Eye, tx: number, ty: number): boolean {
  const [dx, dy] = [tx - x, ty - y];
  const d2 = dx * dx + dy * dy;
  if (d2 > eye.range * eye.range) return false;
  const d = Math.sqrt(d2);
  if (d < 0.5) return true;
  if (dx * Math.cos(dir) + dy * Math.sin(dir) < eye.cos * d) return false;
  return clearLine(b, x, y, tx, ty);
}

/** 한 자리까지의 걸음 수를 모든 칸에 적는다. 칸마다 값이 같으므로 A* 대신 너비 우선이면 최단이다. */
export function field(b: Blocks, tx: number, ty: number, fly: boolean): Float64Array {
  const { w, h } = b.plan;
  const out = new Float64Array(w * h).fill(Infinity);
  const start = Math.floor(ty) * w + Math.floor(tx);
  const queue = [start];
  out[start] = 0;
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i];
    const [x, y] = [at % w, Math.floor(at / w)];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [nx, ny] = [x + dx, y + dy];
      const n = ny * w + nx;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || out[n] !== Infinity || !open(b, n, fly)) continue;
      out[n] = out[at] + 1;
      queue.push(n);
    }
  }
  return out;
}
export const open = (b: Blocks, at: number, fly: boolean) => {
  const kind = b.plan.cells[at];
  return !b.shut[at] && (kind === 0 || (fly && (kind === LOW || kind === PIT)));
};
