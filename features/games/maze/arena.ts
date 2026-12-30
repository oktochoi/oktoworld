import { Explorer, createEyes, type Eyes } from "../../../engines/maze/explorer.ts";
import { degree, neighbor, type Direction, type Maze } from "../../../engines/maze/maze.ts";
import { createSearch, heuristic, mazeGraph, solve, type Search } from "../../../engines/maze/search.ts";
import { PERIOD, canEnter, isWorld, keyBit, plan, slides, twin, worldGraph, worldHeuristic, type World, type WorldGraph } from "../../../engines/maze/world.ts";
import { createRandom } from "../../../engines/random.ts";
import { PLAYER_SPEED, build, type Level } from "./levels.ts";
import { Steering } from "./steering.ts";
import { advance, createWalker, directionTo, turnBack, type Walker } from "./walker.ts";

export const TICK = 1 / 120;
/** 셋, 둘, 하나의 한 박자(초). */
export const BEAT = 0.6;

export type ArenaEvent = "beat" | "go" | "step" | "deadend" | "think" | "found" | "win" | "lose" | "key" | "warp";
export type Phase = "count" | "run" | "won" | "lost";

/** 상대. 미로를 다 보고 길을 정한 뒤 걷거나(planner), 보이는 만큼만 알고 걷는다(explorer). */
export interface Rival {
  walker: Walker;
  /** planner의 탐색. 아직 생각하는 중이면 done이 거짓이다. */
  search: Search | null;
  explorer: Explorer | null;
  /** 탐색이 칸을 살펴본 시각. 아직이면 -1. 잔상을 그릴 때 쓴다. */
  seenAt: Float32Array;
  /** 길을 정하는 데 쓴 시간과 걷는 데 쓴 시간(초). 따로 센다. */
  thinking: number;
  walking: number;
  /** 도착한 시각. 아직이면 -1. */
  arrived: number;
  keys: number;
}

export interface Report {
  won: boolean;
  time: number;
  moved: number;
  shortest: number;
  /** 가장 적은 칸 수에 견준 비율. 도착하지 못했으면 0. */
  efficiency: number;
  waste: number;
  deadEnds: number;
  /** 이겼을 때: 상대가 도착했을 시각. 규칙대로 끝까지 돌려 얻는다. 졌을 때는 상대의 기록. */
  rivalTime: number;
  rivalMoved: number;
  rivalThinking: number;
  /** 졌을 때 남아 있던 칸 수. */
  remaining: number;
}

/** 대결 한 판. 화면과 소리를 모르고, 같은 입력이면 같은 결과가 나온다. */
export class Arena {
  readonly maze: Maze;
  readonly level: Level;
  readonly steering = new Steering();
  readonly player: Walker;
  readonly rival: Rival;
  /** 제한된 시야에서 사람이 지금까지 본 칸. 전체 시야면 null. */
  readonly known: Uint8Array | null;
  phase: Phase = "count";
  /** 출발한 뒤의 시간(초). */
  time = 0;
  countdown = BEAT * 3;
  deadEnds = 0;
  report: Report | null = null;
  readonly shortest: number;
  /** 장치가 있는 미로면 그 미로, 없으면 null. */
  readonly world: World | null;
  /** 사람이 주운 열쇠. */
  keys = 0;
  /** 여닫이 문의 한 박자(초). 상대가 한 칸 가는 시간과 같다. */
  readonly beatTime: number;
  private readonly graph: WorldGraph | null;
  private steps: (Direction | 0)[] | null = null;
  /** 상대가 다음 움직임을 시작할 시각. 문의 박자와 어긋나지 않게 맞춘다. */
  private due = 0;
  /** 다시 보기에 쓰는 상대의 온전한 발자국. 이겼을 때는 상대가 마저 걸었을 길까지 들어 있다. */
  finalTrail: { trail: number[]; times: number[] } | null = null;
  private readonly eyes: Eyes;
  private readonly emit: (event: ArenaEvent) => void;
  private hesitate = 0;
  private budget = 0;

  constructor(level: Level, emit: (event: ArenaEvent) => void = () => {}, maze: Maze = build(level.recipe)) {
    this.level = level;
    this.maze = maze;
    this.emit = emit;
    this.eyes = createEyes(maze);
    this.world = isWorld(maze) ? maze : null;
    this.graph = this.world && worldGraph(this.world);
    this.beatTime = 1 / (level.rival?.speed ?? 6);
    this.player = createWalker(maze.start, this.openWay());
    this.known = level.vision === "limited" ? new Uint8Array(maze.open.length) : null;
    this.look(maze.start);
    this.shortest = this.cellsLeft(maze.start, 0, 0);
    const { rival } = level;
    this.rival = {
      walker: createWalker(maze.start, this.openWay()),
      search:
        rival?.kind === "planner"
          ? createSearch(rival.algorithm, this.graph ?? mazeGraph(maze), maze.start, { h: this.world ? worldHeuristic(this.world) : heuristic("manhattan", maze.width, maze.goal), goal: maze.goal, random: createRandom(level.recipe.seed) })
          : null,
      explorer: rival?.kind === "explorer" ? new Explorer(this.eyes, maze.goal, rival.strategy, rival.range) : null,
      seenAt: new Float32Array(maze.open.length).fill(-1),
      thinking: 0,
      walking: 0,
      arrived: -1,
      keys: 0,
    };
    this.rival.explorer?.observe(maze.start);
  }

  /** 여닫이 문의 지금 박자. */
  get beat() {
    return Math.floor(this.time / this.beatTime + 1e-6);
  }
  /** 도착점까지 적어도 몇 칸을 더 밟아야 하는가. */
  private cellsLeft(cell: number, keys: number, beat: number) {
    if (!this.world) return solve("bfs", mazeGraph(this.maze), cell).path.length - 1;
    const graph = worldGraph(this.world, "cells");
    return solve("dijkstra", graph, graph.nodeOf(cell, keys, beat)).cost;
  }
  /** 장치가 있는 칸에 닿았을 때. 열쇠를 줍고 포털을 탄다. */
  private land(walker: Walker, keys: number, mine: boolean) {
    const { world } = this;
    if (!world) return keys;
    const bit = keyBit(world.gear[walker.cell]);
    if (bit && !(keys & bit) && mine) this.emit("key");
    const other = twin(world, walker.cell);
    if (other !== walker.cell) {
      walker.cell = other;
      walker.trail.push(other);
      walker.times.push(walker.times[walker.times.length - 1]);
      if (mine) this.emit("warp");
    }
    return keys | bit;
  }

  private openWay() {
    const bits = this.maze.open[this.maze.start];
    return ([2, 4, 8, 1] as const).find((direction) => bits & direction) ?? 2;
  }
  private look(cell: number) {
    if (!this.known) return;
    for (const sight of this.eyes.look(cell, this.level.range)) this.known[sight.cell] = 1;
  }

  /** TICK만큼 나아간다. */
  tick() {
    if (this.phase === "count") {
      const before = Math.ceil(this.countdown / BEAT);
      this.countdown -= TICK;
      if (this.countdown <= 0) {
        this.phase = "run";
        this.emit("go");
      } else if (Math.ceil(this.countdown / BEAT) !== before) this.emit("beat");
      return;
    }
    if (this.phase !== "run") return;
    const { maze, player, steering } = this;
    if (player.next >= 0 && !(this.world && (this.world.gear[player.cell] || this.world.gear[player.next])) && steering.turnsBack(player.facing)) turnBack(player);
    advance(
      player,
      maze,
      PLAYER_SPEED,
      TICK,
      this.time,
      (cell) => {
        if (cell === maze.goal) return 0;
        const { world } = this;
        if (!world) return steering.choose(maze, cell, player.facing, this.time);
        if (player.moved && slides(world, cell, player.facing, this.keys, this.beat)) return player.facing;
        return steering.choose(maze, cell, player.facing, this.time, (direction) => canEnter(world, cell, neighbor(maze, cell, direction), direction, this.keys, this.beat));
      },
      (cell) => {
        this.look(cell);
        this.keys = this.land(player, this.keys, true);
        if (this.world?.gear[cell]) return this.emit("step");
        if (cell !== maze.goal && cell !== maze.start && degree(maze.open[cell]) === 1) {
          this.deadEnds++;
          this.emit("deadend");
        } else this.emit("step");
      },
    );
    this.moveRival(this.time);
    this.time += TICK;
    // 같은 순간에 닿으면 사람이 이긴다.
    if (player.cell === maze.goal && player.next < 0) this.finish(true);
    else if (this.rival.arrived >= 0) this.finish(false);
  }

  /** 상대만 TICK만큼 나아간다. 사람의 자리를 읽지 않으므로 결과를 맞춰 줄 수 없다. */
  private moveRival(time: number) {
    const { maze, rival } = this;
    const spec = this.level.rival;
    if (!spec || rival.arrived >= 0) return;
    if (rival.search && !rival.search.done) {
      rival.thinking += TICK;
      this.budget += (spec.kind === "planner" ? spec.rate : 0) * TICK;
      let looked = false;
      while (this.budget >= 1 && !rival.search.done) {
        this.budget--;
        rival.search.step();
        looked = true;
        if (rival.search.current >= 0) rival.seenAt[rival.search.current % maze.open.length] = time;
      }
      if (rival.search.done) {
        this.emit("found");
        if (this.world && this.graph) {
          this.steps = plan(this.world, this.graph, rival.search.path);
          // 계획은 문이 막 열린 때에 출발한다고 보고 짰다. 문이 있으면 그때를 기다린다.
          const cycle = this.beatTime * PERIOD;
          this.due = this.graph.size > maze.open.length * 4 || this.graph.beatOf(this.graph.size - 1) > 0 ? Math.ceil((time + TICK) / cycle) * cycle : 0;
        }
      }
      else if (looked) this.emit("think");
      return;
    }
    if (this.hesitate > 0) {
      this.hesitate -= TICK;
      rival.thinking += TICK;
      return;
    }
    if (time < this.due) {
      if (rival.walker.moved) rival.walking += TICK;
      else rival.thinking += TICK;
      return;
    }
    rival.walking += TICK;
    const { walker, search, explorer } = rival;
    advance(
      walker,
      maze,
      spec.speed,
      TICK,
      time,
      (cell) => {
        if (cell === maze.goal || this.hesitate > 0) return 0;
        if (this.world && this.steps) {
          // 미끄러지는 동안에는 상대도 멈추지 못한다.
          if (walker.moved && this.world.gear[cell] === 1 && walker.t === 0 && this.sliding(cell, walker.facing, time)) return walker.facing;
          const step = this.steps.shift();
          if (step === 0) this.due = (Math.round(time / this.beatTime) + 1) * this.beatTime;
          return step ?? 0;
        }
        const next = search ? (search.path[walker.moved + 1] ?? -1) : explorer!.next(cell);
        return next < 0 ? 0 : (directionTo(cell, next) as Direction);
      },
      (cell) => {
        rival.keys = this.land(walker, rival.keys, false);
        if (explorer) {
          explorer.observe(cell);
          rival.seenAt[cell] = time;
          if (spec.kind === "explorer" && degree(maze.open[cell]) >= 3) this.hesitate = spec.pause;
        }
      },
    );
    if (walker.cell === maze.goal) rival.arrived = walker.times[walker.times.length - 1];
  }

  /** 문이 열리고 닫히는 박자는 상대의 걸음과 같아서 반올림하면 정확하다. */
  private sliding(cell: number, facing: Direction, time: number) {
    return this.world !== null && slides(this.world, cell, facing, this.rival.keys, Math.round(time / this.beatTime));
  }

  private finish(won: boolean) {
    const { player, rival } = this;
    this.phase = won ? "won" : "lost";
    const time = won ? player.times[player.times.length - 1] : this.time;
    // 이겼다면 상대가 언제 도착했을지 같은 규칙으로 끝까지 돌려 본다. 화면의 상대는 그 자리에 둔다.
    if (won) {
      const { cell, next, t, facing, moved } = rival.walker;
      const at = rival.walker.trail.length;
      const { thinking, walking } = rival;
      let clock = this.time;
      while (this.level.rival && rival.arrived < 0 && clock < 900) {
        this.moveRival(clock);
        clock += TICK;
      }
      this.report = this.summary(true, time);
      Object.assign(rival.walker, { cell, next, t, facing, moved });
      this.finalTrail = { trail: rival.walker.trail.slice(), times: rival.walker.times.slice() };
      rival.walker.trail.length = rival.walker.times.length = at;
      Object.assign(rival, { thinking, walking });
    } else this.report = this.summary(false, time);
    this.finalTrail ??= { trail: rival.walker.trail.slice(), times: rival.walker.times.slice() };
    this.emit(won ? "win" : "lose");
  }
  private summary(won: boolean, time: number): Report {
    const { player, rival, shortest } = this;
    let remaining = 0;
    if (!won) remaining = this.cellsLeft(player.next >= 0 ? player.next : player.cell, this.keys, this.beat);
    return {
      won,
      time,
      moved: player.moved,
      shortest,
      efficiency: won ? shortest / player.moved : 0,
      waste: won ? player.moved - shortest : 0,
      deadEnds: this.deadEnds,
      rivalTime: rival.arrived,
      rivalMoved: rival.walker.moved,
      rivalThinking: rival.thinking,
      remaining,
    };
  }
}
