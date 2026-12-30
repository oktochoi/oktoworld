import { createRandom, type Random } from "../random.ts";
import { ARENAS, blocked, buildArena, glow, moveBlocks, push, toLine, type Arena, type Block } from "./arenas.ts";
import { ATTACKS, type AimId, type AttackId } from "./attacks.ts";
import { arm, createGear, fire, onDash, type Gear } from "./arms.ts";
import { Behavior, Eye, type Sight } from "./behavior.ts";
import { Bullets, KIND, hostile } from "./bullets.ts";
import { createFoe, spawnClones, stepFoe, type Cast, type Foe, type Mob } from "./foe.ts";
import { Mind, type Memory, type Style } from "./mind.ts";
import { DT, H, HARDEST, PLAYER, W, formOf, isBoss, tier } from "./rules.ts";
import { compute, level, offers, type Build, type EvolutionId, type Offer, type Stats } from "./upgrades.ts";

/** 한 걸음 동안의 조작. aim은 라디안. */
export interface Input {
  x: number;
  y: number;
  aim: number;
  fire: boolean;
  special: boolean;
  dash: boolean;
  skill: boolean;
  alt: boolean;
}
export const STILL: Input = { x: 0, y: 0, aim: 0, fire: false, special: false, dash: false, skill: false, alt: false };

export type Source = "shot" | "special" | "missile" | "laser" | "lightning" | "orbit" | "explosion" | "drone" | "blackhole" | "pulse" | "blade" | "mine" | "thorns" | "reflect" | "strike" | "blood" | "decoy";
export const SOURCE_NAME: Record<Source, string> = { shot: "기본 사격", special: "특수탄", missile: "유도 미사일", laser: "레이저", lightning: "연쇄 번개", orbit: "위성", explosion: "폭발탄", drone: "전투 드론", blackhole: "블랙홀", pulse: "중력 파동", blade: "에너지 검", mine: "대시 지뢰", thorns: "가시 장갑", reflect: "반사 장갑", strike: "궤도 폭격", blood: "블러드 엔진", decoy: "미끼" };
export type Cause = AttackId | "contact" | "hazard" | "barrier";
export const CAUSE_NAME = { ...(Object.fromEntries(ATTACKS.map((a) => [a.id, a.name])) as Record<AttackId, string>), contact: "몸통 부딪힘", hazard: "달아오른 바닥", barrier: "에너지 장벽" } satisfies Record<Cause, string>;

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  aim: number;
  hp: number;
  shield: number;
  shieldWait: number;
  dash: number;
  dashX: number;
  dashY: number;
  charges: number;
  recharge: number;
  safe: number;
  fire: number;
  special: number;
  skill: number;
  alt: number;
  hurt: number;
  /** 흡혈로 채울 수 있는 남은 몫. 무한 회복을 막는다. */
  thirst: number;
  /** 잇달아 맞힌 횟수. */
  streak: number;
  streakLeft: number;
  revived: boolean;
  stopped: boolean;
}
/** 바닥에 먼저 보였다가 켜지는 위험. */
export interface Danger {
  kind: "blast" | "beam" | "sweep" | "bolt" | "mine" | "well" | "lane" | "mark";
  x: number;
  y: number;
  r: number;
  /** 선분들의 꺾이는 점. x, y가 번갈아 놓인다. */
  path: number[];
  warn: number;
  warnMax: number;
  live: number;
  liveMax: number;
  damage: number;
  cast: number;
  cause: AttackId;
  struck: boolean;
  angle: number;
  spin: number;
  arms: number;
}
/** 플레이어가 놓은 것. */
export interface Device {
  kind: "mine" | "hole" | "strike" | "decoy";
  x: number;
  y: number;
  r: number;
  left: number;
  max: number;
  damage: number;
  eaten: number;
}
export interface Pickup {
  x: number;
  y: number;
  left: number;
}
export interface Happening {
  type: "shoot" | "cast" | "warn" | "launch" | "hit" | "crit" | "plate" | "shieldHit" | "shieldBreak" | "hurt" | "block" | "dash" | "evade" | "special" | "pulse" | "decoy" | "explosion" | "laser" | "lightning" | "slash" | "kill" | "morph" | "crash" | "teleport" | "beam" | "blast" | "bolt" | "clang" | "heal" | "revive" | "stop" | "win" | "dead" | "break" | "strike" | "hole" | "erase" | "terrain";
  x: number;
  y: number;
  /** 크기나 피해. */
  v?: number;
  angle?: number;
  path?: number[];
  source?: Source;
  attack?: AttackId;
}
export interface Hit {
  x: number;
  y: number;
  cause: Cause;
  amount: number;
  time: number;
}
/** 적이 찍은 자리와 그때 실제로 있던 자리. */
export interface Guess {
  how: AimId;
  x: number;
  y: number;
  at: number;
  rx?: number;
  ry?: number;
}
export interface Tally {
  dealt: Partial<Record<Source, number>>;
  taken: number;
  hits: Hit[];
  guesses: Guess[];
  casts: number;
  landed: number;
  dodged: number;
  byAttack: { used: number; hit: number; damage: number }[];
  /** 스테이지마다 적의 공격이 맞은 비율. */
  rates: { stage: number; casts: number; landed: number }[];
  kills: number;
  time: number;
}
export type Status = "intro" | "fight" | "won" | "dead";

export interface Options {
  seed: number;
  style?: Style;
  memory?: Memory | null;
  stage?: number;
  build?: Build;
  /** 능력치 성장을 멈추고 견줄 때 쓴다. */
  fixed?: { hp?: number };
}

export class World {
  readonly random: Random;
  readonly mind: Mind;
  readonly bullets = new Bullets();
  /** 새로 낳은 탄환과 섞이지 않도록 난수를 나눈다. */
  readonly eye = new Eye();
  readonly seen: Sight = { x: 0, y: 0, vx: 0, vy: 0, dashing: false, hp: 1 };
  player: Player;
  foe: Foe;
  mobs: Mob[] = [];
  dangers: Danger[] = [];
  devices: Device[] = [];
  pickups: Pickup[] = [];
  casts: Cast[] = [];
  events: Happening[] = [];
  arena: Arena;
  gear: Gear = createGear();
  build: Build;
  evolved: EvolutionId[] = [];
  stats: Stats;
  stage: number;
  status: Status = "intro";
  /** 지금 상태로 지난 시간. */
  since = 0;
  tick = 0;
  /** 이 스테이지에서 싸운 시간. */
  clock = 0;
  /** 적의 시간이 멈춘 남은 시간. */
  stopped = 0;
  readonly tally: Tally = { dealt: {}, taken: 0, hits: [], guesses: [], casts: 0, landed: 0, dodged: 0, byAttack: ATTACKS.map(() => ({ used: 0, hit: 0, damage: 0 })), rates: [], kills: 0, time: 0 };
  lastCause: Cause | null = null;
  nextId = 1;
  readonly options: Options;
  private held = false;

  constructor(options: Options) {
    this.options = options;
    this.random = createRandom(options.seed);
    this.mind = new Mind(options.style ?? "adaptive");
    if (options.memory) this.mind.recall(options.memory);
    this.stage = options.stage ?? 1;
    this.build = { ...options.build };
    this.stats = compute(this.build);
    this.player = { x: W / 2, y: H - 170, vx: 0, vy: 0, aim: -Math.PI / 2, hp: this.stats.maxHp, shield: 0, shieldWait: 0, dash: 0, dashX: 0, dashY: 0, charges: 1, recharge: 0, safe: 0, fire: 0, special: 0, skill: 0, alt: 0, hurt: 0, thirst: 0, streak: 0, streakLeft: 0, revived: false, stopped: false };
    this.arena = buildArena(this.stage, this.random);
    this.foe = createFoe(this);
    this.enter();
  }
  get behavior(): Behavior {
    return this.mind.behavior;
  }
  get tier() {
    return tier(this.stage);
  }
  get shieldMax() {
    const n = level(this.build, "shield");
    return n ? 15 + n * 13 : 0;
  }
  get dashes() {
    return 1 + level(this.build, "doubledash");
  }
  get decoy() {
    return this.devices.find((d) => d.kind === "decoy");
  }
  has(id: EvolutionId) {
    return this.evolved.includes(id);
  }
  emit(type: Happening["type"], x: number, y: number, more: Omit<Happening, "type" | "x" | "y"> = {}) {
    if (this.events.length < 400) this.events.push({ type, x, y, ...more });
  }

  /** 스테이지의 처음 모습을 만든다. */
  private enter() {
    this.bullets.count = 0;
    this.mobs = [];
    this.dangers = [];
    this.devices = [];
    this.pickups = [];
    this.casts = [];
    this.status = "intro";
    this.since = this.clock = this.stopped = 0;
    const p = this.player;
    p.vx = p.vy = p.dash = p.safe = 0;
    p.charges = this.dashes;
    p.shield = this.shieldMax;
    p.stopped = false;
    this.settle(p, PLAYER.body);
    this.sight();
    this.eye.reset(this.seen);
    this.behavior.cut();
    if (this.foe.form === 3) spawnClones(this);
  }
  /** 지금 모습을 seen에 적는다. 적에게는 Eye를 거친 것만 준다. */
  private sight() {
    const p = this.player;
    Object.assign(this.seen, { x: p.x, y: p.y, vx: p.vx, vy: p.vy, dashing: p.dash > 0, hp: p.hp / this.stats.maxHp });
  }
  offers(): Offer[] {
    return offers(this.build, this.evolved, this.stage, this.random);
  }
  take(offer: Offer) {
    const before = this.stats.maxHp;
    if (offer.type === "evolution") this.evolved.push(offer.id);
    else this.build = { ...this.build, [offer.id]: level(this.build, offer.id) + 1 };
    this.stats = compute(this.build);
    // 최대 체력이 늘면 늘어난 만큼은 채워 준다.
    this.player.hp += Math.max(0, this.stats.maxHp - before);
  }
  /** 다음 스테이지로 간다. 배운 것은 이어지고 능력치는 정한 만큼만 오른다. */
  advance() {
    this.stage++;
    this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.maxHp * 0.2);
    this.player.x = W / 2;
    this.player.y = H - 170;
    this.arena = buildArena(this.stage, this.random);
    this.foe = createFoe(this);
    this.enter();
  }
  get introLength() {
    return isBoss(this.stage) ? 2.4 : 1.1;
  }

  step(input: Input) {
    this.tick++;
    this.since += DT;
    if (this.status === "won" || this.status === "dead") {
      this.drift(DT);
      return;
    }
    if (this.status === "intro" && this.since >= this.introLength) {
      this.status = "fight";
      this.since = 0;
    }
    const fighting = this.status === "fight";
    if (fighting) {
      this.clock += DT;
      this.tally.time += DT;
    }
    this.stopped = Math.max(0, this.stopped - DT);
    const slow = this.stopped > 0 ? DT * 0.06 : DT;
    moveBlocks(this.arena, this.clock);

    // 적은 플레이어가 이번 걸음에 움직이기 전, 그것도 0.2초 전에 본 모습만으로 정한다.
    this.sight();
    this.eye.pass({ ...this.seen }, this.seen);
    if (fighting) {
      const lure = this.decoy;
      if (lure) Object.assign(this.seen, { x: lure.x, y: lure.y, vx: 0, vy: 0, dashing: false });
      else this.behavior.see(this.tick, this.seen, this.foe.x, this.foe.y, this.casts.some((c) => !c.done));
      stepFoe(this, slow);
    }
    this.movePlayer(input);
    if (fighting) {
      fire(this, input);
      arm(this, slow);
    }
    this.moveBullets(slow);
    if (fighting) {
      this.stepDangers(slow);
      this.stepZones();
    }
    this.settleCasts();
    this.recover();
    if (this.foe.hp <= 0 && fighting) this.finish("won");
  }

  private finish(status: "won" | "dead") {
    this.status = status;
    this.since = 0;
    for (const cast of this.casts) this.close(cast);
    this.casts = [];
    this.dangers = [];
    const last = this.tally.rates.at(-1);
    if (last?.stage !== this.stage) this.tally.rates.push({ stage: this.stage, casts: 0, landed: 0 });
    if (status === "won") {
      this.tally.kills++;
      this.wipe(this.foe.x, this.foe.y, 9999);
      this.mobs = [];
      this.mind.adapt();
      this.emit("win", this.foe.x, this.foe.y);
    } else this.emit("dead", this.player.x, this.player.y);
  }
  private drift(dt: number) {
    const p = this.player;
    p.vx *= 0.92;
    p.vy *= 0.92;
    if (this.status === "won") {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      this.settle(p, PLAYER.body);
    }
  }

  // ── 플레이어
  private movePlayer(input: Input) {
    const p = this.player;
    const far = Math.hypot(input.x, input.y);
    const scale = far > 1 ? 1 / far : 1;
    const ix = input.x * scale;
    const iy = input.y * scale;
    p.aim = input.aim;
    if (input.dash && !this.held && p.charges > 0 && p.dash <= 0) {
      const length = far > 0.1 ? far : 1;
      p.dashX = far > 0.1 ? input.x / length : Math.cos(p.aim);
      p.dashY = far > 0.1 ? input.y / length : Math.sin(p.aim);
      p.dash = PLAYER.dashTime;
      p.safe = Math.max(p.safe, PLAYER.dashTime + PLAYER.dashSafe);
      p.charges--;
      if (p.recharge <= 0) p.recharge = this.stats.dashCooldown;
      this.emit("dash", p.x, p.y, { angle: Math.atan2(p.dashY, p.dashX) });
      onDash(this);
    }
    this.held = input.dash;
    if (p.dash > 0) {
      p.dash -= DT;
      p.vx = p.dashX * PLAYER.dashSpeed;
      p.vy = p.dashY * PLAYER.dashSpeed;
      if (p.dash <= 0) {
        p.vx = p.dashX * this.stats.speed;
        p.vy = p.dashY * this.stats.speed;
      }
    } else {
      const k = 1 - Math.exp(-PLAYER.accel * DT);
      p.vx += (ix * this.stats.speed - p.vx) * k;
      p.vy += (iy * this.stats.speed - p.vy) * k;
    }
    p.x += p.vx * DT;
    p.y += p.vy * DT;
    this.settle(p, PLAYER.body);
  }
  /** 벽과 구조물 밖으로 밀어낸다. 부딪혔으면 true. */
  settle(o: { x: number; y: number }, r: number) {
    const out: [number, number] = [0, 0];
    let hit = false;
    for (const b of this.arena.blocks) {
      if (push(o.x, o.y, r, b, out)) {
        o.x += out[0];
        o.y += out[1];
        hit = true;
      }
    }
    const x = Math.min(W - r, Math.max(r, o.x));
    const y = Math.min(H - r, Math.max(r, o.y));
    if (x !== o.x || y !== o.y) hit = true;
    o.x = x;
    o.y = y;
    return hit;
  }
  private recover() {
    const p = this.player;
    const s = this.stats;
    p.safe = Math.max(0, p.safe - DT);
    p.hurt = Math.max(0, p.hurt - DT);
    p.special = Math.max(0, p.special - DT);
    p.skill = Math.max(0, p.skill - DT);
    p.alt = Math.max(0, p.alt - DT);
    p.thirst = Math.min(s.maxHp * 0.06, p.thirst + s.maxHp * 0.06 * DT);
    if (p.streakLeft > 0 && (p.streakLeft -= DT) <= 0) p.streak = 0;
    if (p.charges < this.dashes) {
      p.recharge -= DT;
      if (p.recharge <= 0) {
        p.charges++;
        p.recharge = p.charges < this.dashes ? s.dashCooldown : 0;
      }
    }
    if (s.regen && p.hp > 0) p.hp = Math.min(s.maxHp, p.hp + s.regen * DT);
    p.shieldWait = Math.max(0, p.shieldWait - DT);
    if (p.shieldWait <= 0 && p.shield < this.shieldMax) p.shield = Math.min(this.shieldMax, p.shield + this.shieldMax * 0.35 * DT);
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      const dx = p.x - item.x;
      const dy = p.y - item.y;
      const d = Math.hypot(dx, dy);
      if (d < 130 && d > 1) {
        item.x += (dx / d) * 260 * DT;
        item.y += (dy / d) * 260 * DT;
      }
      if (d < 26) {
        p.hp = Math.min(s.maxHp, p.hp + 6 + s.maxHp * 0.03);
        this.emit("heal", p.x, p.y, { v: 6 + s.maxHp * 0.03 });
        this.pickups.splice(i, 1);
      } else if ((item.left -= DT) <= 0) this.pickups.splice(i, 1);
    }
  }
  /** 플레이어에게 피해를 준다. 피했거나 막았으면 false. */
  hurt(amount: number, cause: Cause, cast: number, x: number, y: number) {
    const p = this.player;
    if (this.status !== "fight" || p.hp <= 0) return false;
    if (p.safe > 0) {
      if (p.dash > 0) this.emit("evade", p.x, p.y);
      return false;
    }
    const s = this.stats;
    const loss = Math.min(s.maxHp * HARDEST, Math.max(1, amount * (1 - s.armor)));
    const open = this.casts.find((c) => c.id === cast);
    if (open) {
      open.dealt += loss / s.maxHp;
      open.hits++;
    }
    p.safe = PLAYER.hurtSafe;
    p.shieldWait = 4;
    this.lastCause = cause;
    const blockedBy = Math.min(p.shield, loss);
    p.shield -= blockedBy;
    const left = loss - blockedBy;
    if (blockedBy > 0) this.emit(p.shield <= 0 ? "shieldBreak" : "block", p.x, p.y, { v: 1 });
    if (left <= 0) {
      if (this.has("fortress")) this.sendBack(p.x, p.y, 8, loss * 2.5);
      return true;
    }
    p.hp -= left;
    p.hurt = 0.35;
    p.streak = 0;
    this.tally.taken += left;
    this.tally.hits.push({ x: p.x, y: p.y, cause, amount: left, time: this.tally.time });
    this.emit("hurt", p.x, p.y, { v: left, angle: Math.atan2(p.y - y, p.x - x) });
    const thorns = level(this.build, "thorns");
    if (thorns) {
      this.wipe(p.x, p.y, 110);
      this.burst(p.x, p.y, 110, s.damage * (1 + thorns), "thorns");
    }
    const stop = level(this.build, "timestop");
    if (stop && !p.stopped && p.hp > 0 && p.hp < s.maxHp * 0.3) {
      p.stopped = true;
      this.stopped = 1.6 + stop * 0.8;
      this.emit("stop", p.x, p.y);
    }
    if (p.hp <= 0) {
      if (level(this.build, "revival") && !p.revived) {
        p.revived = true;
        p.hp = s.maxHp * 0.4;
        p.safe = 2;
        this.wipe(p.x, p.y, 420);
        this.emit("revive", p.x, p.y);
      } else {
        p.hp = 0;
        this.finish("dead");
      }
    }
    return true;
  }
  /** 사방으로 되쏜다. */
  sendBack(x: number, y: number, n: number, damage: number) {
    const base = Math.atan2(this.foe.y - y, this.foe.x - x);
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.16;
      this.bullets.add(x, y, Math.cos(a) * 720, Math.sin(a) * 720, { kind: KIND.returned, damage, r: 6, life: 1.6 });
    }
  }

  // ── 적에게 주는 피해
  /** 공격력에 상황 보정을 얹는다. */
  get might() {
    const rage = level(this.build, "berserker");
    return this.stats.damage * (1 + rage * 0.35 * (1 - Math.max(0, this.player.hp) / this.stats.maxHp));
  }
  strike(target: Foe | Mob, amount: number, source: Source, x: number, y: number, shieldBonus = 0) {
    if (this.status !== "fight" || target.hp <= 0) return;
    const s = this.stats;
    const crit = this.random() < s.crit;
    let v = amount * (crit ? s.critDamage : 1);
    const p = this.player;
    if ("form" in target) {
      if (target.morph > 0) {
        this.emit("clang", x, y);
        return;
      }
      if (target.shield > 0) {
        const hit = v * (1 + shieldBonus);
        target.shield -= hit;
        this.count(source, Math.min(hit, target.shield + hit));
        if (target.shield <= 0) {
          target.shield = 0;
          target.stun = Math.max(target.stun, 1.3);
          this.emit("shieldBreak", target.x, target.y, { v: 2 });
        } else this.emit("shieldHit", x, y, { v: hit });
        return;
      }
      if (target.plates.length) {
        const turn = (Math.atan2(y - target.y, x - target.x) - target.spin) / (2 * Math.PI);
        const i = Math.floor((turn - Math.floor(turn)) * target.plates.length) % target.plates.length;
        if (target.plates[i] > 0) {
          target.plates[i] -= v;
          v *= 0.5;
          if (target.plates[i] <= 0) this.emit("plate", target.x, target.y, { angle: ((i + 0.5) / target.plates.length) * 2 * Math.PI + target.spin });
        }
      }
    }
    const dealt = Math.min(target.hp, v);
    target.hp -= v;
    target.hurt = 0.12;
    this.count(source, dealt);
    if (s.lifesteal && p.hp > 0) {
      const heal = Math.min(p.thirst, dealt * s.lifesteal, s.maxHp - p.hp);
      p.hp += heal;
      p.thirst -= heal;
    }
    this.emit(crit ? "crit" : "hit", x, y, { v, source });
    if (!("form" in target) && target.hp <= 0) {
      this.emit("kill", target.x, target.y);
      this.tally.kills++;
      if (this.random() < (target.kind === "clone" ? 0.3 : 0.6)) this.pickups.push({ x: target.x, y: target.y, left: 10 });
    }
  }
  private count(source: Source, v: number) {
    this.tally.dealt[source] = (this.tally.dealt[source] ?? 0) + v;
  }
  /** 원 안의 모든 적에게. */
  burst(x: number, y: number, r: number, damage: number, source: Source) {
    for (const t of this.targets()) if (Math.hypot(t.x - x, t.y - y) < r + t.r) this.strike(t, damage, source, t.x + (x - t.x) * 0.4, t.y + (y - t.y) * 0.4);
    for (const b of this.arena.blocks) if (b.hp && Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y) < r + b.w / 2) this.chip(b, damage);
  }
  targets(): (Foe | Mob)[] {
    return this.foe.hp > 0 && this.foe.fade <= 0 ? [this.foe, ...this.mobs] : [...this.mobs];
  }
  nearest(x: number, y: number, within = Infinity) {
    let best: Foe | Mob | null = null;
    let least = within;
    for (const t of this.targets()) {
      const d = Math.hypot(t.x - x, t.y - y) - t.r;
      if (d < least) {
        least = d;
        best = t;
      }
    }
    return best;
  }
  chip(b: Block, damage: number) {
    if (!b.hp) return;
    b.hp -= damage;
    if (b.hp > 0) return;
    this.arena.blocks.splice(this.arena.blocks.indexOf(b), 1);
    this.emit("break", b.x + b.w / 2, b.y + b.h / 2);
    if (this.random() < 0.5) this.pickups.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, left: 12 });
  }
  /** 원 안의 적 탄환을 지우고 그 수를 돌려준다. */
  wipe(x: number, y: number, r: number) {
    const b = this.bullets;
    let n = 0;
    for (let i = b.count - 1; i >= 0; i--) {
      if (!hostile(b.kind[i]) || Math.abs(b.x[i] - x) > r || Math.abs(b.y[i] - y) > r) continue;
      if (Math.hypot(b.x[i] - x, b.y[i] - y) > r) continue;
      this.emit("erase", b.x[i], b.y[i]);
      this.drop(i);
      n++;
    }
    return n;
  }
  drop(i: number) {
    const id = this.bullets.cast[i];
    if (id >= 0) {
      const cast = this.casts.find((c) => c.id === id);
      if (cast) cast.shots--;
    }
    this.bullets.remove(i);
  }
  shoot(cast: Cast | null, x: number, y: number, angle: number, speed: number, kind: (typeof KIND)["foe" | "heavy" | "seeker" | "bouncer" | "orb" | "pellet"], damage: number, r: number, life: number, bounce = 0) {
    const i = this.bullets.add(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, { kind, damage, r, life, bounce, cast: cast?.id });
    if (i >= 0 && cast) cast.shots++;
  }

  private moveBullets(slow: number) {
    const b = this.bullets;
    const p = this.player;
    const targets = this.targets();
    const { blocks, zones } = this.arena;
    const safes = zones.filter((z) => z.kind === "safe" && glow(z, this.clock) >= 1);
    const pulls = zones.filter((z) => z.kind === "pull");
    const reflect = level(this.build, "reflect");
    for (let i = b.count - 1; i >= 0; i--) {
      const kind = b.kind[i];
      const foe = kind >= 10;
      const dt = foe ? slow : DT;
      if (kind === KIND.seeker || kind === KIND.missile || kind === KIND.blade) this.home(i, kind, dt);
      for (const z of pulls) {
        // 중력장은 양쪽 탄환의 길을 똑같이 휜다.
        const dx = z.x - b.x[i];
        const dy = z.y - b.y[i];
        const d2 = dx * dx + dy * dy;
        if (d2 < z.r * z.r && d2 > 100) {
          const g = (260 * dt) / Math.sqrt(d2);
          b.vx[i] += dx * g;
          b.vy[i] += dy * g;
        }
      }
      const x = (b.x[i] += b.vx[i] * dt);
      const y = (b.y[i] += b.vy[i] * dt);
      b.age[i] += dt;
      let gone = (b.life[i] -= dt) <= 0;
      const r = b.r[i];

      if (!gone && (x < r || x > W - r || y < r || y > H - r)) {
        if (b.bounce[i] > 0) {
          if (x < r || x > W - r) b.vx[i] *= -1;
          if (y < r || y > H - r) b.vy[i] *= -1;
          b.x[i] = Math.min(W - r, Math.max(r, x));
          b.y[i] = Math.min(H - r, Math.max(r, y));
          b.bounce[i]--;
          b.last[i] = -1;
          if (!foe) b.damage[i] *= 1.2;
        } else gone = true;
      }
      if (!gone) {
        for (const block of blocks) {
          if (x < block.x - r || x > block.x + block.w + r || y < block.y - r || y > block.y + block.h + r) continue;
          if (!foe) this.chip(block, b.damage[i]);
          if (b.bounce[i] > 0) {
            // 덜 파고든 축으로 튕긴다.
            const dx = Math.min(x - block.x + r, block.x + block.w + r - x);
            const dy = Math.min(y - block.y + r, block.y + block.h + r - y);
            if (dx < dy) {
              b.vx[i] = Math.abs(b.vx[i]) * (x < block.x + block.w / 2 ? -1 : 1);
              b.x[i] += b.vx[i] * dt;
            } else {
              b.vy[i] = Math.abs(b.vy[i]) * (y < block.y + block.h / 2 ? -1 : 1);
              b.y[i] += b.vy[i] * dt;
            }
            b.bounce[i]--;
          } else gone = true;
          break;
        }
      }
      if (gone) {
        if (!foe && b.burst[i] > 0) this.explode(b.x[i], b.y[i], b.burst[i], b.damage[i]);
        if (kind === KIND.special) this.openHole(b.x[i], b.y[i]);
        this.drop(i);
        continue;
      }
      if (foe) {
        const dx = x - p.x;
        const dy = y - p.y;
        const d2 = dx * dx + dy * dy;
        if (reflect && p.dash > 0 && d2 < 48 * 48) {
          const speed = 760;
          const a = Math.atan2(this.foe.y - y, this.foe.x - x);
          const damage = b.damage[i] * (1 + reflect);
          this.drop(i);
          b.add(x, y, Math.cos(a) * speed, Math.sin(a) * speed, { kind: KIND.returned, damage, r: 6, life: 1.6 });
          continue;
        }
        if (d2 < (r + PLAYER.hit) ** 2) {
          const id = b.cast[i];
          const cast = this.casts.find((c) => c.id === id);
          const cause = cast ? ATTACKS[cast.attack].id : kind === KIND.pellet ? "drone" : "straight";
          // 대시로 지나간 탄환은 그대로 두고, 방금 맞아 봐주는 동안의 탄환은 지운다.
          if (this.hurt(b.damage[i], cause, id, x - b.vx[i], y - b.vy[i]) || p.dash <= 0) {
            if (i < b.count) this.drop(i);
          }
          if (this.status !== "fight") return;
          continue;
        }
        if (safes.some((z) => (x - z.x) ** 2 + (y - z.y) ** 2 < z.r * z.r)) this.drop(i);
      } else {
        for (const t of targets) {
          if (t.hp <= 0 || b.last[i] === t.id) continue;
          if ((x - t.x) ** 2 + (y - t.y) ** 2 > (r + t.r) ** 2) continue;
          b.last[i] = t.id;
          this.land(i, t, kind);
          if (b.pierce[i] > 0) b.pierce[i]--;
          else {
            this.drop(i);
            break;
          }
        }
        // 유도 미사일은 쏘아 떨어뜨릴 수 있다.
        if (i < b.count && b.kind[i] === kind && b.x[i] === x) this.intercept(i, x, y, r);
      }
    }
  }
  /** 플레이어 탄환이 날아오는 미사일과 부딪히면 둘 다 사라진다. */
  private intercept(i: number, x: number, y: number, r: number) {
    const b = this.bullets;
    for (let j = b.count - 1; j >= 0; j--) {
      if (b.kind[j] !== KIND.seeker || (b.x[j] - x) ** 2 + (b.y[j] - y) ** 2 > (r + b.r[j] + 4) ** 2) continue;
      this.emit("explosion", b.x[j], b.y[j], { v: 26 });
      this.drop(Math.max(i, j));
      this.drop(Math.min(i, j));
      return;
    }
  }
  private land(i: number, t: Foe | Mob, kind: number) {
    const b = this.bullets;
    const p = this.player;
    const { build } = this;
    let v = b.damage[i];
    const x = b.x[i];
    const y = b.y[i];
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    const source: Source = kind === KIND.special ? "special" : kind === KIND.missile ? "missile" : kind === KIND.blade ? "blood" : kind === KIND.drone ? "drone" : kind === KIND.returned ? "reflect" : "shot";
    if (source === "shot") {
      v *= 1 + level(build, "sniper") * 0.22 * Math.min(1, Math.max(0, (d - 200) / 400));
      if (d < 220) v *= 1 + level(build, "brawler") * 0.2;
      const focus = level(build, "focus");
      if (focus) {
        v *= 1 + Math.min(focus * 0.2, p.streak * 0.02);
        p.streak++;
        p.streakLeft = 1.2;
      }
    }
    this.strike(t, v, source, x, y, level(build, "piercing") * 0.25);
    const frost = level(build, "frost");
    if (frost) t.slow = Math.max(t.slow, 0.1 + frost * 0.08);
    if ("form" in t) {
      // 살짝 밀려나는 반응. 큰 몸일수록 덜 밀린다.
      const push = (kind === KIND.special ? 90 : 9) / (t.r / 26);
      const speed = Math.hypot(b.vx[i], b.vy[i]) || 1;
      t.kx += (b.vx[i] / speed) * push;
      t.ky += (b.vy[i] / speed) * push;
    }
    if (b.burst[i] > 0) this.explode(x, y, b.burst[i], v * 0.7);
    if (kind === KIND.special) this.openHole(x, y);
    if (kind === KIND.blade) return;
    const bolt = level(build, "lightning");
    if (bolt && source === "shot" && this.random() < 0.1 + bolt * 0.06) this.chain(t, bolt);
    if (this.has("bloodengine") && source === "shot" && p.hp < this.stats.maxHp / 2) {
      const a = p.aim + (this.random() - 0.5) * 2.4;
      b.add(p.x, p.y, Math.cos(a) * 520, Math.sin(a) * 520, { kind: KIND.blade, damage: this.might * 0.45, r: 9, life: 1.4 });
    }
  }
  private chain(from: Foe | Mob, n: number) {
    const path = [this.player.x, this.player.y, from.x, from.y];
    const done = new Set([from.id]);
    this.strike(from, this.might * 1.1, "lightning", from.x, from.y);
    let at = from;
    for (let k = 1; k <= n; k++) {
      let next: Foe | Mob | null = null;
      let least = 300;
      for (const t of this.targets()) {
        const d = Math.hypot(t.x - at.x, t.y - at.y);
        if (!done.has(t.id) && d < least) [next, least] = [t, d];
      }
      if (!next) break;
      done.add(next.id);
      path.push(next.x, next.y);
      this.strike(next, this.might * 0.9, "lightning", next.x, next.y);
      at = next;
    }
    this.emit("lightning", from.x, from.y, { path });
  }
  explode(x: number, y: number, r: number, damage: number) {
    this.emit("explosion", x, y, { v: r });
    this.burst(x, y, r, damage, "explosion");
  }
  private openHole(x: number, y: number) {
    const n = level(this.build, "blackhole");
    if (!n || this.devices.some((d) => d.kind === "hole")) return;
    const left = 1.4 + n * 0.6;
    this.devices.push({ kind: "hole", x, y, r: 105 + n * 12, left, max: left, damage: this.might * 0.5, eaten: 0 });
    this.emit("hole", x, y);
  }
  /** 가까운 상대 쪽으로 조금씩 돈다. */
  private home(i: number, kind: number, dt: number) {
    const b = this.bullets;
    const target = kind === KIND.seeker ? (this.decoy ?? this.player) : this.nearest(b.x[i], b.y[i]);
    if (!target) return;
    const speed = Math.hypot(b.vx[i], b.vy[i]);
    const now = Math.atan2(b.vy[i], b.vx[i]);
    let turn = Math.atan2(target.y - b.y[i], target.x - b.x[i]) - now;
    turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
    // 적의 미사일은 천천히 돌아서 옆으로 뛰면 지나친다.
    const most = (kind === KIND.seeker ? 1.7 : this.has("missilestorm") ? 9 : 5.5) * dt;
    const a = now + Math.min(most, Math.max(-most, turn));
    b.vx[i] = Math.cos(a) * speed;
    b.vy[i] = Math.sin(a) * speed;
  }

  // ── 바닥의 위험
  danger(d: Partial<Danger> & Pick<Danger, "kind" | "x" | "y" | "warn" | "live" | "cause" | "cast">) {
    this.dangers.push({ r: 0, path: [], damage: 0, struck: false, angle: 0, spin: 0, arms: 1, ...d, warnMax: d.warn, liveMax: d.live });
    // 적이 정한 걸음에 바로 한 번 줄어드므로 그만큼 더해 둔다. 경고가 한 걸음 일찍 끝나지 않는다.
    this.dangers[this.dangers.length - 1].warn += DT;
  }
  private stepDangers(dt: number) {
    const p = this.player;
    for (let i = this.dangers.length - 1; i >= 0; i--) {
      const d = this.dangers[i];
      if (d.warn > 0) {
        d.warn -= dt;
        if (d.warn <= 0 && d.kind !== "lane" && d.kind !== "mark" && d.kind !== "mine") this.emit(d.kind === "bolt" ? "bolt" : d.kind === "blast" ? "blast" : "beam", d.x, d.y, { v: d.r, path: d.path });
        if (d.warn > 0 || d.kind === "lane" || d.kind === "mark") {
          if (d.warn <= 0) this.dangers.splice(i, 1);
          continue;
        }
      }
      d.live -= dt;
      const far = Math.hypot(p.x - d.x, p.y - d.y);
      if (d.kind === "mine") {
        // 묻힌 지뢰는 가까이 온 것을 보고 0.45초 뒤에 터지는 폭발로 바뀐다.
        if (far < 58 || d.live <= 0) {
          this.dangers.splice(i, 1);
          if (d.live > 0) this.danger({ kind: "blast", x: d.x, y: d.y, r: d.r, warn: 0.45, live: 0.12, damage: d.damage, cast: d.cast, cause: "mine" });
        }
        continue;
      }
      if (d.kind === "sweep") {
        d.x = this.foe.x;
        d.y = this.foe.y;
        d.angle += d.spin * dt;
        d.path = [];
        for (let k = 0; k < d.arms; k++) d.path.push(...this.reach(d.x, d.y, d.angle + (k / d.arms) * 2 * Math.PI));
        for (let k = 0; k < d.arms; k++) if (toLine(p.x, p.y, d.path[k * 4], d.path[k * 4 + 1], d.path[k * 4 + 2], d.path[k * 4 + 3]) < d.r + PLAYER.hit) this.hurt(d.damage, d.cause, d.cast, d.x, d.y);
      } else if (d.kind === "well") {
        if (far < d.r && far > 1 && p.dash <= 0) {
          const pull = 150 * (1 - (0.5 * far) / d.r) * dt;
          p.x += ((d.x - p.x) / far) * pull;
          p.y += ((d.y - p.y) / far) * pull;
          this.settle(p, PLAYER.body);
        }
        if (far < 30 + PLAYER.hit) this.hurt(d.damage, d.cause, d.cast, d.x, d.y);
      } else if (!d.struck) {
        let hit = false;
        if (d.kind === "blast") hit = far < d.r + PLAYER.hit * 0.5;
        else for (let k = 0; k + 3 < d.path.length; k += 2) hit ||= toLine(p.x, p.y, d.path[k], d.path[k + 1], d.path[k + 2], d.path[k + 3]) < d.r + PLAYER.hit;
        if (hit && this.hurt(d.damage, d.cause, d.cast, d.x, d.y)) d.struck = true;
      }
      if (this.status !== "fight") return;
      if (d.live <= 0) this.dangers.splice(i, 1);
    }
  }
  /** 광선이 벽이나 구조물에 닿을 때까지의 선분. */
  reach(x: number, y: number, angle: number): [number, number, number, number] {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let t = Math.min(dx > 0 ? (W - x) / dx : dx < 0 ? -x / dx : 1e9, dy > 0 ? (H - y) / dy : dy < 0 ? -y / dy : 1e9);
    for (const b of this.arena.blocks) t = Math.min(t, rayBox(b, x, y, dx, dy));
    return [x, y, x + dx * t, y + dy * t];
  }
  private stepZones() {
    const p = this.player;
    for (const z of this.arena.zones) {
      const on = glow(z, this.clock) >= 1;
      const d = Math.hypot(p.x - z.x, p.y - z.y);
      if (!on || d > z.r) continue;
      if (z.kind === "hazard") this.hurt(7 * this.tier.damage, "hazard", -1, z.x, z.y);
      else if (z.kind === "heal") p.hp = Math.min(this.stats.maxHp, p.hp + this.stats.maxHp * 0.035 * DT);
      else if (z.kind === "pull" && d > 1 && p.dash <= 0) {
        p.x += ((z.x - p.x) / d) * 60 * DT;
        p.y += ((z.y - p.y) / d) * 60 * DT;
      }
      if (this.status !== "fight") return;
    }
    const bar = this.arena.barrier;
    if (bar) {
      bar.angle += bar.spin * (this.stopped > 0 ? 0.06 : 1) * DT;
      const dx = Math.cos(bar.angle) * bar.length;
      const dy = Math.sin(bar.angle) * bar.length;
      if (toLine(p.x, p.y, bar.x - dx, bar.y - dy, bar.x + dx, bar.y + dy) < 7 + PLAYER.hit) this.hurt(9 * this.tier.damage, "barrier", -1, bar.x, bar.y);
    }
  }

  // ── 공격의 결과
  private settleCasts() {
    for (const g of this.tally.guesses) {
      if (g.rx === undefined && this.tally.time >= g.at) {
        g.rx = this.player.x;
        g.ry = this.player.y;
      }
    }
    for (let i = this.casts.length - 1; i >= 0; i--) {
      const c = this.casts[i];
      const waiting = c.shots > 0 || this.dangers.some((d) => d.cast === c.id && d.kind !== "mine");
      if (!c.done || (waiting && this.clock - c.born < 7)) continue;
      this.casts.splice(i, 1);
      this.close(c);
    }
  }
  /** 실제로 쏜 공격만 성적에 넣는다. 준비하다 끊긴 것은 실패가 아니다. */
  private close(c: Cast) {
    if (!c.fired) return;
    const row = this.tally.byAttack[c.attack];
    row.used++;
    row.damage += c.dealt;
    let rate = this.tally.rates.at(-1);
    if (rate?.stage !== this.stage) this.tally.rates.push((rate = { stage: this.stage, casts: 0, landed: 0 }));
    rate!.casts++;
    this.tally.casts++;
    if (c.hits) {
      row.hit++;
      rate!.landed++;
      this.tally.landed++;
    } else this.tally.dodged++;
    // 체력의 12%를 깎으면 1점. 넓게 뿌려 살짝 스친 것과 제대로 맞힌 것을 가른다.
    this.mind.learn(c.attack, c.aim, Math.min(1, c.dealt / 0.12));
  }
  hidden(x: number, y: number) {
    return blocked(this.arena.blocks, this.foe.x, this.foe.y, x, y);
  }
  get arenaName() {
    return ARENAS[this.arena.id].name;
  }
  get form() {
    return formOf(this.stage);
  }
  weapon(): Source | null {
    const list = Object.entries(this.tally.dealt) as [Source, number][];
    return list.length ? list.reduce((a, b) => (b[1] > a[1] ? b : a))[0] : null;
  }
}
function rayBox(b: Block, x: number, y: number, dx: number, dy: number) {
  let near = 0;
  let far = 1e9;
  for (const [p, d, low, high] of [[x, dx, b.x, b.x + b.w], [y, dy, b.y, b.y + b.h]] as const) {
    if (Math.abs(d) < 1e-9) {
      if (p < low || p > high) return 1e9;
      continue;
    }
    const s = (low - p) / d;
    const t = (high - p) / d;
    near = Math.max(near, Math.min(s, t));
    far = Math.min(far, Math.max(s, t));
  }
  return near < far ? near : 1e9;
}
