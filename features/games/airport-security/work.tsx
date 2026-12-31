"use client";

import { ChevronDown, ChevronLeft, ChevronRight, Coffee, Dog, FlipHorizontal2, Hand, PackageOpen, RefreshCw, Tag, ZoomIn, ZoomOut } from "lucide-react";
import { useRef, useState } from "react";
import { CATEGORY_NAME, MATERIAL_NAME, TAG_NAME, isBox, itemOf, type Material, type Thing } from "@/engines/airport/items";
import { PLACES, targetsOf, type Judgement, type Verdict } from "@/engines/airport/rules";
import type { Shift, Visit } from "@/engines/airport/shift";
import type { Story } from "@/engines/airport/events";
import { won } from "@/engines/airport/economy";
import { cn } from "@/lib/utils";
import { Panel, Rules, SIZE_NAME, Ticket, VERDICT, nameOf, focusHere, type Thumb } from "./pieces";
import type { Session } from "./session";

export interface Result {
  at: number;
  visit: Visit;
  verdict: Verdict;
  truth: Judgement;
  correct: boolean;
  tip: number;
  streak: number;
}
export type Bind = (name: string) => (node: HTMLElement | null) => void;
const COLORS: Record<Material, string> = { organic: "#F08A24", electronic: "#2F7BE8", household: "#2FA86C", special: "#8A5CF0", unknown: "#7B8694" };
const pressed = "active:translate-y-[3px] active:shadow-none";

/** 오늘의 규칙과 쓸 수 있는 장비. */
export function Side({ shift, session, thumb, bind }: { shift: Shift; session: Session; thumb: Thumb; bind: Bind }) {
  const { perks } = shift;
  const tools = [
    perks.coffee > 0 && { id: "coffee", name: "커피", key: "Q", left: shift.cups, Icon: Coffee, use: () => session.drink(), off: shift.cups < 1 || shift.coffee > 0 },
    perks.dog > 0 && { id: "dog", name: "킁킁이", key: "E", left: shift.sniffs, Icon: Dog, use: () => session.sniff(), off: shift.sniffs < 1 || !shift.canDecide() },
  ].filter((t) => !!t);
  return (
    <>
      <Panel className="min-h-0 overflow-y-auto">
        <h3 className="mb-1.5 flex items-baseline justify-between text-[14px] font-bold">
          오늘의 규칙 <span className="text-[12px] font-semibold text-[#4C607C]">게임 속 가상 규정</span>
        </h3>
        <Rules rules={shift.rules} day={shift.day} thumb={thumb} />
        {shift.rules.some((r) => r.action === "allow") && <p className="mt-1.5 text-[12px] leading-snug text-[#4C607C]">예외가 가장 먼저예요. 여러 개가 걸리면 특별 처리, 거절 순서로 따라요.</p>}
        {shift.bounty && <p className="mt-1.5 rounded-lg bg-[#FFF1C7] px-2 py-1 text-[13px] font-semibold">찾는 물건: {itemOf(shift.bounty.item).name}</p>}
      </Panel>
      {(tools.length > 0 || Number.isFinite(perks.names) && perks.names > 0) && (
        <div className="flex gap-1.5">
          {tools.map((t) => (
            <button key={t.id} type="button" disabled={t.off} onClick={t.use} className="relative flex min-h-12 flex-1 whitespace-nowrap items-center justify-center gap-1.5 rounded-control bg-white text-[13px] font-bold shadow-[0_2px_0_#B9C9D9] hover:bg-[#F1F6FA] disabled:opacity-45">
              <t.Icon className="size-5" aria-hidden="true" />
              {t.name} {t.left}
              <kbd className="hidden rounded bg-[#E3ECF4] px-1 font-sans text-[12px] font-semibold text-[#3D5270] xl:inline">{t.key}</kbd>
              {t.id === "coffee" && <span ref={bind("coffee")} aria-hidden="true" className="absolute inset-x-1 bottom-0.5 h-1 origin-left scale-x-0 rounded-full bg-[#C98E52]" />}
            </button>
          ))}
          {Number.isFinite(perks.names) && perks.names > 0 && (
            <p title="이름 분석기의 남은 횟수" className="flex min-h-12 items-center gap-1 rounded-control bg-white px-2.5 text-[13px] font-bold">
              <Tag className="size-4" aria-hidden="true" />이름 {shift.names}
            </p>
          )}
        </div>
      )}
    </>
  );
}
/** 지금 승객. 넓은 화면에서는 위에 얼굴을 비춘다. */
export function Guest({ shift, line, bind }: { shift: Shift; line: string; bind: Bind }) {
  const v = shift.now;
  return (
    <>
      <p className={cn("relative rounded-control bg-white px-3 py-2 text-[14px] font-semibold leading-snug shadow-[0_1px_0_#C9D6E3] [word-break:keep-all] before:absolute before:-top-1.5 before:left-8 before:size-3 before:rotate-45 before:bg-white", !line && "invisible")}>{line || "…"}</p>
      {v ? <Ticket p={v.p} /> : <Panel className="flex min-h-[146px] items-center justify-center text-[13px] text-[#4C607C]">다음 승객이 오고 있어요</Panel>}
      <Panel className="mt-auto py-2">
        <div className="flex items-baseline justify-between text-[13px] font-semibold">
          <span>기다리는 사람</span>
          <span ref={bind("queue")} className="font-bold tabular-nums" />
        </div>
        <div ref={bind("line")} aria-hidden="true" className="mt-1 flex h-3 gap-1" />
      </Panel>
    </>
  );
}
/** 결과를 한 줄로. 틀렸으면 어느 규칙이었는지 보여 준다. */
export function Outcome({ result, thumb }: { result: Result; thumb: Thumb }) {
  const { correct, truth, verdict } = result;
  const cause = truth.causes[0];
  return (
    <div key={result.at} className={cn("pointer-events-none absolute inset-x-2 top-2 z-10 mx-auto flex w-fit max-w-[calc(100%-16px)] items-center gap-2 rounded-control px-3 py-1.5 text-[14px] font-bold shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2", correct ? "bg-[#D6F7E8] text-[#0A5237]" : "bg-[#FFE1E0] text-[#8E1F1F]")}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {cause && <img src={thumb(cause.thing.id, cause.thing.color)} alt="" className="-my-1 size-9" />}
      <span className="[word-break:keep-all]">
        {correct ? (result.streak > 2 ? `정답! ${result.streak}번 연속` : "정답!") : truth.verdict === "pass" ? `이 가방은 ${VERDICT.pass.name}였어요. 걸리는 규칙이 없어요` : `${VERDICT[truth.verdict].name}였어요`}
        {cause && <span className="font-semibold"> · {nameOf(cause.thing)}{cause.rule.when.unchecked ? "(확인표 없음)" : ""} → {cause.rule.text}</span>}
        {correct && result.tip > 0 && <span className="text-[#7A5200]"> +{won(result.tip)}</span>}
      </span>
      <span className="sr-only">{VERDICT[verdict].name}를 골랐어요</span>
    </div>
  );
}
/** 큰 도장. */
export function Stamp({ result }: { result: Result }) {
  const v = VERDICT[result.verdict];
  return (
    <div key={result.at} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[9] flex items-center justify-center">
      <span className="airport-stamp rounded-2xl border-[6px] px-5 py-1 text-[clamp(38px,6vw,68px)] font-black tracking-tight" style={{ color: v.color, borderColor: v.color }}>
        {v.en}
      </span>
    </div>
  );
}
/** 집어 든 물건의 이름표와 규정 대조. */
function Held({ thing, session, shift }: { thing: Thing; session: Session; shift: Shift }) {
  const item = itemOf(thing.id);
  const box = isBox(thing.id);
  const back = session.stage.table.back;
  const about = shift.rules.filter((r) => targetsOf(r.target).some((i) => i.id === thing.id));
  const aimed = shift.target === thing.key;
  return (
    <div className="absolute inset-x-2 bottom-2 z-10 rounded-control bg-white/95 p-2.5 text-[#182D4A] shadow-lg">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold leading-tight" aria-live="polite" data-held={thing.id}>
            {nameOf(thing)} <span className="text-[12px] font-semibold text-[#4C607C]">{[CATEGORY_NAME[item.category], ...item.tags.map((t) => TAG_NAME[t])].join(" · ")}</span>
          </p>
          <p className="mt-0.5 hidden text-[13px] leading-snug text-[#3D5270] sm:block">{item.note}</p>
          <p className="mt-0.5 text-[13px] font-semibold leading-snug [word-break:keep-all]">
            {box ? "속이 보이지 않아요. 열어 보세요." : back ? (thing.sticker ? "뒷면에 초록 확인표가 붙어 있어요." : "뒷면에 확인표가 없어요.") : about.length ? `관련 규칙: ${about.map((r) => r.text).join(" / ")}` : "이 물건이 나오는 규칙은 없어요."}
          </p>
        </div>
        <button type="button" aria-label="앞 물건" onClick={() => session.step(-1)} className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#E3ECF4] hover:bg-[#D3E0EC]"><ChevronLeft className="size-5" aria-hidden="true" /></button>
        <button type="button" aria-label="다음 물건" onClick={() => session.step(1)} className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#E3ECF4] hover:bg-[#D3E0EC]"><ChevronRight className="size-5" aria-hidden="true" /></button>
      </div>
      <div className="mt-2 flex gap-1.5 text-[13px] font-bold">
        {box && !shift.unwrapped.has(thing.key) && (
          <button type="button" onClick={() => session.unwrap(thing.key)} className="flex min-h-10 flex-1 items-center justify-center gap-1 rounded-lg bg-[#FFD460] hover:bg-[#FFC93A]"><PackageOpen className="size-4" aria-hidden="true" />상자 열기</button>
        )}
        {!box && <button type="button" onClick={() => session.flip()} className="flex min-h-10 flex-1 items-center justify-center gap-1 rounded-lg bg-[#E3ECF4] hover:bg-[#D3E0EC]"><FlipHorizontal2 className="size-4" aria-hidden="true" />뒤집기</button>}
        <button type="button" aria-pressed={aimed} onClick={() => session.aim(thing.key)} className={cn("flex min-h-10 flex-1 items-center justify-center gap-1 rounded-lg hover:bg-[#D9CBFF]", aimed ? "bg-[#B79BFF]" : "bg-[#EDE6FF]")}><Tag className="size-4" aria-hidden="true" />{aimed ? "특별 물품 ✓" : "특별 물품"}</button>
        <button type="button" onClick={() => session.hold(null)} className="flex min-h-10 items-center justify-center gap-1 rounded-lg bg-[#E3ECF4] px-3 hover:bg-[#D3E0EC]"><Hand className="size-4" aria-hidden="true" />내려놓기</button>
      </div>
    </div>
  );
}
/** 스캐너와 검사대의 자리. 캔버스는 뒤에서 그리고 여기서는 손길을 받는다. */
export function Scan({ session, shift, bindScan, result, thumb, bind, named, tip }: { session: Session; shift: Shift; bindScan: (n: HTMLElement | null) => void; result: Result | null; thumb: Thumb; bind: Bind; named: { key: number; name: string } | null; tip: string }) {
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const { stage, now, perks } = shift;
  const open = !!now && (stage === "open" || stage === "opening");
  const held = open && stage === "open" && session.stage.table.held !== null ? session.stage.table.thing(session.stage.table.held) : null;
  const spot = !open && session.marked !== null ? session.where(session.marked) : null;
  const zoomed = session.look.zoom > 1.01;
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden rounded-[14px] ring-[6px] ring-[#091C2B]">
      <div
        ref={bindScan}
        data-scan={stage}
        className={cn("absolute inset-0 touch-none", open ? "cursor-grab" : "cursor-crosshair")}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointers.current.size === 1) moved.current = 0;
        }}
        onPointerMove={(e) => {
          const before = pointers.current.get(e.pointerId);
          if (!before) return;
          const dx = e.clientX - before.x;
          const dy = e.clientY - before.y;
          const others = [...pointers.current].filter(([id]) => id !== e.pointerId);
          if (others.length) {
            const o = others[0][1];
            session.zoom(Math.hypot(e.clientX - o.x, e.clientY - o.y) / Math.max(20, Math.hypot(before.x - o.x, before.y - o.y)));
            moved.current = 99;
          } else {
            moved.current += Math.abs(dx) + Math.abs(dy);
            if (moved.current > 6) session.drag(dx, dy);
          }
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerUp={(e) => {
          pointers.current.delete(e.pointerId);
          if (moved.current > 6) return;
          const r = e.currentTarget.getBoundingClientRect();
          session.point((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
        }}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
      />
      {spot && (
        <span aria-hidden="true" className="pointer-events-none absolute rounded-md border-2 border-dashed border-[#182D4A]" style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%`, width: `${spot.w * 100}%`, height: `${spot.h * 100}%` }}>
          {named && named.key === session.marked && <b className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#182D4A] px-2 py-0.5 text-[13px] text-white">{named.name}</b>}
        </span>
      )}
      <p className="sr-only" aria-live="polite">{named?.name}</p>
      {!now && !shift.jam && !shift.slime && <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-[15px] font-semibold text-[#8CD6E8]">다음 가방을 기다려요</p>}
      {shift.halt > 0 && <p className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 bg-[#091C2B]/70 text-[15px] font-semibold text-white"><RefreshCw className="size-4 motion-safe:animate-spin" aria-hidden="true" />잠깐 멈췄어요</p>}
      {(shift.jam > 0 || shift.slime > 0) && (
        <button type="button" onClick={() => session.tap()} className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#091C2B]/75 text-white">
          <span className="rounded-full bg-[#FFD460] px-7 py-4 text-[19px] font-black text-[#182D4A] shadow-[0_6px_0_#B98F1E] active:translate-y-1 active:shadow-[0_2px_0_#B98F1E]">{shift.jam > 0 ? "양말 당기기" : "슬라임 잡기"}</span>
          <span className="text-[14px] font-semibold">{shift.jam || shift.slime}번 더 누르세요</span>
        </button>
      )}
      {result && <Outcome result={result} thumb={thumb} />}
      {result && <Stamp result={result} />}
      {tip && !result && !held && <p className="pointer-events-none absolute inset-x-3 top-2 z-10 mx-auto w-fit rounded-control bg-[#182D4A] px-3 py-1.5 text-center text-[13px] font-semibold text-white [word-break:keep-all]">{tip}</p>}
      <div aria-hidden="true" className={cn("pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-[#0D2A40]", stage !== "opening" && "invisible")}>
        <span ref={bind("opening")} className="block h-full origin-left bg-[#FFB547]" />
      </div>
      {!open && (
        <div className="absolute bottom-2 right-2 flex gap-1.5">
          {[{ n: "작게", f: 1 / 1.45, I: ZoomOut, off: !zoomed }, { n: "크게", f: 1.45, I: ZoomIn, off: session.look.zoom >= perks.zoom - 0.01 }].map((z) => (
            <button key={z.n} type="button" aria-label={z.n} disabled={z.off} onClick={() => session.zoom(z.f)} className="flex size-11 items-center justify-center rounded-control bg-[#182D4A] text-white hover:bg-[#28456D] disabled:opacity-40"><z.I className="size-5" aria-hidden="true" /></button>
          ))}
        </div>
      )}
      {!open && (
        <div className="absolute bottom-2 left-2 flex flex-wrap gap-1 pr-[104px] sm:pr-28" role={shift.gear.layers ? "group" : undefined} aria-label={shift.gear.layers ? "재질 골라 보기" : undefined}>
          {(Object.keys(COLORS) as Material[]).map((m) => {
            const dot = <><span className="size-2.5 rounded-full" style={{ background: COLORS[m] }} aria-hidden="true" /><span className="max-sm:hidden">{MATERIAL_NAME[m]}</span><span className="sm:hidden">{SHORT[m]}</span></>;
            return shift.gear.layers ? (
              <button key={m} type="button" aria-pressed={session.look.keep === m} onClick={() => session.keep(m)} className={cn("flex min-h-9 items-center gap-1 rounded-lg px-1.5 text-[12px] sm:px-2 font-semibold", session.look.keep === m ? "bg-[#182D4A] text-white" : "bg-white/90 text-[#182D4A]")}>{dot}</button>
            ) : (
              <span key={m} className="hidden items-center gap-1 rounded-lg bg-white/80 px-1.5 py-0.5 text-[12px] font-semibold text-[#182D4A] sm:flex">{dot}</span>
            );
          })}
        </div>
      )}
      {open && stage === "open" && !held && (
        <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-2 rounded-control bg-white/95 px-3 py-1.5 text-[13px] font-semibold text-[#182D4A]">
          <span>{now && SIZE_NAME[now.bag.size]}. 물건을 눌러 집어 보세요</span>
          <button type="button" onClick={() => session.step(1)} className="flex min-h-9 items-center gap-1 rounded-lg bg-[#E3ECF4] px-2.5 font-bold hover:bg-[#D3E0EC]">하나씩 보기<ChevronRight className="size-4" aria-hidden="true" /></button>
        </div>
      )}
      {held && <Held thing={held} session={session} shift={shift} />}
    </div>
  );
}
/** 좁은 화면의 재질 이름. */
const SHORT: Record<Material, string> = { organic: "음식", electronic: "전자", household: "생활", special: "특수", unknown: "?" };
export function Buttons({ shift, session }: { shift: Shift; session: Session }) {
  return (
    <div className="grid shrink-0 grid-cols-4 gap-1.5 sm:gap-2" role="group" aria-label="판정">
      {(["pass", "open", "reject", "special"] as const).map((id) => {
        const v = VERDICT[id];
        const off = id === "open" ? !shift.canOpen() : !shift.canDecide();
        return (
          <button key={id} type="button" disabled={off} onClick={() => (id === "open" ? session.open() : session.decide(id))} data-do={id} className={cn("flex min-h-[58px] flex-col items-center justify-center rounded-control font-bold text-[#0E1F35] transition-[transform,opacity] disabled:opacity-40", pressed)} style={{ background: v.color, boxShadow: `0 4px 0 color-mix(in srgb, ${v.color} 62%, #0E1F35)` }}>
            <span className="flex items-center gap-1 text-[14px] sm:text-[16px]"><v.Icon className="hidden size-5 min-[400px]:block" strokeWidth={2.6} aria-hidden="true" />{v.name}</span>
            <span className="text-[12px] font-semibold"><span className="hidden sm:inline">{v.en} </span><kbd className="hidden font-sans lg:inline">{v.key}</kbd><span className="sm:hidden">{v.en}</span></span>
          </button>
        );
      })}
    </div>
  );
}
export function StoryCard({ story, session }: { story: Story; session: Session }) {
  const s = session.stage;
  const role = story.who.staff ? (story.id === "chief" ? "chief" : story.who.kind === "robot" ? "robot" : "staff") : story.who.kind;
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0B1B30]/55 p-3">
      <section role="dialog" aria-label={story.title} className="w-full max-w-[520px] overflow-hidden rounded-cover bg-white text-[#182D4A] shadow-2xl motion-safe:animate-in motion-safe:zoom-in-95">
        <div className="flex bg-[#BFE0F6]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.portrait(role, { skin: (story.id.length * 0.17) % 1, hair: (story.id.charCodeAt(0) * 0.13) % 1, style: story.id.charCodeAt(1) % 6, outfit: (story.id.charCodeAt(0) * 0.07) % 1, tall: 1, wide: 1 }, 3)} alt="" className="-mb-1 h-[132px] w-auto self-end sm:h-[150px]" />
          <div className="min-w-0 flex-1 p-3 pl-0">
            <p className="text-[13px] font-semibold text-[#3D5270]">{story.who.name}</p>
            <h2 className="text-[19px] font-black leading-tight">{story.title}</h2>
            <p className="mt-1.5 rounded-control bg-white px-3 py-2 text-[14px] font-medium leading-snug [word-break:keep-all]">{story.text}</p>
          </div>
        </div>
        <div className="space-y-1.5 p-3">
          {story.choices.map((c, i) => (
            <button key={c.label} type="button" ref={i === 0 ? focusHere : undefined} onClick={() => session.choose(c)} className="flex min-h-[52px] w-full items-center gap-3 rounded-control bg-[#EAF0F5] px-3 text-left hover:bg-[#D9E6F2]">
              <kbd className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[#182D4A] font-sans text-[13px] font-bold text-white">{i + 1}</kbd>
              <span>
                <b className="block text-[15px] leading-tight">{c.label}</b>
                <span className="text-[13px] text-[#3D5270]">{c.note}</span>
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
/** 좁은 화면에서 접어 두는 규칙. */
export function Fold({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-10 w-full items-center justify-between rounded-control bg-white px-3 text-[13px] font-bold shadow-[0_1px_0_#C9D6E3]">
        {label}
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && <div className="absolute inset-x-0 bottom-full z-20 mb-1 flex max-h-[52svh] flex-col gap-1.5 overflow-y-auto rounded-control bg-[#EAF0F5] p-1.5 shadow-xl">{children}</div>}
    </div>
  );
}
export const placeName = (v: Visit) => PLACES[v.p.to].name;
