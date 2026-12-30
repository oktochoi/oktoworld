"use client";

import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { EAST, NORTH, SOUTH, WEST, type Direction } from "@/engines/maze/maze";
import { cn } from "@/lib/utils";
import { drawCharacter } from "./draw/characters";
import type { Look, Rgb } from "./palette";

/** 어두운 전자 회로판의 조작 부품. */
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

/** 상대의 얼굴. 게임 속 캐릭터와 같은 그림이다. */
export function Portrait({ look, color, className, happy }: { look: Look; color: Rgb; className?: string; happy?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const size = 96;
    canvas.width = canvas.height = size;
    drawCharacter(context, look, color, { x: size / 2, y: size / 2, r: size * 0.27, heading: 0.3, speed: 0, stride: 0, time: 1, mood: happy ? "happy" : undefined });
  }, [look, color, happy]);
  return <canvas ref={ref} aria-hidden="true" className={cn("size-10 shrink-0", className)} />;
}

const PAD: { direction: Direction; label: string; Icon: typeof ChevronUp; at: string }[] = [
  { direction: NORTH, label: "위로", Icon: ChevronUp, at: "col-start-2 row-start-1" },
  { direction: WEST, label: "왼쪽으로", Icon: ChevronLeft, at: "col-start-1 row-start-2" },
  { direction: EAST, label: "오른쪽으로", Icon: ChevronRight, at: "col-start-3 row-start-2" },
  { direction: SOUTH, label: "아래로", Icon: ChevronDown, at: "col-start-2 row-start-3" },
];
/** 터치 방향키. 손가락을 떼지 않고 옆 단추로 미끄러뜨려도 이어진다. */
export function Pad({ onPress, onRelease }: { onPress: (direction: Direction) => void; onRelease: (direction: Direction) => void }) {
  const held = useRef<Direction | 0>(0);
  const hold = (next: Direction | 0) => {
    if (next === held.current) return;
    if (held.current) onRelease(held.current);
    if (next) onPress(next);
    held.current = next;
  };
  const under = (event: React.PointerEvent) => {
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-direction]");
    return hit ? (Number(hit.dataset.direction) as Direction) : held.current;
  };
  return (
    <div
      className="grid touch-none select-none grid-cols-3 grid-rows-3 gap-1"
      onPointerDown={(event) => {
        event.preventDefault();
        (event.target as HTMLElement).releasePointerCapture?.(event.pointerId);
        hold(under(event));
      }}
      onPointerMove={(event) => {
        if (held.current) hold(under(event));
      }}
      onPointerUp={() => hold(0)}
      onPointerCancel={() => hold(0)}
      onPointerLeave={() => hold(0)}
      onContextMenu={(event) => event.preventDefault()}
    >
      {PAD.map(({ direction, label, Icon, at }) => (
        <button key={direction} type="button" aria-label={label} data-direction={direction} className={cn("flex size-[54px] items-center justify-center rounded-[16px] border border-white/20 bg-[#141B30]/90 active:bg-lime active:text-ink", at)}>
          <Icon aria-hidden="true" className="pointer-events-none size-7" />
        </button>
      ))}
    </div>
  );
}
