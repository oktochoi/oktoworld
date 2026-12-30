import { EAST, NORTH, SOUTH, WEST, dx, dy, neighbor, opposite, type Direction, type Maze } from "../../../engines/maze/maze.ts";

/** 칸에서 칸으로 미끄러지듯 가는 하나. 자리는 cell에서 next로 t만큼 간 곳이다. */
export interface Walker {
  cell: number;
  /** 가고 있는 칸. 서 있으면 -1. */
  next: number;
  t: number;
  facing: Direction;
  /** 옮겨 다닌 칸 수. */
  moved: number;
  /** 밟은 칸과 그때의 시각. 다시 보기와 기록에 쓴다. */
  trail: number[];
  times: number[];
}

export const createWalker = (cell: number, facing: Direction = EAST): Walker => ({ cell, next: -1, t: 0, facing, moved: 0, trail: [cell], times: [0] });

export const place = (walker: Walker, { width }: Pick<Maze, "width">) => {
  const x = walker.cell % width;
  const y = Math.floor(walker.cell / width);
  return walker.next < 0 ? { x: x + 0.5, y: y + 0.5 } : { x: x + 0.5 + dx(walker.facing) * walker.t, y: y + 0.5 + dy(walker.facing) * walker.t };
};

export const directionTo = (from: number, to: number): Direction => (to === from + 1 ? EAST : to === from - 1 ? WEST : to > from ? SOUTH : NORTH);

/**
 * dt초 동안 간다. 한 칸을 넘어 남은 시간은 다음 칸에 이어 쓰므로 화면 주사율이 달라도 빠르기가 같다.
 * 칸에 닿을 때마다 arrive를, 다음 칸을 정할 때 choose를 부른다.
 */
export function advance(walker: Walker, maze: Maze, speed: number, dt: number, time: number, choose: (cell: number) => Direction | 0, arrive: (cell: number) => void) {
  let left = dt;
  for (let guard = 0; guard < 16 && left > 1e-9; guard++) {
    if (walker.next < 0) {
      const direction = choose(walker.cell);
      if (!direction) return;
      const next = neighbor(maze, walker.cell, direction);
      if (next < 0) return;
      walker.facing = direction;
      walker.next = next;
      walker.t = 0;
    }
    // 모래와 늪에 들어갈 때는 비용만큼 오래 걸린다.
    const rate = speed / maze.cost[walker.next];
    const need = (1 - walker.t) / rate;
    if (need > left) {
      walker.t += left * rate;
      return;
    }
    left -= need;
    walker.cell = walker.next;
    walker.next = -1;
    walker.t = 0;
    walker.moved++;
    walker.trail.push(walker.cell);
    walker.times.push(time + dt - left);
    arrive(walker.cell);
  }
}

/** 칸 사이에서 돌아선다. */
export function turnBack(walker: Walker) {
  if (walker.next < 0) return;
  const from = walker.cell;
  walker.cell = walker.next;
  walker.next = from;
  walker.t = 1 - walker.t;
  walker.facing = opposite(walker.facing);
}
