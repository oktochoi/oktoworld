/**
 * 미로. 칸마다 어느 쪽이 뚫려 있는지를 비트로 적는다. 벽은 칸과 칸 사이에 있고 자리를 차지하지 않는다.
 * 501×501 미로는 칸이 251,001개다. 벽까지 칸으로 그리는 배열이라면 (2·501+1)²로 약 네 배가 된다.
 */
export const NORTH = 1;
export const EAST = 2;
export const SOUTH = 4;
export const WEST = 8;
export const DIRECTIONS = [NORTH, EAST, SOUTH, WEST] as const;
export type Direction = (typeof DIRECTIONS)[number];
export const opposite = (direction: Direction) => (direction < 4 ? direction * 4 : direction / 4) as Direction;
export const dx = (direction: Direction) => (direction === EAST ? 1 : direction === WEST ? -1 : 0);
export const dy = (direction: Direction) => (direction === SOUTH ? 1 : direction === NORTH ? -1 : 0);

export const GENERATORS = ["backtracker", "prim", "kruskal", "division", "wilson"] as const;
export type GeneratorId = (typeof GENERATORS)[number];

export interface Maze {
  width: number;
  height: number;
  /** 칸마다 뚫린 방향의 비트. */
  open: Uint8Array;
  /** 칸에 들어가는 비용. 바닥 1, 모래 2, 늪 4. */
  cost: Uint8Array;
  start: number;
  goal: number;
}

export function createMaze(width: number, height: number): Maze {
  const size = width * height;
  return { width, height, open: new Uint8Array(size), cost: new Uint8Array(size).fill(1), start: 0, goal: size - 1 };
}
export const cellAt = ({ width }: Maze, x: number, y: number) => y * width + x;
/** 그 방향의 이웃 칸. 미로 밖이면 -1. */
export function neighbor({ width, height }: Maze, cell: number, direction: Direction) {
  const x = cell % width;
  if (direction === EAST) return x + 1 < width ? cell + 1 : -1;
  if (direction === WEST) return x > 0 ? cell - 1 : -1;
  if (direction === SOUTH) return cell + width < width * height ? cell + width : -1;
  return cell >= width ? cell - width : -1;
}
/** 두 칸 사이를 뚫거나 막는다. 언제나 양쪽을 함께 바꾼다. */
export function carve(maze: Maze, cell: number, direction: Direction, open = true) {
  const other = neighbor(maze, cell, direction);
  if (other < 0) return false;
  if (open) {
    maze.open[cell] |= direction;
    maze.open[other] |= opposite(direction);
  } else {
    maze.open[cell] &= ~direction;
    maze.open[other] &= ~opposite(direction);
  }
  return true;
}
/** 뚫린 방향의 수. */
export const degree = (bits: number) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1) + ((bits >> 3) & 1);
