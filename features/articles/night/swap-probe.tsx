"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SCENES } from "@/engines/night/scenes";
import { Action, Lab } from "@/features/articles/gravity/plot";
import { Choice } from "@/features/articles/motion/controls";
import { PICKS, usePair, type Pick } from "./scene";

const W = 960;
const H = 540;
const MODES = [
  { id: "blank", label: "사이에 빈 화면" },
  { id: "cut", label: "바로 바꾸기" },
  { id: "slow", label: "12초에 걸쳐 서서히" },
] as const;
type Mode = (typeof MODES)[number]["id"];
interface Result {
  mode: Mode;
  name: string;
  seconds: number | null;
}
/** 같은 그림을 두 번씩, 240ms 보이고 80ms 비운다. Rensink 외(1997)의 순서와 같다. */
const SHOW = 240;
const BLANK = 80;

/** 1번 글: 같은 변화를 빈 화면, 바로 바꾸기, 서서히 바꾸기로 보여 주고 찾는 시간을 잰다. */
export function SwapProbe() {
  const [mode, setMode] = useState<Mode>("blank");
  const [pick, setPick] = useState<Pick | null>(null);
  const [state, setState] = useState<"idle" | "running" | "done">("idle");
  const [wrong, setWrong] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const { pair, failed } = usePair(pick, W, H);
  const canvas = useRef<HTMLCanvasElement>(null);
  const began = useRef(0);
  const left = useRef<Pick[]>([]);

  const finish = useCallback(
    (seconds: number | null) => {
      if (!pick) return;
      setState("done");
      setResults((list) => [...list, { mode, name: pick.name, seconds }]);
    },
    [mode, pick],
  );

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context || !pair) return;
    if (state === "done") {
      const [x, y, w, h] = SCENES[pair.pick.room].patches[pair.pick.frame].focus;
      context.globalAlpha = 1;
      context.drawImage(pair.after, 0, 0);
      context.strokeStyle = "#FFB44D";
      context.lineWidth = 5;
      context.strokeRect(x * W - 12, y * H - 12, w * W + 24, h * H + 24);
      return;
    }
    if (state !== "running") return;
    // 빈 화면은 그림의 평균 색이라 번쩍이지 않는다.
    const small = document.createElement("canvas");
    small.width = small.height = 1;
    const mix = small.getContext("2d")!;
    mix.imageSmoothingQuality = "high";
    mix.drawImage(pair.before, 0, 0, 1, 1);
    const [r, g, b] = mix.getImageData(0, 0, 1, 1).data;
    let frame = 0;
    began.current = performance.now();
    const tick = (now: number) => {
      const t = now - began.current;
      if (t > 60000) {
        finish(null);
        return;
      }
      context.globalAlpha = 1;
      if (mode === "slow") {
        context.drawImage(pair.before, 0, 0);
        context.globalAlpha = Math.min(1, t / 12000);
        context.drawImage(pair.after, 0, 0);
      } else {
        const slot = Math.floor(t / (SHOW + BLANK));
        const blank = mode === "blank" && t % (SHOW + BLANK) > SHOW;
        if (blank) {
          context.fillStyle = `rgb(${r},${g},${b})`;
          context.fillRect(0, 0, W, H);
        } else context.drawImage(slot % 4 < 2 ? pair.before : pair.after, 0, 0);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [pair, state, mode, finish]);

  const start = () => {
    if (!left.current.length) left.current = [...PICKS].sort(() => Math.random() - 0.5);
    let next = left.current.pop()!;
    if (next === pick && left.current.length) next = left.current.pop()!;
    setWrong(0);
    setPick(next);
    setState("running");
  };
  const guess = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (state !== "running" || !pair) return;
    const area = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - area.left) / area.width;
    const py = (event.clientY - area.top) / area.height;
    const [x, y, w, h] = SCENES[pair.pick.room].patches[pair.pick.frame].focus;
    if (px > x - 0.035 && px < x + w + 0.035 && py > y - 0.06 && py < y + h + 0.06) finish((performance.now() - began.current) / 1000);
    else setWrong((n) => n + 1);
  };
  const last = results.at(-1);
  return (
    <Lab title="무엇이 달라지고 있나요?" note="두 장면이 번갈아 나옵니다. 달라지는 곳을 찾으면 그 자리를 누르세요. 세 가지 방법을 모두 해 보면 차이가 느껴집니다. 화면이 계속 깜빡이므로 깜빡임에 민감하면 '서서히'만 골라 주세요.">
      <Choice label="바꾸는 방법" options={MODES} value={mode} disabled={state === "running"} onChange={setMode} />
      <div className="relative mt-3 overflow-hidden rounded-control bg-[#0B0D10]">
        <canvas ref={canvas} width={W} height={H} role="img" aria-label={state === "done" ? `정답: ${pick?.name}` : "정상 장면과 한 곳이 달라진 장면이 번갈아 나온다"} onPointerDown={guess} className="block aspect-video w-full touch-manipulation" />
        {state === "idle" && <p className="absolute inset-0 grid place-items-center px-4 text-center font-semibold text-white">시작을 누르면 CCTV 장면이 나옵니다</p>}
        {state === "running" && !pair && <p className="absolute inset-0 grid place-items-center text-white">{failed ? "그림을 불러오지 못했습니다" : "불러오는 중"}</p>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Action onClick={start} disabled={state === "running" && !failed}>{state === "done" ? "다음 장면" : "시작"}</Action>
        {state === "running" && pair && <Action onClick={() => finish(null)}>못 찾겠어요</Action>}
        <p role="status" className="font-semibold tabular-nums">
          {state === "running" ? (wrong ? `그곳은 그대로입니다. ${wrong}번 틀림` : "") : state === "done" && last ? `${last.name}. ${last.seconds === null ? "찾지 못함" : `${last.seconds.toFixed(1)}초`}` : ""}
        </p>
      </div>
      {results.length > 0 && (
        <ul className="mt-3 grid gap-1 tabular-nums sm:grid-cols-3">
          {MODES.map(({ id, label }) => {
            const mine = results.filter((r) => r.mode === id);
            const found = mine.flatMap((r) => (r.seconds === null ? [] : [r.seconds]));
            return (
              <li key={id} className="leading-snug">
                <strong>{label}</strong>
                <br />
                {mine.length ? `${mine.length}번 가운데 ${found.length}번 찾음${found.length ? `, 평균 ${(found.reduce((a, b) => a + b, 0) / found.length).toFixed(1)}초` : ""}` : "아직 안 함"}
              </li>
            );
          })}
        </ul>
      )}
    </Lab>
  );
}
