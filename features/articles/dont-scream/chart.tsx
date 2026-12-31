"use client";

import { Plot } from "../gravity/plot";

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
/** 왼쪽 위가 0이고 단위가 화면 픽셀인 그림판. 파형과 막대를 그릴 때 쓴다. */
export function Chart({ label, draw, className }: { label: string; draw: Draw; className?: string }) {
  return (
    <Plot
      label={label}
      reach={1}
      className={className ?? "h-48 sm:h-56"}
      draw={(c, scale, size) => {
        c.save();
        c.scale(1 / scale, -1 / scale);
        c.translate((-size.width * scale) / 2, (-size.height * scale) / 2);
        c.font = '600 13px "Pretendard Variable", sans-serif';
        c.textBaseline = "middle";
        draw(c, size.width * scale, size.height * scale);
        c.restore();
      }}
    />
  );
}
export const FAINT = "rgba(21,23,35,.14)";
export function line(c: CanvasRenderingContext2D, n: number, at: (i: number) => [number, number], color: string, width = 2, dash: number[] = []) {
  c.beginPath();
  for (let i = 0; i < n; i++) c.lineTo(...at(i));
  c.setLineDash(dash);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
  c.setLineDash([]);
}
export function level(c: CanvasRenderingContext2D, w: number, y: number, color = FAINT, text = "") {
  line(c, 2, (i) => [i * w, y], color, 1);
  if (!text) return;
  c.textAlign = "left";
  c.fillStyle = "rgba(251,250,245,.88)";
  c.fillRect(3, y + 2, c.measureText(text).width + 6, 17);
  c.fillStyle = "#151723";
  c.fillText(text, 6, y + 11);
}
export function Values({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2 sm:grid-cols-4">
      {rows.map(([name, value]) => (
        <div key={name}>
          <dt className="text-[14px] leading-snug">{name}</dt>
          <dd className="text-lg font-bold leading-snug tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
