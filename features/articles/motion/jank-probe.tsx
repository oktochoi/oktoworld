"use client";

import { useEffect, useRef, useState } from "react";
import { median } from "@/engines/vision/robust";
import { Slider } from "../face-match/slider";
import { busyFor } from "./busy";
import { Choice } from "./controls";

const PLACES = [
  { id: "none", label: "계산하지 않기" },
  { id: "main", label: "메인 스레드에서" },
  { id: "worker", label: "Worker에서" },
] as const;
type Place = (typeof PLACES)[number]["id"];

const DURATION = 4000;
const EVERY = 200;

interface Result {
  place: Place;
  cost: number;
  gaps: number[];
  jobs: number;
}

/** 같은 계산을 메인 스레드와 Worker에서 돌리며 화면이 그려진 간격을 잰다. */
export function JankProbe() {
  const [place, setPlace] = useState<Place>("main");
  const [cost, setCost] = useState(60);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const ballRef = useRef<HTMLSpanElement>(null);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => () => stopRef.current?.(), []);

  const start = () => {
    setRunning(true);
    setResult(null);
    const worker =
      place === "worker" ? new Worker(new URL("./busy.worker.ts", import.meta.url)) : null;
    const gaps: number[] = [];
    let jobs = 0;
    let waiting = false;
    let frame = 0;
    let first = 0;
    let last = 0;
    if (worker) {
      worker.onmessage = () => {
        waiting = false;
        jobs++;
      };
    }
    const job = setInterval(() => {
      if (place === "main") {
        busyFor(cost);
        jobs++;
      } else if (worker && !waiting) {
        waiting = true;
        worker.postMessage(cost);
      }
    }, EVERY);
    const stop = () => {
      clearInterval(job);
      cancelAnimationFrame(frame);
      worker?.terminate();
      document.removeEventListener("visibilitychange", hide);
      stopRef.current = null;
    };
    // 가려진 화면은 그려지지 않으므로 잰 값이 의미가 없다.
    const hide = () => {
      if (!document.hidden) return;
      stop();
      setRunning(false);
    };
    document.addEventListener("visibilitychange", hide);
    stopRef.current = stop;

    // 콜백이 받는 시각은 화면의 박자에 맞춘 값이라 늦게 불린 것이 드러나지 않는다.
    const draw = () => {
      const now = performance.now();
      first ||= now;
      if (last) gaps.push(now - last);
      last = now;
      const turn = ((now - first) / 1600) * Math.PI * 2;
      if (ballRef.current) {
        ballRef.current.style.left = `${50 - Math.cos(turn) * 44}%`;
      }
      if (now - first < DURATION) frame = requestAnimationFrame(draw);
      else {
        stop();
        setRunning(false);
        setResult({ place, cost, gaps, jobs });
      }
    };
    frame = requestAnimationFrame(draw);
  };

  const usual = result ? median(result.gaps) : 0;
  const total = result ? result.gaps.reduce((sum, gap) => sum + gap, 0) : 0;
  return (
    <div className="my-8 rounded-cover bg-lilac p-5">
      <p className="text-lg font-bold leading-snug">공을 굴리면서 계산하기</p>
      <p className="mt-1 text-[15px] leading-normal">
        0.2초마다 무거운 계산을 한 번씩 시킵니다. 4초 동안 공이 얼마나 매끄러운지 보고, 화면이 그려진 간격을 확인하세요.
      </p>
      <div className="mt-4 space-y-2">
        <Choice label="계산할 곳" options={PLACES} value={place} disabled={running} onChange={setPlace} />
        <Slider label={`계산 한 번에 걸리는 시간 ${cost}ms`} value={cost} min={5} max={150} step={5} onChange={setCost} />
      </div>
      <div aria-hidden="true" className="relative mt-1 h-16 rounded-control bg-ink">
        <span ref={ballRef} className="absolute left-[6%] top-1/2 size-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lime" />
      </div>
      {result && (
        <>
          <div aria-hidden="true" className="mt-3 flex h-20 items-end overflow-hidden rounded-control bg-paper px-1">
            {result.gaps.map((gap, i) => (
              <span
                key={i}
                className={`min-w-0 flex-1 ${gap > usual * 1.5 ? "bg-[#D9622B]" : "bg-blue"}`}
                style={{ height: `${Math.min(100, (gap / 170) * 100)}%` }}
              />
            ))}
          </div>
          <p className="mt-1 text-[14px]">막대 하나가 화면 한 장입니다. 높을수록 오래 멈췄고, 주황색은 늦은 장입니다.</p>
        </>
      )}
      <p role="status" className="mt-2 leading-normal">
        {running
          ? "재는 중"
          : result && (
              <>
                {PLACES.find(({ id }) => id === result.place)!.label} {result.jobs}번 계산 · 초당{" "}
                <strong>{Math.round((result.gaps.length / total) * 1000)}장</strong> · 가장 긴 간격{" "}
                <strong>{Math.max(...result.gaps).toFixed(0)}ms</strong> · 늦은 장{" "}
                <strong>{result.gaps.filter((gap) => gap > usual * 1.5).length}장</strong>
              </>
            )}
      </p>
      <button
        type="button"
        disabled={running}
        onClick={start}
        className="mt-3 min-h-11 rounded-control bg-ink px-4 font-bold text-paper disabled:opacity-50"
      >
        4초 동안 재기
      </button>
    </div>
  );
}
