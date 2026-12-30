import type { Random } from "../random.ts";
import { DIRECTIONS, EAST, NORTH, SOUTH, WEST, degree, neighbor, type Direction, type Maze } from "./maze.ts";
import { solve, type Graph } from "./search.ts";

/** 칸에 놓는 장치. 한 칸에 하나다. */
export const ICE = 1;
export const KEY_A = 2;
export const KEY_B = 3;
export const DOOR_A = 4;
export const DOOR_B = 5;
export const PORTAL_A = 6;
export const PORTAL_B = 7;
export const ONE_NORTH = 8;
export const ONE_EAST = 9;
export const ONE_SOUTH = 10;
export const ONE_WEST = 11;
export const GATE = 12;
export type GearKind = "ice" | "key" | "portal" | "oneway" | "gate";

export interface World extends Maze {
  gear: Uint8Array;
}
export const isWorld = (maze: Maze): maze is World => "gear" in maze && (maze as World).gear.some((kind) => kind > 0);

/** 여닫이 문은 여덟 박자마다 되풀이한다. 앞의 네 박자는 열려 있고 뒤의 네 박자는 닫혀 있다. */
export const PERIOD = 8;
export const gateOpen = (beat: number) => ((beat % PERIOD) + PERIOD) % PERIOD < PERIOD / 2;

const ONE: Record<number, Direction> = { [ONE_NORTH]: NORTH, [ONE_EAST]: EAST, [ONE_SOUTH]: SOUTH, [ONE_WEST]: WEST };
export const oneWay = (kind: number): Direction | 0 => ONE[kind] ?? 0;
export const keyBit = (kind: number) => (kind === KEY_A ? 1 : kind === KEY_B ? 2 : 0);

/** 그 칸으로 들어갈 수 있는가. 벽은 이미 뚫려 있다고 본다. */
export function canEnter(world: World, from: number, to: number, direction: Direction, keys: number, beat: number) {
  const leaving = oneWay(world.gear[from]);
  if (leaving && leaving !== direction) return false;
  const kind = world.gear[to];
  if (kind === DOOR_A) return (keys & 1) !== 0;
  if (kind === DOOR_B) return (keys & 2) !== 0;
  if (kind === GATE) return gateOpen(beat);
  const only = oneWay(kind);
  return !only || only === direction;
}
/** 짝이 되는 포털. 포털이 아니거나 짝이 없으면 자기 자신이다. */
export function twin({ gear }: World, cell: number) {
  const kind = gear[cell];
  if (kind !== PORTAL_A && kind !== PORTAL_B) return cell;
  for (let other = 0; other < gear.length; other++) if (other !== cell && gear[other] === kind) return other;
  return cell;
}
/** 얼음 위에서는 막힐 때까지 멈추지 못한다. */
export function slides(world: World, cell: number, direction: Direction, keys: number, beat: number) {
  if (world.gear[cell] !== ICE || !(world.open[cell] & direction)) return false;
  return canEnter(world, cell, neighbor(world, cell, direction), direction, keys, beat);
}

export interface Landing {
  cell: number;
  keys: number;
  /** 걸린 박자. 비용 1인 칸을 지나는 시간이 한 박자다. */
  beats: number;
  /** 지나온 칸의 수. */
  moved: number;
}
/** 그 방향으로 한 번 움직이면 어디에 멈추는가. 못 가면 null. */
export function move(world: World, cell: number, direction: Direction, keys: number, beat: number, pair: (cell: number) => number = (at) => twin(world, at)): Landing | null {
  let at = cell;
  let beats = 0;
  let moved = 0;
  do {
    if (!(world.open[at] & direction)) break;
    const next = neighbor(world, at, direction);
    if (next < 0 || !canEnter(world, at, next, direction, keys, beat + beats)) break;
    at = next;
    moved++;
    beats += world.cost[at];
  } while (world.gear[at] === ICE && moved < world.open.length);
  if (!moved) return null;
  return { cell: pair(at), keys: keys | keyBit(world.gear[at]), beats, moved };
}

export interface WorldGraph extends Graph {
  /** 노드 번호에서 자리와 열쇠, 박자를 꺼낸다. */
  cellOf(node: number): number;
  keysOf(node: number): number;
  beatOf(node: number): number;
  /** 자리와 열쇠, 박자를 노드 번호로. */
  nodeOf(cell: number, keys: number, beat: number): number;
}

/**
 * 장치가 있는 미로의 그래프. 같은 칸이라도 열쇠를 가졌는지, 문이 열리는 때인지에 따라 할 수 있는 일이 다르다.
 * 그래서 노드는 칸이 아니라 (칸, 가진 열쇠, 박자)다. 없는 장치의 상태는 만들지 않는다.
 */
export function worldGraph(world: World, count: "beats" | "cells" = "beats"): WorldGraph {
  const { gear, goal, open } = world;
  const size = open.length;
  const keys = gear.includes(KEY_B) ? 4 : gear.includes(KEY_A) ? 2 : 1;
  const beats = gear.includes(GATE) ? PERIOD : 1;
  const pairs = Int32Array.from({ length: size }, (_, cell) => twin(world, cell));
  const pair = (cell: number) => pairs[cell];
  const cellOf = (node: number) => node % size;
  const keysOf = (node: number) => Math.floor(node / size) % keys;
  const beatOf = (node: number) => Math.floor(node / (size * keys));
  const nodeOf = (cell: number, held: number, beat: number) => cell + size * ((held % keys) + keys * (beat % beats));
  return {
    size: size * keys * beats,
    uniform: false,
    symmetric: false,
    isGoal: (node) => node % size === goal,
    cellOf,
    keysOf,
    beatOf,
    nodeOf,
    neighbors(node, out, costs) {
      const cell = cellOf(node);
      const held = keysOf(node);
      const beat = beatOf(node);
      let n = 0;
      for (const direction of DIRECTIONS) {
        const landing = move(world, cell, direction, held, beat, pair);
        if (!landing) continue;
        out[n] = nodeOf(landing.cell, landing.keys, beat + landing.beats);
        costs[n++] = count === "beats" ? landing.beats : landing.moved;
      }
      if (beats > 1) {
        // 제자리에서 한 박자 기다린다.
        out[n] = nodeOf(cell, held, beat + 1);
        costs[n++] = count === "beats" ? 1 : 0;
      }
      return n;
    },
  };
}

/**
 * 장치가 있어도 실제보다 크게 잡지 않는 어림. 포털은 먼 거리를 0으로 만들어서
 * 맨해튼 거리를 그대로 쓰면 최단을 놓친다. 가장 가까운 포털로 들어가 도착점에서 가장 가까운 포털로 나오는 값과 견준다.
 */
export function worldHeuristic(world: World) {
  const { width, goal, gear, open } = world;
  const away = (a: number, b: number) => Math.abs((a % width) - (b % width)) + Math.abs(Math.floor(a / width) - Math.floor(b / width));
  const portals: number[] = [];
  gear.forEach((kind, cell) => (kind === PORTAL_A || kind === PORTAL_B) && portals.push(cell));
  const out = Math.min(...portals.map((cell) => away(cell, goal)));
  return (node: number) => {
    const cell = node % open.length;
    let least = away(cell, goal);
    for (const portal of portals) least = Math.min(least, away(cell, portal) + out);
    return least;
  };
}

/** 찾은 길을 움직임의 목록으로 바꾼다. 0은 한 박자 기다린다는 뜻이다. */
export function plan(world: World, graph: WorldGraph, path: number[]): (Direction | 0)[] {
  const steps: (Direction | 0)[] = [];
  for (let i = 1; i < path.length; i++) {
    const [from, to] = [path[i - 1], path[i]];
    const [cell, keys, beat] = [graph.cellOf(from), graph.keysOf(from), graph.beatOf(from)];
    let best: Direction | 0 = 0;
    let least = Infinity;
    for (const direction of DIRECTIONS) {
      const landing = move(world, cell, direction, keys, beat);
      if (!landing || landing.beats >= least || graph.nodeOf(landing.cell, landing.keys, beat + landing.beats) !== to) continue;
      best = direction;
      least = landing.beats;
    }
    steps.push(best);
  }
  return steps;
}

/** 장치를 놓는다. 놓은 뒤에도 반드시 풀리고, 풀리지 않으면 그 장치는 뺀다. */
export function furnish(maze: Maze, kinds: GearKind[], random: Random): World {
  const world: World = { ...maze, gear: new Uint8Array(maze.open.length) };
  const { gear, open, width, start, goal, cost } = world;
  const solved = () => solve("dijkstra", worldGraph(world), start);
  const route = () => solved().path.map((node) => node % open.length);
  const free = (cell: number) => cell !== start && cell !== goal && gear[cell] === 0;
  const pick = (cells: number[]) => (cells.length ? cells[random.int(cells.length)] : -1);
  const put = (cell: number, kind: number) => {
    if (cell < 0 || !free(cell)) return;
    const before = cost[cell];
    gear[cell] = kind;
    cost[cell] = 1;
    if (!solved().path.length) {
      gear[cell] = 0;
      cost[cell] = before;
    }
  };
  const all = Array.from(open.keys());
  for (const kind of kinds) {
    const path = route();
    const middle = path.slice(Math.floor(path.length * 0.3), Math.ceil(path.length * 0.85)).filter(free);
    if (kind === "ice") {
      for (let k = 0; k < Math.max(3, open.length / 60); k++) {
        // 곧은 복도를 따라 이어 붙인다.
        let cell = random() < 0.6 ? pick(middle) : pick(all);
        if (cell < 0) continue;
        const direction = DIRECTIONS.find((d) => open[cell] & d) ?? EAST;
        for (let i = 0; i < 4 && cell >= 0; i++) {
          put(cell, ICE);
          cell = open[cell] & direction ? neighbor(world, cell, direction) : -1;
        }
      }
    } else if (kind === "key") {
      const door = pick(middle);
      if (door < 0) continue;
      gear[door] = DOOR_A;
      // 문을 열지 않고 닿는 곳의 막다른 길에 열쇠를 둔다.
      const reach = solve("bfs", { ...worldGraph(world), isGoal: () => false }, start);
      const near = all.filter((cell) => reach.state[cell] > 0 && free(cell) && !path.includes(cell));
      const ends = near.filter((cell) => degree(open[cell]) === 1);
      const key = pick(ends.length ? ends : near);
      if (key >= 0) {
        gear[key] = KEY_A;
        cost[key] = cost[door] = 1;
      }
      if (key < 0 || !solved().path.length) {
        gear[door] = 0;
        if (key >= 0) gear[key] = 0;
      }
    } else if (kind === "portal") {
      const far = (a: number, b: number) => Math.abs((a % width) - (b % width)) + Math.abs(Math.floor(a / width) - Math.floor(b / width));
      const a = pick(all.filter((cell) => free(cell) && far(cell, start) > width * 0.3 && far(cell, start) < width * 0.8));
      const b = pick(all.filter((cell) => free(cell) && a >= 0 && far(cell, a) > width * 0.6 && far(cell, goal) > width * 0.25));
      if (a < 0 || b < 0) continue;
      gear[a] = gear[b] = PORTAL_A;
      cost[a] = cost[b] = 1;
      if (!solved().path.length) gear[a] = gear[b] = 0;
    } else if (kind === "oneway") {
      for (let k = 0; k < Math.max(2, open.length / 90); k++) {
        const cell = random() < 0.5 ? pick(middle) : pick(all);
        if (cell < 0) continue;
        const i = path.indexOf(cell);
        const straight = [[NORTH, SOUTH], [EAST, WEST]].find(([a, b]) => open[cell] === (a | b));
        if (!straight) continue;
        const along = i > 0 ? DIRECTIONS.find((d) => neighbor(world, path[i - 1], d) === cell) : undefined;
        const direction = along ?? straight[random.int(2)];
        put(cell, { [NORTH]: ONE_NORTH, [EAST]: ONE_EAST, [SOUTH]: ONE_SOUTH, [WEST]: ONE_WEST }[direction as Direction]);
      }
    } else {
      for (let k = 0; k < Math.max(1, open.length / 160); k++) put(pick(middle.filter(free)), GATE);
    }
  }
  return world;
}
