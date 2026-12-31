import { createMusic } from "@/engines/audio/music";
import { caper } from "@/engines/audio/songs";
import type { Synth } from "@/engines/audio/synth";
import { build, offer, stage as forge, type Perk } from "@/engines/heist/endless";
import { Log } from "@/engines/heist/input";
import type { Level } from "@/engines/heist/level";
import { EXTRA, LEVELS } from "@/engines/heist/levels";
import { RETRY, SHORT, Sim, type Tape } from "@/engines/heist/sim";
import solutions from "@/engines/heist/solutions.json";
import { A, CAUGHT, CHASE, DETECTING, G, PLAY, SLOTS, WON } from "@/engines/heist/state";
import { ABILITIES, type Kit } from "@/engines/heist/tuning";
import { FixedClock } from "../echo/clock";
import { createInput } from "./input";
import { DEFAULT, read, settle, write, type Saved, type Settings } from "./records";
import { createView, type Frame, type Quality } from "./scene/view";
import { createSound } from "./sound";
import { drawTimeline, type Moment } from "./timeline";

export type Phase = "menu" | "loading" | "play" | "caught" | "pause" | "result" | "replay" | "perk" | "over" | "error";
export interface Result {
  stage: string;
  name: string;
  stars: number;
  time: number;
  par: number;
  real: number;
  rewinds: number;
  few: number;
  spent: number;
  gems: number;
  relic: string | null;
  most: number;
  seen: boolean;
  best: number | null;
  fresh: string[];
  better: boolean;
  next: string | null;
  endless: boolean;
}
/** 무한 모드의 한 판. 고른 능력의 이름만으로 힘을 다시 계산할 수 있다. */
export interface Run {
  seed: number;
  depth: number;
  perks: string[];
  springs: number;
  gems: number;
}
export interface Trouble {
  cause: "guard" | "laser";
  reach: number;
  check: boolean;
}
export interface Handlers {
  onPhase(phase: Phase): void;
  onStage(info: { id: string; name: string; goal: string; ability: Kit["ability"]; slots: number; run: Run | null }): void;
  onTrouble(t: Trouble): void;
  onResult(r: Result): void;
  onPerks(list: Perk[], run: Run): void;
  onOver(run: Run, record: boolean): void;
  onSaved(s: Saved): void;
  onHud(s: Hud): void;
  onReplay(state: { recording: boolean; file: Blob | null }): void;
}
export interface Hud {
  sim: Sim;
  /** 되감는 중인 걸음 수. 아니면 0. */
  back: number;
  reach: number;
  hint: number;
  heat: number;
}
/** 1초에 이만큼의 걸음을 되감는다. 실제의 1.7배로 시작해 점점 빨라진다. */
const BACK = 100;
const DEMO = "03";

export function createSession(canvas: HTMLCanvasElement, line: HTMLCanvasElement, on: Handlers, synth: Synth) {
  const view = createView(canvas);
  const sound = createSound(synth);
  const music = createMusic(synth, caper(Math.random));
  const input = createInput();
  const clock = new FixedClock();
  let settings: Settings = DEFAULT;
  let phase: Phase = "menu";
  let was: Phase = "play";
  let sim = new Sim(LEVELS[0]);
  let shown = sim.fork();
  let prev = sim.s.slice();
  const log = new Log();
  let moments: Moment[] = [];
  let run: Run | null = null;
  let level: Level = LEVELS[0];
  let back = 0;
  let speed = 0;
  let dragging = false;
  let slow = 0;
  let frame = 0;
  let last = 0;
  let calm = false;
  let gone = false;
  let hint = -1;
  let path: number[] = [];
  let quality: Quality = "high";
  let worst = 0;
  let measured = 0;
  let scale = 1;
  let worker: Worker | null = null;
  let job = 0;
  let recorder: { stop(): void } | null = null;
  const demo = { codes: [] as number[], at: 0, back: 0, goal: 0, rest: 0 };
  const film = { states: [] as Float64Array[], casts: [] as number[][], tapes: new Map<number, Tape>(), at: 0, prev: 0, keep: false };

  const go = (next: Phase) => {
    phase = next;
    on.onPhase(next);
  };
  const unroll = (id: string) => {
    const { runs } = (solutions as Record<string, { runs: number[] }>)[id];
    const out: number[] = [];
    for (let i = 0; i < runs.length; i += 2) for (let n = 0; n < runs[i + 1]; n++) out.push(runs[i]);
    return out;
  };
  const load = (l: Level, kit: Partial<Kit>, seed = 1) => {
    level = l;
    sim = new Sim(l, kit, seed);
    shown = sim.fork();
    prev = sim.s.slice();
    log.clear();
    moments = [];
    back = 0;
    slow = 0;
    hint = -1;
    input.clear();
    clock.reset();
    // 층을 여는 동안의 끊김은 기기의 속도가 아니다.
    measured = worst = 0;
    view.setLevel(sim, seed + l.id.charCodeAt(l.id.length - 1));
  };
  const menu = () => {
    stopFilm();
    run = null;
    load(LEVELS.find((l) => l.id === DEMO)!, {});
    demo.codes = unroll(DEMO);
    demo.at = demo.back = demo.goal = demo.rest = 0;
    music.mood(0);
    music.muffle(false);
    go("menu");
  };
  const introduce = () => {
    on.onStage({ id: level.id, name: level.name, goal: level.goal, ability: sim.kit.ability, slots: sim.slots, run });
    music.mood(1);
    music.muffle(false);
    go("play");
  };
  const start = (id: string) => {
    stopFilm();
    run = null;
    const l = id === "13" ? EXTRA : LEVELS.find((q) => q.id === id);
    if (!l) return;
    // 앞 층에서 배운 뒤에는 능력 하나를 늘 쥐여 준다. 풀이에는 필요하지 않다.
    load(l, { slots: l.slots, ability: ability(id) });
    const saved = write({ last: id });
    on.onSaved(saved);
    introduce();
  };
  const ability = (id: string): Kit["ability"] => ({ "06": "overclock", "07": "decoy", "08": "swap", "09": "anchor", "10": "decoy", "11": "freeze", "12": "freeze", "13": "swap" } as const)[id as "06"] ?? null;
  const visit = (next: Run) => {
    run = next;
    go("loading");
    const kit = build(next.perks);
    const id = ++job;
    const open = (l: Level) => {
      if (gone || id !== job || !run) return;
      load(l, kit, next.seed + next.depth);
      introduce();
    };
    const here = () => setTimeout(() => open(forge(next.seed, next.depth, kit, kit.energy).level), 30);
    try {
      worker ??= new Worker(new URL("./forge.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }) => data.id === id && open(data.level);
      worker.onerror = () => {
        worker?.terminate();
        worker = null;
        here();
      };
      worker.postMessage({ id, seed: next.seed, depth: next.depth, kit, energy: kit.energy });
    } catch {
      here();
    }
  };

  const mark = () => {
    for (const e of sim.events) {
      const kind = e.kind === "press" || e.kind === "switch" ? "act" : e.kind === "echo" ? "echo" : e.kind === "alarm" || e.kind === "caught" ? "danger" : e.kind === "gem" || e.kind === "relic" ? "gem" : null;
      if (kind) moments.push({ tick: sim.tick, kind });
    }
    if (moments.length > 200) moments = moments.filter((m) => m.tick > sim.tick - 700);
  };
  const step = (code: number) => {
    prev.set(sim.s);
    log.push(code);
    sim.step(code);
    mark();
    view.happen(sim.events, sim);
    sound.hear(sim.events, sim);
    if (sim.status === WON) win();
    else if (sim.status === CAUGHT) {
      slow = 0;
      back = 0;
      input.clear();
      music.muffle(true);
      on.onTrouble({ cause: sim.s[G.cause] === 1 ? "guard" : "laser", reach: sim.reach() / 60, check: !!sim.check });
      go("caught");
    }
  };
  /** 되감기를 놓는다. 여기서 비로소 진짜 세계가 바뀐다. */
  const release = () => {
    const n = Math.round(back);
    back = 0;
    speed = 0;
    dragging = false;
    if (n < 1) return;
    const done = sim.rewind(n);
    if (!done) return;
    log.push(-done);
    moments = moments.filter((m) => m.tick <= sim.tick);
    if (done >= SHORT) moments.push({ tick: sim.tick, kind: "split" });
    prev.set(sim.s);
    clock.reset();
    input.drain();
    view.rewound(sim.s[G.x], sim.s[G.y]);
    sound.rewound(done);
    music.muffle(false);
    if (phase === "caught") go("play");
  };
  const abandoned = (n: number) => {
    path = [];
    const now = sim.tick;
    for (let i = now - n; i <= now; i++) path.push(sim.ring.peek(i, G.x), sim.ring.peek(i, G.y));
  };
  const stars = () => 1 | (sim.s[G.seen] ? 0 : 2) | (sim.tick / 60 <= level.par ? 4 : 0);
  const win = () => {
    const relic = sim.plan.devices.find((d) => d.thing.type === "relic");
    const got = relic && relic.thing.type === "relic" && sim.s[G.relic] ? relic.thing.id : null;
    const l = sim.ledger;
    const r: Result = {
      stage: level.id, name: level.name, stars: stars(), time: sim.tick / 60, par: level.par, real: l.real / 60, rewinds: l.rewinds, few: level.rewinds, spent: l.spent,
      gems: sim.plan.gems, relic: got, most: l.most, seen: sim.s[G.seen] > 0, best: null, fresh: [], better: false, next: null, endless: !!run,
    };
    music.muffle(true);
    makeFilm();
    if (run) {
      run = { ...run, gems: run.gems + r.gems };
      const saved = read();
      const marks = run.depth >= 5 && !saved.marks.includes("deep") ? [...saved.marks, "deep"] : saved.marks;
      on.onSaved(write({ far: Math.max(saved.far, run.depth), gems: saved.gems + r.gems, plays: saved.plays + 1, rewinds: saved.rewinds + r.rewinds, most: Math.max(saved.most, r.most), marks }));
      r.fresh = marks === saved.marks ? [] : ["deep"];
    } else {
      const old = read();
      r.best = old.best[level.id]?.time ?? null;
      const done = settle(old, { stage: level.id, stars: r.stars, time: r.time, rewinds: r.rewinds, spent: r.spent, most: r.most, relic: got, guards: !!level.guards?.length });
      r.fresh = done.fresh;
      r.better = done.better;
      const i = LEVELS.findIndex((q) => q.id === level.id);
      r.next = i >= 0 && i < LEVELS.length - 1 ? LEVELS[i + 1].id : null;
      on.onSaved(write(done.saved));
    }
    setTimeout(() => {
      if (gone || phase !== "play" || sim.status !== WON) return;
      on.onResult(r);
      go("result");
    }, 1500);
  };

  // ── 다시 보기 ──
  /** 입력 기록을 처음부터 다시 돌려 마지막 시간선만 남긴다. 되감아 버린 순간은 필름에서 잘린다. */
  const makeFilm = () => {
    const twin = new Sim(level, sim.kit, sim.plan.level.id.startsWith("e") && run ? run.seed + run.depth : 1);
    film.states = [twin.s.slice()];
    film.casts = [[]];
    film.tapes = new Map();
    for (const [code, n] of log.runs)
      for (let i = 0; i < n; i++) {
        twin.apply(code);
        twin.tapes.forEach((t, id) => film.tapes.set(id, t));
        film.states.length = twin.tick;
        film.casts.length = twin.tick;
        film.states.push(twin.s.slice());
        film.casts.push([...twin.cast]);
      }
  };
  const stopFilm = () => {
    recorder?.stop();
    recorder = null;
    film.keep = false;
  };
  const replay = (save: boolean) => {
    if (!film.states.length) return;
    film.at = film.prev = 0;
    shown = sim.fork();
    film.tapes.forEach((t, id) => shown.tapes.set(id, t));
    prev = film.states[0].slice();
    music.muffle(false);
    go("replay");
    on.onReplay({ recording: save, file: null });
    if (!save || typeof MediaRecorder === "undefined" || !canvas.captureStream) return;
    const type = ["video/mp4;codecs=avc1.42E01E", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
    if (!type) return;
    const parts: Blob[] = [];
    const tape = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 8e6 });
    tape.ondataavailable = (e) => e.data.size && parts.push(e.data);
    tape.onstop = () => !gone && film.keep && on.onReplay({ recording: false, file: new Blob(parts, { type: type.split(";")[0] }) });
    tape.start(500);
    film.keep = true;
    recorder = { stop: () => tape.state !== "inactive" && tape.stop() };
  };
  const endReplay = () => {
    recorder?.stop();
    recorder = null;
    music.muffle(true);
    go("result");
  };

  // ── 한 장면 ──
  const act = (): Frame["act"] => (phase === "caught" && back < 1 ? "caught" : back >= 1 || demo.goal > 0 ? "rewind" : sim.status === WON ? "won" : "play");
  const frameOf = (world: Sim, alpha: number, more: Partial<Frame> = {}): Frame => ({ world, prev, alpha, act: act(), back, path: null, reach: 0, calm, hint: phase === "play" ? hint : -1, look: null, ...more });
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const raw = last ? (now - last) / 1000 : 1 / 60;
    const dt = Math.min(0.1, raw);
    last = now;
    music.tick();
    adapt(raw);
    if (phase === "menu") return playDemo(dt);
    if (phase === "replay") return playFilm(dt);
    if (phase === "pause" || phase === "perk" || phase === "loading" || phase === "over") {
      view.draw(frameOf(shown, 1, { act: "play" }), phase === "pause" ? 0 : dt * 0.4);
      return;
    }
    if (phase === "result") {
      const { w, h } = sim.plan;
      view.draw(frameOf(sim, 1, { act: "won", look: { x: w / 2 + 2.6, y: h / 2 - 2.6, zoom: 1.95 } }), dt);
      return;
    }
    const reach = sim.reach();
    const wanting = input.rewinding && sim.status !== WON;
    if (wanting && reach > 0) {
      speed = Math.min(2.6, speed + dt * 1.3);
      const before = back;
      back = Math.min(reach, Math.max(1, back + dt * BACK * (0.8 + speed)));
      sound.wind(back - before);
    } else if (back > 0 && !dragging) release();
    if (back >= 1) {
      const n = Math.min(reach, Math.round(back));
      sim.peek(n, shown.s);
      shown.cast = sim.cast;
      shown.tapes.clear();
      sim.tapes.forEach((t, id) => shown.tapes.set(id, t));
      shown.ledger = sim.ledger;
      shown.anchor = null;
      shown.derive();
      shown.light();
      abandoned(n);
      prev.set(shown.s);
      music.muffle(true);
      view.draw(frameOf(shown, 1, { path }), dt);
    } else if (phase === "caught") {
      slow += dt;
      view.draw(frameOf(sim, 1), dt * Math.max(0.06, 0.5 - slow));
    } else {
      const steps = clock.advance(dt);
      for (let i = 0; i < steps && sim.status === PLAY && phase === "play"; i++) step(input.take());
      if (sim.status === PLAY) hint = sim.reachable(sim.s[G.x], sim.s[G.y], false);
      else hint = -1;
      view.draw(frameOf(sim, sim.status === PLAY ? Math.min(1, clock.alpha) : 1), dt);
    }
    let heat = 0;
    for (let i = 0; i < (level.guards?.length ?? 0); i++) {
      const st = sim.guard(i, A.state);
      heat = Math.max(heat, st === CHASE ? 1 : st === DETECTING ? 0.6 : 0);
    }
    music.mood(level.guards?.some((g) => g.kind === "chronos") ? (sim.s[G.phaseNo] ? 3 : 2) : heat > 0.9 ? 2 : 1, heat);
    if (sim.status === PLAY && back < 1) music.muffle(false);
    drawTimeline(line, sim, moments, Math.round(back), reach);
    on.onHud({ sim: back >= 1 ? shown : sim, back: Math.round(back), reach, hint, heat });
  };
  /** 시작 화면의 시범. 저장해 둔 풀이를 그대로 돌리되 되감는 순간은 눈에 보이게 풀어 준다. */
  const playDemo = (dt: number) => {
    const look = { x: 6.6, y: 5.4, zoom: 1.08 };
    if (demo.goal) {
      demo.back = Math.min(demo.goal, demo.back + dt * 150);
      sim.peek(Math.round(demo.back), shown.s);
      shown.derive();
      shown.light();
      const n = Math.max(1, Math.round(demo.back));
      abandoned(n);
      prev.set(shown.s);
      if (demo.back >= demo.goal) {
        sim.rewind(demo.goal);
        prev.set(sim.s);
        view.rewound(sim.s[G.x], sim.s[G.y]);
        demo.goal = demo.back = 0;
      }
      view.draw(frameOf(shown, 1, { act: "rewind", path, look }), dt);
      return;
    }
    const steps = clock.advance(dt);
    for (let i = 0; i < steps; i++) {
      const code = demo.codes[demo.at];
      if (code === undefined || sim.status !== PLAY) {
        demo.rest += 1 / 60;
        if (demo.rest > 2.4) {
          sim.restart();
          prev.set(sim.s);
          demo.at = 0;
          demo.rest = 0;
        }
        break;
      }
      demo.at++;
      if (code < 0) {
        demo.goal = -code;
        break;
      }
      prev.set(sim.s);
      sim.step(code);
      view.happen(sim.events, sim);
    }
    view.draw(frameOf(sim, Math.min(1, clock.alpha), { act: sim.status === WON ? "won" : "play", look }), dt);
  };
  const playFilm = (dt: number) => {
    const n = film.states.length;
    // 길수록 빨리 돌려 스무 초 안에 끝낸다.
    const pace = Math.max(1.25, n / 60 / 18);
    film.at = Math.min(n + 60, film.at + dt * 60 * pace);
    const at = Math.min(n - 1, Math.floor(film.at));
    for (let i = film.prev + 1; i <= at; i++) {
      prev.set(film.states[i - 1]);
      shown.s.set(film.states[i]);
    }
    film.prev = at;
    shown.cast = film.casts[at];
    shown.derive();
    shown.light();
    const u = film.at / n;
    let [cx, cy, c] = [shown.s[G.x], shown.s[G.y], 1];
    for (let i = 0; i < SLOTS; i++)
      if (shown.echo(i, 5)) {
        cx += shown.echo(i, 1);
        cy += shown.echo(i, 2);
        c++;
      }
    const zoom = 0.92 + 0.35 * Math.min(1, Math.max(0, u - 0.82) * 6) + (c > 1 ? 0.12 : 0);
    view.draw(frameOf(shown, Math.min(1, film.at - at), { act: shown.status === WON ? "won" : "play", look: { x: cx / c, y: cy / c, zoom } }), dt);
    if (film.at >= n + 59) endReplay();
  };
  /** 자동 품질. 두 번째 화면부터 재고, 늦으면 그리는 점의 수부터 줄인다. */
  const adapt = (dt: number) => {
    if (settings.grade !== "auto" || dt > 0.2) return;
    measured++;
    if (measured < 30) return;
    worst += dt;
    if (measured < 120) return;
    const mean = worst / 90;
    measured = 30;
    worst = 0;
    if (mean > 1 / 48) {
      if (scale > 0.65) view.setScale((scale -= 0.12));
      else if (quality !== "low") {
        quality = quality === "high" ? "medium" : "low";
        view.setQuality(quality);
        view.setScale((scale = 1));
      }
      measured = 0;
    }
  };
  const apply = (next: Settings, reduce: boolean) => {
    const graded = next.grade !== settings.grade || !started;
    settings = next;
    calm = next.calm || reduce;
    music.setVolume(next.music);
    input.setSteer(next.steer);
    if (graded) {
      quality = next.grade === "auto" ? (matchMedia("(pointer: coarse)").matches ? "medium" : "high") : next.grade;
      scale = 1;
      measured = worst = 0;
      view.setQuality(quality);
      view.setScale(1);
    }
    started = true;
  };
  let started = false;

  return {
    get phase() {
      return phase;
    },
    get sim() {
      return sim;
    },
    view,
    input,
    apply,
    resize: view.resize,
    begin() {
      menu();
      frame = requestAnimationFrame(tick);
    },
    /** 누르는 손짓 안에서 불러야 브라우저가 소리를 내준다. */
    wake() {
      synth.unlock();
      music.play();
      sound.click();
    },
    start,
    endless(seed?: number) {
      stopFilm();
      visit({ seed: seed ?? 1 + Math.floor(Math.random() * 999999), depth: 1, perks: [], springs: 3, gems: 0 });
    },
    /** 한 방문을 끝낸 뒤. 능력을 고르게 한다. */
    perks() {
      if (!run) return;
      go("perk");
      on.onPerks(offer(run.seed, run.depth, run.perks), run);
    },
    take(id: string | null) {
      if (!run) return;
      visit({ ...run, depth: run.depth + 1, perks: id ? [...run.perks, id] : run.perks });
    },
    menu,
    pause() {
      input.clear();
      if (phase !== "play") return;
      if (sim.status !== PLAY) return;
      was = "play";
      back = 0;
      dragging = false;
      input.clear();
      shown = sim.fork();
      music.muffle(true);
      go("pause");
    },
    resume() {
      if (phase !== "pause") return;
      clock.reset();
      last = 0;
      input.clear();
      music.muffle(false);
      go(was);
    },
    restart() {
      stopFilm();
      if (run && (phase === "caught" || phase === "pause")) {
        // 무한 모드에서는 다시 시작할 때마다 태엽 하나를 쓴다.
        if (run.springs <= 0) {
          const saved = read();
          go("over");
          on.onOver(run, run.depth - 1 >= saved.far && run.depth > 1);
          return;
        }
        run = { ...run, springs: run.springs - 1 };
      }
      sim.restart();
      shown = sim.fork();
      prev.set(sim.s);
      log.clear();
      moments = [];
      back = 0;
      hint = -1;
      clock.reset();
      input.clear();
      introduce();
    },
    checkpoint() {
      if (!sim.retry()) return;
      log.push(RETRY);
      prev.set(sim.s);
      moments = moments.filter((m) => m.tick <= sim.tick);
      back = 0;
      clock.reset();
      input.clear();
      music.muffle(false);
      go("play");
    },
    /** 붙잡히기 직전, 아직 들키지 않은 때로 되감는다. */
    undo() {
      const reach = sim.reach();
      let n = Math.min(reach, 50);
      while (n < reach) {
        const o = sim.s.slice();
        sim.peek(n, o);
        let calmed = true;
        for (let i = 0; i < (level.guards?.length ?? 0); i++) {
          const st = o[sim.guard0 + i * A.size + A.state];
          if (st === CHASE || st === DETECTING) calmed = false;
        }
        if (calmed) break;
        n += 5;
      }
      back = Math.min(reach, n + 10);
      release();
    },
    /** 시간줄을 끌어 고른다. 0은 지금, 1은 되감을 수 있는 끝. */
    scrub(ratio: number, done: boolean) {
      if (phase !== "play" && phase !== "caught") return;
      const reach = sim.reach();
      if (sim.status === WON || reach < 1) return;
      const next = Math.max(0, Math.min(1, ratio)) * reach;
      sound.wind(Math.abs(next - back));
      back = next;
      dragging = !done;
      if (done) release();
    },
    replay,
    endReplay,
    get run() {
      return run;
    },
    abilityLeft() {
      const a = sim.kit.ability;
      if (!a) return null;
      const s = sim.s;
      const t = { freeze: s[G.frozen], decoy: s[G.decoy], overclock: s[G.over], phase: s[G.phase], swap: 0, anchor: sim.anchor ? 1 : 0 }[a];
      return { ratio: ABILITIES[a].ticks ? t / ABILITIES[a].ticks : t, can: sim.ledger.energy >= ABILITIES[a].cost && (a !== "swap" || sim.living > 0) && !(a === "anchor" && sim.ledger.anchorUsed) };
    },
    picture: () =>
      new Promise<Blob | null>((done) => {
        view.draw(frameOf(sim, 1, { act: "won" }), 0);
        canvas.toBlob(done, "image/png");
      }),
    dispose() {
      gone = true;
      cancelAnimationFrame(frame);
      stopFilm();
      worker?.terminate();
      view.dispose();
      synth.dispose();
    },
  };
}
export type Session = ReturnType<typeof createSession>;
