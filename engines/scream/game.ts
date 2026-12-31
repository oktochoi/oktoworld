import { createRandom, type Random } from "../random.ts";
import { Creature, FEEL, type Skill } from "./creature.ts";
import { Director, type ScareId } from "./events.ts";
import { hear, radiusOf, type SoundEvent, type Source } from "./hearing.ts";
import { NOTES, STASH, TOOLS, scatter, type ItemId, type Loot } from "./items.ts";
import { DOORS, H, HIDES, PROPS, SPOTS, W, at, facility, pick, roomAt, type Hide } from "./map.ts";
import { sees, settle } from "./nav.ts";

export type Mode = "escape" | "survive";
export type Hardness = "soft" | "normal" | "nightmare";
export const HARDNESS: Record<Hardness, { name: string; note: string; ear: number; pace: number; stubborn: number; lives: number; drain: number }> = {
  soft: { name: "순한 밤", note: "세 번까지 버텨요", ear: 27, pace: 0.86, stubborn: 2, lives: 3, drain: 0.7 },
  normal: { name: "보통 밤", note: "한 번은 뿌리쳐요", ear: 21, pace: 1, stubborn: 3, lives: 2, drain: 1 },
  nightmare: { name: "악몽", note: "잡히면 끝나요", ear: 15, pace: 1.1, stubborn: 5, lives: 1, drain: 1.3 },
};
export const DT = 1 / 60;
export const SPEED = { crouch: 1.1, walk: 2.05, run: 3.6 };
/** 발소리의 크기. 웅크리면 바로 옆에서도 거의 안 들린다. */
export const STEP = { crouch: 11, walk: 29, run: 52 };
export const REACH = 1.9;
export const LIFT_WAIT = 50;
/** 마이크가 이보다 작으면 게임 속 소리로 치지 않는다. */
export const HUSH = 12;

export interface Controls {
  /** 오른쪽과 앞쪽. -1~1. */
  x: number;
  y: number;
  yaw: number;
  pitch: number;
  run: boolean;
  crouch: boolean;
  /** 누르고 있는지. 발전기를 고칠 때 쓴다. */
  hold: boolean;
}
export const STILL: Controls = { x: 0, y: 0, yaw: 0, pitch: 0, run: false, crouch: false, hold: false };
export interface DoorState {
  /** 0 닫힘, 1 열림. */
  swing: number;
  want: boolean;
  locked: boolean;
}
export interface Thrown {
  item: "bottle" | "lure";
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** 유인기가 울릴 남은 시간. */
  ring: number;
  landed: boolean;
}
export type Focus =
  | { kind: "loot"; loot: Loot }
  | { kind: "door"; door: number }
  | { kind: "hide"; hide: Hide }
  | { kind: "engine" }
  | { kind: "call" }
  | { kind: "ride" }
  | { kind: "stash" }
  | { kind: "radio"; radio: number };
export type Happening =
  | { type: "sound"; event: SoundEvent; heard: number }
  | { type: "door"; door: number; open: boolean; by: "me" | "it" | "event" }
  | { type: "locked"; door: number }
  | { type: "take"; item: ItemId; note?: number }
  | { type: "step"; loud: number }
  | { type: "power" }
  | { type: "repair" }
  | { type: "lift"; state: "called" | "arrived" | "closing" | "left" }
  | { type: "scare"; id: ScareId; x: number; y: number }
  | { type: "mood"; from: string; to: string }
  | { type: "caught"; left: number }
  | { type: "wake" }
  | { type: "hide"; into: boolean }
  | { type: "use"; item: ItemId }
  | { type: "radio"; on: boolean; radio: number }
  | { type: "escaped" }
  | { type: "over" };
export interface Tally {
  time: number;
  distance: number;
  /** 게이지가 60을 넘은 횟수. */
  loud: number;
  micPeak: number;
  micSum: number;
  micTime: number;
  chases: number;
  shaken: number;
  /** 1초에 네 번 적는 소음. 마이크와 게임 속 소리를 따로 둔다. 목소리 자체는 어디에도 남지 않는다. */
  trace: { mic: number[]; world: number[]; near: number[] };
  worst: { at: number; value: number; near: number } | null;
  taken: ItemId[];
  notes: number[];
  radios: number;
  thrown: number;
}
export interface Setup {
  mode: Mode;
  seed: number;
  hardness: Hardness;
  floor?: number;
  /** 0~3. */
  scare?: number;
}

export class Game {
  readonly mode: Mode;
  readonly hardness: Hardness;
  readonly floor: number;
  readonly random: Random;
  readonly player = { x: 5.8, y: 6.6, yaw: 0.6, pitch: 0, speed: 0, crouch: 0, lit: false, battery: 100, hidden: null as Hide | null, stride: 0 };
  readonly creature: Creature;
  readonly director: Director;
  readonly doors: DoorState[] = DOORS.map((d) => ({ swing: d.open ? 1 : 0, want: d.open, locked: d.lock !== "none" }));
  readonly loot: Loot[];
  readonly bag: Partial<Record<ItemId, number>> = {};
  readonly events: Happening[] = [];
  readonly thrown: Thrown[] = [];
  readonly flares: { x: number; y: number; left: number }[] = [];
  readonly gone = new Set<number>();
  readonly tally: Tally = { time: 0, distance: 0, loud: 0, micPeak: 0, micSum: 0, micTime: 0, chases: 0, shaken: 0, trace: { mic: [], world: [], near: [] }, worst: null, taken: [], notes: [], radios: 0, thrown: 0 };
  readonly lift = { state: "idle" as "idle" | "coming" | "here" | "closing" | "left", left: 0 };
  readonly radios: { x: number; y: number; on: boolean; for: number }[] = [];
  status: "play" | "grabbed" | "escaped" | "over" = "play";
  time = 0;
  power = false;
  /** 정전 연출의 남은 시간. */
  dark = 0;
  repair = 0;
  stash = false;
  tool: ItemId | null = null;
  lives: number;
  /** 0~100. 마이크와 게임 속 소리. */
  mic = 0;
  world = 0;
  focus: Focus | null = null;
  grab = 0;
  private nextId = 1;
  private micWait = 0;
  private traceWait = 0;
  private wasLoud = false;
  private radioWait = 8;
  private hum = 0;
  private wasChase = false;
  private readonly crossed = new Float64Array(DOORS.length).fill(-1);

  constructor({ mode, seed, hardness, floor = 1, scare = 2 }: Setup) {
    this.mode = mode;
    this.hardness = hardness;
    this.floor = floor;
    this.random = createRandom(seed);
    const h = HARDNESS[hardness];
    const deep = floor - 1;
    const skill: Skill = { ear: Math.max(9, h.ear - deep * 1.5), pace: Math.min(1.35, h.pace + deep * 0.04), stubborn: h.stubborn + Math.min(4, deep) };
    this.lives = h.lives;
    const [cx, cy] = pick(this.random, [[23.5, 22.5], [24, 14], [18.5, 25], [23.5, 8.5]] as const);
    this.creature = new Creature(this.random, cx, cy, skill);
    this.director = new Director(this.random, scare);
    this.loot = scatter(this.random, floor);
    if (mode === "survive") {
      this.doors.forEach((d, i) => {
        if (DOORS[i].lock === "card") d.locked = false;
      });
      this.give("light");
      this.give("map");
      this.loot.forEach((l) => {
        if (["light", "map", "card", "part", "key", "note"].includes(l.item)) l.taken = true;
      });
      this.player.lit = true;
    }
  }
  private emit(e: Happening) {
    this.events.push(e);
  }
  readonly shut = (door: number) => this.doors[door].swing < 0.55;
  /** 괴물은 잠긴 문을 열지 못한다. */
  private readonly pass = (door: number) => !this.doors[door].locked && !(DOORS[door].id === "lift");
  passed(door: number) {
    const [x, y] = DOORS[door].cells[0];
    return this.crossed[door] > 0 && this.time - this.crossed[door] < 9 && this.time - this.crossed[door] > 1.2 && Math.hypot(x + 0.5 - this.player.x, y + 0.5 - this.player.y) > 2;
  }
  clear(x: number, y: number) {
    return sees(this.player.x, this.player.y, x, y, this.shut);
  }
  has = (item: ItemId) => (this.bag[item] ?? 0) > 0;
  private give(item: ItemId) {
    this.bag[item] = (this.bag[item] ?? 0) + 1;
    if (TOOLS.includes(item) && !this.tool) this.tool = item;
  }

  /** 게임 속 소리를 낸다. 괴물의 귀까지 가는 길은 여기서만 이어진다. */
  sound(x: number, y: number, intensity: number, source: Source, duration = 0.2) {
    const event: SoundEvent = { id: this.nextId++, x, y, intensity, duration, at: this.time, source, radius: radiusOf(intensity, this.creature.skill.ear) };
    if (source !== "voice" && source !== "event" && source !== "machine" && source !== "radio" && source !== "lure" && source !== "thrown") this.world = Math.max(this.world, intensity);
    const before = this.creature.mood;
    // 돌아가는 발전기 곁에서는 작은 소리가 묻힌다.
    const roar = this.power ? hear({ x: 31.8, y: 23, intensity: 58 }, this.creature.x, this.creature.y, this.shut).level * 0.5 : 0;
    const heard = this.creature.listen(roar && source !== "machine" ? { ...event, intensity: Math.max(0, intensity - roar) } : event, { time: this.time, shut: this.shut, pass: this.pass, push: this.push });
    this.emit({ type: "sound", event, heard });
    this.watch(before);
    return heard;
  }
  private watch(before: string) {
    const { mood } = this.creature;
    if (mood === before) return;
    this.emit({ type: "mood", from: before, to: mood });
    if (mood === "CHASE") this.wasChase = true;
    if (this.wasChase && (mood === "RETURN" || mood === "PATROL")) {
      this.wasChase = false;
      this.tally.shaken++;
    }
  }
  private readonly push = (door: number) => {
    const d = this.doors[door];
    if (d.want || d.locked) return;
    d.want = true;
    this.emit({ type: "door", door, open: true, by: "it" });
  };

  // ── 한 걸음
  step(c: Controls, mic: number) {
    if (this.status === "over" || this.status === "escaped") return;
    const { player: p, tally } = this;
    this.time += DT;
    tally.time = this.time;
    this.mic = mic;
    this.world = Math.max(0, this.world - DT * 55);
    p.yaw = c.yaw;
    p.pitch = c.pitch;
    this.doors.forEach((d) => (d.swing = Math.max(0, Math.min(1, d.swing + (d.want ? DT : -DT) * 1.7))));
    if (this.status === "grabbed") return this.struggle();
    this.move(c);
    this.hearMic(mic);
    this.fly();
    this.machines(c);
    const scare = this.director.step(DT, this);
    if (scare) this.frighten(scare.scare.id, scare.x, scare.y, scare.scare.noise);
    const before = this.creature.mood;
    const d = Math.hypot(this.creature.x - p.x, this.creature.y - p.y);
    const near = d < FEEL ? { x: p.x, y: p.y, stirring: p.speed > 0.35 || mic > HUSH + 6, hidden: !!p.hidden } : null;
    this.creature.step(DT, { time: this.time, shut: this.shut, pass: this.pass, push: this.push }, near);
    // 사물함 안에서도 소리를 내면 문이 열린다.
    if (p.hidden && d < 1.7 && mic > 24 && this.creature.deaf <= 0 && this.creature.mood !== "ATTACK") this.creature.turn("ATTACK");
    this.watch(before);
    if (this.creature.mood === "ATTACK") {
      this.status = "grabbed";
      this.grab = 0;
      this.lives--;
      this.emit({ type: "caught", left: this.lives });
    }
    this.focus = this.look();
    this.record(mic, d);
  }
  private move(c: Controls) {
    const { player: p } = this;
    p.crouch += ((c.crouch ? 1 : 0) - p.crouch) * Math.min(1, DT * 10);
    if (p.hidden) {
      p.speed = 0;
      return;
    }
    const push = Math.min(1, Math.hypot(c.x, c.y));
    const pace = c.crouch ? "crouch" : c.run && c.y > 0.1 ? "run" : "walk";
    const goal = push * SPEED[pace];
    p.speed += (goal - p.speed) * Math.min(1, DT * 9);
    if (push > 0.01 || p.speed > 0.02) {
      const angle = c.yaw + (push > 0.01 ? Math.atan2(c.x, c.y) : this.lastBearing);
      if (push > 0.01) this.lastBearing = Math.atan2(c.x, c.y);
      const [ox, oy] = [p.x, p.y];
      p.x += Math.sin(angle) * p.speed * DT;
      this.collide();
      p.y -= Math.cos(angle) * p.speed * DT;
      this.collide();
      const moved = Math.hypot(p.x - ox, p.y - oy);
      this.tally.distance += moved;
      p.stride += moved;
      const length = pace === "run" ? 1.25 : pace === "crouch" ? 0.7 : 0.95;
      if (p.stride > length) {
        p.stride = 0;
        // 천천히 밀면 조용히 걷는다.
        const loud = STEP[pace] * (0.6 + 0.4 * push);
        this.emit({ type: "step", loud });
        this.sound(p.x, p.y, loud, "step", 0.1);
      }
      const gate = facility.door[at(Math.floor(p.x), Math.floor(p.y))];
      if (gate >= 0) this.crossed[gate] = this.time;
    }
    if (p.lit) {
      p.battery = Math.max(0, p.battery - (DT / 2.6) * HARDNESS[this.hardness].drain);
      if (!p.battery) p.lit = false;
    }
  }
  private lastBearing = 0;
  /** 원과 네모. 벽과 닫힌 문의 칸, 가구를 밀어낸다. */
  private collide(r = 0.28) {
    const { player: p } = this;
    const out = (x0: number, y0: number, x1: number, y1: number) => {
      const nx = Math.max(x0, Math.min(x1, p.x));
      const ny = Math.max(y0, Math.min(y1, p.y));
      const [dx, dy] = [p.x - nx, p.y - ny];
      const d = Math.hypot(dx, dy);
      if (d >= r) return;
      if (d > 1e-6) {
        p.x = nx + (dx / d) * r;
        p.y = ny + (dy / d) * r;
        return;
      }
      const sides = [p.x - x0, x1 - p.x, p.y - y0, y1 - p.y];
      const k = sides.indexOf(Math.min(...sides));
      if (k === 0) p.x = x0 - r;
      else if (k === 1) p.x = x1 + r;
      else if (k === 2) p.y = y0 - r;
      else p.y = y1 + r;
    };
    const [cx, cy] = [Math.floor(p.x), Math.floor(p.y)];
    PROPS.forEach((q, i) => {
      if (!this.gone.has(i) && Math.abs(q.x + q.w / 2 - p.x) < q.w / 2 + r && Math.abs(q.y + q.h / 2 - p.y) < q.h / 2 + r) out(q.x, q.y, q.x + q.w, q.y + q.h);
    });
    for (let y = cy - 1; y <= cy + 1; y++)
      for (let x = cx - 1; x <= cx + 1; x++) {
        const cell = at(x, y);
        if (x < 0 || y < 0 || x >= W || y >= H || facility.wall[cell]) {
          out(x, y, x + 1, y + 1);
          continue;
        }
        const gate = facility.door[cell];
        // 문은 칸의 가운데에 얇게 서 있다.
        if (gate < 0 || !this.shut(gate)) continue;
        if (DOORS[gate].along === "x") out(x, y + 0.42, x + 1, y + 0.58);
        else out(x + 0.42, y, x + 0.58, y + 1);
      }
  }
  private hearMic(mic: number) {
    const { tally } = this;
    tally.micPeak = Math.max(tally.micPeak, mic);
    tally.micSum += mic * DT;
    tally.micTime += DT;
    if (mic > 60 && !this.wasLoud) tally.loud++;
    this.wasLoud = mic > (this.wasLoud ? 45 : 60);
    if ((this.micWait -= DT) > 0 || mic < HUSH) return;
    this.micWait = 0.2;
    // 사물함의 철판이 조금 막아 준다.
    this.sound(this.player.x, this.player.y, this.player.hidden ? mic * 0.8 : mic, "voice");
  }
  private fly() {
    for (const t of this.thrown) {
      if (!t.landed) {
        t.vz -= 9.8 * DT * 0.8;
        const [nx, ny] = [t.x + t.vx * DT, t.y + t.vy * DT];
        const cell = at(Math.floor(nx), Math.floor(ny));
        const gate = facility.door[cell];
        if (facility.wall[cell] || (gate >= 0 && this.shut(gate))) {
          t.vx *= -0.25;
          t.vy *= -0.25;
          if (t.item === "bottle") t.z = Math.min(t.z, 0);
        } else [t.x, t.y] = [nx, ny];
        t.z += t.vz * DT;
        if (t.z > 0.04) continue;
        t.z = 0.04;
        t.landed = true;
        this.sound(t.x, t.y, t.item === "bottle" ? 66 : 34, "thrown", 0.5);
      } else if (t.ring > 0) {
        const before = Math.ceil(t.ring / 0.8);
        t.ring -= DT;
        if (Math.ceil(t.ring / 0.8) !== before) this.sound(t.x, t.y, 74, "lure", 0.4);
      }
    }
  }
  private machines(c: Controls) {
    const { lift, player: p } = this;
    this.dark = Math.max(0, this.dark - DT);
    for (const f of this.flares) f.left -= DT;
    if (c.hold && this.focus?.kind === "engine" && !this.power && (this.bag.part ?? 0) >= 3) {
      const before = Math.floor(this.repair);
      this.repair += DT;
      if (Math.floor(this.repair) !== before) {
        this.emit({ type: "repair" });
        this.sound(31.8, 23, 50, "machine", 0.5);
      }
      if (this.repair >= 5) this.start();
    }
    if (this.power && (this.hum -= DT) <= 0) {
      this.hum = 6;
      this.sound(31.8, 23, 40, "machine", 6);
    }
    if (lift.state === "coming") {
      const before = Math.ceil(lift.left / 5);
      lift.left -= DT;
      if (Math.ceil(lift.left / 5) !== before) this.sound(18.5, 2, 52, "machine", 2);
      if (lift.left <= 0) {
        lift.state = "here";
        this.doors[DOORS.findIndex((d) => d.id === "lift")].want = true;
        this.emit({ type: "lift", state: "arrived" });
        this.sound(18.5, 2.5, 66, "machine", 1);
      }
    } else if (lift.state === "closing") {
      lift.left -= DT;
      const inside = roomAt(p.x, p.y)?.id === "lift";
      const door = this.doors[DOORS.findIndex((d) => d.id === "lift")];
      if (!inside) {
        lift.state = "here";
        door.want = true;
      } else if (lift.left <= 0 && this.shut(DOORS.findIndex((d) => d.id === "lift"))) {
        lift.state = "left";
        this.status = "escaped";
        this.emit({ type: "lift", state: "left" });
        this.emit({ type: "escaped" });
      }
    }
    if (this.mode === "survive") this.radio();
  }
  private start() {
    this.power = true;
    this.emit({ type: "power" });
    this.sound(31.8, 23, 80, "machine", 2);
  }
  /** 오래 버티기. 어딘가의 라디오가 켜지고, 그대로 두면 녀석이 온다. 끌수록 빨라진다. */
  private radio() {
    for (const [i, r] of this.radios.entries()) {
      if (!r.on) continue;
      const before = Math.floor(r.for / 1.6);
      r.for += DT;
      if (Math.floor(r.for / 1.6) !== before) this.sound(r.x, r.y, Math.min(70, 36 + r.for * 1.1), "radio", 1.4);
      if (r.for > 70) {
        r.on = false;
        this.emit({ type: "radio", on: false, radio: i });
      }
    }
    if ((this.radioWait -= DT) > 0) return;
    const level = this.level;
    this.radioWait = Math.max(14, 38 - level * 2.5);
    this.creature.skill = { ...this.creature.skill, ear: Math.max(8, HARDNESS[this.hardness].ear - level), pace: Math.min(1.4, HARDNESS[this.hardness].pace + level * 0.025) };
    if (this.radios.filter((r) => r.on).length >= 3) return;
    const open = SPOTS.filter((s) => Math.hypot(s.x - this.player.x, s.y - this.player.y) > 7 && !this.radios.some((r) => r.on && r.x === s.x));
    const s = pick(this.random, open);
    this.radios.push({ x: s.x, y: s.y, on: true, for: 0 });
    this.emit({ type: "radio", on: true, radio: this.radios.length - 1 });
    // 쓸 것이 떨어지지 않게 가끔 채워 둔다.
    const again = this.loot.filter((l) => l.taken && TOOLS.includes(l.item));
    if (again.length) pick(this.random, again).taken = false;
  }
  get level() {
    return 1 + this.tally.radios;
  }
  private frighten(id: ScareId, x: number, y: number, noise?: number) {
    if (id === "slam") {
      const door = this.doors.findIndex((d, i) => d.want && !d.locked && this.passed(i));
      if (door < 0) return;
      this.doors[door].want = false;
      [x, y] = [DOORS[door].cells[0][0] + 0.5, DOORS[door].cells[0][1] + 0.5];
      this.emit({ type: "door", door, open: false, by: "event" });
    }
    if (id === "vanish") {
      const list = PROPS.map((q, i) => ({ q, i })).filter(({ q, i }) => q.loose && !this.gone.has(i) && Math.hypot(q.x - this.player.x, q.y - this.player.y) > 6 && !this.clear(q.x + q.w / 2, q.y + q.h / 2));
      if (!list.length) return;
      this.gone.add(pick(this.random, list).i);
    }
    if (id === "blackout") this.dark = 7;
    this.emit({ type: "scare", id, x, y });
    if (noise) this.sound(x, y, noise, "event", 0.6);
  }
  /** 붙잡힌 동안. 목숨이 남았으면 뿌리치고 멀리서 깨어난다. */
  private struggle() {
    this.grab += DT;
    if (this.grab < 2.2) return;
    if (this.lives <= 0) {
      this.status = "over";
      this.emit({ type: "over" });
      return;
    }
    const { player: p, creature: k } = this;
    const homes = [[3.6, 4.6], [18.5, 16.5], [9.5, 22.5], [18.5, 23.5], [23.6, 5]] as const;
    const far = [...homes].sort((a, b) => Math.hypot(b[0] - k.x, b[1] - k.y) - Math.hypot(a[0] - k.x, a[1] - k.y));
    const [x, y] = far[Math.floor(this.random() * 2)];
    [p.x, p.y] = [x, y];
    p.hidden = null;
    p.speed = 0;
    k.turn("RETURN");
    k.path = [];
    k.heard = null;
    k.alert = 0;
    k.deaf = 6;
    this.status = "play";
    this.emit({ type: "wake" });
  }
  private record(mic: number, d: number) {
    const { trace } = this.tally;
    this.tally.chases = this.creature.chases;
    const risk = Math.max(mic, this.world) * 0.6 + Math.max(0, 40 - d * 5);
    if (!this.tally.worst || risk > this.tally.worst.value) this.tally.worst = { at: this.time, value: risk, near: d };
    if ((this.traceWait -= DT) > 0) return;
    this.traceWait = 0.25;
    trace.mic.push(Math.round(mic));
    trace.world.push(Math.round(this.world));
    trace.near.push(Math.round(d * 10) / 10);
  }

  // ── 손
  private look(): Focus | null {
    const { player: p } = this;
    if (p.hidden) return { kind: "hide", hide: p.hidden };
    let best: Focus | null = null;
    let least = 1;
    const eye = 1.32 - p.crouch * 0.55;
    const see = (x: number, y: number, z: number, focus: Focus, reach = REACH, wide = 0.42) => {
      const [dx, dy] = [x - p.x, y - p.y];
      const d = Math.hypot(dx, dy);
      if (d > reach) return;
      const turn = Math.atan2(dx, -dy) - p.yaw;
      const side = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
      const up = Math.abs(Math.atan2(z - eye, d) - p.pitch);
      const off = Math.hypot(side, up * 0.6) * (d < 0.8 ? 0.6 : 1);
      if (off > wide + 0.25 / Math.max(0.6, d) || off / 1.4 + d * 0.12 > least) return;
      least = off / 1.4 + d * 0.12;
      best = focus;
    };
    for (const loot of this.loot) if (!loot.taken) see(loot.x, loot.y, loot.z, { kind: "loot", loot });
    this.radios.forEach((r, radio) => r.on && see(r.x, r.y, 0.4, { kind: "radio", radio }));
    DOORS.forEach((d, door) => {
      if (d.id === "lift") return;
      const x = d.cells.reduce((s, c) => s + c[0] + 0.5, 0) / d.cells.length;
      const y = d.cells.reduce((s, c) => s + c[1] + 0.5, 0) / d.cells.length;
      see(x, y, 1.1, { kind: "door", door }, d.cells.length > 1 ? 2.6 : REACH, 0.5);
    });
    for (const hide of HIDES) see(hide.x + Math.sin(hide.face) * 0.35, hide.y - Math.cos(hide.face) * 0.35, 1.1, { kind: "hide", hide }, 1.7, 0.5);
    if (this.mode === "escape") {
      if (!this.power) see(31.8, 23.1, 0.9, { kind: "engine" }, 2.9, 0.7);
      if (this.lift.state === "idle") see(20.6, 4.02, 1.15, { kind: "call" }, 2);
      if (this.lift.state === "here" && roomAt(p.x, p.y)?.id === "lift") best = { kind: "ride" };
      if (!this.stash) see(8.8, 2.6, 1, { kind: "stash" }, 1.8);
    }
    return best;
  }
  /** E. 무엇이 일어났는지는 events로 알린다. */
  act() {
    const { focus, player: p } = this;
    if (this.status !== "play" || !focus) return;
    switch (focus.kind) {
      case "loot": {
        const { loot } = focus;
        loot.taken = true;
        if (loot.item === "note") this.tally.notes.push(loot.note!);
        this.give(loot.item);
        this.tally.taken.push(loot.item);
        if (loot.item === "light") p.lit = true;
        this.emit({ type: "take", item: loot.item, note: loot.note });
        this.sound(p.x, p.y, 14, "step");
        break;
      }
      case "door":
        this.toggle(focus.door);
        break;
      case "hide":
        if (p.hidden) {
          const h = p.hidden;
          p.hidden = null;
          p.x = h.x + Math.sin(h.face) * 0.85;
          p.y = h.y - Math.cos(h.face) * 0.85;
          this.emit({ type: "hide", into: false });
        } else {
          p.hidden = focus.hide;
          [p.x, p.y] = [focus.hide.x, focus.hide.y];
          this.emit({ type: "hide", into: true });
        }
        this.sound(p.x, p.y, 27, "locker");
        break;
      case "call":
        this.lift.state = "coming";
        this.lift.left = LIFT_WAIT;
        this.emit({ type: "lift", state: "called" });
        this.sound(18.5, 2, 58, "machine", 2);
        break;
      case "ride":
        this.lift.state = "closing";
        this.lift.left = 2.4;
        this.doors[DOORS.findIndex((d) => d.id === "lift")].want = false;
        this.emit({ type: "lift", state: "closing" });
        this.sound(18.5, 2.5, 48, "machine", 2);
        break;
      case "stash":
        if (!this.has("key")) {
          this.emit({ type: "locked", door: -1 });
          break;
        }
        this.stash = true;
        this.bag.key = 0;
        for (const item of STASH) {
          this.give(item);
          this.tally.taken.push(item);
          this.emit({ type: "take", item });
        }
        break;
      case "radio": {
        this.radios[focus.radio].on = false;
        this.tally.radios++;
        this.emit({ type: "radio", on: false, radio: focus.radio });
        break;
      }
    }
  }
  private toggle(door: number) {
    const d = this.doors[door];
    const def = DOORS[door];
    const [x, y] = [def.cells[0][0] + def.cells.length / 2 - (def.along === "y" ? def.cells.length / 2 - 0.5 : 0), def.cells[0][1] + 0.5];
    if (d.locked) {
      const open = def.lock === "card" ? this.has("card") : def.lock === "power" && this.has("card") && this.power;
      if (!open) {
        this.emit({ type: "locked", door });
        this.sound(x, y, 24, "door");
        return;
      }
      d.locked = false;
    }
    d.want = !d.want;
    this.emit({ type: "door", door, open: d.want, by: "me" });
    this.sound(x, y, def.lock === "power" ? 64 : this.player.crouch > 0.5 ? 20 : 33, "door", 0.7);
  }
  light() {
    const { player: p } = this;
    if (!this.has("light") || this.status !== "play") return;
    if (!p.lit && p.battery <= 0) return;
    p.lit = !p.lit;
  }
  choose(way: number) {
    const open = TOOLS.filter((t) => this.has(t));
    if (!open.length) return void (this.tool = null);
    const i = open.indexOf(this.tool!);
    this.tool = open[(i + way + open.length) % open.length];
  }
  use() {
    const { player: p, tool } = this;
    if (!tool || !this.has(tool) || this.status !== "play" || p.hidden) return;
    if (tool === "battery" && p.battery > 90) return;
    this.bag[tool]!--;
    if (tool === "battery") p.battery = Math.min(100, p.battery + 50);
    else if (tool === "jammer") this.creature.deaf = 12;
    else if (tool === "flare") this.flares.push({ x: p.x + Math.sin(p.yaw) * 0.5, y: p.y - Math.cos(p.yaw) * 0.5, left: 150 });
    else {
      const v = 6.4 * Math.cos(p.pitch);
      this.thrown.push({ item: tool as "bottle" | "lure", x: p.x, y: p.y, z: 1.25, vx: Math.sin(p.yaw) * v, vy: -Math.cos(p.yaw) * v, vz: 6.4 * Math.sin(p.pitch) + 1.8, ring: tool === "lure" ? 10 : 0, landed: false });
      this.tally.thrown++;
    }
    this.emit({ type: "use", item: tool });
    if (!this.has(tool)) this.choose(1);
  }
  /** 지금 할 일. */
  get goal(): { id: string; text: string; at: [number, number] | null } {
    if (this.mode === "survive") {
      const on = this.radios.filter((r) => r.on);
      return on.length ? { id: "radio", text: `울리는 라디오를 꺼요 ${on.length}대`, at: [on[0].x, on[0].y] } : { id: "wait", text: "숨을 죽이고 버텨요", at: null };
    }
    const n = this.bag.part ?? 0;
    if (!this.has("light")) return { id: "light", text: "책상 위의 손전등을 집어요", at: [2.75, 6.1] };
    if (!this.has("card")) return { id: "card", text: "보안 카드를 찾아요", at: null };
    if (!this.power && n < 3) return { id: "part", text: `발전기 부품을 찾아요 ${n}/3`, at: null };
    if (!this.power) return { id: "engine", text: "발전기에 부품을 끼워요", at: [31.8, 23.1] };
    if (this.doors[DOORS.findIndex((d) => d.id === "gate")].locked) return { id: "gate", text: "북쪽 복도의 보안문에 카드를 대요", at: [18.5, 7.5] };
    if (this.lift.state === "idle") return { id: "call", text: "승강기를 불러요", at: [20.6, 4.2] };
    if (this.lift.state === "coming") return { id: "wait", text: `승강기가 올 때까지 버텨요 ${Math.ceil(this.lift.left)}초`, at: null };
    if (this.lift.state === "here") return { id: "ride", text: "승강기에 타고 문을 닫아요", at: [18.5, 2] };
    return { id: "ride", text: "문이 닫힐 때까지 조용히", at: null };
  }
}
export { NOTES, settle };
export const TITLES: readonly { name: string; when(g: Game, mic: boolean): boolean }[] = [
  { name: "전설의 탈출자", when: (g) => g.status === "escaped" && g.hardness === "nightmare" },
  { name: "무소음 인간", when: (g, mic) => mic && g.status === "escaped" && g.tally.micPeak < 25 },
  { name: "기적의 생존자", when: (g) => g.status === "escaped" && g.tally.shaken >= 2 },
  { name: "침묵의 달인", when: (g) => g.status === "escaped" && g.tally.chases === 0 },
  { name: "조용한 직원", when: (g) => g.status === "escaped" },
  { name: "인간 데시벨", when: (g, mic) => mic && g.tally.loud >= 5 },
  { name: "라디오 수리공", when: (g) => g.tally.radios >= 5 },
  { name: "유인 전문가", when: (g) => g.tally.thrown >= 4 },
  { name: "용감한 연구원", when: (g) => g.tally.time > 240 },
  { name: "겁쟁이 연구원", when: () => true },
];
export const titleOf = (g: Game, mic: boolean) => TITLES.find((t) => t.when(g, mic))!.name;
