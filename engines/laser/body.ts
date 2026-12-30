import { pointSegment, segmentPolygon, segmentSegment } from "./geometry.ts";
import { OneEuro } from "./filters.ts";

/**
 * 몸의 좌표는 어깨너비를 1로 하고 바로 앉은(선) 자세의 두 어깨 가운데를 0으로 한다.
 * x는 거울로 본 오른쪽, y는 아래쪽이 양수다. 카메라와의 거리와 몸집이 달라도 같은 레이저를 쓴다.
 * L과 R은 화면의 왼쪽과 오른쪽이다. 거울이라 내 왼손이 화면의 왼쪽에 있다.
 */
export const JOINTS = ["nose", "earL", "earR", "shoulderL", "shoulderR", "elbowL", "elbowR", "wristL", "wristR", "hipL", "hipR", "kneeL", "kneeR", "ankleL", "ankleR"] as const;
export type Joint = (typeof JOINTS)[number];
export const J = Object.fromEntries(JOINTS.map((name, i) => [name, i])) as Record<Joint, number>;
export const N = JOINTS.length;
/** MediaPipe 자세 모델의 33개 점 가운데 위의 차례에 맞는 번호. 사람의 왼쪽이 거울 화면의 왼쪽이다. */
export const MODEL = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28] as const;
/** 뼈대로 잇는 쌍. */
export const BONES: readonly (readonly [Joint, Joint])[] = [
  ["shoulderL", "shoulderR"], ["shoulderL", "elbowL"], ["elbowL", "wristL"], ["shoulderR", "elbowR"], ["elbowR", "wristR"],
  ["shoulderL", "hipL"], ["shoulderR", "hipR"], ["hipL", "hipR"], ["hipL", "kneeL"], ["kneeL", "ankleL"], ["hipR", "kneeR"], ["kneeR", "ankleR"],
];

export interface Body {
  /** 관절마다 x, y. */
  p: Float64Array;
  /** 0이면 모름. 0.5를 넘으면 판정에 쓴다. */
  c: Float32Array;
  /** 카메라가 이 모습을 찍은 시각(초, 게임 시계). */
  at: number;
}
export const makeBody = (): Body => ({ p: new Float64Array(N * 2), c: new Float32Array(N), at: 0 });
export const copyBody = (from: Body, to: Body) => {
  to.p.set(from.p);
  to.c.set(from.c);
  to.at = from.at;
  return to;
};
/** 두 모습 사이. 한쪽이라도 모르는 관절은 모른다. */
export function blendBody(a: Body, b: Body, t: number, out: Body) {
  for (let i = 0; i < N * 2; i++) out.p[i] = a.p[i] + (b.p[i] - a.p[i]) * t;
  for (let i = 0; i < N; i++) out.c[i] = Math.min(a.c[i], b.c[i]);
  out.at = a.at + (b.at - a.at) * t;
  return out;
}
export const SEEN = 0.5;
export const known = (b: Body, ...joints: Joint[]) => joints.every((j) => b.c[J[j]] > SEEN);
/**
 * 사람의 몸으로 볼 수 있는 모양인가. 몸이 크게 가려지면 모델은 높은 신뢰도로도 엉뚱한 자세를 내놓는다.
 * 처음에 잰 어깨너비보다 너무 좁거나 넓고, 코가 어깨보다 아래에 있으면 믿지 않는다.
 */
export function plausible(b: Body) {
  const { p, c } = b;
  if (c[0] <= SEEN) return false;
  const [l, r] = [c[3] > SEEN, c[4] > SEEN];
  if (!l && !r) return false;
  const width = l && r ? Math.hypot(p[6] - p[8], p[7] - p[9]) : 1;
  const top = l && r ? Math.min(p[7], p[9]) : l ? p[7] : p[9];
  return width > 0.4 && width < 1.9 && p[1] < top;
}
export const headOf = (b: Body): [number, number] => {
  const p = b.p;
  // 고개를 돌리면 한쪽 귀가 가려지므로 코에 무게를 둔다.
  return [(p[0] * 2 + p[2] + p[4]) / 4, (p[1] * 2 + p[3] + p[5]) / 4];
};
/** 손의 가운데. 손목에서 팔이 뻗은 쪽으로 조금 더 간 곳이다. */
export function handOf(b: Body, side: "L" | "R"): [number, number] | null {
  const w = J[`wrist${side}`];
  const e = J[`elbow${side}`];
  if (b.c[w] <= SEEN) return null;
  const [x, y] = [b.p[w * 2], b.p[w * 2 + 1]];
  if (b.c[e] <= SEEN) return [x, y];
  const dx = x - b.p[e * 2];
  const dy = y - b.p[e * 2 + 1];
  const d = Math.hypot(dx, dy) || 1;
  return [x + (dx / d) * 0.2, y + (dy / d) * 0.2];
}

export const PART = { head: 1, torso: 2, arms: 4, hands: 8, legs: 16 } as const;
export type PartName = keyof typeof PART;
export const PART_NAME: Record<PartName, string> = { head: "머리", torso: "몸통", arms: "팔", hands: "손", legs: "다리" };
export const ALL = 31;
/** 보이는 몸의 반지름(어깨너비 1). 판정은 여기에 GENEROUS를 곱해 조금 봐준다. */
export const RADIUS = { head: 0.33, upper: 0.12, fore: 0.1, hand: 0.13, thigh: 0.17, calf: 0.12 } as const;
export const GENEROUS = 0.85;

export interface Beam {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  r: number;
}
export interface Touch {
  gap: number;
  part: PartName;
  x: number;
  y: number;
}
const LIMBS = [
  ["arms", "shoulderL", "elbowL", RADIUS.upper], ["arms", "elbowL", "wristL", RADIUS.fore], ["arms", "shoulderR", "elbowR", RADIUS.upper], ["arms", "elbowR", "wristR", RADIUS.fore],
  ["legs", "hipL", "kneeL", RADIUS.thigh], ["legs", "kneeL", "ankleL", RADIUS.calf], ["legs", "hipR", "kneeR", RADIUS.thigh], ["legs", "kneeR", "ankleR", RADIUS.calf],
] as const satisfies readonly (readonly [PartName, Joint, Joint, number])[];
const trunk = new Float64Array(8);
/** 두 어깨와 두 골반. 책상 앞이라 골반이 안 보이면 어깨에서 아래로 내린다. */
export function torsoOf(b: Body, out = trunk) {
  const p = b.p;
  const [l, r, hl, hr] = [J.shoulderL * 2, J.shoulderR * 2, J.hipL * 2, J.hipR * 2];
  const low = known(b, "hipL", "hipR");
  out[0] = p[l];
  out[1] = p[l + 1];
  out[2] = p[r];
  out[3] = p[r + 1];
  out[4] = low ? p[hr] : p[r] * 0.8;
  out[5] = low ? p[hr + 1] : p[r + 1] + 1.5;
  out[6] = low ? p[hl] : p[l] * 0.8;
  out[7] = low ? p[hl + 1] : p[l + 1] + 1.5;
  return out;
}

/**
 * 레이저 한 줄과 몸 사이의 틈. 0보다 작으면 닿았다. parts에 든 곳만 보고 모르는 관절은 건너뛴다.
 * 보이지 않는 팔을 짐작해서 맞았다고 하지 않는다.
 */
export function clearance(b: Body, beam: Beam, parts: number, out?: Touch): number {
  let least = Infinity;
  const take = (gap: number, part: PartName, x: number, y: number) => {
    if (gap >= least) return;
    least = gap;
    if (out) {
      out.gap = gap;
      out.part = part;
      out.x = x;
      out.y = y;
    }
  };
  const { ax, ay, bx, by, r } = beam;
  if (parts & PART.head && b.c[J.nose] > SEEN) {
    const [x, y] = headOf(b);
    take(pointSegment(x, y, ax, ay, bx, by) - r - RADIUS.head * GENEROUS, "head", x, y);
  }
  if (parts & PART.torso && known(b, "shoulderL", "shoulderR")) {
    const t = torsoOf(b);
    take(segmentPolygon(ax, ay, bx, by, t) - r, "torso", (t[0] + t[2]) / 2, (t[1] + t[3]) / 2 + 0.4);
  }
  for (const [part, from, to, size] of LIMBS) {
    if (!(parts & PART[part]) || !known(b, from, to)) continue;
    const [i, j] = [J[from] * 2, J[to] * 2];
    take(segmentSegment(ax, ay, bx, by, b.p[i], b.p[i + 1], b.p[j], b.p[j + 1]) - r - size * GENEROUS, part, (b.p[i] + b.p[j]) / 2, (b.p[i + 1] + b.p[j + 1]) / 2);
  }
  if (parts & PART.hands)
    for (const side of ["L", "R"] as const) {
      const h = handOf(b, side);
      if (h) take(pointSegment(h[0], h[1], ax, ay, bx, by) - r - RADIUS.hand * GENEROUS, "hands", h[0], h[1]);
    }
  return least;
}

// ── 사람마다 다른 몸
export interface Fit {
  /** 거울로 뒤집고 세로를 1로 맞춘 영상 좌표에서 어깨너비와 어깨 가운데. */
  unit: number;
  x: number;
  y: number;
  /** 편하게 갈 수 있는 머리의 거리. 왼쪽, 오른쪽, 아래. */
  left: number;
  right: number;
  down: number;
  /** 손을 카메라에 보일 수 있는가. */
  hands: boolean;
  /** 가만히 있는 자세. */
  rest: Float64Array;
  stand: boolean;
  /** 영상의 가로÷세로. 손이 카메라 밖으로 나가지 않을 곳을 정할 때 쓴다. */
  aspect: number;
}
/** 카메라에 보이는 범위를 몸의 좌표로. */
export const viewOf = (f: Fit) => ({ left: -f.x / f.unit, right: (f.aspect - f.x) / f.unit, top: -f.y / f.unit, bottom: (1 - f.y) / f.unit });
/** 가만히 있을 때 머리의 높이. */
export const headY = (f: Fit) => (f.rest[1] * 2 + f.rest[3] + f.rest[5]) / 4;
const REST = [0, -0.7, -0.2, -0.76, 0.2, -0.76, -0.5, 0, 0.5, 0, -0.66, 0.72, 0.66, 0.72, -0.5, 1.32, 0.5, 1.32, -0.33, 1.5, 0.33, 1.5, -0.36, 2.55, 0.36, 2.55, -0.38, 3.5, 0.38, 3.5];
export const defaultFit = (stand = false): Fit => ({ aspect: 4 / 3, unit: stand ? 0.17 : 0.3, x: 0.667, y: stand ? 0.3 : 0.62, left: stand ? 1.1 : 0.72, right: stand ? 1.1 : 0.72, down: stand ? 0.45 : 0.36, hands: true, rest: Float64Array.from(REST), stand });

export type Arms = "rest" | "left" | "right" | "up" | "out";
export const ARMS: readonly Arms[] = ["rest", "left", "right", "up", "out"];
/** 어깨에서 팔꿈치와 손목까지. 화면 오른쪽 팔 기준이고 왼쪽은 뒤집는다. */
const RAISED = [0.42, -0.42, 0.34, -1.2];
const OUT = [0.72, 0.08, 1.38, -0.06];
/**
 * 몸을 얼마나 기울이고(lean -1~1) 숙였는지(duck 0~1)와 팔의 모양으로 관절을 만든다.
 * 피할 길 찾기, 카메라 없는 조작, 목표 자세, 실험의 가상 플레이어가 모두 이것을 쓴다.
 */
export function pose(fit: Fit, lean: number, duck: number, arms: Arms | readonly [number, number, number, number], out: Body): Body {
  const head = lean * (lean < 0 ? fit.left : fit.right);
  const down = duck * fit.down;
  const { p, c } = out;
  const rest = fit.rest;
  // 앉으면 허리에서 기울고, 서면 골반까지 함께 옮긴다.
  const chest = head * (fit.stand ? 0.85 : 0.6);
  const hips = head * (fit.stand ? 0.7 : 0.05);
  const tilt = fit.stand ? head * 0.06 : head * 0.2;
  for (let i = 0; i < N; i++) {
    const [x, y] = [rest[i * 2], rest[i * 2 + 1]];
    const kind = i < 3 ? head : i < 9 ? chest : i < 11 ? hips : i < 13 ? hips * 0.8 : hips * 0.6;
    p[i * 2] = x + kind;
    p[i * 2 + 1] = y + (i < 9 ? down * (i < 3 ? 1 : 0.8) : i < 11 ? down * 0.45 : i < 13 ? down * 0.2 : 0) + (i >= 3 && i < 9 ? tilt * x : 0);
    c[i] = i < 9 || fit.stand ? 1 : 0;
  }
  const lift = typeof arms === "string" ? [arms === "up" || arms === "left" ? 1 : arms === "out" ? 2 : 0, arms === "up" || arms === "right" ? 1 : arms === "out" ? 2 : 0] : [3, 3];
  ([["shoulderL", "elbowL", "wristL", -1], ["shoulderR", "elbowR", "wristR", 1]] as const).forEach(([s, e, w, side], k) => {
    const [sx, sy] = [p[J[s] * 2], p[J[s] * 2 + 1]];
    if (lift[k] === 0) return;
    if (lift[k] === 3) return reach(p, sx, sy, (arms as readonly number[])[k * 2], (arms as readonly number[])[k * 2 + 1], J[e], J[w], side);
    const to = lift[k] === 1 ? RAISED : OUT;
    p[J[e] * 2] = sx + to[0] * side;
    p[J[e] * 2 + 1] = sy + to[1];
    p[J[w] * 2] = sx + to[2] * side;
    p[J[w] * 2 + 1] = sy + to[3];
  });
  return out;
}
/** 손목을 놓을 자리를 주면 팔꿈치를 두 뼈의 길이로 찾는다. 자리가 NaN이면 그대로 둔다. */
function reach(p: Float64Array, sx: number, sy: number, x: number, y: number, elbow: number, wrist: number, side: number) {
  if (Number.isNaN(x)) return;
  const [a, b] = [0.74, 0.66];
  let dx = x - sx;
  let dy = y - sy;
  const d = Math.max(0.2, Math.hypot(dx, dy));
  const far = Math.min(d, a + b - 0.01);
  dx *= far / d;
  dy *= far / d;
  const along = (a * a - b * b + far * far) / (2 * far);
  const off = Math.sqrt(Math.max(0, a * a - along * along));
  const [ux, uy] = [dx / far, dy / far];
  // 팔꿈치는 바깥쪽, 아래쪽으로 굽는다.
  const flip = -uy * side > 0 || (Math.abs(uy) < 0.3 && ux * side < 0) ? 1 : -1;
  p[elbow * 2] = sx + ux * along - uy * off * flip;
  p[elbow * 2 + 1] = sy + uy * along + ux * off * flip;
  p[wrist * 2] = sx + dx;
  p[wrist * 2 + 1] = sy + dy;
}

// ── 카메라에서 온 점을 몸의 좌표로
export interface RawPoint {
  x: number;
  y: number;
  visibility: number;
  presence?: number;
}
/** 보이던 관절이 사라져도 이만큼은 마지막 자리를 그대로 둔다. 판정에는 쓰지 않고 그리기만 한다. */
const LINGER = 0.35;

/** 관절마다 떨림을 거르고, 흐릿한 점은 잠깐 붙들었다가 놓는다. */
export class Tracker {
  readonly body = makeBody();
  /** 거르기 전의 자리. 디버그 화면에만 쓴다. */
  readonly raw = makeBody();
  /** 그리기에 쓰는 신뢰도. 사라진 관절이 LINGER 동안 옅어진다. */
  readonly faint = new Float32Array(N);
  private readonly fx: OneEuro[];
  private readonly fy: OneEuro[];
  private readonly last = new Float64Array(N).fill(-9);
  /** 두 값은 scripts/laser-lab/tune.mjs로 정했다. 떨림은 그대로 두고 움직일 때의 늦음만 줄인다. */
  constructor(min = 1.6, beta = 12) {
    this.fx = Array.from({ length: N }, () => new OneEuro(min, beta));
    this.fy = Array.from({ length: N }, () => new OneEuro(min, beta));
  }
  /** aspect는 영상의 가로÷세로. at은 찍힌 시각(초). */
  push(points: readonly RawPoint[] | null, aspect: number, fit: Pick<Fit, "unit" | "x" | "y">, at: number): Body {
    const { body, raw } = this;
    body.at = raw.at = at;
    for (let i = 0; i < N; i++) {
      const m = points?.[MODEL[i]];
      const inside = !!m && m.x > -0.02 && m.x < 1.02 && m.y > -0.02 && m.y < 1.02;
      const sure = m && inside ? Math.min(m.visibility, m.presence ?? 1) : 0;
      if (m && sure > SEEN) {
        const x = ((1 - m.x) * aspect - fit.x) / fit.unit;
        const y = (m.y - fit.y) / fit.unit;
        raw.p[i * 2] = x;
        raw.p[i * 2 + 1] = y;
        body.p[i * 2] = this.fx[i].push(x, at);
        body.p[i * 2 + 1] = this.fy[i].push(y, at);
        this.last[i] = at;
      }
      raw.c[i] = body.c[i] = sure;
      this.faint[i] = Math.max(0, 1 - (at - this.last[i]) / LINGER);
    }
    return body;
  }
  /** 화면은 카메라보다 자주 그린다. 마지막 자리에서 빠르기만큼 조금 더 간 모습을 그린다. */
  ahead(seconds: number, out: Body) {
    const t = Math.min(0.09, Math.max(0, seconds)) * 0.7;
    for (let i = 0; i < N; i++) {
      out.p[i * 2] = this.body.p[i * 2] + this.fx[i].speed * t;
      out.p[i * 2 + 1] = this.body.p[i * 2 + 1] + this.fy[i].speed * t;
      out.c[i] = this.faint[i];
    }
    out.at = this.body.at + t;
    return out;
  }
  reset() {
    for (let i = 0; i < N; i++) {
      this.fx[i].reset();
      this.fy[i].reset();
      this.last[i] = -9;
      this.body.c[i] = this.faint[i] = 0;
    }
  }
}
