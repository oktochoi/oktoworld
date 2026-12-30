import { dx, dy, type Direction, type Maze } from "@/engines/maze/maze";
import { PERIOD } from "@/engines/maze/world";
import { Arena, BEAT, TICK, type ArenaEvent, type Report } from "./arena";
import { build, duelLevel, type Difficulty, type Level, type Vision } from "./levels";
import { ALGORITHM, EXIT, PLAYER, RIVAL, STRATEGY, type Look, type Rgb } from "./palette";
import { measure } from "./race";
import { Stage, type Actor, type Camera, type Path, type Scene, type Token } from "./draw/stage";
import type { createMazeSound } from "./sound";
import { Survival, type SurvivalEvent } from "./survival";
import type { Steering } from "./steering";
import { place, type Walker } from "./walker";

export type Setup =
  | { mode: "duel"; level: number; vision: Vision; difficulty: Difficulty; seed: number }
  | { mode: "solo"; level: Level; maze?: Maze; seed: number }
  | { mode: "survival"; seed: number };

export interface RivalInfo {
  name: string;
  trait: string;
  look: Look;
  color: Rgb;
}
export const rivalInfo = ({ rival }: Level): RivalInfo | null => (!rival ? null : rival.kind === "planner" ? { ...ALGORITHM[rival.algorithm] } : { ...STRATEGY[rival.strategy] });

/** 화면의 글자. 초당 열 번쯤 바뀐다. */
export interface Hud {
  time: number;
  count: number;
  moved: number;
  /** 상대가 하는 일. */
  rival: { state: "thinking" | "walking" | "waiting"; examined: number; moved: number; progress: number } | null;
  survival: { stage: number; lives: number; cores: number; needed: number; blocks: number; score: number; eye: number; bolt: number; threat: number; chased: boolean } | null;
}
export type PlayPhase = "count" | "run" | "paused" | "replay" | "over";
export interface PlayView {
  phase: PlayPhase;
  setup: Setup;
  level: Level | null;
  rival: RivalInfo | null;
  report: Report | null;
  /** 상대의 탐색을 연출 없이 돌렸을 때 걸린 시간(ms). */
  measured: number;
  survival: { stage: number; score: number; time: number } | null;
}

const ANGLE: Record<Direction, number> = { 1: -Math.PI / 2, 2: 0, 4: Math.PI / 2, 8: Math.PI };
/** 결과를 보여 주기 전에 두 발자국을 다시 보여 주는 시간(초). */
const REPLAY = 2.6;

interface Body {
  heading: number;
  speed: number;
}

export function createPlaySession(canvas: HTMLCanvasElement, { sound, onView, onHud, onEnd, calm }: { sound: ReturnType<typeof createMazeSound>; onView: (view: PlayView) => void; onHud: (hud: Hud) => void; onEnd: (view: PlayView) => void; calm: boolean }) {
  const stage = new Stage(canvas);
  stage.calm = calm;
  let setup: Setup | null = null;
  let arena: Arena | null = null;
  let survival: Survival | null = null;
  let phase: PlayPhase = "count";
  let view: PlayView | null = null;
  let frame = 0;
  let last = 0;
  let left = 0;
  let clock = 0;
  let hudAt = 0;
  let replay = 0;
  let visible = true;
  let placed = false;
  const bodies = new Map<string, Body>();
  /** 추격자마다 마지막으로 본 자리와 그때의 시각. */
  const glimpses = new Map<number, { x: number; y: number; time: number }>();

  const steering = (): Steering | null => (arena ?? survival)?.steering ?? null;
  const maze = () => (arena ?? survival)!.maze;
  const publish = (next: PlayPhase = phase) => {
    phase = next;
    if (!setup) return;
    view = {
      phase,
      setup,
      level: arena?.level ?? null,
      rival: arena ? rivalInfo(arena.level) : null,
      report: arena?.report ?? null,
      measured: view?.measured ?? 0,
      survival: survival && { stage: survival.stage, score: survival.score, time: survival.time },
    };
    onView(view);
  };

  const event = (name: ArenaEvent | SurvivalEvent) => {
    if (!showcase) sound.emit(name);
    const walker = (arena ?? survival)?.player;
    if (!walker) return;
    const at = place(walker, maze());
    if (name === "warp") {
      stage.burst(at.x, at.y, [196, 140, 255], 26, 3.6);
      // 멀리 옮겨 갔으니 화면도 바로 따라간다.
      stage.bump(0.35);
    } else if (name === "key") stage.burst(at.x, at.y, [255, 190, 84], 22, 3.2);
    else if (name === "step") {
      const { facing } = walker;
      stage.burst(at.x - dx(facing) * 0.25, at.y - dy(facing) * 0.25, PLAYER, 1, 0.6);
    } else if (name === "deadend") stage.bump(0.45);
    else if (name === "core" || name === "item") stage.burst(at.x, at.y, name === "core" ? PLAYER : [120, 214, 255], 18, 3.4);
    else if (name === "open") {
      stage.burst(at.x, at.y, PLAYER, 18, 3.4);
      const m = maze();
      stage.burst((m.goal % m.width) + 0.5, Math.floor(m.goal / m.width) + 0.5, EXIT, 40, 4);
    } else if (name === "block") stage.burst(at.x, at.y, [255, 148, 77], 16, 2.6);
    else if (name === "spotted") stage.bump(0.7);
    else if (name === "caught") {
      stage.bump(1.3);
      stage.burst(at.x, at.y, RIVAL, 46, 5);
      if (!showcase) navigator.vibrate?.([70, 40, 90]);
    } else if (name === "clear") {
      placed = false;
      bodies.clear();
      glimpses.clear();
      publish("count");
    } else if (name === "win") {
      stage.burst(at.x, at.y, EXIT, 60, 5.5);
      stage.burst(at.x, at.y, PLAYER, 40, 4);
      stage.bump(0.6);
      if (!showcase) navigator.vibrate?.(60);
    } else if (name === "lose") {
      stage.bump(1);
      stage.burst(at.x, at.y, [120, 128, 156], 26, 2.6);
      if (!showcase) navigator.vibrate?.([50, 40, 50]);
    } else if (name === "go") publish("run");
  };

  /** 자리와 방향을 부드럽게 이어 캐릭터로 바꾼다. */
  const actor = (id: string, walker: Walker, look: Look, color: Rgb, light: number, dt: number, extra: Partial<Actor> = {}): Actor => {
    const at = place(walker, maze());
    const body = bodies.get(id) ?? { heading: ANGLE[walker.facing], speed: 0 };
    bodies.set(id, body);
    const turn = ((ANGLE[walker.facing] - body.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    body.heading += turn * (1 - Math.exp(-dt * 20));
    body.speed += ((walker.next >= 0 ? 1 : 0) - body.speed) * (1 - Math.exp(-dt * 12));
    return { id, look, color, x: at.x, y: at.y, heading: body.heading, speed: body.speed, stride: walker.t, light, ...extra };
  };

  const aim = (dt: number) => {
    const m = maze();
    const whole = stage.fit(m, phase === "over" ? inset : undefined);
    const small = Math.min(stage.width, stage.height);
    const limited = Boolean(survival) || arena?.level.vision === "limited";
    // 한눈에 들어오는 미로는 통째로 보여 준다. 세는 동안과 다시 볼 때도 그렇다.
    const overview = !limited && (whole.scale >= 20 || phase === "count" || (phase === "paused" && arena?.phase === "count"));
    let goal: Camera = whole;
    if (phase !== "replay" && phase !== "over" && !overview) {
      const walker = (arena ?? survival)!.player;
      const at = place(walker, m);
      const scale = Math.min(limited ? 72 : 60, Math.max(limited ? 38 : 34, small / (limited ? 9.5 : 11.5)));
      const ahead = walker.next >= 0 ? 0.9 : 0;
      const hold = (value: number, size: number, view: number) => {
        // 주변만 보일 때는 늘 나를 가운데에 둔다. 가장자리에 붙으면 미로의 끝을 알려 주는 셈이다.
        if (limited) return value;
        const half = view / 2 / scale;
        return size + 1.6 < half * 2 ? size / 2 : Math.min(size - half + 0.8, Math.max(half - 0.8, value));
      };
      goal = { scale, x: hold(at.x + dx(walker.facing) * ahead, m.width, stage.width), y: hold(at.y + dy(walker.facing) * ahead, m.height, stage.height) };
    }
    const { camera } = stage;
    const k = placed ? 1 - Math.exp(-dt * (overview || phase === "replay" ? 4.5 : 6.5)) : 1;
    camera.x += (goal.x - camera.x) * k;
    camera.y += (goal.y - camera.y) * k;
    camera.scale += (goal.scale - camera.scale) * k;
    placed = true;
    return camera.scale < whole.scale * 1.15;
  };

  const compose = (dt: number, whole: boolean): Scene => {
    const m = maze();
    if (survival) {
      const chased = survival.hunters.some(({ mood }) => mood === "chase");
      const threat = survival.phase === "run" ? survival.threat() : 99;
      if (phase === "run") sound.danger(threat, dt);
      const blink = survival.time < survival.safe && survival.phase === "run" && Math.sin(clock * 30) > 0.3;
      const at = (cell: number) => ({ x: (cell % m.width) + 0.5, y: Math.floor(cell / m.width) + 0.5 });
      const traces: Token[] = [];
      survival.hunters.forEach((hunter, i) => {
        if (survival!.visible(hunter)) glimpses.set(i, { ...place(hunter.walker, m), time: survival!.time });
        else {
          const seen = glimpses.get(i);
          const left = seen ? 1 - (survival!.time - seen.time) / 9 : 0;
          if (seen && left > 0) traces.push({ x: seen.x, y: seen.y, kind: "trace", left });
        }
      });
      return {
        maze: m,
        known: survival.known,
        seenAt: null,
        tint: RIVAL,
        now: clock,
        goal: true,
        goalClosed: !survival.open,
        minimap: true,
        danger: Math.max(0, 1 - threat / 9) * (chased ? 1 : 0.55),
        tokens: [...survival.items.map(({ cell, kind }) => ({ ...at(cell), kind })), ...survival.barriers.map(({ cell, until }) => ({ ...at(cell), kind: "wall" as const, left: (until - survival!.time) / 6 })), ...(phase === "over" ? [] : traces)],
        actors: [
          ...survival.hunters.map((hunter, i) => actor(`h${i}`, hunter.walker, "hunter", RIVAL, 3, dt, { hidden: phase !== "over" && !survival!.visible(hunter) })),
          actor("me", survival.player, "player", PLAYER, survival.range, dt, { hidden: blink, mood: survival.phase === "over" ? "sad" : undefined }),
        ],
      };
    }
    const { player, rival, level, known, finalTrail, report } = arena!;
    const info = rivalInfo(level);
    const paths: Path[] = [];
    const ended = phase === "replay" || phase === "over";
    if (ended && report && finalTrail) {
      // 두 발자국을 같은 시간 축으로 다시 보여 준다.
      const until = Math.min(1, replay / (REPLAY - 0.5)) * report.time;
      const upto = (times: number[]) => {
        let i = 0;
        while (i + 1 < times.length && times[i + 1] <= until) i++;
        return i + (i + 1 < times.length ? Math.min(1, (until - times[i]) / (times[i + 1] - times[i])) : 0);
      };
      if (info) paths.push({ points: finalTrail.trail, color: info.color, until: upto(finalTrail.times), shift: 0.13 });
      paths.push({ points: player.trail, color: PLAYER, until: upto(player.times), shift: info ? -0.13 : 0 });
    }
    const thinking = rival.search && !rival.search.done && phase !== "count";
    const actors = [actor("me", player, "player", PLAYER, known ? level.range + 0.6 : 3.4, dt, { mood: report ? (report.won ? "happy" : "sad") : undefined })];
    if (info) actors.unshift(actor("ai", rival.walker, info.look, info.color, 2.6, dt, { mood: report ? (report.won ? "sad" : "happy") : thinking ? "think" : undefined, pointer: !known, hidden: Boolean(known && !ended && !known[rival.walker.cell]) }));
    // 겹쳐 서 있으면 둘 다 보이게 살짝 벌린다.
    if (actors.length === 2 && Math.hypot(actors[0].x - actors[1].x, actors[0].y - actors[1].y) < 0.3) {
      actors[0].x += 0.14;
      actors[0].y += 0.1;
      actors[1].x -= 0.12;
      actors[1].y -= 0.06;
    }
    return {
      maze: m,
      known: ended ? null : known,
      seenAt: rival.search ? rival.seenAt : ended && info ? rival.seenAt : null,
      tint: info?.color ?? RIVAL,
      now: ended ? arena!.time + 1 + clock - overAt : clockOf(),
      actors,
      paths,
      goal: true,
      gear: gearNow(),
      minimap: !whole && !ended,
    };
  };
  let overAt = 0;
  const gearNow = (): Scene["gear"] => {
    if (!arena?.world) return undefined;
    const half = (arena.beatTime * PERIOD) / 2;
    const into = arena.time % half;
    const opening = Math.floor(arena.time / half) % 2 === 0;
    // 여닫히는 움직임은 그림일 뿐이고 규칙은 박자가 바뀌는 순간에 바뀐다.
    const swing = Math.min(1, into / 0.12);
    return { kinds: arena.world.gear, keys: arena.keys, gate: { open: opening ? (arena.time < half ? 1 : swing) : 1 - swing, left: 1 - into / half } };
  };
  /** 결과 판이 가리는 폭. 다시 보기를 그만큼 비켜 그린다. */
  let inset = { top: 0, right: 0, bottom: 0, left: 0 };
  /** 시작 화면 뒤에서 혼자 도는 판. 소리를 내지 않고 끝나면 다시 시작한다. */
  let showcase = false;
  /** 탐색의 잔상은 판의 시계로 재지만, 포털과 눈 깜빡임은 멈춰 있어도 흐른다. 세는 동안에는 화면 시계를 쓴다. */
  const clockOf = () => (arena && arena.time > 0 ? arena.time : clock);

  const hud = () => {
    if (survival) {
      const { stage: number, lives, cores, needed, blocks, score, until, time, hunters } = survival;
      onHud({
        time,
        count: survival.phase === "count" ? Math.ceil(survival.countdown / BEAT) : 0,
        moved: survival.player.moved,
        rival: null,
        survival: { stage: number, lives, cores, needed, blocks, score, eye: Math.max(0, until.eye - time), bolt: Math.max(0, until.bolt - time), threat: survival.phase === "run" ? survival.threat() : 0, chased: hunters.some(({ mood }) => mood === "chase") },
      });
    } else if (arena) {
      const { rival, player, time } = arena;
      const { search, explorer, walker } = rival;
      onHud({
        time: arena.report?.time ?? time,
        count: arena.phase === "count" ? Math.ceil(arena.countdown / BEAT) : 0,
        moved: player.moved,
        rival: arena.level.rival
          ? {
              state: arena.phase === "count" ? "waiting" : search && !search.done ? "thinking" : "walking",
              examined: search?.visited ?? explorer?.examined ?? 0,
              moved: walker.moved,
              progress: search?.done && search.path.length > 1 ? walker.moved / (search.path.length - 1) : 0,
            }
          : null,
        survival: null,
      });
    }
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!setup || !visible || !stage.width) return;
    if (phase !== "paused") clock += dt;
    if (phase === "count" || phase === "run") {
      left += dt;
      const game = (arena ?? survival)!;
      while (left >= TICK) {
        left -= TICK;
        game.tick();
      }
      if (arena?.report && phase === "run") {
        overAt = clock;
        replay = 0;
        steering()?.clear();
        if (view) view.measured = arena.level.rival?.kind === "planner" ? measure(arena.maze, { algorithm: arena.level.rival.algorithm, weight: 1 }, "manhattan", arena.level.recipe.seed, 6) : 0;
        publish("replay");
        if (!showcase) onEnd(view!);
      } else if (survival?.phase === "over") {
        sound.quiet();
        publish("over");
        onEnd(view!);
      }
    } else if (phase === "replay") {
      replay += dt;
      if (replay > REPLAY) {
        if (showcase) begin({ mode: "duel", level: 6 + (seedOf++ % 6), vision: "full", difficulty: "normal", seed: seedOf * 7919 }, true);
        else publish("over");
      }
    } else if (phase === "over") replay = Math.min(REPLAY, replay + dt);
    const whole = aim(dt);
    stage.draw(compose(dt, whole), phase === "paused" ? 0 : dt);
    if (now - hudAt > 90) {
      hudAt = now;
      hud();
    }
  };

  const observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!width || !height) return;
    stage.resize(width, height, Math.min(2, devicePixelRatio || 1));
    placed = false;
  });
  observer.observe(canvas);

  let seedOf = Math.floor(Math.random() * 1e6);
  const begin = (next: Setup, quiet = false) => {
    setup = next;
    showcase = quiet;
    arena = null;
    survival = null;
    stage.reset();
    bodies.clear();
    glimpses.clear();
    clock = left = replay = 0;
    placed = false;
    sound.quiet();
    if (next.mode === "survival") survival = new Survival(next.seed, event);
    else {
      const level = next.mode === "duel" ? duelLevel(next.level, next.vision, next.difficulty, next.seed) : next.level;
      arena = new Arena(level, event, next.mode === "solo" && next.maze ? next.maze : build(level.recipe));
    }
    view = null;
    publish("count");
    hud();
  };

  last = performance.now();
  frame = requestAnimationFrame(tick);
  return {
    begin,
    showcase: () => begin({ mode: "duel", level: 6 + (seedOf++ % 6), vision: "full", difficulty: "normal", seed: seedOf * 7919 }, true),
    retry() {
      if (setup) begin(setup);
    },
    setInset(next: typeof inset) {
      inset = next;
    },
    press: (direction: Direction) => steering()?.press(direction, (arena ?? survival)!.time),
    release: (direction: Direction) => steering()?.release(direction),
    swipe: (direction: Direction) => steering()?.swipe(direction),
    letGo: () => steering()?.clear(),
    drop: () => survival?.drop() ?? false,
    pause(on: boolean) {
      if (on && (phase === "count" || phase === "run")) {
        steering()?.clear();
        sound.quiet();
        publish("paused");
      } else if (!on && phase === "paused") {
        last = performance.now();
        publish((arena ?? survival)!.phase === "count" ? "count" : "run");
      }
    },
    replayAgain() {
      if (phase !== "over" || !arena) return;
      replay = 0;
    },
    setVisible(on: boolean) {
      visible = on;
      last = performance.now();
      if (!on) this.pause(true);
    },
    /** 결과 그림에 쓸 이번 판. */
    get arena() {
      return arena;
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      sound.quiet();
      setup = null;
      arena = null;
      survival = null;
    },
  };
}
export type PlaySession = ReturnType<typeof createPlaySession>;
