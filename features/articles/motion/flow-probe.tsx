"use client";

import { useEffect, useRef, useState } from "react";
import { gridPoints, lucasKanade } from "@/engines/vision/optical-flow";
import { Slider } from "../face-match/slider";
import { Choice } from "./controls";
import { HEIGHT, WIDTH, drawPattern, type Pattern } from "./pictures";

const SCALE = 7;
const PATTERNS: { id: Pattern; label: string }[] = [
  { id: "dots", label: "얼룩무늬" },
  { id: "stripes", label: "줄무늬" },
  { id: "plain", label: "민무늬" },
];
const POINTS = gridPoints(WIDTH, HEIGHT, 12);

/** 무늬를 옮기고, 루카스-카나데가 되찾은 이동을 화살표로 본다. */
export function FlowProbe() {
  const [pattern, setPattern] = useState<Pattern>("dots");
  const [dx, setDx] = useState(3);
  const [dy, setDy] = useState(-2);
  const [result, setResult] = useState({ u: 0, v: 0, trusted: 0 });
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const before = drawPattern(pattern, 0, 0);
    const after = drawPattern(pattern, dx, dy);
    const flow = lucasKanade(before, after, WIDTH, HEIGHT, POINTS);

    const small = document.createElement("canvas");
    small.width = WIDTH;
    small.height = HEIGHT;
    const smallContext = small.getContext("2d")!;
    const image = smallContext.createImageData(WIDTH, HEIGHT);
    before.forEach((value, i) => {
      // 화살표가 잘 보이게 무늬는 옅게 깐다.
      const shade = 178 + (value - 140) * 0.55;
      image.data.set([shade, shade, shade + 6, 255], i * 4);
    });
    smallContext.putImageData(image, 0, 0);
    context.imageSmoothingEnabled = false;
    context.drawImage(small, 0, 0, canvas.width, canvas.height);

    const trusted = flow.filter(({ confidence }) => confidence > 1);
    for (const { x, y, u, v, confidence } of flow) {
      const good = confidence > 1;
      const [ax, ay] = [x * SCALE, y * SCALE];
      const [bx, by] = [(x + u) * SCALE, (y + v) * SCALE];
      context.strokeStyle = context.fillStyle = good ? "#2946E8" : "#D9622B";
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(ax, ay);
      context.lineTo(bx, by);
      context.stroke();
      context.beginPath();
      if (good) context.arc(bx, by, 6, 0, 7);
      else context.rect(ax - 5, ay - 5, 10, 10);
      context.fill();
    }
    const average = (key: "u" | "v") =>
      trusted.reduce((sum, vector) => sum + vector[key], 0) / (trusted.length || 1);
    setResult({ u: average("u"), v: average("v"), trusted: trusted.length });
  }, [pattern, dx, dy]);

  return (
    <div className="my-8 rounded-cover bg-lilac p-5">
      <p className="text-lg font-bold leading-snug">무늬를 옮기고 화살표로 되찾기</p>
      <div className="mt-3">
        <Choice label="무늬" options={PATTERNS} value={pattern} onChange={setPattern} />
      </div>
      <canvas
        ref={canvasRef}
        width={WIDTH * SCALE}
        height={HEIGHT * SCALE}
        role="img"
        aria-label="무늬 위의 점마다 계산한 이동 방향을 그린 화살표"
        className="mt-3 aspect-[4/3] w-full rounded-control bg-ink"
      />
      <p className="mt-2 flex flex-wrap gap-x-5 text-[15px]">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-3 rounded-full bg-blue" />
          믿을 수 있는 점
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-3 bg-[#D9622B]" />
          방향을 정할 수 없는 점
        </span>
      </p>
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`가로 이동 ${dx}px`} value={dx} min={-12} max={12} onChange={setDx} />
        <Slider label={`세로 이동 ${dy}px`} value={dy} min={-12} max={12} onChange={setDy} />
      </div>
      <p role="status" className="leading-normal">
        실제 이동 ({dx}, {dy}) ·{" "}
        {result.trusted === 0 ? (
          <strong>믿을 수 있는 점이 하나도 없습니다</strong>
        ) : (
          <>
            계산한 이동{" "}
            <strong>
              ({result.u.toFixed(1)}, {result.v.toFixed(1)})
            </strong>{" "}
            · 점 {POINTS.length}개 가운데 {result.trusted}개를 믿음
          </>
        )}
      </p>
    </div>
  );
}
