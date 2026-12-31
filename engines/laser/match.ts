import { J, SEEN, type Body, type Joint } from "./body.ts";

/** 팔다리를 나타내는 화살표. 몸이 어디에 있고 얼마나 큰지는 화살표에 남지 않는다. */
const ARROWS: readonly (readonly [Joint, Joint, number])[] = [
  ["shoulderL", "elbowL", 1], ["elbowL", "wristL", 1.2], ["shoulderR", "elbowR", 1], ["elbowR", "wristR", 1.2],
  ["hipL", "kneeL", 0.6], ["kneeL", "ankleL", 0.6], ["hipR", "kneeR", 0.6], ["kneeR", "ankleR", 0.6],
];
const angleBetween = (ax: number, ay: number, bx: number, by: number) => Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));

/** 이만큼까지 벌어지면 그 팔은 맞은 것으로 보여 준다. */
const RIGHT = Math.PI / 8;
export type Limb = "neck" | "upperL" | "foreL" | "upperR" | "foreR";
const LIMBS: readonly (readonly [Limb, Joint, Joint])[] = [["upperL", "shoulderL", "elbowL"], ["foreL", "elbowL", "wristL"], ["upperR", "shoulderR", "elbowR"], ["foreR", "elbowR", "wristR"]];
const neckOf = (b: Body): [number, number] => {
  const [l, r] = [J.shoulderL * 2, J.shoulderR * 2];
  return [b.p[0] - (b.p[l] + b.p[r]) / 2, b.p[1] - (b.p[l + 1] + b.p[r + 1]) / 2];
};
/** 어느 팔이 맞고 어느 팔이 아직 다른지. 화면에서 고칠 곳을 짚어 준다. */
export function matched(a: Body, goal: Body): Set<Limb> {
  const out = new Set<Limb>();
  if (a.c[J.nose] > SEEN && angleBetween(...neckOf(a), ...neckOf(goal)) < RIGHT) out.add("neck");
  for (const [name, from, to] of LIMBS) {
    const [i, j] = [J[from], J[to]];
    if (Math.min(a.c[i], a.c[j]) <= SEEN) continue;
    if (angleBetween(a.p[j * 2] - a.p[i * 2], a.p[j * 2 + 1] - a.p[i * 2 + 1], goal.p[j * 2] - goal.p[i * 2], goal.p[j * 2 + 1] - goal.p[i * 2 + 1]) < RIGHT) out.add(name);
  }
  return out;
}

export interface Match {
  /** 0~1. 1이면 모든 화살표의 방향이 같다. */
  score: number;
  /** 견준 화살표의 수. 보이지 않는 팔은 견주지 않는다. */
  seen: number;
}
/**
 * 두 자세가 얼마나 비슷한가. 뼈마다 방향이 벌어진 각을 재어 0도면 1점, 60도면 0점으로 매기고 무게를 두어 평균한다.
 * 몸이 기운 쪽은 어깨 가운데에서 머리로 가는 화살표로 따로 본다. need에 든 팔이 안 보이면 0점이다.
 */
export function similarity(a: Body, goal: Body, legs = false): Match {
  let sum = 0;
  let weight = 0;
  let seen = 0;
  const add = (ax: number, ay: number, bx: number, by: number, w: number) => {
    sum += w * Math.max(0, 1 - angleBetween(ax, ay, bx, by) / (Math.PI / 3));
    weight += w;
    seen++;
  };
  if (a.c[J.nose] > SEEN) add(...neckOf(a), ...neckOf(goal), 0.8);
  for (const [from, to, w] of ARROWS) {
    if (!legs && w < 1) continue;
    const [i, j] = [J[from], J[to]];
    if (goal.c[i] <= SEEN || goal.c[j] <= SEEN) continue;
    if (a.c[i] <= SEEN || a.c[j] <= SEEN) {
      weight += w;
      continue;
    }
    add(a.p[j * 2] - a.p[i * 2], a.p[j * 2 + 1] - a.p[i * 2 + 1], goal.p[j * 2] - goal.p[i * 2], goal.p[j * 2 + 1] - goal.p[i * 2 + 1], w);
  }
  return { score: weight ? sum / weight : 0, seen };
}

/** 두 점 무리를 옮기고 늘리고 돌려 가장 잘 겹쳤을 때 남는 차이(프로크루스테스 거리, 0~1). 글의 비교에 쓴다. */
export function procrustes(a: ArrayLike<number>, b: ArrayLike<number>, rotate = true) {
  const n = a.length / 2;
  const center = (v: ArrayLike<number>) => {
    let [x, y] = [0, 0];
    for (let i = 0; i < n; i++) {
      x += v[i * 2] / n;
      y += v[i * 2 + 1] / n;
    }
    const out = Array.from({ length: n * 2 }, (_, i) => v[i] - (i % 2 ? y : x));
    const size = Math.sqrt(out.reduce((s, c) => s + c * c, 0)) || 1;
    return out.map((c) => c / size);
  };
  const [p, q] = [center(a), center(b)];
  let dot = 0;
  let cross = 0;
  for (let i = 0; i < n; i++) {
    dot += p[i * 2] * q[i * 2] + p[i * 2 + 1] * q[i * 2 + 1];
    cross += p[i * 2] * q[i * 2 + 1] - p[i * 2 + 1] * q[i * 2];
  }
  const same = rotate ? Math.hypot(dot, cross) : Math.max(0, dot);
  return Math.sqrt(Math.max(0, 1 - same * same));
}
