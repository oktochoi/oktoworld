import { createRandom, type Random } from "../random.ts";
import { deep, isBox, itemOf, type Color, type Item, type ItemId, type Thing } from "./items.ts";
import { maxRects, type Placed } from "./packing.ts";
import { knownItems } from "./rulebook.ts";
import { hidden, judge, sure, targetsOf, type Place, type Rule, type Verdict } from "./rules.ts";

export type Size = "S" | "M" | "L";
export const ROOM: Record<Size, { w: number; h: number }> = { S: { w: 11, h: 8 }, M: { w: 13, h: 9 }, L: { w: 15, h: 10 } };
export type Shell = "navy" | "coral" | "mint" | "lemon" | "lilac" | "sky" | "ink" | "cream";
export const SHELLS: readonly Shell[] = ["navy", "coral", "mint", "lemon", "lilac", "sky", "ink", "cream"];
export type Style = "hard" | "soft" | "trunk";
export interface Bag {
  id: number;
  seed: number;
  size: Size;
  shell: Shell;
  style: Style;
  things: Thing[];
  /** 0~1. 물건의 수와 겹침이 함께 커진다. */
  difficulty: number;
}
export interface Request {
  id: number;
  seed: number;
  day: number;
  to: Place;
  rules: readonly Rule[];
  /** 없으면 정해 둔 비율로 고른다. 승객이 누구인지는 받지 않는다. */
  want?: Verdict;
  /** 이 승객이 좋아하는 물건. 정답이 정해진 뒤 남는 자리를 채울 때만 쓴다. */
  likes?: readonly ItemId[];
  /** 꼭 넣을 물건. 사건에서 쓴다. */
  must?: readonly ItemId[];
}
const pick = <T>(random: Random, list: readonly T[]) => list[random.int(list.length)];
export const difficultyAt = (day: number) => 1 - 1 / (1 + (day - 1) / 9);
/** 거절과 특별 처리의 비율. 셋 가운데 하나를 늘 찍는 것으로는 이기지 못한다. */
export const SHARE: Record<Verdict, number> = { pass: 0.5, reject: 0.33, special: 0.17 };

function make(random: Random, key: number, item: Item, rules: readonly Rule[]): Thing {
  const papers = rules.some((r) => r.when.unchecked && targetsOf(r.target).includes(item));
  return {
    key,
    id: item.id,
    color: item.colors.length ? pick(random, item.colors) : null,
    sticker: papers ? random() < 0.7 : null,
    alive: item.alive === "always" || (item.alive === "maybe" && random() < 0.3),
    inside: null,
    x: 0, y: 0, angle: 0, layer: 0,
  };
}
/** 규칙 하나를 어기도록 물건을 만든다. */
function offend(random: Random, rule: Rule, keys: () => number, rules: readonly Rule[]): Thing[] {
  const item = pick(random, targetsOf(rule.target).filter((t) => (!rule.when.color || t.colors.includes(rule.when.color)) && (!rule.when.alive || t.alive)));
  const count = rule.when.over !== undefined ? rule.when.over + 1 + random.int(2) : 1;
  return Array.from({ length: count }, () => {
    const one = make(random, keys(), item, rules);
    if (rule.when.color) one.color = rule.when.color;
    if (rule.when.unchecked) one.sticker = false;
    if (rule.when.alive) one.alive = true;
    return one;
  });
}
/** 거의 어길 뻔한 물건. 규칙을 대충 읽으면 속는다. */
function decoy(random: Random, rule: Rule, keys: () => number, rules: readonly Rule[]): Thing[] {
  const { when } = rule;
  const item = pick(random, targetsOf(rule.target));
  if (when.over !== undefined) return Array.from({ length: when.over }, () => make(random, keys(), item, rules));
  const one = make(random, keys(), item, rules);
  const calm: Color[] = item.colors.filter((c) => c !== when.color);
  if (when.color && calm.length) one.color = pick(random, calm);
  if (when.unchecked) one.sticker = true;
  if (when.alive) one.alive = false;
  return [one];
}

/** 두 층에 나누어 넣는다. 아래층은 빈틈없이, 위층은 몇 개만 겹쳐 놓는다. */
function arrange(random: Random, size: Size, things: Thing[], stack: number): Thing[] {
  const { w, h } = ROOM[size];
  const upper = new Set(things.length > 3 ? [...things].sort(() => random() - 0.5).slice(0, Math.round(things.length * stack)) : []);
  const out: Thing[] = [];
  let left = things.filter((t) => !upper.has(t));
  for (const layer of [0, 1]) {
    const list = layer ? [...upper, ...left] : left;
    const pieces = list.map((t) => ({ w: itemOf(t.id).w, h: itemOf(t.id).h, turn: itemOf(t.id).turn }));
    const { placed, missed } = maxRects(w, h, pieces, undefined, random);
    for (const p of placed) out.push(seat(random, list[p.index], p, layer));
    left = missed.map((i) => list[i]);
  }
  return out;
}
function seat(random: Random, thing: Thing, p: Placed, layer: number): Thing {
  const tilt = (random() - 0.5) * 0.34;
  return { ...thing, x: p.x + p.w / 2, y: p.y + p.h / 2, angle: (p.turned ? Math.PI / 2 : 0) + (random() < 0.5 && thing.id !== "watermelon" ? Math.PI : 0) + tilt, layer };
}
/** 한 물건의 자리 가운데 다른 층의 물건과 겹치지 않는 비율. */
export function clear(thing: Thing, all: readonly Thing[]): number {
  const box = (t: Thing) => {
    const { w, h } = itemOf(t.id);
    const side = Math.abs(Math.sin(t.angle)) > 0.7;
    return { w: side ? h : w, h: side ? w : h, x: t.x, y: t.y };
  };
  const a = box(thing);
  let free = 0;
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const [x, y] = [a.x + ((i + 0.5) / 8 - 0.5) * a.w, a.y + ((j + 0.5) / 8 - 0.5) * a.h];
      if (!all.some((t) => t !== thing && t.layer !== thing.layer && Math.abs(x - t.x) < box(t).w / 2 && Math.abs(y - box(t).y) < box(t).h / 2)) free++;
    }
  return free / 64;
}
/** 답의 까닭이 되는 물건은 적어도 이만큼은 홀로 드러나야 한다. */
export const CLEAR = 0.35;

/** 내보내기 전의 검사. 까닭이 된 물건을 플레이어가 볼 수 있고, 모두 가방 안에 있어야 한다. */
export function fair(bag: Pick<Bag, "things" | "size">, to: Place, rules: readonly Rule[]): boolean {
  const { w, h } = ROOM[bag.size];
  if (!bag.things.every((t) => t.x > 0.4 && t.x < w - 0.4 && t.y > 0.4 && t.y < h - 0.4)) return false;
  const { causes } = judge(bag.things, to, rules);
  const outer = (thing: Thing) => bag.things.find((t) => t === thing || [...deep([t])].includes(thing));
  return causes.every((c) => {
    const at = outer(c.thing);
    return !!at && clear(at, bag.things) >= CLEAR;
  });
}

/** 정답을 먼저 정하고 그 답이 나오도록 물건을 고른 뒤, 넣고, 다시 판정해 맞는지 확인한다. */
export function makeBag(q: Request): Bag {
  const seeds = createRandom(q.seed);
  const difficulty = difficultyAt(q.day);
  const roll = seeds();
  const want: Verdict = q.want ?? (roll < SHARE.pass ? "pass" : roll < SHARE.pass + SHARE.reject ? "reject" : "special");
  let last: Bag | null = null;
  for (let turn = 0; turn < 60; turn++) {
    const random = createRandom((q.seed + turn * 7919) >>> 0);
    let key = 0;
    const keys = () => key++;
    const things: Thing[] = [];
    const active = q.rules.filter((r) => !r.when.to || r.when.to === q.to);
    const breakable = active.filter((r) => r.action === want);
    const known = knownItems(q.day).filter((item) => item.category !== "box");
    if (want !== "pass" && breakable.length) things.push(...offend(random, pick(random, breakable), keys, q.rules));
    for (const id of q.must ?? []) things.push(make(random, keys(), itemOf(id), q.rules));
    const tricky = q.rules.filter((r) => r.action !== "allow");
    if (tricky.length && random() < 0.35 + difficulty * 0.4) things.push(...decoy(random, pick(random, tricky), keys, q.rules));
    const goal = Math.round(4 + random() * 2 + difficulty * 5);
    // 규칙이 가리키는 물건도 섞되, 답이 흔들리면 아래에서 걸러진다.
    const pool = known.map((item) => ({ item, weight: item.weight * (q.likes?.includes(item.id) ? 5 : 1) * (item.category === "special" ? 0.5 : 1) }));
    while (things.length < goal) {
      let at = random() * pool.reduce((s, p) => s + p.weight, 0);
      const { item } = pool.find((p) => (at -= p.weight) <= 0) ?? pool[0];
      if (things.filter((t) => t.id === item.id).length > 1) continue;
      things.push(make(random, keys(), item, q.rules));
    }
    // 상자에 넣으면 스캐너로는 알 수 없고 열어야만 보인다.
    if (q.day >= 3 && random() < 0.12 + difficulty * 0.22) {
      const small = things.filter((t) => itemOf(t.id).w * itemOf(t.id).h <= 16);
      if (small.length) {
        const inner = pick(random, small);
        const box = make(random, keys(), itemOf(q.day >= 4 && random() < 0.4 ? "minicase" : "lockbox"), q.rules);
        box.inside = inner;
        things.splice(things.indexOf(inner), 1, box);
      }
    }
    const area = things.reduce((s, t) => s + itemOf(t.id).w * itemOf(t.id).h, 0);
    const size: Size = area < 62 ? "S" : area < 92 ? "M" : "L";
    const packed = arrange(random, size, things, 0.12 + difficulty * 0.3);
    const bag: Bag = { id: q.id, seed: q.seed, size, shell: pick(random, SHELLS), style: pick(random, ["hard", "hard", "soft", "trunk"] as const), things: packed, difficulty };
    last = bag;
    if ((q.must ?? []).some((id) => !packed.some((t) => t.id === id))) continue;
    if (judge(packed, q.to, q.rules).verdict !== want && !(want !== "pass" && !breakable.length)) continue;
    if (fair(bag, q.to, q.rules)) return bag;
  }
  // 끝내 맞추지 못하면 규칙에 걸리지 않는 물건만 남겨 통과로 만든다.
  const safe = last!.things.filter((t) => !isBox(t.id) && !q.rules.some((r) => targetsOf(r.target).some((i) => i.id === t.id)));
  return { ...last!, things: safe.length ? safe : [{ ...make(createRandom(1), 0, itemOf("shirt"), []), x: 5, y: 4 }] };
}
export const needsOpen = (bag: Bag, to: Place, rules: readonly Rule[]) => !sure(bag.things, to, rules);
export { hidden };
