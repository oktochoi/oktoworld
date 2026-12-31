"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { AIMS, ATTACKS } from "@/engines/nemesis/attacks";
import { FACING } from "@/engines/nemesis/behavior";
import { FORMS } from "@/engines/nemesis/rules";
import { EVOLUTIONS, UPGRADES, byId } from "@/engines/nemesis/upgrades";
import { cn } from "@/lib/utils";
import { PanelHead, Range, Segments, TextButton } from "../controls";
import { MixRanges } from "../voice";
import { LOOK, Rank } from "./choice";
import { Icon } from "./icons";
import type { Saved, Settings } from "./records";
import { Bar } from "./report";

export type SheetId = "dex" | "log" | "train" | "settings";

export function Sheet({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#080B16]/70 p-2 sm:p-4">
      <div role="dialog" aria-label={title} className={cn("flex max-h-full w-full flex-col rounded-panel border border-white/15 bg-[#10162A] p-4", wide ? "max-w-[860px]" : "max-w-[430px]")}>
        <PanelHead title={title} onClose={onClose} />
        <div className="min-h-0 space-y-3.5 overflow-y-auto pr-1">{children}</div>
      </div>
    </div>
  );
}

export function Dex({ found }: { found: string[] }) {
  const [show, setShow] = useState<"abilities" | "evolutions" | "forms">("abilities");
  const total = UPGRADES.length + EVOLUTIONS.length;
  return (
    <>
      <p className="text-sm text-[#C7CFEA]">
        써 본 능력 <b className="tabular-nums text-white">{found.length}</b> / {total}
      </p>
      <Segments label="도감 종류" hideLabel value={show} onChange={setShow} options={[{ id: "abilities", label: "능력" }, { id: "evolutions", label: "진화" }, { id: "forms", label: "적의 모습" }]} />
      {show === "abilities" && (
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {UPGRADES.map((u) => (
            <li key={u.id} className="flex items-center gap-3 rounded-control border border-white/10 bg-white/[0.04] px-3 py-2">
              <span style={{ color: LOOK[u.rarity].ink }}><Icon id={u.id} className="size-9" /></span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2">
                  <b className="text-[15px]">{u.name}</b>
                  <Rank rarity={u.rarity} />
                  {found.includes(u.id) && <Check aria-label="써 봤음" className="size-4 text-[#79FF98]" />}
                </span>
                <span className="block text-[13px] leading-snug text-[#C7CFEA]">{u.text(1)}. 최대 {u.max}레벨</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {show === "evolutions" && (
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {EVOLUTIONS.map((e) => (
            <li key={e.id} className="flex items-center gap-3 rounded-control border border-[#FF365E]/40 bg-[#FF365E]/[0.07] px-3 py-2">
              <Icon id={e.id} className="size-10 shrink-0 text-[#FF9DB1]" />
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  <b className="text-[15px]">{e.name}</b>
                  {found.includes(e.id) && <Check aria-label="완성해 봤음" className="size-4 text-[#79FF98]" />}
                </span>
                <span className="block text-[13px] font-semibold text-[#FFD469]">{e.needs.map((id, i) => `${byId(id)!.name} ${e.levels[i]}`).join(" + ")}</span>
                <span className="block text-[13px] leading-snug text-[#C7CFEA]">{e.text}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {show === "forms" && (
        <ul className="space-y-1.5">
          {FORMS.map((f) => (
            <li key={f.id} className="grid grid-cols-[104px_1fr] items-baseline gap-3 rounded-control border border-white/10 px-3 py-2.5">
              <span>
                <b className="block tracking-[0.06em] text-[#FF9DB1]">{f.name}</b>
                <span className="text-[13px] text-[#A9B4D6]">{f.from}스테이지부터</span>
              </span>
              <span className="text-sm">{f.about}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** 저장된 요약을 그대로 펼쳐 보인다. */
export function Log({ saved, onForget, onReset }: { saved: Saved; onForget: () => void; onReset: () => void }) {
  const [ask, setAsk] = useState<"" | "forget" | "reset">("");
  const m = saved.memory;
  const dodge = m ? m.dodge.reduce((a, b) => a + b, 0) : 0;
  const attacks = m ? m.attacks.map(([tries, wins], i) => ({ name: ATTACKS[i].name, tries, rate: tries ? wins / tries : 0 })).filter((a) => a.tries >= 4).sort((a, b) => b.rate - a.rate).slice(0, 7) : [];
  const aims = m ? m.aims.map(([tries, wins], i) => ({ name: AIMS[i].name, tries, rate: tries ? wins / tries : 0 })).filter((a) => a.tries >= 4) : [];
  return (
    <>
      {!m ? (
        <p className="py-3 text-sm text-[#C7CFEA]">아직 당신을 몰라요. 한 판 싸우면 여기에 기억이 쌓여요.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <section>
            <h3 className="mb-1.5 font-bold">공격받을 때 움직인 쪽</h3>
            {dodge >= 8 ? <div className="space-y-1">{FACING.map((name, i) => <Bar key={name} name={name} value={m.dodge[i] / dodge} text={`${Math.round((m.dodge[i] / dodge) * 100)}%`} />)}</div> : <p className="text-sm text-[#A9B4D6]">학습 중이에요</p>}
            <h3 className="mb-1.5 mt-4 font-bold">겨누는 법의 점수</h3>
            {aims.length ? <div className="space-y-1">{aims.map((a) => <Bar key={a.name} name={a.name} value={a.rate} text={a.rate.toFixed(2)} color="#FFD469" />)}</div> : <p className="text-sm text-[#A9B4D6]">학습 중이에요</p>}
          </section>
          <section>
            <h3 className="mb-1.5 font-bold">나에게 잘 통한 공격</h3>
            {attacks.length ? <div className="space-y-1">{attacks.map((a) => <Bar key={a.name} name={a.name} value={a.rate} text={a.rate.toFixed(2)} color="#FF5D7D" />)}</div> : <p className="text-sm text-[#A9B4D6]">학습 중이에요</p>}
          </section>
        </div>
      )}
      {m && <p className="text-[13px] leading-relaxed text-[#A9B4D6]">점수는 한 번 쓸 때 깎은 체력으로 매기고, 최대 체력의 12%를 깎으면 1점이에요. 새 전투를 시작하면 70%만 남기고 잊어요. 요약만 이 브라우저에 저장하고, 누른 키나 지나간 길은 남기지 않아요.</p>}
      {ask ? (
        <div role="alertdialog" aria-label="확인" className="rounded-control border border-[#FF365E]/50 bg-[#1F1022] p-3">
          <p className="mb-2 text-sm font-semibold">{ask === "forget" ? "적이 당신의 버릇을 모두 잊어요. 최고 기록과 도감은 남아요." : "적의 기억, 전투 횟수, 최고 기록, 도감을 모두 지우고 처음부터 시작해요."} 되돌릴 수 없어요.</p>
          <div className="flex gap-2">
            <TextButton onClick={() => { (ask === "forget" ? onForget : onReset)(); setAsk(""); }} className="bg-[#FF365E] text-[#180008] hover:bg-[#FF6B88]">{ask === "forget" ? "기억 지우기" : "모두 지우기"}</TextButton>
            <TextButton onClick={() => setAsk("")}>그대로 두기</TextButton>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <TextButton disabled={!m} onClick={() => setAsk("forget")}>적의 기억 지우기</TextButton>
          <TextButton disabled={!m && !saved.fights} onClick={() => setAsk("reset")}>새 실험 시작</TextButton>
        </div>
      )}
    </>
  );
}

export function Train({ onStart }: { onStart: (stage: number) => void }) {
  return (
    <>
      <p className="text-sm text-[#C7CFEA]">학습을 끈 적과 연습해요. 가던 방향만 보고 겨누고, 기록과 기억에 남지 않아요. 높은 단계에서는 그만큼의 능력을 무작위로 갖추고 시작해요.</p>
      <ul className="space-y-1.5">
        {FORMS.map((f) => (
          <li key={f.id}>
            <button type="button" onClick={() => onStart(f.from)} className="flex min-h-[54px] w-full items-center gap-3 rounded-control border border-white/10 bg-white/[0.05] px-3.5 py-2 text-left hover:border-[#6BE8FF] hover:bg-[#6BE8FF]/10">
              <span className="w-[92px] shrink-0">
                <b className="block leading-tight tracking-[0.05em]">{f.name}</b>
                <span className="text-[13px] text-[#A9B4D6]">{f.from}스테이지</span>
              </span>
              <span className="text-[13px] leading-snug text-[#D3DAF2]">{f.about}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

const SWITCH = [{ id: "on", label: "켜기" }, { id: "off", label: "끄기" }] as const;
export function Options({ settings, touch, change }: { settings: Settings; touch: boolean; change: (next: Partial<Settings>) => void }) {
  return (
    <>
      <Range label="전체 소리" value={settings.volume} min={0} max={1} step={0.05} text={pct(settings.volume)} onChange={(volume) => change({ volume })} />
      <MixRanges />
      <Range label="배경음악" value={settings.music} min={0} max={1} step={0.05} text={pct(settings.music)} onChange={(music) => change({ music })} />
      <Range label="화면 진동" value={settings.shake} min={0} max={1} step={0.1} text={pct(settings.shake)} onChange={(shake) => change({ shake })} />
      <Segments label="자동 발사" value={settings.autoFire ? "on" : "off"} onChange={(v) => change({ autoFire: v === "on" })} options={SWITCH} />
      <Segments label="자동 조준" value={settings.autoAim ? "on" : "off"} onChange={(v) => change({ autoAim: v === "on" })} options={SWITCH} />
      <Segments label="피해 숫자" value={settings.numbers ? "on" : "off"} onChange={(v) => change({ numbers: v === "on" })} options={SWITCH} />
      {touch && <Segments label="스킬 단추를 둘 쪽" value={settings.hand} onChange={(hand) => change({ hand })} options={[{ id: "left", label: "왼쪽" }, { id: "right", label: "오른쪽" }]} />}
      {touch && <p className="text-[13px] text-[#A9B4D6]">손가락으로 조작할 때는 늘 자동으로 겨눠요. 단추 쪽 빈 곳을 끌면 직접 겨눌 수 있어요.</p>}
    </>
  );
}
const pct = (v: number) => `${Math.round(v * 100)}%`;
