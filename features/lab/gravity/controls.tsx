"use client";

import { X } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils";

/** 우주 위에 떠 있는 판. */
export const PANEL = "rounded-cover border border-white/10 bg-[#10141F]/90 text-[#F2F5FF] shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-md";

export function IconButton({
  label,
  active,
  className,
  children,
  ...props
}: { label: string; active?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-control text-[#DCE3FA] transition-colors hover:bg-white/10 disabled:opacity-35 disabled:hover:bg-transparent [&>svg]:size-5",
        active && "bg-[#8AA8FF]/20 text-[#A9BFFF]",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function TextButton({
  primary,
  className,
  ...props
}: { primary?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-11 items-center justify-center gap-1.5 rounded-control px-3.5 text-sm font-semibold transition-colors disabled:opacity-40 [&>svg]:size-4",
        primary ? "bg-[#8AA8FF] text-[#0B1020] hover:bg-[#A9BFFF]" : "bg-white/10 hover:bg-white/15",
        className,
      )}
      {...props}
    />
  );
}

/** 질량처럼 몇십 배씩 차이 나는 값은 로그 눈금으로 움직인다. */
export function Range({
  label,
  value,
  min,
  max,
  log,
  text,
  ends,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  log?: boolean;
  text?: string;
  ends?: [string, string];
  onChange: (value: number) => void;
}) {
  const id = useId();
  const to = (v: number) => (log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min));
  const from = (t: number) => (log ? min * (max / min) ** t : min + (max - min) * t);
  return (
    <div>
      <div className="flex items-baseline justify-between text-[13px]">
        <label htmlFor={id} className="text-[#AEB9DB]">
          {label}
        </label>
        {text && <span className="font-semibold tabular-nums">{text}</span>}
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={1}
        step={0.005}
        value={Math.min(1, Math.max(0, to(value)))}
        aria-valuetext={text}
        onChange={(event) => onChange(from(Number(event.target.value)))}
        className="h-7 w-full accent-[#8AA8FF]"
      />
      {ends && (
        <div className="-mt-1 flex justify-between text-xs text-[#AEB9DB]" aria-hidden="true">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      )}
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm">
      {label}
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative h-6 w-10 shrink-0 rounded-full bg-white/20 transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-[#8AA8FF] peer-checked:after:translate-x-4 peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-lime"
      />
    </label>
  );
}

export function PanelHead({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between pl-4 pr-1.5 pt-1.5">
      <h2 className="font-bold">{title}</h2>
      <IconButton label="닫기" onClick={onClose}>
        <X aria-hidden="true" />
      </IconButton>
    </div>
  );
}
