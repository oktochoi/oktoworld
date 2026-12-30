import type { Random } from "../random.ts";
import { DIRECTIONS, EAST, NORTH, SOUTH, WEST, carve, createMaze, degree, neighbor, type Direction, type GeneratorId, type Maze } from "./maze.ts";

/** 만드는 과정의 한 걸음. 글의 시각화가 읽고, 게임은 버린다. */
export interface Carving {
  cell: number;
  other: number;
  /** open은 벽을 뚫고, close는 벽을 세우고, walk는 돌아다니기만 한다. */
  kind: "open" | "close" | "walk";
}
type Steps = Generator<Carving, void, void>;

/** 갈 수 있는 데까지 파고들다가 막히면 되돌아온다. 되돌아갈 길은 쌓아 둔다. */
function* backtracker(maze: Maze, random: Random): Steps {
  const { open } = maze;
  const stack = new Int32Array(open.length);
  const seen = new Uint8Array(open.length);
  const options: Direction[] = [];
  stack[0] = random.int(open.length);
  seen[stack[0]] = 1;
  let depth = 1;
  while (depth) {
    const cell = stack[depth - 1];
    options.length = 0;
    for (const direction of DIRECTIONS) {
      const other = neighbor(maze, cell, direction);
      if (other >= 0 && !seen[other]) options.push(direction);
    }
    if (!options.length) {
      depth--;
      continue;
    }
    const direction = options[random.int(options.length)];
    const other = neighbor(maze, cell, direction);
    carve(maze, cell, direction);
    seen[other] = 1;
    stack[depth++] = other;
    yield { cell, other, kind: "open" };
  }
}

/** 이미 이어진 무리의 가장자리에서 아무 벽이나 골라 뚫는다. */
function* prim(maze: Maze, random: Random): Steps {
  const inside = new Uint8Array(maze.open.length);
  const edges: number[] = [];
  const add = (cell: number) => {
    inside[cell] = 1;
    for (let k = 0; k < 4; k++) {
      const other = neighbor(maze, cell, DIRECTIONS[k]);
      if (other >= 0 && !inside[other]) edges.push(cell * 4 + k);
    }
  };
  add(random.int(maze.open.length));
  while (edges.length) {
    // 뽑은 자리를 마지막 것으로 메우면 한 번에 하나씩 꺼내도 배열을 당길 일이 없다.
    const at = random.int(edges.length);
    const edge = edges[at];
    edges[at] = edges[edges.length - 1];
    edges.pop();
    const cell = edge >> 2;
    const direction = DIRECTIONS[edge & 3];
    const other = neighbor(maze, cell, direction);
    if (inside[other]) continue;
    carve(maze, cell, direction);
    add(other);
    yield { cell, other, kind: "open" };
  }
}

/** 서로 다른 무리를 합치는 자료구조. 경로를 반씩 줄이고 작은 쪽을 큰 쪽에 붙인다. */
export class UnionFind {
  readonly parent: Int32Array;
  readonly size: Int32Array;
  constructor(n: number) {
    this.parent = Int32Array.from({ length: n }, (_, i) => i);
    this.size = new Int32Array(n).fill(1);
  }
  find(x: number) {
    const { parent } = this;
    while (parent[x] !== x) x = parent[x] = parent[parent[x]];
    return x;
  }
  /** 이미 같은 무리면 false. */
  union(a: number, b: number) {
    let p = this.find(a);
    let q = this.find(b);
    if (p === q) return false;
    if (this.size[p] < this.size[q]) [p, q] = [q, p];
    this.parent[q] = p;
    this.size[p] += this.size[q];
    return true;
  }
}

/** 모든 벽을 섞어 놓고 차례로 본다. 양쪽이 아직 이어지지 않았을 때만 뚫는다. */
function* kruskal(maze: Maze, random: Random): Steps {
  const walls: number[] = [];
  for (let cell = 0; cell < maze.open.length; cell++) {
    if (neighbor(maze, cell, EAST) >= 0) walls.push(cell * 2);
    if (neighbor(maze, cell, SOUTH) >= 0) walls.push(cell * 2 + 1);
  }
  for (let i = walls.length - 1; i > 0; i--) {
    const j = random.int(i + 1);
    [walls[i], walls[j]] = [walls[j], walls[i]];
  }
  const groups = new UnionFind(maze.open.length);
  for (const wall of walls) {
    const cell = wall >> 1;
    const direction = wall & 1 ? SOUTH : EAST;
    const other = neighbor(maze, cell, direction);
    if (!groups.union(cell, other)) continue;
    carve(maze, cell, direction);
    yield { cell, other, kind: "open" };
  }
}

/** 텅 빈 방에서 시작해 벽을 세워 둘로 나누고 문을 하나만 낸다. 나머지와 반대로 막아 가며 만든다. */
function* division(maze: Maze, random: Random): Steps {
  const { width, height } = maze;
  for (let cell = 0; cell < maze.open.length; cell++) for (const direction of DIRECTIONS) if (neighbor(maze, cell, direction) >= 0) maze.open[cell] |= direction;
  const rooms: [number, number, number, number][] = [[0, 0, width, height]];
  while (rooms.length) {
    const [x, y, w, h] = rooms.pop()!;
    if (w < 2 || h < 2) continue;
    const flat = h > w || (h === w && random() < 0.5);
    const cut = random.int((flat ? h : w) - 1);
    const door = random.int(flat ? w : h);
    for (let i = 0; i < (flat ? w : h); i++) {
      if (i === door) continue;
      const cell = flat ? (y + cut) * width + x + i : (y + i) * width + x + cut;
      const direction = flat ? SOUTH : EAST;
      carve(maze, cell, direction, false);
      yield { cell, other: neighbor(maze, cell, direction), kind: "close" };
    }
    if (flat) rooms.push([x, y, w, cut + 1], [x, y + cut + 1, w, h - cut - 1]);
    else rooms.push([x, y, cut + 1, h], [x + cut + 1, y, w - cut - 1, h]);
  }
}

/** 아무 칸에서나 헤매다가 이미 만든 길을 만나면, 헤맨 길에서 고리를 지우고 붙인다. */
function* wilson(maze: Maze, random: Random): Steps {
  const n = maze.open.length;
  const inside = new Uint8Array(n);
  /** 그 칸을 마지막으로 떠난 방향. 고리는 덮어써지면서 저절로 지워진다. */
  const leave = new Uint8Array(n);
  inside[random.int(n)] = 1;
  const order = Int32Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = random.int(i + 1);
    const swap = order[i];
    order[i] = order[j];
    order[j] = swap;
  }
  for (const from of order) {
    if (inside[from]) continue;
    let cell = from;
    while (!inside[cell]) {
      const direction = DIRECTIONS[random.int(4)];
      const other = neighbor(maze, cell, direction);
      if (other < 0) continue;
      leave[cell] = direction;
      yield { cell, other, kind: "walk" };
      cell = other;
    }
    for (cell = from; !inside[cell]; ) {
      const direction = leave[cell] as Direction;
      const other = neighbor(maze, cell, direction);
      carve(maze, cell, direction);
      inside[cell] = 1;
      yield { cell, other, kind: "open" };
      cell = other;
    }
  }
}

const STEPS: Record<GeneratorId, (maze: Maze, random: Random) => Steps> = { backtracker, prim, kruskal, division, wilson };

/** 만드는 과정을 한 걸음씩 꺼낸다. */
export const generateSteps = (id: GeneratorId, maze: Maze, random: Random) => STEPS[id](maze, random);

export function generate(id: GeneratorId, width: number, height: number, random: Random): Maze {
  const maze = createMaze(width, height);
  const steps = STEPS[id](maze, random);
  while (!steps.next().done);
  return maze;
}

/**
 * 막다른 길의 벽을 하나씩 뚫어 여러 갈래 길을 만든다(braid). 비율 1이면 막다른 길이 거의 남지 않는다.
 * 맞은편도 막다른 길이면 한 번에 둘을 없앨 수 있어 그쪽을 먼저 고른다.
 */
export function braid(maze: Maze, ratio: number, random: Random) {
  const ends: number[] = [];
  for (let cell = 0; cell < maze.open.length; cell++) if (degree(maze.open[cell]) === 1) ends.push(cell);
  let removed = 0;
  for (const cell of ends) {
    if (degree(maze.open[cell]) !== 1 || random() >= ratio) continue;
    const closed = DIRECTIONS.filter((direction) => !(maze.open[cell] & direction) && neighbor(maze, cell, direction) >= 0);
    if (!closed.length) continue;
    const best = closed.filter((direction) => degree(maze.open[neighbor(maze, cell, direction)]) === 1);
    const from = best.length ? best : closed;
    carve(maze, cell, from[random.int(from.length)]);
    removed++;
  }
  return removed;
}

/** 모래와 늪을 얼룩지게 뿌린다. 출발점과 도착점은 언제나 보통 바닥이다. */
export function scatter(maze: Maze, amount: number, random: Random) {
  const { width, height, cost } = maze;
  const patches = Math.round((width * height * amount) / 9);
  for (let k = 0; k < patches; k++) {
    const kind = random() < 0.5 ? 2 : 4;
    let cell = random.int(cost.length);
    for (let i = 0; i < 9; i++) {
      cost[cell] = kind;
      const next = neighbor(maze, cell, DIRECTIONS[random.int(4)]);
      if (next >= 0) cell = next;
    }
  }
  cost[maze.start] = cost[maze.goal] = 1;
}
export { EAST, NORTH, SOUTH, WEST };
