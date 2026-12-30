import { carve, createMaze, neighbor, type Direction, type Maze } from "../../../engines/maze/maze.ts";
import { analyze } from "../../../engines/maze/analyze.ts";
import { solve } from "../../../engines/maze/search.ts";
import { DOOR_A, GATE, ICE, KEY_A, ONE_EAST, ONE_NORTH, ONE_SOUTH, ONE_WEST, PORTAL_A, worldGraph, type World } from "../../../engines/maze/world.ts";

export const SIDES = { min: 5, max: 31 };
/** 편집 중인 미로. 언제나 새로 만들어 바꾸므로 되돌리기는 앞의 것을 다시 꺼내면 된다. */
export type Draft = World;

export const TOOLS = ["path", "wall", "start", "goal", "floor", "sand", "swamp", "ice", "key", "door", "portal", "oneway", "gate"] as const;
export type Tool = (typeof TOOLS)[number];

export const asDraft = (maze: Maze): Draft => ({ ...maze, open: maze.open.slice(), cost: maze.cost.slice(), gear: "gear" in maze ? (maze as World).gear.slice() : new Uint8Array(maze.open.length) });
export function blank(width: number, height: number, walls: boolean): Draft {
  const maze = createMaze(width, height);
  if (!walls)
    for (let cell = 0; cell < maze.open.length; cell++) {
      carve(maze, cell, 2);
      carve(maze, cell, 4);
    }
  return asDraft(maze);
}

/** 두 칸 사이의 벽을 세우거나 없앤다. 바뀐 것이 없으면 그대로 돌려준다. */
export function setEdge(draft: Draft, cell: number, direction: Direction, open: boolean): Draft {
  if (neighbor(draft, cell, direction) < 0 || ((draft.open[cell] & direction) !== 0) === open) return draft;
  const next = { ...draft, open: draft.open.slice() };
  carve(next, cell, direction, open);
  return next;
}
const TURN: Record<number, number> = { [ONE_NORTH]: ONE_EAST, [ONE_EAST]: ONE_SOUTH, [ONE_SOUTH]: ONE_WEST, [ONE_WEST]: ONE_NORTH };

/** 칸 하나에 붓을 댄다. */
export function paint(draft: Draft, cell: number, tool: Tool): Draft {
  if (cell < 0 || cell >= draft.open.length || tool === "path" || tool === "wall") return draft;
  if (tool === "start" || tool === "goal") {
    if (cell === draft.start || cell === draft.goal) return draft;
    const next = { ...draft, [tool]: cell, cost: draft.cost.slice(), gear: draft.gear.slice() };
    next.cost[cell] = 1;
    next.gear[cell] = 0;
    return next;
  }
  if (cell === draft.start || cell === draft.goal) return draft;
  const cost = tool === "sand" ? 2 : tool === "swamp" ? 4 : 1;
  const kind = tool === "ice" ? ICE : tool === "key" ? KEY_A : tool === "door" ? DOOR_A : tool === "portal" ? PORTAL_A : tool === "gate" ? GATE : tool === "oneway" ? (TURN[draft.gear[cell]] ?? ONE_EAST) : 0;
  if (draft.cost[cell] === cost && draft.gear[cell] === kind) return draft;
  const next = { ...draft, cost: draft.cost.slice(), gear: draft.gear.slice() };
  if (kind === PORTAL_A) {
    // 포털은 한 쌍이다. 셋째를 놓으면 먼저 있던 것 하나를 치운다.
    const placed = [...next.gear.keys()].filter((at) => next.gear[at] === PORTAL_A);
    if (placed.length > 1) next.gear[placed[0]] = 0;
  }
  next.cost[cell] = cost;
  next.gear[cell] = kind;
  return next;
}

export interface Check {
  ok: boolean;
  message: string;
  shortest: number;
  deadEnds: number;
  /** 출발점에서 닿지 못하는 칸. 막아 두어도 게임은 된다. */
  unreachable: number;
}
export function check(draft: Draft): Check {
  const { gear, open, start, goal } = draft;
  const portals = gear.filter((kind) => kind === PORTAL_A).length;
  const graph = worldGraph(draft, "cells");
  const found = solve("dijkstra", graph, start);
  const reach = solve("bfs", { ...graph, isGoal: () => false }, start);
  const seen = new Uint8Array(open.length);
  reach.state.forEach((state, node) => state && (seen[node % open.length] = 1));
  const unreachable = open.length - seen.reduce((sum, value) => sum + value, 0);
  const { deadEnds } = analyze(draft);
  const ok = found.path.length > 0 && start !== goal && portals !== 1;
  const locked = gear.includes(DOOR_A) && !gear.some((kind, cell) => kind === KEY_A && seen[cell]);
  const message = portals === 1 ? "포털을 하나 더 놓아야 짝이 맞아요." : ok ? "풀 수 있는 미로예요." : locked ? "문은 있는데 주울 수 있는 열쇠가 없어요." : "출발점에서 도착점까지 이어진 길이 없어요.";
  return { ok, message, shortest: ok ? found.cost : -1, deadEnds, unreachable };
}

/** 저장 파일. 칸마다 한 글자씩이라 눈으로도 읽힌다. */
export function serialize({ width, height, start, goal, open, cost, gear }: Draft, name: string) {
  const text = (values: Uint8Array) => Array.from(values, (value) => value.toString(16)).join("");
  return JSON.stringify({ app: "okto-maze", version: 1, name, width, height, start, goal, open: text(open), cost: text(cost), gear: text(gear) });
}
/** 남이 만든 파일일 수 있으므로 하나씩 확인하고, 양쪽이 어긋난 벽은 받지 않는다. */
export function parse(json: string): { name: string; draft: Draft } | null {
  try {
    const raw = JSON.parse(json) as Record<string, unknown>;
    const { app, version, name, width, height, start, goal, open, cost, gear } = raw;
    const whole = (value: unknown, low: number, high: number): value is number => Number.isInteger(value) && (value as number) >= low && (value as number) <= high;
    if (app !== "okto-maze" || version !== 1 || !whole(width, SIDES.min, SIDES.max) || !whole(height, SIDES.min, SIDES.max)) return null;
    const size = width * height;
    const read = (value: unknown, allowed: (n: number) => boolean) => {
      if (typeof value !== "string" || value.length !== size || !/^[0-9a-f]+$/.test(value)) return null;
      const values = Uint8Array.from(value, (letter) => parseInt(letter, 16));
      return values.every(allowed) ? values : null;
    };
    const bits = read(open, () => true);
    const prices = read(cost, (n) => n === 1 || n === 2 || n === 4);
    const kinds = read(gear, (n) => n <= GATE);
    if (!bits || !prices || !kinds || !whole(start, 0, size - 1) || !whole(goal, 0, size - 1) || start === goal) return null;
    const draft: Draft = { width, height, start, goal, open: bits, cost: prices, gear: kinds };
    for (let cell = 0; cell < size; cell++)
      for (const direction of [1, 2, 4, 8] as const) {
        if (!(bits[cell] & direction)) continue;
        const other = neighbor(draft, cell, direction);
        if (other < 0 || !(bits[other] & (direction < 4 ? direction * 4 : direction / 4))) return null;
      }
    if (kinds[start] || kinds[goal]) return null;
    return { name: typeof name === "string" && name.trim() ? name.trim().slice(0, 24) : "이름 없는 미로", draft };
  } catch {
    return null;
  }
}

const KEY = "okto:maze:made";
export interface Saved {
  name: string;
  json: string;
}
export function readSaved(): Saved[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((item: unknown) => {
      const found = typeof item === "string" ? parse(item) : null;
      return found ? [{ name: found.name, json: item as string }] : [];
    });
  } catch {
    return [];
  }
}
/** 같은 이름이면 덮어쓴다. 서른 개까지 둔다. 자리가 없으면 거짓. */
export function writeSaved(items: Saved[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items.slice(0, 30).map(({ json }) => json)));
    return true;
  } catch {
    return false;
  }
}
