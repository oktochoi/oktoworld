"use client";

import { ArrowLeft, Flag, FlipHorizontal2, X } from "lucide-react";
import { useRef, useState } from "react";
import { CAMERAS, KINDS } from "@/engines/night/anomalies";
import { catalogs, location as place, themes, type Theme } from "@/engines/night/themes";
import { cn } from "@/lib/utils";
import { ENDINGS, ENDING_IDS, type Saved } from "./records";
import { RULES } from "./rules";
import { Still, subject } from "./still";

const url = (name: string) => ({ backgroundImage: `url(/games/night-shift/paper/${name}.webp)` });

/** 장소마다 다른 종이. 연구소는 결재받은 공문, 학교는 당직 공책, 놀이공원은 직원에게 나눠 준 안내장이다. */
const PAPER = {
  lab: { title: "야간 근무자 수칙", from: "해무연구소 시설관리실", ink: "text-[#22251F]", pen: "text-[#1F3C78]", soft: "text-[#46483B]", pick: "bg-[#F0C93A]/55", number: "font-black tabular-nums" },
  school: { title: "숙직 선생님께", from: "자명고등학교 숙직실", ink: "text-[#20306E]", pen: "text-[#8E1C19]", soft: "text-[#3A4372]", pick: "bg-[#FF8FA0]/40", number: "font-bold tabular-nums" },
  park: { title: "퐁이와 여섯 가지 약속", from: "퐁이랜드 새 직원 안내장", ink: "text-[#4A1E22]", pen: "text-[#2B1A1C]", soft: "text-[#6B3A3A]", pick: "bg-[#FFD85C]/60", number: "" },
} as const;

/** 빨간 펜으로 그은 두 줄. */
const Scrawl = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true" className={cn("pointer-events-none absolute h-2.5 w-full fill-none stroke-[#B3231F]", className)}>
    <path d="M2 6C40 2 78 8 120 4S182 5 198 3M10 12C60 7 120 12 190 8" strokeWidth="2.4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
  </svg>
);
const Tape = ({ className }: { className?: string }) => <span aria-hidden="true" className={cn("pointer-events-none absolute z-10 h-5 w-16 bg-[#E4D9A8]/65 shadow-[0_1px_2px_rgba(0,0,0,0.25)]", className)} />;

/** 도장으로 찍은 퐁이. 누가 두 눈을 까맣게 칠했다. */
function Bunny({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 124" aria-hidden="true" className={cn("fill-none", className)}>
      <g stroke="#B63A3A" strokeWidth="4.2" strokeLinejoin="round" strokeLinecap="round">
        <path d="M30 58C18 36 16 8 27 5s19 24 19 47M55 52C57 26 66 1 77 6s5 32-8 53" />
        <path d="M50 50c27 0 40 15 40 33s-15 32-40 32-40-14-40-32 13-33 40-33z" />
        <path d="M46 90l4 4 4-4M50 94v5M50 99c-4 6-11 5-12 1M50 99c4 6 11 5 12 1" />
      </g>
      <g stroke="#1B1012" strokeWidth="3" strokeLinecap="round">
        <path d="M24 74l15 11M23 80l14-10M26 86l12-15M31 70l1 18M23 77h17" />
        <path d="M62 73l14 13M61 81l15-9M64 87l10-17M69 70l-1 19M60 77l18 1" />
      </g>
    </svg>
  );
}

function Head({ theme }: { theme: Theme }) {
  const p = PAPER[theme];
  if (theme === "lab")
    return (
      <header className="flex items-end justify-between gap-3 border-b-[3px] border-double border-[#22251F]/70 pb-3">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[#46483B]">{p.from}</p>
          <h2 className="mt-0.5 text-[clamp(24px,6vw,32px)] font-black leading-tight tracking-[-0.03em]">{p.title}</h2>
        </div>
        <div aria-hidden="true" className="relative mr-12 flex shrink-0 border border-[#22251F]/60 text-center text-[12px] font-semibold max-[430px]:hidden">
          {["담당", "실장"].map((who) => (
            <span key={who} className="w-12 border-[#22251F]/60 first:border-r">
              <span className="block border-b border-[#22251F]/60 py-0.5">{who}</span>
              <span className="block h-11" />
            </span>
          ))}
          <span className="absolute bottom-0.5 left-1 flex size-10 -rotate-12 items-center justify-center rounded-full border-2 border-[#B3231F]/80 text-[13px] font-black text-[#B3231F]/85">해무</span>
          {/* 실장은 이름 대신 손가락 자국을 남겼다. */}
          <svg viewBox="0 0 30 40" className="absolute bottom-0.5 right-2 h-10 w-8 rotate-6 fill-none stroke-[#7C1F1B]/65" strokeWidth="1.5">
            <path d="M15 5c7 0 11 7 11 16s-5 15-11 15S4 30 4 21 8 5 15 5zM15 9c5 0 8 5 8 12s-3 11-8 11-8-4-8-11 3-12 8-12zM15 13c3 0 5 4 5 8s-2 8-5 8-5-4-5-8 2-8 5-8zM15 17v8" />
          </svg>
        </div>
      </header>
    );
  if (theme === "school")
    return (
      <header className="pb-1 pr-12">
        <p className="text-[13px] font-semibold text-[#3A4372]">{p.from}</p>
        <h2 className="relative w-fit pb-2 text-[clamp(22px,5.6vw,29px)] font-extrabold leading-tight tracking-[-0.02em]">
          {p.title}
          <Scrawl className="bottom-0 left-0" />
        </h2>
      </header>
    );
  return (
    <header className="relative flex items-center gap-3 border-b-2 border-dashed border-[#B63A3A]/55 pb-3 pr-12">
      <Bunny className="-my-1 h-[84px] w-[68px] shrink-0 -rotate-6" />
      <div>
        <p className="text-[13px] font-bold text-[#A32F31]">{p.from}</p>
        <h2 className="text-[clamp(24px,6.4vw,34px)] font-black leading-tight tracking-[-0.03em]">{p.title}</h2>
      </div>
    </header>
  );
}

/** 별표 두 개로 감싼 말만 굵게 적는다. */
const Marked = ({ text }: { text: string }) => text.split("**").map((part, i) => (i % 2 ? <b key={i} className="font-extrabold">{part}</b> : part));

/** 정중한 수칙서. 시간이 지나 다시 펼치면 여백의 낙서와 뒷면의 글이 늘어나 있다. */
export function Manual({ theme, hour, changed, playing, onFlag, onClose }: { theme: Theme; hour: number; changed: boolean; playing: boolean; onFlag: (line: "extra" | "other") => void; onClose: () => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [back, setBack] = useState(false);
  const [bare, setBare] = useState(false);
  // 읽는 동안 줄이 밀리면 엉뚱한 줄을 누르게 되므로, 펼친 순간의 시각으로 고정한다.
  const [since] = useState(hour);
  const sheet = useRef<HTMLElement>(null);
  const p = PAPER[theme];
  const r = RULES[theme];
  const shown = changed ? [...r.lines, r.extra] : r.lines;
  const turn = () => {
    setBack(!back);
    setPicked(null);
    sheet.current?.parentElement?.scrollTo({ top: 0 });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) sheet.current?.animate([{ transform: "perspective(1400px) rotateY(80deg)" }, { transform: "none" }], { duration: 260, easing: "ease-out" });
  };
  return (
    <div role="dialog" aria-label="업무 지침서" className="absolute inset-0 z-30 overflow-y-auto bg-[#020506]/90 px-3 py-4 sm:p-6">
      <section ref={sheet} style={{ ...url(theme), backgroundSize: "100% 100%" }} className={cn("relative mx-auto w-full max-w-[600px] pb-6 pr-5 shadow-[0_18px_60px_#000,0_2px_0_rgba(255,255,255,0.25)_inset] sm:pr-8", theme === "park" ? "pl-5 pt-10 sm:pl-8" : "pl-12 pt-6 sm:pl-16", p.ink)}>
        {theme === "lab" && [22, 72].map((y) => <span key={y} aria-hidden="true" style={{ top: `${y}%` }} className="absolute left-3.5 size-5 rounded-full bg-[#0A0D0D] shadow-[inset_0_2px_3px_#000,0_1px_0_rgba(255,255,255,0.4)] sm:left-5" />)}
        {theme === "school" && (
          <>
            <span aria-hidden="true" className="absolute inset-y-0 left-9 w-px bg-[#C43C44]/60 sm:left-12" />
            <span aria-hidden="true" className="absolute inset-y-3 left-2.5 w-3.5 bg-[radial-gradient(circle_at_center,#0A0D0D_5px,transparent_5.8px)] bg-[length:14px_30px] sm:left-4" />
          </>
        )}
        {theme === "park" && (
          <svg viewBox="0 0 600 26" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 top-0 h-6 w-full">
            {Array.from({ length: 20 }, (_, i) => (
              <path key={i} d={`M${i * 30} 0h30v14a15 12 0 0 1-30 0z`} fill={i % 2 ? "#EBDCC6" : "#B63A3A"} />
            ))}
          </svg>
        )}
        <button type="button" onClick={onClose} aria-label="지침서 닫기" className={cn("absolute right-2 z-10 flex size-11 items-center justify-center hover:bg-black/10 [&>svg]:size-6", theme === "park" ? "top-8" : "top-3")}>
          <X aria-hidden="true" />
        </button>
        {theme === "lab" && <span aria-hidden="true" style={url("ring")} className="pointer-events-none absolute bottom-10 right-2 size-[170px] bg-contain" />}
        {back ? (
          <div className="min-h-[420px]">
            {/* 앞면 제목이 종이 뒤로 비친다. */}
            <p aria-hidden="true" className="w-fit -scale-x-100 select-none text-[clamp(24px,6vw,32px)] font-black leading-tight opacity-10">{p.title}</p>
            <div className={cn("mt-6 -rotate-1 space-y-6 pr-6 text-[17px] font-medium leading-[1.9]", p.pen)}>
              {r.back.filter((part) => part.at <= since).map((part, i) => (
                <p key={part.at} style={{ marginLeft: i * 10, rotate: `${i * -0.7}deg` }}>{part.text}</p>
              ))}
            </div>
          </div>
        ) : (
          <>
            <Head theme={theme} />
            <p className="mt-3 text-[15px] font-medium leading-relaxed">{r.first}</p>
            <ol className={cn("mt-2 border-t", theme === "lab" ? "border-[#22251F]/45" : theme === "school" ? "border-[#5E78B8]/45" : "border-dashed border-[#B63A3A]/45")}>
              {shown.map((line, i) => (
                <li key={line.id} className={cn("border-b", theme === "lab" ? "border-[#22251F]/45" : theme === "school" ? "border-[#5E78B8]/45" : "border-dashed border-[#B63A3A]/45")}>
                  <button type="button" disabled={!playing} aria-pressed={picked === line.id} onClick={() => setPicked(picked === line.id ? null : line.id)} className={cn("flex w-full gap-3 px-1 py-2.5 text-left text-[15px] font-medium leading-relaxed", picked === line.id ? p.pick : playing && "hover:bg-black/[0.06]")}>
                    <span className={cn("shrink-0", theme === "park" ? "flex size-7 items-center justify-center rounded-full bg-[#B63A3A] text-sm font-black text-[#F6E8D6]" : "w-6", p.number)}>{i + 1}{theme !== "park" && "."}</span>
                    <span className="min-w-0"><Marked text={line.text} /></span>
                  </button>
                  {r.notes.filter((note) => note.under === line.id && note.at <= since).map((note) => (
                    <p key={note.text} className={cn("-mt-1 w-fit pb-2 pl-12 text-[14px] font-medium italic", i % 2 ? "-rotate-1" : "rotate-[0.8deg]", p.pen)}>{note.text}</p>
                  ))}
                </li>
              ))}
            </ol>
            <div className={cn("relative mt-5 px-4 py-3 text-[15px] leading-relaxed", theme === "lab" ? "border-2 border-[#B3231F]/75 text-[#8E1C19]" : theme === "school" ? "rotate-[-0.8deg] bg-[#F1DF84] text-[#3B3310] shadow-[0_3px_8px_rgba(0,0,0,0.3)]" : "bg-[#B63A3A] text-[#FBEFE0] [clip-path:polygon(0_0,100%_0,100%_32%,98%_50%,100%_68%,100%_100%,0_100%,0_68%,2%_50%,0_32%)]")}>
              {theme === "school" && <Tape className="-top-3 left-1/2 -translate-x-1/2 -rotate-2" />}
              <Marked text={r.last} />
            </div>
            <p className="mt-3 text-[14px] font-medium">{theme === "park" ? "여백의 글씨는 앞사람이 남겼어요. 신고하지 않아도 돼요." : "여백의 글씨는 앞사람이 남긴 것입니다. 신고하지 않으셔도 됩니다."}</p>
            <p className="flex flex-wrap items-center gap-x-1.5 text-[14px] font-medium">
              {r.blot.before}
              <button type="button" onClick={() => setBare(true)} disabled={bare} aria-label={bare ? undefined : "지워진 글자 읽기"} className="flex min-h-11 items-center">
                {bare ? <b className="font-extrabold text-[#8E1512]">{r.blot.hidden}</b> : <span aria-hidden="true" className="h-[18px] w-20 -rotate-1 bg-[#14110F]" />}
              </button>
              {r.blot.after}
            </p>
          </>
        )}
        <div className="relative mt-3 flex gap-2">
          <button type="button" onClick={turn} className={cn("flex min-h-12 items-center justify-center gap-1.5 border border-current px-3 text-[15px] font-bold hover:bg-black/10 sm:px-4", (back || !playing) && "flex-1")}>
            <FlipHorizontal2 aria-hidden="true" className="size-4 max-sm:hidden" /> {back ? "앞면 보기" : "뒷면 보기"}
          </button>
          {playing && !back && (
            <button type="button" disabled={!picked} onClick={() => { onFlag(picked === "extra" ? "extra" : "other"); setPicked(null); }} className="flex min-h-12 min-w-0 flex-1 items-center justify-center gap-1.5 bg-[#1C211E] text-[15px] font-bold text-[#F1EEDF] hover:bg-[#8E1512] disabled:bg-transparent disabled:text-current disabled:outline disabled:outline-1 disabled:outline-current/50">
            <Flag aria-hidden="true" className="size-4" /> {picked ? "고른 줄을 신고하기" : "이상한 줄이 있으면 고르세요"}
          </button>
          )}
        </div>
      </section>
    </div>
  );
}

const ALBUM = {
  lab: { title: "이상현상 기록철", text: "text-[#241C0E]", label: "bg-[#EDE6D0] text-[#2B2517]", on: "bg-[#8E1C19] text-[#FBF1E2]", print: "bg-[#ECE7D6] text-[#26261F]", soft: "text-[#4C4A3C]" },
  school: { title: "졸업 앨범에 없는 사진", text: "text-[#EDEADB]", label: "bg-[#D9D4BE] text-[#20306E]", on: "bg-[#20306E] text-[#F3EFDD] outline outline-1 outline-[#D9D4BE]/60", print: "text-[#EDEADB]", soft: "text-[#BFC4B8]" },
  park: { title: "퐁이가 찍은 사진", text: "text-[#FFF1E4]", label: "bg-[#F4DFCB] text-[#5A2226]", on: "bg-[#FFD85C] text-[#4A1E22]", print: "bg-[#F8EDE0] text-[#4A1E22]", soft: "text-[#6B3A3A]" },
} as const;
const TILT = [-1.1, 0.8, -0.4, 1.3, 0.5, -1.4, 1, -0.7];
const CORNERS = ["-left-[7px] -top-[7px]", "-right-[7px] -top-[7px] rotate-90", "-bottom-[7px] -right-[7px] rotate-180", "-bottom-[7px] -left-[7px] -rotate-90"];

export function Codex({ theme, saved, onClose }: { theme: Theme; saved: Saved; onClose: () => void }) {
  const groups = [...(Object.keys(CAMERAS) as (keyof typeof CAMERAS)[]).filter((id) => theme !== "lab" || id !== "unknown"), "any", "special"] as const;
  const { codex, byId } = catalogs[theme];
  const inGroup = (id: string, group: string) => id.startsWith((theme === "lab" || group === "special" || group === "any" ? "" : theme + "/") + group + "/");
  const [group, setGroup] = useState<(typeof groups)[number]>("lobby");
  const have = new Set(saved.codex);
  const list = codex.filter((id) => inGroup(id, group));
  const name = (id: (typeof groups)[number]) => (id === "any" ? "모든 화면" : id === "special" ? "지침 밖" : place(theme, id).name);
  const a = ALBUM[theme];
  return (
    <div role="dialog" aria-label="이상현상 도감" className="absolute inset-0 z-30 overflow-y-auto bg-[#050709] p-2.5 sm:p-5">
      <div style={url(`album-${theme}`)} className={cn("relative mx-auto max-w-[1020px] px-3.5 pb-8 pt-3 shadow-[0_16px_60px_#000] sm:px-8 sm:pt-5", a.text)}>
        {/* 제본한 쪽의 그늘. */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-black/45 to-transparent" />
        <div className="relative flex items-center gap-1.5">
          <button type="button" onClick={onClose} aria-label="도감 닫기" className="-ml-2 flex size-11 shrink-0 items-center justify-center hover:bg-black/15 [&>svg]:size-6">
            <ArrowLeft aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <h2 className="text-[clamp(20px,5vw,28px)] font-black leading-tight tracking-[-0.025em]">{a.title}</h2>
            <p className="text-[13px] font-semibold">{themes[theme].name}</p>
          </div>
          <p className="ml-auto shrink-0 text-right text-[22px] font-black tabular-nums" aria-label={`${codex.length}가지 가운데 ${codex.filter((id) => have.has(id)).length}가지`}>
            {codex.filter((id) => have.has(id)).length}
            <span className="text-sm font-bold"> / {codex.length}</span>
          </p>
        </div>
        <div role="group" aria-label="장소" className="relative mt-3 flex flex-wrap gap-1.5">
          {groups.map((id) => {
            const all = codex.filter((x) => inGroup(x, id));
            return (
              <button key={id} type="button" aria-pressed={group === id} onClick={() => setGroup(id)} className={cn("min-h-10 rounded-[2px] px-2.5 text-[13px] font-bold tabular-nums shadow-[0_1px_3px_rgba(0,0,0,0.35)] hover:brightness-105", group === id ? a.on : a.label)}>
                {name(id)} {all.filter((x) => have.has(x)).length}/{all.length}
              </button>
            );
          })}
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
          {list.map((id, i) => {
            const of = subject(id, undefined, null, theme);
            const found = have.has(id);
            const kind = byId.get(id)?.category;
            return (
              <li key={id} style={{ rotate: `${TILT[i % TILT.length]}deg` }} className={cn("relative", theme !== "school" && "self-start p-1.5 pb-2.5 shadow-[0_3px_9px_rgba(0,0,0,0.45)]", a.print)}>
                {theme === "lab" && <span aria-hidden="true" className="absolute left-1/2 top-0.5 z-10 h-[3px] w-6 -translate-x-1/2 rotate-3 bg-[#7D8280] shadow-[0_1px_1px_rgba(0,0,0,0.6)]" />}
                {theme === "park" && <Tape className={cn("-top-2.5 left-1/2 -translate-x-1/2 bg-[#E9A5A0]/80 bg-[repeating-linear-gradient(115deg,transparent_0_6px,rgba(255,255,255,0.5)_6px_10px)]", i % 2 ? "rotate-3" : "-rotate-2")} />}
                <div className={cn("relative", theme === "school" && "border-[5px] border-[#D9D4C4]")}>
                  <Still of={of} zoom normal={!found} className={found ? "" : "[&>div]:opacity-40 [&>div]:blur-[3px] [&>div]:grayscale"} />
                  {theme === "school" && CORNERS.map((at) => <span key={at} aria-hidden="true" className={cn("absolute size-4 bg-[#0D1110] [clip-path:polygon(0_0,100%_0,0_100%)]", at)} />)}
                </div>
                <p className="mt-2 px-0.5 text-sm font-extrabold leading-snug">{found ? of.name : "아직 못 찾음"}</p>
                <p className={cn("px-0.5 text-[13px] font-medium leading-snug", a.soft)}>{found ? of.note : kind ? KINDS[kind].name : "지침서를 읽어 보세요"}</p>
              </li>
            );
          })}
        </ul>
        <section style={{ ...url(theme), backgroundSize: "100% 100%" }} className={cn("relative mt-10 px-4 pb-4 pt-5 shadow-[0_3px_10px_rgba(0,0,0,0.4)] sm:px-6", PAPER[theme].ink)}>
          <Tape className="-top-2.5 left-6 -rotate-3" />
          <Tape className="-top-2.5 right-6 rotate-2" />
          <h3 className="text-lg font-black">그날 밤의 결말</h3>
          <ul className="mt-1 grid gap-x-8 sm:grid-cols-2">
            {ENDING_IDS.map((id) => {
              const seen = saved.endings.includes(id);
              return (
                <li key={id} className="flex items-baseline justify-between gap-4 border-b border-current/25 py-2 text-sm">
                  {seen ? <span className="shrink-0 font-extrabold">{ENDINGS[id].name}</span> : <span role="img" aria-label="아직 못 본 결말" className="h-3.5 w-20 shrink-0 self-center bg-[#15110F]" />}
                  <span className={cn("text-right font-medium", PAPER[theme].soft)}>{ENDINGS[id].hint}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
