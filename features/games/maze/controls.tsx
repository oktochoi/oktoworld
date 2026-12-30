"use client";

import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { useEffect, useRef } from "react";
import { EAST, NORTH, SOUTH, WEST, type Direction } from "@/engines/maze/maze";
import { cn } from "@/lib/utils";
import { drawCharacter } from "./draw/characters";
import type { Look, Rgb } from "./palette";

export { IconButton, PanelHead, Range, Segments, TextButton } from "../controls";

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
