"use client";

import { X } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils";

/** 어두운 화면에서 쓰는 조작 부품. 여러 게임이 함께 쓴다. */
export function IconButton({ label, active, className, children, ...props }: { label: string; active?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={active} className={cn("flex size-11 shrink-0 items-center justify-center rounded-control transition-colors hover:bg-white/10 disabled:opacity-35 [&>svg]:size-5", active && "bg-lime text-ink hover:bg-lime", className)} {...props}>
      {children}
    </button>
  );
}
export function TextButton({ primary, className, ...props }: { primary?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-control px-3.5 text-sm font-bold transition-colors disabled:opacity-40 [&>svg]:size-4 [&>svg]:shrink-0",
        primary ? "bg-lime text-ink hover:bg-white" : "bg-white/10 hover:bg-white/20",
        className,
      )}
      {...props}
    />
  );
}
export function Segments<T extends string | number>({ label, options, value, onChange, hideLabel, disabled }: { label: string; options: readonly { id: T; label: string }[]; value: T; onChange: (value: T) => void; hideLabel?: boolean; disabled?: boolean }) {
  return (
    <div role="group" aria-label={label}>
      {!hideLabel && <p className="mb-1 text-[13px] text-[#B9C1D9]">{label}</p>}
      <div className="flex rounded-control bg-white/[0.08] p-0.5">
        {options.map((option) => (
          <button key={option.id} type="button" aria-pressed={option.id === value} disabled={disabled} onClick={() => onChange(option.id)} className={cn("min-h-10 flex-1 whitespace-nowrap rounded-[10px] px-2.5 text-[13px] font-semibold disabled:opacity-40", option.id === value ? "bg-[#E9EDF9] text-ink" : "text-[#C7CEE3] hover:text-white")}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Range({ label, value, min, max, step = 1, text, onChange }: { label: string; value: number; min: number; max: number; step?: number; text: string; onChange: (value: number) => void }) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-[13px]">
        <label htmlFor={id} className="text-[#B9C1D9]">
          {label}
        </label>
        <span className="font-semibold tabular-nums">{text}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={text} onChange={(event) => onChange(Number(event.target.value))} className="block h-7 w-full accent-[#D9FF72]" />
    </div>
  );
}
export function PanelHead({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between pb-1">
      <h2 className="font-bold">{title}</h2>
      <IconButton label="닫기" onClick={onClose} className="-mr-2">
        <X aria-hidden="true" />
      </IconButton>
    </div>
  );
}
