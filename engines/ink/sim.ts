import { Box, Chain, Circle, RevoluteJoint, World, type Body, type Contact, type Fixture } from "planck";
import { createRandom } from "../random.ts";
import { addMass, gap, inside, segmentDistance, type Mass, type P } from "./geometry.ts";
import { H, W, type Fall, type Item, type Level, type Special } from "./level.ts";
import { INKS, THICK, type InkId } from "./materials.ts";
import { costOf, massOfStroke, type Stroke } from "./stroke.ts";

export const STEP = 1 / 60;
/** 옥토의 부딪히는 크기(m). 그림보다 조금 작다. */
export const OCTO = 0.42;
const GRAVITY = 10;
const WALK = 1.35;
/** 이보다 빠르게 다가온 바위에 닿으면 다친다(m/s). */
export const HURT = 0.7;
/** 그림이나 상자에 한 번에 이만큼(N·s) 눌리면 납작해진다. */
export const CRUSH = 2.6;
/** 정상적인 물체가 낼 수 없는 속도(m/s). */
const BROKEN = 90;

export type Kind = "land" | "ink" | "octo" | "rock" | "ball" | "hail" | "drop" | "crate" | "domino" | "plank" | "link" | "post" | "gate" | "cage" | "basket" | "thorn" | "bell" | "button";
export interface Thing {
  id: number;
  kind: Kind;
  body: Body;
  /** 앞 걸음의 자리. 그릴 때 두 걸음 사이를 잇는다. */
  px: number;
  py: number;
  pa: number;
  r: number;
  w: number;
  h: number;
  born: number;
  /** 문과 새장의 이름. */
  tag: string;
  open: number;
  /** 잉크 덩어리의 획. 자리는 물체 기준이다. */
  strokes: Piece[];
  /** 바람을 받는 너비(m). */
  sail: number;
  look: string;
  dead: boolean;
}
export interface Piece {
  ink: InkId;
  points: P[];
  mass: Mass;
  fixtures: Fixture[];
  /** 몇 번째로 그린 획인가. */
  index: number;
  broken: boolean;
}
export type Cause = "drop" | "hail" | "rock" | "thorn" | "sea" | "fell" | "flew" | "crush" | "bolt" | "late" | "broken";
export interface Event {
  k: "hit" | "bounce" | "splash" | "break" | "star" | "gem" | "ring" | "press" | "open" | "warn" | "bolt" | "hurt" | "win" | "lose" | "spawn" | "fire" | "ink" | "sink" | "tie" | "hop";
  x: number;
  y: number;
  /** 세기. */
  n: number;
  a?: Kind;
  b?: Kind;
  ink?: InkId;
}
export interface Octo {
  thing: Thing;
  walk: 0 | 1 | -1;
  sx: number;
  sy: number;
  ground: boolean;
  /** 서 있는 바닥의 기울기. */
  slope: number;
  moved: number;
  home: boolean;
  /** 막혀서 나아가지 못한 걸음 수. */
  stuck: number;
}
export interface Pickup {
  t: "star" | "gem";
  x: number;
  y: number;
  taken: boolean;
}
export interface Stats {
  bounces: number;
  clash: boolean;
  touched: boolean;
  lever: boolean;
  /** 옥토가 처음 자리에서 가장 멀어진 거리. */
  moved: number;
  caught: number;
}
type Get<K extends Item["t"]> = Extract<Item, { t: K }>;

/** 한 판의 물리 세계. 화면과 소리를 모른다. 같은 획을 같은 걸음에 주면 같은 결과가 나온다. */
export class Sim {
  readonly level: Level;
  readonly world: World;
  readonly things: Thing[] = [];
  readonly octos: Octo[] = [];
  readonly pickups: Pickup[] = [];
  /** 한 걸음의 길이(초). 게임은 바꾸지 않는다. 걸음이 달라지면 어떻게 되는지 재는 실험과 글만 바꾼다. */
  dt = STEP;
  readonly stats: Stats = { bounces: 0, clash: false, touched: false, lever: false, moved: 0, caught: 0 };
  readonly strokes: Stroke[] = [];
  events: Event[] = [];
  tick = 0;
  status: "run" | "won" | "lost" = "run";
  cause: Cause | null = null;
  /** 이기거나 진 걸음. 그 뒤에도 세계는 계속 움직인다. */
  end = 0;
  /** 진 까닭이 된 물체의 자리. */
  readonly spot = { x: 0, y: 0 };
  /** 판을 벗어난 곳에서 물체를 더 넣는 쪽(무한 모드). */
  director: ((sim: Sim) => void) | null = null;
  private next = 1;
  private readonly random;
  private readonly later: (() => void)[] = [];
  private readonly clouds: { item: Get<"cloud">; at: number }[] = [];
  readonly winds: Get<"wind">[] = [];
  readonly bolts: Get<"bolt">[] = [];
  readonly nests: Get<"nest">[] = [];
  readonly sea: number;

  constructor(level: Level, strokes: readonly Stroke[] = [], seed = 7) {
    this.level = level;
    this.random = createRandom(seed);
    this.world = new World({ gravity: { x: 0, y: -GRAVITY * (level.gravity ?? 1) }, allowSleep: true });
    this.world.on("begin-contact", (c) => this.touch(c));
    this.world.on("post-solve", (c, impulse) => this.pressed(c, impulse.normalImpulses[0] ?? 0));
    this.sea = (level.items.find((i) => i.t === "sea") as Get<"sea"> | undefined)?.y ?? -Infinity;
    for (const item of level.items) this.place(item);
    for (const o of level.octos) this.addOcto(o.x, o.y, o.walk ?? 0);
    // 처음부터 있는 획은 닿은 것끼리 먼저 묶는다. 젖은 잉크는 서로 붙는다.
    for (const s of strokes) this.draw(s);
    this.events = [];
  }

  // ── 물체를 놓는 일 ──
  private add(kind: Kind, body: Body, more: Partial<Thing> = {}): Thing {
    const { x, y } = body.getPosition();
    const thing: Thing = { id: this.next++, kind, body, px: x, py: y, pa: body.getAngle(), r: 0, w: 0, h: 0, born: this.tick, tag: "", open: -1, strokes: [], sail: 0, look: "", dead: false, ...more };
    body.setUserData(thing);
    this.things.push(thing);
    return thing;
  }
  private body(x: number, y: number, type: "static" | "dynamic" | "kinematic" = "dynamic", angle = 0) {
    return this.world.createBody({ type, position: { x, y }, angle });
  }
  private addOcto(x: number, y: number, walk: 0 | 1 | -1) {
    const body = this.world.createBody({ type: "dynamic", position: { x, y }, fixedRotation: true, bullet: true, linearDamping: 0.05 });
    body.createFixture({ shape: new Circle(OCTO), density: 0.6 / (Math.PI * OCTO * OCTO), friction: walk ? 0.15 : 0.85, restitution: 0.12 });
    const thing = this.add("octo", body, { r: OCTO, sail: 0.8 });
    this.octos.push({ thing, walk, sx: x, sy: y, ground: false, slope: 0, moved: 0, home: false, stuck: 0 });
  }
  round(kind: "rock" | "ball" | "hail" | "drop", x: number, y: number, r: number, vx = 0, vy = 0) {
    const body = this.world.createBody({ type: "dynamic", position: { x, y }, bullet: kind !== "drop", linearVelocity: { x: vx, y: vy } });
    const density = { rock: 1.7, ball: 0.35, hail: 1.2, drop: 0.4 }[kind];
    body.createFixture({ shape: new Circle(r), density, friction: kind === "drop" ? 0 : 0.6, restitution: { rock: 0.12, ball: 0.35, hail: 0.3, drop: 0 }[kind], filterGroupIndex: kind === "drop" ? -1 : 0 });
    // 완벽한 원은 평지에서 끝없이 구른다. 돌이 까슬한 만큼 회전을 늦춘다.
    body.setAngularDamping(kind === "rock" ? 0.25 : 0.4);
    return this.add(kind, body, { r, sail: r * 0.7 });
  }
  private slab(kind: Kind, x: number, y: number, w: number, h: number, density: number, a = 0, friction = 0.6) {
    const body = this.body(x, y, density ? "dynamic" : "static", a);
    body.createFixture({ shape: new Box(w / 2, h / 2), density, friction, restitution: 0.05 });
    return this.add(kind, body, { w, h, sail: Math.max(w, h) * 0.35 });
  }
  private place(item: Item) {
    const { world } = this;
    switch (item.t) {
      case "land": {
        const body = this.body(0, 0, "static");
        body.createFixture({ shape: new Chain(item.p.map(([x, y]) => ({ x, y })), true), friction: item.look === "cloud" ? 0.5 : 0.7 });
        this.add("land", body, { look: item.look });
        break;
      }
      case "rock":
      case "ball": {
        const make = () => this.round(item.t, item.x, item.y, item.r, item.vx ?? 0);
        if (item.at) this.clouds.push({ item: { t: "cloud", x: item.x, y: item.y, w: 0, fall: "rock", from: item.at, to: item.at, every: 1, r: item.r }, at: item.at });
        else make();
        break;
      }
      case "crate":
        this.slab("crate", item.x, item.y, item.w, item.h, item.dense ?? 0.8);
        break;
      case "domino":
        this.slab("domino", item.x, item.y + item.h / 2, 0.2, item.h, 0.9);
        break;
      case "plank": {
        const t = this.slab("plank", item.x, item.y, item.w, 0.22, 0.5, item.a ?? 0);
        if (item.pin) {
          const base = this.body(item.x, item.y, "static");
          const limit = item.limit ?? 0.5;
          world.createJoint(new RevoluteJoint({ enableLimit: true, lowerAngle: -limit - (item.a ?? 0), upperAngle: limit - (item.a ?? 0), enableMotor: true, motorSpeed: 0, maxMotorTorque: item.stiff ?? 0.1 }, base, t.body, { x: item.x, y: item.y }));
          t.tag = "pin";
        }
        break;
      }
      case "bridge": {
        const long = (item.x2 - item.x1) / item.n;
        let before = this.body(item.x1, item.y, "static");
        for (let i = 0; i < item.n; i++) {
          const rope = item.holes.includes(i);
          const body = this.world.createBody({ type: "dynamic", position: { x: item.x1 + long * (i + 0.5), y: item.y }, linearDamping: 0.4, angularDamping: 1.5 });
          body.createFixture({ shape: new Box(long / 2 - 0.02, rope ? 0.03 : 0.09), density: rope ? 2.5 : 1.4, friction: 0.8, isSensor: rope });
          this.add("link", body, { w: long, h: 0.18, look: rope ? "rope" : "" });
          world.createJoint(new RevoluteJoint({}, before, body, { x: item.x1 + long * i, y: item.y }));
          before = body;
        }
        world.createJoint(new RevoluteJoint({}, before, this.body(item.x2, item.y, "static"), { x: item.x2, y: item.y }));
        break;
      }
      case "cloud":
        this.clouds.push({ item, at: item.from });
        break;
      case "cannon":
        for (const at of item.at) this.clouds.push({ item: { t: "cloud", x: item.x, y: item.y, w: -1, fall: "rock", from: at, to: at, every: 1, r: item.r }, at });
        break;
      case "thorn": {
        const body = this.body(item.x, item.y, "static");
        body.createFixture({ shape: new Box(item.w / 2, 0.16), friction: 0.6 });
        this.add("thorn", body, { w: item.w, h: 0.32, look: item.down ? "down" : "" });
        break;
      }
      case "bell": {
        const body = this.body(item.x, item.y, "static");
        body.createFixture({ shape: new Circle(0.42), restitution: 0.4 });
        this.add("bell", body, { r: 0.42, tag: item.opens });
        break;
      }
      case "button": {
        const body = this.body(item.x, item.y, "static");
        body.createFixture({ shape: new Box(item.w / 2, 0.09), friction: 0.7 });
        this.add("button", body, { w: item.w, h: 0.18, tag: item.opens });
        break;
      }
      case "gate": {
        const body = this.body(item.x, item.y + item.h / 2, "kinematic");
        body.createFixture({ shape: new Box(0.14, item.h / 2), friction: 0.3 });
        this.add("gate", body, { w: 0.28, h: item.h, tag: item.id });
        break;
      }
      case "cage": {
        const body = this.body(item.x, item.y, "static");
        const [w, h] = [0.72, 1.5];
        body.createFixture({ shape: new Chain([{ x: -w, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: -w, y: h }], true), friction: 0.5 });
        this.add("cage", body, { w: w * 2, h, tag: item.id });
        break;
      }
      case "basket": {
        const body = this.world.createBody({ type: "dynamic", position: { x: item.x, y: item.y }, angularDamping: 2.5, linearDamping: 0.2 });
        for (const [x, y, w, h] of [[0, -0.5, 1.24, 0.14], [-0.6, -0.2, 0.12, 0.7], [0.6, -0.2, 0.12, 0.7]] as const) body.createFixture({ shape: new Box(w / 2, h / 2, { x, y }), density: 0.7, friction: 0.7 });
        this.add("basket", body, { w: 1.24, h: 0.8, sail: 0.5 });
        break;
      }
      case "star":
      case "gem":
        this.pickups.push({ t: item.t, x: item.x, y: item.y, taken: false });
        break;
      case "nest":
        this.nests.push(item);
        break;
      case "wind":
        this.winds.push(item);
        break;
      case "bolt":
        this.bolts.push(item);
        break;
      case "sea":
        break;
    }
  }

  // ── 획을 물체로 ──
  /** 획 하나를 넣는다. 이미 있는 잉크와 닿으면 같은 물체가 된다. */
  draw(stroke: Stroke) {
    const index = this.strokes.length;
    this.strokes.push(stroke);
    const path = stroke.points;
    const near = this.things.filter((t) => t.kind === "ink" && !t.dead && t.strokes.some((s) => !s.broken && this.meets(path, s.points.map((p) => this.out(t, p)), THICK)));
    const pieces: { ink: InkId; points: readonly P[]; index: number }[] = [{ ink: stroke.ink, points: path, index }];
    let [mx, my, spin] = [0, 0, 0];
    // 새 획이 여러 덩어리를 이으면 모두 한 몸이 된다. 운동량은 이어받는다.
    for (const t of near) {
      const [m, v] = [t.body.getMass(), t.body.getLinearVelocity()];
      mx += m * v.x;
      my += m * v.y;
      spin += t.body.getAngularVelocity() * m;
      for (const s of t.strokes) if (!s.broken) pieces.push({ ink: s.ink, points: s.points.map((p) => this.out(t, p)), index: s.index });
    }
    const ties = near.flatMap((t) => this.tiesOf(t));
    const made = this.build(pieces);
    const total = made.body.getMass();
    if (near.length) {
      made.body.setLinearVelocity({ x: mx / total, y: my / total });
      made.body.setAngularVelocity(spin / total);
      near.forEach((t) => this.remove(t));
    }
    for (const t of ties) this.tie(made, t);
    // 바구니의 고리에 닿은 잉크는 묶인다.
    for (const t of this.things) {
      if (t.kind !== "basket" || ties.includes(t)) continue;
      const ring = t.body.getWorldPoint({ x: 0, y: RING });
      if (path.some((p, i) => i && segmentDistance([ring.x, ring.y], path[i - 1], p) < 0.3)) {
        this.tie(made, t);
        this.say("tie", ring.x, ring.y, 1);
      }
    }
    const mid = path[path.length >> 1];
    this.say("ink", mid[0], mid[1], 1, "ink", undefined, stroke.ink);
    return made;
  }
  private tie(ink: Thing, basket: Thing) {
    this.world.createJoint(new RevoluteJoint({ enableMotor: true, motorSpeed: 0, maxMotorTorque: 0.05 }, basket.body, ink.body, basket.body.getWorldPoint({ x: 0, y: RING })));
  }
  private tiesOf(t: Thing) {
    const out: Thing[] = [];
    for (let j = t.body.getJointList(); j; j = j.next ?? null) if (j.other) out.push(j.other.getUserData() as Thing);
    return out;
  }
  private build(pieces: readonly { ink: InkId; points: readonly P[]; index: number }[]) {
    const masses = pieces.map((s) => massOfStroke({ ink: s.ink, points: s.points }));
    const all = addMass(masses);
    const body = this.world.createBody({ type: "dynamic", position: { x: all.x, y: all.y }, bullet: true });
    const thing = this.add("ink", body);
    let [low, high] = [Infinity, -Infinity];
    thing.strokes = pieces.map((s, k) => {
      const points = s.points.map(([x, y]): P => [x - all.x, y - all.y]);
      for (const p of points) [low, high] = [Math.min(low, p[1]), Math.max(high, p[1])];
      return { ink: s.ink, points, index: s.index, broken: false, fixtures: this.capsules(body, points, s.ink), mass: { ...masses[k], x: masses[k].x - all.x, y: masses[k].y - all.y } };
    });
    thing.sail = (high - low + THICK) * 0.55;
    body.setMassData({ mass: all.mass, center: { x: 0, y: 0 }, I: all.inertia });
    return thing;
  }
  /** 토막마다 네모 하나, 꺾인 곳과 양 끝마다 원 하나. 이음새에 틈이 없다. */
  private capsules(body: Body, points: readonly P[], ink: InkId) {
    const { friction, bounce } = INKS[ink];
    const out: Fixture[] = [];
    const half = THICK / 2;
    points.forEach((p, i) => {
      const next = points[i + 1];
      const back = points[i - 1];
      if (next) {
        const [dx, dy] = [next[0] - p[0], next[1] - p[1]];
        out.push(body.createFixture({ shape: new Box(Math.hypot(dx, dy) / 2, half, { x: (p[0] + next[0]) / 2, y: (p[1] + next[1]) / 2 }, Math.atan2(dy, dx)), density: 0, friction, restitution: bounce, userData: ink }));
      }
      const turn = back && next ? Math.atan2(next[1] - p[1], next[0] - p[0]) - Math.atan2(p[1] - back[1], p[0] - back[0]) : Math.PI;
      // 되돌아온 곳은 사인이 0에 가까워도 끝이 둥글어야 한다.
      if (Math.cos(turn) < 0 || Math.abs(Math.sin(turn)) > 0.12) out.push(body.createFixture({ shape: new Circle({ x: p[0], y: p[1] }, half), density: 0, friction, restitution: bounce, userData: ink }));
    });
    return out;
  }
  private meets(a: readonly P[], b: readonly P[], near: number) {
    for (let i = 1; i < a.length; i++) for (let j = 1; j < b.length; j++) if (gap(a[i - 1], a[i], b[j - 1], b[j]) < near) return true;
    return false;
  }
  /** 물체 기준의 자리를 세계의 자리로. */
  out(t: Thing, p: P): P {
    const q = t.body.getWorldPoint({ x: p[0], y: p[1] });
    return [q.x, q.y];
  }
  /** 획 하나를 지운다. 무한 모드에서 오래된 잉크가 마를 때 쓴다. */
  erase(index: number) {
    for (const t of this.things) {
      const piece = t.kind === "ink" && t.strokes.find((s) => s.index === index && !s.broken);
      if (piece) return this.shatter(t, piece);
    }
  }
  /** 남은 획의 번호. */
  alive() {
    return this.things.flatMap((t) => t.strokes.filter((s) => !s.broken).map((s) => s.index)).sort((a, b) => a - b);
  }
  private shatter(t: Thing, piece: Piece) {
    if (piece.broken || t.dead) return;
    piece.broken = true;
    for (const [x, y] of piece.points.map((p) => this.out(t, p))) this.say("break", x, y, 1, "ink", undefined, piece.ink);
    const rest = t.strokes.filter((s) => !s.broken);
    const ties = this.tiesOf(t);
    const v = t.body.getLinearVelocity().clone();
    const spin = t.body.getAngularVelocity();
    // 깨진 획이 잇고 있던 것들은 다시 나뉜다.
    const left = rest.map((s) => ({ ink: s.ink, index: s.index, points: s.points.map((p) => this.out(t, p)) }));
    this.remove(t);
    while (left.length) {
      const group = [left.pop()!];
      for (let i = 0; i < group.length; i++) for (let j = left.length - 1; j >= 0; j--) if (this.meets(group[i].points, left[j].points, THICK)) group.push(left.splice(j, 1)[0]);
      const made = this.build(group);
      made.body.setLinearVelocity(v);
      made.body.setAngularVelocity(spin);
      for (const b of ties) {
        const ring = b.body.getWorldPoint({ x: 0, y: RING });
        if (group.some((s) => s.points.some((p, i) => i && segmentDistance([ring.x, ring.y], s.points[i - 1], p) < 0.4))) this.tie(made, b);
      }
    }
  }
  remove(t: Thing) {
    if (t.dead) return;
    t.dead = true;
    this.world.destroyBody(t.body);
    this.things.splice(this.things.indexOf(t), 1);
  }

  // ── 부딪힘 ──
  private say(k: Event["k"], x: number, y: number, n: number, a?: Kind, b?: Kind, ink?: InkId) {
    if (this.events.length < 200) this.events.push({ k, x, y, n, a, b, ink });
  }
  private touch(contact: Contact) {
    const [fa, fb] = [contact.getFixtureA(), contact.getFixtureB()];
    if (fa.isSensor() || fb.isSensor() || this.status === "lost") return;
    const [a, b] = [fa.getBody().getUserData() as Thing | null, fb.getBody().getUserData() as Thing | null];
    if (!a || !b) return;
    const manifold = contact.getWorldManifold(null);
    if (!manifold) return;
    const at = manifold.points[0] ?? b.body.getPosition();
    const [va, vb] = [a.body.getLinearVelocityFromWorldPoint(at), b.body.getLinearVelocityFromWorldPoint(at)];
    const speed = Math.abs((vb.x - va.x) * manifold.normal.x + (vb.y - va.y) * manifold.normal.y);
    const [x, y] = [at.x, at.y];
    const of = (kind: Kind) => (a.kind === kind ? a : b.kind === kind ? b : null);
    const other = (t: Thing) => (t === a ? b : a);
    const inkOf = (t: Thing) => (t === a ? fa : fb).getUserData() as InkId;
    const ink = of("ink");
    const octo = of("octo");
    if (speed > 0.8) this.say("hit", x, y, speed, a.kind, b.kind, ink ? inkOf(ink) : undefined);
    if (ink) {
      const o = other(ink);
      if (o.kind === "land" || o.kind === "thorn") this.stats.touched = true;
      if (inkOf(ink) === "rubber" && speed > 1 && o.body.isDynamic()) {
        this.stats.bounces++;
        this.say("bounce", x, y, speed, o.kind);
      }
      if (o.kind === "drop" || o.kind === "hail" || o.kind === "rock") this.stats.caught++;
    }
    const risky = (t: Thing) => t.kind === "rock" || t.kind === "hail";
    if (risky(a) && risky(b) && speed > 0.6) this.stats.clash = true;
    const drop = of("drop");
    if (drop) {
      if (octo) this.lose("drop", x, y);
      this.say("splash", x, y, speed, other(drop).kind);
      this.later.push(() => this.remove(drop));
      return;
    }
    if (octo) {
      const o = other(octo);
      if (o.kind === "thorn") this.lose("thorn", x, y);
      else if (risky(o) && speed > HURT) this.lose(o.kind as "rock", x, y);
    }
    const bell = of("bell");
    if (bell && bell.open < 0 && speed > 0.5) {
      this.say("ring", x, y, speed);
      this.unlock(bell);
    }
    const button = of("button");
    if (button && button.open < 0 && other(button).body.isDynamic() && other(button).kind !== "octo") {
      this.say("press", x, y, 1);
      this.unlock(button);
    }
  }
  private pressed(contact: Contact, impulse: number) {
    if (this.status !== "run") return;
    const [fa, fb] = [contact.getFixtureA(), contact.getFixtureB()];
    const [a, b] = [fa.getBody().getUserData() as Thing | null, fb.getBody().getUserData() as Thing | null];
    if (!a || !b) return;
    const octo = a.kind === "octo" ? a : b.kind === "octo" ? b : null;
    const other = octo === a ? b : a;
    // 스스로 뛰어내린 충격은 세지 않는다. 움직이는 무거운 것이 덮칠 때만이다.
    if (octo && impulse > CRUSH && other.body.isDynamic() && other.kind !== "basket" && other.kind !== "plank" && other.kind !== "link") {
      const p = other.body.getPosition();
      if (p.y > octo.body.getPosition().y) this.lose("crush", octo.body.getPosition().x, octo.body.getPosition().y);
    }
    for (const [f, t] of [[fa, a], [fb, b]] as const) {
      if (t.kind !== "ink") continue;
      const limit = INKS[f.getUserData() as InkId].brittle;
      if (impulse > limit) {
        const piece = t.strokes.find((s) => s.fixtures.includes(f));
        if (piece) this.later.push(() => this.shatter(t, piece));
      }
    }
  }
  private unlock(t: Thing) {
    t.open = this.tick;
    this.later.push(() => {
      for (const g of this.things.filter((g) => (g.kind === "gate" || g.kind === "cage") && g.tag === t.tag)) {
        g.open = this.tick;
        const { x, y } = g.body.getPosition();
        this.say("open", x, y, 1, g.kind);
        if (g.kind === "gate") g.body.setLinearVelocity({ x: 0, y: 2.4 });
        else g.body.setActive(false);
      }
    });
  }
  lose(cause: Cause, x: number, y: number) {
    if (this.status !== "run") return;
    this.status = "lost";
    this.end = this.tick;
    this.cause = cause;
    this.spot.x = x;
    this.spot.y = y;
    this.say("lose", x, y, 1);
  }

  // ── 한 걸음 ──
  step() {
    const { world, level } = this;
    for (const t of this.things) {
      const p = t.body.getPosition();
      t.px = p.x;
      t.py = p.y;
      t.pa = t.body.getAngle();
    }
    this.tick++;
    const time = this.tick * this.dt;
    if (this.status !== "lost") {
      for (const c of this.clouds)
        while (c.at <= time && c.at <= c.item.to + 1e-9) {
          const { item } = c;
          c.at += item.every;
          if (item.w < 0) {
            const gun = level.items.find((i): i is Get<"cannon"> => i.t === "cannon" && i.x === item.x && i.y === item.y)!;
            this.round("rock", item.x + Math.cos(gun.a) * 0.7, item.y + Math.sin(gun.a) * 0.7, item.r!, Math.cos(gun.a) * gun.v, Math.sin(gun.a) * gun.v);
            this.say("fire", item.x, item.y, gun.v);
          } else this.fall(item.fall, item.x + (this.random() - 0.5) * item.w, item.y, item.r);
        }
      this.director?.(this);
    }
    for (const w of this.winds) if (time >= w.from && time <= w.to) this.blow(w);
    for (const b of this.bolts) {
      const tick = Math.round(b.at / this.dt);
      const x = b.x === "octo" ? this.octos[0].thing.body.getPosition().x : b.x;
      if (this.tick === tick - 100) this.say("warn", x, 0, 1);
      if (this.tick === tick) this.strike(x);
    }
    for (const t of this.things) {
      if (t.kind !== "ink") continue;
      for (const s of t.strokes) {
        const lift = INKS[s.ink].lift;
        if (!lift) continue;
        const long = s.mass.mass / (INKS[s.ink].density * THICK);
        t.body.applyForce({ x: 0, y: long * lift * (level.gravity ?? 1) }, t.body.getWorldPoint({ x: s.mass.x, y: s.mass.y }), true);
        // 풍선은 공기를 밀며 오른다. 끝없이 빨라지지 않는다.
        const v = t.body.getLinearVelocity();
        t.body.applyForceToCenter({ x: -v.x * long * 0.35, y: -v.y * long * 0.6 }, true);
      }
    }
    for (const o of this.octos) this.walk(o);
    world.step(this.dt, 10, 4);
    for (const job of this.later.splice(0)) job();
    this.settle(time);
    return this.events;
  }
  /** 하늘에서 하나를 떨어뜨린다. */
  fall(kind: Fall, x: number, y: number, r?: number, vx = 0) {
    this.say("spawn", x, y, 1, kind);
    return kind === "drop" ? this.round("drop", x, y, r ?? 0.13, vx, -2) : this.round(kind, x, y, r ?? (kind === "hail" ? 0.19 : 0.4), vx, -0.5);
  }
  private blow(w: Get<"wind">) {
    for (const t of this.things) {
      if (!t.body.isDynamic() || !t.sail || t.dead) continue;
      const p = t.body.getPosition();
      if (Math.abs(p.x - w.x) > w.w / 2 || Math.abs(p.y - w.y) > w.h / 2) continue;
      // 바람이 오는 쪽에 막아 주는 것이 있으면 거의 받지 않는다.
      const from = { x: p.x - Math.sign(w.push) * 3.2, y: p.y + 0.05 };
      let hidden = false;
      this.world.rayCast(p, from, (f) => {
        const o = f.getBody().getUserData() as Thing | null;
        if (f.isSensor() || !o || o === t || (o.kind !== "ink" && o.kind !== "land" && o.kind !== "crate")) return -1;
        hidden = true;
        return 0;
      });
      t.body.applyForceToCenter({ x: w.push * t.sail * (hidden ? 0.12 : 1), y: 0 }, true);
    }
  }
  /** 번개는 위에서 처음 만나는 것에 떨어진다. */
  private strike(x: number) {
    let hit: { t: Thing; y: number; f: Fixture } | null = null;
    this.world.rayCast({ x, y: H + 1 }, { x, y: -1 }, (f, p, _n, fraction) => {
      const t = f.getBody().getUserData() as Thing | null;
      if (f.isSensor() || !t) return -1;
      hit = { t, y: p.y, f };
      return fraction;
    });
    const at = hit as { t: Thing; y: number; f: Fixture } | null;
    this.say("bolt", x, at?.y ?? 0, 1, at?.t.kind);
    if (at?.t.kind === "octo") this.lose("bolt", x, at.y);
    if (at?.t.kind === "ink") {
      at.t.body.applyLinearImpulse({ x: 0, y: -0.5 }, { x, y: at.y }, true);
      const piece = at.t.strokes.find((s) => s.fixtures.includes(at.f));
      // 쇠는 버티고, 나머지는 타서 사라진다.
      if (piece && piece.ink !== "steel") this.shatter(at.t, piece);
    }
  }
  private walk(o: Octo) {
    const { body } = o.thing;
    const v = body.getLinearVelocity();
    o.ground = false;
    let best = 0.35;
    let [nx, ny] = [0, 1];
    const under: { x: number; y: number } = { x: 0, y: 0 };
    for (let c = body.getContactList(); c; c = c.next ?? null) {
      const { contact } = c;
      if (!contact.isTouching() || contact.getFixtureA().isSensor() || contact.getFixtureB().isSensor()) continue;
      const m = contact.getWorldManifold(null);
      if (!m) continue;
      const flip = contact.getFixtureA().getBody() === body ? -1 : 1;
      if (m.normal.y * flip > best) {
        best = m.normal.y * flip;
        [nx, ny] = [m.normal.x * flip, m.normal.y * flip];
        o.ground = true;
        const u = c.other!.getLinearVelocityFromWorldPoint(m.points[0]);
        under.x = u.x;
        under.y = u.y;
      }
    }
    o.slope = o.ground ? Math.atan2(-nx, ny) : 0;
    if (!o.walk || !o.ground || o.home || this.status !== "run") return;
    // 바닥을 따라 정해진 빠르기로 걷는다. 발의 힘은 정해져 있어 가파르면 못 오른다.
    const along = { x: ny, y: -nx };
    const now = (v.x - under.x) * along.x + (v.y - under.y) * along.y;
    const most = 0.6 * 8.5 * this.dt;
    const push = Math.max(-most, Math.min(most, 0.6 * (o.walk * WALK - now) + 0.6 * 10 * (this.level.gravity ?? 1) * this.dt * along.y));
    body.applyLinearImpulse({ x: along.x * push, y: along.y * push }, body.getPosition(), true);
    // 낮은 턱에 걸리면 폴짝 뛰어넘는다.
    o.stuck = now * o.walk < 0.25 ? o.stuck + 1 : 0;
    if (o.stuck > 40) {
      o.stuck = -40;
      body.applyLinearImpulse({ x: o.walk * 0.35, y: 0.6 * 3 }, body.getPosition(), true);
      this.say("hop", body.getPosition().x, body.getPosition().y, 1, "octo");
    }
  }
  private settle(time: number) {
    const { level } = this;
    for (const t of this.things.slice()) {
      const p = t.body.getPosition();
      const v = t.body.getLinearVelocity();
      if (!Number.isFinite(p.x + p.y + v.x + v.y) || Math.hypot(v.x, v.y) > BROKEN) return this.lose("broken", 5, 5);
      if (t.kind === "gate" && t.open >= 0 && (this.tick - t.open) * this.dt > t.h / 2.4) t.body.setLinearVelocity({ x: 0, y: 0 });
      if (t.kind === "plank" && t.tag === "pin" && Math.abs(t.body.getAngle() - t.pa) > 0.004) this.stats.lever ||= this.things.some((i) => i.kind === "ink" && Math.abs(i.body.getPosition().x - p.x) < t.w && i.body.getPosition().y > p.y && i.body.getPosition().y < p.y + 2);
      if (t.kind === "hail" && (this.tick - t.born) * this.dt > 4 + 1e-9) this.remove(t);
      else if (t.kind !== "octo" && t.body.isDynamic()) {
        if (p.y < this.sea - 0.2 && t.open < 0) {
          t.open = this.tick;
          this.say("sink", p.x, this.sea, 1, t.kind);
        }
        if (p.y < this.sea) t.body.applyForceToCenter({ x: -v.x * t.body.getMass() * 3, y: -v.y * t.body.getMass() * 3 }, true);
        if (p.y < -3 || p.y > 22 || Math.abs(p.x - 5) > 16) this.remove(t);
      }
    }
    if (this.status !== "run") return;
    for (const o of this.octos) {
      const p = o.thing.body.getPosition();
      o.moved = Math.max(o.moved, Math.hypot(p.x - o.sx, Math.max(0, Math.abs(p.y - o.sy) - 0.25)));
      this.stats.moved = Math.max(this.stats.moved, o.moved);
      if (p.y < this.sea) {
        this.say("sink", p.x, this.sea, 2, "octo");
        return this.lose("sea", p.x, this.sea);
      }
      if (p.y < -0.6) return this.lose("fell", p.x, 0);
      if (p.y > H + 1.6 || p.x < -1.2 || p.x > W + 1.2) return this.lose("flew", Math.max(0, Math.min(W, p.x)), Math.max(0, Math.min(H, p.y)));
      for (const s of this.pickups)
        if (!s.taken && Math.hypot(p.x - s.x, p.y - s.y) < OCTO + 0.38) {
          s.taken = true;
          this.say(s.t, s.x, s.y, 1);
        }
      if (!o.home && this.nests.some((n) => Math.hypot(p.x - n.x, p.y - n.y - 0.42) < 0.62)) o.home = true;
    }
    const done =
      level.aim === "survive" ? time >= level.time
      : level.aim === "reach" ? this.octos.every((o) => o.home)
      : level.aim === "collect" ? this.pickups.every((s) => s.t !== "star" || s.taken)
      : this.things.every((t) => t.kind !== "cage" || t.open >= 0);
    if (done) {
      this.status = "won";
      this.end = this.tick;
      const p = this.octos[0].thing.body.getPosition();
      this.say("win", p.x, p.y, 1);
    } else if (level.aim !== "survive" && time >= level.time) this.lose("late", this.octos[0].thing.body.getPosition().x, this.octos[0].thing.body.getPosition().y);
  }

  // ── 물어보는 일 ──
  get cost() {
    return this.strokes.reduce((s, k) => s + costOf(k), 0);
  }
  /** a에서 b까지 막힘 없이 그을 수 있는가. 벽, 옥토, 물체, 구름, 종이 밖은 막힌 곳이다. */
  free = (a: P, b: P) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.08));
    const m = THICK / 2 + 0.01;
    for (let i = 0; i <= n; i++) {
      const p: P = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
      if (p[0] < m || p[0] > W - m || p[1] < m || p[1] > H - m) return false;
      for (const item of this.level.items) {
        if (item.t === "cloud" && item.w >= 0 && Math.abs(p[0] - item.x) < Math.max(0.9, item.w / 2 + 0.5) && Math.abs(p[1] - item.y - 0.2) < 0.7) return false;
        if (item.t === "cannon" && Math.hypot(p[0] - item.x, p[1] - item.y) < 0.85) return false;
      }
      for (const t of this.things) {
        if (t.kind === "ink" || t.kind === "drop" || (t.kind === "cage" && t.open >= 0)) continue;
        const [q, extra] = [t.body.getLocalPoint({ x: p[0], y: p[1] }), t.kind === "octo" ? 0.14 : 0];
        for (let f = t.body.getFixtureList(); f; f = f.getNext()) {
          if (f.isSensor()) continue;
          const shape = f.getShape();
          if (shape.getType() === "circle") {
            const c = shape as Circle;
            if (Math.hypot(q.x - c.m_p.x, q.y - c.m_p.y) < shape.m_radius + m + extra) return false;
          } else {
            const v = (shape as Chain | Box).m_vertices;
            const loop = v.map((k): P => [k.x, k.y]);
            if (inside([q.x, q.y], loop)) return false;
            for (let k = 0, j = loop.length - 1; k < loop.length; j = k++) if (segmentDistance([q.x, q.y], loop[j], loop[k]) < m) return false;
          }
        }
      }
    }
    return true;
  };
  /** 별 셋째의 조건을 이뤘는가. */
  special(s: Special = this.level.special): boolean {
    const { stats } = this;
    switch (s.k) {
      case "strokes": return this.strokes.length <= s.n;
      case "still": return stats.moved < 0.4;
      case "gem": return this.pickups.every((p) => p.t !== "gem" || p.taken);
      case "clash": return stats.clash;
      case "aloft": return this.strokes.length > 0 && !stats.touched;
      case "time": return (this.end || this.tick) * this.dt <= s.n;
      case "bounce": return stats.bounces >= s.n;
      case "ink": return this.cost <= s.n + 1e-6;
    }
  }
  /** 비트로 적은 별. 1 해냄, 2 잉크 아낌, 4 특별 목표. */
  get stars() {
    return this.status !== "won" ? 0 : 1 | (this.cost <= this.level.par + 1e-6 ? 2 : 0) | (this.special() ? 4 : 0);
  }
  /** 모든 물체의 자리와 속도를 한 숫자로. 같은 판인지 견줄 때 쓴다. */
  print() {
    let hash = 2166136261;
    const view = new DataView(new ArrayBuffer(8));
    for (const t of this.things) {
      const [p, v] = [t.body.getPosition(), t.body.getLinearVelocity()];
      for (const n of [p.x, p.y, t.body.getAngle(), v.x, v.y]) {
        view.setFloat64(0, n);
        hash = Math.imul(hash ^ view.getInt32(0), 16777619);
        hash = Math.imul(hash ^ view.getInt32(4), 16777619);
      }
    }
    return hash >>> 0;
  }
}
/** 바구니 위의 고리 높이(m). */
export const RING = 1.25;
