"use client";

import { ChevronLeft, Download, Film, Gem, Home, Infinity as Endless, Landmark, Link2, Lock, Map as MapIcon, Play, RotateCcw, Settings2, SkipForward, Star, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { Perk } from "@/engines/heist/endless";
import { EXTRA, LEVELS } from "@/engines/heist/levels";
import { cn } from "@/lib/utils";
import { PanelHead, Range, Segments, TextButton } from "../controls";
import { MixRanges } from "../voice";
import { allStars, count, MARKS, opened, RELICS, STAGES, verdict, type Dare, type Saved, type Settings } from "./records";
import type { Result, Run, Trouble } from "./session";

const GOLD = "!bg-[#F3C66A] !text-[#1A1530] hover:!bg-[#FFE0A0]";
export const PLATE = "border border-[#F3C66A]/30 bg-[#10182B]/95 shadow-[0_18px_60px_#050812aa]";
export const seconds = (s: number) => (s < 60 ? `${s.toFixed(1)}초` : `${Math.floor(s / 60)}분 ${Math.floor(s % 60)}초`);

export function Stars({ bits, size = 18, labels }: { bits: number; size?: number; labels?: readonly string[] }) {
  return (
    <span className="flex gap-1" role="img" aria-label={`별 ${count(bits)}개`}>
      {[1, 2, 4].map((b, i) => (
        <span key={b} title={labels?.[i]}>
          <Star style={{ width: size, height: size }} strokeWidth={1.6} className={bits & b ? "fill-[#F3C66A] text-[#F3C66A]" : "text-white/30"} aria-hidden="true" />
        </span>
      ))}
    </span>
  );
}

/** 글자의 획 사이로 초침이 지나는 제목. */
function Logo() {
  return (
    <div aria-hidden="true" className="leading-none">
      <p className="flex items-end gap-1 text-[clamp(46px,8.6vw,92px)] font-black tracking-[-0.055em] text-[#F5F0E6] [text-shadow:0_4px_0_#56458B,0_14px_40px_#050812]">
        T
        <svg viewBox="0 0 60 100" className="mb-[0.1em] h-[0.74em] w-auto overflow-visible">
          <circle cx="30" cy="50" r="27" fill="#182745" stroke="#F3C66A" strokeWidth="8" />
          <rect x="22" y="6" width="16" height="12" rx="3" fill="#F3C66A" />
          <path className="origin-[30px_50px] motion-safe:animate-[thief-back_9s_linear_infinite]" d="M30 50V31" stroke="#61F5E3" strokeWidth="6" strokeLinecap="round" />
          <path className="origin-[30px_50px] motion-safe:animate-[thief-back_54s_linear_infinite]" d="M30 50h12" stroke="#F5F0E6" strokeWidth="6" strokeLinecap="round" />
        </svg>
        ME
      </p>
      <p className="mt-[-0.12em] text-[clamp(46px,8.6vw,92px)] font-black tracking-[-0.055em] text-[#F3C66A] [text-shadow:0_4px_0_#7A4B2C,0_14px_40px_#050812]">THIEF</p>
    </div>
  );
}

export type Page = "home" | "stages" | "gallery";
export function Menu({ saved, page, setPage, onStart, onEndless, onOptions, portrait, dare, onDare }: { dare: Dare | null; onDare: (d: Dare) => void; saved: Saved; page: Page; setPage: (p: Page) => void; onStart: (id: string) => void; onEndless: () => void; onOptions: () => void; portrait: (id: string) => string }) {
  const fresh = saved.plays === 0 && saved.last === "01";
  const name = [...LEVELS, EXTRA].find((l) => l.id === saved.last)?.name;
  if (page === "stages") return <Stages saved={saved} onStart={onStart} onBack={() => setPage("home")} />;
  if (page === "gallery") return <Gallery saved={saved} onBack={() => setPage("home")} portrait={portrait} />;
  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-end bg-[linear-gradient(90deg,#0B1226f2_0%,#0B1226b3_34%,transparent_64%)] p-5 max-sm:bg-[linear-gradient(0deg,#0B1226fa_0%,#0B1226cc_52%,transparent_88%)] sm:justify-center sm:p-9">
      <Logo />
      <p className="mt-3 text-[15px] font-medium text-[#CADCFF] sm:text-[17px]">과거의 나와 손발을 맞춰, 혼자서는 못 여는 문을 열어요.</p>
      <div className="mt-5 grid w-full max-w-[330px] grid-cols-2 gap-2">
        <TextButton primary className={cn(GOLD, "col-span-2 min-h-[52px] text-base")} onClick={() => onStart(saved.last)}>
          <Play aria-hidden="true" className="fill-current" /> {fresh ? "미술관에 들어가기" : `이어하기 · ${saved.last} ${name}`}
        </TextButton>
        {dare && <TextButton className="col-span-2 !bg-[#61F5E3] !text-[#10182B]" onClick={() => onDare(dare)}><Link2 aria-hidden="true" /> 받은 도전 열기 · {dare.stage ? `${dare.stage}층` : "끝없는 밤"}</TextButton>}
        <TextButton onClick={() => setPage("stages")}><MapIcon aria-hidden="true" /> 층 고르기</TextButton>
        <TextButton onClick={onEndless}><Endless aria-hidden="true" /> 끝없는 밤{saved.far > 0 && <span className="text-[#F3C66A]">{saved.far}</span>}</TextButton>
        <TextButton onClick={() => setPage("gallery")}><Landmark aria-hidden="true" /> 전시실 <span className="text-[#F3C66A]">{saved.relics.length}/8</span></TextButton>
        <TextButton onClick={onOptions}><Settings2 aria-hidden="true" /> 설정</TextButton>
      </div>
      {allStars(saved) >= 36 && <p className="mt-4 max-w-[330px] text-sm leading-relaxed text-[#F3C66A]">별 서른여섯 개. 이제 미술관에는 훔칠 것이 없어요. 새벽이 오자 도둑은 마지막으로 시간을 되감고, 처음 들어온 창문 앞에서 과거의 자신에게 손을 흔들었어요.</p>}
    </div>
  );
}
function Sheet({ title, note, onBack, children }: { title: string; note?: React.ReactNode; onBack: () => void; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-10 overflow-y-auto bg-[#0B1226]/85 p-3 sm:p-6">
      <div className="mx-auto max-w-[860px]">
        <div className="mb-3 flex items-center gap-1">
          <button type="button" aria-label="처음 화면으로" onClick={onBack} className="flex size-11 items-center justify-center rounded-control hover:bg-white/10"><ChevronLeft className="size-5" aria-hidden="true" /></button>
          <h2 className="text-lg font-bold">{title}</h2>
          {note && <p className="ml-auto text-sm text-[#CADCFF]">{note}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
function Stages({ saved, onStart, onBack }: { saved: Saved; onStart: (id: string) => void; onBack: () => void }) {
  return (
    <Sheet title="자정의 미술관" note={<span className="flex items-center gap-1 tabular-nums"><Star className="size-4 fill-[#F3C66A] text-[#F3C66A]" aria-hidden="true" />{allStars(saved)}/36</span>} onBack={onBack}>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
        {STAGES.map((id) => {
          const l = [...LEVELS, EXTRA].find((q) => q.id === id)!;
          const can = opened(saved, id);
          const best = saved.best[id];
          return (
            <li key={id}>
              <button type="button" disabled={!can} onClick={() => onStart(id)} className={cn("group flex h-full w-full flex-col rounded-[14px] border p-3 text-left transition-colors", can ? "border-[#F3C66A]/25 bg-[#182745]/90 hover:border-[#F3C66A] hover:bg-[#223560]" : "border-white/10 bg-[#10182B]/80 text-white/45")}>
                <MiniMap map={l.map} dim={!can} />
                <span className="mt-2 flex items-center justify-between text-[13px] tabular-nums text-[#CADCFF]">{id}{can ? <Stars bits={best?.stars ?? 0} size={13} /> : <Lock className="size-3.5" aria-label="잠김" />}</span>
                <span className="mt-0.5 text-[15px] font-bold leading-snug">{can || id !== "13" ? l.name : "유물 여덟 점을 모으면"}</span>
                {best && <span className="mt-0.5 text-[13px] tabular-nums text-[#CADCFF]">{seconds(best.time)}</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </Sheet>
  );
}
/** 층의 생김새를 비스듬한 마름모로 줄여 그린다. */
function MiniMap({ map, dim }: { map: readonly string[]; dim: boolean }) {
  const h = map.length;
  const w = map[0].length;
  const at = (x: number, y: number) => `${((x - y) * 6 + h * 6).toFixed(0)},${((x + y) * 3.46).toFixed(1)}`;
  const tiles = (test: (c: string) => boolean) => map.flatMap((row, y) => [...row].map((c, x) => (test(c) ? `M${at(x, y)}L${at(x + 1, y)}L${at(x + 1, y + 1)}L${at(x, y + 1)}Z` : ""))).join("");
  return (
    <svg viewBox={`0 0 ${(w + h) * 6} ${((w + h) * 3.46).toFixed(0)}`} aria-hidden="true" className={cn("h-[64px] w-full", dim && "opacity-40")}>
      <path d={tiles((c) => c !== "#" && c !== " " && c !== "~" && c !== ",")} fill="#8E94BC" />
      <path d={tiles((c) => c === ",")} fill="#B2405C" />
      <path d={tiles((c) => c === "~")} fill="#0C1230" />
      <path d={tiles((c) => c === "#")} fill="#3B4690" />
    </svg>
  );
}
function Gallery({ saved, onBack, portrait }: { saved: Saved; onBack: () => void; portrait: (id: string) => string }) {
  const [pictures, setPictures] = useState<Record<string, string>>({});
  useEffect(() => {
    setPictures(Object.fromEntries(saved.relics.map((r) => [r, portrait(r)])));
  }, [saved.relics, portrait]);
  return (
    <Sheet title="유물 전시실" note={`${saved.relics.length}/8`} onBack={onBack}>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Object.entries(RELICS).map(([id, r]) => {
          const have = saved.relics.includes(id);
          return (
            <li key={id} className={cn("flex flex-col items-center rounded-[14px] border p-3 text-center", have ? "border-[#F3C66A]/40 bg-[radial-gradient(circle_at_50%_30%,#3b3a78,#182745_70%)]" : "border-white/10 bg-[#10182B]/80")}>
              <span className="flex h-[100px] items-center justify-center">
                {have && pictures[id] ? <span aria-hidden="true" className="block size-[100px] bg-[length:1600px_100px] motion-safe:animate-[thief-turn_3.6s_steps(16)_infinite]" style={{ backgroundImage: `url(${pictures[id]})` }} /> : <Lock className="size-6 text-white/30" aria-hidden="true" />}
              </span>
              <b className="text-[15px]">{have ? r.name : "???"}</b>
              <span className="mt-0.5 text-[13px] leading-snug text-[#CADCFF]">{have ? r.note : `${r.from}층 어딘가`}</span>
            </li>
          );
        })}
      </ul>
      <h3 className="mb-2 mt-6 font-bold">업적 <span className="font-medium tabular-nums text-[#CADCFF]">{saved.marks.length}/{MARKS.length}</span></h3>
      <ul className="grid gap-x-5 gap-y-1 sm:grid-cols-2">
        {MARKS.map((m) => {
          const have = saved.marks.includes(m.id);
          return (
            <li key={m.id} className={cn("flex items-baseline gap-2 border-b border-white/10 py-2 text-[15px]", !have && "text-white/50")}>
              <Star className={cn("size-3.5 shrink-0 translate-y-0.5", have && "fill-[#F3C66A] text-[#F3C66A]")} aria-hidden="true" />
              <b className="shrink-0">{m.name}</b>
              <span className="text-[13px] text-[#CADCFF]">{m.note}</span>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

export function TroublePanel({ trouble, run, holding, onUndo, onCheck, onRestart, onMenu }: { trouble: Trouble; run: Run | null; holding: boolean; onUndo: () => void; onCheck: () => void; onRestart: () => void; onMenu: () => void }) {
  const can = trouble.reach >= 0.5;
  return (
    <div role="alertdialog" aria-label="붙잡혔어요" className={cn("absolute inset-x-0 top-[7%] max-sm:top-[13%] z-10 mx-auto flex w-[min(92%,420px)] flex-col items-center rounded-panel p-4 text-center transition-opacity", PLATE, holding && "pointer-events-none opacity-0")}>
      <p className="text-2xl font-black text-[#FF8493]">{trouble.cause === "guard" ? "경비에게 붙잡혔어요" : "빛에 닿았어요"}</p>
      <p className="mt-1 text-[15px] text-[#CADCFF]">{can ? "아직 되돌릴 수 있어요. 아래 줄을 끌어 돌아갈 때를 골라도 돼요" : "되감을 에너지가 남지 않았어요"}</p>
      <div className="mt-3 grid w-full grid-cols-2 gap-2">
        {can && <TextButton primary autoFocus className={cn(GOLD, "col-span-2")} onClick={onUndo}><Undo2 aria-hidden="true" /> 들키기 전으로 되감기</TextButton>}
        {trouble.check && <TextButton onClick={onCheck} className={cn(can || "col-span-2")}><SkipForward aria-hidden="true" className="-scale-x-100" /> 체크포인트</TextButton>}
        <TextButton onClick={onRestart} className={cn(!trouble.check && !can && "col-span-2")}><RotateCcw aria-hidden="true" /> 처음부터{run && ` (태엽 ${run.springs})`}</TextButton>
        {!trouble.check && can && <TextButton onClick={onMenu}><Home aria-hidden="true" /> 그만하기</TextButton>}
      </div>
    </div>
  );
}

export function ResultPanel({ r, run, recording, onNext, onPerks, onAgain, onReplay, onVideo, onImage, onShare, onMenu, note }: { r: Result; run: Run | null; recording: boolean; onNext: (id: string) => void; onPerks: () => void; onAgain: () => void; onReplay: () => void; onVideo: () => void; onImage: () => void; onShare: () => void; onMenu: () => void; note: string }) {
  const rows: [string, React.ReactNode][] = [
    ["빠져나온 시간", <>{seconds(r.time)}{r.better && r.best !== null && <span className="text-[#61F5E3]"> 새 기록</span>}</>],
    ["실제로 흐른 시간", seconds(r.real)],
    ["되감기", `${r.rewinds}번 · ${r.spent.toFixed(1)}초`],
    ["함께한 분신", `${r.most}명`],
  ];
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-end overflow-y-auto p-3 sm:p-7">
      <div className={cn("my-auto w-full max-w-[370px] rounded-panel p-4 sm:p-5", PLATE)} role="status">
        <p className="text-[13px] text-[#CADCFF]">{r.endless ? `끝없는 밤 · ${run?.depth}번째 방문` : `${r.stage}층`}</p>
        <h2 className="text-2xl font-black">{r.name}</h2>
        <div className="mt-2 flex items-center gap-3">
          <Stars bits={r.stars} size={30} labels={["끝냄", "들키지 않음", "시간 안"]} />
          <p className="text-[13px] leading-snug text-[#CADCFF]">{r.seen ? "들키지 않으면" : "들키지 않음"} · {seconds(r.par)} 안에{r.time <= r.par ? " 끝냄" : " 끝내면"}</p>
        </div>
        <p className="mt-3 border-l-2 border-[#61F5E3] pl-3 text-[15px] font-bold leading-snug">{verdict(r.most, r.rewinds, r.seen)}</p>
        <dl className="mt-3 divide-y divide-white/10 text-[15px]">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between py-1.5"><dt className="text-[#CADCFF]">{k}</dt><dd className="font-bold tabular-nums">{v}</dd></div>
          ))}
          {r.relic && <div className="flex justify-between py-1.5"><dt className="text-[#CADCFF]">유물</dt><dd className="font-bold text-[#F3C66A]">{RELICS[r.relic].name}</dd></div>}
        </dl>
        {r.fresh.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="새 업적">
            {r.fresh.map((f) => (
              <li key={f} className="flex items-center gap-1.5 rounded-lg bg-[#56458B]/60 px-2.5 py-1.5 text-[13px] font-bold"><Star className="size-3.5 fill-[#F3C66A] text-[#F3C66A]" aria-hidden="true" />{MARKS.find((m) => m.id === f)?.name}</li>
            ))}
          </ul>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          {r.endless ? (
            <TextButton primary className={cn(GOLD, "col-span-2")} onClick={onPerks}><Gem aria-hidden="true" /> 능력 고르기</TextButton>
          ) : r.next ? (
            <TextButton primary className={cn(GOLD, "col-span-2")} onClick={() => onNext(r.next!)}><Play aria-hidden="true" /> 다음 층</TextButton>
          ) : (
            <TextButton primary className={cn(GOLD, "col-span-2")} onClick={onMenu}><Home aria-hidden="true" /> 미술관 입구로</TextButton>
          )}
          <TextButton onClick={onReplay}><Film aria-hidden="true" /> 다시 보기</TextButton>
          <TextButton onClick={onVideo} disabled={recording}><Download aria-hidden="true" /> 영상 저장</TextButton>
          {!r.endless && <TextButton onClick={onAgain}><RotateCcw aria-hidden="true" /> 한 번 더</TextButton>}
          <TextButton onClick={onShare}><Link2 aria-hidden="true" /> 도전 보내기</TextButton>
          <TextButton onClick={onImage}><Download aria-hidden="true" /> 그림 저장</TextButton>
          {(r.endless || r.next) && <TextButton onClick={onMenu} ><Home aria-hidden="true" /> 그만하기</TextButton>}
        </div>
        <p role="status" className="mt-2 min-h-5 text-center text-[13px] text-[#61F5E3]">{note}</p>
      </div>
    </div>
  );
}

export function PerkPanel({ list, run, onTake }: { list: Perk[]; run: Run; onTake: (id: string | null) => void }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center overflow-y-auto bg-[#0B1226]/70 p-4">
      <p className="text-sm text-[#CADCFF]">{run.depth}번째 방문을 마쳤어요</p>
      <h2 className="mt-0.5 text-2xl font-black">가져갈 능력 하나</h2>
      <ul className="mt-4 grid w-full max-w-[640px] gap-2 sm:grid-cols-3">
        {list.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onTake(p.id)} className={cn("flex h-full w-full flex-col rounded-[14px] p-4 text-left transition-transform hover:!border-[#F3C66A] motion-safe:hover:-translate-y-1", PLATE)}>
              <span className="text-lg font-black text-[#F3C66A]">{p.name}</span>
              <span className="mt-1 text-[15px] leading-snug">{p.note}</span>
              {run.perks.includes(p.id) && <span className="mt-2 text-[13px] text-[#61F5E3]">지금 {run.perks.filter((q) => q === p.id).length}단계</span>}
            </button>
          </li>
        ))}
      </ul>
      {!list.length && <TextButton primary className={cn(GOLD, "mt-4")} onClick={() => onTake(null)}>다음 방문</TextButton>}
    </div>
  );
}

export function OptionsPanel({ touch, settings, change, onClose }: { touch: boolean; settings: Settings; change: (s: Partial<Settings>) => void; onClose: () => void }) {
  return (
    <div className={cn("absolute right-2 top-2 z-30 max-h-[calc(100%-16px)] w-[min(320px,calc(100%-16px))] space-y-3 overflow-y-auto rounded-panel p-4", PLATE)}>
      <PanelHead title="설정" onClose={onClose} />
      <Range label="전체 소리" value={settings.volume} min={0} max={1} step={0.05} text={`${Math.round(settings.volume * 100)}%`} onChange={(volume) => change({ volume })} />
      <MixRanges />
      <Range label="배경음악" value={settings.music} min={0} max={1} step={0.05} text={`${Math.round(settings.music * 100)}%`} onChange={(music) => change({ music })} />
      <Segments label="그림의 품질" value={settings.grade} options={[{ id: "auto", label: "자동" }, { id: "low", label: "낮음" }, { id: "medium", label: "보통" }, { id: "high", label: "높음" }]} onChange={(grade) => change({ grade })} />
      <Segments label="방향키가 따르는 쪽" value={settings.steer} options={[{ id: "screen", label: "화면" }, { id: "aisle", label: "비스듬한 통로" }]} onChange={(steer) => change({ steer })} />
      <Segments label="흔들림과 일그러짐" value={settings.calm ? 1 : 0} options={[{ id: 0, label: "모두" }, { id: 1, label: "줄이기" }]} onChange={(v) => change({ calm: v === 1 })} />
      {!touch && <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-white/10 pt-3 text-[13px] text-[#CADCFF]">
        {[["WASD", "걷기"], ["Shift", "살금살금"], ["Space", "대시"], ["E", "만지기"], ["R", "누르는 동안 되감기"], ["Q", "특수 능력"], ["Esc", "멈추기"]].map(([k, v]) => (
          <div key={k} className="contents"><dt className="font-bold text-white">{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>}
    </div>
  );
}
