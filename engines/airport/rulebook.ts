import { createRandom, type Random } from "../random.ts";
import { ITEMS, itemOf, type ItemId } from "./items.ts";
import { PLACES, conflicts, makeRule, targetsOf, type Draft, type Place, type Rule } from "./rules.ts";

const pick = <T>(random: Random, list: readonly T[]) => list[random.int(list.length)];
const COMMON: ItemId[] = ["durian", "ramen", "cheese", "banana", "umbrella", "book", "sandwich", "watermelon", "camera", "headphones", "toothbrush", "towel", "chocolate", "charger", "slippers", "tablet"];
const STACK: ItemId[] = ["duck", "apple", "chocolate", "socks", "ramen"];
const TINTED: ItemId[] = ["console", "umbrella", "cap", "sneakers", "headphones", "phone", "book", "camera", "shirt"];
const PAPERS: ItemId[] = ["laptop", "camera", "console", "tablet", "ramen", "cheese", "book"];
const LANDS = (Object.keys(PLACES) as Place[]).filter((p) => p !== "space");

/** 규칙의 틀. day부터 나온다. */
const FORMS: { kind: string; day: number; weight: number; make(random: Random, rules: readonly Rule[]): Draft | null }[] = [
  { kind: "ban", day: 1, weight: 3, make: (r) => ({ target: { item: pick(r, COMMON) }, when: {}, action: "reject" }) },
  { kind: "gold", day: 2, weight: 1.2, make: () => ({ target: { tag: "gold" }, when: {}, action: "special" }) },
  { kind: "alien", day: 2, weight: 1.2, make: () => ({ target: { tag: "alien" }, when: {}, action: "special" }) },
  { kind: "crystal", day: 3, weight: 0.8, make: () => ({ target: { item: "crystal" }, when: {}, action: "special" }) },
  { kind: "ancient", day: 5, weight: 0.8, make: () => ({ target: { tag: "ancient" }, when: {}, action: "special" }) },
  { kind: "limit", day: 3, weight: 1.6, make: (r) => ({ target: { item: pick(r, STACK) }, when: { over: 2 + r.int(2) }, action: "reject" }) },
  { kind: "place", day: 3, weight: 1.8, make: (r) => ({ target: r() < 0.5 ? { tag: "fruit" } : { item: pick(r, COMMON) }, when: { to: pick(r, LANDS) }, action: "reject" }) },
  { kind: "color", day: 4, weight: 1.8, make: (r) => {
    const item = pick(r, TINTED);
    return { target: { item }, when: { color: pick(r, itemOf(item).colors) }, action: "reject" };
  } },
  { kind: "alive", day: 4, weight: 1.2, make: () => ({ target: { item: "doll" }, when: { alive: true }, action: "special" }) },
  { kind: "papers", day: 5, weight: 1.6, make: (r) => ({ target: { item: pick(r, PAPERS) }, when: { unchecked: true }, action: "reject" }) },
  { kind: "except", day: 6, weight: 1.6, make: (r, rules) => {
    const banned = rules.filter((one) => one.action === "reject" && one.target.item && !Object.keys(one.when).length);
    return banned.length ? { target: { item: pick(r, banned).target.item }, when: { to: pick(r, LANDS) }, action: "allow" } : null;
  } },
  { kind: "tag", day: 9, weight: 1, make: (r) => ({ target: { tag: pick(r, ["screen", "fruit"] as const) }, when: { to: pick(r, LANDS) }, action: "reject" }) },
];
/** 처음 며칠은 하나씩 배우도록 정해 둔다. */
const FIRST: Record<number, Draft[]> = {
  1: [
    { target: { item: "durian" }, when: {}, action: "reject" },
    { target: { item: "egg" }, when: {}, action: "special" },
  ],
  2: [{ target: { tag: "gold" }, when: {}, action: "special" }],
  3: [{ target: { item: "duck" }, when: { over: 3 }, action: "reject" }],
  4: [{ target: { item: "console" }, when: { color: "blue" }, action: "reject" }],
  5: [{ target: { item: "laptop" }, when: { unchecked: true }, action: "reject" }],
};
export const ruleCount = (day: number) => Math.min(7, day < 3 ? day + 1 : 3 + Math.floor(day / 3));

/** 이 규칙을 더해도 어긋나지 않고, 걸릴 물건이 있고, 비슷한 것이 이미 없는가. */
export function welcome(rules: readonly Rule[], next: Rule) {
  const targets = targetsOf(next.target);
  if (!targets.length || rules.some((r) => r.id === next.id)) return false;
  if (next.when.color && !targets.some((t) => t.colors.includes(next.when.color!))) return false;
  if (next.when.alive && !targets.some((t) => t.alive)) return false;
  // 이미 다 막힌 물건에 거절을 더 얹으면 읽을 것만 는다.
  const total = (r: Rule) => !Object.keys(r.when).length;
  if (next.action !== "allow" && rules.some((r) => r.action !== "allow" && ((total(r) && targets.every((t) => targetsOf(r.target).includes(t))) || (total(next) && targetsOf(r.target).every((t) => targets.includes(t)))))) return false;
  if (rules.filter((r) => r.target.item && r.target.item === next.target.item).length > (next.action === "allow" ? 1 : 0)) return false;
  return !conflicts([...rules, next]).length;
}
export function draftRule(random: Random, day: number, rules: readonly Rule[], skip: readonly string[] = []): Rule | null {
  for (let i = 0; i < 60; i++) {
    const open = FORMS.filter((f) => f.day <= day && !skip.includes(f.kind));
    let at = random() * open.reduce((s, f) => s + f.weight, 0);
    const form = open.find((f) => (at -= f.weight) <= 0) ?? open[0];
    const draft = form.make(random, rules);
    if (!draft) continue;
    const rule = makeRule(draft, day);
    if (welcome(rules, rule)) return rule;
  }
  return null;
}
/**
 * 그날의 규칙. 어제의 것에서 오래된 하나둘을 빼고 새것을 더한다. 같은 씨앗이면 언제 물어도 같다.
 * 예외가 가리키던 금지가 사라지면 예외도 함께 뺀다.
 */
export function rulesFor(seed: number, day: number): Rule[] {
  let rules: Rule[] = [];
  for (let d = Math.max(1, day - 40); d <= day; d++) {
    const random = createRandom((seed ^ Math.imul(d, 0x9e3779b1)) >>> 0);
    if (d > 5) {
      const old = rules.filter((r) => r.since < d - 1).sort((a, b) => a.since - b.since);
      const out = new Set(old.slice(0, 1 + random.int(2)));
      rules = rules.filter((r) => !out.has(r));
    } else if (d === 4) rules = rules.filter((r) => r.target.item !== "durian");
    rules = rules.filter((r) => r.action !== "allow" || rules.some((b) => b.action === "reject" && b.target.item === r.target.item));
    for (const draft of FIRST[d] ?? []) rules.push(makeRule(draft, d));
    // 판마다 특별 처리와 거절이 하나씩은 있어야 네 단추가 모두 쓰인다.
    while (rules.length < ruleCount(d)) {
      const need = !rules.some((r) => r.action === "special") ? ["ban", "limit", "place", "color", "papers", "except", "tag"] : rules.filter((r) => r.action === "special").length >= 2 ? ["gold", "alien", "crystal", "ancient", "alive"] : [];
      const next = draftRule(random, d, rules, need) ?? draftRule(random, d, rules);
      if (!next) break;
      rules.push(next);
    }
  }
  return rules.sort((a, b) => b.priority - a.priority);
}
export const knownItems = (day: number) => ITEMS.filter((item) => item.day <= day);
