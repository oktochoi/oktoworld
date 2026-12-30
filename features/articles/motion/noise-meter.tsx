"use client";

import { useEffect, useRef, useState } from "react";
import { CameraError, openCamera } from "@/engines/vision/camera";
import { createMotionAnalyzer } from "@/engines/vision/motion";
import { median } from "@/engines/vision/robust";
import { RULES, score } from "./rules";
import { SeriesChart } from "./series-chart";

const WIDTH = 96;
const HEIGHT = 72;
const REGION = { x: 0.1, y: 0.05, width: 0.8, height: 0.95 };
const STEPS = [
  { until: 1500, label: "자리를 잡으세요" },
  { until: 5500, label: "가만히 있으세요(기준 재기)" },
  { until: 9500, label: "계속 가만히 있으세요(오탐 세기)" },
  { until: 13500, label: "상체를 계속 움직이세요(미탐 세기)" },
];
const ERRORS = {
  unsupported: "이 브라우저에서는 카메라를 쓸 수 없습니다.",
  denied: "카메라 권한이 거절되었습니다. 주소창 옆에서 허용한 뒤 다시 눌러 주세요.",
  "no-camera": "연결된 카메라를 찾지 못했습니다.",
  busy: "카메라를 켜지 못했습니다. 다른 프로그램이 쓰고 있는지 확인해 주세요.",
};

interface Row {
  at: number;
  ratio: number;
  exposure: number;
}

const stepAt = (at: number) => STEPS.findIndex(({ until }) => at < until);

/** 내 카메라로 같은 실험을 해 보는 측정 도구. 영상은 재는 동안 메모리에서만 쓴다. */
export function NoiseMeter() {
  const [status, setStatus] = useState<"idle" | "opening" | "running" | "done">("idle");
  const [step, setStep] = useState(0);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => () => stopRef.current?.(), []);

  const start = async () => {
    setError("");
    setStatus("opening");
    let stopped = false;
    let frame = 0;
    let videoFrame = 0;
    let stream: MediaStream | null = null;
    const stop = () => {
      stopped = true;
      cancelAnimationFrame(frame);
      if (videoFrame) videoRef.current?.cancelVideoFrameCallback(videoFrame);
      stream?.getTracks().forEach((track) => track.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
      document.removeEventListener("visibilitychange", hide);
      stopRef.current = null;
    };
    const hide = () => {
      if (!document.hidden) return;
      stop();
      setStatus("idle");
      setError("화면을 벗어나서 측정을 멈추고 카메라를 껐습니다.");
    };
    stopRef.current = stop;
    try {
      const opened = await openCamera();
      stream = opened;
      const video = videoRef.current;
      if (stopped || !video) {
        opened.getTracks().forEach((track) => track.stop());
        return;
      }
      document.addEventListener("visibilitychange", hide);
      video.srcObject = opened;
      await video.play();
      if (stopped) return;

      const canvas = document.createElement("canvas");
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      const analyzer = createMotionAnalyzer({ width: WIDTH, height: HEIGHT });
      const collected: Row[] = [];
      const startedAt = performance.now();
      let lastAt = -Infinity;
      let shown = -1;
      setStatus("running");
      const usesFrameCallback = typeof video.requestVideoFrameCallback === "function";
      const schedule = () => {
        if (usesFrameCallback) videoFrame = video.requestVideoFrameCallback(tick);
        else frame = requestAnimationFrame(tick);
      };
      const tick = () => {
        const at = performance.now() - startedAt;
        const current = stepAt(at);
        if (current < 0) {
          stop();
          setRows(collected);
          setStatus("done");
          return;
        }
        if (current !== shown) setStep((shown = current));
        schedule();
        // 새 장면을 알려 주지 않는 브라우저에서는 같은 그림을 두 번 세지 않게 간격을 둔다.
        if (!usesFrameCallback && at - lastAt < 30) return;
        lastAt = at;
        context.drawImage(video, 0, 0, WIDTH, HEIGHT);
        const reading = analyzer.push(
          context.getImageData(0, 0, WIDTH, HEIGHT).data,
          at,
          REGION,
        );
        if (reading) collected.push({ at, ratio: reading.ratio, exposure: reading.exposure });
      };
      schedule();
    } catch (cause) {
      if (stopped) return;
      stop();
      setStatus("idle");
      setError(ERRORS[cause instanceof CameraError ? cause.kind : "busy"]);
    }
  };

  const used = rows.filter(({ at }) => stepAt(at) >= 1);
  // 신호를 듣고 몸이 바뀌는 데 걸리는 시간은 채점하지 않는다.
  const graded = used.filter(
    ({ at }) => stepAt(at) === 2 || (stepAt(at) === 3 && at > STEPS[2].until + 700),
  );
  const still = used.filter(({ at }) => stepAt(at) === 1).map(({ ratio }) => ratio);
  const ready = status === "done" && still.length > 10 && graded.length > 20;
  const results = ready
    ? RULES.map(({ id, label, threshold }) => {
        const limit = threshold(still);
        return {
          id,
          label,
          limit,
          ...score(
            graded.map(({ ratio }) => ratio > limit),
            graded.map(({ at }) => stepAt(at) === 3),
          ),
        };
      })
    : [];
  const game = results.find(({ id }) => id === "game");

  const save = () => {
    const lines = used.map(
      ({ at, ratio, exposure }) =>
        `${at.toFixed(1)},${["", "calibration", "still", "moving"][stepAt(at)]},${ratio.toFixed(5)},${exposure.toFixed(4)}`,
    );
    const url = URL.createObjectURL(
      new Blob([["ms,phase,ratio,exposure", ...lines].join("\n")], { type: "text/csv" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "motion-noise.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const busy = status === "opening" || status === "running";
  return (
    <div className="my-8 rounded-cover bg-lilac p-5">
      <p className="text-lg font-bold leading-snug">내 카메라의 노이즈 재기</p>
      <p className="mt-1 text-[15px] leading-normal">
        약 14초 걸립니다. 8초쯤 가만히 있다가 4초 동안 움직이면 네 가지 기준을 내 방에서 비교합니다. 영상은 저장하지 않고 다 재면 카메라를 끕니다.
      </p>
      <div className={busy ? "mt-4 flex items-center gap-4" : "hidden"}>
        <video
          ref={videoRef}
          muted
          playsInline
          aria-label="카메라에 비친 내 모습"
          className="aspect-[4/3] w-36 shrink-0 -scale-x-100 rounded-control bg-ink object-cover"
        />
        <p role="status" className="text-lg font-bold leading-snug">
          {status === "opening" ? "카메라를 켜는 중" : STEPS[step].label}
        </p>
      </div>
      {ready && game && (
        <>
          <SeriesChart
            values={used.map(({ ratio }) => ratio)}
            threshold={game.limit}
            guesses={used.map(({ ratio, at }) => stepAt(at) > 1 && ratio > game.limit)}
            truth={used.map(({ at }) => stepAt(at) === 3)}
            split={still.length}
            top={0.2}
            label="측정한 움직임 비율과 게임의 기준"
          />
          <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="기준별 결과">
            <table className="w-full min-w-[420px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-ink">
                  {["방법", "기준", "잘못 잡음", "놓침", "정밀도", "재현율"].map((name) => (
                    <th key={name} scope="col" className="py-2 pr-3 font-bold">{name}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {results.map(({ id, label, limit, fp, fn, precision, recall }) => (
                  <tr key={id} className="border-b border-ink/20">
                    <th scope="row" className="py-2 pr-3 font-semibold">{label}</th>
                    <td className="pr-3">{(limit * 100).toFixed(2)}%</td>
                    <td className="pr-3">{fp}장</td>
                    <td className="pr-3">{fn}장</td>
                    <td className="pr-3">{Math.round(precision * 100)}%</td>
                    <td>{Math.round(recall * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[15px] leading-normal">
            장면 {used.length}장 · 가만히 있을 때의 중앙값 {(median(still) * 100).toFixed(2)}%
          </p>
        </>
      )}
      {status === "done" && !ready && (
        <p role="status" className="mt-3">카메라가 장면을 너무 적게 보내 비교하지 못했습니다. 다시 재 보세요.</p>
      )}
      {error && <p role="alert" className="mt-3 font-semibold">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {busy ? (
          <button
            type="button"
            onClick={() => {
              stopRef.current?.();
              setStatus("idle");
            }}
            className="min-h-11 rounded-control border border-ink px-4 font-bold"
          >
            그만 재기
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void start()}
            className="min-h-11 rounded-control bg-ink px-4 font-bold text-paper"
          >
            {status === "done" ? "다시 재기" : "카메라를 켜고 재기"}
          </button>
        )}
        {ready && (
          <button type="button" onClick={save} className="min-h-11 rounded-control border border-ink px-4 font-bold">
            숫자만 CSV로 저장
          </button>
        )}
      </div>
    </div>
  );
}
