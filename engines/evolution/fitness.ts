import { Body, STEP } from "./physics.ts";

/**
 * 적합도 = w₁·거리 - w₂·(쓴 에너지 / 몸무게) - w₃·(위아래로 흔들린 길이).
 * 셋 다 미터다. 에너지를 몸무게(mg)로 나누면 '그 힘으로 자기 몸을 들어 올릴 수 있는 높이'가
 * 되어 거리와 바로 더하고 뺄 수 있고, 무거운 생명체와 가벼운 생명체를 같은 자로 잰다.
 */
export interface Weights {
  distance: number;
  energy: number;
  stability: number;
}
export const DISTANCE_ONLY: Weights = { distance: 1, energy: 0, stability: 0 };

export interface Score {
  fitness: number;
  distance: number;
  energy: number;
  bounce: number;
  broken: boolean;
}
/** 계산이 깨진 개체의 점수. 누구보다 낮아서 자손을 남기지 못한다. */
export const BROKEN = -1000;
/** 뼈가 이보다 늘어나 있으면 물리를 어긴 것으로 본다. */
const MAX_STRAIN = 0.2;

export function score(body: Body, weights: Weights, gravity: number): Score {
  const { distance, energy, bounce } = body;
  const broken = body.broken || body.strain() > MAX_STRAIN;
  const fitness = weights.distance * distance - (weights.energy * energy) / (body.mass * gravity) - weights.stability * bounce;
  return { fitness: broken ? BROKEN : fitness, distance: broken ? 0 : distance, energy, bounce, broken };
}

/** 처음부터 끝까지 돌려 점수를 매긴다. */
export function evaluate(body: Body, genes: ArrayLike<number>, offset: number, seconds: number, weights: Weights, gravity: number) {
  body.reset(genes, offset);
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) body.step();
  return score(body, weights, gravity);
}
