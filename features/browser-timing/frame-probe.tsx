"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

const SAMPLE_COUNT = 60;

type Probe =
  | { status: "idle" | "running" | "interrupted" }
  | { status: "done"; median: number; longest: number };

/** 버튼을 눌렀을 때만 화면 프레임 간격을 60번 잰다. 결과는 전송하지 않는다. */
export function FrameProbe() {
  const [probe, setProbe] = useState<Probe>({ status: "idle" });
  const frameRef = useRef(0);

  useEffect(() => {
    const stop = () => {
      if (!frameRef.current) return;
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      setProbe({ status: "interrupted" });
    };
    // 숨은 탭에서는 프레임이 멈춰 간격이 틀리게 나온다.
    const onVisibilityChange = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stop();
    };
  }, []);

  const start = () => {
    const gaps: number[] = [];
    let previous: number | null = null;
    setProbe({ status: "running" });

    const tick = (time: number) => {
      if (previous !== null) gaps.push(time - previous);
      previous = time;

      if (gaps.length < SAMPLE_COUNT) {
        frameRef.current = requestAnimationFrame(tick);
        return;
      }
      frameRef.current = 0;
      gaps.sort((a, b) => a - b);
      setProbe({
        status: "done",
        median: gaps[Math.floor(gaps.length / 2)],
        longest: gaps[gaps.length - 1],
      });
    };
    frameRef.current = requestAnimationFrame(tick);
  };

  const running = probe.status === "running";

  return (
    <div className="my-8 rounded-cover bg-lilac p-6">
      <p className="text-[21px] font-bold leading-snug">
        내 화면의 프레임 간격 재기
      </p>
      <p role="status" className="mt-2 min-h-[3.3em] tabular-nums">
        {probe.status === "idle" &&
          `프레임 ${SAMPLE_COUNT}개의 간격을 잽니다. 보통 1초 안에 끝나요.`}
        {running && "재는 중이에요."}
        {probe.status === "interrupted" &&
          "화면을 벗어나서 멈췄어요. 다시 재 보세요."}
        {probe.status === "done" && (
          <>
            한 프레임은 보통 <strong>{probe.median.toFixed(1)}ms</strong>, 1초에
            약 {Math.round(1000 / probe.median)}번 그립니다. 가장 길었던 간격은{" "}
            {probe.longest.toFixed(1)}ms예요.
          </>
        )}
      </p>
      <Button onClick={start} disabled={running} className="mt-4">
        {probe.status === "idle" || running ? "재기" : "다시 재기"}
      </Button>
    </div>
  );
}
