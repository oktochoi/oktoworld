"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export const BLUE = "#2946E8";
export const ORANGE = "#D9622B";
export const INK = "#151723";

/** 화면 배율에 맞춘 2D 캔버스. 그리는 좌표는 가운데가 0이고 위가 +y다. */
export function Plot({
  label,
  reach,
  draw,
  className,
}: {
  label: string;
  /** 가운데에서 짧은 쪽 가장자리까지의 거리. */
  reach: number;
  draw: (context: CanvasRenderingContext2D, scale: number, size: { width: number; height: number }) => void;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  useEffect(() => {
    drawRef.current = draw;
    paint(ref.current, reach, draw);
  });
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => paint(canvas, reach, drawRef.current));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [reach]);
  return <canvas ref={ref} role="img" aria-label={label} className={cn("block h-64 w-full rounded-control bg-paper sm:h-80", className)} />;
}

function paint(
  canvas: HTMLCanvasElement | null,
  reach: number,
  draw: (context: CanvasRenderingContext2D, scale: number, size: { width: number; height: number }) => void,
) {
  const context = canvas?.getContext("2d");
  if (!canvas || !context) return;
  const ratio = Math.min(2, devicePixelRatio || 1);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const scale = Math.min(width, height) / 2 / reach;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.setTransform(ratio * scale, 0, 0, -ratio * scale, (width * ratio) / 2, (height * ratio) / 2);
  context.lineJoin = context.lineCap = "round";
  draw(context, scale, { width: width / scale, height: height / scale });
}

export function dot(context: CanvasRenderingContext2D, x: number, y: number, radius: number, fill: string) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = fill;
  context.fill();
}

export function trace(context: CanvasRenderingContext2D, points: readonly number[], stroke: string, width: number, dash: number[] = []) {
  context.beginPath();
  for (let i = 0; i < points.length; i += 2) {
    if (i) context.lineTo(points[i], points[i + 1]);
    else context.moveTo(points[i], points[i + 1]);
  }
  context.setLineDash(dash);
  context.strokeStyle = stroke;
  context.lineWidth = width;
  context.stroke();
  context.setLineDash([]);
}

/** 화면에 보이는 동안에만 매 프레임 부른다. */
export function useLoop(running: boolean, step: (dt: number) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const stepRef = useRef(step);
  useEffect(() => {
    stepRef.current = step;
  });
  useEffect(() => {
    const element = ref.current;
    if (!running || !element) return;
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      if (last) stepRef.current(Math.min(0.05, (now - last) / 1000));
      last = now;
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [running]);
  return ref;
}

export function Lab({ title, note, children, innerRef }: { title: string; note?: string; children: React.ReactNode; innerRef?: React.Ref<HTMLDivElement> }) {
  return (
    <div ref={innerRef} className="my-8 rounded-cover bg-lilac p-5">
      <p className="text-lg font-bold leading-snug">{title}</p>
      {note && <p className="mt-1 text-[15px] leading-normal">{note}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

export function Action(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="min-h-11 rounded-control bg-ink px-4 font-semibold text-paper disabled:opacity-50"
      {...props}
    />
  );
}

/** 선 색과 이름을 잇는 범례. */
export function Legend({ items }: { items: { color: string; name: string; dashed?: boolean }[] }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[14px] leading-snug">
      {items.map(({ color, name, dashed }) => (
        <li key={name} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="w-5 border-t-[3px]" style={{ borderColor: color, borderStyle: dashed ? "dashed" : "solid" }} />
          {name}
        </li>
      ))}
    </ul>
  );
}
