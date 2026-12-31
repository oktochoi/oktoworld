import { createMusic } from "../../../engines/audio/music.ts";
import { doodle } from "../../../engines/audio/songs.ts";
import type { Synth } from "../../../engines/audio/synth.ts";
import { director, REFILL, TANK } from "../../../engines/ink/chaos.ts";
import { addMass, gap, type P } from "../../../engines/ink/geometry.ts";
import { STAR_HINT, type Level } from "../../../engines/ink/level.ts";
import { INKS, THICK, type InkId } from "../../../engines/ink/materials.ts";
import { decode, encode } from "../../../engines/ink/replay.ts";
import { Sim, STEP, type Event } from "../../../engines/ink/sim.ts";
import { costOf, massOfStroke, Pen, SHORTEST, type Stroke } from "../../../engines/ink/stroke.ts";
import { Mind, type Glance, type Scene } from "./mind.ts";
import { creative, excuse, GOODS, read, settle, sketch, write, type Good, type Saved, type Settings } from "./records.ts";
import type { Mood } from "./scene/octo.ts";
import { card } from "./scene/card.ts";
import { createView, type Look, type Shot } from "./scene/view.ts";
import { WEARS } from "./scene/wear.ts";
import { createSound } from "./sound.ts";
import { solved, story, type Task } from "./tasks.ts";

export type Phase = "menu" | "draw" | "run" | "result" | "pause" | "replay" | "edit";
export interface Board {
  strokes: number;
  undo: boolean;
  redo: boolean;
}
export interface Result {
  task: Task;
  won: boolean;
  stars: number;
  special: boolean;
  ink: number;
  strokes: number;
  seconds: number;
  why: string;
  say: string;
  coins: number;
  fresh: string[];
  better: boolean;
  code: string;
  score: ReturnType<typeof creative>;
  /** 문덕이 화면의 오른쪽에 있는가. 낮은 화면에서 결과가 문덕을 가리지 않게 한다. */
  right: boolean;
}
export interface HintNote {
  step: number;
  text: string;
}
export interface Gauge {
  left: number;
  full: number;
  /** 별 하나를 더 받을 수 있는 남은 잉크. */
  par: number;
  ink: InkId;
  /** 버틴 정도 0~1. 버티는 판이 아니면 -1. */
  time: number;
  seconds: number;
  wave: string;
  octo: { x: number; y: number };
  live: boolean;
}
export interface Handlers {
  onPhase(phase: Phase): void;
  onTask(task: Task): void;
  onBoard(board: Board): void;
  onGauge(gauge: Gauge): void;
  onResult(result: Result): void;
  onSaved(saved: Saved): void;
  onHint(hint: HintNote | null): void;
  onToast(text: string): void;
  onReplay(state: { recording: boolean; file: Blob | null }): void;
  onEdit(at: { x: number; y: number; down: boolean; up: boolean }): void;
}
export interface Edges {
  top: number;
  bottom: number;
  left: number;
  right: number;
}
export const lookOf = (s: Pick<Saved, "skin" | "wear" | "tint" | "pencil" | "trail">): Look => {
  const value = (id: string) => GOODS.find((g) => g.id === id);
  return { skin: s.skin, wear: WEARS.filter((w) => s.wear.includes(w.id)), tint: (value(s.tint) as Good | undefined)?.value, pencil: s.pencil.replace("p-", ""), trail: s.trail.replace("tr-", "") as Look["trail"] };
};
/** 되감아 볼 때 획을 긋는 빠르기(m/s). */
const HAND = 6.5;
/** 그리는 동안 세상이 흐르는 빠르기. */
const SLOW = 0.28;
/** 가장 먼저 다가올 위험이 있는 곳. 첫 번째 힌트에서 문덕이 바라본다. */
function danger(level: Level): Glance {
  const o = level.octos[0];
  const order = ["rock", "cannon", "cloud", "bell", "button", "thorn", "ball", "wind", "nest", "star"];
  const found = level.items.filter((i) => order.includes(i.t)).sort((a, b) => order.indexOf(a.t) - order.indexOf(b.t))[0] as { x: number; y: number } | undefined;
  return found ? { x: found.x, y: found.y } : { x: o.x, y: o.y + 3 };
}
interface Film {
  task: Pick<Task, "level" | "seed" | "mode">;
  strokes: readonly Stroke[];
  sim: Sim;
  /** 지금 긋는 획과 그은 길이. */
  at: number;
  drawn: number;
  after: number;
}

export function createSession(canvas: HTMLCanvasElement, on: Handlers, synth: Synth) {
  const view = createView(canvas);
  const sound = createSound(synth);
  const music = createMusic(synth, doodle(Math.random));
  let saved = read();
  let look = lookOf(saved);
  let calm = false;
  let phase: Phase = "menu";
  let before: Phase = "draw";
  let task: Task = story("01");
  let sim = new Sim(task.level);
  let minds: Mind[] = [];
  let drafts: Stroke[] = [];
  let past: Stroke[][] = [];
  let future: Stroke[][] = [];
  let cores: P[] = [];
  let ink: InkId = "normal";
  let pen: Pen | null = null;
  let hand: { id: number; kind: string } | null = null;
  let hover: { p: P; at: number } | null = null;
  let hint = 0;
  let fails = 0;
  let acc = 0;
  let clock = 0;
  let ended = 0;
  let given = false;
  let tank = TANK;
  let storm: ReturnType<typeof director> | null = null;
  let film: Film | null = null;
  let tape: { stop(): void } | null = null;
  let keep = false;
  let frame = 0;
  let last = 0;
  let gone = false;
  let size = { w: 1, h: 1 };
  let edges: Edges = { top: 0, bottom: 0, left: 0, right: 0 };
  /** 자리가 바뀔 때 화면이 튀지 않게 잇는다. */
  let glide: { from: Edges; to: Edges; t: number } | null = null;
  let ratio = 2;
  let slow = { sum: 0, n: 0 };
  let select: Shot["select"] = null;
  let demo = 0;
  let poke = 0;
  /** 남이 보낸 그림을 보는 중이다. 다 보면 그 판을 시작한다. */
  let guest = false;
  /** 글쇠로 그릴 때의 연필 자리. */
  let cursor: P = [5, 6];

  const go = (next: Phase) => {
    phase = next;
    canvas.style.touchAction = next === "draw" || next === "run" || next === "edit" ? "none" : "";
    on.onPhase(next);
  };
  const live = () => !!task.level.live;
  const spent = () => (phase === "run" || phase === "pause" ? sim.cost : drafts.reduce((s, k) => s + costOf(k), 0));
  const left = () => (task.mode === "chaos" ? tank : Math.max(0, task.level.ink - spent()));
  const count = () => (phase === "run" ? sim.strokes.length : drafts.length);
  const board = () => on.onBoard({ strokes: count(), undo: past.length > 0, redo: future.length > 0 });
  const sync = () => {
    // 이어진 그림은 한 몸이 되므로 무게중심도 함께 센다.
    const groups: Stroke[][] = [];
    for (const s of drafts) {
      const touching = groups.filter((g) => g.some((o) => o.points.some((p, i) => i && s.points.some((q, j) => j && gap(o.points[i - 1], p, s.points[j - 1], q) < THICK))));
      for (const g of touching) groups.splice(groups.indexOf(g), 1);
      groups.push([...touching.flat(), s]);
    }
    cores = groups.map((g) => addMass(g.map(massOfStroke))).map((m): P => [m.x, m.y]);
    board();
  };
  const fit = () => view.resize(size.w, size.h, ratio, edges.top, edges.bottom, edges.left, edges.right);
  const stage = (level: Level, strokes: readonly Stroke[] = []) => {
    sim = new Sim(level, strokes);
    if (minds.length !== sim.octos.length) minds = sim.octos.map(() => new Mind());
    acc = 0;
  };

  // ── 판의 흐름 ──
  /** 그림을 남기고 처음으로 돌린다. 진 까닭을 보고 바로 고칠 수 있다. */
  const draw = (kept: readonly Stroke[] = []) => {
    film = null;
    drafts = kept.filter((s) => !s.tick && task.level.inks.includes(s.ink));
    past = [];
    future = [];
    pen = null;
    hand = null;
    hint = 0;
    ended = 0;
    given = false;
    tank = TANK;
    storm = null;
    view.setLevel(task.level);
    stage(task.level);
    for (const m of minds) m.arrive();
    music.mood(1, 0.2);
    music.muffle(false);
    go("draw");
    on.onHint(null);
    if (!task.level.inks.includes(ink)) ink = task.level.inks[0];
    sync();
    sound.coo("hi");
  };
  const start = (next: Task) => {
    if (next.level.id !== task.level.id || next.mode !== task.mode) fails = 0;
    task = next;
    ink = next.level.inks.includes("normal") && next.level.inks.length > 1 && next.solution[0] ? "normal" : next.level.inks[0];
    on.onTask(next);
    draw();
  };
  const run = () => {
    if (phase !== "draw") return;
    lift(false);
    stage(task.level, drafts);
    if (task.mode === "chaos") {
      tank = Math.max(0, TANK - drafts.reduce((s, k) => s + costOf(k), 0));
      storm = director(task.seed);
      sim.director = storm.act;
    }
    for (const s of drafts) solid(s);
    past = [];
    future = [];
    on.onHint(null);
    hint = 0;
    music.mood(task.no === "15" || task.no === "D3" || task.mode === "chaos" ? 3 : 2, 0.4);
    sound.go();
    go("run");
    board();
  };
  /** 그림이 물체로 바뀌는 순간. 선을 따라 빛이 번진다. */
  const solid = (s: Stroke) => {
    s.points.forEach((p, i) => i % 2 || view.fx.add("spark", p[0], p[1], { size: 0.13, life: 0.45, color: "#FFF6C8", vy: 0.7 }));
    const mid = s.points[s.points.length >> 1];
    view.fx.add("ring", mid[0], mid[1], { size: 0.55, life: 0.4, color: "#FFFFFF" });
  };
  const finish = () => {
    given = true;
    const won = task.mode === "chaos" ? false : sim.status === "won";
    const seconds = sim.end * STEP;
    const cost = sim.cost;
    const code = encode(sim.strokes.slice(0, 60));
    const f = { mode: task.mode, id: task.level.id, won, stars: sim.stars, ink: cost, budget: task.level.ink, strokes: sim.strokes, code, seconds, day: task.day, depth: task.depth, sim };
    const done = sim.cause === "broken" ? { saved, fresh: [], coins: 0, better: false } : settle(read(), f);
    saved = write(done.saved);
    on.onSaved(saved);
    const { why, say } = won ? { why: "", say: "" } : excuse(sim, fails);
    if (!won) fails++;
    on.onResult({ task, won, stars: sim.stars, special: sim.special(), ink: cost, strokes: sim.strokes.length, seconds, why, say, coins: done.coins, fresh: done.fresh, better: done.better, code, score: creative(task.level, f), right: sim.octos[0].thing.body.getPosition().x > 5 });
    music.muffle(!won);
    music.mood(won ? 1 : 0, 0);
    go("result");
  };

  // ── 사건을 눈과 귀로 ──
  const show = (events: readonly Event[], quiet = false) => {
    if (!quiet) sound.hear(events);
    const { fx } = view;
    for (const e of events) {
      const { x, y } = e;
      switch (e.k) {
        case "hit":
          if (e.a === "drop" || e.b === "drop") break;
          if (e.n > 2) fx.burst("dust", x, y, Math.min(8, e.n * 1.2), 1.4, { size: 0.12, life: 0.45, color: "#FFF4DC" }, 0.3);
          if (e.ink === "steel" && e.n > 2) fx.burst("spark", x, y, 5, 3.4, { size: 0.09, life: 0.3, color: "#FFE27A", fall: 6 });
          if ((e.a === "rock" || e.b === "rock") && e.n > 4) view.shake(Math.min(0.14, e.n * 0.013));
          break;
        case "bounce":
          for (const t of sim.things) if (t.strokes.some((s) => s.ink === "rubber")) view.bulge(t.id, Math.min(1, e.n / 7));
          fx.add("ring", x, y, { size: 0.32, life: 0.35, color: "#FF8C92" });
          break;
        case "splash":
          fx.burst("water", x, y, 4, 1.7, { size: 0.06, life: 0.36, color: "#7CC8F5", fall: 9 }, 1.1);
          break;
        case "break":
          fx.burst("shard", x, y, 3, 2.6, { size: 0.1, life: 0.6, color: e.ink === "glass" ? "#D9F6FF" : "#59627C", fall: 9 }, 1);
          break;
        case "star":
        case "gem":
          fx.burst("star", x, y, 12, 3.2, { size: 0.15, life: 0.8, color: e.k === "star" ? "#FFCA45" : "#FFD6EC" }, 0.6);
          fx.add("ring", x, y, { size: 0.6, life: 0.5, color: "#FFF3B8" });
          break;
        case "ring":
          for (const s of [0.5, 0.85]) fx.add("ring", x, y, { size: s, life: 0.5 + s * 0.3, color: "#FFE79A" });
          break;
        case "press":
        case "open":
          fx.burst("dust", x, y, 8, 1.4, { size: 0.14, life: 0.5, color: "#FFF4DC" }, 0.6);
          break;
        case "warn":
          view.warn(x);
          break;
        case "bolt":
          view.strike(x, y);
          view.shake(0.18);
          fx.burst("spark", x, y, 14, 4.5, { size: 0.14, life: 0.45, color: "#FFF6A8", fall: 5 }, 1.4);
          break;
        case "fire":
          view.kick(x, y);
          view.shake(0.08);
          fx.burst("smoke", x, y, 9, 1.8, { size: 0.24, life: 0.7, color: "#FFFFFF" }, 0.3);
          break;
        case "sink":
          fx.burst("water", x, y, e.n > 1 ? 20 : 10, 3, { size: 0.1, life: 0.7, color: "#9AD9FF", fall: 9 }, 3);
          fx.add("ring", x, y, { size: 0.6, life: 0.6, color: "#E6F7FF" });
          break;
        case "tie":
          fx.add("ring", x, y, { size: 0.36, life: 0.4, color: "#FFCA45" });
          fx.burst("star", x, y, 5, 1.8, { size: 0.1, life: 0.5, color: "#FFCA45" });
          break;
        case "hop":
          fx.burst("dust", x, y - 0.4, 4, 0.9, { size: 0.1, life: 0.35, color: "#FFF4DC" });
          break;
        case "win":
          for (const o of sim.octos) {
            const p = o.thing.body.getPosition();
            for (const color of ["#FF8C92", "#FFCA45", "#55B9E8", "#A7DB6A", "#2946E8"]) fx.burst("ribbon", p.x, p.y + 0.6, 9, 4.6, { size: 0.17, life: 1.7, color, fall: 3.6 }, 4.4);
            fx.burst("star", p.x, p.y + 0.6, 8, 3, { size: 0.16, life: 1, color: "#FFE27A" }, 2);
          }
          if (!quiet) {
            sound.win();
            sound.coo("joy");
          }
          break;
        case "lose":
          fx.add("ring", x, y, { size: 0.8, life: 0.55, color: "#EF5366" });
          fx.burst("star", x, y + 0.3, 6, 2.2, { size: 0.12, life: 0.7, color: "#FFE27A" }, 1);
          view.shake(0.1);
          if (!quiet) {
            sound.lose();
            sound.coo("sad");
          }
          break;
      }
    }
  };

  // ── 손 ──
  const place = (e: PointerEvent): P => {
    const box = canvas.getBoundingClientRect();
    return view.toWorld(e.clientX - box.left, e.clientY - box.top);
  };
  const near = (p: P) => sim.octos.findIndex((o) => Math.hypot(o.thing.body.getPosition().x - p[0], o.thing.body.getPosition().y - p[1]) < 0.75);
  const tickle = (i: number) => {
    const moods: Mood[] = ["love", "smile", "wow", "deadpan", "love", "panic"];
    minds[i]?.react(moods[poke++ % moods.length]);
    sound.coo(poke % 4 === 0 ? "oh" : "hi");
    const o = sim.octos[i].thing.body.getPosition();
    view.fx.burst("heart", o.x, o.y + 0.8, 4, 0.9, { size: 0.11, life: 0.9, color: "#FF8C92" }, 1);
  };
  const add = (stroke: Stroke) => {
    if (phase === "run") {
      sim.draw(stroke);
      if (task.mode === "chaos") tank = Math.max(0, tank - costOf(stroke));
      solid(stroke);
      show(sim.events);
      sim.events = [];
      board();
    } else {
      past.push(drafts);
      future = [];
      drafts = [...drafts, stroke];
      sync();
    }
    if (task.mode === "make") return;
    const s = sketch(read(), stroke);
    if (!s.shape) return;
    const mid = addMass([massOfStroke(stroke)]);
    view.fx.burst(s.shape === "heart" ? "heart" : "star", mid.x, mid.y, 14, 2.4, { size: 0.16, life: 1.1, color: s.shape === "heart" ? "#FF8C92" : "#FFCA45" }, 0.8);
    minds[0]?.react(s.shape === "heart" ? "love" : "wow", 2);
    const paper = s.saved.owned.includes("paper") && !saved.owned.includes("paper");
    if (s.fresh.length || paper) {
      saved = write(s.saved);
      on.onSaved(saved);
      sound.buy();
      on.onToast(paper ? "숨은 도화지 색을 찾았어요. 꾸미기에서 입혀 보세요" : { circle: "원에 아주 가까운 그림이에요", heart: "하트를 그렸어요", star: "별을 한 번에 그렸어요" }[s.shape]);
    }
  };
  function lift(ok: boolean) {
    if (!pen) return;
    const made = ok ? pen.finish(phase === "run" ? sim.tick : 0) : null;
    if (made) add(made);
    else if (ok && pen.points.length > 1) on.onToast("선이 너무 짧아요. 조금 더 길게 그어 주세요");
    pen = null;
    hand = null;
  }
  const down = (e: PointerEvent) => {
    if (e.button || gone) return;
    synth.unlock();
    music.play();
    // 잉크 단추에 남은 초점을 거둬 온다. 그래야 그린 뒤의 스페이스가 시작이 된다.
    canvas.closest<HTMLElement>("[tabindex]")?.focus({ preventScroll: true });
    const p = place(e);
    if (phase === "edit") {
      hand = { id: e.pointerId, kind: e.pointerType };
      canvas.setPointerCapture(e.pointerId);
      return on.onEdit({ x: p[0], y: p[1], down: true, up: false });
    }
    // 펜으로 그리는 동안 화면에 닿은 손바닥은 무시한다.
    if (hand) return;
    const touched = near(p);
    if (touched >= 0 && phase !== "replay" && phase !== "pause") {
      tickle(touched);
      return;
    }
    if (phase !== "draw" && !(phase === "run" && live() && sim.status === "run")) return;
    e.preventDefault();
    if (count() >= task.level.strokes) return on.onToast(`${task.level.strokes}획까지 그릴 수 있어요. 되돌리거나 지우고 다시 그려 보세요`);
    const budget = left();
    if (budget <= SHORTEST * INKS[ink].cost) {
      sound.dry();
      return on.onToast("잉크가 모자라요. 다른 획을 지우면 돌아와요");
    }
    pen = new Pen(ink, budget, sim.free);
    pen.add(p);
    if (pen.blocked) sound.blocked();
    else {
      sound.touch();
      view.fx.burst("ink", p[0], p[1], 3, 0.8, { size: 0.05, life: 0.3, color: "#59627C" });
    }
    hand = { id: e.pointerId, kind: e.pointerType };
    hover = { p, at: clock };
    canvas.setPointerCapture(e.pointerId);
  };
  let moved = { length: 0, at: 0 };
  const move = (e: PointerEvent) => {
    const p = place(e);
    if (phase === "edit") return void (hand?.id === e.pointerId && on.onEdit({ x: p[0], y: p[1], down: false, up: false }));
    if (hand && hand.id !== e.pointerId) return;
    hover = { p, at: clock };
    if (!pen || !hand) return;
    // 한 장면에 여러 번 움직인 손도 빠뜨리지 않는다.
    const all = e.getCoalescedEvents?.() ?? [];
    const was = pen.dry;
    const stopped = pen.blocked;
    for (const one of all.length ? all : [e]) pen.add(place(one));
    if (pen.blocked && !stopped) sound.blocked();
    if (pen.dry && !was) {
      sound.dry();
      navigator.vibrate?.(18);
    }
    if (look.trail !== "none" && !calm && pen.points.length) {
      const at = pen.points[pen.points.length - 1];
      view.fx.add(look.trail, at[0], at[1], { size: 0.11, life: 0.55, vy: 0.5, vx: Math.random() - 0.5, color: look.trail === "heart" ? "#FF8C92" : "#FFCA45" });
    }
  };
  const up = (e: PointerEvent) => {
    if (hand?.id !== e.pointerId) return;
    if (phase === "edit") {
      const p = place(e);
      hand = null;
      return on.onEdit({ x: p[0], y: p[1], down: false, up: true });
    }
    lift(true);
  };
  const cancel = (e: PointerEvent) => {
    if (hand?.id !== e.pointerId) return;
    lift(false);
    hand = null;
  };
  const away = () => !hand && (hover = null);
  const events: [string, (e: PointerEvent) => void][] = [["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", cancel], ["pointerleave", away]];
  for (const [name, run] of events) canvas.addEventListener(name as "pointerdown", run);

  // ── 다시 보기 ──
  const roll = (t: Film["task"], strokes: readonly Stroke[]): Film => {
    view.setLevel(t.level);
    stage(t.level);
    for (const m of minds) m.arrive();
    return { task: t, strokes: strokes.map((s) => s), sim, at: 0, drawn: 0, after: 0 };
  };
  /** 획을 하나씩 그은 뒤 물리를 돌린다. 끝난 뒤의 시간을 돌려준다. */
  const play = (dt: number): Shot["pen"] => {
    const f = film!;
    const early = f.strokes.filter((s) => !s.tick);
    if (f.at < early.length) {
      const s = early[f.at];
      f.drawn += dt * HAND;
      let rest = f.drawn;
      const shown: P[] = [s.points[0]];
      for (let i = 1; i < s.points.length; i++) {
        const [a, b] = [s.points[i - 1], s.points[i]];
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const k = Math.min(1, rest / d);
        shown.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
        rest -= d;
        if (rest <= 0) break;
      }
      if (rest > 1.2) {
        f.at++;
        f.drawn = 0;
        if (f.at === early.length) {
          stage(f.task.level, early);
          if (f.task.mode === "chaos") sim.director = director(f.task.seed).act;
          f.sim = sim;
          early.forEach(solid);
        }
      }
      return { ink: s.ink, points: shown, blocked: false, at: shown[shown.length - 1] };
    }
    if (!early.length && !f.at) {
      f.at = 1;
      if (f.task.mode === "chaos") sim.director = director(f.task.seed).act;
    }
    acc = Math.min(acc + dt, 0.1);
    while (acc >= STEP) {
      acc -= STEP;
      for (const s of f.strokes) if (s.tick && s.tick === sim.tick) sim.draw(s);
      show(sim.step(), phase === "menu");
      sim.events = [];
    }
    if (sim.status !== "run") f.after += dt;
    return null;
  };
  const DEMOS = ["01", "06", "02", "11", "05", "08"];
  const nextDemo = () => {
    const t = story(DEMOS[demo++ % DEMOS.length]);
    film = roll(t, solved(t.level)[0]);
  };
  const menu = () => {
    guest = false;
    lift(false);
    tape?.stop();
    keep = false;
    select = null;
    ended = 0;
    demo = 0;
    nextDemo();
    music.mood(0);
    music.muffle(false);
    on.onHint(null);
    go("menu");
  };
  let kept: { task: Task; strokes: Stroke[] } | null = null;
  const replay = (record: boolean, given?: { task: Task; strokes: Stroke[] }) => {
    kept = given ?? { task, strokes: sim.strokes.slice() };
    task = kept.task;
    film = roll(kept.task, kept.strokes);
    music.muffle(false);
    music.mood(1, 0.2);
    go("replay");
    on.onReplay({ recording: record, file: null });
    if (!record || typeof MediaRecorder === "undefined" || !canvas.captureStream) return;
    const type = ["video/mp4;codecs=avc1.42E01E", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
    if (!type) return on.onReplay({ recording: false, file: null });
    const parts: Blob[] = [];
    const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 8e6 });
    recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
    recorder.onstop = () => !gone && keep && on.onReplay({ recording: false, file: new Blob(parts, { type: type.split(";")[0] }) });
    recorder.start(500);
    keep = true;
    tape = { stop: () => recorder.state !== "inactive" && recorder.stop() };
  };
  const endReplay = () => {
    tape?.stop();
    tape = null;
    on.onReplay({ recording: false, file: null });
    film = null;
    if (guest) {
      guest = false;
      return start(task);
    }
    go("result");
  };

  // ── 한 장면 ──
  const hintView = (): Shot["hint"] => {
    if (hint < 3 || phase !== "draw" || !task.solution.length) return null;
    const s = task.solution[Math.min(drafts.length, task.solution.length - 1)];
    const [xs, ys] = [s.points.map((p) => p[0]), s.points.map((p) => p[1])];
    if (hint === 3) {
      const [x, y] = [Math.min(...xs) - 0.35, Math.min(...ys) - 0.35];
      return { area: [x, y, Math.max(...xs) - x + 0.35, Math.max(...ys) - y + 0.35], ink: s.ink };
    }
    // 답을 모두 보여 주지 않고 앞의 6할만 긋는다.
    const total = s.points.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - s.points[i - 1][0], p[1] - s.points[i - 1][1]) : 0), 0);
    let rest = total * 0.6;
    const path: P[] = [s.points[0]];
    for (let i = 1; i < s.points.length && rest > 0; i++) {
      const [a, b] = [s.points[i - 1], s.points[i]];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const k = Math.min(1, rest / d);
      path.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
      rest -= d;
    }
    return { path, ink: s.ink };
  };
  const scene = (): Scene => (phase === "menu" || phase === "replay" || phase === "run" || phase === "result" || phase === "pause" ? (sim.status === "won" ? "won" : sim.status === "lost" ? "lost" : phase === "run" || (film && film.at >= film.strokes.filter((s) => !s.tick).length) ? "run" : "draw") : "draw");
  const adapt = (raw: number) => {
    if (raw > 0.1) return;
    slow.sum += raw;
    if (++slow.n < 90) return;
    const mean = slow.sum / slow.n;
    slow = { sum: 0, n: 0 };
    // 화면이 느리면 물리가 아니라 점의 촘촘함을 줄인다.
    if (mean > 0.024 && ratio > 1) {
      ratio = Math.max(1, ratio - 0.5);
      fit();
    }
  };
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const raw = last ? (now - last) / 1000 : STEP;
    const dt = Math.min(0.1, Math.max(0, raw));
    last = now;
    clock += dt;
    music.tick();
    sound.tick(dt);
    adapt(raw);
    if (glide) {
      glide.t = Math.min(1, glide.t + dt / 0.26);
      const k = 1 - (1 - glide.t) ** 3;
      const mix = (key: keyof Edges) => glide!.from[key] + (glide!.to[key] - glide!.from[key]) * k;
      edges = glide.t < 1 ? { top: mix("top"), bottom: mix("bottom"), left: mix("left"), right: mix("right") } : glide.to;
      if (glide.t >= 1) glide = null;
      fit();
    }
    let shown: Shot["pen"] = null;
    if (phase === "menu" || phase === "replay") {
      if (!film) nextDemo();
      shown = play(dt);
      if (film!.after > (phase === "menu" ? 2 : 1.7)) {
        if (phase === "menu") nextDemo();
        else if (tape) return endReplay();
        else film = roll(kept!.task, kept!.strokes);
      }
    } else if (phase === "run" || (phase === "result" && ended < (sim.status === "won" ? 6 : 3))) {
      if (sim.status !== "run") ended += dt;
      const drawing = pen && live() && phase === "run";
      const pace = drawing ? SLOW : sim.status === "lost" && ended < 0.6 && !calm ? 0.25 : 1;
      // 이긴 뒤 풍선이 문덕을 화면 밖으로 데려가지 않게, 멀어지면 그 자리에서 기뻐한다.
      const stay = sim.status === "won" && sim.octos.some((o) => o.thing.body.getPosition().y > 8.6 && Math.abs(o.thing.body.getLinearVelocity().y) > 0.3);
      acc = stay ? 0 : Math.min(acc + dt * pace, 0.1);
      while (acc >= STEP) {
        acc -= STEP;
        show(sim.step());
        // 자동 검사가 화면 속의 판과 Node에서 돌린 판을 견줄 때 읽는다.
        if (sim.tick === sim.end) canvas.dataset.print = String(sim.print());
        sim.events = [];
      }
      if (task.mode === "chaos" && phase === "run" && sim.status === "run" && !pen) tank = Math.min(TANK, tank + REFILL * dt);
      if (sim.status !== "run") {
        if (pen) lift(false);
        if (!given && ended > (sim.status === "won" ? 1.5 : 1.15)) finish();
      }
    }
    if (pen) {
      const d = pen.length - moved.length;
      moved = { length: pen.length, at: clock };
      if (d > 0) sound.pencil(d / Math.max(dt, 0.008), dt, pen.ink);
    } else moved.length = 0;
    const tip = pen?.points[pen.points.length - 1];
    const at = shown?.at ?? (hover && (hand || clock - hover.at < 1.6) ? hover.p : null);
    const eye = at ? { x: at[0], y: at[1] } : null;
    const nudge = hint > 0 && phase === "draw" ? danger(task.level) : null;
    const now2 = scene();
    const still = phase === "pause";
    minds.forEach((m, i) => m.update(still ? 0 : dt, now2, sim, i, eye, nudge));
    if (tip && hand) hover = { p: hover?.p ?? tip, at: clock };
    const drawn = film ? film.strokes.filter((s) => !s.tick).slice(0, film.at) : [];
    const before2 = film ? film.at < film.strokes.filter((s) => !s.tick).length : phase === "draw";
    view.fx.amount = calm ? 0.35 : 1;
    view.draw({
      sim, alpha: phase === "run" || film ? acc / STEP : 1, dt: still ? 0 : dt, time: clock, minds, look,
      drafts: before2 ? (film ? drawn : drafts) : [],
      pen: shown ?? (!pen && phase === "draw" && hover?.p === cursor ? { ink, points: [], blocked: false, at: cursor } : pen ? { ink: pen.ink, points: pen.points, blocked: pen.blocked, at: pen.blocked ? hover?.p ?? null : (tip ?? null) } : null),
      still: phase === "draw", hint: hintView(), calm, cores: phase === "draw" && !pen ? cores : undefined, select,
    });
    const o = sim.octos[0].thing.body.getPosition();
    const waves = storm?.wave;
    on.onGauge({
      left: Math.max(0, left() - (pen?.cost ?? 0)), full: task.mode === "chaos" ? TANK : task.level.ink, par: task.mode === "chaos" ? -1 : task.level.ink - task.level.par, ink,
      time: task.level.aim === "survive" && task.mode !== "chaos" ? Math.min(1, (sim.tick * STEP) / task.level.time) : -1, seconds: (sim.end || sim.tick) * STEP,
      wave: waves?.notice && sim.tick - waves.notice.tick < 130 ? waves.notice.text : "", octo: view.speech({ x: o.x, y: o.y + 1.15 }), live: live(),
    });
  };

  return {
    view,
    get phase() {
      return phase;
    },
    get task() {
      return task;
    },
    get sim() {
      return sim;
    },
    begin() {
      menu();
      frame = requestAnimationFrame(tick);
    },
    wake() {
      synth.unlock();
      music.play();
    },
    menu,
    start,
    run,
    /** 그린 것을 남기고 다시. */
    retry: () => draw(sim.strokes),
    /** 빈 종이로 다시. */
    fresh: () => draw(),
    undo() {
      if (phase !== "draw" || !past.length) return;
      lift(false);
      future.push(drafts);
      drafts = past.pop()!;
      sound.undo();
      sync();
    },
    redo() {
      if (phase !== "draw" || !future.length) return;
      past.push(drafts);
      drafts = future.pop()!;
      sound.undo();
      sync();
    },
    clear() {
      if (phase !== "draw" || !drafts.length) return;
      past.push(drafts);
      future = [];
      drafts = [];
      sound.undo();
      sync();
    },
    setInk(next: InkId) {
      if (!task.level.inks.includes(next)) return;
      ink = next;
      sound.click();
    },
    /** 글쇠로 연필을 옮긴다. 대고 있으면 그어진다. */
    steer(dx: number, dy: number) {
      if (phase !== "draw" && !(phase === "run" && live())) return;
      cursor = [Math.max(0.1, Math.min(9.9, cursor[0] + dx)), Math.max(0.1, Math.min(10.9, cursor[1] + dy))];
      hover = { p: cursor, at: clock };
      pen?.add(cursor);
    },
    /** 연필을 대거나 뗀다. */
    press() {
      if (pen) return lift(true);
      if ((phase !== "draw" && !(phase === "run" && live())) || count() >= task.level.strokes || left() <= SHORTEST * INKS[ink].cost) return;
      pen = new Pen(ink, left(), sim.free);
      hover = { p: cursor, at: clock };
      if (pen.add(cursor)) sound.touch();
      else {
        pen = null;
        sound.blocked();
        on.onToast("여기에서는 시작할 수 없어요");
      }
    },
    hint() {
      if (phase !== "draw") return;
      const most = task.solution.length ? 4 : 2;
      hint = hint >= most ? 1 : hint + 1;
      if (hint === 2 && !task.level.idea) hint = task.solution.length ? 3 : 1;
      const { solution } = task;
      const name = solution.length ? INKS[solution[Math.min(drafts.length, solution.length - 1)].ink].name : "";
      on.onHint({ step: hint, text: hint === 1 ? STAR_HINT[task.level.aim] : hint === 2 ? task.level.idea : hint === 3 ? `${name}로 노란 자리에 그려 보세요` : "파란 선에서 시작해 나머지를 이어 보세요" });
      minds[0]?.react(hint === 1 ? "spot" : "smile", 1.2);
      sound.click();
    },
    pause() {
      if (phase !== "run") {
        lift(false);
        return;
      }
      if (sim.status !== "run") return;
      lift(false);
      before = phase;
      music.muffle(true);
      go("pause");
    },
    resume() {
      if (phase !== "pause") return;
      music.muffle(false);
      acc = 0;
      go(before);
    },
    replay,
    endReplay,
    /** 도전장에 담긴 남의 그림을 확인하고 보여 준다. */
    watch(t: Task, code: string) {
      const strokes = decode(code, t.level);
      if (!strokes) return false;
      on.onTask(t);
      guest = true;
      replay(false, { task: t, strokes });
      return true;
    },
    edit(level: Level | null, ring: Shot["select"] = null, whole = false) {
      if (!level) return;
      select = ring;
      if (phase !== "edit") {
        film = null;
        drafts = [];
        whole = true;
        music.mood(1, 0);
        music.muffle(false);
        go("edit");
      }
      if (whole) view.setLevel(level);
      else view.swap(level);
      stage(level);
    },
    leaveEdit() {
      select = null;
    },
    /** 별이 하나씩 나타날 때 화면이 부른다. */
    ding: (i: number) => sound.star(i),
    chime: (kind: "click" | "buy" | "coin") => sound[kind](),
    picture: (kind: "square" | "tall", r: Result, link: string) => card(view, r, link, kind),
    dress(next: Saved) {
      saved = write(next);
      look = lookOf(saved);
      minds[0]?.react("love", 1.6);
      on.onSaved(saved);
    },
    apply(next: Settings, still: boolean) {
      calm = next.calm || still;
      music.setVolume(next.music);
    },
    resize(w: number, h: number, next: Edges) {
      if (w === size.w && h === size.h && (Object.keys(next) as (keyof Edges)[]).every((k) => next[k] === (glide?.to ?? edges)[k])) return;
      const same = w === size.w && h === size.h;
      size = { w, h };
      if (same && !calm) {
        glide = { from: edges, to: next, t: 0 };
        return;
      }
      glide = null;
      edges = next;
      ratio = Math.min(2, Math.max(1, devicePixelRatio));
      fit();
    },
    dispose() {
      gone = true;
      cancelAnimationFrame(frame);
      tape?.stop();
      for (const [name, run] of events) canvas.removeEventListener(name as "pointerdown", run);
      synth.dispose();
    },
  };
}
export type Session = ReturnType<typeof createSession>;
