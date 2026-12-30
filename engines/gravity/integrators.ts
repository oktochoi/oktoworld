import type { ForceSolver } from "./forces.ts";
import type { World } from "./world.ts";

/**
 * 가속도를 속도와 위치로 바꾸는 방법들. 모두 dt만큼 한 번 나아간다.
 * 게임은 velocityVerlet만 쓴다. 나머지는 글의 비교 실험과 테스트에서 쓴다.
 * 돌려주는 값은 ForceSolver와 같은 "가장 급한 쌍"이다.
 */
export type Integrator = (world: World, dt: number, forces: ForceSolver) => number;

const kick = (world: World, dt: number) => {
  const { count, vx, vy, ax, ay } = world;
  for (let i = 0; i < count; i++) {
    vx[i] += ax[i] * dt;
    vy[i] += ay[i] * dt;
  }
};
const drift = (world: World, dt: number) => {
  const { count, x, y, vx, vy } = world;
  for (let i = 0; i < count; i++) {
    x[i] += vx[i] * dt;
    y[i] += vy[i] * dt;
  }
};

/** 지금 속도로 위치를, 지금 가속도로 속도를 바꾼다. 궤도가 점점 벌어진다. */
export const explicitEuler: Integrator = (world, dt, forces) => {
  const rate = forces(world);
  drift(world, dt);
  kick(world, dt);
  return rate;
};

/** 속도를 먼저 바꾸고 바뀐 속도로 위치를 옮긴다. 한 줄의 순서만 다르다. */
export const semiImplicitEuler: Integrator = (world, dt, forces) => {
  const rate = forces(world);
  kick(world, dt);
  drift(world, dt);
  return rate;
};

/**
 * 반 걸음 가속 → 한 걸음 이동 → 반 걸음 가속.
 * 끝에서 구한 가속도를 다음 단계의 처음에 다시 쓰므로 힘 계산은 단계마다 한 번이다.
 * 식을 풀어 쓰면 x + v·dt + a·dt²/2, v + (a + a')·dt/2와 같다.
 */
export const velocityVerlet: Integrator = (world, dt, forces) => {
  if (world.dirty) forces(world);
  kick(world, dt / 2);
  drift(world, dt);
  const rate = forces(world);
  kick(world, dt / 2);
  return rate;
};

/** 반 걸음 이동 → 한 걸음 가속 → 반 걸음 이동. 위치와 속도가 엇갈려 뛰는 도약법. */
export const leapfrog: Integrator = (world, dt, forces) => {
  drift(world, dt / 2);
  const rate = forces(world);
  kick(world, dt);
  drift(world, dt / 2);
  world.dirty = true;
  return rate;
};

/** 기울기를 네 번 재서 평균 낸다. 정확하지만 힘 계산이 네 배이고 에너지가 조금씩 샌다. */
export const rungeKutta4: Integrator = (world, dt, forces) => {
  const n = world.count;
  const start = {
    x: world.x.slice(0, n),
    y: world.y.slice(0, n),
    vx: world.vx.slice(0, n),
    vy: world.vy.slice(0, n),
  };
  const sum = {
    x: new Float64Array(n),
    y: new Float64Array(n),
    vx: new Float64Array(n),
    vy: new Float64Array(n),
  };
  let rate = 0;
  for (const [weight, ahead] of [
    [1, 0.5],
    [2, 0.5],
    [2, 1],
    [1, 0],
  ]) {
    rate = Math.max(rate, forces(world));
    for (let i = 0; i < n; i++) {
      const dx = world.vx[i];
      const dy = world.vy[i];
      const dvx = world.ax[i];
      const dvy = world.ay[i];
      sum.x[i] += weight * dx;
      sum.y[i] += weight * dy;
      sum.vx[i] += weight * dvx;
      sum.vy[i] += weight * dvy;
      world.x[i] = start.x[i] + dx * dt * ahead;
      world.y[i] = start.y[i] + dy * dt * ahead;
      world.vx[i] = start.vx[i] + dvx * dt * ahead;
      world.vy[i] = start.vy[i] + dvy * dt * ahead;
    }
  }
  for (let i = 0; i < n; i++) {
    world.x[i] = start.x[i] + (sum.x[i] * dt) / 6;
    world.y[i] = start.y[i] + (sum.y[i] * dt) / 6;
    world.vx[i] = start.vx[i] + (sum.vx[i] * dt) / 6;
    world.vy[i] = start.vy[i] + (sum.vy[i] * dt) / 6;
  }
  world.dirty = true;
  return rate;
};
