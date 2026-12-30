import type { Maze } from "../../../engines/maze/maze.ts";
import { createSearch, guaranteesOptimal, heuristic, mazeGraph, solve, type AlgorithmId, type HeuristicId, type Search } from "../../../engines/maze/search.ts";
import { createRandom } from "../../../engines/random.ts";

export interface Runner {
  algorithm: AlgorithmId;
  /** A*의 어림에 곱하는 값. 1보다 크면 가장 싼 길을 보장하지 않는다. */
  weight: number;
}
export interface Lane extends Runner {
  search: Search;
  /** 칸을 살펴본 순서. 아직이면 -1. */
  order: Int32Array;
  optimal: boolean;
  /** 화면을 빼고 끝까지 돌려 잰 시간의 가운데 값(ms). */
  measured: number;
  /** 찾은 길을 캐릭터가 걸은 정도(칸). */
  walked: number;
  /** 끝난 순서. 아직이면 0. */
  place: number;
}

const options = (maze: Maze, { weight }: Runner, h: HeuristicId, seed: number) => ({ h: heuristic(h, maze.width, maze.goal), weight, goal: maze.goal, random: createRandom(seed) });

/**
 * 화면을 그리지 않고 처음부터 끝까지 돌린 시간(ms).
 * 브라우저의 시계는 0.1ms 안팎까지만 읽힌다. 한 번으로는 잴 수 없어서 여러 번을 묶어 재고 나눈다.
 */
export function measure(maze: Maze, runner: Runner, h: HeuristicId, seed: number, budget = 10) {
  const graph = mazeGraph(maze);
  const run = () => solve(runner.algorithm, graph, maze.start, options(maze, runner, h, seed));
  // 처음 몇 번은 엔진이 코드를 데우는 시간이라 버린다. 이때 한 묶음에 몇 번 넣을지도 정한다.
  let count = 0;
  const warm = performance.now();
  do run();
  while (++count < 400 && performance.now() - warm < budget / 3);
  const batch = Math.max(1, Math.round(count / 2));
  const times: number[] = [];
  const began = performance.now();
  for (let i = 0; i < 9 && (i < 3 || performance.now() - began < budget); i++) {
    const t = performance.now();
    for (let k = 0; k < batch; k++) run();
    times.push((performance.now() - t) / batch);
  }
  times.sort((a, b) => a - b);
  return times[times.length >> 1];
}

/** 같은 미로에서 여러 탐색을 나란히 돌린다. 모두 1초에 같은 수의 칸을 살펴본다. */
export class Race {
  readonly maze: Maze;
  readonly lanes: Lane[];
  /** 가장 싼 길의 비용. */
  readonly best: number;
  steps = 0;
  private finished = 0;

  constructor(maze: Maze, runners: Runner[], h: HeuristicId = "manhattan", seed = 1) {
    this.maze = maze;
    const graph = mazeGraph(maze);
    this.best = solve("dijkstra", graph, maze.start).cost;
    this.lanes = runners.map((runner) => ({
      ...runner,
      search: createSearch(runner.algorithm, mazeGraph(maze), maze.start, options(maze, runner, h, seed)),
      order: new Int32Array(maze.open.length).fill(-1),
      optimal: guaranteesOptimal(runner.algorithm, graph, runner.weight),
      measured: measure(maze, runner, h, seed),
      walked: 0,
      place: 0,
    }));
  }

  get done() {
    return this.lanes.every(({ search }) => search.done);
  }
  /** 모든 레인이 한 칸씩 살펴본다. */
  step() {
    this.steps++;
    for (const lane of this.lanes) {
      const { search, order } = lane;
      if (search.done) continue;
      search.step();
      if (search.current >= 0 && order[search.current] < 0) order[search.current] = this.steps;
      if (search.done) lane.place = ++this.finished;
    }
  }
}
