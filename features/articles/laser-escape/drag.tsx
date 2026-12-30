"use client";

import { useRef } from "react";

export interface Grip {
  id: string;
  name: string;
  x: number;
  y: number;
  color: string;
}
/** 끌거나 화살표 키로 옮길 수 있는 점들을 그림 위에 얹는다. 좌표는 그림의 viewBox와 같다. */
export function Drag({ width, height, grips, label, onMove, children }: {
  width: number;
  height: number;
  grips: readonly Grip[];
  label: string;
  onMove: (id: string, x: number, y: number) => void;
  children: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const put = (id: string, x: number, y: number) => onMove(id, Math.min(width - 6, Math.max(6, x)), Math.min(height - 6, Math.max(6, y)));
  return (
    <div ref={box} className="relative w-full select-none overflow-hidden rounded-control bg-paper">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block w-full">
        {children}
      </svg>
      {grips.map((g) => (
        <button
          key={g.id}
          type="button"
          aria-label={`${g.name} 옮기기. 끌거나 화살표 키를 눌러요`}
          className="absolute flex size-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-full active:cursor-grabbing"
          style={{ left: `${(g.x / width) * 100}%`, top: `${(g.y / height) * 100}%` }}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            const r = box.current?.getBoundingClientRect();
            if (r && e.currentTarget.hasPointerCapture(e.pointerId)) put(g.id, ((e.clientX - r.left) / r.width) * width, ((e.clientY - r.top) / r.height) * height);
          }}
          onKeyDown={(e) => {
            const move = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key];
            if (!move) return;
            e.preventDefault();
            put(g.id, g.x + move[0], g.y + move[1]);
          }}
        >
          <span aria-hidden="true" className="size-5 rounded-full border-[3px] border-ink" style={{ background: g.color }} />
        </button>
      ))}
    </div>
  );
}
