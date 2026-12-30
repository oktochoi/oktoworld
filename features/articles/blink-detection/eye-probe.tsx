"use client";

import { useState } from "react";

const CLOSED_BELOW = 0.2;
const CENTER = { x: 200, y: 100 };

/** 눈을 감기고 거리를 바꿔 보며 높이와 비율이 어떻게 달라지는지 비교한다. */
export function EyeProbe() {
  const [openness, setOpenness] = useState(80);
  const [size, setSize] = useState(100);

  const scale = size / 100;
  const width = 240 * scale;
  const height = 84 * (openness / 100) * scale;
  const ratio = height / width;
  const closed = ratio < CLOSED_BELOW;

  const at = (dx: number, dy: number) =>
    [CENTER.x + dx * width, CENTER.y + dy * height] as const;
  const points = [
    at(-0.5, 0),
    at(-0.2, -0.5),
    at(0.2, -0.5),
    at(0.5, 0),
    at(0.2, 0.5),
    at(-0.2, 0.5),
  ];
  const [left, upperLeft, upperRight, right, lowerRight, lowerLeft] = points;
  // 눈꺼풀 곡선이 네 점을 지나도록 조절점을 조금 더 밖에 둔다.
  const lid = (side: number) =>
    `C${CENTER.x - width * 0.26} ${CENTER.y + side * height * 0.72} ${CENTER.x + width * 0.26} ${CENTER.y + side * height * 0.72}`;
  const shape = `M${left.join(" ")}${lid(-1)} ${right.join(" ")}${lid(1).replace(/C(\S+ \S+) (\S+ \S+)/, "C$2 $1")} ${left.join(" ")}z`;

  return (
    <div className="my-8 rounded-cover bg-lilac p-5">
      <p className="text-lg font-bold leading-snug">
        눈을 감기고, 카메라에서 멀어지게 해 보기
      </p>
      <p role="status" className="mt-1">
        눈의 높이 {Math.round(height)}, 비율 {ratio.toFixed(2)}:{" "}
        <strong>{closed ? "감았어요" : "떴어요"}</strong>
      </p>
      <svg
        viewBox="0 0 400 200"
        role="img"
        aria-label={closed ? "감은 눈" : "뜬 눈"}
        className="mx-auto mt-3 w-full max-w-[440px]"
      >
        <clipPath id="eye-shape">
          <path d={shape} />
        </clipPath>
        <path d={shape} className="fill-white stroke-ink" strokeWidth="4" />
        <g clipPath="url(#eye-shape)">
          <circle cx={CENTER.x} cy={CENTER.y} r={42 * scale} className="fill-blue" />
          <circle cx={CENTER.x} cy={CENTER.y} r={18 * scale} className="fill-ink" />
        </g>
        {[
          [upperLeft, lowerLeft],
          [upperRight, lowerRight],
          [left, right],
        ].map(([from, to], index) => (
          <line
            key={index}
            x1={from[0]}
            y1={from[1]}
            x2={to[0]}
            y2={to[1]}
            className="stroke-ink"
            strokeWidth="2.5"
            strokeDasharray="2 6"
            strokeLinecap="round"
          />
        ))}
        {points.map(([x, y], index) => (
          <circle
            key={index}
            cx={x}
            cy={y}
            r="6"
            strokeWidth="3"
            className="fill-lime stroke-ink"
          />
        ))}
      </svg>
      <div className="mt-3 grid gap-x-8 sm:grid-cols-2">
        <Slider
          label="눈을 뜬 정도"
          value={openness}
          min={0}
          onChange={setOpenness}
        />
        <Slider
          label="카메라와 가까운 정도"
          value={size}
          min={35}
          onChange={setSize}
        />
      </div>
      <p className="mt-2 text-[15px] text-ink/80">
        멀어지면 높이는 크게 줄지만 비율은 그대로예요. 비율이{" "}
        {CLOSED_BELOW.toFixed(2)}보다 작으면 감은 것으로 봤어요.
      </p>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block font-semibold">
      {label}
      <input
        type="range"
        min={min}
        max={100}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="block h-11 w-full cursor-pointer accent-blue"
      />
    </label>
  );
}
