import { GENES_PER_MUSCLE, around, isPhase, reflect, wrap } from "./genome.ts";
import type { Random } from "../random.ts";

export type Selection = "tournament" | "roulette" | "rank";
export type Crossover = "uniform" | "arithmetic" | "one-point";
export type Mutation = "gaussian" | "reset" | "adaptive";

export interface Settings {
  population: number;
  /** 그대로 다음 세대로 가는 상위 개체 수. */
  elites: number;
  selection: Selection;
  /** 토너먼트에 나서는 수. 클수록 강한 개체만 살아남는다. */
  tournament: number;
  crossover: Crossover;
  /** 두 부모를 섞을 확률. 아니면 한 부모를 복사한다. */
  mix: number;
  mutation: Mutation;
  /** 유전자 하나가 바뀔 확률. */
  rate: number;
  /** 바뀌는 크기(표준편차). 유전자의 범위가 1이다. */
  strength: number;
}

export const DEFAULTS: Settings = {
  population: 40,
  elites: 2,
  selection: "tournament",
  tournament: 3,
  crossover: "uniform",
  mix: 0.8,
  mutation: "gaussian",
  rate: 0.12,
  strength: 0.15,
};

export function randomGenes(count: number, genes: number, random: Random) {
  const out = new Float64Array(count * genes);
  for (let i = 0; i < out.length; i++) out[i] = random();
  return out;
}

/** 점수가 높은 순서의 번호. 같으면 앞 번호가 먼저다. */
export function ranking(fitness: ArrayLike<number>) {
  return Array.from({ length: fitness.length }, (_, i) => i).sort((a, b) => fitness[b] - fitness[a] || a - b);
}

/** 부모 한 마리를 고르는 함수를 만든다. */
export function createPicker(fitness: ArrayLike<number>, order: number[], { selection, tournament }: Settings, random: Random) {
  const n = fitness.length;
  if (selection === "tournament") {
    return () => {
      let best = random.int(n);
      for (let i = 1; i < tournament; i++) {
        const other = random.int(n);
        if (fitness[other] > fitness[best]) best = other;
      }
      return best;
    };
  }
  const share = new Float64Array(n);
  if (selection === "rank") order.forEach((who, place) => (share[who] = n - place));
  else {
    // 음수 점수가 있으므로 가장 낮은 점수를 0으로 옮긴다. 깨진 개체는 빼고 센다.
    const alive = order.filter((i) => fitness[i] > -999);
    const floor = alive.length ? fitness[alive[alive.length - 1]] : 0;
    for (const i of alive) share[i] = fitness[i] - floor + 1e-6;
  }
  let total = 0;
  for (let i = 0; i < n; i++) total += share[i];
  return () => {
    let at = random() * total;
    for (let i = 0; i < n; i++) if ((at -= share[i]) < 0) return i;
    return order[0];
  };
}

/**
 * 근육 하나의 세 유전자는 함께 움직여야 뜻이 있으므로 근육 단위로 섞는다.
 * 산술 교배의 위상은 고리 위의 짧은 쪽에서 평균 낸다.
 */
export function cross(kind: Crossover, mother: Float64Array, a: number, b: number, child: Float64Array, at: number, genes: number, random: Random) {
  const muscles = genes / GENES_PER_MUSCLE;
  const cut = kind === "one-point" ? 1 + random.int(Math.max(1, muscles - 1)) : 0;
  for (let m = 0; m < muscles; m++) {
    const blend = kind === "arithmetic" ? random() : (kind === "uniform" ? random() < 0.5 : m < cut) ? 0 : 1;
    for (let g = m * GENES_PER_MUSCLE; g < (m + 1) * GENES_PER_MUSCLE; g++) {
      const from = mother[a + g];
      const to = mother[b + g];
      child[at + g] = isPhase(g) ? wrap(from + around(from, to) * blend) : from + (to - from) * blend;
    }
  }
}

export function mutate(genes: Float64Array, at: number, count: number, rate: number, strength: number, kind: Mutation, random: Random) {
  let changed = 0;
  for (let g = 0; g < count; g++) {
    if (random() >= rate) continue;
    changed++;
    if (kind === "reset") genes[at + g] = random();
    else {
      const next = genes[at + g] + random.gauss() * strength;
      genes[at + g] = isPhase(g) ? wrap(next) : reflect(next);
    }
  }
  return changed;
}

/** 적응형 돌연변이: 기록이 멈춘 세대가 길어질수록 더 많이, 더 크게 바꾼다. 최대 3배. */
export const adapt = (settings: Settings, stalled: number) => {
  const boost = settings.mutation === "adaptive" ? 1 + 2 * Math.min(1, Math.max(0, stalled - 3) / 15) : 1;
  return { rate: Math.min(0.6, settings.rate * boost), strength: Math.min(0.5, settings.strength * boost) };
};

export interface Brood {
  genes: Float64Array;
  /** 자손마다 두 부모의 번호. 엘리트는 둘 다 자기 자신이다. */
  parents: Uint16Array;
}

export function breed(genes: Float64Array, fitness: ArrayLike<number>, count: number, settings: Settings, stalled: number, random: Random, /** 사람이 고른 부모. 자손의 절반이 이 몸짓을 물려받는다. */ favorite = -1): Brood {
  const { elites, crossover, mix, mutation } = settings;
  const size = genes.length / fitness.length;
  const order = ranking(fitness);
  const pick = createPicker(fitness, order, settings, random);
  const { rate, strength } = adapt(settings, stalled);
  const next = new Float64Array(count * size);
  const parents = new Uint16Array(count * 2);
  for (let i = 0; i < count; i++) {
    const at = i * size;
    if (i < Math.min(elites, order.length)) {
      next.set(genes.subarray(order[i] * size, (order[i] + 1) * size), at);
      parents[i * 2] = parents[i * 2 + 1] = order[i];
      continue;
    }
    const chosen = favorite >= 0 && favorite < order.length;
    if (chosen && i === Math.min(elites, order.length)) {
      // 고른 녀석은 점수가 낮아도 그대로 한 번 더 뛴다.
      next.set(genes.subarray(favorite * size, (favorite + 1) * size), at);
      parents[i * 2] = parents[i * 2 + 1] = favorite;
      continue;
    }
    const a = chosen && random() < 0.5 ? favorite : pick();
    const b = random() < mix ? pick() : a;
    parents[i * 2] = a;
    parents[i * 2 + 1] = b;
    if (a === b) next.set(genes.subarray(a * size, (a + 1) * size), at);
    else cross(crossover, genes, a * size, b * size, next, at, size, random);
    mutate(next, at, size, rate, strength, mutation, random);
  }
  return { genes: next, parents };
}

/**
 * 유전적 다양성. 유전자마다 두 개체의 평균 차이를 구해, 무작위 집단의 기댓값으로 나눈다.
 * 1이면 처음처럼 제각각이고 0이면 모두 같다. 위상은 고리라서 기댓값이 1/4, 나머지는 1/3이다.
 */
export function diversity(genes: Float64Array, count: number) {
  const size = genes.length / count;
  if (count < 2) return 0;
  let sum = 0;
  for (let g = 0; g < size; g++) {
    let total = 0;
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const a = genes[i * size + g];
        const b = genes[j * size + g];
        total += Math.abs(isPhase(g) ? around(a, b) : a - b);
      }
    }
    sum += total / ((count * (count - 1)) / 2) / (isPhase(g) ? 1 / 4 : 1 / 3);
  }
  return sum / size;
}
