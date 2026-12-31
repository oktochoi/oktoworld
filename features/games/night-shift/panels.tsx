"use client";

import { ArrowLeft, BookOpen, Flag, Home, Link2, RotateCcw } from "lucide-react";
import { useState } from "react";
import { CAMERAS, CODEX, KINDS, BY_ID } from "@/engines/night/anomalies";
import { BREACH, CUT, LOCK } from "@/engines/night/levels";
import { label } from "@/engines/night/shift";
import { cn } from "@/lib/utils";
import { ENDINGS, ENDING_IDS, type Saved } from "./records";
import type { Result } from "./session";
import { useCard } from "../card-button";
import { nightCard } from "./card";
import { Still, subject } from "./still";

export function Button({ primary, danger, className, ...props }: { primary?: boolean; danger?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 text-sm font-bold transition-colors disabled:opacity-40 [&>svg]:size-4 [&>svg]:shrink-0",
        primary ? "bg-[#85E6BA] text-[#07110D] hover:bg-[#B4F5D8]" : danger ? "bg-[#D94A4A] text-white hover:bg-[#EA6A63]" : "bg-[#1C2429] text-[#DCE6E0] hover:bg-[#2A353B]",
        className,
      )}
      {...props}
    />
  );
}

export const MANUAL = [
  { id: "watch", title: "본다", text: "카메라를 돌려 보며 평소 모습을 외운다. 처음 30초는 아무 일도 없다." },
  { id: "report", title: "신고한다", text: "달라진 것이 있으면 그 화면에서 종류를 골라 신고한다. 틀린 신고가 이어지면 회선이 잠시 막힌다." },
  { id: "limit", title: "쌓아 두지 않는다", text: "이상현상이 한도까지 쌓이면 경보가 울린다. 경보가 끝나기 전에 하나라도 줄인다." },
  { id: "door", title: "두드리면 잠근다", text: `누가 경비실 문을 두드리면 신고로는 막지 못한다. ${BREACH}초 안에 문을 잠근다. 한 번 잠그면 ${LOCK.wait}초 뒤에 다시 잠글 수 있다.` },
  { id: "nine", title: "CAM 09는 없다", text: "카메라는 여덟 대뿐이다. CAM 09가 목록에 보이면 들여다보지 말고 회선을 끊는다." },
  { id: "same", title: "모든 화면에 같은 것", text: `같은 물건이 모든 카메라에 보이면 신고하지 말고 회선을 끊는다. 회선은 ${CUT.wait}초에 한 번 끊을 수 있다.` },
  { id: "six", title: "지침은 여섯 줄이다", text: "일곱 번째 줄이 보이면 따르지 말고 그 줄을 신고한다." },
] as const;
const EXTRA = { id: "extra", title: "여섯 시가 되면 문을 연다", text: "밖에 서 있는 사람도 오늘 근무자다. 들여보내고 자리를 바꿔 준다." };

export function Manual({ changed, playing, onFlag, onClose }: { changed: boolean; playing: boolean; onFlag: (line: "extra" | "other") => void; onClose: () => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  // "여섯 줄"은 번호가 붙은 줄만 센다. 마지막 안내는 번호 없이 적는다.
  const lines = changed ? [...MANUAL.slice(0, 6), EXTRA] : MANUAL.slice(0, 6);
  return (
    <div role="dialog" aria-label="업무 지침서" className="absolute inset-0 z-30 flex items-start justify-center overflow-y-auto bg-[#050709]/85 p-3 sm:p-5">
      <section className="w-full max-w-[560px] bg-[#D8D3C2] px-5 pb-5 pt-4 text-[#1B1D1C] shadow-[0_20px_60px_rgba(0,0,0,0.7)] sm:px-7">
        <div className="flex items-start justify-between border-b-2 border-[#1B1D1C] pb-2">
          <div>
            <h2 className="text-lg font-extrabold">야간 근무 지침서</h2>
            <p className="text-[13px] font-semibold text-[#4B4F4B]">해무연구소 시설관리실</p>
          </div>
          <button type="button" onClick={onClose} className="-mr-2 min-h-11 px-2 text-sm font-bold underline underline-offset-4">
            덮기
          </button>
        </div>
        <ol className="mt-1">
          {lines.map((line, i) => (
            <li key={line.id}>
              <button type="button" disabled={!playing} aria-pressed={picked === line.id} onClick={() => setPicked(picked === line.id ? null : line.id)} className={cn("flex w-full gap-3 border-b border-[#1B1D1C]/20 px-1 py-2 text-left", picked === line.id && "bg-[#E9B9A8]", line.id === "extra" && "text-[#6E120C]")}>
                <span className="w-4 shrink-0 font-extrabold tabular-nums">{i + 1}</span>
                <span>
                  <span className="block font-bold">{line.title}</span>
                  <span className="block text-sm leading-relaxed text-[#3A3E3A]">{line.text}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        <p className="mt-2.5 text-sm leading-relaxed text-[#3A3E3A]">
          <b>{MANUAL[6].title}.</b> {MANUAL[6].text}
        </p>
        {playing && (
          <button type="button" disabled={!picked} onClick={() => { onFlag(picked === "extra" ? "extra" : "other"); setPicked(null); }} className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 bg-[#1B1D1C] text-sm font-bold text-[#F0ECDD] disabled:bg-[#1B1D1C]/40">
            <Flag aria-hidden="true" className="size-4" /> {picked ? "고른 줄이 이상하다고 신고" : "이상한 줄이 있으면 눌러서 고르기"}
          </button>
        )}
      </section>
    </div>
  );
}

const minutes = (s: number) => `${Math.floor(s / 60)}분 ${Math.round(s % 60)}초`;

export function ReportSheet({ result, target, onRetry, onCodex, onShare, onMenu }: { result: Result; target: number; onRetry: () => void; onCodex: () => void; onShare: () => void; onMenu: () => void }) {
  const { shift, report } = result;
  const card = useCard("night-shift", () => nightCard(result));
  const ending = ENDINGS[shift.ending ?? "normal"];
  const missed = shift.history.filter((h) => h.outcome === "missed");
  const bad = shift.ending === "handover" || shift.ending === "visitor" || shift.ending === "worker";
  const rows: [string, string][] = [
    ["근무 시간", minutes(report.elapsed)],
    ["막아 낸 이상현상", `${report.found}건`],
    ["놓친 이상현상", `${report.missed}건`],
    ["틀린 신고", `${report.wrong}건`],
    ["신고 정확도", report.accuracy === null ? "신고 없음" : `${Math.round(report.accuracy * 100)}%`],
    ["새로 찾은 것", `${result.fresh.length}가지`],
  ];
  return (
    <div className="absolute inset-0 z-20 overflow-y-auto bg-[#050709] p-3 sm:p-5">
      <article aria-label="야간 근무 보고서" className="mx-auto w-full max-w-[860px]">
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-[#B8C7BE]/25 pb-3">
          <div className="max-w-[560px]">
            <p className="text-[13px] font-semibold text-[#8FA197]">야간 근무 보고서</p>
            <h2 className={cn("text-[30px] font-black leading-tight", bad ? "text-[#FF8A80]" : "text-[#F0F6F2]")}>{ending.name}</h2>
            <p className="mt-1 text-[15px] leading-relaxed text-[#B8C7BE]">{ending.text}</p>
          </div>
          <div className="text-right">
            <p className="text-[34px] font-black leading-none tabular-nums text-[#F0F6F2]">
              {report.score.toLocaleString("ko-KR")}
              <span className="ml-1 text-base">점</span>
            </p>
            <p className="mt-1 text-sm font-bold text-[#85E6BA]">
              평가 {report.grade}
              {target > 0 ? (report.score > target ? `, 받은 도전 ${target.toLocaleString("ko-KR")}점을 넘었어요` : `, 받은 도전까지 ${(target - report.score).toLocaleString("ko-KR")}점`) : result.newBest && report.score > 0 ? ", 최고 기록" : result.before ? `, 최고 ${result.before.score.toLocaleString("ko-KR")}점` : ""}
            </p>
          </div>
        </header>
        <dl className="mt-2 grid grid-cols-1 gap-x-8 sm:grid-cols-2">
          {rows.map(([name, value]) => (
            <div key={name} className="flex justify-between border-b border-[#B8C7BE]/10 py-1.5 text-sm">
              <dt className="text-[#9FB0A6]">{name}</dt>
              <dd className="font-bold tabular-nums text-[#E6EEE9]">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:flex">
          <Button primary onClick={onRetry} className="col-span-2 sm:px-6">
            <RotateCcw aria-hidden="true" /> 다시 근무하기
          </Button>
          <Button disabled={card.busy} onClick={card.send}>{card.label}</Button>
          <Button onClick={onShare}>
            <Link2 aria-hidden="true" /> 같은 밤 보내기
          </Button>
          <Button onClick={onCodex}>
            <BookOpen aria-hidden="true" /> 도감
          </Button>
          <Button onClick={onMenu}>
            <Home aria-hidden="true" /> 처음으로
          </Button>
        </div>
        {missed.length > 0 && (
          <section className="mt-6">
            <h3 className="text-base font-extrabold text-[#F0F6F2]">놓친 것</h3>
            <p className="text-[13px] text-[#9FB0A6]">왼쪽이 평소, 오른쪽이 그때의 모습이에요. 달라진 곳에 표시를 해 두었어요.</p>
            <ul className="mt-2 space-y-4">
              {missed.map((entry, i) => {
                const of = subject(entry.id, entry.camera, entry.frame);
                return (
                  <li key={`${entry.id}${i}`}>
                    <div className="grid grid-cols-2 gap-1">
                      <Still of={of} normal />
                      <Still of={of} mark />
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-[#E6EEE9]">
                      {entry.id.startsWith("special/") ? "" : `${label(entry.camera)} `}
                      {of.name}
                      {!entry.seen && <span className="ml-2 font-semibold text-[#E6AD59]">이 화면을 한 번도 보지 않았어요</span>}
                    </p>
                    <p className="text-sm text-[#9FB0A6]">{of.note}</p>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </article>
    </div>
  );
}

const GROUPS = [...(Object.keys(CAMERAS) as (keyof typeof CAMERAS)[]).filter((id) => id !== "unknown"), "any", "special"] as const;
export function Codex({ saved, onClose }: { saved: Saved; onClose: () => void }) {
  const [group, setGroup] = useState<(typeof GROUPS)[number]>("lobby");
  const have = new Set(saved.codex);
  const list = CODEX.filter((id) => id.startsWith(`${group}/`));
  const title = (id: (typeof GROUPS)[number]) => (id === "any" ? "모든 화면" : id === "special" ? "지침 밖" : CAMERAS[id].name);
  return (
    <div role="dialog" aria-label="이상현상 도감" className="absolute inset-0 z-30 overflow-y-auto bg-[#050709] p-3 sm:p-5">
      <div className="mx-auto max-w-[980px]">
        <div className="flex items-center gap-2">
          <Button onClick={onClose} aria-label="도감 닫기" className="px-2.5">
            <ArrowLeft aria-hidden="true" />
          </Button>
          <h2 className="text-lg font-extrabold text-[#F0F6F2]">이상현상 도감</h2>
          <p className="ml-auto text-sm font-bold tabular-nums text-[#85E6BA]">
            {have.size} / {CODEX.length}
          </p>
        </div>
        <div role="group" aria-label="장소" className="mt-3 flex flex-wrap gap-1">
          {GROUPS.map((id) => {
            const all = CODEX.filter((x) => x.startsWith(`${id}/`));
            return (
              <button key={id} type="button" aria-pressed={group === id} onClick={() => setGroup(id)} className={cn("min-h-10 rounded-[9px] px-3 text-[13px] font-bold tabular-nums", group === id ? "bg-[#B8C7BE] text-[#07110D]" : "bg-[#141B1F] text-[#B8C7BE] hover:bg-[#222C31]")}>
                {title(id)} {all.filter((x) => have.has(x)).length}/{all.length}
              </button>
            );
          })}
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-x-2.5 gap-y-4 sm:grid-cols-3 lg:grid-cols-4">
          {list.map((id) => {
            const of = subject(id);
            const found = have.has(id);
            const kind = BY_ID.get(id)?.category;
            return (
              <li key={id}>
                <Still of={of} zoom normal={!found} className={found ? "" : "opacity-60 blur-[3px] brightness-[.35] grayscale"} />
                <p className={cn("mt-1.5 text-sm font-bold", found ? "text-[#E6EEE9]" : "text-[#8FA197]")}>{found ? of.name : "아직 못 찾음"}</p>
                <p className="text-[13px] leading-snug text-[#8FA197]">{found ? of.note : kind ? KINDS[kind].name : "지침서를 읽어 보세요"}</p>
              </li>
            );
          })}
        </ul>
        <h3 className="mt-7 text-base font-extrabold text-[#F0F6F2]">결말</h3>
        <ul className="mt-1 grid gap-x-8 sm:grid-cols-2">
          {ENDING_IDS.map((id) => (
            <li key={id} className="flex justify-between gap-4 border-b border-[#B8C7BE]/10 py-2 text-sm">
              <span className={cn("shrink-0 font-bold", saved.endings.includes(id) ? "text-[#85E6BA]" : "text-[#8FA197]")}>{saved.endings.includes(id) ? ENDINGS[id].name : "???"}</span>
              <span className="text-right text-[#9FB0A6]">{ENDINGS[id].hint}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
