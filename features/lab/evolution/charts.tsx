"use client";

import { useId, useMemo, useRef, useState } from "react";
import type { Generation } from "@/engines/evolution/evolution";
import type { Score } from "@/engines/evolution/fitness";

const WIDTH = 240;
const nice = (raw: number) => {
  const power = 10 ** Math.floor(Math.log10(Math.max(1e-6, raw)));
  return ([1, 2, 5, 10].find((k) => k * power >= raw) ?? 10) * power;
};
const tidy = (value: number) => String(Number(value.toFixed(1)) || 0);

export interface Series {
  label: string;
  color: string;
  dash?: string;
  value: (item: Generation) => number;
}

/** 세대에 따른 꺾은선. 세대가 많아지면 화소보다 촘촘한 점은 건너뛴다. */
export function Lines({ title, history, series, unit = "", height = 104, floor, ceiling }: { title: string; history: Generation[]; series: Series[]; unit?: string; height?: number; floor?: number; ceiling?: number }) {
  const [at, setAt] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const id = useId();
  const items = useMemo(() => {
    const skip = Math.ceil(history.length / 240);
    return skip > 1 ? history.filter((_, i) => i % skip === 0 || i === history.length - 1) : history;
  }, [history]);
  const values = items.flatMap((item) => series.map(({ value }) => value(item))).filter((v) => v > -900);
  const low = floor ?? Math.min(0, ...values);
  const high = ceiling ?? Math.max(1, ...values);
  const step = nice((high - low) / 3);
  // 평균이 0보다 조금 낮을 때 눈금 한 칸을 통째로 비우지 않는다.
  const bottom = low;
  const top = Math.ceil(high / step - 1e-9) * step;
  const first = items[0]?.generation ?? 1;
  const last = Math.max(first + 1, items[items.length - 1]?.generation ?? 2);
  const x = (generation: number) => 26 + ((generation - first) / (last - first)) * (WIDTH - 34);
  const y = (value: number) => 6 + (1 - (Math.max(bottom, value) - bottom) / (top - bottom)) * (height - 24);
  const base = Math.ceil(bottom / step - 1e-9) * step;
  const ticks = Array.from({ length: Math.round((top - base) / step) + 1 }, (_, i) => base + i * step);
  const hovered = at === null ? null : items[Math.min(at, items.length - 1)];
  const now = hovered ?? items[items.length - 1];

  return (
    <figure>
      <figcaption id={id} className="flex items-baseline justify-between text-[13px] font-bold">
        {title}
        {now && <span className="text-xs font-semibold tabular-nums text-[#4A4E5C]">{now.generation}세대</span>}
      </figcaption>
      <ul className="mt-0.5 flex flex-wrap gap-x-3 text-xs">
        {series.map(({ label, color, dash, value }) => (
          <li key={label} className="flex items-center gap-1">
            <svg width="14" height="4" aria-hidden="true">
              <line x1="0" x2="14" y1="2" y2="2" stroke={color} strokeWidth="2.5" strokeDasharray={dash} />
            </svg>
            {label}
            {now && (
              <span className="font-semibold tabular-nums">
                {tidy(value(now))}
                {unit}
              </span>
            )}
          </li>
        ))}
      </ul>
      <svg
        ref={svg}
        viewBox={`0 0 ${WIDTH} ${height}`}
        role="img"
        aria-labelledby={id}
        className="mt-1 block w-full touch-pan-y"
        onPointerMove={(event) => {
          const box = svg.current!.getBoundingClientRect();
          const generation = first + ((((event.clientX - box.left) / box.width) * WIDTH - 26) / (WIDTH - 34)) * (last - first);
          let best = 0;
          items.forEach((item, i) => {
            if (Math.abs(item.generation - generation) < Math.abs(items[best].generation - generation)) best = i;
          });
          setAt(best);
        }}
        onPointerLeave={() => setAt(null)}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1="26" x2={WIDTH - 8} y1={y(tick)} y2={y(tick)} stroke={Math.abs(tick) < 1e-9 ? "#9FA39A" : "#E3E5DD"} />
            <text x="22" y={y(tick) + 3.5} textAnchor="end" fontSize="10" fill="#4A4E5C">
              {tidy(tick)}
            </text>
          </g>
        ))}
        <text x="26" y={height - 4} fontSize="10" fill="#4A4E5C">
          {first}
        </text>
        <text x={WIDTH - 8} y={height - 4} textAnchor="end" fontSize="10" fill="#4A4E5C">
          {items.length > 1 ? `${items[items.length - 1].generation}세대` : ""}
        </text>
        {series.map(({ label, color, dash, value }) =>
          items.length > 1 ? (
            <polyline key={label} points={items.map((item) => `${x(item.generation).toFixed(1)},${y(value(item)).toFixed(1)}`).join(" ")} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeDasharray={dash} />
          ) : (
            items[0] && <circle key={label} cx={x(first)} cy={y(value(items[0]))} r="3.5" fill={color} />
          ),
        )}
        {hovered && (
          <>
            <line x1={x(hovered.generation)} x2={x(hovered.generation)} y1="6" y2={height - 18} stroke="#171923" strokeOpacity="0.4" />
            {series.map(({ label, color, value }) => (
              <circle key={label} cx={x(hovered.generation)} cy={y(value(hovered))} r="4" fill={color} stroke="#fff" strokeWidth="1.5" />
            ))}
          </>
        )}
      </svg>
    </figure>
  );
}

/** 이번 세대가 저마다 얼마나 갔는지. */
export function Spread({ scores, generation }: { scores: Score[]; generation: number }) {
  const [over, setOver] = useState<number | null>(null);
  const alive = scores.filter(({ broken }) => !broken).map(({ distance }) => distance);
  if (!alive.length) return null;
  const width = nice(Math.max(0.1, (Math.max(...alive) - Math.min(...alive)) / 10));
  const from = Math.floor(Math.min(...alive) / width);
  const to = Math.floor(Math.max(...alive) / width);
  const bins = Array.from({ length: to - from + 1 }, () => 0);
  for (const distance of alive) bins[Math.floor(distance / width) - from]++;
  const most = Math.max(...bins);
  const wide = (WIDTH - 12) / bins.length;
  const range = (i: number) => `${tidy((from + i) * width)}~${tidy((from + i + 1) * width)}m`;
  return (
    <figure>
      <figcaption className="flex items-baseline justify-between text-[13px] font-bold">
        {generation}세대가 간 거리
        <span className="text-xs font-semibold tabular-nums text-[#4A4E5C]">{over === null ? `${alive.length}마리` : `${range(over)} ${bins[over]}마리`}</span>
      </figcaption>
      <svg viewBox={`0 0 ${WIDTH} 74`} role="img" aria-label={`거리마다 몇 마리인지. ${bins.map((n, i) => (n ? `${range(i)} ${n}마리` : "")).filter(Boolean).join(", ")}`} className="mt-1 block w-full" onPointerLeave={() => setOver(null)}>
        {bins.map((n, i) => (
          <g key={i} onPointerEnter={() => setOver(i)}>
            <rect x={6 + i * wide} y="0" width={wide} height="58" fill="transparent" />
            {n > 0 && <rect x={7 + i * wide} y={56 - (n / most) * 52} width={Math.max(2, wide - 2)} height={(n / most) * 52} rx="3" fill={over === i ? "#171923" : "#2946E8"} />}
          </g>
        ))}
        <line x1="6" x2={WIDTH - 6} y1="56.5" y2="56.5" stroke="#9FA39A" />
        <text x="6" y="70" fontSize="10" fill="#4A4E5C">
          {tidy(from * width)}m
        </text>
        <text x={WIDTH - 6} y="70" textAnchor="end" fontSize="10" fill="#4A4E5C">
          {tidy((to + 1) * width)}m
        </text>
      </svg>
    </figure>
  );
}
