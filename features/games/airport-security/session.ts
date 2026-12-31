import { settle, type Career, type Settled } from "@/engines/airport/career";
import type { Material } from "@/engines/airport/items";
import type { Choice } from "@/engines/airport/events";
import { judge, type Verdict } from "@/engines/airport/rules";
import { Shift, type Happening } from "@/engines/airport/shift";
import { createMusic } from "@/engines/audio/music";
import { lounge } from "@/engines/audio/songs";
import type { Synth } from "@/engines/audio/synth";
import type { Settings } from "./records";
import { createSound } from "./sound";
import { Stage, type Rect } from "./view/stage";
import type { ScanLook } from "./view/xray";

/** title은 구경, work는 근무, office는 근무 뒤의 정산과 준비. */
export type Mode = "title" | "work" | "office";
export interface Places {
  hall: HTMLElement | null;
  close: HTMLElement | null;
  scan: HTMLElement | null;
}
interface Hooks {
  /** 그릴 자리. 화면의 배치가 바뀔 때마다 다시 잰다. */
  places(): Places;
  onEvent(e: Happening): void;
  /** 고른 물건이나 단계가 바뀌어 React가 다시 그려야 한다. */
  onChange(): void;
  onFrame(shift: Shift): void;
  onEnd(settled: Settled): void;
}
const STAGE_LOOK = { outline: false, glow: false, keep: null, mono: false, sweep: 1, on: true, zoom: 1, panX: 0, panY: 0, clarity: 1 } satisfies ScanLook;

export function createSession(canvas: HTMLCanvasElement, box: HTMLElement, hooks: Hooks, synth: Synth) {
  const stage = new Stage(canvas);
  const sound = createSound(synth);
  const music = createMusic(synth, lounge(Math.random));
  let career: Career | null = null;
  let shift: Shift | null = null;
  let mode: Mode = "title";
  let paused = false;
  let calm = false;
  let frame = 0;
  let last = 0;
  let clock = 0;
  let loaded: number | null = null;
  let wait = 0;
  let rects: { hall: Rect | null; close: Rect | null; scan: Rect | null } = { hall: null, close: null, scan: null };
  const look: ScanLook = { ...STAGE_LOOK };
  /** 스캐너에서 고른 물건. */
  let marked: number | null = null;
  let stepSeen = "";
  // 느린 기기에서는 먼저 화소를, 그다음 그림자를 줄인다
  let quality = 0;
  let slow = 0;
  let count = 0;
  let light = false;
  const dpr = () => Math.min(devicePixelRatio || 1, light ? 1 : [2, 1.5, 1.15, 1][quality]);

  const measure = () => {
    if (!box.clientWidth) return;
    const home = box.getBoundingClientRect();
    stage.resize(box.clientWidth, box.clientHeight, dpr());
    const rect = (el: HTMLElement | null): Rect | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return r.width < 8 || r.height < 8 ? null : { x: r.left - home.left, y: r.top - home.top, w: r.width, h: r.height };
    };
    const p = hooks.places();
    rects = { hall: rect(p.hall), close: rect(p.close), scan: rect(p.scan) };
  };
  const dress = () => {
    const floor = career?.ops;
    stage.hall.dress(career?.gear ?? {}, career?.rank ?? 0, { flags: new Set(career?.flags), workers: floor ? floor.roster.flatMap((r) => { const w = floor.staff.find((s) => r.includes(s.id)); return w ? [{ role: "staff" as const, looks: w.looks }] : []; }) : [] });
  };
  const demo = () => {
    stage.hall.clear();
    shift = new Shift({ seed: (Math.random() * 2 ** 31) | 0, day: 4 + Math.floor(Math.random() * 8), rank: career?.rank ?? 0, gear: career?.gear ?? {}, trust: 60, satisfaction: 70 });
  };
  const hear = (e: Happening, loud: boolean) => {
    const { hall } = stage;
    if (loud) sound.hear(e);
    switch (e.type) {
      case "arrive": hall.enter(e.visit, !!shift && shift.time < 0.2); break;
      case "enter": hall.load(e.visit); break;
      case "say": hall.say(e.who, e.line.face, e.line.face === "wow" ? "wave" : e.line.face === "grin" ? "point" : undefined); break;
      case "judged": hall.judged(e.visit.p.id, e.verdict, e.correct); break;
      case "helped": hall.whisk(e.visit.p.id); break;
      case "sniff": hall.sniff(); if (e.key !== null) marked = e.key; break;
      case "tap": hall.jolt(); break;
      case "closing": break;
    }
  };
  /** 단계가 바뀌면 스캐너와 검사대에 가방을 올린다. */
  const sync = () => {
    const id = shift?.now?.p.id ?? null;
    if (id !== loaded) {
      loaded = id;
      stage.xray.load(shift?.now?.bag ?? null);
      stage.table.load(null);
      marked = null;
      look.zoom = 1;
      look.panX = look.panY = 0;
    }
    const step = `${id}/${shift?.stage}/${shift?.status}/${shift?.halt ? 1 : 0}/${shift?.jam}/${shift?.slime}`;
    if (step !== stepSeen) {
      if (shift?.stage === "opening" && shift.now) stage.table.load(shift.now);
      stepSeen = step;
      hooks.onChange();
    }
  };
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const raw = last ? (now - last) / 1000 : 0.016;
    last = now;
    const dt = Math.min(0.05, raw);
    if (!paused) clock += dt;
    music.tick();
    // 몇 초의 평균이 느리면 한 단계 내린다. 다시 올리지는 않는다.
    if (raw < 0.5 && !paused) {
      slow += raw;
      if (++count === 150) {
        if (slow / count > 0.0225 && quality < 3) {
          quality++;
          if (quality === 3) stage.hall.shadows(false);
          measure();
        }
        slow = count = 0;
      }
    }
    if (shift && !paused && mode !== "office") {
      shift.update(dt);
      if (mode === "title") {
        if (shift.card) shift.choose(shift.card.choices[0]);
        wait = shift.canDecide() ? wait + dt : 0;
        if (wait > 1.4) shift.decide(judge(shift.now!.bag.things, shift.now!.p.to, shift.rules).verdict);
      }
      for (const e of shift.events.splice(0)) {
        hear(e, mode === "work");
        if (mode === "work") hooks.onEvent(e);
      }
      sync();
      if (mode === "work") {
        hooks.onFrame(shift);
        music.mood(shift.time > shift.length ? 1 : shift.queue.length > 5 ? 3 : shift.queue.length > 2 ? 2 : 1, shift.queue.length / 8);
      }
      if (shift.status === "done") {
        if (mode === "title") demo();
        else {
          const done = settle(career!, shift);
          career = done.career;
          mode = "office";
          music.mood(0);
          stage.hall.clear();
          dress();
          hooks.onEnd(done);
        }
      }
    }
    draw(paused ? 0 : dt);
  };
  const draw = (dt: number) => {
    if (!stage.width) return;
    stage.clear();
    const view = { height: stage.height, dpr: stage.dpr };
    const live = mode === "office" ? null : shift;
    stage.hall.update(dt, clock, calm, live, live?.day ?? career?.day ?? 1);
    if (rects.hall) stage.hall.render(stage.renderer, view, rects.hall, rects.close, rects.hall.w / rects.hall.h > 3.4 ? -1.2 : mode === "work" ? -2.6 : 0.4);
    if (rects.scan && live) {
      if (live.now && (live.stage === "opening" || live.stage === "open")) {
        stage.table.update(dt, clock, calm, live.stage === "open" ? 1 : live.at);
        stage.table.render(stage.renderer, view, rects.scan);
      } else {
        const zoom = Math.min(look.zoom, live.perks.zoom);
        stage.xray.draw(rects.scan, view, { ...look, zoom, clarity: live.gear.clarity ?? 0, outline: !!live.gear.outline, glow: !!live.gear.sorter, mono: live.mono > 0, on: !!live.now && !live.halt, sweep: live.stage === "enter" ? Math.max(0, (live.at - 0.35) / 0.65) : 1 }, clock, calm);
      }
    }
  };
  const visible = () => measure();
  frame = requestAnimationFrame(tick);

  return {
    sound,
    stage,
    measure: visible,
    get shift() { return shift; },
    get career() { return career; },
    get mode() { return mode; },
    get marked() { return marked; },
    get look() { return look; },
    apply(s: Settings) {
      calm = s.calm;
      if (light !== s.light) {
        light = s.light;
        stage.hall.shadows(!light && quality < 3);
        measure();
      }
      music.setVolume(s.music);
    },
    title(next: Career | null) {
      career = next;
      mode = "title";
      paused = false;
      dress();
      demo();
      music.mood(0);
    },
    /** 준비 화면. 홀은 비어 있고 새 장비가 바로 놓인다. */
    office(next: Career) {
      career = next;
      if (mode !== "office") {
        mode = "office";
        shift = null;
        loaded = null;
        stage.hall.clear();
        stage.xray.load(null);
        stage.table.load(null);
      }
      dress();
    },
    begin(next: Career) {
      synth.unlock();
      music.play();
      stage.hall.clear();
      // 시간 여행자의 귀띔은 하루만 간다
      career = { ...next, flags: next.flags.filter((f) => f !== "hint") };
      loaded = null;
      stepSeen = "";
      shift = new Shift({ ...career, ops: career.ops });
      mode = "work";
      paused = false;
      dress();
      sound.chime();
    },
    unlock() {
      synth.unlock();
      music.play();
    },
    pause(on: boolean) {
      if (mode !== "work") return;
      paused = on;
      music.muffle(on);
    },
    get paused() { return paused; },
    decide(v: Verdict) {
      if (!paused) shift?.decide(v);
    },
    open() {
      if (!paused) shift?.open();
    },
    choose(c: Choice) {
      shift?.choose(c);
      hooks.onChange();
    },
    /** 화면의 한 점을 누른다. 0~1. */
    point(u: number, v: number) {
      if (!shift || paused) return;
      if (shift.stage === "open") {
        const key = stage.table.pick(u, v);
        this.hold(stage.table.held !== null && key !== stage.table.held ? null : key);
      } else if (shift.stage === "scan") {
        marked = stage.xray.pick(u, v);
        if (marked !== null) shift.name(marked);
        hooks.onChange();
      }
    },
    hold(key: number | null) {
      stage.table.hold(key);
      if (key !== null) sound.pick();
      hooks.onChange();
    },
    /** 다음이나 앞의 물건을 집는다. 키보드만으로도 모두 살펴볼 수 있다. */
    step(by: number) {
      const keys = stage.table.keys();
      const at = keys.indexOf(stage.table.held ?? NaN);
      this.hold(keys[at < 0 ? (by > 0 ? 0 : keys.length - 1) : (at + by + keys.length) % keys.length] ?? null);
    },
    flip() {
      stage.table.flip();
      sound.flip();
      setTimeout(hooks.onChange, 260);
    },
    unwrap(key: number) {
      shift?.unwrap(key);
      stage.table.unwrap(key);
      sound.flip();
      hooks.onChange();
    },
    aim(key: number) {
      shift?.aim(key);
      sound.stamp();
      hooks.onChange();
    },
    drag(dx: number, dy: number) {
      if (!shift || !rects.scan) return;
      if (shift.stage === "open") {
        const before = stage.table.back;
        stage.table.drag(dx, dy);
        if (before !== stage.table.back) hooks.onChange();
      } else {
        look.panX = Math.max(-1, Math.min(1, look.panX - (dx / rects.scan.w) * 2.6));
        look.panY = Math.max(-1, Math.min(1, look.panY + (dy / rects.scan.h) * 2.6));
      }
    },
    zoom(factor: number) {
      if (!shift) return;
      look.zoom = Math.max(1, Math.min(shift.perks.zoom, look.zoom * factor));
      if (look.zoom === 1) look.panX = look.panY = 0;
      hooks.onChange();
    },
    keep(m: Material | null) {
      look.keep = look.keep === m ? null : m;
      hooks.onChange();
    },
    where: (key: number) => stage.xray.where(key),
    tap() {
      if (!paused) shift?.tap();
    },
    drink() {
      if (!paused) shift?.drink();
      hooks.onChange();
    },
    sniff() {
      if (!paused) shift?.sniff();
      hooks.onChange();
    },
    leave() {
      paused = false;
      music.muffle(false);
      shift?.leave();
    },
    dispose() {
      cancelAnimationFrame(frame);
      stage.dispose();
      synth.dispose();
    },
  };
}
export type Session = ReturnType<typeof createSession>;
