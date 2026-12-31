"use client";

import { useState } from "react";
import { COLOR_NAME, itemOf, josa, type Thing } from "@/engines/airport/items";
import { PLACES, conflicts, judge, makeRule, type Draft, type Place, type Verdict } from "@/engines/airport/rules";
import { Lab } from "../gravity/plot";
import { Slider } from "../face-match/slider";
import { Check, Choice } from "../motion/controls";

const DRAFTS: readonly Draft[] = [
  { target: { tag: "fruit" }, when: { to: "moon" }, action: "reject" },
  { target: { item: "durian" }, when: {}, action: "reject" },
  { target: { item: "durian" }, when: { to: "octo" }, action: "allow" },
  { target: { item: "console" }, when: { color: "blue" }, action: "reject" },
  { target: { item: "duck" }, when: { over: 2 }, action: "reject" },
  { target: { tag: "gold" }, when: {}, action: "special" },
];
const thing = (id: Thing["id"], color: Thing["color"] = null): Omit<Thing, "key"> => ({ id, color, sticker: null, alive: false, inside: null, x: 0, y: 0, angle: 0, layer: 0 });
const SHELF = [
  { name: "두리안", one: thing("durian") }, { name: "사과", one: thing("apple", "red") }, { name: "파란 게임기", one: thing("console", "blue") }, { name: "노란 게임기", one: thing("console", "yellow") },
  { name: "고무오리", one: thing("duck") }, { name: "황금 트로피", one: thing("trophy") }, { name: "책", one: thing("book", "green") },
];
const WORD: Record<Verdict, string> = { pass: "통과", reject: "거절", special: "특별 처리" };
const LANDS = (["moon", "octo", "lime"] as Place[]).map((id) => ({ id, label: `${PLACES[id].name}행` }));

/** 게임의 판정 함수에 규칙과 가방을 직접 넣는다. */
export function JudgeProbe() {
  const [on, setOn] = useState(DRAFTS.map(() => true));
  const [bag, setBag] = useState([1, 0, 1, 0, 0, 0, 1]);
  const [to, setTo] = useState<Place>("octo");
  const [flat, setFlat] = useState(false);
  const [back, setBack] = useState(false);
  const rules = DRAFTS.map((d) => makeRule(d, 1)).map((r) => (flat ? { ...r, priority: 1 } : r));
  const active = rules.filter((_, i) => on[i]);
  if (back) active.reverse();
  const things = bag.flatMap((n, i) => Array.from({ length: n }, (_, k) => ({ ...SHELF[i].one, key: i * 10 + k })));
  const { verdict, causes } = judge(things, to, active);
  return (
    <Lab title="규칙을 끄고 켜며 판정해 보세요" note="가방을 채우고 목적지를 골라요. 우선순위를 끄고 차례를 뒤집으면 무슨 일이 생길까요?">
      <p className="text-[15px] font-semibold">가방 (누를 때마다 하나씩, 셋 다음은 빈 것)</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {SHELF.map(({ name }, i) => (
          <button key={name} type="button" onClick={() => setBag(bag.map((n, k) => (k === i ? (n + 1) % 4 : n)))} className={`min-h-11 rounded-control border border-ink px-3 text-[15px] font-semibold tabular-nums ${bag[i] ? "bg-lime" : "bg-paper"}`}>
            {name} {bag[i]}
          </button>
        ))}
      </div>
      <div className="mt-3"><Choice label="목적지" options={LANDS} value={to} onChange={setTo} /></div>
      <ul className="mt-3 grid gap-x-5 border-t border-ink pt-1 sm:grid-cols-2">
        {rules.map((r, i) => <li key={r.id}><Check label={`${r.text} (${r.priority})`} checked={on[i]} onChange={(v) => setOn(on.map((o, k) => (k === i ? v : o)))} /></li>)}
      </ul>
      <div className="flex flex-wrap gap-x-5 border-t border-ink pt-1">
        <Check label="우선순위를 모두 1로" checked={flat} onChange={setFlat} />
        <Check label="규칙의 차례 뒤집기" checked={back} onChange={setBack} />
      </div>
      <p role="status" className="mt-1 rounded-control bg-paper p-3 text-[15px]">
        판정: <b>{WORD[verdict]}</b>
        {causes.map(({ thing: t, rule }) => <span key={t.key} className="block">{t.color && itemOf(t.id).colors.length ? `${COLOR_NAME[t.color]} ` : ""}{josa(itemOf(t.id).name, "이가")} “{rule.text}”에 걸렸어요.</span>)}
        {!things.length && <span className="block">가방이 비었어요.</span>}
      </p>
    </Lab>
  );
}

const SAMPLE = (() => {
  const out: Draft[] = [];
  for (const item of ["durian", "apple", "laptop", "console", "trophy", "relic", "egg", "book"] as const)
    for (const action of ["reject", "special"] as const) for (const when of [{}, { to: "moon" }, { color: itemOf(item).colors[0] }, { unchecked: true }] as Draft["when"][]) if (!("color" in when) || when.color) out.push({ target: { item }, when, action });
  for (const tag of ["fruit", "gold", "alien", "screen"] as const) for (const action of ["reject", "special"] as const) out.push({ target: { tag }, when: {}, action });
  return out.map((d) => makeRule(d, 1));
})();
/** 특별 처리의 밑점수를 옮겨 거절의 띠와 겹쳐 본다. */
export function BandProbe() {
  const [base, setBase] = useState(40);
  const moved = SAMPLE.map((r) => (r.action === "special" ? { ...r, priority: r.priority - 40 + base } : r));
  const found = conflicts(moved);
  const span = (action: string) => {
    const list = moved.filter((r) => r.action === action).map((r) => r.priority);
    return [Math.min(...list), Math.max(...list)];
  };
  const bands = [{ name: "거절", at: span("reject"), color: "bg-apricot" }, { name: "특별 처리", at: span("special"), color: "bg-lime" }, { name: "예외(통과)", at: [90, 92], color: "bg-ink" }];
  return (
    <Lab title="우선순위의 띠를 겹쳐 보세요" note={`규칙 ${SAMPLE.length}개를 모두 짝지어, 같은 물건에 같은 점수로 다른 처분을 내리는 짝을 찾아요.`}>
      <div className="space-y-2">
        {bands.map(({ name, at, color }) => (
          <div key={name} className="grid grid-cols-[5.5rem_1fr] items-center gap-2 text-[14px]">
            <span>{name}</span>
            <span className="relative h-7 rounded-lg bg-paper"><span className={`absolute inset-y-0 rounded-lg border border-ink ${color}`} style={{ left: `${at[0]}%`, width: `${at[1] - at[0] + 1}%` }} /></span>
          </div>
        ))}
      </div>
      <div className="mt-3"><Slider label={`특별 처리의 밑점수 ${base}점`} value={base} min={5} max={60} step={5} onChange={setBase} /></div>
      <p role="status" className="text-[15px] tabular-nums">부딪치는 짝 <b>{found.length}쌍</b>{found[0] ? <>. 보기: “{found[0].a.text}”와 “{found[0].b.text}”가 똑같이 {found[0].a.priority}점이에요.</> : ". 두 띠의 점수가 같아지는 곳이 없어요."}</p>
    </Lab>
  );
}
