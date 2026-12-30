import { KINDS, type BodyKind, type World } from "./world.ts";

/** 목성 80개쯤의 질량이면 중심에서 수소가 타기 시작한다. 태양의 0.08배. */
export const IGNITION_MASS = 80;
/** 이보다 무거운 중성자별은 스스로를 버티지 못한다. 태양의 약 2.2배. */
export const COLLAPSE_MASS = 2200;
/** 블랙홀의 반지름은 질량에 비례한다. 실제 비율이 아니라 보이는 크기로 맞췄다. */
export const HORIZON_PER_MASS = 0.002;

export interface Merge {
  /** 남은 천체와 사라진 천체. */
  id: number;
  lostId: number;
  kind: BodyKind;
  lostKind: BodyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 합친 뒤의 질량. */
  mass: number;
  radius: number;
  lostRadius: number;
  lostMass: number;
  /** 부딪히기 직전 서로 다가간 방향과 빠르기. */
  impactX: number;
  impactY: number;
  /** 열과 파편으로 바뀌어 사라진 운동 에너지. */
  lostEnergy: number;
  /** 합쳐지면서 다른 종류가 되었으면 그 종류. */
  became: BodyKind | null;
}

const BLACK_HOLE = KINDS.indexOf("blackhole");

/** 부피를 더한 반지름. 밀도가 서로 다른 천체를 섞어도 부피는 그대로라고 본다. */
export const mergedRadius = (a: number, b: number) => Math.cbrt(a ** 3 + b ** 3);

function evolve(kind: BodyKind, mass: number): BodyKind {
  if (kind === "gas" && mass >= IGNITION_MASS) return "dwarf";
  if (kind === "neutron" && mass >= COLLAPSE_MASS) return "blackhole";
  return kind;
}

/** 두 천체를 하나로 합친다. 질량과 운동량을 지키고 운동 에너지는 일부 잃는다. */
export function merge(world: World, a: number, b: number): Merge {
  const { x, y, vx, vy, mass, radius, spin, kind } = world;
  // 블랙홀은 질량과 상관없이 남는다. 그 밖에는 무거운 쪽이 남는다.
  const aHole = kind[a] === BLACK_HOLE;
  const bHole = kind[b] === BLACK_HOLE;
  const keepA = aHole !== bHole ? aHole : mass[a] >= mass[b];
  const keep = keepA ? a : b;
  const lose = keepA ? b : a;

  const m1 = mass[keep];
  const m2 = mass[lose];
  const total = m1 + m2;
  const dvx = vx[lose] - vx[keep];
  const dvy = vy[lose] - vy[keep];
  const result: Merge = {
    id: world.id[keep],
    lostId: world.id[lose],
    kind: world.kindAt(keep),
    lostKind: world.kindAt(lose),
    x: x[lose],
    y: y[lose],
    vx: 0,
    vy: 0,
    mass: total,
    radius: radius[keep],
    lostRadius: radius[lose],
    lostMass: m2,
    impactX: dvx,
    impactY: dvy,
    // 두 물체의 운동 에너지에서 합친 뒤의 것을 빼면 환산질량 × 상대속력²의 절반이 남는다.
    lostEnergy: (0.5 * (m1 * m2) * (dvx * dvx + dvy * dvy)) / total,
    became: null,
  };

  x[keep] = (m1 * x[keep] + m2 * x[lose]) / total;
  y[keep] = (m1 * y[keep] + m2 * y[lose]) / total;
  vx[keep] = (m1 * vx[keep] + m2 * vx[lose]) / total;
  vy[keep] = (m1 * vy[keep] + m2 * vy[lose]) / total;
  spin[keep] = (m1 * spin[keep] + m2 * spin[lose]) / total;
  mass[keep] = total;

  const became = evolve(result.kind, total);
  if (kind[keep] === BLACK_HOLE) radius[keep] *= total / m1;
  else if (became === "blackhole") radius[keep] = total * HORIZON_PER_MASS;
  else radius[keep] = mergedRadius(radius[keep], radius[lose]);
  if (became !== result.kind) {
    kind[keep] = KINDS.indexOf(became);
    result.became = became;
  }
  result.vx = vx[keep];
  result.vy = vy[keep];
  world.removeAt(lose);
  return result;
}

/**
 * 방금 dt 동안 지나온 길에서 두 원이 닿았는지 본다. 끝난 자리만 보면
 * 빠른 천체가 한 단계에 상대를 뛰어넘어 버린다(터널링).
 * 상대 위치를 직선으로 보고 가장 가까웠던 순간의 거리를 잰다.
 * 닿았으면 단계 안에서의 시각 0~1, 아니면 -1.
 */
export function sweptContact(world: World, i: number, j: number, dt: number) {
  const { x, y, vx, vy, radius } = world;
  const wx = (vx[j] - vx[i]) * dt;
  const wy = (vy[j] - vy[i]) * dt;
  const ex = x[j] - x[i];
  const ey = y[j] - y[i];
  const reach = radius[i] + radius[j];
  // 시작 위치 = 끝 위치 - 이동. 거리² = |s + w·t|²가 가장 작은 t를 찾는다.
  const sx = ex - wx;
  const sy = ey - wy;
  const w2 = wx * wx + wy * wy;
  const t = w2 > 0 ? Math.min(1, Math.max(0, -(sx * wx + sy * wy) / w2)) : 1;
  const nx = sx + wx * t;
  const ny = sy + wy * t;
  return nx * nx + ny * ny < reach * reach ? t : -1;
}

/**
 * 부딪힌 쌍을 찾아 합친다. 천체를 x 순서로 세워 두고, 지나온 길의 범위가
 * 겹치는 이웃만 비교한다(sweep and prune).
 */
export function createCollider() {
  let order = new Int32Array(0);
  let low = new Float64Array(0);
  let high = new Float64Array(0);
  let known = 0;

  return function collide(world: World, dt: number, report: (merge: Merge) => void) {
    for (;;) {
      const { count, x, vx, radius } = world;
      if (order.length < count) {
        order = new Int32Array(world.capacity);
        low = new Float64Array(world.capacity);
        high = new Float64Array(world.capacity);
        known = 0;
      }
      if (known !== count) {
        for (let i = 0; i < count; i++) order[i] = i;
        known = count;
      }
      for (let i = 0; i < count; i++) {
        const from = x[i] - vx[i] * dt;
        low[i] = Math.min(from, x[i]) - radius[i];
        high[i] = Math.max(from, x[i]) + radius[i];
      }
      // 단계마다 순서가 거의 그대로여서 삽입 정렬이 가장 빠르다.
      for (let i = 1; i < count; i++) {
        const item = order[i];
        const key = low[item];
        let j = i - 1;
        while (j >= 0 && low[order[j]] > key) {
          order[j + 1] = order[j];
          j--;
        }
        order[j + 1] = item;
      }
      let first = 2;
      let hitA = -1;
      let hitB = -1;
      for (let i = 0; i < count; i++) {
        const a = order[i];
        for (let k = i + 1; k < count && low[order[k]] < high[a]; k++) {
          const b = order[k];
          const t = sweptContact(world, a, b, dt);
          if (t >= 0 && t < first) {
            first = t;
            hitA = a;
            hitB = b;
          }
        }
      }
      if (hitA < 0) return;
      // 가장 먼저 닿은 쌍부터 합치고, 합친 뒤의 모습으로 다시 찾는다.
      report(merge(world, hitA, hitB));
    }
  };
}
