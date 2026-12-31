import { createRandom, type Random } from "../random.ts";
import { ROOM, makeBag, needsOpen, type Bag } from "./baggage.ts";
import { RANKS, type Work } from "./economy.ts";
import { plan, storyOf, type Choice, type EventId, type Flag, type Guest, type Story } from "./events.ts";
import { deep, isBox, itemOf, type ItemId, type Thing } from "./items.ts";
import { Floor, newOps, type Ops, type Worker } from "./ops.ts";
import { Cast, KINDS, type Line, type Passenger } from "./people.ts";
import { draftRule, rulesFor } from "./rulebook.ts";
import { PLACES, judge, type Judgement, type Place, type Rule, type Verdict } from "./rules.ts";
import { perks, type Gear, type Perks } from "./upgrades.ts";

export interface Visit {
  p: Passenger;
  bag: Bag;
  story: { id: EventId; tip: number } | null;
  /** 옆 검색대에서 넘어온 손님. */
  from: Worker | null;
}
/** 가방의 흐름. 열린 가방에서도 바로 판정할 수 있다. */
export type Stage = "enter" | "scan" | "opening" | "open";
export type Happening =
  | { type: "arrive"; visit: Visit }
  | { type: "enter"; visit: Visit }
  | { type: "scanned"; visit: Visit }
  | { type: "say"; who: number; line: Line }
  | { type: "opening" | "opened"; visit: Visit }
  | { type: "judged"; visit: Visit; verdict: Verdict; truth: Judgement; correct: boolean; streak: number; tip: number }
  | { type: "complaint"; visit: Visit }
  | { type: "walkaway" | "coffee" | "fixed" | "caught" | "tap" | "closing" | "done" | "rush" }
  | { type: "helped"; visit: Visit }
  | { type: "sniff"; key: number | null }
  | { type: "named"; key: number; name: string }
  | { type: "card"; story: Story }
  | { type: "solved"; id: EventId; tip: number }
  | { type: "rule"; rule: Rule }
  | { type: "call"; worker: Worker };

export interface Setup {
  seed: number;
  day: number;
  rank: number;
  gear: Gear;
  trust: number;
  satisfaction: number;
  flags?: readonly Flag[];
  recent?: readonly EventId[];
  ops?: Ops;
}
export const shiftLength = (day: number) => Math.min(170, 105 + day * 15);
const LANDS = Object.keys(PLACES) as Place[];
/** 줄이 이보다 길면 새 손님은 돌아선다. */
export const FULL = 8;
const clamp = (n: number) => Math.max(0, Math.min(100, n));

/**
 * 하루의 근무. 화면과 시계를 모르며 update에 흐른 초를 받는다.
 * 일어난 일은 events에 쌓이고, 읽는 쪽이 비운다.
 */
export class Shift {
  readonly day: number;
  readonly rank: number;
  readonly length: number;
  readonly gear: Gear;
  readonly perks: Perks;
  readonly rules: Rule[];
  readonly events: Happening[] = [];
  readonly queue: Visit[] = [];
  readonly floor: Floor;
  readonly flags: Set<Flag>;
  readonly seen: EventId[] = [];
  readonly solved: EventId[] = [];
  readonly found = new Set<ItemId>();
  readonly work: Work = { handled: 0, correct: 0, missed: 0, blamed: 0, streak: 0, complaints: 0, bonus: 0, tips: 0, waited: 0 };
  /** 답한 차례대로의 기록. 끝난 뒤에 되짚어 본다. */
  readonly log: { visit: Visit; verdict: Verdict; truth: Judgement; correct: boolean }[] = [];
  time = 0;
  status: "run" | "card" | "done" = "run";
  now: Visit | null = null;
  stage: Stage = "enter";
  /** 지금 단계가 얼마나 지났는지 0~1. */
  at = 0;
  trust: number;
  satisfaction: number;
  combo = 0;
  card: Story | null = null;
  coffee = 0;
  cups: number;
  sniffs: number;
  names: number;
  mono = 0;
  halt = 0;
  jam = 0;
  slime = 0;
  chief = 0;
  bounty: { item: ItemId; rate: number } | null = null;
  /** 특별 처리할 물건으로 짚은 것. */
  target: number | null = null;
  /** 직접 열어 본 상자들. */
  readonly unwrapped = new Set<number>();
  private help: number;
  private next: number;
  private count = 0;
  private readonly random: Random;
  private readonly cast: Cast;
  private readonly timetable: { at: number; id: EventId }[];
  private pending: EventId | null = null;
  private readonly places: Place[];

  constructor(setup: Setup) {
    const { seed, day, rank, gear } = setup;
    this.day = day;
    this.rank = rank;
    this.gear = gear;
    this.perks = perks(gear);
    this.trust = setup.trust;
    this.satisfaction = setup.satisfaction;
    this.length = shiftLength(day);
    this.rules = rulesFor(seed, day);
    this.random = createRandom((seed ^ Math.imul(day, 0x85ebca6b)) >>> 0);
    this.cast = new Cast((seed + day * 131) >>> 0, day);
    this.flags = new Set(setup.flags ?? []);
    this.timetable = plan(this.random, day, this.length, setup.recent ?? [], this.flags);
    this.floor = new Floor(setup.ops ?? newOps(), (seed + day * 7) >>> 0, this.length, RANKS[rank].pay);
    this.cups = this.perks.coffee;
    this.sniffs = this.perks.dog;
    this.names = this.perks.names;
    this.help = this.perks.helper || Infinity;
    // 규칙에 나오는 목적지는 그날 꼭 다닌다.
    const named = this.rules.flatMap((r) => (r.when.to ? [r.when.to] : []));
    const rest = LANDS.filter((p) => !named.includes(p) && (p !== "space" || day >= 4));
    this.places = [...named, ...named, ...rest.sort(() => this.random() - 0.5).slice(0, 4)];
    this.next = this.gap();
    this.arrive();
    if (day > 1) this.arrive();
  }
  get pay() {
    return RANKS[this.rank].pay;
  }
  get left() {
    return Math.max(0, this.length - this.time);
  }
  /** 승객이 오는 평균 간격(초). 날이 갈수록 짧아지지만 5.6초보다 짧아지지는 않는다. */
  static interval(day: number) {
    return 5.6 + 6.4 / (1 + (day - 1) / 6);
  }
  /** 붐비는 정도. 점심 무렵과 저녁에 봉우리가 있다. */
  static demand(u: number) {
    return 0.75 + 0.45 * Math.exp(-(((u - 0.38) / 0.13) ** 2)) + 0.5 * Math.exp(-(((u - 0.8) / 0.1) ** 2));
  }
  private gap() {
    return (-Math.log(1 - this.random()) * Shift.interval(this.day)) / Shift.demand(this.time / this.length);
  }
  private emit(e: Happening) {
    this.events.push(e);
  }
  private visit(guest?: Guest, story?: EventId, more: Partial<Pick<Passenger, "to" | "tags" | "kind">> = {}): Visit {
    const id = this.count++;
    const p = this.cast.make(id, this.time, this.places, { ...more, ...(guest?.kind && { kind: guest.kind }), ...(guest?.tags && { tags: guest.tags }), ...(guest && { line: { text: guest.line, face: guest.face } }) });
    p.patience *= this.perks.patience * (p.tags.includes("vip") ? 0.6 : 1);
    const bag = makeBag({ id, seed: this.random.int(2 ** 31), day: this.day, to: p.to, rules: this.rules, want: guest?.want, must: guest?.must, likes: likesOf(p) });
    if (guest?.nested) nest(bag);
    return { p, bag, story: story ? { id: story, tip: guest?.tip ?? 0 } : null, from: null };
  }
  private arrive(more: Parameters<Shift["visit"]>[2] = {}) {
    if (this.queue.length >= FULL) {
      this.satisfaction = clamp(this.satisfaction - 1);
      return this.emit({ type: "walkaway" });
    }
    const visit = this.visit(undefined, undefined, more);
    this.queue.push(visit);
    this.emit({ type: "arrive", visit });
  }

  update(dt: number) {
    if (this.status !== "run") return;
    // 커피를 마시는 동안에는 내 손만 제 빠르기로 움직인다.
    const slow = this.coffee > 0 ? 0.35 : 1;
    this.coffee = Math.max(0, this.coffee - dt);
    const world = dt * slow;
    const before = this.time;
    this.time += world;
    this.mono = Math.max(0, this.mono - world);
    this.chief = Math.max(0, this.chief - world);
    if (before < this.length && this.time >= this.length) {
      this.queue.length = 0;
      this.emit({ type: "closing" });
    }
    const open = this.time < this.length;
    if (open) {
      if ((this.next -= world) <= 0) {
        this.next = this.gap();
        this.arrive();
      }
      for (const v of this.queue) this.wait(v, world);
      for (const call of this.floor.update(world, this.time)) this.call(call.worker);
      this.assist(world);
      const due = this.timetable[0];
      if (due && this.time >= due.at) {
        this.timetable.shift();
        this.pending = due.id;
      }
    }
    if (this.halt > 0) {
      this.halt = Math.max(0, this.halt - world);
      if (this.halt === 0) this.emit({ type: "fixed" });
      return;
    }
    this.move(dt);
    // 사건 카드는 가방 사이에서만 띄운다. 보던 것을 가리지 않는다.
    if (this.pending && !this.now && open) {
      const story = storyOf(this.pending);
      this.pending = null;
      this.seen.push(story.id);
      this.card = story;
      this.status = "card";
      return this.emit({ type: "card", story });
    }
    if (!this.now) {
      if (this.jam > 0 || this.slime > 0) return;
      const visit = this.queue.shift();
      if (visit) {
        this.now = visit;
        this.stage = "enter";
        this.at = this.perks.ready && this.work.handled > 0 ? 0.55 : 0;
        this.target = null;
        this.unwrapped.clear();
        this.emit({ type: "enter", visit });
        this.emit({ type: "say", who: visit.p.id, line: visit.p.line });
      } else if (!open) {
        this.status = "done";
        this.emit({ type: "done" });
      }
    }
  }
  private wait({ p }: Visit, dt: number) {
    p.waited += dt;
    if (p.waited <= p.patience || p.complained) return;
    p.complained = true;
    this.work.complaints++;
    this.satisfaction = clamp(this.satisfaction - 4);
    this.emit({ type: "say", who: p.id, line: this.cast.reply("sorry") });
    this.emit({ type: "complaint", visit: this.queue.find((v) => v.p === p)! });
  }
  private move(dt: number) {
    if (!this.now) return;
    if (this.stage === "enter" && (this.at += dt / this.perks.travel) >= 1) {
      this.stage = "scan";
      this.at = 1;
      for (const t of this.now.bag.things) this.found.add(t.id);
      this.emit({ type: "scanned", visit: this.now });
    }
    if (this.stage === "opening" && (this.at += dt / this.perks.open) >= 1) {
      this.stage = "open";
      this.at = 1;
      this.emit({ type: "opened", visit: this.now });
    }
  }
  private call(worker: Worker) {
    const visit = this.visit(undefined);
    visit.from = worker;
    this.queue.unshift(visit);
    this.emit({ type: "call", worker });
    this.emit({ type: "arrive", visit });
  }
  private assist(dt: number) {
    if ((this.help -= dt) > 0) return;
    const at = this.queue.findIndex((v) => !v.story && !v.from && !needsOpen(v.bag, v.p.to, this.rules) && judge(v.bag.things, v.p.to, this.rules).verdict === "pass");
    if (at < 0 || this.queue.length < 2) return void (this.help = 3);
    this.help = this.perks.helper;
    const [visit] = this.queue.splice(at, 1);
    this.work.tips += this.pay * 0.01;
    this.please(visit.p);
    this.emit({ type: "helped", visit });
  }
  private please(p: Passenger) {
    const mood = 100 * (1 - Math.min(1, p.waited / p.patience) * 0.85);
    this.satisfaction = clamp(this.satisfaction + (mood - this.satisfaction) * (p.tags.includes("star") ? 0.2 : 0.07));
  }

  // ── 손
  canOpen() {
    return this.status === "run" && this.stage === "scan" && !!this.now && !this.halt;
  }
  open() {
    if (!this.canOpen()) return;
    this.stage = "opening";
    this.at = 0;
    this.emit({ type: "opening", visit: this.now! });
    this.emit({ type: "say", who: this.now!.p.id, line: this.cast.reply("open") });
  }
  /** 상자를 열어 속을 꺼낸다. */
  unwrap(key: number) {
    if (this.stage !== "open" || !this.now) return;
    this.unwrapped.add(key);
    for (const t of deep(this.now.bag.things)) if (t.key === key && t.inside) this.found.add(t.inside.id);
  }
  aim(key: number | null) {
    if (this.stage === "open") this.target = this.target === key ? null : key;
  }
  canDecide() {
    return this.status === "run" && !!this.now && !this.halt && (this.stage === "scan" || this.stage === "open");
  }
  decide(verdict: Verdict) {
    if (!this.canDecide()) return null;
    const visit = this.now!;
    const { p, bag, story } = visit;
    const truth = judge(bag.things, p.to, this.rules);
    const correct = truth.verdict === verdict;
    const w = this.work;
    const weight = this.chief > 0 ? 2 : 1;
    let tip = 0;
    w.handled++;
    w.waited += p.waited;
    this.please(p);
    if (correct) {
      w.correct++;
      this.combo++;
      w.streak = Math.max(w.streak, this.combo);
      this.trust = clamp(this.trust + 0.9 * weight);
      if (story) tip += this.pay * story.tip;
      if (visit.from) tip += this.pay * 0.06;
      const box = bag.things.find((t) => t.key === this.target);
      if (verdict === "special" && box && [...deep([box])].some((t) => truth.causes.some((c) => c.thing.key === t.key))) tip += this.pay * 0.02;
      if (this.bounty && [...deep(bag.things)].some((t) => t.id === this.bounty!.item)) {
        tip += this.pay * this.bounty.rate;
        this.bounty = null;
        this.solve("trophy", 0);
      }
      if (story && storyOf(story.id).solve === "guest") this.solve(story.id, tip);
      if (this.combo % 5 === 0) this.emit({ type: "rush" });
    } else {
      this.combo = 0;
      if (truth.verdict === "pass") {
        w.blamed++;
        this.trust = clamp(this.trust - 3 * weight);
        this.satisfaction = clamp(this.satisfaction - 5);
      } else {
        w.missed++;
        this.trust = clamp(this.trust - (verdict === "pass" ? 6 : 3) * weight);
      }
      if (story?.id === "dino") this.flags.delete("museum");
    }
    w.tips += tip;
    this.log.push({ visit, verdict, truth, correct });
    this.emit({ type: "judged", visit, verdict, truth, correct, streak: this.combo, tip });
    this.emit({ type: "say", who: p.id, line: this.cast.reply(!correct && truth.verdict === "pass" ? "angry" : verdict) });
    this.now = null;
    return { correct, truth };
  }
  private solve(id: EventId, tip: number) {
    if (this.solved.includes(id)) return;
    this.solved.push(id);
    this.emit({ type: "solved", id, tip });
  }
  choose(choice: Choice) {
    const story = this.card;
    if (!story) return;
    this.card = null;
    this.status = "run";
    let hands = false;
    for (const e of choice.effects) {
      switch (e.do) {
        case "guest": this.queue.unshift(this.visit(e.guest, story.id)); this.emit({ type: "arrive", visit: this.queue[0] }); break;
        case "crowd": {
          const to = this.places[this.random.int(this.places.length)];
          for (let i = 0; i < e.count && this.queue.length < FULL; i++) this.arrive({ to, tags: ["group"], kind: "tourist" });
          break;
        }
        case "calm": for (const v of this.queue) v.p.waited = Math.max(0, v.p.waited - e.by); break;
        case "pay": this.work.bonus += this.pay * e.rate; break;
        case "mono": this.mono = e.seconds; break;
        case "jam": this.jam = e.taps; hands = true; break;
        case "slime": this.slime = e.taps; hands = true; break;
        case "chief": this.chief = e.seconds; break;
        case "wait": this.halt = e.seconds; break;
        case "rule": {
          const rule = draftRule(this.random, this.day, this.rules, ["except"]);
          if (rule) {
            this.rules.unshift(rule);
            this.rules.sort((a, b) => b.priority - a.priority);
            // 아직 줄에 선 가방도 새 규칙으로 다시 판정된다. 까닭이 가려진 가방은 새로 싼다.
            this.emit({ type: "rule", rule });
            for (const v of this.queue) if (!v.story) v.bag = makeBag({ id: v.p.id, seed: v.bag.seed, day: this.day, to: v.p.to, rules: this.rules, likes: likesOf(v.p) });
          }
          break;
        }
        case "nohelp": this.help = Infinity; break;
        case "mind": this.trust = clamp(this.trust + (e.trust ?? 0)); this.satisfaction = clamp(this.satisfaction + (e.satisfaction ?? 0)); break;
        case "flag": if (e.on) this.flags.add(e.flag); else this.flags.delete(e.flag); break;
        case "bounty": this.bounty = { item: e.item, rate: e.rate }; break;
      }
    }
    if (story.solve === "choice" && story.id !== "trophy") this.solve(story.id, 0);
    else if (story.solve === "hand" && !hands) this.solve(story.id, 0);
  }
  /** 멈춘 벨트나 도망친 슬라임을 누른다. */
  tap() {
    if (this.status !== "run") return;
    if (this.jam > 0) {
      this.emit({ type: "tap" });
      if (--this.jam === 0) {
        this.emit({ type: "fixed" });
        this.solve("jam", 0);
      }
    } else if (this.slime > 0) {
      this.emit({ type: "tap" });
      if (--this.slime === 0) {
        this.work.bonus += this.pay * 0.1;
        this.emit({ type: "caught" });
        this.solve("slime", this.pay * 0.1);
      }
    }
  }
  drink() {
    if (this.status !== "run" || this.cups < 1 || this.coffee > 0) return;
    this.cups--;
    this.coffee = 8;
    this.emit({ type: "coffee" });
  }
  sniff() {
    if (!this.canDecide() || this.sniffs < 1) return;
    this.sniffs--;
    const { bag, p } = this.now!;
    const cause = judge(bag.things, p.to, this.rules).causes[0];
    const outer = cause && bag.things.find((t) => [...deep([t])].includes(cause.thing));
    this.emit({ type: "sniff", key: outer?.key ?? null });
  }
  /** 화면의 물건을 짚어 이름을 묻는다. */
  name(key: number) {
    if (this.stage !== "scan" || !this.now || this.names < 1) return;
    const thing = this.now.bag.things.find((t) => t.key === key);
    if (!thing) return;
    this.names--;
    this.emit({ type: "named", key, name: isBox(thing.id) ? "속을 볼 수 없는 상자" : itemOf(thing.id).name });
  }
  /** 남은 시간을 채우지 않고 퇴근한다. 한 일만큼은 받는다. */
  leave() {
    this.now = null;
    this.queue.length = 0;
    this.card = null;
    this.time = Math.max(this.time, this.length);
    this.status = "done";
    this.emit({ type: "done" });
  }
}


const likesOf = (p: Passenger) => KINDS[p.kind].likes;
/** 상자를 한 겹 더 싼다. 속의 물건은 그대로라 정답이 바뀌지 않는다. */
function nest(bag: Bag) {
  const { w, h } = ROOM[bag.size];
  const box = (inside: Thing, key: number, id: ItemId): Thing => ({ key, id, color: null, sticker: null, alive: false, inside, x: w / 2, y: h / 2, angle: 0, layer: 0 });
  const made = bag.things.find((t) => t.inside);
  if (made) {
    made.id = "minicase";
    made.inside = box(made.inside!, 90, "lockbox");
    return;
  }
  const small = bag.things.find((t) => itemOf(t.id).w * itemOf(t.id).h >= 12) ?? bag.things[0];
  const inner = { ...small };
  Object.assign(small, box(box(inner, inner.key, "lockbox"), 91, "minicase"), { x: small.x, y: small.y, angle: small.angle, layer: small.layer });
  (small.inside as Thing).key = 92;
}
