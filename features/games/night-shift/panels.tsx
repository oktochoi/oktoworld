"use client";

import { BookOpen, Home, Link2, RotateCcw } from "lucide-react";
import { label } from "@/engines/night/shift";
import { cn } from "@/lib/utils";
import { ENDINGS } from "./records";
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
                const of = subject(entry.id, entry.camera, entry.frame,shift.theme);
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
