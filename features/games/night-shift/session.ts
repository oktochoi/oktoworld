import type { Synth } from "@/engines/audio/synth";
import { ANOMALIES, type CameraId, type Kind } from "@/engines/night/anomalies";
import type { Level } from "@/engines/night/levels";
import {alternate,type Theme} from "@/engines/night/themes";
import { Shift, report, type Event, type Report } from "@/engines/night/shift";
import { createCctv, type Shot } from "./cctv";
import { createFilm } from "./film";
import { record, type Settings } from "./records";
import { createSound } from "./sound";

export type Phase = "menu" | "loading" | "playing" | "paused" | "ending" | "report";
export interface Result {
  shift: Shift;
  report: Report;
  before: { score: number } | null;
  newBest: boolean;
  fresh: string[];
  newEnding: boolean;
}
export interface Hooks {
  onPhase(phase: Phase): void;
  /** 화면의 숫자를 고칠 때. 1초에 다섯 번과 사건이 있을 때만 부른다. */
  onTick(): void;
  onEvent(event: Event): void;
  onResult(result: Result): void;
  onTrouble(broken: boolean): void;
}
const STEP = 0.05;
/** 시작 화면 뒤에서 돌아가는 카메라. */
const ORIGINAL: CameraId[] = ["hallway", "lobby", "entrance", "office"];

export function createSession(canvas: HTMLCanvasElement, hooks: Hooks, synth: Synth,theme:Theme="lab") {
  const TOUR:CameraId[]=theme==="lab"?ORIGINAL:theme==="school"?["lobby","hallway","office","unknown"]:["hallway","parking","lobby","unknown"];
  const film = createFilm(theme);
  const sound = createSound(synth,theme);
  const cctv = createCctv(canvas, film);
  let phase: Phase = "menu";
  let shift: Shift | null = null;
  let settings: Pick<Settings, "calm" | "grain"> = { calm: false, grain: 1 };
  let raf = 0;
  let last = 0;
  let time = 0;
  let rest = 0;
  let told = 0;
  let visible = true;
  let disposed = false;
  let endAt = 0;
  let endShot: Shot | null = null;
  let alarmAt = 0;
  let inspecting=false;
  let broken = false;
  let tour = 0;
  let run = 0;

  const enter = (next: Phase) => {
    phase = next;
    hooks.onPhase(next);
    wake();
  };
  const moving = () => visible && !disposed && !document.hidden && phase !== "paused" && phase !== "report";
  const wake = () => {
    if (raf || !moving()) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const frame = (now: number) => {
    raf = 0;
    if (!moving()) return;
    const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
    last = now;
    time += dt;
    if (phase === "playing" && shift) {
      rest += dt;
      while (rest >= STEP && !shift.ending) {
        rest -= STEP;
        shift.step(STEP);
        for (const event of shift.events.splice(0)) handle(event);
      }
      sound.idle(time, shift.viewing);
      if (shift.alarm !== null && time > alarmAt) {
        alarmAt = time + 2.4;
        sound.alarm();
      }
      if (time - told > 0.2) {
        told = time;
        sound.room(shift.viewing, tension());
        hooks.onTick();
      }
    }
    paint(dt);
    if (phase === "ending" && time > endAt) finish();
    raf = requestAnimationFrame(frame);
  };
  const tension = () => (shift ? Math.min(1, shift.active.length / shift.rules.most + (shift.active.some((a) => a.breach !== null) ? 0.6 : 0)) : 0);

  const need = (camera: CameraId, frames: readonly string[]) => {
    for (const key of ["base", ...(film.scene(camera)?.patches.flicker ? ["flicker"] : []), ...frames]) {
      if (film.get(camera, key)) continue;
      void film.load(camera, key).then((image) => {
        if (disposed) return;
        cctv.refresh();
        const bad = !image && key === "base" && film.failed(camera, key);
        if (bad !== broken) {
          broken = bad;
          hooks.onTrouble(bad);
        }
      });
    }
  };
  /** 로비의 벽시계. 거꾸로 가는 동안에는 실제보다 빠르게 뒤로 돈다. */
  const clock = () => {
    if (!shift) return 0.05;
    if(shift.active.some(a=>a.anomaly.id.endsWith("/0317")))return 3+17/60;
    const back = shift.active.find((a) => a.anomaly.visualEffect === "clock" || (a.camera===shift?.viewing&&a.anomaly.id==="school/lobby/clock"));
    if (!back) return ((shift.hour % 12) + 12) % 12;
    const since = shift.elapsed - back.since;
    return (((shift.hour - since * 0.22) % 12) + 12) % 12;
  };
  const shotNow = (): Shot => {
    if (phase === "ending" && endShot) return endShot;
    if (shift && (phase === "playing" || phase === "ending")) {
      const view = shift.view();
      return { camera: view.camera, frames: view.frames, effect: view.effect === "label" || view.effect === "clock" ? null : view.effect, age: view.effectAge, offline: view.offline, clock: clock() };
    }
    return { camera: TOUR[Math.floor(tour)], frames: [], effect: null, age: 0, offline: false, clock: 0.05 };
  };
  const paint = (dt: number) => {
    if (phase === "menu" || phase === "loading") {
      const before = Math.floor(tour);
      tour = (tour + dt / 6.5) % TOUR.length;
      if (Math.floor(tour) !== before) cctv.hit(0.9);
      if (tour % 1 > 0.5) need(TOUR[(Math.floor(tour) + 1) % TOUR.length], []);
    }
    const shot = shotNow();
    if (!film.get(shot.camera, "base") || shot.frames.some((key) => !film.get(shot.camera, key))) if (!broken) need(shot.camera, shot.frames);
    cctv.resize();
    cctv.draw(shot, time, dt, { motion: settings.calm ? 0 : 1, grain: settings.grain });
  };

  const handle = (event: Event) => {
    if (!shift) return;
    if (event.type === "spawn") {
      sound.happen(event.sound, event.camera, shift.viewing);
      ahead();
    } else if (event.type === "stage") {
      if (event.threat) sound.step(event.camera, shift.viewing);
    } else if (event.type === "knock") sound.knock();
    else if (event.type === "sent") sound.sent();
    else if (event.type === "found") sound.found();
    else if (event.type === "wrong") sound.wrong();
    else if (event.type === "missed") sound.missed();
    else if (event.type === "lock") sound.lock();
    else if (event.type === "cut") sound.cut();
    else if (event.type === "page") {
      if (event.right) sound.found();
      else sound.wrong();
    }
    else if (event.type === "hour") sound.hour();
    else if (event.type === "special" && event.on) {
      sound.happen("whisper", "entrance", shift.viewing);
      ahead();
    }
    if (event.type === "end") {
      const { ending } = event;
      sound.hush();
      const good = ending === "normal" || ending === "perfect" || ending === "truth";
      sound.end(good);
      const was = shotNow();
      endShot = ending === "visitor" ? { camera: "entrance", frames: ["visitor-4"], effect: null, age: 0, offline: false, clock: 0 } : ending === "worker" ? { camera: "unknown", frames: ["closer"], effect: null, age: 0, offline: false, clock: 0 } : { ...was, effect: ending === "handover" ? "static" : null };
      cctv.hit(1);
      endAt = time + (good ? 2.6 : 3.6);
      enter("ending");
    }
    hooks.onEvent(event);
    hooks.onTick();
  };
  /** 지금 나타나 있는 것의 그림을 보기 전에 받아 둔다. */
  const ahead = () => {
    if (!shift) return;
    for (const a of shift.active) for (const stage of a.anomaly.progressionStages) {
      const room=stage.camera??a.origin
      void film.load(room,stage.frame)
      const second=alternate(theme,room,stage.frame)
      if(second)void film.load(room,second)
    }
    if (shift.cam09) for (const key of ["base", "someone", "closer"]) void film.load("unknown", key);
    if (shift.dolls) for (const camera of shift.cameras) void film.load(camera, "doll");
    if (shift.active.some((a) => a.anomaly.severity === 3)) void film.load("entrance", "visitor-4");
  };
  const finish = () => {
    if (!shift?.ending) return;
    const made = report(shift);
    const found = shift.history.filter((h) => h.outcome === "found").map((h) => h.id);
    const saved = inspecting?{before:null,newBest:false,fresh:[],newEnding:false}:record({ theme,level: shift.level, report: made, ending: shift.ending, found });
    hooks.onResult({ shift, report: made, ...saved });
    enter("report");
  };
  const hidden = () => {
    if (document.hidden) {
      if (phase === "playing") pause();
    } else wake();
  };
  document.addEventListener("visibilitychange", hidden);

  const pause = () => {
    if (phase !== "playing") return;
    sound.hush();
    enter("paused");
  };
  need(TOUR[0], []);
  void film.load(TOUR[1], "base");
  wake();

  return {
    get phase() {
      return phase;
    },
    get shift() {
      return shift;
    },
    film,
    async start(level: Level, seed: number) {
      const mine = ++run;
      sound.start();
      inspecting=false;
      shift = new Shift({ seed, level,theme });
      rest = 0;
      told = 0;
      alarmAt = 0;
      endShot = null;
      enter("loading");
      const got = await Promise.all(shift.cameras.map((camera) => film.load(camera, "base")));
      if (disposed || mine !== run) return;
      broken = got.some((image) => !image);
      hooks.onTrouble(broken);
      if (broken) return enter("menu");
      cctv.hit(1);
      hooks.onTick();
      enter("playing");
    },
    inspect(camera:CameraId,id:string){
      if(process.env.NODE_ENV!=="development"||!shift||phase!=="playing")return
      inspecting=true
      shift.inspect(camera,id)
      flush()
      cctv.hit(.5)
      hooks.onTick()
    },
    look(camera: CameraId) {
      if (phase !== "playing" || !shift || shift.viewing === camera) return;
      shift.look(camera);
      cctv.hit(0.8);
      sound.switch();
      sound.room(camera, tension());
      hooks.onTick();
    },
    turn(by: number) {
      if (!shift) return;
      const all = shift.cameras;
      this.look(all[(all.indexOf(shift.viewing) + by + all.length) % all.length]);
    },
    report(kind: Kind) {
      if (phase === "playing" && shift?.report(kind)) flush();
    },
    lock() {
      if (phase === "playing" && shift?.lockDoor()) flush();
    },
    cut() {
      if (phase === "playing" && shift?.cutLines()) flush();
    },
    flag(line: "extra" | "other") {
      if (phase === "playing" && shift) {
        shift.flagPage(line);
        flush();
      }
    },
    pause,
    resume() {
      if (phase !== "paused" || !shift) return;
      sound.start();
      sound.room(shift.viewing, tension());
      enter("playing");
    },
    menu() {
      run++;
      sound.hush();
      shift = null;
      enter("menu");
    },
    retry() {
      broken = false;
      hooks.onTrouble(false);
      const shot = shotNow();
      need(shot.camera, shot.frames);
    },
    apply(next: Pick<Settings, "calm" | "grain">) {
      settings = next;
    },
    show(on: boolean) {
      visible = on;
      if (!on) pause();
      wake();
    },
    dispose() {
      disposed = true;
      run++;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", hidden);
      cctv.dispose();
      film.dispose();
    },
  };
  function flush() {
    if (!shift) return;
    for (const event of shift.events.splice(0)) handle(event);
  }
}
export type Session = ReturnType<typeof createSession>;
export const TOTAL = ANOMALIES.length;
