import { createBarnesHut } from "./barnes-hut.ts";
import { createCollider, type Merge } from "./collisions.ts";
import { directForces, type ForceSolver } from "./forces.ts";
import { velocityVerlet } from "./integrators.ts";
import { STEP } from "./units.ts";
import type { World } from "./world.ts";

/** 천체가 이보다 많으면 나무로 계산한다. scripts/gravity-lab/bench.mjs로 정했다. */
export const TREE_FROM = 400;
/** 가장 급한 쌍이 한 바퀴 도는 동안 적어도 이만큼 나눠 계산한다. */
const STEPS_PER_TURN = 120;
const MAX_SUBSTEPS = 16;
/** 화면이 멈췄다 돌아와도 한꺼번에 따라잡지 않는다. */
const MAX_FRAME = 0.1;

/** 힘 계산 방법을 천체 수에 맞춰 고른다. */
export function createForces(): ForceSolver {
  const tree = createBarnesHut(0.5);
  return (world) => (world.count > TREE_FROM ? tree(world) : directForces(world));
}

/** 고정된 시간만큼 한 단계 나아간다. 급한 쌍이 있으면 안에서 2, 4, 8, 16번으로 나눈다. */
export function createStepper() {
  const forces = createForces();
  const collide = createCollider();
  let fastest = 0;

  return {
    forces,
    /** 이번 단계에 쓴 힘 계산 횟수를 돌려준다. */
    step(world: World, dt: number, report: (merge: Merge) => void) {
      if (world.dirty) fastest = forces(world);
      const turn = (2 * Math.PI) / Math.sqrt(fastest || 1e-12);
      let parts = 1;
      while (parts < MAX_SUBSTEPS && dt / parts > turn / STEPS_PER_TURN) parts *= 2;
      const h = dt / parts;
      for (let i = 0; i < parts; i++) {
        fastest = velocityVerlet(world, h, forces);
        collide(world, h, report);
        world.time += h;
      }
      const { count, angle, spin } = world;
      for (let i = 0; i < count; i++) angle[i] += spin[i] * dt;
      return parts;
    },
  };
}

export interface SimulationOptions {
  onMerge?: (merge: Merge) => void;
  /** 한 단계가 끝날 때마다 불린다. */
  onStep?: (world: World) => void;
  now?: () => number;
}

/**
 * 화면 주기와 물리 주기를 나누는 시계.
 * 지난 실제 시간을 모아 두었다가 STEP만큼 찰 때마다 한 단계를 계산한다.
 * 빠르게 돌려도 STEP은 커지지 않고 단계 수만 늘어난다.
 */
export function createSimulation(world: World, { onMerge, onStep, now }: SimulationOptions = {}) {
  const clock = now ?? (() => performance.now());
  const stepper = createStepper();
  let pool = 0;
  const report = (merge: Merge) => onMerge?.(merge);

  return {
    world,
    paused: false,
    speed: 1,
    /** 한 프레임에 물리 계산에 쓸 수 있는 시간(ms). */
    budget: 9,
    /** 계산이 밀려 실제로 나아간 비율. 1이면 고른 속도 그대로다. */
    pace: 1,
    /** 지난 프레임에 계산한 단계 수와 걸린 시간. */
    steps: 0,
    cost: 0,
    /** 마지막 단계를 지나 남은 시간의 비율. 그릴 때 이만큼 앞당겨 그린다. */
    alpha: 0,
    step: () => stepper.step(world, STEP, report),
    /** 실제로 지난 시간(초)을 넘긴다. */
    advance(seconds: number) {
      this.steps = 0;
      this.cost = 0;
      if (this.paused || world.count === 0) return;
      const started = clock();
      const wanted = Math.min(seconds, MAX_FRAME) * this.speed;
      pool += wanted;
      let done = 0;
      while (pool >= STEP) {
        stepper.step(world, STEP, report);
        onStep?.(world);
        pool -= STEP;
        done++;
        this.cost = clock() - started;
        // 예산을 넘기면 밀린 시간을 버린다. 쌓아 두면 다음 프레임이 더 늦어진다.
        if (this.cost > this.budget) break;
      }
      const owed = Math.floor(pool / STEP);
      this.pace += ((owed ? done / (done + owed) : 1) - this.pace) * 0.1;
      if (owed) pool -= owed * STEP;
      this.steps = done;
      this.alpha = pool / STEP;
    },
    reset() {
      pool = 0;
      this.pace = 1;
      this.alpha = 0;
    },
  };
}

export type Simulation = ReturnType<typeof createSimulation>;
