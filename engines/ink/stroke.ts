import { dist, massOf, pathLength, resample, simplify, smooth, type P, type Path } from "./geometry.ts";
import { INKS, THICK, type InkId } from "./materials.ts";

/** 이보다 가까운 점은 떨림으로 보고 버린다(m). */
export const NEAR = 0.012;
/** 다시 찍는 간격(m). */
export const SPACING = 0.07;
/** 이만큼 어긋나는 것까지는 곧은 선으로 본다(m). 선 두께의 1/9이다. */
export const EPSILON = 0.02;
/** 이보다 짧은 획은 만들지 않는다(m). */
export const SHORTEST = 0.25;
/** 저장하는 자리의 눈금. 1m를 350칸으로 나눈다. */
export const GRID = 350;
/** 한 획이 가질 수 있는 점의 수. */
export const MOST = 120;
const snap = (v: number) => Math.round(v * GRID) / GRID;

export interface Stroke {
  ink: InkId;
  points: Path;
  /** 이 걸음에 나타난다. 시작하기 전에 그린 것은 0이다. */
  tick: number;
}
export const costOf = (s: Pick<Stroke, "ink" | "points">) => pathLength(s.points) * INKS[s.ink].cost;
export const massOfStroke = (s: Pick<Stroke, "ink" | "points">) => massOf(s.points, THICK, INKS[s.ink].density);

/** 손이 지나간 점을 물체가 될 선으로 바꾼다. 게임과 글이 함께 쓴다. */
export function refine(raw: Path, options: { spacing?: number; epsilon?: number; passes?: number } = {}) {
  const { spacing = SPACING, epsilon = EPSILON, passes = 1 } = options;
  const even = resample(raw, spacing);
  const soft = smooth(even, passes);
  let line = simplify(soft, epsilon);
  // 끝없이 꼬불거리는 그림은 조금 더 거칠게 줄여 물체의 토막 수를 막는다.
  for (let e = epsilon * 1.5; line.length > MOST; e *= 1.5) line = simplify(soft, e);
  const snapped: P[] = [];
  for (const p of line) {
    const q: P = [snap(p[0]), snap(p[1])];
    if (!snapped.length || dist(snapped[snapped.length - 1], q) > 0.02) snapped.push(q);
  }
  return { even, soft, line: snapped };
}

/**
 * 누르고 있는 동안의 획. 막힌 곳에서는 멈추고, 돌아 나와 곧게 이을 수 있으면 다시 이어진다.
 * 잉크가 떨어지면 정확히 그 자리에서 끝난다.
 */
export class Pen {
  readonly points: P[] = [];
  /** 지금까지 쓴 길이(m). */
  length = 0;
  dry = false;
  /** 막힌 곳에 닿아 있다. */
  blocked = false;
  readonly ink: InkId;
  private readonly most: number;
  private readonly free: (a: P, b: P) => boolean;
  constructor(ink: InkId, budget: number, free: (a: P, b: P) => boolean) {
    this.ink = ink;
    this.most = budget / INKS[ink].cost;
    this.free = free;
    this.dry = this.most <= SHORTEST;
  }
  add(p: P) {
    if (this.dry || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return false;
    const last = this.points[this.points.length - 1];
    if (!last) {
      this.blocked = !this.free(p, p);
      if (!this.blocked) this.points.push(p);
      return !this.blocked;
    }
    const d = dist(last, p);
    if (d < NEAR) return false;
    // 긴 토막은 잘게 나눠 막힌 곳 바로 앞까지 긋는다.
    const parts = Math.min(400, Math.max(1, Math.ceil(d / 0.06)));
    this.blocked = !this.free(last, p);
    const reach = this.blocked ? parts : 1;
    let at = last;
    for (let i = 1; i <= reach; i++) {
      const t = this.blocked ? i / parts : 1;
      const q: P = [last[0] + (p[0] - last[0]) * t, last[1] + (p[1] - last[1]) * t];
      if (this.blocked && !this.free(at, q)) break;
      const more = dist(at, q);
      if (this.length + more >= this.most) {
        const k = more ? (this.most - this.length) / more : 0;
        this.points.push([at[0] + (q[0] - at[0]) * k, at[1] + (q[1] - at[1]) * k]);
        this.length = this.most;
        this.dry = true;
        return true;
      }
      this.points.push(q);
      this.length += more;
      at = q;
    }
    return true;
  }
  get cost() {
    return this.length * INKS[this.ink].cost;
  }
  /** 손을 뗐다. 너무 짧으면 없던 것으로 한다. */
  finish(tick: number): Stroke | null {
    if (this.points.length < 2) return null;
    const { line } = refine(this.points);
    return line.length > 1 && pathLength(line) >= SHORTEST ? { ink: this.ink, points: line, tick } : null;
  }
}
