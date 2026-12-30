"use client";

import { X } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils";

/** 밝은 연구실의 조작 부품. GRAVITY의 어두운 부품과 모양은 같고 색만 다르다. */
export function IconButton({ label, active, className, children, ...props }: { label: string; active?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-control transition-colors hover:bg-[#171923]/[0.07] disabled:opacity-35 disabled:hover:bg-transparent [&>svg]:size-5",
        active && "bg-blue text-white hover:bg-blue",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function TextButton({ primary, className, ...props }: { primary?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-control px-3 text-sm font-semibold transition-colors disabled:opacity-40 [&>svg]:size-4 [&>svg]:shrink-0",
        primary ? "bg-blue text-white hover:bg-[#1F39C4]" : "bg-[#171923]/[0.06] hover:bg-[#171923]/[0.11]",
        className,
      )}
      {...props}
    />
  );
}

export function Range({ label, value, min, max, step = 0.01, text, onChange, disabled }: { label: string; value: number; min: number; max: number; step?: number; text: string; onChange: (value: number) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className={cn(disabled && "opacity-45")}>
      <div className="flex items-baseline justify-between gap-2 text-[13px]">
        <label htmlFor={id}>{label}</label>
        <span className="font-semibold tabular-nums">{text}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={text}
        onChange={(event) => onChange(Number(event.target.value))}
        className="block h-7 w-full accent-blue"
      />
    </div>
  );
}

/** 몇 가지 중 하나. 좁은 판에서는 줄을 바꾼다. */
export function Segments<T extends string | number>({ label, options, value, onChange, hideLabel }: { label: string; options: readonly { id: T; label: string }[]; value: T; onChange: (value: T) => void; hideLabel?: boolean }) {
  return (
    <div role="group" aria-label={label}>
      {!hideLabel && <p className="mb-1 text-[13px]">{label}</p>}
      <div className="flex rounded-control bg-[#171923]/[0.06] p-0.5">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={option.id === value}
            onClick={() => onChange(option.id)}
            className={cn("min-h-10 flex-1 whitespace-nowrap rounded-[10px] px-2 text-[13px] font-semibold", option.id === value ? "bg-white shadow-[0_1px_3px_rgba(23,25,35,0.22)]" : "text-[#4A4E5C] hover:text-ink")}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center justify-between gap-3 text-[13px]">
      {label}
      <input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className="relative h-6 w-10 shrink-0 rounded-full bg-[#171923]/25 transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-blue peer-checked:after:translate-x-4 peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue"
      />
    </label>
  );
}

export function PanelHead({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="sticky top-0 z-10 flex items-center justify-between bg-white pl-4 pr-1.5 pt-1.5">
      <h2 className="font-bold">{title}</h2>
      <IconButton label="닫기" onClick={onClose}>
        <X aria-hidden="true" />
      </IconButton>
    </div>
  );
}
