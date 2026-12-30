import { J, MODEL, N, SEEN, defaultFit, headOf, headY, type Body, type Fit, type RawPoint, Tracker } from "./body.ts";

export type Step = "find" | "still" | "left" | "right" | "down" | "hands" | "done";
export const STEPS: readonly Step[] = ["find", "still", "left", "right", "down", "hands"];
export type Problem = "none" | "away" | "far" | "near" | "edge" | "low" | "legs" | null;
/** 다음으로 넘어가는 데 드는 시간(초)과, 기다리다 넘어가는 시간. */
const HOLD = { find: 0.7, still: 1.4, left: 0.35, right: 0.35, down: 0.35, hands: 0.4 } as const;
const PATIENCE = { find: Infinity, still: Infinity, left: 9, right: 9, down: 7, hands: 8 } as const;
/** 이만큼 움직이면 충분하다고 본다. 크게 움직여도 이보다 먼 동작은 시키지 않는다. */
const LEAST = { side: 0.5, down: 0.26 };
const MOST = { side: 0.95, down: 0.5, step: 1.3 };

/**
 * 사람마다 다른 몸집, 거리, 편하게 움직이는 범위를 잰다. 모든 값은 이 판이 끝나면 버린다.
 * 카메라를 모르고 관절과 시각만 받는다.
 */
export class Calibration {
  step: Step = "find";
  problem: Problem = "away";
  /** 이 단계가 얼마나 찼는지 0~1. */
  progress = 0;
  readonly stand: boolean;
  readonly fit: Fit;
  readonly tracker = new Tracker();
  private held = 0;
  private waited = 0;
  private at = 0;
  private count = 0;
  private readonly sum = new Float64Array(N * 2);
  private readonly many = new Float64Array(N);
  private spanSum = 0;
  private readonly reach = { left: 0, right: 0, down: 0 };
  private readonly seen = { L: 0, R: 0 };
  constructor(stand: boolean) {
    this.stand = stand;
    this.fit = defaultFit(stand);
  }
  private look(points: readonly RawPoint[] | null, aspect: number): Problem {
    if (!points) return "away";
    const [nose, l, r] = [points[0], points[11], points[12]];
    if ([nose, l, r].some((p) => p.visibility < SEEN)) return "away";
    const width = Math.hypot((l.x - r.x) * aspect, l.y - r.y);
    if (this.stand) {
      const legs = [23, 24, 25, 26].every((i) => points[i].visibility > SEEN && points[i].y < 1.02);
      if (!legs) return "legs";
      if (width < 0.07) return "far";
    } else if (width < 0.16) return "far";
    if (width > Math.min(0.62, aspect * 0.55)) return "near";
    if (nose.y < 0.12) return "low";
    const middle = (l.x + r.x) / 2;
    if (middle < 0.3 || middle > 0.7) return "edge";
    return null;
  }
  push(points: readonly RawPoint[] | null, aspect: number, at: number) {
    const dt = this.at ? Math.min(0.2, at - this.at) : 0;
    this.at = at;
    this.fit.aspect = aspect;
    if (this.step === "done") return;
    this.waited += dt;
    if (this.step === "find" || this.step === "still") {
      this.problem = this.look(points, aspect);
      if (this.problem) {
        if (this.step === "still") this.restart();
        this.held = Math.max(0, this.held - dt * 2);
        this.progress = this.held / HOLD.find;
        return;
      }
    }
    if (this.step === "find") return this.fill(dt);
    if (this.step === "still") return this.rest(points!, aspect, dt);
    const body = this.tracker.push(points, aspect, this.fit, at);
    if (body.c[J.nose] <= SEEN) return;
    const [x, y] = headOf(body);
    const { reach } = this;
    if (this.step === "left" || this.step === "right") {
      const way = this.step === "left" ? -x : x;
      reach[this.step] = Math.max(reach[this.step], way);
      this.progress = Math.min(1, way / LEAST.side);
      // 가장 멀리 간 곳에서 돌아오기 시작하면 그것이 편한 끝이다.
      if (reach[this.step] >= LEAST.side * 0.8 && way < reach[this.step] - 0.06) this.held += dt;
      if (reach[this.step] > LEAST.side) this.held += dt * 0.6;
    } else if (this.step === "down") {
      const way = y - headY(this.fit);
      reach.down = Math.max(reach.down, way);
      this.progress = Math.min(1, way / LEAST.down);
      // 조금만 낮추고 돌아와도 그것이 편한 끝이면 그대로 받는다.
      if (reach.down >= LEAST.down || (reach.down >= 0.16 && way < reach.down - 0.06)) this.held += dt;
    } else {
      for (const side of ["L", "R"] as const) if (body.c[J[`wrist${side}`]] > SEEN && body.p[J[`wrist${side}`] * 2 + 1] < 0.35) this.seen[side] += dt;
      this.progress = (Math.min(1, this.seen.L / HOLD.hands) + Math.min(1, this.seen.R / HOLD.hands)) / 2;
      if (this.progress >= 1) this.held = 9;
    }
    if (this.held >= HOLD[this.step] || this.waited > PATIENCE[this.step]) this.next();
  }
  private fill(dt: number) {
    this.held += dt;
    this.progress = this.held / HOLD.find;
    if (this.held >= HOLD.find) this.next();
  }
  private restart() {
    this.step = "find";
    this.held = 0;
    this.count = this.spanSum = 0;
    this.sum.fill(0);
    this.many.fill(0);
  }
  /** 가만히 있는 동안의 평균으로 어깨너비, 가운데, 쉬는 자세를 정한다. */
  private rest(points: readonly RawPoint[], aspect: number, dt: number) {
    const l = points[11];
    const r = points[12];
    this.count++;
    this.spanSum += Math.hypot((l.x - r.x) * aspect, l.y - r.y);
    for (let i = 0; i < N; i++) {
      const m = points[MODEL[i]];
      if (m.visibility <= SEEN) continue;
      this.sum[i * 2] += (1 - m.x) * aspect;
      this.sum[i * 2 + 1] += m.y;
      this.many[i]++;
    }
    this.held += dt;
    this.progress = this.held / HOLD.still;
    if (this.held < HOLD.still || this.count < 8) return;
    const { fit } = this;
    const mean = (i: number, axis: 0 | 1) => this.sum[i * 2 + axis] / this.many[i];
    fit.unit = this.spanSum / this.count;
    fit.x = (mean(J.shoulderL, 0) + mean(J.shoulderR, 0)) / 2;
    fit.y = (mean(J.shoulderL, 1) + mean(J.shoulderR, 1)) / 2;
    const plain = defaultFit(this.stand).rest;
    for (let i = 0; i < N; i++) {
      const good = this.many[i] > this.count * 0.6;
      for (const axis of [0, 1] as const) fit.rest[i * 2 + axis] = good ? (mean(i, axis) - (axis ? fit.y : fit.x)) / fit.unit : plain[i * 2 + axis];
    }
    this.next();
  }
  /** 이 단계를 건너뛰거나 마친다. */
  next() {
    if (this.step === "done") return;
    const at = STEPS.indexOf(this.step);
    this.step = STEPS[at + 1] ?? "done";
    this.held = this.waited = this.progress = 0;
    this.problem = null;
    if (this.step !== "done") return;
    const { fit, reach } = this;
    const far = this.stand ? MOST.step : MOST.side;
    // 건너뛰어 잰 것이 없으면 작은 기본값을 쓰고, 작게 움직였으면 그 범위를 그대로 지킨다.
    const keep = (v: number, small: number, plain: number, most: number) => (v < small * 0.5 ? plain : Math.min(most, Math.max(small, v * 0.95)));
    fit.left = keep(reach.left, 0.34, LEAST.side, far);
    fit.right = keep(reach.right, 0.34, LEAST.side, far);
    fit.down = keep(reach.down, 0.18, LEAST.down, MOST.down);
    fit.hands = this.seen.L > 0.15 && this.seen.R > 0.15;
  }
  get body(): Body {
    return this.tracker.body;
  }
}
