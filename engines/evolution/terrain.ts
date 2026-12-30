import { createRandom } from "../random.ts";

export const GROUNDS = ["flat", "uphill", "downhill", "ice", "bumpy", "obstacles", "random"] as const;
export type GroundKind = (typeof GROUNDS)[number];

export interface Environment {
  ground: GroundKind;
  /** m/s². 지구 9.8, 달 1.62. */
  gravity: number;
  /** 오르막과 내리막의 기울기(도). */
  slope: number;
  /** 바닥의 마찰을 관절의 마찰에 곱한다. */
  friction: number;
  /** 지형을 만드는 씨앗. */
  seed: number;
}

export const EARTH: Environment = { ground: "flat", gravity: 9.8, slope: 8, friction: 1, seed: 1 };

/** 높이를 적어 두는 간격(m). */
export const CELL = 0.25;
const BEFORE = 80;
const CELLS = 2400;

/** 높이를 띄엄띄엄 적고 사이를 직선으로 잇는다. 평평한 곳과 비탈은 식 하나로 끝난다. */
export interface Terrain {
  /** 비탈의 기울기(높이/거리). heights가 없을 때 쓴다. */
  grade: number;
  heights: Float64Array | null;
  friction: number;
  height(x: number): number;
}

/** 삼각함수를 쓰지 않고 적어 두는 tan 값. 어느 기기에서나 같은 바닥이 나온다. */
const tangent = (degrees: number) => {
  const r = (degrees * 3.141592653589793) / 180;
  const s = r * r;
  return r * (1 + (s / 3) * (1 + (2 * s) / 5 + (17 * s * s) / 105));
};

export function createTerrain({ ground, slope, friction, seed }: Environment): Terrain {
  const grade = ground === "uphill" ? tangent(slope) : ground === "downhill" ? -tangent(slope) : 0;
  let heights: Float64Array | null = null;
  if (ground === "bumpy" || ground === "obstacles" || ground === "random") {
    const random = createRandom(seed * 7919 + 13);
    heights = new Float64Array(CELLS);
    let level = 0;
    let wall = BEFORE + 10;
    let lean = 0;
    for (let i = 0; i < CELLS; i++) {
      const x = (i - BEFORE) * CELL;
      // 출발하는 곳은 누구에게나 평평하다.
      const ease = x < 1.5 ? 0 : Math.min(1, (x - 1.5) / 6);
      if (ground === "bumpy") heights[i] = ease * (random() * 0.16);
      else if (ground === "obstacles") {
        if (i === wall) {
          const tall = 0.08 + random() * 0.1 + Math.min(0.22, x * 0.006);
          const wide = 1 + random.int(3);
          for (let k = 0; k < wide && i + k < CELLS; k++) heights[i + k] = tall;
          wall += wide + 7 + random.int(8);
        }
      } else {
        if (i % 6 === 0) lean = (random() - 0.5) * 0.36;
        level += ease * lean * CELL;
        heights[i] = level + ease * random() * 0.06;
      }
    }
  }
  const height = (x: number) => {
    if (!heights) return grade * x;
    const at = Math.min(CELLS - 1.001, Math.max(0, x / CELL + BEFORE));
    const i = Math.floor(at);
    return heights[i] + (heights[i + 1] - heights[i]) * (at - i);
  };
  return { grade, heights, friction: friction * (ground === "ice" ? 0.12 : 1), height };
}

/** 적어 둔 높이에서 x가 놓인 칸. physics.ts의 안쪽 반복문이 쓴다. */
export const cellOf = (x: number) => Math.min(CELLS - 2, Math.max(0, Math.floor(x / CELL + BEFORE)));
export const cellStart = (i: number) => (i - BEFORE) * CELL;
