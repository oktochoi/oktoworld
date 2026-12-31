import { createRandom, type Random } from "../random.ts";
import { KIND, ceaseAt, fireAt, gapAt, goneAt, isTask, makeAttack, stageOf, type Attack, type Kind } from "./attacks.ts";
import { blendBody, copyBody, handOf, headOf, makeBody, viewOf, type Body, type Fit, type PartName, type Touch } from "./body.ts";
import { BOSSES, bossOf, roomAt, type BossId, type BossSpec } from "./bosses.ts";
import { HOLD, ITEMS, ITEM_IDS, LIFE, REACH, spot, type ItemId } from "./items.ts";
import { cellOf, fair, survive } from "./solver.ts";

export type Mode = "classic" | "agent" | "pose" | "boss" | "party";
export const MODE: Record<Mode, { name: string; note: string }> = {
  classic: { name: "생존", note: "끝없이 피하기" },
  agent: { name: "비밀요원", note: "보안 구역을 하나씩" },
  pose: { name: "자세의 문", note: "그림과 같은 자세" },
  boss: { name: "보스 연속전", note: "감시 로봇 다섯" },
  party: { name: "파티", note: "2~8명이 번갈아" },
};
export const LIVES = 3;
/** 맞은 뒤 다시 맞지 않는 시간. */
const GRACE = 1.7;
const POINT = { dodge: 100, perfect: 200, near: 150, item: 50, boss: 2000, room: 500 } as const;
/** 이보다 가까이 스치면 아슬아슬, 이보다 멀면 완벽. */
export const NEAR = 0.1;
export const CLEAN = 0.22;

export type Happening =
  | { type: "spawn"; attack: Attack }
  | { type: "locked"; attack: Attack }
  | { type: "fire"; attack: Attack }
  | { type: "dodge"; attack: Attack; grade: "good" | "near" | "perfect"; points: number; x: number; y: number }
  | { type: "hit"; attack: Attack; part: PartName; x: number; y: number }
  | { type: "blocked"; attack: Attack; x: number; y: number }
  | { type: "item"; id: ItemId; x: number; y: number }
  | { type: "itemUp"; id: ItemId }
  | { type: "banner"; title: string; note: string }
  | { type: "bossIn"; boss: Boss }
  | { type: "core"; x: number; y: number }
  | { type: "bossHit"; x: number; y: number; left: number }
  | { type: "rage"; boss: Boss }
  | { type: "bossOut"; boss: Boss }
  | { type: "dud"; attack: Attack }
  | { type: "over" };

export interface Orb {
  kind: "item" | "core";
  id: ItemId | "";
  x: number;
  y: number;
  /** 남은 시간과 손을 댄 시간(초). */
  left: number;
  held: number;
  seen: number;
}
export interface Boss {
  spec: BossSpec;
  hp: number;
  max: number;
  /** 되풀이해 만난 횟수. */
  loop: number;
  raged: boolean;
  /** 나타난 뒤 흐른 시간과 맞은 뒤 흐른 시간. */
  age: number;
  hurt: number;
  step: "enter" | "attack" | "ward" | "open" | "dying";
  until: number;
  queue: Kind[];
  round: number;
}
export interface Stats {
  time: number;
  score: number;
  dodged: number;
  perfect: number;
  near: number;
  combo: number;
  items: number;
  bosses: number;
  hits: Partial<Record<Kind, number>>;
  faced: Partial<Record<Kind, number>>;
  left: number;
  right: number;
  reactions: number[];
  poses: number[];
  /** 지나온 구역(생존은 묶음, 요원은 방, 보스전은 보스). */
  level: number;
}
interface Watch {
  attack: Attack;
  least: number;
  best: number;
  fired: boolean;
  settled: boolean;
  reacted: boolean;
}
export interface Trace {
  bodies: Body[];
  attacks: Attack[];
  hit: { attack: Attack; part: PartName; x: number; y: number; at: number } | null;
}
const LADDER: readonly (readonly Kind[])[] = [
  ["sweep", "barrier"],
  ["sweep", "barrier", "gate"],
  ["sweep", "barrier", "gate", "lock", "diagonal"],
  ["sweep", "over", "gate", "lock", "diagonal", "cross", "hands"],
  ["over", "gate", "lock", "diagonal", "cross", "zone", "echo", "hands"],
  ["sweep", "over", "barrier", "diagonal", "cross", "rotate", "lock", "echo", "gate", "zone", "hands", "pose"],
];

export class Game {
  readonly mode: Mode;
  readonly fit: Fit;
  readonly random: Random;
  /** 레이저의 시계(초). 느린 시간과 정지 동안에는 천천히 간다. */
  time = 0;
  lives = LIVES;
  combo = 0;
  status: "play" | "over" = "play";
  safeUntil = 0;
  boss: Boss | null = null;
  orbs: Orb[] = [];
  effects: Partial<Record<ItemId, number>> = {};
  readonly stats: Stats = { time: 0, score: 0, dodged: 0, perfect: 0, near: 0, combo: 0, items: 0, bosses: 0, hits: {}, faced: {}, left: 0, right: 0, reactions: [], poses: [], level: 1 };
  readonly events: Happening[] = [];
  watches: Watch[] = [];
  private readonly past: Body[] = [];
  private readonly fallen: Attack[] = [];
  private lastHit: Trace["hit"] = null;
  private readonly before = makeBody();
  private readonly between = makeBody();
  private readonly touch: Touch = { gap: 0, part: "head", x: 0, y: 0 };
  private sensed = false;
  private nextAt = 1.2;
  private ids = 1;
  private count = 0;
  /** 이번 묶음에서 남은 공격의 수. */
  private quota = 0;
  private lastKind: Kind | null = null;
  private lastSide: -1 | 1 = 1;
  private sameSide = 0;
  private itemIn = 5;
  private started = 0;
  private readonly tutorial: boolean;

  constructor(options: { mode: Mode; fit: Fit; seed: number; tutorial?: boolean }) {
    this.mode = options.mode;
    this.fit = options.fit;
    this.random = createRandom(options.seed);
    this.tutorial = !!options.tutorial;
    this.open(0);
  }
  get attacks() {
    return this.watches.map((w) => w.attack);
  }
  /** 0에서 1로 다가가는 어려움. */
  get hard() {
    const pace = this.mode === "pose" ? 14 : this.mode === "boss" ? 36 : 42;
    return 1 - Math.exp(-(this.count + (this.boss?.loop ?? 0) * 12) / pace);
  }
  get multiplier() {
    return (1 + Math.min(20, this.combo) * 0.05) * (this.effects.double ? 2 : 1);
  }
  get speed() {
    return this.effects.freeze ? 0.06 : this.effects.slow ? 0.6 : 1;
  }
  /** 이번 구역이 끝날 때까지 남은 몫 0~1. */
  get progress() {
    return this.boss ? 1 - this.boss.hp / this.boss.max : 1 - this.quota / Math.max(1, this.started);
  }
  private emit(event: Happening) {
    this.events.push(event);
  }

  // ── 흐름
  private open(index: number) {
    this.stats.level = index + 1;
    if (this.mode === "boss") {
      this.enter(BOSSES[index % BOSSES.length].id, Math.floor(index / BOSSES.length));
      return;
    }
    if (this.mode === "agent") {
      const room = roomAt(index);
      this.quota = room.count;
      this.emit({ type: "banner", title: room.name, note: `구역 ${index + 1}` });
    } else {
      this.quota = this.mode === "pose" ? 8 : this.tutorial ? 1 : 12 + Math.min(8, index);
      if (index > 0) this.emit({ type: "banner", title: `${index + 1}단계`, note: this.mode === "pose" ? "문이 더 빨리 다가와요" : "레이저가 더 빨라져요" });
    }
    this.started = this.quota;
    this.nextAt = this.time + (index ? 2.6 : 1.4);
  }
  /** 구역의 공격이 모두 끝났다. */
  private finish() {
    // 연습은 하나로 끝난다. 다음 판은 화면 쪽에서 새로 연다.
    if (this.tutorial) return;
    const index = this.stats.level - 1;
    if (this.mode === "agent") {
      const room = roomAt(index);
      if (room.boss && !this.boss) return this.enter(room.boss, Math.floor(index / 10));
      this.reward();
    } else if (this.mode !== "pose") return this.enter(BOSSES[index % BOSSES.length].id, Math.floor(index / BOSSES.length));
    this.open(index + 1);
  }
  private reward() {
    this.stats.score += POINT.room * this.stats.level;
    if (this.lives < LIVES) this.lives++;
  }
  private enter(id: BossId, loop: number) {
    const spec = bossOf(id);
    const max = spec.hp + Math.min(4, loop * 2);
    this.boss = { spec, hp: max, max, loop, raged: false, age: 0, hurt: 9, step: "enter", until: this.time + 2.4, queue: [], round: 0 };
    this.emit({ type: "bossIn", boss: this.boss });
  }
  private runBoss(b: Boss, dt: number) {
    b.age += dt;
    b.hurt += dt;
    const idle = this.watches.every((w) => w.settled);
    if (b.step === "enter" && this.time >= b.until) this.volley(b);
    else if (b.step === "attack" && this.time >= this.nextAt) {
      if (b.queue.length) {
        const kind = b.queue[0];
        const fake = !!b.spec.fakes && this.random() < b.spec.fakes;
        const made = this.launch(kind, { fake });
        if (made) {
          if (!fake) b.queue.shift();
          this.nextAt = (fake ? this.time + 0.5 : ceaseAt(made)) + b.spec.beat;
        } else this.nextAt = this.time + 0.3;
      } else if (idle) {
        if (b.spec.ward && this.fit.hands) {
          b.step = "ward";
          this.launch("hands", {});
        } else this.expose(b);
      }
    } else if (b.step === "ward" && idle) this.expose(b);
    else if (b.step === "open" && (this.time >= b.until || !this.orbs.some((o) => o.kind === "core"))) {
      this.orbs = this.orbs.filter((o) => o.kind !== "core");
      this.volley(b);
    } else if (b.step === "dying" && this.time >= b.until) {
      this.boss = null;
      if (this.mode === "agent") this.reward();
      else if (this.lives < LIVES) this.lives++;
      this.open(this.stats.level);
    }
  }
  private volley(b: Boss) {
    const list = b.raged ? b.spec.rage : b.spec.calm;
    b.queue = [...list[b.round++ % list.length]];
    b.step = "attack";
    this.nextAt = this.time + 0.4;
  }
  private expose(b: Boss) {
    b.step = "open";
    b.until = this.time + 5.5;
    // 보스 연속전에는 쉬는 구간이 없으므로 핵과 함께 아이템을 내놓는다.
    if (this.mode === "boss" && b.round % 2 === 0) this.drop();
    const side = this.random() < 0.5 ? -1 : 1;
    for (const s of [side, -side]) {
      const [x, y] = spot(this.fit, this.random, s);
      this.orbs.push({ kind: "core", id: "", x, y, left: 5.5, held: 0, seen: 0 });
      this.emit({ type: "core", x, y });
    }
  }
  /** 보스에게 피해를 준다. */
  strike(x: number, y: number, amount = 1) {
    const b = this.boss;
    if (!b || b.step === "dying" || b.step === "enter") return;
    b.hp = Math.max(0, b.hp - amount);
    b.hurt = 0;
    this.emit({ type: "bossHit", x, y, left: b.hp });
    if (b.hp === 0) {
      b.step = "dying";
      b.until = this.time + 2.6;
      this.stats.bosses++;
      this.stats.score += POINT.boss * this.multiplier;
      this.clear();
      this.orbs = [];
      this.emit({ type: "bossOut", boss: b });
    } else if (!b.raged && b.hp <= b.max / 2) {
      b.raged = true;
      this.emit({ type: "rage", boss: b });
    }
  }
  private pool(): readonly Kind[] {
    if (this.mode === "pose") return ["pose"];
    if (this.tutorial) return ["sweep"];
    const list = this.mode === "agent" ? roomAt(this.stats.level - 1).kinds : LADDER[Math.min(LADDER.length - 1, this.stats.level - 1 + (this.count > 5 ? 1 : 0))];
    const open = list.filter((k) => this.fit.hands || !isTask(k));
    return this.fit.stand && this.stats.level > 2 ? [...open, "low"] : open;
  }

  /** 피할 길이 있는 공격만 내보낸다. 길이 없으면 다른 것으로 바꾸고, 끝내 없으면 null이다. */
  launch(kind: Kind | null, { fake = false }: { fake?: boolean }): Attack | null {
    const pool = this.pool();
    const open = this.watches.filter((w) => !w.settled);
    for (let k = 0; k < 5; k++) {
      let pick = kind && k < 3 ? kind : pool[this.random.int(pool.length)];
      if (!kind && pool.length > 1 && pick === this.lastKind && k < 3) pick = pool[this.random.int(pool.length)];
      // 해내야 하는 것은 다른 공격과 겹치지 않는다.
      if (open.length && (isTask(pick) || pick === "zone" || open.some((w) => isTask(w.attack.kind) || w.attack.kind === "zone"))) {
        if (!kind) continue;
        return null;
      }
      let side: -1 | 1 = this.random() < 0.5 ? -1 : 1;
      if (this.sameSide >= 2) side = -this.lastSide as -1 | 1;
      const aim = pick === "echo" ? this.headAt(this.time - 1.1 - this.random() * 0.8) : pick === "lock" ? this.headAt(this.time) : 0;
      const slow = this.tutorial ? 1.7 : this.count < 3 ? 1.25 : 1;
      const attack = makeAttack({ id: this.ids, kind: pick, side, born: this.time, hard: this.hard, fit: this.fit, random: this.random, aim, fake, slow });
      if (!fake && !fair([...open.map((w) => w.attack), attack], this.fit, this.time)) continue;
      this.ids++;
      this.sameSide = side === this.lastSide ? this.sameSide + 1 : 0;
      this.lastSide = side;
      this.lastKind = pick;
      this.watches.push({ attack, least: Infinity, best: -Infinity, fired: false, settled: fake, reacted: fake });
      if (!fake) {
        this.count++;
        this.stats.faced[pick] = (this.stats.faced[pick] ?? 0) + 1;
      }
      this.emit({ type: "spawn", attack });
      return attack;
    }
    return null;
  }

  /** 실제로 흐른 시간만큼 앞으로 간다. */
  update(dt: number) {
    if (this.status === "over") return;
    this.time += dt * this.speed;
    this.stats.time += dt;
    for (const id of Object.keys(this.effects) as ItemId[]) if ((this.effects[id]! -= dt) <= 0) delete this.effects[id];
    for (const o of this.orbs) o.left -= dt;
    this.orbs = this.orbs.filter((o) => o.left > 0);

    for (const w of this.watches) {
      const a = w.attack;
      if (a.kind === "lock" && this.time < a.born + a.warn) a.aim = this.headAt(this.time);
      else if (a.kind === "lock" && !w.fired && !a.fake && this.time < fireAt(a) && !w.reacted) {
        // 조준이 멈춘 순간 실제 자세에서 피할 길이 없으면 쏘지 않는다.
        w.reacted = true;
        this.emit({ type: "locked", attack: a });
        const open = this.watches.filter((o) => !o.settled).map((o) => o.attack);
        if (this.sensed && !survive(open, this.fit, this.time, 0.2).alive[cellOf(this.fit, this.before)]) {
          a.fake = w.settled = true;
          this.emit({ type: "dud", attack: a });
        }
      }
      if (!w.fired && this.time >= fireAt(a)) {
        w.fired = true;
        if (!a.fake) this.emit({ type: "fire", attack: a });
      }
    }
    // 판정은 카메라가 찍은 시각으로 하므로, 빛이 꺼진 뒤에도 잠시 남겨 둔다.
    this.watches = this.watches.filter((w) => {
      const stay = this.time < goneAt(w.attack) || (!w.settled && this.time < ceaseAt(w.attack) + 1.2);
      if (!stay) {
        if (!w.settled) this.settle(w);
        this.fallen.push(w.attack);
        if (this.fallen.length > 12) this.fallen.shift();
      }
      return stay;
    });

    if (this.boss) this.runBoss(this.boss, dt);
    else if (this.time >= this.nextAt) {
      if (this.quota > 0) {
        const made = this.launch(null, {});
        if (made) {
          this.quota--;
          const rest = this.mode === "pose" ? 0.5 : Math.max(-0.4, 0.5 - 1.15 * this.hard);
          this.nextAt = (rest < 0 && this.random() < 0.55 ? fireAt(made) : ceaseAt(made) + Math.max(0.05, rest)) + 0.05;
          if (--this.itemIn <= 0 && this.mode !== "pose") this.drop();
        } else this.nextAt = this.time + 0.25;
      } else if (this.watches.every((w) => w.settled)) this.finish();
    }
  }
  private drop() {
    this.itemIn = 5 + this.random.int(4);
    const pool = ITEM_IDS.filter((id) => (id !== "recover" || this.lives < LIVES) && !(id in this.effects));
    const id = pool[this.random.int(pool.length)];
    const [x, y] = spot(this.fit, this.random);
    this.orbs.push({ kind: "item", id, x, y, left: LIFE, held: 0, seen: 0 });
    this.emit({ type: "itemUp", id });
  }
  private clear() {
    for (const w of this.watches) {
      if (!w.settled) w.settled = true;
      w.attack.fake = true;
    }
  }
  private headAt(time: number) {
    for (let i = this.past.length - 1; i >= 0; i--) if (this.past[i].at <= time) return headOf(this.past[i])[0];
    return this.past.length ? headOf(this.past[0])[0] : 0;
  }

  // ── 카메라가 준 모습으로 판정
  /** body.at은 찍힌 순간의 게임 시계다. 앞 모습과 이 모습 사이를 잘게 이어 그때의 빛과 견준다. */
  sense(body: Body) {
    if (this.status === "over" || (this.sensed && body.at <= this.before.at)) return;
    const from = this.sensed ? this.before.at : body.at;
    const gap = body.at - from;
    const joined = this.sensed && gap < 0.5;
    for (const w of this.watches) {
      const a = w.attack;
      if (w.settled || a.fake) continue;
      if (joined && !w.reacted && a.kind !== "lock") this.react(w, body, gap);
      const [start, end] = [fireAt(a) - (isTask(a.kind) ? 0.15 : 0), ceaseAt(a)];
      if (body.at < start) continue;
      const steps = joined ? Math.min(12, Math.max(1, Math.ceil(gap / 0.016))) : 1;
      for (let k = 1; k <= steps && !w.settled; k++) {
        const t = joined ? from + (gap * k) / steps : body.at;
        if (t < start || t > end) continue;
        const at = joined ? blendBody(this.before, body, k / steps, this.between) : body;
        const room = gapAt(a, at, t, this.touch);
        w.least = Math.min(w.least, room);
        w.best = Math.max(w.best, room);
        if (!isTask(a.kind) && room < 0) this.contact(w, t);
      }
      if (!w.settled && body.at >= end) this.settle(w);
      if (this.lives <= 0) break;
    }
    if (joined) this.gather(body, gap);
    copyBody(body, this.before);
    this.sensed = true;
    const keep = this.past.length >= 240 ? this.past.shift()! : makeBody();
    this.past.push(copyBody(body, keep));
    if (this.lives <= 0) {
      this.status = "over";
      this.emit({ type: "over" });
    }
  }
  /** 몸을 놓쳤다가 다시 찾았을 때 그 사이를 이어 판정하지 않는다. */
  forget() {
    this.sensed = false;
  }
  private react(w: Watch, body: Body, gap: number) {
    const since = body.at - w.attack.born;
    if (since > 1.6) {
      w.reacted = true;
      return;
    }
    const [x, y] = headOf(body);
    const [px, py] = headOf(this.before);
    if (Math.hypot(x - px, y - py) / gap <= 0.8) return;
    // 예고가 뜰 때 이미 움직이고 있었다면 반응이 아니므로 재지 않는다.
    w.reacted = true;
    if (since > 0.12) this.stats.reactions.push(since);
  }
  private contact(w: Watch, at: number) {
    const { part, x, y } = this.touch;
    w.settled = true;
    if (this.time < this.safeUntil || this.effects.ghost) return;
    if (this.effects.shield) {
      delete this.effects.shield;
      this.safeUntil = this.time + 0.8;
      this.emit({ type: "blocked", attack: w.attack, x, y });
      return;
    }
    this.lives--;
    this.combo = 0;
    this.safeUntil = this.time + GRACE;
    this.stats.hits[w.attack.kind] = (this.stats.hits[w.attack.kind] ?? 0) + 1;
    this.lastHit = { attack: w.attack, part, x, y, at };
    this.emit({ type: "hit", attack: w.attack, part, x, y });
  }
  private settle(w: Watch) {
    const a = w.attack;
    if (isTask(a.kind) && w.best < 0) {
      gapAt(a, this.before, this.before.at, this.touch);
      return this.contact(w, ceaseAt(a));
    }
    w.settled = true;
    // 카메라가 그동안 한 번도 못 봤다면 맞은 것도 피한 것도 아니다.
    if (w.least === Infinity || this.effects.ghost) return;
    const margin = isTask(a.kind) ? w.best : w.least;
    const grade = margin >= CLEAN ? "perfect" : margin < NEAR && !isTask(a.kind) && a.kind !== "zone" ? "near" : "good";
    this.combo++;
    const s = this.stats;
    s.combo = Math.max(s.combo, this.combo);
    s.dodged++;
    if (grade === "perfect") s.perfect++;
    if (grade === "near") s.near++;
    if (a.kind === "pose") s.poses.push(margin + a.pass!);
    const [x, y] = headOf(this.before);
    if (!isTask(a.kind) && Math.abs(x) > 0.12) s[x < 0 ? "left" : "right"]++;
    const points = Math.round((grade === "perfect" ? POINT.perfect : grade === "near" ? POINT.near : POINT.dodge) * this.multiplier);
    s.score += points;
    this.emit({ type: "dodge", attack: a, grade, points, x, y });
    if (this.effects.reflect && !isTask(a.kind)) {
      delete this.effects.reflect;
      if (this.boss) this.strike(0, -1.6);
      else s.score += 300;
    }
  }
  private gather(body: Body, dt: number) {
    const spots = [handOf(body, "L"), handOf(body, "R")].filter((h) => h !== null);
    if (!this.fit.hands) spots.push(headOf(body));
    for (const o of this.orbs) {
      const on = spots.some(([x, y]) => Math.hypot(x - o.x, y - o.y) < REACH);
      o.held = on ? o.held + dt : Math.max(0, o.held - dt * 2);
      o.seen = on ? o.seen + 1 : 0;
      if (o.held < HOLD || o.seen < 3) continue;
      o.left = 0;
      if (o.kind === "core") this.strike(o.x, o.y);
      else this.use(o.id as ItemId, o.x, o.y);
    }
    if (this.orbs.some((o) => o.left <= 0)) this.orbs = this.orbs.filter((o) => o.left > 0);
  }
  use(id: ItemId, x: number, y: number) {
    this.stats.items++;
    this.stats.score += POINT.item * this.multiplier;
    if (id === "recover") this.lives = Math.min(LIVES, this.lives + 1);
    else if (id === "blast") {
      this.clear();
      if (this.boss) this.strike(0, -1.6, 2);
    } else this.effects[id] = ITEMS[id].seconds;
    this.emit({ type: "item", id, x, y });
  }

  /** 마지막 몇 초. 영상이 아니라 관절과 공격의 식만 담는다. */
  trace(seconds = 4.5): Trace {
    const end = this.past.at(-1)?.at ?? 0;
    return {
      bodies: this.past.filter((b) => b.at >= end - seconds),
      attacks: [...this.fallen, ...this.attacks].filter((a) => goneAt(a) >= end - seconds && !(a.fake && a.kind !== "echo")),
      hit: this.lastHit,
    };
  }
}
export { KIND, stageOf, viewOf };

export const TITLES = ["막 들어온 신입", "위기 탈출 전문가", "아슬아슬한 생존자", "인간 고무줄", "반사신경 장인", "레이저 지배자", "전설의 비밀요원"] as const;
/** 칭호는 이번 판의 기록으로만 정한다. */
export function titleOf(s: Stats): { name: (typeof TITLES)[number]; why: string } {
  const all = Math.max(1, s.dodged);
  const mean = s.reactions.length ? s.reactions.reduce((a, b) => a + b, 0) / s.reactions.length : 9;
  if (s.bosses >= 3) return { name: "전설의 비밀요원", why: `보스 ${s.bosses}대를 쓰러뜨렸어요` };
  if (s.dodged >= 40) return { name: "레이저 지배자", why: `레이저 ${s.dodged}개를 피했어요` };
  if (s.near >= 4 && s.near / all >= 0.25) return { name: "아슬아슬한 생존자", why: `피한 것의 ${Math.round((s.near / all) * 100)}%가 스칠 듯했어요` };
  if (s.reactions.length >= 6 && mean < 0.42) return { name: "반사신경 장인", why: `경고를 보고 평균 ${mean.toFixed(2)}초 만에 움직였어요` };
  if (s.dodged >= 8 && s.perfect / all >= 0.45) return { name: "인간 고무줄", why: `피한 것의 ${Math.round((s.perfect / all) * 100)}%가 여유 있었어요` };
  if (s.dodged === 0) return { name: "막 들어온 신입", why: "첫 레이저를 피하면 콤보가 시작돼요" };
  return { name: "위기 탈출 전문가", why: `레이저 ${s.dodged}개를 피했어요` };
}
