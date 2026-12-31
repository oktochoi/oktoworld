"use client";

import { Check, Minus, ScanSearch, ShieldAlert, X } from "lucide-react";
import type { Bag } from "@/engines/airport/baggage";
import { COLOR_NAME, itemOf, type Color, type ItemId, type Thing } from "@/engines/airport/items";
import type { Passenger } from "@/engines/airport/people";
import { PLACES, targetsOf, type Rule, type Verdict } from "@/engines/airport/rules";
import { cn } from "@/lib/utils";

/** 물건의 작은 그림을 내어 주는 곳. 렌더러가 켜진 뒤에만 있다. */
export type Thumb = (id: ItemId, color?: Color | null) => string;
export const VERDICT: Record<Verdict | "open", { name: string; en: string; key: string; color: string; Icon: typeof Check }> = {
  pass: { name: "통과", en: "PASS", key: "1", color: "#22B980", Icon: Check },
  open: { name: "추가 검사", en: "INSPECT", key: "2", color: "#FFB547", Icon: ScanSearch },
  reject: { name: "거절", en: "REJECT", key: "3", color: "#FF7A78", Icon: X },
  special: { name: "특별 처리", en: "SPECIAL", key: "4", color: "#B79BFF", Icon: ShieldAlert },
};
const ACTION = { allow: { name: "예외", color: "#22B980", Icon: Check }, reject: { name: "거절", color: "#FF7A78", Icon: X }, special: { name: "특별", color: "#B79BFF", Icon: ShieldAlert } };

/** 창이 뜰 때 초점을 옮기되 페이지를 밀어 내리지 않는다. */
export const focusHere = (node: HTMLElement | null) => node?.focus({ preventScroll: true });
export function Panel({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-control bg-white p-2.5 shadow-[0_1px_0_#C9D6E3]", className)} {...props} />;
}
export function Button({ primary, danger, className, ...props }: { primary?: boolean; danger?: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-control px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45 [&>svg]:size-4 [&>svg]:shrink-0",
        primary ? "bg-[#326BEE] text-white shadow-[0_3px_0_#1D46AA] hover:bg-[#2459D6] active:translate-y-[2px] active:shadow-[0_1px_0_#1D46AA]" : danger ? "bg-[#FDE3E2] text-[#A02525] hover:bg-[#FBD2D0]" : "bg-[#DDE7F1] text-[#182D4A] hover:bg-[#CDDBE9]",
        className,
      )}
      {...props}
    />
  );
}
/** 규칙 한 줄. 가리키는 물건을 그림으로 함께 보인다. */
export function RuleRow({ rule, day, thumb, big }: { rule: Rule; day: number; thumb: Thumb | null; big?: boolean }) {
  const { item } = rule.target;
  const shown = item ? [item] : targetsOf(rule.target).slice(0, big ? 4 : 2).map((i) => i.id);
  const a = ACTION[rule.action];
  return (
    <li className={cn("flex items-center gap-2 rounded-[9px] bg-[#F1F6FA] py-1 pl-1 pr-2", big && "py-1.5")}>
      <span className="flex shrink-0 -space-x-3">
        {shown.map((id) => (
          // 화면에서 그린 그림이라 next/image를 거치지 않는다
          // eslint-disable-next-line @next/next/no-img-element
          <img key={id} src={thumb?.(id, rule.when.color)} alt="" className={cn("rounded-lg", big ? "size-12" : "size-9")} />
        ))}
      </span>
      <span className={cn("min-w-0 flex-1 font-semibold leading-snug text-[#182D4A] [word-break:keep-all]", big ? "text-[15px]" : "text-[13px]")}>
        {rule.text}
        {rule.since === day && <em className="ml-1 rounded bg-[#FFD460] px-1 text-[12px] font-bold not-italic text-[#182D4A]">새 규칙</em>}
      </span>
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full text-[#10223A] [&>svg]:size-3.5" style={{ background: a.color }} title={a.name}>
        <a.Icon aria-hidden="true" strokeWidth={3} />
        <span className="sr-only">{a.name}</span>
      </span>
    </li>
  );
}
export function Rules({ rules, day, thumb, big }: { rules: readonly Rule[]; day: number; thumb: Thumb | null; big?: boolean }) {
  return (
    <ul className="space-y-1" aria-label="오늘의 반입 규칙">
      {rules.map((r) => (
        <RuleRow key={r.id} rule={r} day={day} thumb={thumb} big={big} />
      ))}
    </ul>
  );
}
/** 가상의 탑승권. 막대는 승객 번호로 그린 무늬일 뿐 읽을 수 있는 값이 아니다. */
export function Ticket({ p }: { p: Passenger }) {
  const to = PLACES[p.to];
  const bars = Array.from({ length: 30 }, (_, i) => 1 + (((p.id + 3) * (i + 7) * 31) % 3));
  let x = 0;
  return (
    <div className="relative overflow-hidden rounded-control bg-white shadow-[0_1px_0_#C9D6E3]">
      <div className="flex items-center justify-between bg-[#326BEE] px-3 py-1 text-[12px] font-bold text-white">
        <span>OKTO AIR 탑승권</span>
        <span>{p.tags.includes("vip") ? "VIP" : p.tags.includes("star") ? "비공개" : p.tags.includes("group") ? "단체" : "일반"}</span>
      </div>
      <div className="px-3 pb-2 pt-1.5">
        <p className="flex items-center gap-1.5 text-[22px] font-black leading-none tracking-tight text-[#182D4A]">
          OKT <Minus className="size-4 text-[#8FA3BA]" aria-hidden="true" /> {to.code}
        </p>
        <dl className="mt-1.5 grid grid-cols-[1fr_1.15fr] gap-x-2 text-[12px] text-[#4C607C]">
          <div>
            <dt>승객</dt>
            <dd className="truncate text-[14px] font-bold text-[#182D4A]" data-name>{p.name}</dd>
          </div>
          <div>
            <dt>목적지</dt>
            <dd className="text-[14px] font-bold text-[#182D4A]">{to.name}</dd>
          </div>
        </dl>
      </div>
      <div className="flex items-end justify-between border-t border-dashed border-[#B9C9D9] px-3 py-1.5 text-[12px] text-[#4C607C]">
        <svg viewBox="0 0 92 16" className="h-4 w-[92px]" aria-hidden="true">
          {bars.map((w, i) => {
            const at = x;
            x += w + 1;
            return i % 2 ? null : <rect key={i} x={at} width={w} height={16} fill="#182D4A" />;
          })}
        </svg>
        좌석 {1 + ((p.id * 7) % 38)}{"ABCDEF"[p.id % 6]}
      </div>
    </div>
  );
}
export const nameOf = (t: Pick<Thing, "id" | "color" | "alive">) => `${t.alive ? "살아 있는 " : ""}${t.color && itemOf(t.id).colors.length > 1 ? `${COLOR_NAME[t.color]} ` : ""}${itemOf(t.id).name}`;
export const SIZE_NAME: Record<Bag["size"], string> = { S: "작은 가방", M: "보통 가방", L: "큰 가방" };

export function Meter({ label, value, tone = "#326BEE", mark, children }: { label: string; value: number; tone?: string; mark?: number; children?: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-[13px]">
        <span className="font-semibold text-[#3D5270]">{label}</span>
        <span className="font-bold tabular-nums text-[#182D4A]">{children}</span>
      </div>
      <div className="relative mt-0.5 h-2 overflow-hidden rounded-full bg-[#D6E1EC]">
        <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: tone }} />
        {mark !== undefined && <span className="absolute inset-y-0 w-0.5 bg-[#182D4A]" style={{ left: `${mark * 100}%` }} />}
      </div>
    </div>
  );
}
/** 낱장으로 띄우는 창. 초점을 안에 가둔다. */
export function Sheet({ title, onClose, wide, children, foot }: { title: string; onClose?: () => void; wide?: boolean; children: React.ReactNode; foot?: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0B1B30]/55 p-3">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={(node) => {
          if (node && !node.contains(document.activeElement)) node.focus({ preventScroll: true });
        }}
        onKeyDown={(e) => {
          if (e.key !== "Tab") return;
          const all = [...e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), input, select, a[href]")];
          if (!all.length) return;
          const at = document.activeElement;
          if (e.shiftKey && (at === all[0] || at === e.currentTarget)) {
            e.preventDefault();
            all[all.length - 1].focus();
          } else if (!e.shiftKey && at === all[all.length - 1]) {
            e.preventDefault();
            all[0].focus();
          }
        }}
        className={cn("flex max-h-full w-full flex-col overflow-hidden rounded-cover bg-[#F6F9FC] text-[#182D4A] shadow-2xl outline-none", wide ? "max-w-[720px]" : "max-w-[440px]")}
      >
        <header className="flex min-h-12 shrink-0 items-center justify-between gap-2 bg-[#182D4A] pl-4 pr-1 text-white">
          <h2 className="font-bold">{title}</h2>
          {onClose && (
            <button type="button" aria-label="닫기" onClick={onClose} className="flex size-11 items-center justify-center rounded-control hover:bg-white/10">
              <X className="size-5" aria-hidden="true" />
            </button>
          )}
        </header>
        <div tabIndex={0} className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">{children}</div>
        {foot && <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-[#D3DEE9] p-3">{foot}</footer>}
      </section>
    </div>
  );
}
