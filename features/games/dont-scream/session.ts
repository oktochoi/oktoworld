import { FEEL } from "@/engines/scream/creature";
import { DT, Game, HARDNESS, titleOf, type Happening, type Tally } from "@/engines/scream/game";
import type { ItemId } from "@/engines/scream/items";
import { DEFAULT_PROFILE, fromDb, measureLeak, readVoice, roomTrouble, summarize, toDb, type Profile, type RoomTrouble, type VoiceTrouble } from "@/engines/scream/level";
import { DOORS } from "@/engines/scream/map";
import { LIVES, Vigil, rank, shuffler } from "@/engines/scream/vigil";
import { createInput, type Press } from "./input";
import { MicError, openMic, type Applied, type Mic, type MicTrouble } from "./mic";
import { better, read, write, type Kind, type Saved, type Settings } from "./records";
import { FUNNY, SCARY, type Scene } from "./scenes";
import { createSound, type Loop, type Sound } from "./sound";
import type { Frame, Placed, Pose, View } from "./view";

export type Phase = "menu" | "loading" | "setup" | "play" | "pause" | "turn" | "result" | "ranking" | "error";
export type Step = "ask" | "room" | "leak" | "voice" | "test";
export interface Setup {
  step: Step;
  trouble: RoomTrouble | VoiceTrouble;
  profile: Profile;
  applied: Applied | null;
  /** 지난번에 잰 목소리를 다시 쓰는지. */
  again: boolean;
}
export type Trouble = MicTrouble | "webgl" | "load";
export type PauseWhy = "asked" | "hidden" | "mic";
export interface Start {
  kind: Kind;
  mic: boolean;
  names?: string[];
  floor?: number;
}
export interface Player {
  name: string;
  round: number;
  time: number;
  peak: number;
  done: boolean;
  profile?: Profile;
}
export interface Result {
  kind: Kind;
  mic: boolean;
  won: boolean;
  /** 도중에 그만둔 판. */
  left: boolean;
  floor: number;
  title: string;
  best: boolean;
  time: number;
  peak: number;
  mean: number;
  loud: number;
  round: number;
  tally: Tally | null;
  trace: { mic: number[]; world: number[]; near: number[] };
  worst: { at: number; value: number; near: number | null } | null;
}
/** 화면이 프레임마다 읽는 값. */
export interface Hud {
  mic: number;
  db: number;
  floor: number;
  live: boolean;
  world: number;
  game: Game | null;
  vigil: Vigil | null;
  progress: number;
}
export interface Handlers {
  onPhase(p: Phase): void;
  onError(e: Trouble | null): void;
  onLoad(ratio: number): void;
  onSetup(s: Setup): void;
  onPause(w: PauseWhy): void;
  onHud(h: Hud): void;
  onSay(text: string, note?: string): void;
  onNote(note: number): void;
  onBag(): void;
  onResult(r: Result): void;
  onParty(players: Player[], turn: number): void;
  onSaved(s: Saved): void;
}
const NONE: ReadonlySet<number> = new Set();
const still = DOORS.map((d) => (d.open ? 1 : 0));
const median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

export function createSession(canvas: HTMLCanvasElement, on: Handlers, small: boolean) {
  let phase: Phase = "menu";
  let settings: Settings | null = null;
  let view: View | null = null;
  let sound: Sound | null = null;
  let mic: Mic | null = null;
  let game: Game | null = null;
  let vigil: Vigil | null = null;
  let start: Start = { kind: "escape", mic: true };
  let profile: Profile = DEFAULT_PROFILE;
  let setup: Setup = { step: "ask", trouble: "none", profile, applied: null, again: false };
  let players: Player[] = [];
  let turn = 0;
  let scenes: readonly Scene[] = SCARY;
  let next = () => 0;
  let scene: Scene | null = null;
  let sceneTime = 0;
  let cue = 0;
  let sceneFade = 1;
  let struck = 0;
  let frame = 0;
  let last = 0;
  let spare = 0;
  let ticket = 0;
  let dead = false;
  let [width, height] = [0, 0];
  /** 보정하는 동안 모은 크기(dB). */
  let heard: number[] = [];
  let top = 0;
  let outs: number[] = [];
  let ins: number[] = [];
  let clock = 0;
  let progress = 0;
  let wait = 0;
  let testNoise: Loop | null = null;
  // 연출
  let flash = 0;
  let shade: { x: number; y: number; dx: number; dy: number; t: number; long: number; yaw: number } | null = null;
  let fade = 0;
  let bob = 0;
  let shake = 0;
  let power = 0;
  let lamps = 1;
  let grabYaw = 0;
  let loops: { breath: Loop; hum: Loop; fan: Loop; motor: Loop; engine: Loop } | null = null;
  const radios = new Map<number, Loop>();
  let hint = 0;
  let hintWait = 0;
  const hud: Hud = { mic: 0, db: -120, floor: -58, live: false, world: 0, game: null, vigil: null, progress: 0 };

  const go = (p: Phase) => {
    phase = p;
    on.onPhase(p);
  };
  const fail = (e: Trouble) => {
    on.onError(e);
    go("error");
  };
  const say = (text: string, note?: string) => on.onSay(text, note);
  const input = createInput((p) => press(p));
  const calm = () => settings!.calm;
  const micLevel = () => (mic?.live ? mic.gauge.value : 0);

  // ── 장치
  async function wake() {
    if (!sound) {
      sound = createSound(small);
      sound.apply(settings!);
    }
    await sound.resume();
  }
  async function open(id: number) {
    if (view) return true;
    go("loading");
    on.onLoad(0.1);
    try {
      const { createView, NoWebGL } = await import("./view");
      if (id !== ticket || dead) return false;
      on.onLoad(0.35);
      // 그리기 전에 화면이 한 번 바뀔 틈을 준다.
      await new Promise((ok) => setTimeout(ok, 30));
      if (id !== ticket || dead) return false;
      try {
        view = createView(canvas, { small, onStep: clawed });
      } catch (error) {
        fail(error instanceof NoWebGL ? "webgl" : "load");
        return false;
      }
      view.resize(width, height);
      on.onLoad(0.8);
      await view.warm();
      if (id !== ticket || dead) return false;
      await sound?.warm();
      on.onLoad(1);
      return id === ticket && !dead;
    } catch {
      if (id === ticket) fail("load");
      return false;
    }
  }
  function closeMic() {
    mic?.close();
    mic = null;
  }
  function quiet() {
    if (loops) Object.values(loops).forEach((l) => l.stop());
    loops = null;
    radios.forEach((l) => l.stop());
    radios.clear();
    testNoise?.stop();
    testNoise = null;
  }

  // ── 시작
  async function begin(s: Start) {
    const id = ++ticket;
    start = s;
    quiet();
    closeMic();
    game = null;
    vigil = null;
    on.onError(null);
    await wake();
    if (id !== ticket || dead) return;
    if (s.names) {
      players = s.names.map((name) => ({ name, round: 0, time: 0, peak: 0, done: false }));
      turn = 0;
      on.onParty(players, 0);
    } else players = [];
    if (!(await open(id))) return;
    loopOn();
    if (players.length) return go("turn");
    if (s.mic) await prepare();
    else play();
  }
  async function prepare() {
    const id = ticket;
    const saved = read().profile;
    profile = { ...(saved ?? DEFAULT_PROFILE), sensitivity: settings!.sensitivity };
    show("ask", { again: !!saved && !players.length, applied: null });
    go("setup");
    if (mic?.live) return measure("room");
    try {
      const got = await openMic(sound!.context, sound!.tap, settings!.speaker, profile, () => {
        if (phase === "play") pause("mic");
        else if (phase === "setup") fail("missing");
      });
      if (id !== ticket || dead) return got.close();
      mic = got;
      mic.listen((hop, out) => {
        if (phase !== "setup") return;
        heard.push(toDb(hop.rms));
        top = Math.max(top, hop.peak);
        ins.push(hop.rms);
        outs.push(out);
      });
      setup.applied = got.applied;
      measure("room");
    } catch (error) {
      if (id !== ticket || dead) return;
      fail(error instanceof MicError ? error.kind : "failed");
    }
  }
  const show = (step: Step, more: Partial<Setup> = {}) => {
    setup = { ...setup, trouble: "none", profile, ...more, step };
    on.onSetup(setup);
  };
  function measure(step: Step) {
    heard = [];
    ins = [];
    outs = [];
    top = 0;
    clock = 0;
    progress = 0;
    testNoise?.stop();
    testNoise = null;
    if (step === "leak") {
      testNoise = sound!.loop("static", false);
      testNoise.set(0.5);
    }
    show(step);
  }
  let roomRms = 0;
  function measuring(dt: number) {
    if (!mic || setup.trouble !== "none") return;
    clock += dt;
    if (setup.step === "room") {
      const need = setup.again ? 2.2 : 4;
      progress = clock / need;
      if (clock < need) return;
      // 누른 소리가 섞인 처음은 버린다.
      const s = summarize(heard.slice(Math.floor(heard.length * 0.15)));
      const trouble = roomTrouble(s);
      roomRms = median(ins);
      profile = { ...profile, floor: Math.max(-90, Math.min(-22, s.high)) };
      if (profile.voice < profile.floor + 12) profile.voice = profile.floor + 12;
      if (trouble !== "none") return show("room", { trouble });
      if (settings!.speaker) return measure("leak");
      profile = { ...profile, leak: 0 };
      return setup.again ? tested() : measure("voice");
    }
    if (setup.step === "leak") {
      progress = clock / 2.4;
      if (clock < 2.4) return;
      const from = Math.floor(ins.length * 0.35);
      const leak = measureLeak(roomRms, median(ins.slice(from)), median(outs.slice(from)));
      profile = { ...profile, leak: Math.min(1, leak) };
      testNoise?.stop();
      testNoise = null;
      return setup.again ? tested() : measure("voice");
    }
    if (setup.step === "voice") {
      const got = readVoice(heard, profile.floor, top);
      // 말한 시간이 2초 남짓 쌓이면 끝낸다.
      progress = Math.min(1, got.spoken / 190);
      if (progress < 1 && clock < 12) return;
      if (got.trouble !== "none") return show("voice", { trouble: got.trouble });
      profile = { ...profile, voice: Math.min(-3, got.voice) };
      tested();
    }
  }
  function tested() {
    mic?.profile(profile);
    show("test");
  }

  // ── 놀이
  function play() {
    on.onError(null);
    if (mic) {
      mic.profile(profile);
      if (!players.length) on.onSaved(write({ profile }));
    }
    fade = 1;
    struck = shake = flash = 0;
    shade = null;
    power = 0;
    lamps = 1;
    spare = 0;
    quiet();
    view!.resetCreature();
    const s = sound!;
    loops = { breath: s.loop("breath", true), hum: s.loop("hum", false), fan: s.loop("fan", false), motor: s.loop("motor", true), engine: s.loop("engine", true) };
    if (start.kind === "escape" || start.kind === "survive") {
      vigil = null;
      game = new Game({ mode: start.kind, seed: (Math.random() * 2 ** 31) | 0, hardness: settings!.hard, floor: start.floor ?? 1, scare: settings!.scare });
      input.clear(true);
      input.aim(-0.9, -0.12);
      hint = read().trained ? 99 : 0;
      hintWait = 1.5;
    } else {
      game = null;
      vigil = new Vigil();
      scenes = start.kind === "scream" ? SCARY : FUNNY;
      next = shuffler(scenes.length, Math.random);
      stage();
    }
    go("play");
  }
  function stage() {
    scene = scenes[next()];
    sceneTime = 0;
    cue = 0;
    sceneFade = 1;
    view?.resetCreature();
  }
  function press(p: Press) {
    if (p === "pause") return phase === "pause" ? void resume() : pause("asked");
    if (phase !== "play" || !game) return;
    if (p === "act") game.act();
    else if (p === "light") {
      game.light();
      sound?.play("click", { volume: 0.35 });
    } else if (p === "use") game.use();
    else if (p === "next") game.choose(1);
    else if (p === "bag") on.onBag();
  }
  function pause(why: PauseWhy) {
    if (phase !== "play") return;
    input.clear();
    on.onPause(why);
    go("pause");
    void sound?.pause();
  }
  async function resume() {
    if (phase !== "pause") return;
    await sound?.resume();
    if (phase !== "pause") return;
    last = 0;
    go("play");
  }
  function done(won: boolean, left = false) {
    const { kind } = start;
    const v = vigil;
    const g = game;
    const withMic = !!mic;
    const level = g ? (kind === "escape" ? g.floor - (won ? 0 : 1) : g.tally.radios) : v!.round;
    const time = g ? g.time : v!.time;
    quiet();
    if (players.length) {
      Object.assign(players[turn], { round: v!.round, time: v!.time, peak: v!.peak, done: true, profile });
      closeMic();
      on.onParty([...players], turn);
      const left = players.findIndex((p) => !p.done);
      if (left < 0) {
        on.onParty(rank(players), turn);
        return go("ranking");
      }
      turn = left;
      on.onParty([...players], turn);
      return go("turn");
    }
    const kept = read();
    const how = withMic ? "mic" : "free";
    const mark = { count: level, time };
    // 한 층도 못 내려갔으면 버틴 시간으로 견준다.
    const best = !(left && kind === "escape") && time > 10 && better(kind, mark, kept.best[how][kind]);
    const nextBest = { ...kept.best, [how]: { ...kept.best[how], ...(best ? { [kind]: mark } : {}) } };
    on.onSaved(write({ plays: kept.plays + 1, trained: kept.trained || !!g, best: nextBest }));
    closeMic();
    const t = g?.tally ?? null;
    on.onResult({
      kind,
      mic: withMic,
      won,
      left,
      floor: g?.floor ?? 0,
      title: left ? "여기까지" : g ? titleOf(g, withMic) : vigilTitle(v!),
      best,
      time,
      peak: t ? t.micPeak : v!.peak,
      mean: t ? t.micSum / Math.max(1, t.micTime) : v!.sum / Math.max(1, v!.time),
      loud: t ? t.loud : v!.loud,
      round: level,
      tally: t,
      trace: t ? t.trace : { mic: v!.trace, world: [], near: [] },
      worst: t ? t.worst : v!.worst.value > 0 ? { ...v!.worst, near: null } : null,
    });
    go("result");
  }

  // ── 소리와 일
  function clawed(loud: number) {
    const at = game ? { x: game.creature.x, y: game.creature.y } : lastPose;
    if (!at || phase !== "play" || (scene?.id && start.kind === "laugh")) return;
    sound?.play((["claw1", "claw2", "claw3"] as const)[Math.floor(Math.random() * 3)], { ...at, h: 0, volume: 0.35 + loud * 0.75, rate: 0.85 + Math.random() * 0.25 });
  }
  function happen(e: Happening, g: Game) {
    const s = sound!;
    const near = { x: g.player.x, y: g.player.y };
    const where = (door: number) => ({ x: DOORS[door].cells.reduce((q, c) => q + c[0] + 0.5, 0) / DOORS[door].cells.length, y: DOORS[door].cells[0][1] + 0.5 });
    switch (e.type) {
      case "step":
        s.play((["step1", "step2", "step3"] as const)[Math.floor(Math.random() * 3)], { volume: 0.05 + e.loud / 120, rate: 0.9 + Math.random() * 0.2 });
        break;
      case "door": {
        const wide = DOORS[e.door].cells.length > 1;
        s.play(wide ? "gate" : e.by === "event" ? "slam" : e.open ? "creak" : "shut", { ...where(e.door), volume: wide ? 0.6 : e.by === "event" ? 0.55 : 0.42 });
        break;
      }
      case "locked":
        s.play("locked", { volume: 0.4 });
        say(e.door < 0 ? "비상 열쇠가 필요해요" : DOORS[e.door].lock === "power" ? (g.has("card") ? "전력이 끊겨 있어요" : "보안 카드와 전력이 필요해요") : "보안 카드가 필요해요");
        break;
      case "take":
        s.play("take", { volume: 0.4 });
        if (e.item === "note") on.onNote(e.note!);
        break;
      case "sound": {
        const { source, x, y } = e.event;
        if (source === "thrown") s.play(e.event.intensity > 50 ? "glass" : "shut", { x, y, h: 0.1, volume: 0.6 });
        if (source === "lure") s.play("lure", { x, y, h: 0.1, volume: 0.5 });
        break;
      }
      case "repair":
        s.play("ratchet", { volume: 0.5 });
        break;
      case "power":
        s.play("power", { x: 31.8, y: 23, volume: 0.8 });
        say("전력이 돌아왔어요", "북쪽 복도의 보안문이 움직여요");
        break;
      case "lift":
        if (e.state === "called") {
          s.play("click", { volume: 0.5 });
          say("승강기가 내려와요", "온 층이 울려요. 숨으세요");
        } else if (e.state === "arrived") {
          s.play("bell", { x: 18.5, y: 3, volume: 0.7 });
          s.play("gate", { x: 18.5, y: 3.4, volume: 0.5, delay: 0.3 });
          say("승강기가 도착했어요");
        } else if (e.state === "closing") s.play("gate", { x: 18.5, y: 3.4, volume: 0.6 });
        break;
      case "hide":
        s.play("locker", { volume: 0.4 });
        if (e.into) input.aim(g.player.hidden!.face);
        break;
      case "use":
        s.play(e.item === "jammer" ? "static" : e.item === "flare" ? "fizz" : "take", { volume: 0.35 });
        break;
      case "radio":
        if (!e.on) s.play("click", { volume: 0.5 });
        else say("어딘가에서 라디오가 켜졌어요");
        break;
      case "mood": {
        const at = { x: g.creature.x, y: g.creature.y };
        if (e.to === "CHASE") {
          s.play("shriek", { ...at, h: 1.1, volume: 0.75 });
          shake = Math.max(shake, 0.35);
        } else if (e.to === "LISTEN" || e.to === "LOST_TARGET") s.play("petals", { ...at, h: 1.3, volume: 0.8 });
        else if (e.to === "SEARCH" || e.to === "INVESTIGATE") s.play("croak", { ...at, h: 1, volume: 0.6 });
        break;
      }
      case "caught":
        s.play("grab", { volume: 0.62 });
        say("");
        grabYaw = Math.atan2(g.creature.x - g.player.x, -(g.creature.y - g.player.y));
        break;
      case "wake":
        fade = 1;
        view?.resetCreature();
        input.clear();
        say("가까스로 뿌리쳤어요", `남은 기회 ${g.lives}번`);
        break;
      case "scare":
        scare(e, near);
        break;
      case "escaped":
        done(true);
        break;
      case "over":
        done(false);
        break;
    }
  }
  function scare(e: Extract<Happening, { type: "scare" }>, me: { x: number; y: number }) {
    const s = sound!;
    const at = { x: e.x, y: e.y };
    const cross = () => {
      const a = Math.atan2(e.x - me.x, -(e.y - me.y)) + Math.PI / 2;
      return { dx: Math.sin(a), dy: -Math.cos(a), yaw: a };
    };
    switch (e.id) {
      case "shadow": {
        const c = cross();
        shade = { x: e.x - c.dx * 1.1, y: e.y - c.dy * 1.1, dx: (c.dx * 2.2) / 1.1, dy: (c.dy * 2.2) / 1.1, t: 0, long: 1.1, yaw: c.yaw };
        s.play("petals", { ...at, volume: 0.4 });
        break;
      }
      case "corner": {
        const c = cross();
        shade = { x: e.x + c.dx * 0.5, y: e.y + c.dy * 0.5, dx: c.dx * 0.5, dy: c.dy * 0.5, t: 0, long: 0.6, yaw: Math.atan2(me.x - e.x, -(me.y - e.y)) };
        break;
      }
      case "blink":
        flash = 1.5;
        s.play("click", { volume: 0.25 });
        break;
      case "steps":
        for (let i = 0; i < 4; i++) s.play((["step1", "step2", "step3"] as const)[i % 3], { ...at, h: 0, volume: 0.55, delay: i * 0.62, rate: 0.8 });
        break;
      case "breath":
        s.play("breath", { ...at, volume: 0.35, plain: true });
        break;
      case "announce":
        s.play("announce", { x: me.x, y: me.y - 3, h: 2.5, volume: 0.42, plain: true });
        break;
      case "blackout":
        s.play("down", { volume: 0.12, rate: 0.35 });
        break;
      case "rumble":
        s.play("groan", { ...at, volume: 0.9 });
        break;
      case "radio":
        s.play("static", { ...at, volume: 0.42 });
        break;
      case "vent":
      case "knock":
      case "phone":
        s.play(e.id, { ...at, h: e.id === "vent" ? 2.2 : 0.9, volume: 0.5 });
        break;
    }
  }
  const HINTS: { text: string; note: string; done(g: Game): boolean }[] = [
    { text: "움직여 보세요", note: small ? "왼쪽 조이스틱을 밀면 걷고, 오른쪽을 밀면 둘러봐요" : "WASD로 걷고 마우스로 둘러봐요", done: (g) => g.tally.distance > 1.6 },
    { text: "책상 위 손전등을 집으세요", note: small ? "가까이 가서 손 단추를 눌러요" : "가까이 보고 E", done: (g) => g.has("light") },
    { text: "웅크리면 발소리가 거의 안 나요", note: small ? "아래 화살표 단추" : "C 또는 Ctrl", done: (g) => g.player.crouch > 0.6 },
    { text: "녀석은 눈이 없어요", note: "마주치면 멈춰서 숨을 죽이세요. 지나갈 거예요", done: () => false },
  ];
  function teach(dt: number, g: Game) {
    if (g.status !== "play" || g.player.hidden || hint >= HINTS.length || (hintWait -= dt) > 0) return;
    if (HINTS[hint].done(g)) {
      hint++;
      hintWait = 0.8;
      return;
    }
    say(HINTS[hint].text, HINTS[hint].note);
    hintWait = 4.5;
    if (hint === HINTS.length - 1) hint++;
  }

  // ── 한 프레임
  let lastPose: { x: number; y: number } | null = null;
  function gameFrame(g: Game, dt: number): Frame {
    const { player: p, creature: k } = g;
    const s = settings!;
    const held = g.status === "grabbed";
    const wave = Math.min(1, p.speed / 2) * s.sway;
    bob += dt * p.speed * 3.3;
    shake = Math.max(0, shake - dt * 0.7);
    const jolt = (held ? Math.max(0, 1 - g.grab * 0.7) * 0.05 : shake * 0.012) * s.sway;
    let yaw = p.yaw;
    if (held) {
      input.aim(input.out.yaw + Math.atan2(Math.sin(grabYaw - input.out.yaw), Math.cos(grabYaw - input.out.yaw)) * Math.min(1, dt * 9), input.out.pitch * (1 - Math.min(1, dt * 6)));
      yaw = input.out.yaw;
    }
    const d = Math.hypot(k.x - p.x, k.y - p.y);
    const pose: Pose = {
      x: k.x,
      y: k.y,
      yaw: k.yaw,
      ear: k.ear,
      open: k.mood === "CHASE" ? 1 : k.sniff > 0 ? 0.92 : k.mood === "LISTEN" || k.mood === "LOST_TARGET" ? 0.8 : Math.max(0.1, Math.min(0.75, (k.alert - 10) / 70)),
      speed: k.speed,
      mood: k.mood,
      rise: k.sniff > 0 ? 0.62 : k.mood === "LISTEN" || k.mood === "LOST_TARGET" ? 1 : k.mood === "IDLE" ? 0.35 : 0,
    };
    if (held) {
      // 바로 앞에 얼굴을 들이민다.
      const gap = 1.95 - Math.min(0.35, g.grab * 0.5);
      [pose.x, pose.y] = [p.x + Math.sin(grabYaw) * gap, p.y - Math.cos(grabYaw) * gap];
      pose.yaw = pose.ear = grabYaw + Math.PI;
      pose.open = Math.min(1, g.grab * 3);
      pose.rise = 0.45 - p.crouch * 0.4;
      pose.speed = 0;
    }
    lastPose = pose;
    let lit = p.lit ? 1 : 0;
    if (p.lit && p.battery < 14 && !calm()) lit *= Math.sin(g.time * 31) * Math.sin(g.time * 7.7) > 0.5 ? 0.35 : 0.8;
    if (flash > 0) {
      flash -= dt;
      lit *= calm() ? 0.45 : Math.sin(flash * 38) > 0.1 ? 0.12 : 0.85;
    }
    power += ((g.power ? 1 : 0) - power) * Math.min(1, dt * (g.power ? 1.6 : 5));
    lamps += ((g.dark > 0 ? 0.05 : 1) - lamps) * Math.min(1, dt * 7);
    if (shade && (shade.t += dt) > shade.long) shade = null;
    fade = Math.max(held ? Math.min(1, Math.max(0, (g.grab - 1.5) / 0.6)) : 0, fade - dt * 0.8);
    const things: Placed[] = [];
    for (const l of g.loot) if (!l.taken) things.push({ key: `l${l.id}`, id: l.item, x: l.x, y: l.y, z: l.z, yaw: l.id, glint: true });
    g.radios.forEach((r, i) => r.on && things.push({ key: `r${i}`, id: "radio", x: r.x, y: r.y, z: 0.02, yaw: Math.atan2(p.x - r.x, p.y - r.y) * -1, glint: true }));
    g.thrown.forEach((t, i) => (!t.landed || t.ring > 0) && things.push({ key: `t${i}`, id: t.item, x: t.x, y: t.y, z: t.z, pitch: t.landed ? 0 : g.time * 9 }));
    g.flares.forEach((f, i) => f.left > 0 && things.push({ key: `f${i}`, id: "flare", x: f.x, y: f.y, z: 0 }));
    const h = p.hidden;
    return {
      eye: {
        x: h ? h.x + Math.sin(h.face) * 0.36 : p.x,
        y: h ? h.y - Math.cos(h.face) * 0.36 : p.y,
        h: 1.32 - p.crouch * 0.55 + Math.sin(bob * 2) * 0.022 * wave + (Math.random() - 0.5) * jolt,
        yaw: yaw + (Math.random() - 0.5) * jolt,
        pitch: input.out.pitch + (Math.random() - 0.5) * jolt,
        roll: Math.sin(bob) * 0.006 * wave,
        fov: s.fov + (input.out.run && p.speed > 2.6 ? 3 * s.sway : 0),
      },
      lit,
      power,
      lamps,
      doors: g.doors.map((q) => q.swing),
      gone: g.gone,
      creature: pose,
      things,
      flares: g.flares,
      shade: shade ? { x: shade.x + shade.dx * shade.t, y: shade.y + shade.dy * shade.t, yaw: shade.yaw, alpha: Math.min(1, shade.t * 8, (shade.long - shade.t) * 8) } : null,
      danger: held ? 1 : Math.min(1, (k.mood === "CHASE" ? 0.55 : 0) + Math.max(0, 1 - d / 7) * (k.alert > 30 || d < FEEL * 1.6 ? 0.6 : 0.3)),
      fade,
      gain: s.bright,
    };
  }
  function sceneFrame(v: Vigil, dt: number): Frame {
    const s = settings!;
    const one = scene!;
    sceneTime += dt;
    while (cue < one.cues.length && one.cues[cue].at <= sceneTime) {
      const c = one.cues[cue++];
      sound!.play(c.tone, c.to);
    }
    sceneFade = sceneTime > one.seconds - 0.6 ? Math.min(1, sceneFade + dt * 2) : Math.max(0, sceneFade - dt * 1.6);
    const q = one.shot(sceneTime, s.calm);
    struck = Math.max(0, struck - dt);
    const jolt = struck * 0.02 * s.sway;
    const c = q.creature;
    lastPose = c ? { x: c.x, y: c.y } : null;
    if (sceneTime > one.seconds) {
      v.round++;
      sound!.play("chime", { volume: 0.18 });
      stage();
    }
    const base: Record<string, number> = { ...q.open };
    return {
      eye: { x: q.x, y: q.y, h: q.h ?? 1.32, yaw: q.yaw + (Math.random() - 0.5) * jolt, pitch: q.pitch ?? 0, roll: (q.roll ?? 0) * s.sway, fov: 64 },
      lit: q.lit ?? 0,
      power: q.power ?? 0,
      lamps: q.lamps ?? 1,
      doors: DOORS.map((d, i) => base[d.id] ?? still[i]),
      gone: NONE,
      creature: c ? { mood: "IDLE", ear: c.yaw, open: 0.2, speed: 0, rise: 0, ...c } : null,
      things: q.toys ?? [],
      flares: [],
      shade: q.shade ?? null,
      danger: Math.max(struck, start.kind === "scream" ? (q.danger ?? 0) * 0.5 : 0),
      fade: sceneFade,
      gain: s.bright * (start.kind === "laugh" ? 1.15 : 1),
    };
  }
  /** 차림표 뒤에 깔리는 장면. 귀꽃이 멀리서 지나간다. */
  function idleFrame(t: number): Frame {
    const k = (t % 26) / 26;
    const y = 6 + k * 30;
    return { eye: { x: 13.25, y: 23.6, h: 1.25 + Math.sin(t * 0.8) * 0.012, yaw: Math.sin(t * 0.13) * 0.05, pitch: 0.01, roll: 0, fov: 60 }, lit: 0.55, power: 0, lamps: 1, doors: still, gone: NONE, creature: { x: 12.8, y: Math.min(17.4, y), yaw: Math.PI, ear: Math.PI + Math.sin(t * 0.5) * 0.3, open: y > 17.4 ? 0.9 : 0.15, speed: y > 17.4 ? 0 : 1.15, mood: "PATROL", rise: y > 17.4 ? 1 : 0 }, things: [], flares: [], shade: null, danger: 0, fade: Math.max(0, 1 - k * 12, (k - 0.93) * 14), gain: 0.85 };
  }

  function tick(now: number) {
    if (dead) return;
    frame = requestAnimationFrame(tick);
    if (document.hidden || !view || !settings) return;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
    last = now;
    hud.mic = micLevel();
    hud.db = mic?.gauge.db ?? -120;
    hud.floor = mic?.gauge.floor ?? profile.floor;
    hud.live = !!mic?.live;
    if (phase === "setup") {
      measuring(dt);
      hud.progress = progress;
      hud.world = 0;
      hud.game = null;
      hud.vigil = null;
      on.onHud(hud);
    }
    if (phase === "play" && game) {
      const g = game;
      const c = input.read(dt, settings.look);
      if (g.player.hidden) {
        // 사물함 안에서는 문틈으로만 본다.
        const off = Math.atan2(Math.sin(c.yaw - g.player.hidden.face), Math.cos(c.yaw - g.player.hidden.face));
        input.aim(g.player.hidden.face + Math.max(-0.55, Math.min(0.55, off)), Math.max(-0.4, Math.min(0.4, c.pitch)));
      }
      spare = Math.min(0.1, spare + dt);
      while (spare >= DT && phase === "play") {
        g.step(c, hud.mic);
        spare -= DT;
        for (const e of g.events.splice(0)) happen(e, g);
      }
      if ((phase as Phase) !== "play") return;
      teach(dt, g);
      const f = gameFrame(g, dt);
      sound!.listener(f.eye.x, f.eye.y, f.eye.h, f.eye.yaw, f.eye.pitch, g.shut);
      noises(g, f, dt);
      view.render(f, dt);
      hud.world = g.world;
      hud.game = g;
      hud.vigil = null;
      on.onHud(hud);
      return;
    }
    if (phase === "play" && vigil) {
      if (vigil.step(dt, hud.mic)) {
        struck = 1;
        sound!.play(start.kind === "scream" ? "shriek" : "honk", { volume: 0.4 });
        say(vigil.done ? "들켰어요" : "소리가 새어 나왔어요", vigil.done ? "" : `남은 기회 ${vigil.lives}번`);
        if (vigil.done) return done(false);
      }
      const f = sceneFrame(vigil, dt);
      sound!.listener(f.eye.x, f.eye.y, f.eye.h, f.eye.yaw, 0, (d) => f.doors[d] < 0.5);
      loops?.breath.set(start.kind === "scream" && lastPose ? 0.4 : 0, lastPose?.x, lastPose?.y);
      loops?.hum.set(start.kind === "scream" ? 0.4 : 0.12);
      sound!.ambient(dt, start.kind === "scream" ? 0.25 + f.danger * 0.6 : 0, false, start.kind === "laugh");
      view.render(f, dt);
      hud.world = 0;
      hud.game = null;
      hud.vigil = vigil;
      on.onHud(hud);
      return;
    }
    if (phase === "pause") return;
    // 차림표와 보정, 결과 뒤에는 절반만 그린다.
    if ((wait -= dt) > 0) return;
    wait = 0.03;
    view.render(idleFrame(now / 1000), 0.033, false);
  }
  function noises(g: Game, f: Frame, dt: number) {
    const s = sound!;
    const { creature: k, player: p } = g;
    const d = Math.hypot(k.x - p.x, k.y - p.y);
    const l = loops!;
    l.breath.set(k.deaf > 5 && g.time < 1 ? 0 : k.mood === "CHASE" ? 0.85 : 0.55, f.creature!.x, f.creature!.y, k.mood === "CHASE" ? 1.35 : 1);
    l.hum.set(0.42);
    l.fan.set(0.13 + power * 0.12);
    l.motor.set(g.lift.state === "coming" ? 0.5 + (1 - g.lift.left / 50) * 0.35 : 0, 18.5, 2);
    l.engine.set(g.power ? 0.55 : 0, 31.8, 23, 1);
    g.radios.forEach((r, i) => {
      let at = radios.get(i);
      if (r.on && !at) radios.set(i, (at = s.loop("waltz", true)));
      if (at) at.set(r.on ? 0.22 + Math.min(0.4, r.for * 0.01) : 0, r.x, r.y);
      if (!r.on && at) {
        at.stop();
        radios.delete(i);
      }
    });
    const tension = Math.max(0, 1 - d / 11) * 0.75 + (k.mood === "CHASE" ? 0.35 : 0) + (p.hidden ? 0.12 : 0) + (g.lift.state === "coming" ? 0.12 : 0);
    s.ambient(dt, Math.min(1, tension), k.mood === "CHASE", false);
  }
  function loopOn() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  return {
    input,
    apply(s: Settings) {
      settings = s;
      sound?.apply(s);
      if (profile.sensitivity !== s.sensitivity) {
        profile = { ...profile, sensitivity: s.sensitivity };
        if (mic) mic.gauge.profile = profile;
        if (phase === "setup") show(setup.step, { trouble: setup.trouble });
      }
    },
    resize(w: number, h: number) {
      [width, height] = [w, h];
      view?.resize(w, h);
    },
    begin,
    /** 보정을 처음부터. */
    remeasure() {
      setup.again = false;
      measure("room");
    },
    /** 그래도 이대로 한다. */
    accept() {
      if (setup.step === "room") {
        if (settings!.speaker) return measure("leak");
        return setup.again ? tested() : measure("voice");
      }
      if (setup.step === "voice") {
        const got = readVoice(heard, profile.floor, top);
        profile = { ...profile, voice: Math.min(-3, got.voice) };
      }
      tested();
    },
    play,
    pause,
    resume,
    /** 지금 판을 그만두고 결과를 본다. */
    quit() {
      if (phase === "pause" && (game || vigil)) {
        void sound?.resume();
        done(false, true);
      }
    },
    /** 마이크를 잃었을 때. 다시 잇거나 마이크 없이 이어 한다. */
    async rejoin() {
      const id = ticket;
      closeMic();
      await sound?.resume();
      try {
        const got = await openMic(sound!.context, sound!.tap, settings!.speaker, profile, () => pause("mic"));
        if (id !== ticket || dead) return got.close();
        mic = got;
        void resume();
      } catch (error) {
        fail(error instanceof MicError ? error.kind : "failed");
      }
    },
    /** 마이크 없이 이어 한다. 기록도 마이크 없는 쪽에 남는다. */
    forgo: closeMic,
    /** 다음 사람의 차례. */
    async ready() {
      await wake();
      await prepare();
    },
    menu() {
      ticket++;
      quiet();
      closeMic();
      game = null;
      vigil = null;
      on.onError(null);
      void sound?.pause();
      go("menu");
    },
    /** 가방에서 고른 도구. */
    pick(item: ItemId) {
      if (game?.has(item)) game.tool = item;
    },
    get mic() {
      return mic;
    },
    get view() {
      return view;
    },
    get game() {
      return game;
    },
    get profile() {
      return profile;
    },
    get sound() {
      return sound;
    },
    dispose() {
      dead = true;
      ticket++;
      cancelAnimationFrame(frame);
      quiet();
      closeMic();
      view?.dispose();
      view = null;
      void sound?.close();
      sound = null;
      game = null;
    },
  };
}
export type Session = ReturnType<typeof createSession>;
function vigilTitle(v: Vigil) {
  if (v.peak < 25 && v.round >= 3) return "무소음 인간";
  if (v.round >= 12) return "침묵의 달인";
  if (v.round >= 6) return "흔들리지 않는 사람";
  if (v.loud >= LIVES && v.round < 2) return "인간 데시벨";
  return "솔직한 관객";
}
export { HARDNESS, fromDb };
