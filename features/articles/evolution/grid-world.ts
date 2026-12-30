import { breed, randomGenes, type Settings } from "../../../engines/evolution/ga.ts";
import { createRandom, type Random } from "../../../engines/random.ts";

/**
 * 6×6 얼지 않은 호수. 왼쪽 위에서 오른쪽 아래의 깃발까지 간다. 구멍에 빠지면 끝난다.
 * 걷는 생명체보다 훨씬 작아서 표 하나로 정책을 전부 적을 수 있고, 두 방법을 같은 자로 잴 수 있다.
 */
export const SIDE = 6;
export const GOAL = SIDE * SIDE - 1;
export const HOLES = [2, 7, 10, 15, 19, 22, 24, 29, 32] as const;
export const MOVES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
export const LIMIT = 40;
/** 구멍 없이 갈 수 있는 가장 짧은 길. */
export const SHORTEST = 10;

/** 도착점에 가까워지면 조금씩 상을 준다. 0이면 도착했을 때만 상이 있다. */
export const HINT = 0.05;
const near = (state: number) => (state % SIDE) + Math.floor(state / SIDE);

export function move(state: number, action: number, hint = 0) {
  const x = Math.min(SIDE - 1, Math.max(0, (state % SIDE) + MOVES[action][0]));
  const y = Math.min(SIDE - 1, Math.max(0, Math.floor(state / SIDE) + MOVES[action][1]));
  const next = y * SIDE + x;
  const closer = hint * (near(next) - near(state));
  if (next === GOAL) return { next, reward: 1 + closer, done: true };
  if ((HOLES as readonly number[]).includes(next)) return { next, reward: -1 + closer, done: true };
  return { next, reward: -0.02 + closer, done: false };
}

/** 정책을 끝까지 따라가 본다. */
export function play(policy: ArrayLike<number>, hint = 0) {
  let state = 0;
  let total = 0;
  const path = [0];
  for (let i = 0; i < LIMIT; i++) {
    const { next, reward, done } = move(state, policy[state], hint);
    total += reward;
    path.push(next);
    state = next;
    if (done) break;
  }
  return { total, path, steps: path.length - 1, solved: state === GOAL && path.length - 1 === SHORTEST };
}

export interface Learner {
  /** 환경에서 걸은 걸음 수. 두 방법을 견주는 자다. */
  steps: number;
  episodes: number;
  policy: Uint8Array;
  /** 한 번 겪고 배운다. */
  round(): void;
}

/** Q-learning. 걸음마다 표의 한 칸을 고친다. */
export function createQ(seed: number, hint = 0, { alpha = 0.5, gamma = 0.97, epsilon = 0.2 } = {}): Learner & { q: Float64Array } {
  const random = createRandom(seed);
  const q = new Float64Array(SIDE * SIDE * 4);
  const best = (state: number) => {
    let top = 0;
    for (let a = 1; a < 4; a++) if (q[state * 4 + a] > q[state * 4 + top]) top = a;
    return top;
  };
  return {
    q,
    steps: 0,
    episodes: 0,
    get policy() {
      return Uint8Array.from({ length: SIDE * SIDE }, (_, state) => best(state));
    },
    round() {
      let state = 0;
      this.episodes++;
      for (let i = 0; i < LIMIT; i++) {
        const action = random() < epsilon ? random.int(4) : best(state);
        const { next, reward, done } = move(state, action, hint);
        const future = done ? 0 : q[next * 4 + best(next)];
        q[state * 4 + action] += alpha * (reward + gamma * future - q[state * 4 + action]);
        this.steps++;
        state = next;
        if (done) return;
      }
    },
  };
}

const PLAN: Settings = { population: 40, elites: 2, selection: "tournament", tournament: 3, crossover: "uniform", mix: 0.8, mutation: "reset", rate: 0.05, strength: 0.15 };
/** 같은 표를 유전자로 본다. 칸마다 0~1 하나를 두고 네 토막으로 나누어 방향을 정한다. 점수는 끝난 뒤에만 안다. */
export function createGa(seed: number, hint = 0): Learner {
  const random: Random = createRandom(seed);
  const size = SIDE * SIDE;
  let genes: Float64Array = randomGenes(PLAN.population, size, random);
  let policy = new Uint8Array(size);
  const read = (i: number) => Uint8Array.from({ length: size }, (_, s) => Math.min(3, Math.floor(genes[i * size + s] * 4)));
  return {
    steps: 0,
    episodes: 0,
    get policy() {
      return policy;
    },
    round() {
      const fitness = Array.from({ length: PLAN.population }, (_, i) => {
        const { total, steps } = play(read(i), hint);
        this.steps += steps;
        this.episodes++;
        return total;
      });
      policy = read(fitness.indexOf(Math.max(...fitness)));
      genes = breed(genes, fitness, PLAN.population, PLAN, 0, random).genes;
    },
  };
}

/** 가장 짧은 길을 처음 찾을 때까지 환경에서 걸은 걸음 수. */
export function stepsToSolve(make: (seed: number, hint: number) => Learner, seed: number, hint = 0, limit = 2_000_000) {
  const learner = make(seed, hint);
  while (learner.steps < limit) {
    learner.round();
    if (play(learner.policy).solved) return { steps: learner.steps, episodes: learner.episodes };
  }
  return null;
}
