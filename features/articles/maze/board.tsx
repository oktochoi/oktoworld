"use client";

import { useEffect, useRef } from "react";
import { DIRECTIONS, NORTH, WEST, neighbor, type Maze } from "@/engines/maze/maze";
import { cn } from "@/lib/utils";

/** 글 안의 작은 미로. 밝은 바탕에 칸의 색과 숫자, 길을 그린다. */
export function Board({ maze, label, fill, text, path, lines = true, onCell, children, className }: { maze: Maze; label: string; fill: (cell: number) => string | null; text?: (cell: number) => string; path?: readonly number[]; /** 벽 대신 칸의 테두리만 얇게 긋는다. */ lines?: boolean; onCell?: (cell: number, first: boolean) => void; children?: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const held = useRef(-1);
  const paint = useRef(() => {});
  useEffect(() => {
    paint.current = () => {
      const canvas = ref.current;
      const c = canvas?.getContext("2d");
      if (!canvas || !c || !canvas.clientWidth) return;
      const ratio = Math.min(2, devicePixelRatio || 1);
      const w = Math.round(canvas.clientWidth * ratio);
      const h = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const s = (w - 6) / maze.width;
      const at = (cell: number) => [3 + ((cell % maze.width) + 0.5) * s, 3 + (Math.floor(cell / maze.width) + 0.5) * s] as const;
      c.clearRect(0, 0, w, h);
      c.fillStyle = "#FFFFFF";
      c.fillRect(3, 3, maze.width * s, maze.height * s);
      for (let cell = 0; cell < maze.open.length; cell++) {
        const color = fill(cell);
        if (!color) continue;
        const [x, y] = at(cell);
        c.fillStyle = color;
        c.fillRect(x - s / 2 - 0.4, y - s / 2 - 0.4, s + 0.8, s + 0.8);
      }
      c.lineCap = "round";
      c.beginPath();
      for (let cell = 0; cell < maze.open.length; cell++) {
        const [x, y] = [3 + (cell % maze.width) * s, 3 + Math.floor(cell / maze.width) * s];
        if (!lines || !(maze.open[cell] & NORTH)) {
          c.moveTo(x, y);
          c.lineTo(x + s, y);
        }
        if (!lines || !(maze.open[cell] & WEST)) {
          c.moveTo(x, y);
          c.lineTo(x, y + s);
        }
      }
      c.strokeStyle = lines ? "#151723" : "rgba(21,23,35,0.16)";
      c.lineWidth = lines ? Math.max(1.5 * ratio, s * 0.09) : ratio;
      c.stroke();
      c.strokeStyle = "#151723";
      c.lineWidth = Math.max(1.5 * ratio, lines ? s * 0.09 : 0);
      c.strokeRect(3, 3, maze.width * s, maze.height * s);
      if (path && path.length > 1) {
        c.lineJoin = "round";
        for (const [color, width] of [["#FFFFFF", s * 0.34], ["#151723", s * 0.16]] as const) {
          c.beginPath();
          path.forEach((cell) => c.lineTo(...at(cell)));
          c.strokeStyle = color;
          c.lineWidth = width;
          c.stroke();
        }
      }
      if (text) {
        c.fillStyle = "#151723";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.font = `600 ${Math.max(10 * ratio, s * 0.36)}px "Pretendard Variable", sans-serif`;
        for (let cell = 0; cell < maze.open.length; cell++) {
          const value = text(cell);
          if (value) c.fillText(value, ...at(cell));
        }
      }
      for (const [cell, color] of [[maze.start, "#D9FF72"], [maze.goal, "#FFB46B"]] as const) {
        const [x, y] = at(cell);
        c.beginPath();
        c.arc(x, y, s * 0.3, 0, Math.PI * 2);
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = "#151723";
        c.lineWidth = Math.max(1.5 * ratio, s * 0.07);
        c.stroke();
      }
    };
    paint.current();
  });
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => paint.current());
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  const find = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = Math.floor(((event.clientX - box.left) / box.width) * maze.width);
    const y = Math.floor(((event.clientY - box.top) / box.height) * maze.height);
    return x < 0 || y < 0 || x >= maze.width || y >= maze.height ? -1 : y * maze.width + x;
  };
  return (
    <div className={cn("relative", className)}>
      <canvas
        ref={ref}
        role="img"
        aria-label={label}
        style={{ aspectRatio: `${maze.width} / ${maze.height}` }}
        className={cn("block w-full rounded-control", onCell && "touch-none cursor-crosshair")}
        onPointerDown={
          onCell &&
          ((event) => {
            const cell = find(event);
            if (cell < 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            held.current = cell;
            onCell(cell, true);
          })
        }
        onPointerMove={
          onCell &&
          ((event) => {
            if (held.current < 0) return;
            const cell = find(event);
            if (cell < 0 || cell === held.current) return;
            held.current = cell;
            onCell(cell, false);
          })
        }
        onPointerUp={() => (held.current = -1)}
        onPointerCancel={() => (held.current = -1)}
      />
      {children}
    </div>
  );
}

/** 벽이 하나도 없는 격자에서 blocked 칸만 끊은 미로. */
export function field(width: number, height: number, blocked: (cell: number) => boolean, cost?: Uint8Array): Maze {
  const size = width * height;
  const maze: Maze = { width, height, open: new Uint8Array(size), cost: cost ?? new Uint8Array(size).fill(1), start: 0, goal: size - 1 };
  for (let cell = 0; cell < size; cell++) {
    if (blocked(cell)) continue;
    for (const direction of DIRECTIONS) {
      const other = neighbor(maze, cell, direction);
      if (other >= 0 && !blocked(other)) maze.open[cell] |= direction;
    }
  }
  return maze;
}
export const blend = (k: number, from: readonly number[], to: readonly number[]) => `rgb(${from.map((value, i) => Math.round(value + (to[i] - value) * k)).join()})`;
