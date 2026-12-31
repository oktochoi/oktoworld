"use client";

import { ArrowLeft, Check, Download, Film, ImageDown, Link2, Lock, Pencil, RotateCcw, Smartphone, StepForward, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { specialText } from "@/engines/ink/level";
import { levelOf } from "@/engines/ink/levels";
import { PARTS, GROUNDS, type Made, type PartId } from "@/engines/ink/maker";
import { allStars, count, gifted, GOODS, MARKS, opened, STORY, type Good, type Saved, type Settings } from "./records";
import type { Result } from "./session";
import { following, ONES } from "./tasks";
import { MixRanges } from "../voice";
import { Coin, Dot, PAPER, Portrait, Push, Slide, Star } from "./ui";

export type Page = "home" | "map" | "modes" | "one" | "least" | "dress" | "marks" | "set";
const SHEET = cn(PAPER, "flex min-h-0 flex-col overflow-hidden");
export function Sheet({ title, onBack, children, aside, className }: { title: string; onBack: () => void; children: React.ReactNode; aside?: React.ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn(SHEET, "motion-safe:animate-[ink-rise_.24s_ease-out]", className)}>
      <header className="flex shrink-0 items-center gap-2 border-b-2 border-[#263553]/15 px-2 py-1.5">
        <button type="button" aria-label="뒤로" onClick={onBack} className="flex size-11 items-center justify-center rounded-[12px] hover:bg-[#263553]/10"><ArrowLeft className="size-5" aria-hidden="true" /></button>
        <h2 className="text-lg font-black">{title}</h2>
        <div className="ml-auto pr-2">{aside}</div>
      </header>
      {/* 누를 것이 없는 쪽도 글쇠로 넘길 수 있어야 한다. */}
      <div role="group" aria-label={`${title} 내용`} tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2946E8]">{children}</div>
    </section>
  );
}
export const Purse = ({ saved }: { saved: Saved }) => (
  <span className="flex items-center gap-3 text-[15px] font-extrabold tabular-nums">
    <span className="flex items-center gap-1" aria-label={`별 ${allStars(saved)}개`}><Star on />{allStars(saved)}</span>
    <span className="flex items-center gap-1" aria-label={`잉크 방울 ${saved.coins}개`}><Coin />{saved.coins}</span>
  </span>
);

// ── 지도 ──
const SPOTS = [[12, 66], [30, 40], [50, 64], [69, 36], [87, 58]] as const;
const ISLES = [
  { name: "풀밭 섬", ids: STORY.slice(0, 5), grass: "#A7DB6A", dark: "#7DB548", sand: "#F3D9A0" },
  { name: "노을 섬", ids: STORY.slice(5, 10), grass: "#F2C25B", dark: "#D29535", sand: "#F0C9A8" },
  { name: "구름과 폭풍 섬", ids: STORY.slice(10), grass: "#A9B8E8", dark: "#7C8CC8", sand: "#DCE3F7" },
  { name: "꿈 섬", ids: ["D1", "D2", "D3"], grass: "#C9A8F0", dark: "#9F7BD2", sand: "#F0E0FF" },
];
function Isle({ isle, saved, next, onPick }: { isle: (typeof ISLES)[number]; saved: Saved; next: string; onPick: (id: string) => void }) {
  const dream = isle.ids.length === 3;
  const spots = dream ? [SPOTS[1], SPOTS[2], SPOTS[3]] : SPOTS;
  const hidden = dream && !opened(saved, "D1");
  return (
    <div className="relative h-[148px] overflow-hidden rounded-[16px] border-2 border-[#263553] bg-[#7CCBF0]">
      <svg viewBox="0 0 340 148" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full">
        {[24, 62, 120, 138].map((y, i) => <path key={y} d={`M${(i * 83) % 290} ${y}q9-7 18 0t18 0`} fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="3" strokeLinecap="round" />)}
        <path d="M12 92C6 50 62 26 112 34c40-22 98-26 142-6 52-6 84 24 76 62 4 40-58 52-104 46-44 14-86 8-116 0-54 6-96-6-98-44z" fill={isle.sand} stroke="#263553" strokeWidth="3" />
        <path d="M24 90c-4-32 46-54 92-46 38-20 92-24 132-6 46-4 76 18 70 50 2 32-54 40-96 36-42 12-80 6-110-2-48 4-86-4-88-32z" fill={isle.grass} />
        <path d="M60 104c16-10 40-8 50 2M214 112c18-8 38-6 48 2M150 50c14-8 30-6 40 0" fill="none" stroke={isle.dark} strokeWidth="5" strokeLinecap="round" />
        <path d={`M${spots.map(([x, y]) => `${x * 3.4} ${y * 1.48}`).join("L")}`} fill="none" stroke="#FFF8E9" strokeWidth="5" strokeDasharray="1 11" strokeLinecap="round" />
      </svg>
      <p className="absolute left-2.5 top-2 rounded-[9px] bg-[#263553] px-2 py-0.5 text-[13px] font-extrabold text-[#FFF8E9]">{isle.name}</p>
      {hidden ? (
        <p className="absolute inset-x-0 bottom-3 mx-auto w-fit rounded-[10px] bg-[#FFF8E9] px-3 py-1.5 text-sm font-bold">별 45개를 모두 모으면 길이 나타나요</p>
      ) : (
        isle.ids.map((id, i) => {
          const level = levelOf(id)!;
          const open = opened(saved, id);
          const stars = saved.best[id]?.stars ?? 0;
          const boss = i === isle.ids.length - 1;
          return (
            <button
              key={id}
              type="button"
              disabled={!open}
              onClick={() => onPick(id)}
              title={level.name}
              aria-label={`${id.replace("D", "꿈")} ${level.name}${open ? `, 별 ${count(stars)}개` : ", 잠김"}`}
              className={cn(
                "absolute flex size-11 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 border-[#263553] text-[15px] font-black shadow-[0_3px_0_#263553] transition-transform active:translate-y-[calc(-50%+2px)]",
                boss && "size-[52px]",
                !open ? "bg-[#C9CFDD] text-[#3F4A66]" : id === next ? "bg-[#2946E8] text-white motion-safe:animate-bounce" : stars ? "bg-[#FFF8E9]" : "bg-white",
              )}
              style={{ left: `${spots[i][0]}%`, top: `${spots[i][1]}%`, animationDuration: "1.6s" }}
            >
              {open ? id.replace("D", "꿈") : <Lock className="size-4" aria-hidden="true" />}
              {stars > 0 && (
                <span className="absolute -bottom-3 flex" aria-hidden="true">
                  {[1, 2, 4].map((b) => <Star key={b} on={(stars & b) > 0} className="size-[15px]" />)}
                </span>
              )}
            </button>
          );
        })
      )}
    </div>
  );
}
export function MapPage({ saved, next, onPick, onBack }: { saved: Saved; next: string; onPick: (id: string) => void; onBack: () => void }) {
  return (
    <Sheet title="그림 지도" onBack={onBack} aside={<Purse saved={saved} />} className="h-full">
      <div className="grid gap-2.5">{ISLES.map((i) => <Isle key={i.name} isle={i} saved={saved} next={next} onPick={onPick} />)}</div>
    </Sheet>
  );
}

// ── 다른 놀이 ──
const ICONS: Record<string, React.ReactNode> = {
  endless: <><path d="M5 7h9v18H5zM18 7h9v18h-9z" fill="#fff" /><path d="M14 7l2 2 2-2v18l-2 2-2-2z" fill="#FFCA45" /><path d="M7.5 18c2-5 3 3 5-2M20.5 15h4M20.5 19h4" /></>,
  chaos: <><path d="M7 17a5 5 0 0 1 1-9 7 7 0 0 1 13-1 5 5 0 0 1 3 10z" fill="#8B93B8" /><path d="M17 16l-4 7h4l-2 6 7-9h-4l2-4z" fill="#FFCA45" /></>,
  one: <path d="M5 22C8 6 14 8 15 16s7 8 12-8" strokeWidth="5" stroke="#2946E8" />,
  least: <><path d="M16 4c6 7 9 11 9 15a9 9 0 0 1-18 0c0-4 3-8 9-15z" fill="#fff" /><path d="M9 21a7.3 7.3 0 0 0 14 0z" fill="#2946E8" stroke="none" /><path d="M16 4c6 7 9 11 9 15a9 9 0 0 1-18 0c0-4 3-8 9-15z" /></>,
  party: <><circle cx="11" cy="14" r="7" fill="#FF8C92" /><circle cx="22" cy="18" r="7" fill="#7FDCC2" /><path d="M9 13v1M13 13v1M20 17v1M24 17v1" strokeWidth="2.5" /></>,
  make: <><path d="M4 25h24" /><rect x="6" y="15" width="9" height="10" fill="#E3B26B" /><path d="M19 24l1-5L27 8l3 3-8 11z" fill="#FFCA45" /></>,
};
export type ModeId = "endless" | "chaos" | "one" | "least" | "party" | "make";
export function ModesPage({ saved, onPick, onBack }: { saved: Saved; onPick: (id: ModeId) => void; onBack: () => void }) {
  const list: [ModeId, string, string, string][] = [
    ["endless", "끝없는 그림책", "넘길 때마다 새 퍼즐이 나와요", saved.depth ? `최고 ${saved.depth}쪽` : ""],
    ["chaos", "끝없는 소동", "쏟아지는 위험을 그리며 버텨요", saved.chaos ? `최고 ${Math.floor(saved.chaos)}초` : ""],
    ["one", "한 획", "선 하나로만 구해요", `${STORY.filter((id) => saved.best[id]?.one).length}/${ONES.filter((id) => !id.startsWith("D")).length}`],
    ["least", "모자란 잉크", "확인된 풀이만큼만 잉크를 줘요", ""],
    ["party", "둘이서", "번갈아 그리고 적게 쓴 쪽이 이겨요", ""],
    ["make", "만들기", "퍼즐을 놓고 친구에게 보내요", ""],
  ];
  return (
    <Sheet title="다른 놀이" onBack={onBack} className="max-h-full">
      <ul className="grid gap-2">
        {list.map(([id, name, note, record]) => (
          <li key={id}>
            <button type="button" onClick={() => onPick(id)} className="flex w-full items-center gap-3 rounded-[14px] border-2 border-[#263553]/20 bg-white px-3 py-2 text-left hover:border-[#263553]">
              <svg viewBox="0 0 32 32" aria-hidden="true" className="size-9 shrink-0" fill="none" stroke="#263553" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{ICONS[id]}</svg>
              <span className="min-w-0 flex-1"><span className="block text-base font-extrabold leading-tight">{name}</span><span className="block text-[13px] text-[#4E5974]">{note}</span></span>
              {record && <span className="shrink-0 text-[13px] font-bold tabular-nums text-[#2946E8]">{record}</span>}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
export function PickPage({ kind, saved, onPick, onBack }: { kind: "one" | "least"; saved: Saved; onPick: (id: string) => void; onBack: () => void }) {
  const list = (kind === "one" ? ONES : STORY).filter((id) => !id.startsWith("D"));
  return (
    <Sheet title={kind === "one" ? "한 획" : "모자란 잉크"} onBack={onBack} className="max-h-full">
      <p className="mb-2.5 text-sm text-[#4E5974]">{kind === "one" ? "모두 한 획으로 풀리는 것을 확인한 층이에요." : "가장 적게 쓴 풀이보다 15%만 더 드려요."} 이야기에서 구한 층이 열려요.</p>
      <div className="grid grid-cols-5 gap-2.5">
        {list.map((id) => {
          const open = !!saved.best[id];
          return (
            <button key={id} type="button" disabled={!open} onClick={() => onPick(id)} aria-label={`${id} ${levelOf(id)!.name}${open ? "" : ", 잠김"}`} className={cn("relative flex h-12 items-center justify-center rounded-[13px] border-2 border-[#263553] text-base font-black", open ? "bg-white shadow-[0_3px_0_#263553] hover:bg-[#FFF3CF]" : "bg-[#DDE1EA] text-[#3F4A66]")}>
              {open ? id : <Lock className="size-4" aria-hidden="true" />}
              {kind === "one" && saved.best[id]?.one && <Check className="absolute -right-1.5 -top-1.5 size-5 rounded-full bg-[#A7DB6A] p-0.5" aria-label="한 획으로 풂" />}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

// ── 꾸미기 ──
const TABS = [["wear", "모자와 옷"], ["skin", "색"], ["tint", "먹색"], ["pencil", "연필"], ["trail", "자취"]] as const;
export function DressPage({ saved, onSave, onBuy, onBack }: { saved: Saved; onSave: (next: Saved) => void; onBuy: () => void; onBack: () => void }) {
  const [tab, setTab] = useState<Good["kind"]>("wear");
  const [note, setNote] = useState("");
  const goods: Good[] = [...GOODS.filter((g) => g.kind === tab), ...(tab === "skin" && saved.owned.includes("paper") ? [{ id: "paper", kind: "skin", name: "도화지", price: 0 } as Good] : [])];
  const pick = (g: Good) => {
    setNote("");
    let next = saved;
    if (!saved.owned.includes(g.id)) {
      if (g.gift ? !gifted(g) : saved.coins < g.price) return setNote(g.gift ? `${g.gift.from}에 다녀오면 받을 수 있어요` : `잉크 방울이 ${g.price - saved.coins}개 모자라요`);
      next = { ...saved, coins: saved.coins - g.price, owned: [...saved.owned, g.id] };
      onBuy();
    }
    if (g.kind === "wear") {
      const kind = (id: string) => (["shades"].includes(id) ? "face" : ["wings", "bee", "lab", "cape"].includes(id) ? "body" : "head");
      // 같은 자리의 것은 바꿔 입고, 다시 누르면 벗는다.
      next = { ...next, wear: next.wear.includes(g.id) ? next.wear.filter((w) => w !== g.id) : [...next.wear.filter((w) => kind(w) !== kind(g.id)), g.id] };
    } else next = { ...next, [g.kind]: g.id };
    onSave(next);
  };
  const on = (g: Good) => (g.kind === "wear" ? saved.wear.includes(g.id) : saved[g.kind] === g.id);
  const locked = goods.find((g) => g.gift && !saved.owned.includes(g.id) && note.startsWith(g.gift.from));
  return (
    <Sheet title="꾸미기" onBack={onBack} aside={<Purse saved={saved} />} className="h-full">
      <div className="flex items-center gap-3">
        <Portrait skin={saved.skin} wear={saved.wear} live className="h-[118px] w-[118px] shrink-0 rounded-[16px] bg-[#CDEBFB]" />
        <p role="status" className="text-sm leading-relaxed text-[#4E5974]">
          {note || "옷을 입어도 부딪히는 크기는 그대로예요."}
          {locked?.gift && <Link href={locked.gift.href} className="mt-1 block font-bold text-[#2946E8] underline underline-offset-4">{locked.gift.from} 하러 가기</Link>}
        </p>
      </div>
      <div role="group" aria-label="꾸밀 곳" className="my-3 flex flex-wrap gap-1.5">
        {TABS.map(([id, name]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => { setTab(id); setNote(""); }} className={cn("min-h-11 min-w-11 rounded-[12px] px-3 text-sm font-bold", tab === id ? "bg-[#263553] text-white" : "bg-[#263553]/[0.08]")}>{name}</button>)}
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {goods.map((g) => {
          const own = saved.owned.includes(g.id);
          return (
            <button key={g.id} type="button" aria-pressed={on(g)} onClick={() => pick(g)} className={cn("flex flex-col items-center gap-0.5 rounded-[14px] border-2 bg-white px-1 pb-1.5 pt-1", on(g) ? "border-[#2946E8] bg-[#EEF1FF]" : "border-[#263553]/20 hover:border-[#263553]")}>
              {g.kind === "wear" || g.kind === "skin" ? <Portrait skin={g.kind === "skin" ? g.id : saved.skin} wear={g.kind === "wear" ? [g.id] : saved.wear} className="h-[70px] w-[74px]" /> : <Sample good={g} />}
              <span className="text-[13px] font-bold leading-tight">{g.name}</span>
              <span className="flex h-[18px] items-center gap-1 text-[13px] font-semibold text-[#4E5974]">{on(g) ? "쓰는 중" : own ? "있어요" : g.gift ? (gifted(g) ? "선물 받기" : "선물") : <><Coin className="size-3.5" />{g.price}</>}</span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
function Sample({ good }: { good: Good }) {
  const color = { classic: "#FFCA45", rose: "#FF9FB2", "p-mint": "#7FDCC2", night: "#4B4FA8", feather: "#FFFFFF" }[good.id] ?? "#FFCA45";
  return (
    <svg viewBox="0 0 74 60" aria-hidden="true" className="h-[70px] w-[74px]" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {good.kind === "tint" && <><path d="M12 40C24 4 40 56 62 18" stroke="#263553" strokeWidth="14" /><path d="M12 40C24 4 40 56 62 18" stroke={good.value} strokeWidth="10.5" /></>}
      {good.kind === "pencil" && (good.id === "feather" ? <path d="M16 50C18 28 34 12 60 8 58 30 42 44 24 44M16 50 48 20" fill="#fff" stroke="#263553" strokeWidth="2.5" /> : <g transform="rotate(45 37 30)" stroke="#263553" strokeWidth="2.5"><path d="M30 4h14v34H30z" fill={color} /><path d="M30 38h14l-7 14z" fill="#F6DDB5" /><path d="M30 4h14v-5H30z" fill="#FF8C92" /></g>)}
      {good.kind === "trail" && <><path d="M8 44C22 14 40 52 64 20" stroke="#263553" strokeWidth="5" />{good.id !== "none" && [[18, 18], [40, 14], [54, 42]].map(([x, y]) => <path key={x} transform={`translate(${x - 8} ${y - 8}) scale(.68)`} d={good.id === "tr-heart" ? "M12 20C4 14 2 9 5 6c3-2.5 6-1 7 2 1-3 4-4.5 7-2 3 3 1 8-7 14z" : good.id === "tr-star" ? "M12 2l3 7 7 .6-5.4 4.600L18.4 21 12 17.2 5.6 21l1.8-6.800L2 9.6 9 9z" : "M12 1l2.5 8.500L23 12l-8.5 2.500L12 23l-2.5-8.500L1 12l8.5-2.500z"} fill={good.id === "tr-heart" ? "#FF8C92" : "#FFCA45"} />)}</>}
    </svg>
  );
}
export function MarksPage({ saved, onBack }: { saved: Saved; onBack: () => void }) {
  return (
    <Sheet title="모은 도장" onBack={onBack} aside={<span className="text-[15px] font-extrabold tabular-nums">{saved.marks.length}/{MARKS.length}</span>} className="max-h-full">
      <ul className="grid gap-1.5">
        {MARKS.map((m) => {
          const got = saved.marks.includes(m.id);
          return (
            <li key={m.id} className={cn("flex items-center gap-3 rounded-[12px] px-3 py-2", got ? "bg-[#FFEFC2]" : "bg-[#263553]/[0.05]")}>
              <Star on={got} className="size-6 shrink-0" />
              <span><span className="block text-[15px] font-extrabold leading-tight">{m.name}</span><span className="block text-[13px] text-[#4E5974]">{m.note}</span></span>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
export function SetPage({ settings, onChange, onErase, onBack }: { settings: Settings; onChange: (next: Partial<Settings>) => void; onErase: () => void; onBack: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <Sheet title="설정" onBack={onBack} className="max-h-full">
      <div className="grid gap-2">
        <Slide label="전체 소리" value={settings.volume} onChange={(volume) => onChange({ volume })} />
        <div className="[&_input]:accent-[#2946E8] [&_label]:text-sm [&_label]:font-bold [&_label]:!text-[#263553]"><MixRanges /></div>
        <Slide label="배경음악" value={settings.music} onChange={(music) => onChange({ music })} />
        <label className="flex min-h-11 items-center justify-between text-sm font-bold">화면 흔들림과 번쩍임 줄이기<input type="checkbox" checked={settings.calm} onChange={(e) => onChange({ calm: e.target.checked })} className="size-5 accent-[#2946E8]" /></label>
        <p className="text-[13px] leading-relaxed text-[#4E5974]">글쇠로도 그릴 수 있어요. 방향키로 연필을 옮기고 D로 대거나 떼요. Space는 시작, R은 다시, Z는 되돌리기예요.</p>
        <Push onClick={() => (sure ? onErase() : setSure(true))} className={cn("mt-1", sure && "bg-[#EF5366] text-[#1F0A10] hover:bg-[#F56C7C]")}><Trash2 aria-hidden="true" />{sure ? "정말 지울게요" : "기록 모두 지우기"}</Push>
      </div>
    </Sheet>
  );
}

// ── 결과 ──
const CHEER = ["해냈어요!", "멋진 그림이에요!", "덕분에 살았어요!", "딱 맞았어요!"];
export interface Share {
  link(): void;
  picture(kind: "square" | "tall"): void;
  video(): void;
  file(): void;
}
export function WinPanel({ result: r, note, onNext, onAgain, onReplay, onMap, onDing, share }: { result: Result; note: string; onNext: (() => void) | null; onAgain: () => void; onReplay: () => void; onMap: () => void; onDing: (i: number) => void; share: Share }) {
  const [open, setOpen] = useState(false);
  const { task } = r;
  const ding = useRef(onDing);
  const lit = [1, 2, 4].filter((b) => r.stars & b).length;
  useEffect(() => {
    const timers = Array.from({ length: lit }, (_, i) => setTimeout(() => ding.current(i), 260 + i * 320));
    return () => timers.forEach(clearTimeout);
  }, [lit, r]);
  const goals = [["문덕을 구했어요", 1], [`잉크 ${task.level.par} 이하`, 2], [specialText(task.level.special), 4]] as const;
  const next = following(task);
  return (
    <section aria-label="결과" className={cn(PAPER, "w-full max-w-[420px] p-3 text-center motion-safe:animate-[ink-rise_.3s_ease-out]")}>
      <div className="flex justify-center gap-1" aria-label={`별 ${lit}개`} role="img">
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn("relative", i === 1 && "-mt-2")}>
            <Star on={false} className={i === 1 ? "size-14" : "size-12"} />
            {i < lit && <Star on className={cn("absolute inset-0 motion-safe:animate-[ink-pop_.42s_ease-out_both]", i === 1 ? "size-14" : "size-12")} />}
          </span>
        ))}
      </div>
      <h2 className="mt-0.5 text-[22px] font-black leading-tight">{CHEER[Math.round(r.ink * 10) % CHEER.length]}</h2>
      <p className="mt-0.5 text-sm font-semibold tabular-nums text-[#4E5974]">
        잉크 <b className="text-[#2946E8]">{r.ink.toFixed(2)}</b> · {r.strokes}획 · {r.seconds.toFixed(1)}초{r.better && <b className="ml-1.5 text-[#C22B45]">새 기록</b>}
      </p>
      <ul className="mx-auto mt-1.5 flex flex-wrap justify-center gap-x-3 gap-y-0.5 text-[13px] font-semibold">
        {goals.map(([text, bit]) => <li key={bit} className={cn("flex items-center gap-1", !(r.stars & bit) && "text-[#5B6580]")}><Star on={(r.stars & bit) > 0} className="size-3.5" />{text}</li>)}
      </ul>
      {(r.coins > 0 || r.fresh.length > 0 || task.rival) && (
        <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-sm font-bold">
          {r.coins > 0 && <span className="flex items-center gap-1 tabular-nums"><Coin />+{r.coins}</span>}
          {r.fresh.map((id) => <span key={id} className="rounded-[8px] bg-[#FFEFC2] px-2 py-0.5">도장 「{MARKS.find((m) => m.id === id)?.name}」</span>)}
          {task.rival && <span className={r.ink <= task.rival.ink + 0.005 ? "text-[#1C6B3A]" : "text-[#C22B45]"}>{r.ink <= task.rival.ink + 0.005 ? "도전 성공이에요" : `친구보다 ${(r.ink - task.rival.ink).toFixed(2)} 더 썼어요`}</span>}
        </p>
      )}
      <details className="mt-1 text-[13px] text-[#4E5974]">
        <summary className="mx-auto w-fit cursor-pointer rounded px-2 py-1 font-semibold">그림 점수 <b className="tabular-nums text-[#263553]">{r.score.total}</b></summary>
        <p className="tabular-nums">{r.score.parts.map((p) => `${p.name} ${p.value}`).join(" · ")}</p>
      </details>
      <div className="mt-2 flex gap-2">
        <Dot label="그림 지도" onClick={onMap}><MapIcon /></Dot>
        <Dot label="다시 그리기" onClick={onAgain}><RotateCcw aria-hidden="true" /></Dot>
        <Dot label="다시 보기" onClick={onReplay}><Film aria-hidden="true" /></Dot>
        <Dot label="자랑하기" active={open} onClick={() => setOpen(!open)}><Link2 aria-hidden="true" /></Dot>
        {onNext ? <Push tone="blue" autoFocus onClick={onNext} className="min-w-0 flex-1"><StepForward aria-hidden="true" />{task.mode === "endless" ? "다음 쪽" : next ? "다음 층" : "이어서"}</Push> : <Push tone="blue" onClick={onAgain} className="flex-1">다시 그리기</Push>}
      </div>
      {open && <ShareRow share={share} code={!!r.code} />}
      <p role="status" className={cn("text-[13px] font-semibold text-[#4E5974]", note && "mt-1.5")}>{note}</p>
    </section>
  );
}
const MapIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" /></svg>;
export function ShareRow({ share, code }: { share: Share; code: boolean }) {
  return (
    <div className="mt-2 grid grid-cols-5 gap-1.5 text-[12px] font-bold max-[380px]:text-[11.500px]">
      {([["도전 주소", Link2, share.link], ["그림", ImageDown, () => share.picture("square")], ["세로 그림", Smartphone, () => share.picture("tall")], ["영상", Film, share.video], ["풀이 파일", Download, share.file]] as const).map(([name, Icon, run], i) => (
        <button key={name} type="button" onClick={run} disabled={i === 4 && !code} className="flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-[12px] bg-[#263553]/[0.07] hover:bg-[#263553]/15 disabled:opacity-40"><Icon className="size-[18px]" aria-hidden="true" />{name}</button>
      ))}
    </div>
  );
}
export function LosePanel({ result: r, note, onFix, onFresh, onHint, onMap, share }: { result: Result; note: string; onFix: () => void; onFresh: () => void; onHint: () => void; onMap: () => void; share: Share }) {
  const chaos = r.task.mode === "chaos";
  const [open, setOpen] = useState(false);
  return (
    <section aria-label="결과" className={cn(PAPER, "w-full max-w-[420px] px-3 pb-3 pt-2 text-center motion-safe:animate-[ink-rise_.22s_ease-out]")}>
      {chaos ? (
        <>
          <h2 className="text-[26px] font-black leading-tight tabular-nums">{Math.floor(r.seconds)}초를 버텼어요{r.better && <span className="ml-2 align-middle text-sm text-[#C22B45]">새 기록</span>}</h2>
          <p className="text-sm font-semibold text-[#4E5974]">{r.why} · {r.strokes}획{r.coins > 0 && ` · 방울 +${r.coins}`}</p>
        </>
      ) : <h2 className="text-lg font-black leading-snug">{r.why}</h2>}
      <div className="mt-1.5 flex gap-2">
        <Dot label="그림 지도" onClick={onMap}><MapIcon /></Dot>
        {chaos ? <Dot label="자랑하기" active={open} onClick={() => setOpen(!open)}><Link2 aria-hidden="true" /></Dot> : <Push onClick={onHint} className="px-3">힌트</Push>}
        {!chaos && r.strokes > 0 && <Push onClick={onFresh} className="px-3">새 종이</Push>}
        <Push tone="blue" autoFocus onClick={onFix} className="min-w-0 flex-1"><Pencil aria-hidden="true" />{chaos ? "한 번 더" : r.strokes ? "고쳐 그리기" : "그려 보기"}</Push>
      </div>
      {open && <ShareRow share={share} code={false} />}
      {note && <p role="status" className="mt-1.5 text-[13px] font-semibold text-[#4E5974]">{note}</p>}
    </section>
  );
}

// ── 만들기 ──
export function Palette({ made, tool, picked, wide, onTool, onGround, onFlip, onDelete, onReset }: { made: Made; tool: PartId; picked: number; wide: boolean; onTool: (id: PartId) => void; onGround: () => void; onFlip: () => void; onDelete: () => void; onReset: () => void }) {
  const part = made.parts[picked];
  return (
    <div className={cn(PAPER, "p-2", wide && "max-h-full overflow-y-auto")}>
      <div role="group" aria-label="놓을 것" className={cn("gap-1.5", wide ? "grid grid-cols-2" : "flex overflow-x-auto pb-1")}>
        {PARTS.map((p) => {
          const n = made.parts.filter((k) => k.id === p.id).length;
          return <button key={p.id} type="button" aria-pressed={tool === p.id} onClick={() => onTool(p.id)} className={cn("min-h-11 shrink-0 whitespace-nowrap rounded-[11px] px-2.5 text-sm font-bold tabular-nums", tool === p.id ? "bg-[#263553] text-white" : "bg-[#263553]/[0.08]")}>{p.name} <span className={cn("text-[12px]", tool === p.id ? "text-[#D5DCEF]" : "text-[#4E5974]")}>{n}/{p.most}</span></button>;
        })}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1.5 text-sm font-bold [&>button]:min-h-11 [&>button]:rounded-[11px] [&>button]:border-2 [&>button]:border-[#263553]/25 [&>button]:px-2.5">
        <button type="button" onClick={onGround}>땅: {GROUNDS[made.ground].name}</button>
        {part && (part.id === "rock" || part.id === "wind") && <button type="button" onClick={onFlip}>방향 {part.left ? "왼쪽" : "오른쪽"}</button>}
        {part && part.id !== "octo" && <button type="button" onClick={onDelete}>빼기</button>}
        <button type="button" onClick={onReset}>모두 빼기</button>
      </div>
    </div>
  );
}
