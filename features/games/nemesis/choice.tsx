"use client";

import { useEffect, useState } from "react";
import { compute, byId, EVOLUTIONS, level, RARITY, type Build, type EvolutionId, type Offer, type Rarity, type Stats, type UpgradeId } from "@/engines/nemesis/upgrades";
import type { Line } from "@/engines/nemesis/mind";
import { cn } from "@/lib/utils";
import { Icon } from "./icons";
import type { Choice } from "./session";

const ORDER = Object.keys(RARITY) as Rarity[];
/** 등급은 색뿐 아니라 틀의 모양과 마름모 개수로도 갈린다. */
export const LOOK: Record<Rarity, { ink: string; frame: string; glow: string }> = {
  common: { ink: "#C9D3EE", frame: "border border-[#4A5578] bg-[#151B30]", glow: "" },
  rare: { ink: "#6BE8FF", frame: "border-2 border-[#3FA9C4] bg-[linear-gradient(180deg,#12303F,#131A2E_62%)]", glow: "" },
  epic: { ink: "#C6A2FF", frame: "border-2 border-[#8E5DEB] bg-[radial-gradient(circle_at_50%_18%,#46277F,#171632_66%)]", glow: "shadow-[0_0_26px_rgba(172,119,255,.28)]" },
  legendary: { ink: "#FFD469", frame: "border-[3px] border-double border-[#FFD469] bg-[radial-gradient(circle_at_50%_18%,#6A4B12,#1D1822_68%)]", glow: "shadow-[0_0_34px_rgba(255,212,105,.35)]" },
  mythic: { ink: "#FF9DB1", frame: "border-[3px] border-[#FF365E] bg-[conic-gradient(from_210deg_at_50%_22%,#5B1030,#3A1D6B,#6A4B12,#5B1030)]", glow: "shadow-[0_0_44px_rgba(255,54,94,.45)]" },
};
const STAT: Partial<Record<keyof Stats, [name: string, text: (v: number) => string]>> = {
  damage: ["공격력", (v) => v.toFixed(1)],
  rate: ["초당 발사", (v) => v.toFixed(1)],
  maxHp: ["최대 체력", (v) => String(Math.round(v))],
  speed: ["이동 속도", (v) => String(Math.round(v))],
  crit: ["치명타", (v) => `${Math.round(v * 100)}%`],
  critDamage: ["치명타 피해", (v) => `${Math.round(v * 100)}%`],
  armor: ["피해 감소", (v) => `${Math.round(v * 100)}%`],
  velocity: ["탄환 속도", (v) => String(Math.round(v))],
  dashCooldown: ["대시 대기", (v) => `${v.toFixed(2)}초`],
  skillCooldown: ["스킬 대기", (v) => `${v.toFixed(1)}초`],
  lifesteal: ["흡혈", (v) => `${(v * 100).toFixed(1)}%`],
  regen: ["초당 회복", (v) => v.toFixed(1)],
};
/** 고르기 전과 후의 값. 엔진이 쓰는 계산을 그대로 돌린다. */
function changes(build: Build, id: UpgradeId): [string, string, string][] {
  const now = compute(build);
  const next = compute({ ...build, [id]: level(build, id) + 1 });
  return (Object.keys(STAT) as (keyof Stats)[]).filter((k) => now[k] !== next[k]).map((k) => [STAT[k]![0], STAT[k]![1](now[k]), STAT[k]![1](next[k])]);
}

export function Rank({ rarity, className }: { rarity: Rarity; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-bold", className)} style={{ color: LOOK[rarity].ink }}>
      <span aria-hidden="true" className="flex gap-[3px]">
        {ORDER.slice(0, ORDER.indexOf(rarity) + 1).map((r) => (
          <span key={r} className="size-[7px] rotate-45 bg-current" />
        ))}
      </span>
      {RARITY[rarity].name}
    </span>
  );
}

/** 받침이 있으면 과, 없으면 와. */
const withJosa = (word: string) => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? "과" : "와");

function Card({ offer, build, index, picked, onPick }: { offer: Offer; build: Build; index: number; picked: number; onPick: () => void }) {
  const evolution = offer.type === "evolution" ? EVOLUTIONS.find((e) => e.id === offer.id)! : null;
  const upgrade = offer.type === "upgrade" ? byId(offer.id)! : null;
  const rarity: Rarity = evolution ? "mythic" : upgrade!.rarity;
  const look = LOOK[rarity];
  const now = offer.type === "upgrade" ? offer.level - 1 : 0;
  const rows = offer.type === "upgrade" ? changes(build, offer.id) : [];
  const pairs = offer.type === "upgrade" ? EVOLUTIONS.filter((e) => (e.needs as readonly string[]).includes(offer.id)) : [];
  return (
    <button
      type="button"
      disabled={picked >= 0}
      onClick={onPick}
      style={{ animationDelay: picked < 0 ? `${index * 90}ms` : "0ms" }}
      className={cn(
        "group relative flex w-full overflow-hidden rounded-cover p-2.5 text-left transition-[transform,opacity,filter] duration-200 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-white sm:min-h-[292px] sm:flex-col sm:items-center sm:p-4 sm:text-center",
        look.frame,
        look.glow,
        picked < 0 ? "hover:-translate-y-1.5 motion-safe:animate-[nemesis-deal_.42s_cubic-bezier(.2,.9,.3,1.1)_both]" : picked === index ? "motion-safe:animate-[nemesis-pick_.42s_ease-out_both]" : "scale-95 opacity-25",
      )}
    >
      {(rarity === "legendary" || rarity === "mythic") && <span aria-hidden="true" className="pointer-events-none absolute -inset-y-8 left-0 w-16 -translate-x-24 rotate-12 bg-white/20 blur-md motion-safe:animate-[nemesis-sheen_2.6s_ease-in-out_infinite]" />}
      <span className="mr-3 flex shrink-0 flex-col items-center gap-1 sm:mr-0" style={{ color: look.ink }}>
        <Icon id={offer.id} className="size-12 sm:size-[72px]" />
      </span>
      <span className="min-w-0 flex-1 sm:mt-2 sm:flex sm:w-full sm:flex-col sm:items-center">
        <span className="flex flex-wrap items-center gap-x-2.5 sm:flex-col">
          <span className="text-[17px] font-extrabold text-white sm:text-xl">{evolution?.name ?? upgrade!.name}</span>
          <Rank rarity={rarity} />
        </span>
        {upgrade && (
          <span className="mt-0.5 block text-[13px] font-semibold tabular-nums text-[#C7CFEA] sm:mt-1.5">
            {now ? `레벨 ${now} → ${now + 1}` : "새 능력"} <span className="text-[#93A0C8]">/ 최대 {upgrade.max}</span>
          </span>
        )}
        <span className="mt-1 block text-[15px] font-semibold leading-snug text-white [text-wrap:balance] sm:mt-2.5">{evolution?.text ?? upgrade!.text(now + 1)}</span>
        {rows.length > 0 ? (
          <span className="mt-1 block text-[13px] leading-snug tabular-nums text-[#C7CFEA]">
            {rows.map(([name, a, b]) => (
              <span key={name} className="mr-2 inline-block sm:mr-0 sm:block">
                {name} {a} → <b className="text-[#79FF98]">{b}</b>
              </span>
            ))}
          </span>
        ) : (
          upgrade && now > 0 && <span className="mt-1 block text-[13px] leading-snug text-[#A9B4D6]">지금은 {upgrade.text(now)}</span>
        )}
        {pairs.map((e) => {
          const other = e.needs[0] === offer.id ? 1 : 0;
          return (
            <span key={e.id} className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-semibold text-[#FFB8C6] sm:mt-2">
              <Icon id={e.needs[other]} className="size-5" />
              {withJosa(byId(e.needs[other])!.name)} 모으면 {e.name}
            </span>
          );
        })}
      </span>
    </button>
  );
}

/** 지금 가진 능력과 진화까지 남은 레벨. */
export function Recipes({ build, evolved }: { build: Build; evolved: readonly EvolutionId[] }) {
  return (
    <ul className="grid gap-1.5 sm:grid-cols-2">
      {EVOLUTIONS.map((e) => {
        const done = (evolved as readonly string[]).includes(e.id);
        const met = e.needs.map((id, i) => Math.min(1, level(build, id) / e.levels[i]));
        return (
          <li key={e.id} className={cn("flex items-center gap-2.5 rounded-control border px-2.5 py-2", done ? "border-[#FF365E] bg-[#FF365E]/15" : met[0] + met[1] > 0 ? "border-white/25 bg-white/[0.06]" : "border-white/10")}>
            <Icon id={e.id} className={cn("size-8 shrink-0", done || met[0] + met[1] > 0 ? "text-[#FF9DB1]" : "text-[#8A95BA]")} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">
                {e.name} {done && <span className="text-[13px] text-[#FFB8C6]">완성</span>}
              </span>
              <span className="flex flex-wrap gap-x-3 text-[13px] text-[#C7CFEA]">
                {e.needs.map((id, i) => (
                  <span key={id} className={cn("tabular-nums", met[i] >= 1 && "font-bold text-[#79FF98]")}>
                    {byId(id)!.name} {level(build, id)}/{e.levels[i]}
                  </span>
                ))}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
export function Owned({ build, evolved, className }: { build: Build; evolved: readonly EvolutionId[]; className?: string }) {
  const list = Object.entries(build) as [UpgradeId, number][];
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)}>
      {evolved.map((id) => (
        <li key={id} title={EVOLUTIONS.find((e) => e.id === id)!.name} className="relative rounded-lg border border-[#FF365E] bg-[#3A1330] p-1 text-[#FF9DB1]">
          <Icon id={id} className="size-6" />
          <span className="sr-only">{EVOLUTIONS.find((e) => e.id === id)!.name}</span>
        </li>
      ))}
      {list.map(([id, n]) => (
        <li key={id} title={`${byId(id)!.name} ${n}레벨`} className="relative rounded-lg border border-white/15 bg-[#151B30]/90 p-1" style={{ color: LOOK[byId(id)!.rarity].ink }}>
          <Icon id={id} className="size-6" />
          <span className="absolute -bottom-1 -right-1 rounded bg-[#080B16] px-1 text-[11px] font-bold leading-4 text-white">
            <span className="sr-only">{byId(id)!.name} </span>
            {n}
          </span>
        </li>
      ))}
    </ul>
  );
}

const Notes = ({ title, lines, color }: { title: string; lines: Line[]; color: string }) => (
  <div>
    <h3 className="text-[13px] font-bold" style={{ color }}>
      {title}
    </h3>
    <ul className="mt-0.5 space-y-0.5 text-[13px] leading-snug sm:text-sm">
      {lines.map((l) => (
        <li key={l.text} className={l.thin ? "text-[#93A0C8]" : "font-semibold"}>
          {l.text}
        </li>
      ))}
    </ul>
  </div>
);

export function ChoicePanel({ choice, build, evolved, onPick }: { choice: Choice; build: Build; evolved: readonly EvolutionId[]; onPick: (offer: Offer) => void }) {
  const [picked, setPicked] = useState(-1);
  const [table, setTable] = useState(false);
  useEffect(() => {
    if (picked < 0) return;
    const timer = setTimeout(() => onPick(choice.offers[picked]), matchMedia("(prefers-reduced-motion: reduce)").matches ? 60 : 380);
    return () => clearTimeout(timer);
  }, [picked, choice, onPick]);
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const i = ["Digit1", "Digit2", "Digit3"].indexOf(event.code);
      if (i >= 0 && i < choice.offers.length) setPicked((now) => (now < 0 ? i : now));
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [choice]);
  return (
    <section aria-label="능력 고르기" className="absolute inset-0 z-10 overflow-y-auto bg-[#080B16]/80">
      <div className="mx-auto flex min-h-full max-w-[940px] flex-col justify-center gap-2 p-2 sm:gap-3 sm:p-5">
        <div className="rounded-cover border border-[#FF365E]/45 bg-[#1A0F1F]/95 px-3 py-2 motion-safe:animate-[nemesis-scan_.5s_ease-out_both]">
          <p className="text-[15px] font-black tracking-[0.1em] text-[#FF7D97]">NEMESIS ANALYSIS</p>
          <div className="mt-1 grid grid-cols-2 gap-x-3 sm:gap-x-8">
            <Notes title="지켜본 것" lines={choice.facts} color="#FFB8C6" />
            {choice.plans.length > 0 && <Notes title={`${choice.stage + 1}스테이지에 쓸 대응`} lines={choice.plans} color="#FFD469" />}
          </div>
        </div>
        <h2 className="text-center text-[17px] font-extrabold sm:text-[19px] [@media(max-height:520px)]:-order-1">스테이지 {choice.stage} 돌파! 능력을 하나 골라요</h2>
        <div className="grid gap-2 sm:grid-cols-3 sm:gap-3.5 [@media(max-height:520px)]:-order-1">
          {choice.offers.map((offer, i) => (
            <Card key={`${offer.type}-${offer.id}`} offer={offer} build={build} index={i} picked={picked} onPick={() => setPicked(i)} />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Owned build={build} evolved={evolved} className="min-w-0 flex-1" />
          <button type="button" aria-expanded={table} onClick={() => setTable(!table)} className="min-h-11 rounded-control bg-white/10 px-4 text-sm font-bold hover:bg-white/20">
            진화 조합표
          </button>
        </div>
        {table && <Recipes build={build} evolved={evolved} />}
      </div>
    </section>
  );
}
