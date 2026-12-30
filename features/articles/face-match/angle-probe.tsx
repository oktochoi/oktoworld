"use client";

import { useState } from "react";
import { cosineSimilarity, dot, euclideanDistance, normalize } from "@/engines/face/math";
import { Slider } from "./slider";

const CENTER = { x: 130, y: 130 };
const UNIT = 62;

/** 두 화살표의 각도와 길이를 바꾸며 내적, 코사인, 거리가 어떻게 달라지는지 본다. */
export function AngleProbe() {
  const [angle, setAngle] = useState(40);
  const [length, setLength] = useState(1.6);

  const a = [1.5, 0];
  const radians = (angle * Math.PI) / 180;
  const b = [Math.cos(radians) * length, Math.sin(radians) * length];
  const cosine = cosineSimilarity(a, b);
  const values = [
    ["내적", dot(a, b)],
    ["코사인 유사도", cosine],
    ["거리", euclideanDistance(a, b)],
    ["길이를 1로 맞춘 뒤의 거리", euclideanDistance(normalize(a), normalize(b))],
  ] as const;
  const end = ([x, y]: number[]) => ({
    x: CENTER.x + x * UNIT,
    y: CENTER.y - y * UNIT,
  });
  const tips = [
    { ...end(a), degree: 0, className: "stroke-ink fill-ink" },
    { ...end(b), degree: -angle, className: "stroke-blue fill-blue" },
  ];
  const arc = 30;

  return (
    <div className="my-8 rounded-cover bg-lilac p-5">
      <p className="text-lg font-bold leading-snug">
        화살표를 돌리고 늘여 보기
      </p>
      <div className="mt-3 grid items-center gap-x-8 gap-y-3 sm:grid-cols-[260px_1fr]">
        <svg
          viewBox="0 0 260 260"
          role="img"
          aria-label={`${angle}도로 벌어진 두 화살표`}
          className="mx-auto w-full max-w-[260px] rounded-control bg-paper"
        >
          <circle cx={CENTER.x} cy={CENTER.y} r={UNIT} fill="none" className="stroke-ink/40" strokeDasharray="3 5" />
          <path
            d={`M${CENTER.x} ${CENTER.y}h${arc}A${arc} ${arc} 0 0 0 ${CENTER.x + Math.cos(radians) * arc} ${CENTER.y - Math.sin(radians) * arc}z`}
            className="fill-lime"
          />
          {tips.map(({ x, y, degree, className }) => (
            <g key={className} className={className}>
              <line x1={CENTER.x} y1={CENTER.y} x2={x} y2={y} strokeWidth="5" strokeLinecap="round" />
              <path
                d="M10 0L-6 -8V8z"
                transform={`translate(${x} ${y}) rotate(${degree})`}
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </g>
          ))}
        </svg>
        <dl className="space-y-1.5">
          {values.map(([name, value]) => (
            <div
              key={name}
              className="flex items-baseline justify-between gap-3 border-b border-ink/15 pb-1.5"
            >
              <dt className="leading-snug">{name}</dt>
              <dd className="text-lg font-extrabold tabular-nums">
                {/* -0.00이 보이지 않게 한다. */}
                {(Math.round(value * 100) / 100 || 0).toFixed(2)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="mt-3 grid gap-x-8 sm:grid-cols-2">
        <Slider label={`두 화살표의 각도 ${angle}°`} value={angle} min={0} max={180} onChange={setAngle} />
        <Slider label={`파란 화살표의 길이 ${length.toFixed(1)}`} value={length} min={0.4} max={2} step={0.1} onChange={setLength} />
      </div>
      <p className="mt-1 text-[15px] text-ink/80">
        길이만 바꾸면 내적과 거리는 달라지지만 코사인은 그대로예요. 점선은
        길이가 1인 원이에요.
      </p>
    </div>
  );
}
