import type { Random } from "../random.ts";
import { Heap } from "./heap.ts";
import { DIRECTIONS, neighbor, type Maze } from "./maze.ts";

/**
 * 탐색이 보는 세계. 미로인지도 모른다. 노드 번호와 이웃, 비용만 안다.
 * 열쇠나 문처럼 자리만으로 정해지지 않는 규칙은 노드에 상태를 함께 담으면 그대로 풀린다.
 */
export interface Graph {
  size: number;
  /** 이웃을 out에, 그리로 가는 비용을 costs에 적고 수를 돌려준다. */
  neighbors(node: number, out: Int32Array, costs: Float64Array): number;
  isGoal(node: number): boolean;
  /** 모든 비용이 같으면 BFS가 가장 싼 길을 보장한다. */
  uniform: boolean;
  /** 모든 길을 거꾸로도 같은 비용으로 갈 수 있는가. 양방향 탐색에 필요하다. */
  symmetric: boolean;
}

export const ALGORITHMS = ["bfs", "dfs", "dijkstra", "astar", "greedy", "bidirectional", "random"] as const;
export type AlgorithmId = (typeof ALGORITHMS)[number];
export const HEURISTICS = ["manhattan", "euclidean", "octile", "zero"] as const;
export type HeuristicId = (typeof HEURISTICS)[number];

export function mazeGraph(maze: Maze): Graph {
  const { open, cost, goal } = maze;
  let uniform = true;
  for (const c of cost) if (c !== cost[0]) uniform = false;
  return {
    size: open.length,
    uniform,
    // 들어가는 칸의 비용을 내므로 비용이 섞이면 가는 길과 오는 길의 값이 다르다.
    symmetric: uniform,
    isGoal: (node) => node === goal,
    neighbors(node, out, costs) {
      let n = 0;
      const bits = open[node];
      for (const direction of DIRECTIONS) {
        if (!(bits & direction)) continue;
        const other = neighbor(maze, node, direction);
        out[n] = other;
        costs[n++] = cost[other];
      }
      return n;
    },
  };
}

/**
 * 남은 거리의 어림. unit은 한 칸의 가장 싼 비용이고, 여기에 곱해야 실제 비용을 넘지 않는다.
 * 네 방향으로만 움직이면 맨해튼이, 대각선도 되면 옥타일이 가장 빡빡한 하한이다.
 */
export function heuristic(id: HeuristicId, width: number, goal: number, unit = 1): (cell: number) => number {
  const gx = goal % width;
  const gy = Math.floor(goal / width);
  if (id === "zero") return () => 0;
  return (cell) => {
    const x = Math.abs((cell % width) - gx);
    const y = Math.abs(Math.floor(cell / width) - gy);
    if (id === "manhattan") return (x + y) * unit;
    if (id === "euclidean") return Math.sqrt(x * x + y * y) * unit;
    return (Math.max(x, y) + (Math.SQRT2 - 1) * Math.min(x, y)) * unit;
  };
}

export interface SearchOptions {
  /** 남은 비용의 어림. A*와 Greedy가 쓴다. */
  h?: (node: number) => number;
  /** f = g + w·h. 1보다 크면 가장 싼 길을 보장하지 않는다. */
  weight?: number;
  /** 무작위 걷기가 쓴다. */
  random?: Random;
  /** 양방향 탐색이 거꾸로 출발하는 자리. */
  goal?: number;
  /** 무작위 걷기가 포기하는 걸음 수. */
  limit?: number;
}

export const UNSEEN = 0;
export const WAITING = 1;
export const VISITED = 2;

/** 한 걸음씩 나아가는 탐색. 화면은 한 걸음마다 읽고, 벤치마크는 끝까지 한 번에 돌린다. */
export interface Search {
  readonly id: AlgorithmId;
  /** 노드마다 UNSEEN, WAITING, VISITED. */
  readonly state: Uint8Array;
  readonly parent: Int32Array;
  readonly g: Float64Array;
  /** 방금 꺼낸 노드. */
  current: number;
  visited: number;
  frontier: number;
  maxFrontier: number;
  steps: number;
  done: boolean;
  /** 찾은 길. 출발점과 도착점을 포함한다. 못 찾았으면 비어 있다. */
  path: number[];
  /** 찾은 길의 비용. */
  cost: number;
  step(): boolean;
}

/** 이 조건에서 가장 싼 길을 보장하는가. 화면은 이 답이 참일 때만 '최단'이라고 말한다. */
export function guaranteesOptimal(id: AlgorithmId, graph: Pick<Graph, "uniform" | "symmetric">, weight = 1) {
  if (id === "bfs") return graph.uniform;
  if (id === "bidirectional") return graph.uniform && graph.symmetric;
  if (id === "dijkstra") return true;
  // 어림이 실제 비용을 넘지 않을 때. mazeGraph와 heuristic은 언제나 그렇다.
  return id === "astar" && weight <= 1;
}

const NEVER = -1;

export function createSearch(id: AlgorithmId, graph: Graph, start: number, options: SearchOptions = {}): Search {
  const { size } = graph;
  const out = new Int32Array(16);
  const costs = new Float64Array(16);
  const search: Search = {
    id,
    state: new Uint8Array(size),
    parent: new Int32Array(size).fill(NEVER),
    g: new Float64Array(size).fill(Infinity),
    current: start,
    visited: 0,
    frontier: 1,
    maxFrontier: 1,
    steps: 0,
    done: false,
    path: [],
    cost: Infinity,
    step: () => false,
  };
  const { state, parent, g } = search;
  state[start] = WAITING;
  g[start] = 0;

  const finish = (node: number) => {
    search.done = true;
    if (node < 0) return false;
    for (let at = node; at !== NEVER; at = parent[at]) search.path.push(at);
    search.path.reverse();
    search.cost = g[node];
    return false;
  };
  const visit = (node: number) => {
    search.current = node;
    search.steps++;
    if (state[node] !== VISITED) search.visited++;
    state[node] = VISITED;
  };
  const measure = (waiting: number) => {
    search.frontier = waiting;
    if (waiting > search.maxFrontier) search.maxFrontier = waiting;
    return true;
  };

  if (id === "bfs") {
    // 노드는 한 번만 줄을 서므로 배열 하나와 머리, 꼬리 번호면 충분하다. shift()는 매번 배열을 당긴다.
    const queue = new Int32Array(size);
    let head = 0;
    let tail = 1;
    queue[0] = start;
    search.step = () => {
      if (search.done) return false;
      if (head === tail) return finish(-1);
      const node = queue[head++];
      visit(node);
      if (graph.isGoal(node)) return finish(node);
      const n = graph.neighbors(node, out, costs);
      for (let i = 0; i < n; i++) {
        const other = out[i];
        if (state[other] !== UNSEEN) continue;
        state[other] = WAITING;
        parent[other] = node;
        g[other] = g[node] + costs[i];
        queue[tail++] = other;
      }
      return measure(tail - head);
    };
  } else if (id === "dfs") {
    // 갈림길을 만날 때마다 한쪽을 끝까지 파고든다. 이미 본 칸도 더 깊은 쪽에서 다시 만나면 그쪽을 부모로 삼는다.
    const stack: number[] = [start];
    const from: number[] = [NEVER];
    const paid: number[] = [0];
    search.step = () => {
      let node = NEVER;
      if (search.done) return false;
      while (stack.length) {
        node = stack.pop()!;
        const before = from.pop()!;
        const cost = paid.pop()!;
        if (state[node] === VISITED) {
          node = NEVER;
          continue;
        }
        parent[node] = before;
        g[node] = before < 0 ? 0 : g[before] + cost;
        break;
      }
      if (node < 0) return finish(-1);
      visit(node);
      if (graph.isGoal(node)) return finish(node);
      const n = graph.neighbors(node, out, costs);
      for (let i = n - 1; i >= 0; i--) {
        if (state[out[i]] === VISITED) continue;
        state[out[i]] = WAITING;
        stack.push(out[i]);
        from.push(node);
        paid.push(costs[i]);
      }
      return measure(stack.length);
    };
  } else if (id === "dijkstra" || id === "astar" || id === "greedy") {
    const h = id === "dijkstra" ? () => 0 : (options.h ?? (() => 0));
    const weight = id === "astar" ? (options.weight ?? 1) : 1;
    const greedy = id === "greedy";
    const heap = new Heap(size);
    heap.push(start, h(start) * weight, 0);
    search.step = () => {
      if (search.done) return false;
      if (heap.size === 0) return finish(-1);
      const node = heap.pop();
      visit(node);
      if (graph.isGoal(node)) return finish(node);
      const n = graph.neighbors(node, out, costs);
      for (let i = 0; i < n; i++) {
        const other = out[i];
        const cost = g[node] + costs[i];
        if (greedy ? state[other] !== UNSEEN : cost >= g[other]) continue;
        // 어림이 한결같지(consistent) 않으면 끝낸 노드도 더 싼 길로 다시 열릴 수 있다.
        state[other] = WAITING;
        parent[other] = node;
        g[other] = cost;
        const guess = h(other);
        // f가 같으면 도착점에 가까운 쪽부터 본다.
        heap.push(other, greedy ? guess : cost + weight * guess, guess);
      }
      return measure(heap.size);
    };
  } else if (id === "bidirectional") {
    const goal = options.goal ?? NEVER;
    if (goal < 0) throw new Error("양방향 탐색에는 도착점이 필요하다");
    const side = new Uint8Array(size);
    const next = new Int32Array(size).fill(NEVER);
    const depth = new Int32Array(size);
    const queues = [new Int32Array(size), new Int32Array(size)];
    const heads = [0, 0];
    const tails = [1, 1];
    queues[0][0] = start;
    queues[1][0] = goal;
    side[start] = 1;
    side[goal] = 2;
    state[goal] = WAITING;
    /** 지금까지 만난 자리 가운데 가장 짧은 길. */
    let best = Infinity;
    let meetA = NEVER;
    let meetB = NEVER;
    let levels = [0, 0];
    search.maxFrontier = search.frontier = start === goal ? 1 : 2;
    const join = () => {
      const front: number[] = [];
      for (let at = meetA; at !== NEVER; at = parent[at]) front.push(at);
      front.reverse();
      for (let at = meetB; at !== NEVER; at = next[at]) front.push(at);
      // 거꾸로 온 쪽도 부모를 이어 붙여 길을 앞에서부터 읽을 수 있게 한다.
      let total = 0;
      for (let i = 1; i < front.length; i++) {
        const n = graph.neighbors(front[i - 1], out, costs);
        for (let k = 0; k < n; k++) if (out[k] === front[i]) total += costs[k];
        parent[front[i]] = front[i - 1];
        g[front[i]] = total;
      }
      search.done = true;
      search.path = front;
      search.cost = total;
      return false;
    };
    if (start === goal) meetA = start;
    search.step = () => {
      if (search.done) return false;
      if (start === goal) {
        visit(start);
        return join();
      }
      // 한쪽에서만 더 나아가도 지금 찾은 길보다 짧아질 수 없으면 끝낸다.
      if (levels[0] + levels[1] + 1 >= best) return join();
      const empty = [heads[0] === tails[0], heads[1] === tails[1]];
      if (empty[0] || empty[1]) return best < Infinity ? join() : finish(-1);
      // 줄이 짧은 쪽을 넓힌다.
      const s = tails[0] - heads[0] <= tails[1] - heads[1] ? 0 : 1;
      const queue = queues[s];
      const node = queue[heads[s]++];
      levels = [...levels];
      levels[s] = depth[node];
      visit(node);
      const n = graph.neighbors(node, out, costs);
      for (let i = 0; i < n; i++) {
        const other = out[i];
        if (side[other] === 0) {
          side[other] = s + 1;
          depth[other] = depth[node] + 1;
          state[other] = WAITING;
          if (s === 0) {
            parent[other] = node;
            g[other] = g[node] + costs[i];
          } else next[other] = node;
          queue[tails[s]++] = other;
        } else if (side[other] !== s + 1 && depth[node] + depth[other] + 1 < best) {
          best = depth[node] + depth[other] + 1;
          meetA = s === 0 ? node : other;
          meetB = s === 0 ? other : node;
        }
      }
      return measure(tails[0] - heads[0] + tails[1] - heads[1]);
    };
  } else {
    // 아무 데로나 걷는다. 처음 밟은 칸의 부모만 적어 두면 걸은 길에서 고리를 뺀 길이 남는다.
    const { random, limit = size * 400 } = options;
    if (!random) throw new Error("무작위 걷기에는 난수가 필요하다");
    let node = start;
    search.step = () => {
      if (search.done) return false;
      visit(node);
      if (graph.isGoal(node)) return finish(node);
      if (search.steps >= limit) return finish(-1);
      const n = graph.neighbors(node, out, costs);
      if (n === 0) return finish(-1);
      const i = random.int(n);
      const other = out[i];
      if (state[other] === UNSEEN) {
        parent[other] = node;
        g[other] = g[node] + costs[i];
      }
      node = other;
      return measure(1);
    };
  }
  return search;
}

/** 화면 없이 끝까지 돌린다. */
export function solve(id: AlgorithmId, graph: Graph, start: number, options?: SearchOptions) {
  const search = createSearch(id, graph, start, options);
  while (search.step());
  return search;
}

/** 미로에 맞는 기본값을 채워 만든다. */
export function searchMaze(id: AlgorithmId, maze: Maze, { heuristicId = "manhattan", ...options }: SearchOptions & { heuristicId?: HeuristicId } = {}) {
  let cheapest = Infinity;
  for (const c of maze.cost) if (c < cheapest) cheapest = c;
  return createSearch(id, mazeGraph(maze), maze.start, { goal: maze.goal, h: heuristic(heuristicId, maze.width, maze.goal, cheapest), ...options });
}
