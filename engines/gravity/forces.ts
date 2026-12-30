import { G, SOFTENING } from "./units.ts";
import type { World } from "./world.ts";

/** 모든 천체의 가속도를 새로 구해 world.ax, world.ay에 적는다. */
export interface ForceSolver {
  /**
   * 가장 급하게 도는 쌍의 각속도 제곱 G(m₁+m₂)/r³의 최댓값을 돌려준다.
   * 이 값이 크면 한 단계를 더 잘게 나눠야 한다.
   */
  (world: World): number;
}

/**
 * 모든 쌍을 직접 더한다. O(N²).
 * 한 쌍은 한 번만 계산하고 크기가 같고 방향이 반대인 힘을 양쪽에 나눠 준다.
 */
export const directForces: ForceSolver = (world) => {
  const { count, x, y, ax, ay, mass } = world;
  const soft = SOFTENING * SOFTENING;
  ax.fill(0, 0, count);
  ay.fill(0, 0, count);
  let fastest = 0;
  for (let i = 0; i < count; i++) {
    const xi = x[i];
    const yi = y[i];
    const mi = mass[i];
    let axi = 0;
    let ayi = 0;
    for (let j = i + 1; j < count; j++) {
      const dx = x[j] - xi;
      const dy = y[j] - yi;
      const d2 = dx * dx + dy * dy + soft;
      const k = G / (d2 * Math.sqrt(d2));
      const mj = mass[j];
      axi += k * mj * dx;
      ayi += k * mj * dy;
      ax[j] -= k * mi * dx;
      ay[j] -= k * mi * dy;
      const rate = k * (mi + mj);
      if (rate > fastest) fastest = rate;
    }
    ax[i] += axi;
    ay[i] += ayi;
  }
  world.dirty = false;
  return fastest;
};
