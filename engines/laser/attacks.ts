import { GENEROUS, PART, RADIUS, clearance, handOf, headOf, headY, makeBody, pose, viewOf, type Arms, type Beam, type Body, type Fit, type Touch } from "./body.ts";
import { similarity } from "./match.ts";

export type Kind = "sweep" | "over" | "barrier" | "diagonal" | "cross" | "rotate" | "lock" | "echo" | "gate" | "zone" | "low" | "hands" | "pose";
export const KIND: Record<Kind, { name: string; tip: string }> = {
  sweep: { name: "밀려오는 기둥", tip: "빛이 오는 반대쪽으로 기울이세요" },
  over: { name: "머리 위 칼날", tip: "지나갈 때까지 고개를 낮추세요" },
  barrier: { name: "내려오는 천장", tip: "고개를 살짝 낮추세요" },
  diagonal: { name: "대각선 절단", tip: "빛이 오는 반대쪽 아래로 기울이세요" },
  cross: { name: "교차 레이저", tip: "엇갈리는 곳에서 머리를 빼세요" },
  rotate: { name: "회전 레이저", tip: "도는 빛이 멈출 때까지 피해 있으세요" },
  lock: { name: "조준 사격", tip: "조준이 멈추는 순간 옆으로 피하세요" },
  echo: { name: "과거의 나", tip: "조금 전에 있던 자리로 돌아가지 마세요" },
  gate: { name: "닫히는 문", tip: "두 빛 사이로 머리를 넣으세요" },
  zone: { name: "안전 구역", tip: "초록 원 안에 머리를 넣으세요" },
  low: { name: "낮은 울타리", tip: "두 손을 어깨 위로 드세요" },
  hands: { name: "손바닥 잠금", tip: "빛나는 판에 손을 대세요" },
  pose: { name: "자세의 문", tip: "그림과 같은 자세를 하세요" },
};
/** 닿으면 안 되는 것과, 해내야 하는 것. */
export const isTask = (kind: Kind) => kind === "hands" || kind === "pose";

export type Stage = "SPAWN" | "WARNING" | "TARGET_LOCK" | "ACTIVE" | "RECOVERY" | "DISAPPEAR" | "DONE";
export const SPAWN = 0.2;
export const RECOVERY = 0.18;
export const VANISH = 0.3;
const BEAM = 0.05;
/** 피할 자리에 남겨 두는 여유. */
const ROOM = 0.05;
/** 머리만 노리는 빛은 어깨보다 위에서 끝난다. */
const NECK = -0.24;

export interface Attack {
  id: number;
  kind: Kind;
  /** 피해야 할 쪽. -1은 화면 왼쪽. */
  side: -1 | 1;
  /** 태어난 시각과 길이(초). */
  born: number;
  warn: number;
  lock: number;
  active: number;
  parts: number;
  /** 노리는 가로 자리. lock은 조준이 멈출 때, echo는 태어날 때 정해진다. */
  aim: number;
  /** 피하는 데 필요한 정도 0~1. 편한 범위에 곱한다. */
  need: number;
  /** 목표 자세. */
  goal?: { lean: number; duck: number; arms: Arms; body: Body };
  pads?: [number, number][];
  /** 환영. 닿아도 다치지 않는다. */
  fake?: boolean;
  /** 자세의 문에서 통과할 점수. */
  pass?: number;
  fit: Fit;
}
export const fireAt = (a: Attack) => a.born + a.warn + a.lock;
export const ceaseAt = (a: Attack) => fireAt(a) + a.active;
export const goneAt = (a: Attack) => ceaseAt(a) + RECOVERY + VANISH;
export function stageOf(a: Attack, now: number): Stage {
  const t = now - a.born;
  if (t < SPAWN) return "SPAWN";
  if (t < a.warn) return "WARNING";
  if (t < a.warn + a.lock) return "TARGET_LOCK";
  if (t < a.warn + a.lock + a.active) return "ACTIVE";
  if (t < a.warn + a.lock + a.active + RECOVERY) return "RECOVERY";
  return now < goneAt(a) ? "DISAPPEAR" : "DONE";
}
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const HEAD = RADIUS.head * GENEROUS;
export const zoneRadius = (a: Attack) => Math.min(0.46, refuge(a)[0] * a.side - 0.04);

/** 편한 범위의 need만큼 움직였을 때 머리의 자리. */
export const refuge = (a: Attack): [number, number] => [a.side * a.need * (a.side < 0 ? a.fit.left : a.fit.right), headY(a.fit)];
/** 피한 몸의 바깥 선. 앉으면 머리만, 서면 몸통까지 본다. 피할 쪽의 반대편 끝이다. */
const edge = (a: Attack) => {
  const x = refuge(a)[0];
  return a.parts & PART.torso ? x * 0.85 - a.side * 0.5 : x - a.side * HEAD;
};

/**
 * 어느 시각의 빛의 모양. 시각만 알면 정해지므로 카메라가 찍힌 순간으로 되돌아가 판정할 수 있다.
 * 켜지기 전에는 켜질 때의 첫 모양을 돌려준다. 돌려주는 수는 줄의 개수다.
 */
export function beamsAt(a: Attack, now: number, out: Beam[]): number {
  const u = Math.min(1, Math.max(0, (now - fireAt(a)) / a.active));
  const s = a.side;
  const top = headY(a.fit);
  const bottom = a.parts & PART.torso ? 4 : NECK;
  let n = 0;
  const put = (ax: number, ay: number, bx: number, by: number, r = BEAM) => {
    const b = (out[n] ??= { ax: 0, ay: 0, bx: 0, by: 0, r: 0 });
    b.ax = ax;
    b.ay = ay;
    b.bx = bx;
    b.by = by;
    b.r = r;
    n++;
  };
  const stop = edge(a) - s * (BEAM + ROOM);
  const roof = top + a.need * a.fit.down - HEAD - BEAM - ROOM;
  switch (a.kind) {
    case "sweep": {
      const x = mix(-s * 2.6, stop, ease(u / 0.62));
      put(x, -4, x, bottom);
      break;
    }
    case "over": {
      const x = mix(-s * 3, s * 3, u);
      put(x, -4, x, roof);
      break;
    }
    case "barrier":
      put(-6, mix(-2.1, roof, ease(u / 0.4)), 6, mix(-2.1, roof, ease(u / 0.4)));
      break;
    case "diagonal": {
      // 빛은 (dx, dy) 쪽으로 뻗고 (nx, ny) 쪽에서 다가온다.
      const [nx, ny] = [-s * 0.8, -0.6];
      const [dx, dy] = [0.6 * s, -0.8];
      const far = mix(2.2, 0, ease(u / 0.6));
      // 기운 빛까지의 거리는 가로로 잰 거리의 0.8배이므로 그만큼 더 물린다.
      const room = (BEAM + ROOM) / 0.8;
      const head = refuge(a)[0] - s * (HEAD / 0.8 + room);
      const chest = a.parts & PART.torso ? edge(a) - s * room - (s * top * 0.6) / 0.8 : head;
      const x = (s > 0 ? Math.min(head, chest) : Math.max(head, chest)) + nx * far;
      const y = top + ny * far;
      const low = Math.min(3, Math.max(0, (bottom - y) / 0.8));
      put(x + dx * 6, y + dy * 6, x - dx * low, y - dy * low);
      break;
    }
    case "cross": {
      const x = refuge(a)[0] - s * ((HEAD + BEAM + ROOM) / 0.77);
      const low = (bottom - top) / 0.77;
      for (const k of [-1, 1]) put(x + k * 0.64 * 6, top - 0.77 * 6, x - k * 0.64 * Math.min(low, 2.4), top + 0.77 * Math.min(low, 2.4));
      break;
    }
    case "rotate": {
      // 천장의 축에서 뻗은 빛이 돌아와 피한 머리 바로 앞에서 멈췄다가 되돌아간다.
      const pivot = -2.7;
      const [hx, hy] = refuge(a);
      const wide = HEAD + BEAM + ROOM;
      const d = Math.hypot(hx, hy - pivot);
      const end = Math.atan2(hx, hy - pivot) - s * Math.asin(Math.min(1, wide / d));
      const angle = mix(-s * 1.25, end, u < 0.5 ? ease(u / 0.42) : ease((1 - u) / 0.34));
      const long = Math.min(6, (bottom - pivot) / Math.max(0.3, Math.cos(angle)));
      put(0, pivot, Math.sin(angle) * long, pivot + Math.cos(angle) * long);
      break;
    }
    case "lock":
    case "echo":
      put(a.aim, -4, a.aim, bottom, 0.09);
      break;
    case "gate": {
      const x = refuge(a)[0] * (a.fit.stand ? 0.85 : 1);
      const half = mix(1.5, a.fit.stand ? 0.68 : HEAD + BEAM + 0.13, ease(u / 0.6));
      put(x - half, -4, x - half, bottom);
      put(x + half, -4, x + half, bottom);
      break;
    }
    case "low":
      put(-6, 1.45, 6, 1.45);
      break;
  }
  return n;
}

const beams: Beam[] = [];
/**
 * 그 시각에 몸과 위험 사이의 틈. 0보다 작으면 닿은 것이다.
 * 안전 구역은 원의 끝까지 남은 거리, 해내야 하는 것은 아직 모자란 만큼이 음수다.
 */
export function gapAt(a: Attack, body: Body, now: number, out?: Touch): number {
  if (a.kind === "zone") {
    const [x, y] = headOf(body);
    const [cx, cy] = zoneAt(a);
    const gap = zoneRadius(a) - Math.hypot(x - cx, y - cy);
    if (out) Object.assign(out, { gap, part: "head", x, y });
    return gap;
  }
  if (a.kind === "hands") {
    const hands = [handOf(body, "L"), handOf(body, "R")].filter((h) => h !== null);
    let worst = Infinity;
    for (const [x, y] of a.pads!) worst = Math.min(worst, Math.max(-9, ...hands.map((h) => PAD - Math.hypot(h[0] - x, h[1] - y))));
    if (out) Object.assign(out, { gap: worst, part: "hands", x: a.pads![0][0], y: a.pads![0][1] });
    return worst;
  }
  if (a.kind === "pose") {
    const gap = similarity(body, a.goal!.body).score - a.pass!;
    if (out) Object.assign(out, { gap, part: "arms", x: headOf(body)[0], y: headOf(body)[1] });
    return gap;
  }
  let least = Infinity;
  const n = beamsAt(a, now, beams);
  const one: Touch | undefined = out && { gap: 9, part: "head", x: 0, y: 0 };
  for (let i = 0; i < n; i++) {
    const gap = clearance(body, beams[i], a.parts, one);
    if (gap < least) {
      least = gap;
      if (out && one) Object.assign(out, one);
    }
  }
  return least;
}
export const PAD = 0.36;
export const zoneAt = (a: Attack): [number, number] => refuge(a);

const scratch = makeBody();
export interface Ask {
  id: number;
  kind: Kind;
  side: -1 | 1;
  born: number;
  /** 0에서 1로 다가간다. 1은 닿지 않는다. */
  hard: number;
  fit: Fit;
  random: () => number;
  aim?: number;
  fake?: boolean;
  slow?: number;
}
export const POSES: readonly { lean: number; duck: number; arms: Arms; name: string }[] = [
  { lean: 0, duck: 0, arms: "up", name: "만세" },
  { lean: 0, duck: 0, arms: "right", name: "한 손 번쩍" },
  { lean: 0, duck: 0, arms: "left", name: "한 손 번쩍" },
  { lean: 0, duck: 0, arms: "out", name: "두 팔 벌리기" },
  { lean: 0.8, duck: 0, arms: "up", name: "기울여 만세" },
  { lean: -0.8, duck: 0, arms: "up", name: "기울여 만세" },
  { lean: 0.8, duck: 0, arms: "left", name: "옆구리 늘리기" },
  { lean: -0.8, duck: 0, arms: "right", name: "옆구리 늘리기" },
];
/** 카메라에 다 보이는 자세인가. */
export function fits(fit: Fit, lean: number, duck: number, arms: Arms) {
  const v = viewOf(fit);
  const { p } = pose(fit, lean, duck, arms, scratch);
  if (arms === "rest") return true;
  for (const i of [7, 8]) {
    const lifted = i === 7 ? arms !== "right" : arms !== "left";
    if (lifted && (p[i * 2] < v.left + 0.08 || p[i * 2] > v.right - 0.08 || p[i * 2 + 1] < v.top + 0.08)) return false;
  }
  return true;
}

export function makeAttack({ id, kind, side, born, hard, fit, random, aim = 0, fake, slow = 1 }: Ask): Attack {
  const long = { sweep: 1.7, over: 2.2, barrier: 1.15, diagonal: 1.6, cross: 0.75, rotate: 2.6, lock: 0.45, echo: 0.5, gate: 1.7, zone: 0.6, low: 0.8, hands: 0.5, pose: 0.6 }[kind];
  const wait = { sweep: 1.15, over: 1.2, barrier: 1.35, diagonal: 1.25, cross: 1.5, rotate: 1.2, lock: 1.3, echo: 1.15, gate: 1.3, zone: 1.7, low: 1.6, hands: 2.1, pose: 2.7 }[kind];
  const a: Attack = {
    id, kind, side, born, fit, aim, fake,
    warn: wait * (1 - 0.38 * hard) * slow,
    lock: (kind === "lock" ? 0.62 - 0.14 * hard : 0.3) * slow,
    active: long * (1 - 0.22 * hard) * slow,
    parts: kind === "low" ? PART.hands : fit.stand && kind !== "cross" && kind !== "rotate" ? PART.head | PART.torso : PART.head,
    need: (kind === "zone" ? 0.7 : 0.5) + 0.28 * hard * (kind === "zone" ? 0.5 : 1) + random() * 0.08,
  };
  if (kind === "hands") {
    const v = viewOf(fit);
    const place = (x: number, y: number): [number, number] => [Math.max(v.left + 0.3, Math.min(v.right - 0.3, x)), Math.max(v.top + 0.3, y)];
    const high = random();
    const two = random() < 0.35 + 0.5 * hard;
    const [x, y] = high < 0.4 ? [0.72, -1.1] : high < 0.75 ? [1.15, -0.45] : [0.95, -0.8];
    a.pads = two ? [place(-x, y), place(x, y)] : [place(side * x, y)];
  }
  if (kind === "pose") {
    const pool = POSES.filter((p) => fits(fit, p.lean, p.duck, p.arms) && (hard > 0.25 || p.lean === 0));
    const pick = pool.length ? pool[Math.floor(random() * pool.length)] : { lean: side * 0.8, duck: 0, arms: "rest" as Arms };
    a.goal = { ...pick, body: pose(fit, pick.lean, pick.duck, pick.arms, makeBody()) };
    a.pass = 0.62 + 0.12 * hard;
  }
  return a;
}
