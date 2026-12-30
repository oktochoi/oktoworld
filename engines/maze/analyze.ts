import { DIRECTIONS, EAST, NORTH, SOUTH, WEST, degree, neighbor, opposite, type Maze } from "./maze.ts";
import { mazeGraph, solve } from "./search.ts";

export interface MazeFacts {
  cells: number;
  deadEnds: number;
  /** 갈래가 셋 이상인 칸. */
  junctions: number;
  /** 곧게 지나가는 칸의 비율. 높을수록 긴 복도가 많다. */
  straight: number;
  /** 갈림길에서 고를 수 있는 길(온 길은 뺀다)의 평균. */
  choices: number;
  /** 출발에서 도착까지 가장 적은 칸 수. */
  shortest: number;
  /** 가장 짧은 길 위에서 만나는 갈림길의 수. 사람이 틀릴 수 있는 횟수다. */
  decisions: number;
}

export function analyze(maze: Maze): MazeFacts {
  const { open } = maze;
  let deadEnds = 0;
  let junctions = 0;
  let straight = 0;
  let choices = 0;
  for (const bits of open) {
    const n = degree(bits);
    if (n === 1) deadEnds++;
    else if (n >= 3) {
      junctions++;
      choices += n - 1;
    }
    if (bits === (NORTH | SOUTH) || bits === (EAST | WEST)) straight++;
  }
  const { path } = solve("bfs", mazeGraph(maze), maze.start);
  return {
    cells: open.length,
    deadEnds,
    junctions,
    straight: straight / open.length,
    choices: junctions ? choices / junctions : 0,
    shortest: path.length - 1,
    decisions: path.slice(0, -1).filter((cell) => degree(open[cell]) >= 3).length,
  };
}

export type MazeProblem = "one-sided-wall" | "outside" | "isolated" | "unreachable" | "bad-ends" | "bad-cost";

/** 만들었거나 사람이 고친 미로가 규칙을 지키는지 본다. */
export function validate(maze: Maze): { problems: MazeProblem[]; isolated: number; shortest: number } {
  const { width, height, open, cost, start, goal } = maze;
  const problems = new Set<MazeProblem>();
  const size = width * height;
  const inside = (cell: number) => Number.isInteger(cell) && cell >= 0 && cell < size;
  if (!inside(start) || !inside(goal) || start === goal || open.length !== size || cost.length !== size) return { problems: ["bad-ends"], isolated: 0, shortest: -1 };
  for (let cell = 0; cell < size; cell++) {
    if (cost[cell] < 1) problems.add("bad-cost");
    for (const direction of DIRECTIONS) {
      if (!(open[cell] & direction)) continue;
      const other = neighbor(maze, cell, direction);
      if (other < 0) problems.add("outside");
      else if (!(open[other] & opposite(direction))) problems.add("one-sided-wall");
    }
  }
  if (problems.has("outside")) return { problems: [...problems], isolated: 0, shortest: -1 };
  const graph = mazeGraph(maze);
  // 도착점이 없는 것처럼 끝까지 훑으면 갈 수 있는 칸이 모두 나온다.
  const reach = solve("bfs", { ...graph, isGoal: () => false }, start);
  const isolated = size - reach.visited;
  if (isolated) problems.add("isolated");
  if (reach.state[goal] === 0) problems.add("unreachable");
  return { problems: [...problems], isolated, shortest: reach.state[goal] === 0 ? -1 : solve("bfs", graph, start).path.length - 1 };
}
