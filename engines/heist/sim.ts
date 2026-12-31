import { wave } from "../random.ts";
import { distance, heading, trace } from "./beam.ts";
import { ACT_KEY, DASH_KEY, POWER_KEY, SNEAK_KEY, TURNS } from "./input.ts";
import { PIT, plan, type Level, type Plan } from "./level.ts";
import { clearLine, field, open, ray, sees, type Blocks } from "./sight.ts";
import {
  A, BY_GUARD, BY_LASER, CAUGHT, CHASE, D, DETECTING, DID_ACT, DID_DASH, DID_NOISE, DID_SNEAK, E, G, IDLE, INVESTIGATE, PATROL, PLAY,
  RETURN, Ring, SEARCH, SLOTS, STEP, STUNNED, SUSPICIOUS, TAPE, WON,
} from "./state.ts";
import {
  ABILITIES, BODY, CRYSTAL, DASH_COOL, DASH_SPEED, DASH_TICKS, GUARDS, KIT, PUSH, REACH, RUN, SNEAK, TOUCH, type Kit,
} from "./tuning.ts";

const TAU = 2 * Math.PI;
const cos = (a: number) => wave(a / TAU + 0.25);
const sin = (a: number) => wave(a / TAU);
const len = (x: number, y: number) => Math.sqrt(x * x + y * y);
export const wrap = (a: number) => a - TAU * Math.round(a / TAU);
const PHASED = 16;
/** 이보다 짧은 되감기는 분신을 남기지 않는다. */
export const SHORT = 15;
export const NOISE = 2.4;
const BEAM_BODY = 0.2;
/** 기록에 적는 체크포인트 명령. 되감기(-1~-360)와 겹치지 않는 수다. */
export const RETRY = -100000;
/** 보스가 겨누고, 알리고, 쏘는 걸음 수. */
export const AIM = 110;
export const WARN = 72;
export const FIRE = 30;

export type Happening =
  | "step" | "dash" | "gem" | "relic" | "crystal" | "key" | "check" | "press" | "release" | "switch" | "deny" | "door" | "shut" | "unlock"
  | "echo" | "fade" | "pop" | "notice" | "alarm" | "caught" | "won" | "core" | "shield" | "warn" | "fire" | "power" | "mirror" | "tick" | "exit" | "phase";
export interface Event {
  kind: Happening;
  x: number;
  y: number;
  /** 관련된 번호. 장치나 경비의 차례. */
  n: number;
}
export interface Tape {
  id: number;
  start: number;
  length: number;
  data: Float64Array;
}
/** 되감아도 돌아가지 않는 것. 상태 배열 바깥에 따로 둔다. */
export interface Ledger {
  energy: number;
  spent: number;
  rewinds: number;
  /** 실제로 흐른 걸음. 되감은 만큼 줄지 않는다. */
  real: number;
  /** 이미 써 버린 시간 결정. 장치 번호의 비트. */
  crystals: number;
  /** 함께 있었던 분신의 가장 큰 수. */
  most: number;
  retries: number;
  ids: number;
  anchorUsed: boolean;
}
interface Mark {
  state: Float64Array;
  ledger: Ledger;
  cast: number[];
}

export class Sim {
  readonly plan: Plan;
  readonly kit: Kit;
  readonly slots: number;
  readonly size: number;
  readonly s: Float64Array;
  readonly ring: Ring;
  readonly dev0 = G.size;
  readonly guard0: number;
  readonly echo0: number;
  readonly tapes = new Map<number, Tape>();
  /** 지금 시간선에 등장하는 분신의 번호. 오래된 것부터. */
  cast: number[] = [];
  ledger: Ledger;
  /** 붙인 방이 시작하는 가로 자리. 무한 모드의 풀이만 쓴다. */
  shift = 0;
  events: Event[] = [];
  check: Mark | null = null;
  anchor: Mark | null = null;
  readonly blocks: Blocks;
  /** 지금 그려지는 빛줄기. 장치 번호 → 꺾인 줄. 상태에서 다시 구한 값이라 저장하지 않는다. */
  readonly beams = new Map<number, number[]>();
  private readonly crates: number[] = [];
  private readonly platforms: number[] = [];
  private readonly fields = new Map<string, Float64Array>();
  private noises: number[] = [];
  private readonly first: Float64Array;

  constructor(level: Level, kit: Partial<Kit> = {}, seed = 1) {
    this.plan = plan(level);
    this.kit = { ...KIT, ...kit };
    this.slots = Math.min(SLOTS, Math.max(level.slots, this.kit.slots));
    const { devices } = this.plan;
    const guards = level.guards ?? [];
    this.guard0 = this.dev0 + devices.length * D.size;
    this.echo0 = this.guard0 + guards.length * A.size;
    this.size = this.echo0 + SLOTS * E.size;
    this.s = new Float64Array(this.size);
    this.ring = new Ring(this.size, this.kit.rewind + 1);
    this.blocks = { plan: this.plan, shut: new Uint8Array(this.plan.w * this.plan.h), crates: new Float64Array(devices.filter((d) => d.thing.type === "crate").length * 2), count: 0 };
    this.ledger = { energy: level.energy, spent: 0, rewinds: 0, real: 0, crystals: 0, most: 0, retries: 0, ids: 0, anchorUsed: false };
    const s = this.s;
    [s[G.x], s[G.y]] = this.plan.start;
    s[G.dir] = Math.PI / 4;
    s[G.rng] = seed;
    s[G.by] = -1;
    s[G.charges] = this.kit.dashes;
    devices.forEach((d, i) => {
      const o = this.dev0 + i * D.size;
      s[o + D.x] = d.x;
      s[o + D.y] = d.y;
      if (d.thing.type === "mirror") s[o + D.v] = d.thing.dir;
      if (d.thing.type === "laser") s[o + D.v] = (d.thing.dir * Math.PI) / 4;
      if (d.thing.type === "crate") this.crates.push(i);
      if (d.thing.type === "platform") this.platforms.push(i);
    });
    guards.forEach((g, i) => {
      const o = this.guard0 + i * A.size;
      const at = this.plan.marks.get(g.path[0]);
      if (!at) throw new Error(`경비의 자리 ${g.path[0]}가 지도에 없어요`);
      [s[o + A.x], s[o + A.y]] = at;
      s[o + A.dir] = ((g.face ?? 0) * Math.PI) / 4;
      s[o + A.state] = g.path.length > 1 ? PATROL : IDLE;
      s[o + A.leg] = g.path.length > 1 ? 1 : 0;
      s[o + A.prey] = -1;
    });
    this.derive();
    this.devices(true);
    this.first = s.slice();
    this.ring.save(0, s);
  }

  dev(i: number, f: number) {
    return this.s[this.dev0 + i * D.size + f];
  }
  guard(i: number, f: number) {
    return this.s[this.guard0 + i * A.size + f];
  }
  echo(i: number, f: number) {
    return this.s[this.echo0 + i * E.size + f];
  }
  get status() {
    return this.s[G.status];
  }
  get tick() {
    return this.s[G.tick];
  }
  private emit(kind: Happening, x: number, y: number, n = -1) {
    this.events.push({ kind, x, y, n });
  }

  /** 상태에서 다시 구할 수 있는 것을 구한다. 되감은 뒤에도 이것만 다시 부르면 된다. */
  derive() {
    const { devices, w } = this.plan;
    const { shut, crates } = this.blocks;
    shut.fill(0);
    devices.forEach((d, i) => {
      const type = d.thing.type;
      if ((type === "door" && this.dev(i, D.t) < 0.6) || (type === "barrier" && this.dev(i, D.on) === 0)) {
        // 시간 장벽은 몸만 막고 눈길은 막지 않는다.
        if (type === "door") shut[Math.floor(d.y) * w + Math.floor(d.x)] = 1;
      }
    });
    this.crates.forEach((i, k) => {
      crates[k * 2] = this.dev(i, D.x);
      crates[k * 2 + 1] = this.dev(i, D.y);
    });
    this.blocks.count = this.crates.length;
  }

  signal(i: number) {
    return this.dev(i, D.n) > 0;
  }
  holds(need: string | undefined): boolean {
    if (!need) return true;
    return need.split("|").some((all) => {
      let not = false;
      for (const c of all) {
        if (c === "!") {
          not = true;
          continue;
        }
        const i = this.plan.index.get(c);
        if (i === undefined) throw new Error(`장치 ${c}가 없어요`);
        if (this.signal(i) === not) return false;
        not = false;
      }
      return true;
    });
  }

  /** 입력 하나로 한 걸음 나아간다. 음수면 되감는다. */
  apply(code: number) {
    if (code === RETRY) this.retry();
    else if (code < 0) this.rewind(-code);
    else this.step(code);
  }
  step(code: number) {
    const s = this.s;
    this.events.length = 0;
    if (s[G.status] !== PLAY) return;
    this.noises.length = 0;
    this.ledger.real++;
    s[G.tick]++;
    this.derive();
    if (this.kit.regen) this.ledger.energy = Math.min(this.plan.level.energy, this.ledger.energy + this.kit.regen * STEP);
    const frozen = s[G.frozen] > 0;
    for (const f of [G.frozen, G.phase, G.over, G.decoy]) if (s[f] > 0) s[f]--;
    if (!frozen) this.move_platforms();
    this.player(code);
    this.echoes();
    this.ledger.most = Math.max(this.ledger.most, this.living);
    this.derive();
    this.devices(frozen);
    if (!frozen) for (let i = 0; i < (this.plan.level.guards?.length ?? 0); i++) this.think(i);
    this.hits();
    if (s[G.status] === PLAY) this.pick();
    this.ring.save(s[G.tick], s);
  }

  // ── 몸 ──────────────────────────────────────────────

  /** 발밑에 움직이는 바닥이 있으면 그 번호. */
  private under(x: number, y: number) {
    for (const i of this.platforms) if (Math.abs(x - this.dev(i, D.x)) <= 0.62 && Math.abs(y - this.dev(i, D.y)) <= 0.62) return i;
    return -1;
  }
  /** 몸의 가운데가 설 수 있는 자리인가. 벽은 몸의 둘레로, 구멍은 발의 가운데로 잰다. */
  free(x: number, y: number, phased: boolean, r = BODY): boolean {
    const { w, h, cells, devices } = this.plan;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) return false;
    if (cells[cy * w + cx] === PIT && this.under(x, y) < 0) return false;
    for (let j = Math.floor(y - r); j <= Math.floor(y + r); j++)
      for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) {
        if (i < 0 || j < 0 || i >= w || j >= h) return false;
        const at = j * w + i;
        const kind = cells[at];
        if ((kind === 0 || kind === PIT) && !this.blocks.shut[at]) continue;
        const round = kind === 2 || kind === 3;
        const [dx, dy] = round ? [x - i - 0.5, y - j - 0.5] : [x - Math.max(i, Math.min(i + 1, x)), y - Math.max(j, Math.min(j + 1, y))];
        const reach = round ? r + 0.36 : r;
        if (dx * dx + dy * dy < reach * reach - 1e-9) return false;
      }
    for (let i = 0; i < devices.length; i++) {
      const { type } = devices[i].thing;
      if (type === "mirror" || type === "receiver" || (type === "laser" && !this.wallAt(devices[i].x, devices[i].y))) {
        if (len(x - devices[i].x, y - devices[i].y) < r + 0.3) return false;
      } else if (type === "barrier" && !phased) {
        const [dx, dy] = [x - Math.max(devices[i].x - 0.5, Math.min(devices[i].x + 0.5, x)), y - Math.max(devices[i].y - 0.5, Math.min(devices[i].y + 0.5, y))];
        if (dx * dx + dy * dy < r * r) return false;
      }
    }
    return true;
  }
  private wallAt(x: number, y: number) {
    return this.plan.cells[Math.floor(y) * this.plan.w + Math.floor(x)] === 1;
  }
  crateAt(x: number, y: number, skip: number) {
    for (const i of this.crates) if (i !== skip && Math.abs(x - this.dev(i, D.x)) < BODY + 0.42 && Math.abs(y - this.dev(i, D.y)) < BODY + 0.42) return i;
    return -1;
  }
  private shove(i: number, dx: number, dy: number) {
    const o = this.dev0 + i * D.size;
    const s = this.s;
    const room = (x: number, y: number) => {
      const R = 0.41;
      for (const [a, b] of [[-R, -R], [R, -R], [-R, R], [R, R]]) {
        const at = Math.floor(y + b) * this.plan.w + Math.floor(x + a);
        if (this.plan.cells[at] !== 0 || this.blocks.shut[at]) return false;
      }
      for (const k of this.crates) if (k !== i && Math.abs(x - this.dev(k, D.x)) < 0.84 && Math.abs(y - this.dev(k, D.y)) < 0.84) return false;
      for (const d of this.plan.devices) if ((d.thing.type === "mirror" || d.thing.type === "receiver") && Math.abs(x - d.x) < 0.7 && Math.abs(y - d.y) < 0.7) return false;
      return true;
    };
    // 미는 쪽과 엇갈린 축은 칸의 가운데로 조금씩 맞춰 좁은 길에 끼지 않게 한다.
    const ease = (v: number) => Math.max(-0.02, Math.min(0.02, Math.floor(v) + 0.5 - v));
    const nx = s[o + D.x] + (dx || ease(s[o + D.x]));
    const ny = s[o + D.y] + (dy || ease(s[o + D.y]));
    if (room(nx, ny)) {
      s[o + D.x] = nx;
      s[o + D.y] = ny;
      return true;
    }
    if (!room(s[o + D.x] + dx, s[o + D.y] + dy)) return false;
    s[o + D.x] += dx;
    s[o + D.y] += dy;
    return true;
  }
  /** x와 y를 따로 움직여 벽을 만나면 미끄러진다. 나와 분신이 같은 함수를 쓴다. */
  private slide(x: number, y: number, dx: number, dy: number, phased: boolean, push: boolean): [number, number, boolean] {
    let pushed = false;
    const go = (mx: number, my: number) => {
      if (!mx && !my) return;
      const c = this.crateAt(x + mx, y + my, -1);
      if (c >= 0 && this.crateAt(x, y, -1) !== c) {
        const cap = PUSH * STEP;
        const px = Math.max(-cap, Math.min(cap, mx));
        const py = Math.max(-cap, Math.min(cap, my));
        if (!push || !this.free(x + px, y + py, phased) || !this.shove(c, px, py)) return;
        pushed = true;
        x += px;
        y += py;
        return;
      }
      if (this.free(x + mx, y + my, phased)) {
        x += mx;
        y += my;
      } else {
        // 모서리에 걸리면 비켜 갈 수 있는 쪽으로 살짝 민다.
        for (const k of [0.05, -0.05])
          if (this.free(x + mx + (my ? k * 4 : 0), y + my + (mx ? k * 4 : 0), phased) && this.free(x + (my ? k : 0), y + (mx ? k : 0), phased)) {
            x += my ? k * 0.6 : 0;
            y += mx ? k * 0.6 : 0;
            return;
          }
      }
    };
    go(dx, 0);
    go(0, dy);
    return [x, y, pushed];
  }

  private player(code: number) {
    const s = this.s;
    const d = code & 63;
    const sneak = (code & SNEAK_KEY) !== 0;
    const [wx, wy] = d ? [cos(((d - 1) / TURNS) * TAU), sin(((d - 1) / TURNS) * TAU)] : [0, 0];
    let did = sneak ? DID_SNEAK : 0;
    s[G.sneak] = sneak ? 1 : 0;
    const top = (sneak ? SNEAK : RUN) * this.kit.speed * (s[G.over] > 0 ? 1.5 : 1);
    if (s[G.cool] > 0 && --s[G.cool] === 0 && s[G.charges] < this.kit.dashes && ++s[G.charges] < this.kit.dashes) s[G.cool] = DASH_COOL;
    if (code & DASH_KEY && s[G.dash] === 0 && s[G.charges] > 0 && this.plan.level.dash !== false) {
      s[G.charges]--;
      if (s[G.cool] === 0) s[G.cool] = DASH_COOL;
      s[G.dash] = DASH_TICKS;
      s[G.dx] = d ? wx : cos(s[G.dir]);
      s[G.dy] = d ? wy : sin(s[G.dir]);
      did |= DID_DASH;
      this.emit("dash", s[G.x], s[G.y]);
      this.noises.push(s[G.x], s[G.y], NOISE * 1.3);
    }
    if (s[G.dash] > 0) {
      s[G.dash]--;
      s[G.vx] = s[G.dx] * DASH_SPEED;
      s[G.vy] = s[G.dy] * DASH_SPEED;
      if (s[G.dash] === 0) {
        s[G.vx] = s[G.dx] * top;
        s[G.vy] = s[G.dy] * top;
      }
    } else {
      // 목표 속도로 지수로 다가간다. 멈출 때가 조금 더 빠르다.
      const k = d ? 0.24 : 0.3;
      s[G.vx] += (wx * top - s[G.vx]) * k;
      s[G.vy] += (wy * top - s[G.vy]) * k;
      if (!d && Math.abs(s[G.vx]) + Math.abs(s[G.vy]) < 0.02) s[G.vx] = s[G.vy] = 0;
    }
    const [ox, oy] = [s[G.x], s[G.y]];
    const [x, y, pushed] = this.slide(ox, oy, s[G.vx] * STEP, s[G.vy] * STEP, s[G.phase] > 0, true);
    s[G.x] = x;
    s[G.y] = y;
    s[G.push] = pushed ? 1 : 0;
    const went = len(x - ox, y - oy);
    if (d || s[G.dash] > 0) s[G.dir] = wrap(s[G.dir] + wrap(Math.atan2(s[G.vy], s[G.vx]) - s[G.dir]) * 0.28);
    const before = Math.floor(s[G.walked] / 0.72);
    s[G.walked] += went;
    if (Math.floor(s[G.walked] / 0.72) !== before) {
      this.emit("step", x, y, sneak ? 0 : 1);
      if (!sneak) {
        did |= DID_NOISE;
        this.noises.push(x, y, this.carpet(x, y) ? NOISE * 0.55 : NOISE);
      }
    }
    s[G.hidden] = this.look(x, y) === "c" && went < SNEAK * STEP * 1.2 ? 1 : 0;
    if (s[G.phase] > 0) did |= PHASED;
    if (code & POWER_KEY) this.power();
    if (code & ACT_KEY && this.use(s[G.x], s[G.y], false, true)) did |= DID_ACT;
    s[G.act] = did;
    const z = this.plan.level.still ? this.plan.marks.get(this.plan.level.still) : undefined;
    s[G.still] = z && len(s[G.x] - z[0], s[G.y] - z[1]) < 1.6 ? 1 : 0;
  }
  look(x: number, y: number) {
    return this.plan.look[Math.floor(y) * this.plan.w + Math.floor(x)];
  }
  carpet(x: number, y: number) {
    return this.look(x, y) === ",";
  }

  /** 손이 닿는 가장 가까운 장치. */
  reachable(x: number, y: number, echo: boolean) {
    let best = -1;
    let near = REACH;
    for (let i = 0; i < this.plan.devices.length; i++) {
      const { thing } = this.plan.devices[i];
      if (thing.type !== "switch" && thing.type !== "mirror" && thing.type !== "core") continue;
      if (thing.type === "mirror" && thing.fixed) continue;
      if ((thing.type === "core" || (thing.type === "switch" && thing.once)) && this.dev(i, D.on)) continue;
      if (thing.type === "core" && echo) continue;
      const d = len(this.dev(i, D.x) - x, this.dev(i, D.y) - y);
      if (d >= near || !clearLine(this.blocks, x, y, this.dev(i, D.x), this.dev(i, D.y))) continue;
      near = d;
      best = i;
    }
    return best;
  }
  /** 한 걸음 안에 같은 장치를 둘이 만져도 차례대로 처리되어 결과가 하나로 정해진다. */
  private use(x: number, y: number, echo: boolean, loud: boolean): boolean {
    const i = this.reachable(x, y, echo);
    if (i < 0) return false;
    const o = this.dev0 + i * D.size;
    const s = this.s;
    const { thing } = this.plan.devices[i];
    const at: [number, number] = [s[o + D.x], s[o + D.y]];
    if (thing.type === "mirror") {
      s[o + D.v] = (s[o + D.v] + 1) % 8;
      this.emit("mirror", ...at, i);
      return true;
    }
    if (thing.type === "core") {
      if (!this.coreReady(i)) {
        if (loud) this.emit("deny", ...at, i);
        return false;
      }
      s[o + D.on] = s[o + D.n] = 1;
      s[G.phaseNo]++;
      this.emit("core", ...at, i);
      return true;
    }
    if (thing.type !== "switch") return false;
    if (thing.echo && !echo) {
      // 내 손에는 반응하지 않지만 누른 일은 기록에 남아 분신이 대신 켠다.
      if (loud) this.emit("deny", ...at, i);
      return true;
    }
    if (thing.clock) {
      s[o + D.v]++;
      s[o + D.n] = s[o + D.v] >= 4 ? 1 : 0;
      this.emit("tick", ...at, i);
      return true;
    }
    if (thing.secs) {
      s[o + D.on] = 1;
      s[o + D.t] = Math.round(thing.secs * 60);
    } else s[o + D.on] = thing.once ? 1 : 1 - s[o + D.on];
    s[o + D.n] = s[o + D.on];
    this.emit("switch", ...at, i);
    return true;
  }
  coreReady(i: number) {
    const { thing } = this.plan.devices[i];
    return thing.type === "core" && this.holds(thing.need) && (!thing.shield || this.dev(i, D.v) > 0);
  }

  private power() {
    const s = this.s;
    const kind = this.kit.ability;
    if (!kind) return;
    const { cost, ticks } = ABILITIES[kind];
    const deny = () => this.emit("deny", s[G.x], s[G.y]);
    if (kind === "anchor" && this.anchor) return void this.recall();
    if (this.ledger.energy < cost || (kind === "anchor" && this.ledger.anchorUsed)) return deny();
    const timer = { freeze: G.frozen, decoy: G.decoy, overclock: G.over, phase: G.phase, swap: -1, anchor: -1 }[kind];
    if (timer >= 0) {
      if (s[timer] > 0) return;
      s[timer] = ticks;
      if (kind === "decoy") [s[G.decoyX], s[G.decoyY]] = [s[G.x], s[G.y]];
    } else if (kind === "swap") {
      const slot = this.nearestEcho();
      if (slot < 0) return deny();
      const o = this.echo0 + slot * E.size;
      const [x, y] = [s[o + E.x], s[o + E.y]];
      // 바꾼 뒤 둘 다 설 수 있어야 한다.
      if (!this.free(x, y, false) || !this.free(s[G.x], s[G.y], false) || this.crateAt(x, y, -1) >= 0) return deny();
      [s[o + E.x], s[o + E.y]] = [s[G.x], s[G.y]];
      [s[G.x], s[G.y]] = [x, y];
      s[G.vx] = s[G.vy] = s[G.dash] = 0;
    }
    this.ledger.energy -= cost;
    this.ledger.spent += cost;
    if (kind === "anchor") this.anchor = this.remember();
    this.emit("power", s[G.x], s[G.y]);
  }
  nearestEcho() {
    let best = -1;
    let near = Infinity;
    for (let i = 0; i < SLOTS; i++) {
      if (!this.echo(i, E.live)) continue;
      const d = len(this.echo(i, E.x) - this.s[G.x], this.echo(i, E.y) - this.s[G.y]);
      if (d < near) [near, best] = [d, i];
    }
    return best;
  }

  // ── 분신 ────────────────────────────────────────────

  private echoes() {
    const s = this.s;
    for (let i = 0; i < SLOTS; i++) {
      const o = this.echo0 + i * E.size;
      const tape = this.tapes.get(s[o + E.id]);
      if (!tape) continue;
      const at = s[G.tick] - tape.start;
      if (at <= 0) continue;
      const linger = Math.round(this.kit.linger * 60);
      if (at > tape.length + linger) {
        if (s[o + E.live]) this.emit("fade", s[o + E.x], s[o + E.y], i);
        s[o + E.live] = 0;
        continue;
      }
      if (at === 1) {
        s[o + E.live] = 1;
        s[o + E.x] = tape.data[0];
        s[o + E.y] = tape.data[1];
        s[o + E.off] = 0;
        this.emit("echo", s[o + E.x], s[o + E.y], i);
      }
      if (!s[o + E.live]) continue;
      const k = Math.min(at, tape.length) * TAPE;
      const did = at <= tape.length ? tape.data[k + 3] : 0;
      let dx = tape.data[k] - s[o + E.x];
      let dy = tape.data[k + 1] - s[o + E.y];
      const gap = len(dx, dy);
      // 벌어진 만큼 따라가되 대시보다 빠를 수는 없다.
      const most = DASH_SPEED * STEP * 1.02;
      if (gap > most) {
        dx *= most / gap;
        dy *= most / gap;
      }
      [s[o + E.x], s[o + E.y]] = this.slide(s[o + E.x], s[o + E.y], dx, dy, (did & PHASED) !== 0, true);
      const off = len(tape.data[k] - s[o + E.x], tape.data[k + 1] - s[o + E.y]);
      s[o + E.off] = off;
      s[o + E.dir] = tape.data[k + 2];
      s[o + E.sneak] = did & DID_SNEAK ? 1 : 0;
      s[o + E.act] = did;
      // 기록과 멀어졌으면 손도 발소리도 그 자리의 것이 아니다.
      if (off < 0.5) {
        if (did & DID_ACT) this.use(s[o + E.x], s[o + E.y], true, false);
        if (did & (DID_NOISE | DID_DASH)) this.noises.push(s[o + E.x], s[o + E.y], did & DID_DASH ? NOISE * 1.3 : NOISE);
      }
    }
  }

  // ── 장치 ────────────────────────────────────────────

  private move_platforms() {
    const s = this.s;
    for (const i of this.platforms) {
      const { thing, x, y } = this.plan.devices[i];
      if (thing.type !== "platform") continue;
      const o = this.dev0 + i * D.size;
      const to = this.plan.marks.get(thing.to);
      if (!to || !this.holds(thing.need)) continue;
      const wait = Math.round((thing.wait ?? 1) * 60);
      const go = Math.round(thing.secs * 60);
      const t = (s[o + D.t] = (s[o + D.t] + 1) % (2 * (wait + go)));
      const u = t < wait ? 0 : t < wait + go ? (t - wait) / go : t < 2 * wait + go ? 1 : 1 - (t - 2 * wait - go) / go;
      const e = u * u * (3 - 2 * u);
      const [nx, ny] = [x + (to[0] - x) * e, y + (to[1] - y) * e];
      const [dx, dy] = [nx - s[o + D.x], ny - s[o + D.y]];
      const rides = this.under(s[G.x], s[G.y]) === i;
      s[o + D.x] = nx;
      s[o + D.y] = ny;
      if (rides && this.plan.cells[Math.floor(s[G.y]) * this.plan.w + Math.floor(s[G.x])] === PIT && this.free(s[G.x] + dx, s[G.y] + dy, false)) {
        s[G.x] += dx;
        s[G.y] += dy;
      }
    }
  }
  /** 분신과 나, 상자가 발판을 누르는가. */
  private pressed(i: number, echoOnly: boolean) {
    const [x, y] = [this.plan.devices[i].x, this.plan.devices[i].y];
    const on = (px: number, py: number) => Math.abs(px - x) < 0.52 && Math.abs(py - y) < 0.52;
    for (let k = 0; k < SLOTS; k++) if (this.echo(k, E.live) && on(this.echo(k, E.x), this.echo(k, E.y))) return true;
    if (echoOnly) return false;
    if (on(this.s[G.x], this.s[G.y])) return true;
    return this.crates.some((c) => on(this.dev(c, D.x), this.dev(c, D.y)));
  }
  private devices(frozen: boolean) {
    const s = this.s;
    const { devices: all } = this.plan;
    for (let i = 0; i < all.length; i++) {
      const { thing, x, y } = all[i];
      const o = this.dev0 + i * D.size;
      if (thing.type === "plate") {
        const on = this.pressed(i, !!thing.echo) ? 1 : 0;
        if (on !== s[o + D.on]) this.emit(on ? "press" : "release", x, y, i);
        s[o + D.on] = s[o + D.n] = on;
      } else if (thing.type === "switch" && thing.secs && s[o + D.t] > 0 && !frozen && --s[o + D.t] === 0) {
        s[o + D.on] = s[o + D.n] = 0;
        this.emit("release", x, y, i);
      } else if (thing.type === "receiver") s[o + D.n] = 0;
      else if (thing.type === "laser" && !frozen) {
        if (thing.spin) s[o + D.v] = wrap(s[o + D.v] + thing.spin * STEP);
        s[o + D.t]++;
      }
    }
    this.light();
    for (let i = 0; i < all.length; i++) {
      const { thing, x, y } = all[i];
      if (thing.type !== "door") continue;
      const o = this.dev0 + i * D.size;
      const d = len(s[G.x] - x, s[G.y] - y);
      if (thing.lock && !s[o + D.on] && s[G.keys] > 0 && d < 1.05) {
        s[G.keys]--;
        s[o + D.on] = 1;
        this.emit("unlock", x, y, i);
      }
      const want = thing.lock ? s[o + D.on] === 1 : (thing.latch && s[o + D.on] === 1) || this.holds(thing.need);
      if (want && !s[o + D.on]) this.emit("door", x, y, i);
      if (!want && s[o + D.on]) this.emit("shut", x, y, i);
      s[o + D.on] = want ? 1 : 0;
      // 문턱에 누가 있으면 닫히지 않는다.
      const busy = this.inside(x, y);
      const speed = thing.secret ? 0.02 : 0.05;
      if (want) s[o + D.t] = Math.min(1, s[o + D.t] + speed);
      else if (!busy) s[o + D.t] = Math.max(0, s[o + D.t] - speed);
    }
  }
  private inside(x: number, y: number) {
    const near = (px: number, py: number, r: number) => Math.abs(px - x) < 0.5 + r && Math.abs(py - y) < 0.5 + r;
    const s = this.s;
    if (near(s[G.x], s[G.y], BODY)) return true;
    for (let k = 0; k < SLOTS; k++) if (this.echo(k, E.live) && near(this.echo(k, E.x), this.echo(k, E.y), BODY)) return true;
    for (const c of this.crates) if (near(this.dev(c, D.x), this.dev(c, D.y), 0.4)) return true;
    for (let g = 0; g < (this.plan.level.guards?.length ?? 0); g++) if (near(this.guard(g, A.x), this.guard(g, A.y), 0.25)) return true;
    return false;
  }
  /** 켜지기 전 0.5초는 깜빡이며 알린다. 0 꺼짐, 1 알림, 2 켜짐. */
  laser(i: number) {
    const { thing } = this.plan.devices[i];
    if (thing.type !== "laser" || !this.holds(thing.need)) return 0;
    if (!thing.off) return 2;
    const on = (thing.on ?? 1) * 60;
    const all = on + thing.off * 60;
    const t = (this.dev(i, D.t) + (thing.phase ?? 0) * 60) % all;
    return t < on ? 2 : t > all - 30 ? 1 : 0;
  }
  /** 빛줄기를 다시 구하고 받은 수신기를 켠다. */
  light() {
    this.beams.clear();
    const { devices } = this.plan;
    const read = (i: number, f: number) => this.dev(i, f);
    for (let i = 0; i < devices.length; i++) {
      const { thing, x, y } = devices[i];
      if (thing.type !== "laser" || this.laser(i) === 0) continue;
      const a = this.dev(i, D.v);
      const [dx, dy] = thing.spin ? [cos(a), sin(a)] : heading(thing.dir);
      const out = this.wallAt(x, y) ? 0.51 : 0.05;
      const t = trace(this.blocks, this.plan, read, x + dx * out, y + dy * out, dx, dy, thing.reach ?? 40);
      this.beams.set(i, t.pts);
      if (t.hit >= 0 && this.laser(i) === 2) this.s[this.dev0 + t.hit * D.size + D.n] = 1;
    }
  }

  // ── 경비 ────────────────────────────────────────────

  private path(tx: number, ty: number, fly: boolean) {
    let key = `${fly ? 1 : 0}:${Math.floor(tx)},${Math.floor(ty)}:`;
    this.plan.devices.forEach((d) => {
      if (d.thing.type === "door") key += this.blocks.shut[Math.floor(d.y) * this.plan.w + Math.floor(d.x)];
    });
    let f = this.fields.get(key);
    if (!f) {
      if (this.fields.size > 96) this.fields.clear();
      this.fields.set(key, (f = field(this.blocks, tx, ty, fly)));
    }
    return f;
  }
  /** 목표로 한 걸음. 1 가는 중, 2 도착, 0 길 없음. */
  private walk(o: number, tx: number, ty: number, speed: number, turn: number, fly: boolean) {
    const s = this.s;
    const { w } = this.plan;
    const [x, y] = [s[o + A.x], s[o + A.y]];
    const f = this.path(tx, ty, fly);
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    let [gx, gy] = [tx, ty];
    if (Math.floor(tx) !== cx || Math.floor(ty) !== cy) {
      let best = f[cy * w + cx];
      if (best === Infinity) return 0;
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const at = (cy + j) * w + cx + i;
        if (i && j && (!open(this.blocks, cy * w + cx + i, fly) || !open(this.blocks, (cy + j) * w + cx, fly))) continue;
        const v = f[at] - (i && j ? 0.1 : 0);
        if (v < best) [best, gx, gy] = [v, cx + i + 0.5, cy + j + 0.5];
      }
    }
    const [dx, dy] = [gx - x, gy - y];
    const d = len(dx, dy);
    if (d < 0.06 && gx === tx && gy === ty) return 2;
    const want = Math.atan2(dy, dx);
    const off = this.face(o, want, turn);
    const v = Math.min(d, speed * STEP * Math.max(0, Math.min(1, 1.4 - off)));
    if (d > 1e-6) {
      s[o + A.x] += (dx / d) * v;
      s[o + A.y] += (dy / d) * v;
      s[o + A.walk] += v;
    }
    return 1;
  }
  private face(o: number, want: number, turn: number) {
    const s = this.s;
    const off = wrap(want - s[o + A.dir]);
    s[o + A.dir] = wrap(s[o + A.dir] + Math.max(-turn * STEP, Math.min(turn * STEP, off)));
    return Math.abs(off);
  }
  /** 이 경비의 눈에 들어온 것 가운데 가장 가까운 것. 0은 나, 1~3은 분신, 4는 잔상. */
  private spot(o: number, kind: keyof typeof GUARDS) {
    const s = this.s;
    const eye = GUARDS[kind];
    let best = -1;
    let near = Infinity;
    const look = (id: number, x: number, y: number) => {
      const d = len(x - s[o + A.x], y - s[o + A.y]);
      if (d < near && sees(this.blocks, s[o + A.x], s[o + A.y], s[o + A.dir], eye, x, y)) [near, best] = [d, id];
    };
    if (!s[G.hidden]) look(0, s[G.x], s[G.y]);
    // 거울 로봇은 시간의 잔상에 속지 않는다. 소리는 그대로 듣는다.
    if (kind !== "mirror") {
      for (let i = 0; i < SLOTS; i++) if (this.echo(i, E.live)) look(i + 1, this.echo(i, E.x), this.echo(i, E.y));
      if (s[G.decoy] > 0) look(4, s[G.decoyX], s[G.decoyY]);
    }
    return best;
  }
  where(id: number): [number, number] {
    const s = this.s;
    if (id === 0) return [s[G.x], s[G.y]];
    if (id === 4) return [s[G.decoyX], s[G.decoyY]];
    return [this.echo(id - 1, E.x), this.echo(id - 1, E.y)];
  }
  private think(i: number) {
    const spec = this.plan.level.guards![i];
    const s = this.s;
    const o = this.guard0 + i * A.size;
    if (spec.kind === "chronos") return this.boss(o, i);
    const g = GUARDS[spec.kind];
    const go = (state: number, t = 0) => {
      s[o + A.state] = state;
      s[o + A.t] = t;
    };
    s[o + A.t]++;
    if (s[o + A.state] === STUNNED) {
      s[o + A.gauge] = Math.max(0, s[o + A.gauge] - STEP);
      if (s[o + A.t] > 100) go(SEARCH);
      return;
    }
    const home = this.plan.marks.get(spec.path[0])!;
    let seen = this.spot(o, spec.kind);
    if (seen >= 0) {
      const [x, y] = this.where(seen);
      if (spec.zone && len(x - home[0], y - home[1]) > spec.zone) seen = s[o + A.state] === CHASE ? -1 : seen;
      const d = len(x - s[o + A.x], y - s[o + A.y]);
      if (seen >= 0) {
        const slow = seen === 0 && s[G.sneak] ? 0.65 : 1;
        s[o + A.gauge] = Math.min(1, s[o + A.gauge] + (STEP / (g.notice * (seen === 0 ? this.kit.notice : 1))) * (1.25 - 0.8 * (d / g.range)) * slow);
        s[o + A.lost] = 0;
        s[o + A.prey] = seen;
        s[o + A.tx] = x;
        s[o + A.ty] = y;
      }
    }
    if (seen < 0) {
      s[o + A.lost]++;
      if (s[o + A.state] !== CHASE) s[o + A.gauge] = Math.max(0, s[o + A.gauge] - 0.7 * STEP);
    }
    const st = s[o + A.state];
    if (seen >= 0 && st !== DETECTING && st !== CHASE && s[o + A.gauge] > 0.12) {
      go(DETECTING);
      this.emit("notice", s[o + A.x], s[o + A.y], i);
    } else if (seen < 0 && (st === IDLE || st === PATROL || st === RETURN || st === SEARCH || st === SUSPICIOUS)) this.hear(o, g.ear, i);
    switch (s[o + A.state]) {
      case DETECTING:
        this.face(o, Math.atan2(s[o + A.ty] - s[o + A.y], s[o + A.tx] - s[o + A.x]), g.turn);
        if (s[o + A.gauge] >= 1) {
          go(CHASE);
          if (s[o + A.prey] === 0) s[G.seen] = 1;
          this.emit("alarm", s[o + A.x], s[o + A.y], i);
        } else if (s[o + A.lost] > 24) go(s[o + A.gauge] > 0.35 ? INVESTIGATE : RETURN);
        break;
      case CHASE: {
        if (s[o + A.prey] === 0 && seen === 0) s[G.seen] = 1;
        const at = this.walk(o, s[o + A.tx], s[o + A.ty], g.chase, g.turn * 2, g.fly);
        if (s[o + A.lost] > 200 || (s[o + A.lost] > 8 && at !== 1)) go(SEARCH);
        break;
      }
      case SUSPICIOUS:
        this.face(o, Math.atan2(s[o + A.ty] - s[o + A.y], s[o + A.tx] - s[o + A.x]), g.turn);
        if (s[o + A.t] > 28) go(INVESTIGATE);
        break;
      case INVESTIGATE:
        if (spec.zone && len(s[o + A.tx] - home[0], s[o + A.ty] - home[1]) > spec.zone) go(SEARCH);
        else if (this.walk(o, s[o + A.tx], s[o + A.ty], g.speed * 1.35, g.turn, g.fly) !== 1) go(SEARCH);
        break;
      case SEARCH:
        s[o + A.dir] = wrap(s[o + A.dir] + 1.5 * STEP * (Math.floor(s[o + A.t] / 48) % 2 ? -1.6 : 1.3));
        if (s[o + A.t] > 150) {
          s[o + A.gauge] = 0;
          go(RETURN);
        }
        break;
      case RETURN: {
        const m = this.plan.marks.get(spec.path[s[o + A.leg]])!;
        if (this.walk(o, m[0], m[1], g.speed, g.turn, g.fly) !== 1) go(spec.path.length > 1 ? PATROL : IDLE);
        break;
      }
      case IDLE:
        s[o + A.look]++;
        this.face(o, ((spec.face ?? 0) * Math.PI) / 4 + (((spec.scan ?? 0) * Math.PI) / 360) * wave(s[o + A.look] / 300), g.turn);
        break;
      case PATROL: {
        // 도착한 뒤에는 잠깐 선 채로 다음 갈 쪽을 본다.
        const m = this.plan.marks.get(spec.path[s[o + A.leg]])!;
        if (s[o + A.look] > 0) {
          s[o + A.look]--;
          this.face(o, Math.atan2(m[1] - s[o + A.y], m[0] - s[o + A.x]), g.turn * 0.6);
        } else if (this.walk(o, m[0], m[1], g.speed, g.turn, g.fly) !== 1) {
          s[o + A.leg] = (s[o + A.leg] + 1) % spec.path.length;
          s[o + A.look] = Math.round((spec.pause ?? 0.7) * 60);
        }
      }
    }
  }
  private hear(o: number, ear: number, n: number) {
    const s = this.s;
    let near = Infinity;
    for (let i = 0; i < this.noises.length; i += 3) {
      const [x, y] = [this.noises[i], this.noises[i + 1]];
      const d = len(x - s[o + A.x], y - s[o + A.y]);
      const loud = this.noises[i + 2] * ear * (clearLine(this.blocks, s[o + A.x], s[o + A.y], x, y) ? 1 : 0.45);
      if (d > loud || d >= near) continue;
      near = d;
      s[o + A.tx] = x;
      s[o + A.ty] = y;
      if (s[o + A.state] !== SUSPICIOUS) {
        s[o + A.state] = SUSPICIOUS;
        s[o + A.t] = 0;
        this.emit("notice", s[o + A.x], s[o + A.y], n);
      }
    }
  }
  /** 보스는 걷지 않는다. 가장 가까운 사람이나 분신을 겨누고, 알린 뒤, 곧게 쏜다. */
  private boss(o: number, i: number) {
    const s = this.s;
    const phase = s[G.phaseNo];
    if (phase >= 3) {
      s[o + A.state] = STUNNED;
      return;
    }
    if (phase < 1) {
      s[o + A.state] = IDLE;
      s[o + A.dir] = wrap(s[o + A.dir] + 0.5 * STEP);
      return;
    }
    s[o + A.t]++;
    const st = s[o + A.state];
    if (st === IDLE || st === STUNNED) {
      s[o + A.state] = SUSPICIOUS;
      s[o + A.t] = 0;
    } else if (st === SUSPICIOUS) {
      let best = 0;
      let near = Infinity;
      for (let id = 0; id < 5; id++) {
        if ((id > 0 && id < 4 && !this.echo(id - 1, E.live)) || (id === 4 && !s[G.decoy])) continue;
        const [x, y] = this.where(id);
        const d = len(x - s[o + A.x], y - s[o + A.y]);
        if (d < near) [near, best] = [d, id];
      }
      s[o + A.prey] = best;
      const [x, y] = this.where(best);
      this.face(o, Math.atan2(y - s[o + A.y], x - s[o + A.x]), 2.6);
      if (s[o + A.t] > AIM) {
        s[o + A.state] = DETECTING;
        s[o + A.t] = 0;
        this.emit("warn", s[o + A.x], s[o + A.y], i);
      }
    } else if (st === DETECTING && s[o + A.t] > WARN) {
      s[o + A.state] = CHASE;
      s[o + A.t] = 0;
      this.emit("fire", s[o + A.x], s[o + A.y], i);
    } else if (st === CHASE && s[o + A.t] > FIRE) {
      s[o + A.state] = SUSPICIOUS;
      s[o + A.t] = 0;
    }
    if (s[o + A.state] !== CHASE) return;
    const line = this.shot(i);
    this.plan.devices.forEach((d, k) => {
      const f = this.dev0 + k * D.size + D.v;
      if (d.thing.type !== "core" || !d.thing.shield || s[f] || distance(line, d.x, d.y) > 0.55) return;
      s[f] = 1;
      this.emit("shield", d.x, d.y, k);
    });
    if (s[G.status] === PLAY && distance(line, s[G.x], s[G.y]) < 0.42) this.fail(BY_LASER, i);
  }
  /** 보스의 빛줄기가 지나는 줄. */
  shot(i: number) {
    const [x, y, dir] = [this.guard(i, A.x), this.guard(i, A.y), this.guard(i, A.dir)];
    const [dx, dy] = [cos(dir), sin(dir)];
    const d = ray(this.blocks, x, y, dx, dy, 30);
    return [x + dx * 0.9, y + dy * 0.9, x + dx * d, y + dy * d];
  }

  // ── 부딪힘과 얻음 ───────────────────────────────────

  private fail(cause: number, by: number) {
    const s = this.s;
    s[G.status] = CAUGHT;
    s[G.cause] = cause;
    s[G.by] = by;
    this.emit("caught", s[G.x], s[G.y], by);
  }
  private hits() {
    const s = this.s;
    if (s[G.status] !== PLAY) return;
    for (const [i, pts] of this.beams) {
      const { thing } = this.plan.devices[i];
      if (thing.type !== "laser" || thing.light || this.laser(i) !== 2) continue;
      if (distance(pts, s[G.x], s[G.y]) < BEAM_BODY) return this.fail(BY_LASER, i);
    }
    const guards = this.plan.level.guards ?? [];
    for (let i = 0; i < guards.length; i++) {
      const o = this.guard0 + i * A.size;
      if (guards[i].kind === "chronos") {
        if (len(s[o + A.x] - s[G.x], s[o + A.y] - s[G.y]) < 0.95) return this.fail(BY_GUARD, i);
        continue;
      }
      if (s[o + A.state] === STUNNED || s[G.frozen] > 0) continue;
      const touch = (x: number, y: number) => len(s[o + A.x] - x, s[o + A.y] - y) < TOUCH;
      if (touch(s[G.x], s[G.y])) return this.fail(BY_GUARD, i);
      if (s[o + A.state] !== CHASE) continue;
      for (let k = 0; k < SLOTS; k++) {
        const e = this.echo0 + k * E.size;
        if (!s[e + E.live] || guards[i].kind === "mirror" || !touch(s[e + E.x], s[e + E.y])) continue;
        // 붙잡힌 과거는 흩어지고, 빈손이 된 경비는 잠깐 멈칫한다.
        s[e + E.live] = 0;
        s[o + A.state] = STUNNED;
        s[o + A.t] = 0;
        this.emit("pop", s[e + E.x], s[e + E.y], k);
      }
      if (s[G.decoy] > 0 && touch(s[G.decoyX], s[G.decoyY])) {
        s[G.decoy] = 0;
        s[o + A.state] = STUNNED;
        s[o + A.t] = 0;
      }
    }
  }
  private pick() {
    const s = this.s;
    const reach = 0.55 + this.kit.magnet;
    this.plan.devices.forEach(({ thing, x, y }, i) => {
      const o = this.dev0 + i * D.size;
      const { type } = thing;
      if (type !== "gem" && type !== "relic" && type !== "crystal" && type !== "key" && type !== "check") return;
      if (s[o + D.on]) return;
      const d = len(x - s[G.x], y - s[G.y]);
      if (d > (type === "gem" ? reach : 0.55) || (d > 0.55 && !clearLine(this.blocks, s[G.x], s[G.y], x, y))) return;
      if (type === "crystal") {
        // 결정은 되감아도 돌아오지 않는다. 쓴 것은 장부에 적힌다.
        if (this.ledger.crystals & (1 << i)) return;
        this.ledger.crystals |= 1 << i;
        this.ledger.energy = Math.min(this.plan.level.energy + CRYSTAL, this.ledger.energy + CRYSTAL);
      } else s[o + D.on] = 1;
      if (type === "gem") s[G.gems]++;
      if (type === "key") s[G.keys]++;
      if (type === "relic") s[G.relic] = 1;
      this.emit(type, x, y, i);
      if (type === "gem" && s[G.gems] === this.plan.gems) this.emit("exit", ...this.plan.exit);
      if (type === "check") this.check = this.remember();
    });
    if (this.ready && len(this.plan.exit[0] - s[G.x], this.plan.exit[1] - s[G.y]) < 0.5) {
      s[G.status] = WON;
      this.emit("won", s[G.x], s[G.y]);
    }
  }
  /** 보석을 모두 챙기고 핵을 모두 껐으면 나갈 수 있다. */
  get ready() {
    return this.s[G.gems] >= this.plan.gems && this.plan.devices.every((d, i) => d.thing.type !== "core" || this.dev(i, D.on) === 1);
  }

  // ── 시간 ────────────────────────────────────────────

  /** 지금 되감을 수 있는 걸음 수. 남은 힘과 남은 기록 가운데 짧은 쪽. */
  reach() {
    const s = this.s;
    if (s[G.status] === WON || s[G.still]) return 0;
    const now = s[G.tick];
    return Math.max(0, Math.min(this.kit.rewind, now - this.ring.oldest(now), Math.floor(this.ledger.energy * 60 + 1e-6)));
  }
  /** 되감는 동안 보여 줄 순간. 진짜 상태는 건드리지 않는다. */
  peek(back: number, into: Float64Array) {
    if (back === 0) into.set(this.s);
    else this.ring.load(this.s[G.tick] - back, into);
  }
  /** 되감기를 놓는 순간. 버려진 걸음은 분신의 기록이 되고 세계는 그때로 돌아간다. */
  rewind(want: number) {
    this.events.length = 0;
    const back = Math.min(want, this.reach());
    if (back <= 0) return 0;
    const s = this.s;
    const now = s[G.tick];
    const to = now - back;
    let tape: Tape | null = null;
    if (back >= SHORT) {
      const data = new Float64Array((back + 1) * TAPE);
      for (let i = 0; i <= back; i++) {
        data[i * TAPE] = this.ring.peek(to + i, G.x);
        data[i * TAPE + 1] = this.ring.peek(to + i, G.y);
        data[i * TAPE + 2] = this.ring.peek(to + i, G.dir);
        data[i * TAPE + 3] = this.ring.peek(to + i, G.act);
      }
      tape = { id: ++this.ledger.ids, start: to, length: back, data };
      this.tapes.set(tape.id, tape);
      this.cast.push(tape.id);
      // 자리가 모자라면 가장 오래된 분신이 비킨다.
      while (this.cast.length > this.slots) this.tapes.delete(this.cast.shift()!);
    }
    this.ring.load(to, s);
    this.ring.forget(to);
    this.recast();
    this.ledger.energy = Math.max(0, this.ledger.energy - back / 60);
    this.ledger.spent += back / 60;
    this.ledger.rewinds++;
    this.derive();
    this.light();
    this.ring.save(to, s);
    return back;
  }
  /**
   * 분신은 태어난 순간(start)이 아니라 번호와 때로 정해진다. 태어나기 전으로 되감아도 배역에 남아 있다가
   * 그때가 오면 다시 나타난다. 배역에서 밀려난 분신은 저장된 상태에 남아 있어도 지운다.
   */
  private recast() {
    const s = this.s;
    const kept = new Map<number, number[]>();
    for (let i = 0; i < SLOTS; i++) {
      const o = this.echo0 + i * E.size;
      if (this.cast.includes(s[o + E.id])) kept.set(s[o + E.id], Array.from(s.subarray(o, o + E.size)));
    }
    s.fill(0, this.echo0, this.echo0 + SLOTS * E.size);
    this.cast.forEach((id, i) => {
      const o = this.echo0 + i * E.size;
      const old = kept.get(id);
      if (old) s.set(old, o);
      else s[o + E.id] = id;
    });
  }
  private remember(): Mark {
    return { state: this.s.slice(), ledger: { ...this.ledger }, cast: [...this.cast] };
  }
  private restore(mark: Mark, keep: Partial<Ledger>) {
    this.s.set(mark.state);
    this.ledger = { ...mark.ledger, ...keep };
    this.cast = mark.cast.filter((id) => this.tapes.has(id));
    this.ring.clear();
    this.recast();
    this.derive();
    this.light();
    this.ring.save(this.s[G.tick], this.s);
    this.events.length = 0;
  }
  /** 닻을 내린 순간으로 돌아온다. 쓴 힘과 결정은 돌아오지 않는다. */
  private recall() {
    const mark = this.anchor!;
    this.anchor = null;
    this.restore(mark, { ...this.ledger, anchorUsed: true });
    this.emit("power", this.s[G.x], this.s[G.y]);
  }
  /** 체크포인트. 힘과 결정까지 그때의 장부로 함께 돌아가므로 두 번 받을 수 없다. 힘은 적어도 5초를 준다. */
  retry() {
    if (!this.check) return false;
    const { real, rewinds, spent, retries, ids } = this.ledger;
    this.anchor = null;
    this.restore(this.check, { real, rewinds, spent, ids, retries: retries + 1, energy: Math.max(this.check.ledger.energy, Math.min(5, this.plan.level.energy)) });
    return true;
  }
  restart() {
    this.check = this.anchor = null;
    this.tapes.clear();
    this.restore({ state: this.first, cast: [], ledger: { energy: this.plan.level.energy, spent: 0, rewinds: 0, real: 0, crystals: 0, most: 0, retries: 0, ids: 0, anchorUsed: false } }, {});
  }
  /** 같은 순간에서 이어지는 다른 세계. 풀이를 찾는 쪽이 진짜 세계를 건드리지 않고 앞날을 굴려 본다. */
  fork(): Sim {
    const twin = new Sim(this.plan.level, this.kit, this.s[G.rng]);
    for (const [id, tape] of this.tapes) twin.tapes.set(id, tape);
    twin.set(this.s, this.ledger, this.cast);
    return twin;
  }
  set(state: Float64Array, ledger: Ledger, cast: readonly number[]) {
    this.s.set(state);
    this.ledger = { ...ledger };
    this.cast = [...cast];
    this.derive();
    this.light();
  }
  /** 지금 살아 있는 분신 수. */
  get living() {
    let n = 0;
    for (let i = 0; i < SLOTS; i++) n += this.echo(i, E.live);
    return n;
  }
}
/** 끝자리까지 같은지 견주는 지문(FNV-1a). */
export function print(state: Float64Array) {
  const bytes = new Uint8Array(state.buffer, state.byteOffset, state.byteLength);
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193);
  return h >>> 0;
}
