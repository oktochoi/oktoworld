import type { Creature } from "./creature.ts";
import { DISTANCE_ONLY, evaluate, type Score, type Weights } from "./fitness.ts";
import { DEFAULTS, adapt, breed, diversity, randomGenes, ranking, type Settings } from "./ga.ts";
import { GENES_PER_MUSCLE } from "./genome.ts";
import { Body } from "./physics.ts";
import { createRandom } from "../random.ts";
import { EARTH, createTerrain, type Environment } from "./terrain.ts";

export interface Plan {
  creature: Creature;
  environment: Environment;
  settings: Settings;
  weights: Weights;
  /** 한 마리를 지켜보는 시간(초). */
  seconds: number;
  seed: number;
  /** 쓸 수 있는 에너지(J). */
  budget?: number;
}
export const makePlan = (creature: Creature, change: Partial<Omit<Plan, "creature">> = {}): Plan => ({
  creature,
  environment: EARTH,
  settings: DEFAULTS,
  weights: DISTANCE_ONLY,
  seconds: 12,
  seed: 1,
  ...change,
});

/** 한 세대를 다 재고 남기는 기록. */
export interface Generation {
  generation: number;
  best: number;
  mean: number;
  median: number;
  bestDistance: number;
  meanDistance: number;
  medianDistance: number;
  diversity: number;
  rate: number;
  broken: number;
  champion: number[];
}

/** 이어서 하는 데 필요한 모든 것. */
export interface Checkpoint {
  generation: number;
  genes: number[];
  random: number;
  record: number;
  stalled: number;
}

const middle = (sorted: number[]) => {
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};
const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** 진화 한 판. 화면도 Worker도 모르는 순수한 계산이다. */
export function createEvolution(plan: Plan, from?: Checkpoint) {
  const size = plan.creature.muscles.length * GENES_PER_MUSCLE;
  const random = createRandom(from ? from.random : plan.seed);
  let genes: Float64Array = from ? Float64Array.from(from.genes) : randomGenes(plan.settings.population, size, random);
  let parents: Uint16Array = new Uint16Array((genes.length / size) * 2);
  let generation = from?.generation ?? 1;
  let record = from?.record ?? -Infinity;
  let stalled = from?.stalled ?? 0;
  let scores: Score[] | null = null;
  const terrain = createTerrain(plan.environment);
  const { gravity } = plan.environment;
  const body = new Body(plan.creature, terrain, { gravity, budget: plan.budget });

  return {
    plan,
    size,
    get generation() {
      return generation;
    },
    get genes() {
      return genes;
    },
    get parents() {
      return parents;
    },
    get count() {
      return genes.length / size;
    },
    /** 지금 세대를 한 마리씩 잰다. 이미 쟀으면 그 결과를 돌려준다. */
    evaluate(): Score[] {
      if (scores) return scores;
      scores = [];
      for (let i = 0; i < genes.length / size; i++) scores.push(evaluate(body, genes, i * size, plan.seconds, plan.weights, gravity));
      return scores;
    },
    summary(): Generation {
      const all = this.evaluate();
      const alive = all.filter(({ broken }) => !broken);
      const list = alive.length ? alive : all;
      const fitness = list.map((item) => item.fitness).sort((a, b) => a - b);
      const distance = list.map((item) => item.distance).sort((a, b) => a - b);
      const top = ranking(all.map((item) => item.fitness))[0];
      return {
        generation,
        best: all[top].fitness,
        mean: average(fitness),
        median: middle(fitness),
        bestDistance: all[top].distance,
        meanDistance: average(distance),
        medianDistance: middle(distance),
        diversity: diversity(genes, genes.length / size),
        rate: adapt(plan.settings, stalled).rate,
        broken: all.length - alive.length,
        champion: Array.from(genes.subarray(top * size, (top + 1) * size)),
      };
    },
    /** 자손을 낳아 다음 세대로 넘어간다. */
    advance(favorite = -1) {
      const fitness = this.evaluate().map((item) => item.fitness);
      const best = Math.max(...fitness);
      if (best > record + 1e-9) {
        record = best;
        stalled = 0;
      } else stalled++;
      const brood = breed(genes, fitness, plan.settings.population, plan.settings, stalled, random, favorite);
      ({ genes } = brood);
      parents = brood.parents;
      scores = null;
      generation++;
    },
    /** 실험 도중에 바꿀 수 있는 것은 유전 알고리즘의 설정뿐이다. 몸이나 바닥을 바꾸면 새 실험이다. */
    tune(settings: Settings) {
      plan = { ...plan, settings };
      this.plan = plan;
    },
    checkpoint: (): Checkpoint => ({ generation, genes: Array.from(genes), random: random.state, record, stalled }),
  };
}
export type Evolution = ReturnType<typeof createEvolution>;
