"use client";

import { useEffect, useRef, useState } from "react";
import { superimpose, type Shape } from "@/engines/face/geometry";
import { REGIONS, type RegionId } from "@/engines/face/landmarks";
import { cn } from "@/lib/utils";
import { FACE_COLORS, FaceOutline } from "./outline";
import { boundsOf, drawAligned } from "./photo";
import type { MatchReport } from "./result";

export type View = "photo" | "line";
const SIZE = 720;
const EVERY_POINT = Array.from({ length: 478 }, (_, index) => index);

/** 두 얼굴을 겹쳐 본다. 사진은 섞고, 선은 모양을 맞춰 포갠다. */
export function CompareViewer({
  report,
  view,
  region,
  onView,
}: {
  report: MatchReport;
  view: View;
  region: RegionId | null;
  onView: (view: View) => void;
}) {
  const [mix, setMix] = useState(50);
  const firstRef = useRef<HTMLCanvasElement>(null);
  const secondRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    [firstRef, secondRef].forEach(({ current }, order) => {
      if (!current) return;
      current.width = SIZE;
      current.height = SIZE;
      drawAligned(current, report.photos[order], report.faces[order]);
    });
  }, [report, view]);

  return (
    <div>
      <div className="on-dark relative aspect-square overflow-hidden rounded-cover bg-ink text-paper">
        {view === "photo" ? (
          <div
            role="img"
            aria-label={`두 사진을 눈, 코, 입 위치에 맞춰 겹친 모습. 두 번째 얼굴 ${mix}%`}
            className="absolute inset-0"
          >
            <canvas ref={firstRef} className="absolute inset-0 size-full" />
            <canvas
              ref={secondRef}
              className="absolute inset-0 size-full"
              style={{ opacity: mix / 100 }}
            />
          </div>
        ) : (
          <ShapeOverlay shapes={report.shapes} region={region} />
        )}
        <div
          role="group"
          aria-label="보는 방법"
          className="absolute left-3 top-3 flex rounded-control bg-ink/85 p-1"
        >
          {(
            [
              ["photo", "사진 겹치기"],
              ["line", "윤곽선 비교"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => onView(id)}
              className={cn(
                "min-h-11 rounded-[9px] px-3 text-[15px] font-semibold",
                view === id ? "bg-paper text-ink" : "hover:bg-paper/15",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {view === "photo" ? (
        <label className="mt-1 grid grid-cols-[auto_1fr_auto] items-center gap-3 text-[15px] font-semibold">
          <span aria-hidden="true">첫 번째</span>
          <span className="sr-only">두 번째 얼굴을 섞는 정도</span>
          <input
            type="range"
            min={0}
            max={100}
            value={mix}
            onChange={(event) => setMix(Number(event.target.value))}
            className="h-11 w-full cursor-pointer accent-blue"
          />
          <span aria-hidden="true">두 번째</span>
        </label>
      ) : (
        <p className="mt-2 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 text-[15px]">
          {["첫 번째 얼굴", "두 번째 얼굴"].map((label, order) => (
            <span key={label} className="flex items-center gap-2 font-semibold">
              <span
                aria-hidden="true"
                className="h-2.5 w-6 rounded-full border border-ink/40"
                style={{ background: FACE_COLORS[order] }}
              />
              {label}
            </span>
          ))}
          <span>
            {region
              ? `${REGIONS[region].label}만 크기를 맞춰 겹쳤어요.`
              : "고개 방향과 크기를 맞춰 겹쳤어요."}
          </span>
        </p>
      )}
    </div>
  );
}

/** 점수를 계산할 때와 같은 방법으로 두 모양을 포갠다. */
export function ShapeOverlay({
  shapes,
  region,
}: {
  shapes: [Shape, Shape];
  region: RegionId | null;
}) {
  const indices = region ? REGIONS[region].points : EVERY_POINT;
  const [a, b] = superimpose(
    indices.map((index) => shapes[0][index]),
    indices.map((index) => shapes[1][index]),
  );
  const place = new Map(indices.map((index, i) => [index, i]));
  const bounds = boundsOf([...a, ...b].map(([x, y]) => ({ x, y })));
  const side = Math.max(bounds.width, bounds.height) * (region ? 1.35 : 1.25);
  const left = bounds.x + bounds.width / 2 - side / 2;
  // 위쪽 단추에 가리지 않게 조금 내려 그린다.
  const top = bounds.y + bounds.height / 2 - side * 0.53;

  return (
    <svg
      key={region ?? "all"}
      viewBox={`${left} ${top} ${side} ${side}`}
      role="img"
      aria-label="두 얼굴의 윤곽선을 겹친 그림"
      strokeWidth={side / 190}
      className="absolute inset-0 size-full"
    >
      {[a, b].map((shape, order) => (
        <FaceOutline
          key={order}
          at={(index) => shape[place.get(index)!]}
          color={FACE_COLORS[order]}
          region={region}
          animated
        />
      ))}
    </svg>
  );
}
