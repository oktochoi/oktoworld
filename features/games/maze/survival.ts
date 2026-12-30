import { createEyes, type Eyes } from "../../../engines/maze/explorer.ts";
import { GENERATORS, type Maze } from "../../../engines/maze/maze.ts";
import { heuristic, mazeGraph, createSearch, solve, type Graph } from "../../../engines/maze/search.ts";
import { createRandom, type Random } from "../../../engines/random.ts";
import { PLAYER_SPEED, build } from "./levels.ts";
import { Steering } from "./steering.ts";
import { BEAT, TICK } from "./arena.ts";
import { advance, createWalker, directionTo, place, turnBack, type Walker } from "./walker.ts";

export type SurvivalEvent = "beat" | "go" | "step" | "core" | "open" | "item" | "block" | "spotted" | "caught" | "clear" | "over";
export type ItemKind = "eye" | "bolt" | "block";
export type Mood = "chase" | "search" | "patrol";

export interface Hunter {
  walker: Walker;
  mood: Mood;
  /** 마지막으로 사람을 본 칸. 실제 자리가 아니라 추격자가 믿는 자리다. */
  lastSeen: number;
  target: number;
}
export interface Item {
  cell: number;
  kind: ItemKind | "core";
}

const SIGHT = 7;
/** 추격자가 발소리를 듣는 거리(칸)와 귀를 기울이는 간격(초). */
const HEARING = 6;
const LISTEN = 2.2;
export const VIEW = 5;
export const WIDE_VIEW = 10;
const LAST = { eye: 8, bolt: 5, block: 6 } as const;

export function survivalStage(stage: number) {
  const climb = 1 - Math.exp(-(stage - 1) / 9);
  return {
    side: Math.min(29, 13 + 2 * Math.floor((stage - 1) / 2)),
    cores: Math.min(8, 3 + Math.floor((stage - 1) / 2)),
    hunters: Math.min(4, 1 + Math.floor((stage - 1) / 3)),
    /** 언제나 사람(7.2)보다 느리다. */
    speed: 4.3 + 2.4 * climb,
  };
}

/** 쫓기는 한 판. 단계가 끝없이 이어지고 목숨은 셋이다. */
export class Survival {
  stage = 0;
  lives = 3;
  score = 0;
  /** 살아남은 시간(초). */
  time = 0;
  phase: "count" | "run" | "over" = "count";
  countdown = 0;
  maze!: Maze;
  known!: Uint8Array;
  player!: Walker;
  hunters: Hunter[] = [];
  items: Item[] = [];
  cores = 0;
  needed = 0;
  /** 아이템이 끝나는 시각. */
  readonly until = { eye: -1, bolt: -1 };
  blocks = 1;
  barriers: { cell: number; until: number }[] = [];
  /** 이때까지는 잡히지 않는다. */
  safe = 0;
  readonly steering = new Steering();
  private eyes!: Eyes;
  private readonly random: Random;
  private readonly emit: (event: SurvivalEvent) => void;
  private listen = 0;

  constructor(seed: number, emit: (event: SurvivalEvent) => void = () => {}) {
    this.random = createRandom(seed);
    this.emit = emit;
    this.enter();
  }

  get open() {
    return this.cores >= this.needed;
  }
  get range() {
    return this.time < this.until.eye ? WIDE_VIEW : VIEW;
  }

  private enter() {
    this.stage++;
    const { side, cores, hunters } = survivalStage(this.stage);
    const maze = (this.maze = build({ generator: GENERATORS[this.random.int(GENERATORS.length)], width: side, height: side, braid: 0.9, terrain: this.stage > 3 && this.stage % 2 === 0 ? 0.12 : 0, seed: this.random.int(2 ** 31) }));
    this.eyes = createEyes(maze);
    this.known = new Uint8Array(maze.open.length);
    this.player = createWalker(maze.start);
    this.steering.clear();
    this.cores = 0;
    this.needed = cores;
    this.barriers = [];
    this.items = [];
    const free = this.distances(maze.start);
    const spot = (least: number) => {
      for (let i = 0; i < 400; i++) {
        const cell = this.random.int(maze.open.length);
        if (cell !== maze.goal && free[cell] >= least && !this.items.some((item) => item.cell === cell)) return cell;
      }
      return maze.goal;
    };
    for (let i = 0; i < cores; i++) this.items.push({ cell: spot(5), kind: "core" });
    for (const kind of ["eye", "bolt", "block"] as const) this.items.push({ cell: spot(4), kind });
    const far = Math.max(...free) * 0.55;
    this.hunters = Array.from({ length: hunters }, () => {
      const cell = spot(far);
      return { walker: createWalker(cell), mood: "patrol", lastSeen: -1, target: cell };
    });
    this.phase = "count";
    this.countdown = BEAT * 3;
    this.safe = this.time + 1;
    this.look();
  }

  /** 막힌 길까지 생각해 모든 칸까지의 걸음 수를 구한다. */
  private distances(from: number) {
    const out = new Int32Array(this.maze.open.length).fill(-1);
    const search = createSearch("bfs", { ...mazeGraph(this.maze), isGoal: () => false }, from);
    while (search.step());
    for (let cell = 0; cell < out.length; cell++) if (search.state[cell] === 2) out[cell] = search.g[cell];
    return out;
  }
  private look() {
    for (const { cell } of this.eyes.look(this.player.cell, this.range)) this.known[cell] = 1;
  }
  private graph(goal: number): Graph {
    const base = mazeGraph(this.maze);
    const shut = new Set(this.barriers.map(({ cell }) => cell));
    return {
      ...base,
      isGoal: (cell) => cell === goal,
      neighbors: (cell, out, costs) => {
        const n = base.neighbors(cell, out, costs);
        if (!shut.size) return n;
        let kept = 0;
        for (let i = 0; i < n; i++) {
          if (shut.has(out[i])) continue;
          out[kept] = out[i];
          costs[kept++] = costs[i];
        }
        return kept;
      },
    };
  }

  /** 지금 자리에서 가장 가까운 추격자까지의 걸음 수. */
  threat() {
    let near = Infinity;
    for (const { walker } of this.hunters) near = Math.min(near, solve("bfs", { ...mazeGraph(this.maze), isGoal: (cell) => cell === this.player.cell }, walker.cell).path.length - 1);
    return near;
  }
  /** 사람이 지금 눈으로 볼 수 있는 추격자인가. 복도로 이어져 있거나 바로 곁일 때다. */
  visible(hunter: Hunter) {
    const p = place(this.player, this.maze);
    const h = place(hunter.walker, this.maze);
    return Math.hypot(p.x - h.x, p.y - h.y) < 2.2 || this.eyes.look(this.player.cell, this.range).some(({ cell }) => cell === hunter.walker.cell || cell === hunter.walker.next);
  }

  /** 발밑에 장애물을 놓는다. 추격자만 막힌다. */
  drop() {
    if (this.phase !== "run" || this.blocks < 1 || this.player.cell === this.maze.goal) return false;
    const cell = this.player.cell;
    if (this.hunters.some(({ walker }) => walker.cell === cell || walker.next === cell)) return false;
    this.blocks--;
    this.barriers.push({ cell, until: this.time + LAST.block });
    this.emit("block");
    return true;
  }

  tick() {
    if (this.phase === "over") return;
    if (this.phase === "count") {
      const before = Math.ceil(this.countdown / BEAT);
      this.countdown -= TICK;
      if (this.countdown <= 0) {
        this.phase = "run";
        this.emit("go");
      } else if (Math.ceil(this.countdown / BEAT) !== before) this.emit("beat");
      return;
    }
    const { maze, player, steering } = this;
    this.time += TICK;
    this.barriers = this.barriers.filter(({ until }) => until > this.time);
    if (player.next >= 0 && steering.turnsBack(player.facing)) turnBack(player);
    advance(
      player,
      maze,
      PLAYER_SPEED * (this.time < this.until.bolt ? 1.4 : 1),
      TICK,
      this.time,
      (cell) => steering.choose(maze, cell, player.facing, this.time),
      (cell) => {
        this.look();
        this.pick(cell);
        this.emit("step");
      },
    );
    if (this.open && player.cell === maze.goal && player.next < 0) {
      this.score += 100 * this.stage;
      this.emit("clear");
      this.enter();
      return;
    }
    this.listen += TICK;
    const heard = this.listen >= LISTEN && player.next >= 0;
    if (this.listen >= LISTEN) this.listen = 0;
    for (const hunter of this.hunters) this.hunt(hunter, heard);
    if (this.time > this.safe) {
      const p = place(player, maze);
      if (
        this.hunters.some(({ walker }) => {
          const h = place(walker, maze);
          return Math.hypot(p.x - h.x, p.y - h.y) < 0.55;
        })
      )
        this.caught();
    }
  }

  private pick(cell: number) {
    const i = this.items.findIndex((item) => item.cell === cell);
    if (i < 0) return;
    const [{ kind }] = this.items.splice(i, 1);
    if (kind === "core") {
      this.cores++;
      this.score += 10;
      this.emit(this.open ? "open" : "core");
      return;
    }
    if (kind === "block") this.blocks++;
    else this.until[kind] = this.time + LAST[kind];
    if (kind === "eye") this.look();
    this.emit("item");
  }

  private hunt(hunter: Hunter, heard: boolean) {
    const { maze, player } = this;
    const { walker } = hunter;
    const { speed } = survivalStage(this.stage);
    // 눈: 벽에 막히지 않은 복도만 본다. 귀: 가까우면 이따금 발소리로 자리를 짐작한다.
    const sees = this.eyes.look(walker.cell, SIGHT).some(({ cell }) => cell === player.cell || cell === player.next);
    const hears = heard && Math.hypot((walker.cell % maze.width) - (player.cell % maze.width), Math.floor(walker.cell / maze.width) - Math.floor(player.cell / maze.width)) <= HEARING;
    if (sees && this.time > this.safe) {
      if (hunter.mood !== "chase") this.emit("spotted");
      hunter.mood = "chase";
      hunter.lastSeen = hunter.target = player.next >= 0 ? player.next : player.cell;
    } else if (hears && hunter.mood !== "chase") {
      hunter.mood = "search";
      hunter.lastSeen = hunter.target = player.cell;
    }
    advance(
      walker,
      maze,
      speed * (hunter.mood === "chase" ? 1 : hunter.mood === "search" ? 0.85 : 0.62),
      TICK,
      this.time,
      (cell) => {
        if (cell === hunter.target) {
          if (hunter.mood === "chase") hunter.mood = "search";
          else if (hunter.mood === "search" && this.random() < 0.5) {
            hunter.mood = "patrol";
            hunter.lastSeen = -1;
          }
          // 놓치면 그 근처를, 순찰이면 아무 데나 둘러본다.
          const around = hunter.mood === "search" ? 4 : maze.width;
          const x = Math.min(maze.width - 1, Math.max(0, (cell % maze.width) + this.random.int(around * 2 + 1) - around));
          const y = Math.min(maze.height - 1, Math.max(0, Math.floor(cell / maze.width) + this.random.int(around * 2 + 1) - around));
          hunter.target = y * maze.width + x;
        }
        const { path } = solve("astar", this.graph(hunter.target), cell, { h: heuristic("manhattan", maze.width, hunter.target) });
        if (path.length < 2) {
          if (cell !== hunter.target) hunter.target = cell;
          return 0;
        }
        return directionTo(cell, path[1]);
      },
      () => {},
    );
    walker.trail.length = walker.times.length = 0;
  }

  private caught() {
    this.lives--;
    this.emit("caught");
    if (this.lives <= 0) {
      this.phase = "over";
      this.emit("over");
      return;
    }
    this.safe = this.time + 2.5;
    const free = this.distances(this.player.cell);
    const most = Math.max(...free);
    for (const hunter of this.hunters) {
      const far = Array.from(free.keys()).filter((cell) => free[cell] >= most * 0.7);
      hunter.walker = createWalker(far[this.random.int(far.length)]);
      Object.assign(hunter, { mood: "patrol", lastSeen: -1, target: hunter.walker.cell });
    }
  }
}
