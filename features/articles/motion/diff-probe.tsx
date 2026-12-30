"use client";

import { useEffect, useRef, useState } from "react";
import { createMotionAnalyzer } from "@/engines/vision/motion";
import { Slider } from "../face-match/slider";
import { Check } from "./controls";
import { HEIGHT, WIDTH, drawPerson, paintPixels } from "./pictures";

const WHOLE = { x: 0, y: 0, width: 1, height: 1 };

/** 두 장의 이미지를 빼고, 자르고, 다듬는 과정을 게임과 같은 코드로 돌린다. */
export function DiffProbe() {
  const [shift, setShift] = useState(3);
  const [noise, setNoise] = useState(5);
  const [light, setLight] = useState(0);
  const [threshold, setThreshold] = useState(12);
  const [blur, setBlur] = useState(true);
  const [exposure, setExposure] = useState(true);
  const [lonely, setLonely] = useState(true);
  const [ratio, setRatio] = useState(0);
  const refs = [
    useRef<HTMLCanvasElement>(null),
    useRef<HTMLCanvasElement>(null),
    useRef<HTMLCanvasElement>(null),
    useRef<HTMLCanvasElement>(null),
  ] as const;
  const [first, second, difference, mask] = refs;

  useEffect(() => {
    const before = drawPerson({ noise, seed: 3 });
    const after = drawPerson({ noise, seed: 4, shift, gain: 1 + light / 100 });
    const analyzer = createMotionAnalyzer({
      width: WIDTH,
      height: HEIGHT,
      pixelThreshold: threshold,
      blur,
      compensateExposure: exposure,
      minNeighbours: lonely ? 4 : 1,
    });
    analyzer.push(before, 0, WHOLE);
    setRatio(analyzer.push(after, 100, WHOLE)?.ratio ?? 0);

    const rgb = (data: Uint8ClampedArray) => (i: number) =>
      [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]] as const;
    paintPixels(first.current, rgb(before));
    paintPixels(second.current, rgb(after));
    paintPixels(difference.current, (i) => {
      const gray = (data: Uint8ClampedArray) =>
        0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
      const value = Math.min(255, Math.abs(gray(after) - gray(before)) * 3);
      return [value, value, value];
    });
    paintPixels(mask.current, (i) => (analyzer.mask[i] ? [217, 255, 114] : [21, 23, 35]));
  }, [shift, noise, light, threshold, blur, exposure, lonely, first, second, difference, mask]);

  return (
    <div className="my-8 rounded-cover bg-lilac p-5">
      <p className="text-lg font-bold leading-snug">두 장의 이미지로 움직임 찾기</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {["0.1초 전", "지금", "밝기 차이(3배로 밝게)", "움직였다고 본 곳"].map((label, index) => (
          <figure key={label}>
            <canvas
              ref={refs[index]}
              width={WIDTH}
              height={HEIGHT}
              role="img"
              aria-label={label}
              className="aspect-[4/3] w-full rounded-control bg-ink [image-rendering:pixelated]"
            />
            <figcaption className="mt-1 text-[14px] leading-snug">{label}</figcaption>
          </figure>
        ))}
      </div>
      <p role="status" className="mt-3">
        움직인 픽셀 <strong className="text-xl tabular-nums">{(ratio * 100).toFixed(1)}%</strong>
      </p>
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`옆으로 움직인 거리 ${shift}px`} value={shift} min={0} max={12} onChange={setShift} />
        <Slider label={`센서 노이즈 ${noise}`} value={noise} min={0} max={20} onChange={setNoise} />
        <Slider label={`화면 밝기 변화 ${light > 0 ? "+" : ""}${light}%`} value={light} min={-25} max={25} onChange={setLight} />
        <Slider label={`픽셀 문턱값 ${threshold}`} value={threshold} min={1} max={60} onChange={setThreshold} />
      </div>
      <div className="mt-1 flex flex-wrap gap-x-6">
        <Check label="흐리게 하기" checked={blur} onChange={setBlur} />
        <Check label="외톨이 점 빼기" checked={lonely} onChange={setLonely} />
        <Check label="밝기 변화 보정" checked={exposure} onChange={setExposure} />
      </div>
    </div>
  );
}
