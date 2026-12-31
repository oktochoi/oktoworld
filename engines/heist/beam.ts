import type { Plan } from "./level.ts";
import { ray, type Blocks } from "./sight.ts";
import { D } from "./state.ts";

/** 거울 하나의 반지름. 빛은 거울 한가운데에서 꺾인다. */
export const MIRROR_R = 0.34;
export const BOUNCES = 6;
/** 빛이 지나는 꺾인 줄. xs[0]이 나온 자리고 뒤가 꺾이거나 멈춘 자리다. */
export interface Trace {
  pts: number[];
  /** 닿은 수신기의 번호. 없으면 -1. */
  hit: number;
}
/** 거울을 만나면 d − 2(d·n)n으로 꺾는다. 판정과 그림이 함께 쓴다. */
export function trace(b: Blocks, plan: Plan, dev: (i: number, f: number) => number, x: number, y: number, dx: number, dy: number, reach: number): Trace {
  const pts = [x, y];
  let skip = -1;
  let left = reach;
  for (let n = 0; n <= BOUNCES; n++) {
    let far = ray(b, x, y, dx, dy, left);
    let at = -1;
    for (let i = 0; i < plan.devices.length; i++) {
      const type = plan.devices[i].thing.type;
      if (i === skip || (type !== "mirror" && type !== "receiver")) continue;
      const [mx, my] = [plan.devices[i].x - x, plan.devices[i].y - y];
      const along = mx * dx + my * dy;
      if (along <= 1e-6 || along >= far || Math.abs(mx * dy - my * dx) > MIRROR_R) continue;
      far = along;
      at = i;
    }
    if (at < 0) {
      pts.push(x + dx * far, y + dy * far);
      return { pts, hit: -1 };
    }
    const d = plan.devices[at];
    pts.push(d.x, d.y);
    if (d.thing.type === "receiver") return { pts, hit: at };
    const [nx, ny] = heading(dev(at, D.v));
    const dot = dx * nx + dy * ny;
    // 거울 면과 나란한 빛은 모서리에 막힌다.
    if (Math.abs(dot) < 1e-3) return { pts, hit: -1 };
    dx -= 2 * dot * nx;
    dy -= 2 * dot * ny;
    x = d.x;
    y = d.y;
    skip = at;
    left -= far;
  }
  return { pts, hit: -1 };
}
const H = Math.SQRT1_2;
const WAYS = [[1, 0], [H, H], [0, 1], [-H, H], [-1, 0], [-H, -H], [0, -1], [H, -H]] as const;
export const heading = (way: number) => WAYS[((Math.round(way) % 8) + 8) % 8];
/** 점에서 꺾인 줄까지의 가장 짧은 거리. */
export function distance(pts: readonly number[], x: number, y: number) {
  let best = Infinity;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, ay, bx, by] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]];
    const [ux, uy] = [bx - ax, by - ay];
    const l = ux * ux + uy * uy;
    const t = l ? Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / l)) : 0;
    const [px, py] = [ax + ux * t - x, ay + uy * t - y];
    best = Math.min(best, Math.sqrt(px * px + py * py));
  }
  return best;
}
