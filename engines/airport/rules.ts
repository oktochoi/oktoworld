import { COLOR_NAME, ITEMS, TAG_NAME, deep, isBox, itemOf, josa, type Color, type Item, type ItemId, type Tag, type Thing } from "./items.ts";

export type Verdict = "pass" | "reject" | "special";
export type Action = "allow" | "reject" | "special";
export type Place = "cloud" | "moon" | "lime" | "octo" | "desert" | "polar" | "space";
export const PLACES: Record<Place, { name: string; code: string }> = {
  cloud: { name: "구름섬", code: "CLD" },
  moon: { name: "달빛항", code: "MNL" },
  lime: { name: "라임시티", code: "LME" },
  octo: { name: "문어만", code: "OCT" },
  desert: { name: "모래역", code: "SND" },
  polar: { name: "북극점", code: "PLR" },
  space: { name: "우주항", code: "SPC" },
};
/** 규칙이 가리키는 물건. 적은 것을 모두 만족해야 한다. */
export interface Target {
  item?: ItemId;
  tag?: Tag;
}
/** 붙는 조건. 적은 것을 모두 만족해야 규칙이 걸린다. */
export interface When {
  color?: Color;
  /** 확인표가 없을 때만. */
  unchecked?: true;
  alive?: true;
  to?: Place;
  /** 이 수를 넘을 때만. */
  over?: number;
}
export interface Rule {
  id: string;
  target: Target;
  when: When;
  action: Action;
  /** 한 물건에 여러 규칙이 걸리면 큰 쪽을 따른다. 조건이 자세할수록 크고, 예외가 가장 크다. */
  priority: number;
  text: string;
  /** 시작한 근무일. */
  since: number;
}
export type Draft = Pick<Rule, "target" | "when" | "action">;

const fits = (item: Item, t: Target) => (!t.item || t.item === item.id) && (!t.tag || item.tags.includes(t.tag));
export const targetsOf = (t: Target) => ITEMS.filter((item) => !isBox(item.id) && fits(item, t));
/** 겉모습과 목적지까지만으로 가릴 수 있는 조건인가. 아니면 가방을 열어야 보인다. */
export const hidden = (rule: Draft) => !!(rule.when.color || rule.when.unchecked);

export function priorityOf({ target, when, action }: Draft) {
  if (action === "allow") return 90;
  const detail = [when.color, when.unchecked, when.alive, when.to, when.over !== undefined].filter(Boolean).length;
  return (action === "special" ? 40 : 10) + (target.item ? 10 : 0) + detail * 5;
}
export function textOf({ target, when, action }: Draft) {
  const name = target.item ? itemOf(target.item).name : TAG_NAME[target.tag!];
  const noun = `${when.alive ? "살아 있는 " : ""}${when.color ? `${COLOR_NAME[when.color]} ` : ""}${name}`;
  const to = when.to ? `${PLACES[when.to].name}행은 ` : "";
  if (action === "allow") return `${to}${noun}도 통과`;
  const end = action === "special" ? "특별 처리" : "거절";
  if (when.over !== undefined) return `${to}${josa(noun, "은는")} ${when.over}개까지. 넘으면 ${end}`;
  if (when.unchecked) return `${to}확인표 없는 ${noun} ${end}`;
  return `${to}${noun} ${end}`;
}
export const makeRule = (draft: Draft, since: number): Rule => ({ ...draft, id: JSON.stringify([draft.target, draft.when, draft.action]), priority: priorityOf(draft), text: textOf(draft), since });

/** 두 조건이 한 물건에 함께 걸릴 수 있는가. */
function meet(a: Rule, b: Rule) {
  if (a.when.color && b.when.color && a.when.color !== b.when.color) return false;
  if (a.when.to && b.when.to && a.when.to !== b.when.to) return false;
  return targetsOf(a.target).some((item) => fits(item, b.target));
}
export interface Conflict {
  a: Rule;
  b: Rule;
}
/** 같은 물건에 같은 무게로 다른 처분을 내리는 짝. 하나라도 있으면 그 규칙은 내보내지 않는다. */
export function conflicts(rules: readonly Rule[]): Conflict[] {
  const out: Conflict[] = [];
  rules.forEach((a, i) => {
    for (const b of rules.slice(i + 1)) if (a.priority === b.priority && a.action !== b.action && meet(a, b)) out.push({ a, b });
  });
  return out;
}

export interface Cause {
  thing: Thing;
  rule: Rule;
}
export interface Judgement {
  verdict: Verdict;
  /** 처분의 까닭이 된 물건과 규칙. 통과이면 비어 있다. */
  causes: Cause[];
}
/**
 * 가방의 정답. 물건마다 걸리는 규칙 가운데 가장 무거운 것을 하나 고르고, 가방은 그중 가장 센 처분을 따른다.
 * 특별 처리 > 거절 > 통과.
 */
export function judge(things: readonly Thing[], to: Place, rules: readonly Rule[]): Judgement {
  const all = [...deep(things)].filter((t) => !isBox(t.id));
  const found: Cause[] = [];
  for (const thing of all) {
    const item = itemOf(thing.id);
    let best: Rule | null = null;
    for (const rule of rules) {
      const { when } = rule;
      if (best && rule.priority <= best.priority) continue;
      if (!fits(item, rule.target)) continue;
      if (when.color && when.color !== thing.color) continue;
      if (when.unchecked && thing.sticker) continue;
      if (when.alive && !thing.alive) continue;
      if (when.to && when.to !== to) continue;
      if (when.over !== undefined && all.filter((t) => fits(itemOf(t.id), rule.target) && (!when.color || t.color === when.color)).length <= when.over) continue;
      best = rule;
    }
    if (best && best.action !== "allow") found.push({ thing, rule: best });
  }
  for (const verdict of ["special", "reject"] as const) {
    const causes = found.filter((c) => c.rule.action === verdict);
    if (causes.length) return { verdict, causes };
  }
  return { verdict: "pass", causes: [] };
}

/**
 * 스캐너와 탑승권만으로 답이 정해지는가. 보이지 않는 것(색, 확인표, 상자 속)을 바꿔도 답이 같으면 열 필요가 없다.
 * 상자 속은 무엇이든 될 수 있으므로 상자가 있으면 특별 처리가 이미 확실한 때를 빼고 열어야 한다.
 */
export function sure(things: readonly Thing[], to: Place, rules: readonly Rule[]): boolean {
  const boxed = things.some((t) => isBox(t.id));
  const seen = things.filter((t) => !isBox(t.id));
  const doubtful = seen.filter((t) => rules.some((r) => hidden(r) && fits(itemOf(t.id), r.target) && (!r.when.to || r.when.to === to)));
  const answers = new Set<Verdict>();
  // 의심스러운 물건마다 '조용한 쪽'과 '걸리는 쪽'을 번갈아 넣어 본다.
  const options = doubtful.map((t) => {
    const colors: (Color | null)[] = [...new Set(rules.flatMap((r) => (r.when.color && fits(itemOf(t.id), r.target) && itemOf(t.id).colors.includes(r.when.color) ? [r.when.color] : [])))];
    const calm = itemOf(t.id).colors.find((c) => !colors.includes(c)) ?? null;
    return [calm, ...colors].flatMap((color) => [true, false].map((sticker) => ({ ...t, color, sticker })));
  });
  const walk = (i: number, picked: Thing[]) => {
    if (answers.size > 1) return;
    if (i === options.length) return void answers.add(judge([...seen.filter((t) => !doubtful.includes(t)), ...picked], to, rules).verdict);
    for (const one of options[i]) walk(i + 1, [...picked, one]);
  };
  walk(0, []);
  if (answers.size > 1) return false;
  return !boxed || answers.has("special");
}
