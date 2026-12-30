"use client";

import { useState } from "react";
import { Legend } from "@/features/articles/gravity/plot";

export interface Curve {
  name: string;
  color: string;
  dashed?: boolean;
  values: readonly number[];
}
const W = 600;
const H = 260;
const nice = (raw: number) => {
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].find((k) => k * power >= raw)! * power;
};

/** 세대나 시간에 따른 꺾은선. 손가락이나 마우스를 대면 그 자리의 값을 읽는다. */
export function Curves({ label, curves, from = 1, xName = "세대", unit = "m", min = 0, max, xStep = 1 }: { label: string; curves: Curve[]; from?: number; xName?: string; unit?: string; min?: number; max?: number; xStep?: number }) {
  const [at, setAt] = useState<number | null>(null);
  const count = Math.max(2, ...curves.map(({ values }) => values.length));
  const values = curves.flatMap((curve) => curve.values);
  const low = Math.min(min, ...values);
  const step = nice(((max ?? Math.max(...values, low + 1e-6)) - low) / 4);
  const top = max ?? Math.ceil(Math.max(...values, low + step) / step) * step;
  const base = Math.ceil(low / step - 1e-9) * step;
  const x = (i: number) => 44 + (i / (count - 1)) * (W - 56);
  const y = (value: number) => 10 + (1 - (value - low) / (top - low)) * (H - 42);
  const ticks = Array.from({ length: Math.floor((top - base) / step + 1e-9) + 1 }, (_, i) => base + i * step);
  const read = (i: number) => (i * xStep + from).toLocaleString("ko-KR", { maximumFractionDigits: 2 });
  return (
    <div>
      <p aria-hidden="true" className="min-h-6 text-[14px] font-semibold tabular-nums leading-snug">
        {at === null ? `세로는 ${unit || "값"}, 가로는 ${xName}` : `${read(at)}${xName === "세대" ? "세대" : ""}: ${curves.filter(({ values: v }) => v[at] !== undefined).map(({ name, values: v }) => `${name} ${v[at].toFixed(max && max <= 1 ? 2 : 1)}${unit}`).join(", ")}`}
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={label}
        className="mt-1 block w-full touch-pan-y"
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const i = Math.round(((((event.clientX - box.left) / box.width) * W - 44) / (W - 56)) * (count - 1));
          setAt(Math.min(count - 1, Math.max(0, i)));
        }}
        onPointerLeave={() => setAt(null)}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <path d={`M44 ${y(tick)}H${W - 12}`} stroke="#151723" strokeOpacity={Math.abs(tick) < 1e-9 ? 0.5 : 0.12} />
            <text x="38" y={y(tick) + 6} textAnchor="end" fontSize="17" fill="#151723">
              {Number(tick.toFixed(2))}
            </text>
          </g>
        ))}
        {[0, Math.round((count - 1) / 2), count - 1].map((i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor={i === count - 1 ? "end" : "middle"} fontSize="17" fill="#151723">
            {read(i)}
          </text>
        ))}
        {curves.map(({ name, color, dashed, values: v }) => (
          <path key={name} d={v.map((value, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(value).toFixed(1)}`).join("")} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" strokeDasharray={dashed ? "7 6" : undefined} />
        ))}
        {at !== null && (
          <>
            <path d={`M${x(at)} 10V${H - 32}`} stroke="#151723" strokeOpacity="0.4" />
            {curves.map(({ name, color, values: v }) => v[at] !== undefined && <circle key={name} cx={x(at)} cy={y(v[at])} r="5" fill={color} stroke="#fff" strokeWidth="2" />)}
          </>
        )}
      </svg>
      {curves.length > 1 && <Legend items={curves} />}
    </div>
  );
}
