import { braid, generate, scatter } from "../../../engines/maze/generate.ts";
import { GENERATORS, type GeneratorId, type Maze } from "../../../engines/maze/maze.ts";
import { furnish, type GearKind } from "../../../engines/maze/world.ts";
import type { AlgorithmId } from "../../../engines/maze/search.ts";
import type { StrategyId } from "../../../engines/maze/explorer.ts";
import { createRandom } from "../../../engines/random.ts";

export type Vision = "full" | "limited";
export type Difficulty = "easy" | "normal" | "hard";

/** 사람의 빠르기(칸/초). 상대는 어느 단계에서도 이보다 느리다. */
export const PLAYER_SPEED = 7.2;
export const RIVAL_TOP = 6.6;

export interface MazeRecipe {
  generator: GeneratorId;
  width: number;
  height: number;
  /** 막다른 길을 뚫어 여러 갈래로 만드는 비율. */
  braid: number;
  /** 모래와 늪이 덮는 비율. */
  terrain: number;
  /** 얼음이나 문 같은 장치. */
  gears?: GearKind[];
  seed: number;
}

export type RivalSpec = { speed: number } & ({ kind: "planner"; algorithm: AlgorithmId; /** 1초에 살펴보는 칸. 연출용으로 늦춘 값이다. */ rate: number } | { kind: "explorer"; strategy: StrategyId; range: number; /** 갈림길마다 망설이는 시간(초). */ pause: number });

export interface Level {
  recipe: MazeRecipe;
  vision: Vision;
  /** 제한된 시야에서 볼 수 있는 칸. */
  range: number;
  /** 혼자 푸는 판이면 null. */
  rival: RivalSpec | null;
}

export function build({ generator, width, height, braid: ratio, terrain, gears = [], seed }: MazeRecipe): Maze {
  const random = createRandom(seed);
  const maze = generate(generator, width, height, random);
  if (ratio > 0) braid(maze, ratio, random);
  if (terrain > 0) scatter(maze, terrain, random);
  return gears.length ? furnish(maze, gears, random) : maze;
}

const PLANNERS: AlgorithmId[] = ["dfs", "bfs", "greedy", "bidirectional", "dijkstra", "astar"];
const EXPLORERS: StrategyId[] = ["wall", "nearest", "optimist"];
const GEARS: GearKind[] = ["ice", "key", "portal", "oneway", "gate"];
/** 7단계부터 한 단계 걸러 장치가 나오고, 17단계부터는 두 가지가 섞인다. */
const gearsAt = (level: number): GearKind[] => {
  if (level < 7 || level % 2 === 0) return [];
  const i = (level - 7) / 2;
  const first = GEARS[i % GEARS.length];
  return level < 17 ? [first] : [first, GEARS[(i + 1 + (Math.floor(i / GEARS.length) % 4)) % GEARS.length]];
};
const SCALE: Record<Difficulty, number> = { easy: 0.8, normal: 1, hard: 1.14 };

/** 끝없는 단계. 단계가 오르면 미로가 넓어지고 상대가 빨라지며, 상대와 땅이 바뀐다. */
export function duelLevel(level: number, vision: Vision, difficulty: Difficulty, seed: number): Level {
  const random = createRandom(seed);
  const climb = 1 - Math.exp(-(level - 1) / 20);
  const limited = vision === "limited";
  const side = Math.min(limited ? 27 : 35, (limited ? 9 : 11) + 2 * Math.floor((level - 1) / 2));
  const strategy = EXPLORERS[(level - 1) % EXPLORERS.length];
  const algorithm = PLANNERS[(level - 1) % PLANNERS.length];
  // 벽을 짚고 걷는 상대는 고리가 있으면 영영 돌 수 있어서 외길 미로에서만 나온다.
  const loops = level < 3 || (limited && strategy === "wall") ? 0 : 0.15 + 0.35 * random();
  const speed = (limited ? 2.9 + 2.8 * climb : 2.5 + 3.6 * climb) * SCALE[difficulty];
  return {
    recipe: {
      generator: level === 1 ? "backtracker" : GENERATORS[random.int(GENERATORS.length)],
      width: side,
      height: side,
      braid: loops,
      terrain: level >= 6 && level % 3 === 0 ? 0.18 : 0,
      gears: limited ? [] : gearsAt(level),
      seed,
    },
    vision,
    range: limited ? 4 : Infinity,
    rival: limited ? { kind: "explorer", strategy, range: 4, pause: 0.32 - 0.24 * climb, speed: Math.min(RIVAL_TOP, speed) } : { kind: "planner", algorithm, rate: 75 + 380 * climb, speed: Math.min(RIVAL_TOP, speed) },
  };
}
