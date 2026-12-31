"use client";

import { useRef } from "react";
import type { P } from "@/engines/ink/geometry";
import { cn } from "@/lib/utils";
import { U } from "./parts";

/** 손가락이나 마우스로 선을 긋는 칸. 눌린 동안 들어온 점을 그대로 돌려준다. */
export function Pad({ h, label, onDraw, onStart, children, className }: { h: number; label: string; onDraw: (points: P[]) => void; onStart?: () => void; children: React.ReactNode; className?: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const line = useRef<P[]>([]);
  const at = (e: { clientX: number; clientY: number }): P => {
    const r = svg.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 10, h - ((e.clientY - r.top) / r.height) * h];
  };
  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${10 * U} ${h * U}`}
      role="img"
      aria-label={label}
      className={cn("block w-full cursor-crosshair touch-none select-none rounded-control bg-paper", className)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        onStart?.();
        line.current = [at(e)];
        onDraw(line.current.slice());
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
        for (const one of all.length ? all : [e.nativeEvent]) line.current.push(at(one));
        onDraw(line.current.slice());
      }}
    >
      {children}
    </svg>
  );
}
export function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={cn("min-h-10 rounded-control px-3 text-[15px] font-semibold", value === id ? "bg-ink text-paper" : "bg-paper hover:bg-white")}>
          {name}
        </button>
      ))}
    </div>
  );
}
