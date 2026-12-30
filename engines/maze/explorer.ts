import { DIRECTIONS, neighbor, type Direction, type Maze } from "./maze.ts";
import { createSearch, heuristic, type Graph } from "./search.ts";

/** 한자리에서 본 것. 칸 번호와 그 칸의 뚫린 방향, 비용뿐이다. */
export interface Sight {
  cell: number;
  open: number;
  cost: number;
}
/** 시야가 제한된 AI가 세계를 아는 유일한 창구. 미로 자체는 건네지 않는다. */
export interface Eyes {
  readonly width: number;
  readonly height: number;
  look(cell: number, range: number): Sight[];
}

/** 벽에 막힐 때까지 네 방향의 복도를 range칸까지 본다. 모퉁이 너머는 보이지 않는다. */
export function createEyes(maze: Maze): Eyes {
  return {
    width: maze.width,
    height: maze.height,
    look(cell, range) {
      const seen: Sight[] = [{ cell, open: maze.open[cell], cost: maze.cost[cell] }];
      for (const direction of DIRECTIONS) {
        let at = cell;
        for (let i = 0; i < range && maze.open[at] & direction; i++) {
          at = neighbor(maze, at, direction);
          seen.push({ cell: at, open: maze.open[at], cost: maze.cost[at] });
        }
      }
      return seen;
    },
  };
}

export const STRATEGIES = ["optimist", "nearest", "wall"] as const;
/**
 * optimist: 모르는 칸은 뚫려 있다고 믿고 도착점까지 A*로 길을 낸다. 막히면 다시 낸다.
 * nearest: 가장 가까운 미확인 칸부터 본다.
 * wall: 오른손을 벽에 대고 걷는다. 기억을 쓰지 않는다.
 */
export type StrategyId = (typeof STRATEGIES)[number];

/** 본 것만 기억하고 그 기억으로 다음 걸음을 정한다. */
export class Explorer {
  /** 본 칸은 1. */
  readonly known: Uint8Array;
  readonly open: Uint8Array;
  readonly cost: Uint8Array;
  /** 지금 가려는 길. 앞의 칸부터. */
  plan: number[] = [];
  /** 길을 다시 낸 횟수와 그때 살펴본 칸의 합. */
  replans = 0;
  examined = 0;
  private readonly eyes: Eyes;
  private readonly goal: number;
  private readonly strategy: StrategyId;
  private readonly range: number;
  private facing: Direction = 2;

  constructor(eyes: Eyes, goal: number, strategy: StrategyId, range: number) {
    this.eyes = eyes;
    this.goal = goal;
    this.strategy = strategy;
    this.range = range;
    const size = eyes.width * eyes.height;
    this.known = new Uint8Array(size);
    this.open = new Uint8Array(size);
    this.cost = new Uint8Array(size).fill(1);
  }

  /** 지금 자리에서 둘러보고 기억에 더한다. 새로 안 칸의 수를 돌려준다. */
  observe(cell: number) {
    let fresh = 0;
    for (const sight of this.eyes.look(cell, this.range)) {
      if (!this.known[sight.cell]) fresh++;
      this.known[sight.cell] = 1;
      this.open[sight.cell] = sight.open;
      this.cost[sight.cell] = sight.cost;
    }
    return fresh;
  }

  /** 기억 속의 세계. 모르는 칸은 사방이 뚫려 있다고 본다. 다만 아는 칸이 막혔다고 하면 그 말을 따른다. */
  private graph(goal: (cell: number) => boolean, optimistic: boolean): Graph {
    const { width, height } = this.eyes;
    const shape = { width, height } as Maze;
    return {
      size: this.known.length,
      uniform: false,
      symmetric: false,
      isGoal: goal,
      neighbors: (cell, out, costs) => {
        let n = 0;
        // 아직 보지 못한 칸에서 더 나아가는 길은 상상일 뿐이다.
        if (!this.known[cell] && !optimistic) return 0;
        for (const direction of DIRECTIONS) {
          const other = neighbor(shape, cell, direction);
          if (other < 0) continue;
          if (this.known[cell] && !(this.open[cell] & direction)) continue;
          const back = (direction < 4 ? direction * 4 : direction / 4) as Direction;
          if (this.known[other] && !(this.open[other] & back)) continue;
          out[n] = other;
          costs[n++] = this.known[other] ? this.cost[other] : 1;
        }
        return n;
      },
    };
  }

  /** 다음에 갈 칸. 도착했거나 갈 곳이 없으면 -1. */
  next(cell: number): number {
    if (cell === this.goal) return -1;
    if (this.strategy === "wall") return this.follow(cell);
    const stale = this.plan.length === 0 || !this.walkable(cell);
    if (stale) this.replan(cell);
    return this.plan.shift() ?? -1;
  }

  private walkable(cell: number) {
    // 새로 본 벽이 가려던 길을 막는지 확인한다.
    let from = cell;
    for (const to of this.plan) {
      const d = to - from;
      const direction = (d === 1 ? 2 : d === -1 ? 8 : d > 0 ? 4 : 1) as Direction;
      if (this.known[from] && !(this.open[from] & direction)) return false;
      from = to;
    }
    // 가까운 미확인 칸을 보러 가던 길이면, 이미 보인 순간 볼일이 끝난다.
    return this.strategy !== "nearest" || !this.known[this.plan[this.plan.length - 1]];
  }

  private replan(cell: number) {
    this.replans++;
    const near = this.strategy === "nearest" && !this.known[this.goal];
    const graph = near ? this.graph((at) => !this.known[at], false) : this.graph((at) => at === this.goal, true);
    const search = createSearch(near ? "dijkstra" : "astar", graph, cell, { h: heuristic("manhattan", this.eyes.width, this.goal) });
    while (search.step());
    this.examined += search.visited;
    this.plan = search.path.slice(1);
  }

  private follow(cell: number) {
    const turn = (direction: number, by: number) => {
      const i = DIRECTIONS.indexOf(direction as Direction);
      return DIRECTIONS[(i + by + 4) % 4];
    };
    for (const by of [1, 0, -1, 2]) {
      const direction = turn(this.facing, by);
      if (!(this.open[cell] & direction)) continue;
      this.facing = direction;
      return neighbor({ width: this.eyes.width, height: this.eyes.height } as Maze, cell, direction);
    }
    return -1;
  }
}
