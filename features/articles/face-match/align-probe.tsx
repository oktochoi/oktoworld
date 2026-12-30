"use client";

import { useState } from "react";
import {
  REFERENCE,
  applySimilarity,
  fitSimilarity,
  type Similarity,
} from "@/engines/face/align";
import { Slider } from "./slider";

/** 그림 얼굴에서 정렬에 쓰는 다섯 점(0~100 좌표). */
const POINTS = [
  { x: 34, y: 44 },
  { x: 66, y: 44 },
  { x: 50, y: 62 },
  { x: 37, y: 77 },
  { x: 63, y: 77 },
];
const TARGET = REFERENCE.map(([x, y]) => ({ x: x * 100, y: y * 100 }));

const matrix = ({ a, b, tx, ty }: Similarity) =>
  `matrix(${a} ${b} ${-b} ${a} ${tx} ${ty})`;

function Face({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path
        d="M50 8c24 0 36 18 35 42-1 28-16 47-35 47S16 78 15 50C14 26 26 8 50 8z"
        className="fill-apricot"
      />
      <path d="M17 40C14 16 30 2 50 2s37 14 33 38C76 26 66 22 50 22S24 26 17 40z" className="fill-ink" />
      <g fill="none" className="stroke-ink" strokeWidth="2.4" strokeLinecap="round">
        <path d="M26 36c5-3 11-3 16 0M58 36c5-3 11-3 16 0M50 48v13M37 77c8 5 18 5 26 0" />
      </g>
      <circle cx="34" cy="44" r="3" className="fill-ink" />
      <circle cx="66" cy="44" r="3" className="fill-ink" />
    </g>
  );
}

/** 얼굴을 기울이고 옮겨 보면 서비스와 같은 코드가 제자리로 돌려놓는다. */
export function AlignProbe() {
  const [tilt, setTilt] = useState(24);
  const [size, setSize] = useState(70);
  const [shift, setShift] = useState(12);

  const radians = (tilt * Math.PI) / 180;
  const scale = size / 100;
  const a = Math.cos(radians) * scale;
  const b = Math.sin(radians) * scale;
  const pose: Similarity = {
    a,
    b,
    tx: 50 + shift - a * 50 + b * 50,
    ty: 50 - b * 50 - a * 50,
  };
  const found = POINTS.map((point) => applySimilarity(pose, point));
  const fix = fitSimilarity(found, TARGET);

  return (
    <div className="my-8 rounded-cover bg-lilac p-5">
      <p className="text-lg font-bold leading-snug">
        얼굴을 기울이고 옮겨 보기
      </p>
      <p role="status" className="mt-1">
        되돌리려면 {Math.round((-Math.atan2(fix.b, fix.a) * 180) / Math.PI)}°를
        거꾸로 돌리고 {Math.hypot(fix.a, fix.b).toFixed(2)}배로 키우면 돼요.
      </p>
      <div className="mx-auto mt-3 grid max-w-[520px] grid-cols-2 gap-3">
        {[
          { label: "들어온 사진", transform: matrix(pose), points: found },
          {
            label: "정렬한 얼굴",
            transform: `${matrix(fix)} ${matrix(pose)}`,
            points: found.map((point) => applySimilarity(fix, point)),
          },
        ].map(({ label, transform, points }, panel) => (
          <figure key={label}>
            <svg
              viewBox="0 0 100 100"
              role="img"
              aria-label={label}
              className="w-full rounded-control bg-paper"
            >
              <Face transform={transform} />
              {panel === 1 &&
                TARGET.map(({ x, y }) => (
                  <circle key={`${x}${y}`} cx={x} cy={y} r="4.6" fill="none" className="stroke-blue" strokeWidth="1.3" />
                ))}
              {points.map(({ x, y }, index) => (
                <circle key={index} cx={x} cy={y} r="2.4" strokeWidth="1" className="fill-lime stroke-ink" />
              ))}
            </svg>
            <figcaption className="mt-1 text-center text-[15px] font-semibold">
              {label}
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="mt-2 grid gap-x-6 sm:grid-cols-3">
        <Slider label="기울기" value={tilt} min={-60} max={60} onChange={setTilt} />
        <Slider label="크기" value={size} min={35} max={100} onChange={setSize} />
        <Slider label="좌우 위치" value={shift} min={-25} max={25} onChange={setShift} />
      </div>
      <p className="mt-1 text-[15px] text-ink/80">
        파란 원이 모델이 기대하는 자리예요. 사람마다 이목구비 간격이 달라서 점이
        원의 한가운데에 꼭 맞지는 않아요.
      </p>
    </div>
  );
}
