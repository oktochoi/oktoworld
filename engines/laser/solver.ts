import { gapAt, isTask, fireAt, ceaseAt, type Attack } from "./attacks.ts";
import { ARMS, PART, headOf, headY, makeBody, pose, type Body, type Fit } from "./body.ts";

/**
 * 피할 길이 있는지 살핀다. 사람이 할 수 있는 자세를 격자로 두고 시간을 뒤에서부터 거슬러 온다.
 * 어느 순간의 자세가 안전하고, 거기서 다음 순간의 살아남는 자세로 갈 수 있으면 그 자세도 살아남는다.
 */
export const STEP = 0.12;
const LEAN = 9;
const DUCK = 3;
/** 한 걸음에 기울기는 한 칸(범위의 1/4), 숙이기와 팔도 한 칸만 바뀐다. 끝에서 끝까지 0.96초다. */
const NEAR: readonly (readonly number[])[] = [[1, 2, 4], [0, 3], [0, 3], [1, 2], [0]];
/** 사람의 반응과 카메라의 늦음. 경고가 뜨고 이만큼은 움직이지 못한다고 본다. */
export const REACTION = 0.42;
/** 격자와 실제 자세의 차이, 좌표의 떨림을 헤아린 여유. */
const MARGIN = 0.02;

interface Grid {
  bodies: Body[];
  next: number[][];
}
const cache = new WeakMap<Fit, [Grid, Grid]>();
const at = (lean: number, duck: number, arms: number) => arms * LEAN * DUCK + duck * LEAN + lean;

function build(fit: Fit, arms: number): Grid {
  const bodies: Body[] = [];
  const next: number[][] = [];
  for (let k = 0; k < arms; k++)
    for (let d = 0; d < DUCK; d++)
      for (let l = 0; l < LEAN; l++) {
        bodies.push(pose(fit, l / 4 - 1, d / 2, ARMS[k], makeBody()));
        const list: number[] = [];
        for (const l2 of [l - 1, l, l + 1]) for (const d2 of [d - 1, d, d + 1]) if (l2 >= 0 && l2 < LEAN && d2 >= 0 && d2 < DUCK) list.push(at(l2, d2, k));
        if (arms > 1) for (const k2 of NEAR[k]) list.push(at(l, d, k2));
        next.push(list);
      }
  return { bodies, next };
}
function gridOf(fit: Fit, arms: boolean) {
  let pair = cache.get(fit);
  if (!pair) cache.set(fit, (pair = [build(fit, 1), build(fit, ARMS.length)]));
  return pair[arms ? 1 : 0];
}
/** 지금 자세와 가장 가까운 칸. */
export function cellOf(fit: Fit, body: Body) {
  const [x, y] = headOf(body);
  const lean = Math.max(-1, Math.min(1, x / (x < 0 ? fit.left : fit.right)));
  const duck = Math.max(0, Math.min(1, (y - headY(fit)) / fit.down));
  return at(Math.round((lean + 1) * 4), Math.round(duck * 2), 0);
}

export interface Answer {
  /** 지금 있을 수 있는 자세마다 살아남을 수 있는가. */
  alive: boolean[];
  /** 지금 안전한 자세 가운데 살아남는 몫. */
  share: number;
}
/** from부터 모든 공격이 끝날 때까지. reaction 동안은 움직이지 못한다. */
export function survive(attacks: readonly Attack[], fit: Fit, from: number, reaction = REACTION): Answer {
  const live = attacks.filter((a) => !a.fake && !isTask(a.kind) && ceaseAt(a) > from);
  const { bodies, next } = gridOf(fit, live.some((a) => (a.parts & (PART.hands | PART.arms)) !== 0));
  const end = Math.max(from, ...live.map(ceaseAt));
  const steps = Math.ceil((end - from) / STEP);
  let alive: boolean[] = bodies.map(() => true);
  // 걸음 사이를 지나치지 않도록 한 걸음을 셋으로 나누어 본다.
  const safe = (i: number, t: number) => {
    for (const a of live) {
      for (const s of [t, t + STEP / 3, t + (STEP * 2) / 3]) if (s >= fireAt(a) - 0.02 && s <= ceaseAt(a) + 0.02 && gapAt(a, bodies[i], s) < MARGIN) return false;
    }
    return true;
  };
  let start = alive;
  for (let k = steps; k >= 0; k--) {
    const t = from + k * STEP;
    const free = t >= from + reaction;
    const before = alive;
    alive = bodies.map((_, i) => (free ? next[i].some((j) => before[j]) : before[i]) && safe(i, t));
    if (k === 0) start = bodies.map((_, i) => safe(i, t));
  }
  let [ok, all] = [0, 0];
  for (let i = 0; i < alive.length; i++) {
    all += +start[i];
    ok += +(start[i] && alive[i]);
  }
  return { alive, share: all ? ok / all : 0 };
}
/** 지금 어디에 있든 피할 수 있는가. */
export const fair = (attacks: readonly Attack[], fit: Fit, from: number) => survive(attacks, fit, from).share === 1;
