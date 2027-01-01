"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ShareButton } from "@/components/content/share-button";
import { SoundToggle } from "@/components/content/sound-toggle";
import { Button } from "@/components/ui/button";
import { createSynth, type Synth } from "@/engines/audio/synth";
import { recordScore } from "@/lib/record-score";
import { keep, readKept } from "@/features/games/keep";
import { LeaveButton, useImmersion } from "@/features/games/shell";
import { cn } from "@/lib/utils";
import { isPlaying, playEnd, playStart } from "@/lib/track";
import { createReactionController, type ReactionState } from "./controller";
import { summarize } from "./report";

const ROUNDS = 5;
/** 마지막 기록을 읽을 시간을 준 뒤 결과로 넘어간다. */
const REPORT_DELAY_MS = 1100;

type Phase = ReactionState["phase"];

const STAGE: Record<Phase, string> = {
  idle: "bg-blue text-white",
  waiting: "bg-ink text-paper",
  signal: "bg-lime text-ink",
  early: "bg-apricot text-ink",
  result: "bg-blue text-white",
};
const DOME: Record<Phase, string> = {
  idle: "fill-lime",
  waiting: "fill-[#3A3D4E]",
  signal: "fill-blue",
  early: "fill-ink",
  result: "fill-lime",
};

function message(state: ReactionState, round: number) {
  switch (state.phase) {
    case "idle":
      return state.interrupted
        ? {
            title: "측정을 멈췄어요",
            hint: "화면을 벗어나서 이번 기록은 버렸어요. 누르면 이어서 해요.",
          }
        : { title: "눌러서 시작", hint: "다섯 번 재고 평균을 냅니다" };
    case "waiting":
      return { title: "기다리세요", hint: "화면이 라임색으로 바뀌면 바로!" };
    case "signal":
      return { title: "지금!", hint: "누르세요" };
    case "early":
      return {
        title: "너무 빨랐어요",
        hint: "신호 전에 눌러서 기록하지 않았어요. 누르면 다시 해요.",
      };
    case "result":
      return {
        title: `${Math.round(state.ms)}ms`,
        hint: round < ROUNDS ? "누르면 다음 번으로" : "결과를 정리하고 있어요",
      };
  }
}

export function ReactionTime() {
  const [state, setState] = useState<ReactionState>({
    phase: "idle",
    interrupted: false,
  });
  const [records, setRecords] = useState<number[]>([]);
  const [showReport, setShowReport] = useState(false);
  const [muted, setMuted] = useState(false);
  const synthRef = useRef<Synth | null>(null);
  const stageRef = useRef<HTMLButtonElement>(null);
  const controllerRef = useRef<ReturnType<
    typeof createReactionController
  > | null>(null);
  /** 이미 처리한 누르기에서 뒤따라오는 click을 무시한다. */
  const pressHandled = useRef(false);
  /** 이 브라우저에서 가장 빨랐던 평균. 0이면 아직 없다. */
  const [best, setBest] = useState(0);
  const loaded = useRef(false);
  useImmersion(state.phase === "waiting", useCallback(() => controllerRef.current?.interrupt(), []));

  useEffect(() => {
    const kept = readKept("reaction-time", { best: 0, muted: false });
    setBest(kept.best);
    setMuted(kept.muted);
    const synth = createSynth();
    const controller = createReactionController({
      now: () => performance.now(),
      random: Math.random,
      onNextFrame: (callback) => {
        const id = requestAnimationFrame(callback);
        return () => cancelAnimationFrame(id);
      },
      render: (next) => {
        if (next.phase === "signal") {
          // 신호에는 소리를 내지 않는다. 귀로 반응하면 다른 측정이 된다.
          flushSync(() => setState(next));
          return;
        }
        setState(next);
        if (next.phase === "result") {
          setRecords((previous) => [...previous, next.ms]);
          synth.tone(180, { type: "triangle", slideTo: 90, duration: 0.12 });
          synth.tone(880, { delay: 0.06, duration: 0.25, volume: 0.08 });
        } else if (next.phase === "early") {
          synth.tone(150, { type: "sawtooth", duration: 0.3, volume: 0.05 });
        }
      },
    });
    synthRef.current = synth;
    controllerRef.current = controller;

    const onVisibilityChange = () => {
      if (document.hidden) controller.interrupt();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", controller.interrupt);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", controller.interrupt);
      controller.interrupt();
      synth.dispose();
    };
  }, []);

  useEffect(() => {
    synthRef.current?.setMuted(muted);
    if (loaded.current) keep("reaction-time", { ...readKept("reaction-time", { best: 0, muted: false }), muted });
    loaded.current = true;
  }, [muted]);

  const complete = records.length >= ROUNDS;
  useEffect(() => {
    if (!complete) return;
    const { average } = summarize(records);
    recordScore("reaction-time", average);
    playEnd("complete", { score: average });
    const kept = readKept("reaction-time", { best: 0, muted: false });
    if (!kept.best || average < kept.best) keep("reaction-time", { ...kept, best: average });
    const timer = setTimeout(() => setShowReport(true), REPORT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [complete, records]);

  const press = () => {
    if (complete) return;
    // 나갔다 돌아와 이어서 재도 끝을 셀 수 있게 한다.
    if (!isPlaying()) playStart();
    synthRef.current?.unlock();
    controllerRef.current?.press();
  };

  const restart = () => {
    playStart();
    flushSync(() => {
      setRecords([]);
      setBest(readKept("reaction-time", { best: 0 }).best);
      setShowReport(false);
    });
    stageRef.current?.focus({ preventScroll: true });
    synthRef.current?.unlock();
    controllerRef.current?.press();
  };

  if (showReport) return <Report records={records} before={best} onRestart={restart} />;

  const { phase } = state;
  const measuring = phase === "waiting" || phase === "signal";
  const { title, hint } = message(state, records.length);
  const pressed = phase === "result" || phase === "early";

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-panel [[data-immersed]>&>button]:h-full",
        STAGE[phase],
        phase !== "signal" && phase !== "early" && "on-dark",
      )}
    >
      <button
        ref={stageRef}
        type="button"
        className="flex h-[min(440px,calc(100svh-268px))] min-h-[340px] w-full touch-manipulation select-none flex-col items-center rounded-panel px-5 pt-16 text-center focus-visible:outline-offset-[-6px]"
        onPointerDown={(event) => {
          pressHandled.current = false;
          // 시작은 click으로 받아 스크롤하려던 터치를 누르기로 세지 않는다.
          if (!measuring || !event.isPrimary || event.button !== 0) return;
          pressHandled.current = true;
          press();
        }}
        onKeyDown={(event) => {
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          if (!event.repeat) press();
        }}
        onKeyUp={(event) => {
          if (event.key === " ") event.preventDefault();
        }}
        onClick={() => {
          if (pressHandled.current) {
            pressHandled.current = false;
            return;
          }
          press();
        }}
        onContextMenu={(event) => {
          if (measuring) event.preventDefault();
        }}
      >
        <span
          className={cn(
            "font-extrabold leading-none tracking-tight",
            phase === "result"
              ? "text-[80px]"
              : phase === "signal"
                ? "text-[72px]"
                : "text-[38px]",
          )}
        >
          {title}
        </span>
        <span className="mt-3">{hint}</span>

        <svg
          viewBox="0 0 400 220"
          aria-hidden="true"
          className="mt-auto w-full max-w-[380px] shrink-0"
        >
          {(phase === "signal" || phase === "idle") && (
            <g
              strokeWidth="8"
              strokeLinecap="round"
              className={phase === "signal" ? "stroke-ink" : "stroke-white"}
            >
              <path d="M200 36V8M148 46L136 20M252 46l12-26M104 78L82 58M296 78l22-20" />
            </g>
          )}
          <path
            d="M118 146a82 82 0 0 1 164 0z"
            className={cn("buzzer-dome", DOME[phase])}
            style={pressed ? { transform: "scaleY(0.45)" } : undefined}
          />
          <rect
            x="98"
            y="142"
            width="204"
            height="28"
            rx="10"
            className={phase === "waiting" ? "fill-[#5B5E73]" : "fill-paper"}
          />
          <rect
            x="66"
            y="170"
            width="268"
            height="70"
            rx="16"
            className={phase === "waiting" ? "fill-[#2A2D3C]" : "fill-ink"}
          />
          <circle
            cx="102"
            cy="198"
            r="7"
            className={cn(
              "fill-apricot",
              phase === "waiting" && "animate-pulse",
            )}
          />
        </svg>
      </button>

      <ol
        aria-label="측정 기록"
        className="pointer-events-none absolute left-3 top-2 flex items-center gap-1.5"
      >
        {Array.from({ length: ROUNDS }, (_, index) => (
          <li
            key={index}
            className={cn(
              "flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 text-[13px] font-semibold tabular-nums",
              records[index] !== undefined
                ? "bg-paper text-ink"
                : "border border-current opacity-60",
            )}
          >
            <span className="sr-only">{index + 1}번째 </span>
            {records[index] !== undefined
              ? Math.round(records[index])
              : index + 1}
          </li>
        ))}
      </ol>
      <div className="absolute right-2 top-2 flex">
        <LeaveButton />
        <SoundToggle muted={muted} onChange={setMuted} />
      </div>
      <p role="status" className="sr-only">
        {title} {hint}
      </p>
    </div>
  );
}

function Report({
  records,
  before,
  onRestart,
}: {
  records: number[];
  /** 지금까지 가장 빨랐던 평균. */
  before: number;
  onRestart: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  const report = summarize(records);
  const average = Math.round(report.average);
  // 눈금은 100ms 단위로 기록을 모두 담는다.
  const min = Math.min(100, Math.floor(report.fastest / 100) * 100);
  const max = Math.max(400, Math.ceil((report.slowest + 1) / 100) * 100);
  const position = (value: number) => ((value - min) / (max - min)) * 100;
  const step = max - min > 800 ? Math.ceil((max - min) / 500) * 100 : 100;
  const ticks = [];
  for (let tick = min; tick <= max; tick += step) ticks.push(tick);

  return (
    <div className="on-dark flex flex-col justify-center overflow-y-auto rounded-panel bg-blue px-5 py-7 text-white md:px-10 md:py-9 [[data-immersed]>&]:md:px-[max(40px,calc(50vw-420px))]">
      <h2 ref={headingRef} tabIndex={-1} className="outline-none">
        <span className="block font-semibold">다섯 번 평균</span>
        <span className="block text-[64px] font-extrabold leading-none md:text-[80px]">
          {average}ms
        </span>
      </h2>
      <p className="mt-3 max-w-[36em] md:text-lg">
        시속 100km로 달리는 차가 {report.carMeters.toFixed(1)}m를 가는
        시간이에요.
      </p>
      <p className="mt-1 font-semibold text-lime">
        {!before ? "첫 기록이에요. 이제 이 숫자를 줄여 볼까요?" : average < Math.round(before) ? `지난 최고 ${Math.round(before)}ms보다 ${Math.round(before) - average}ms 빨라졌어요` : `내 최고 기록 ${Math.round(before)}ms까지 ${average - Math.round(before)}ms 남았어요`}
      </p>

      <div className="relative mx-3 mb-12 mt-14 h-10 border-b-2 border-white/60">
        {records.map((record, index) => (
          <span
            key={index}
            className="report-dot absolute bottom-2 size-5 -translate-x-1/2 rounded-full bg-lime ring-2 ring-blue"
            style={{
              left: `${position(record)}%`,
              animationDelay: `${index * 90}ms`,
            }}
          >
            <span className="sr-only">
              {index + 1}번째 {Math.round(record)}ms
            </span>
          </span>
        ))}
        <span
          aria-hidden="true"
          className="absolute -top-5 bottom-0 w-0.5 bg-white"
          style={{ left: `${position(report.average)}%` }}
        >
          <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[13px] font-semibold">
            평균
          </span>
        </span>
        {ticks.map((tick) => (
          <span
            key={tick}
            aria-hidden="true"
            className="absolute top-full mt-2 -translate-x-1/2 whitespace-nowrap text-[13px] tabular-nums"
            style={{ left: `${position(tick)}%` }}
          >
            {tick}
          </span>
        ))}
      </div>

      <dl className="flex flex-wrap gap-x-10 gap-y-3 tabular-nums">
        {[
          ["가장 빠를 때", report.fastest],
          ["가장 느릴 때", report.slowest],
          ["둘의 차이", report.spread],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm">{label}</dt>
            <dd className="text-[22px] font-extrabold leading-tight">
              {Math.round(Number(value))}ms
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-7 flex flex-wrap items-center gap-2">
        <Button variant="signal" onClick={onRestart}>
          다시 하기
        </Button>
        <ShareButton
          variant="onDark"
          text={`반응속도 테스트 다섯 번 평균 ${average}ms, 가장 빠를 때 ${Math.round(report.fastest)}ms.`}
        />
        <LeaveButton />
        <Link
          href="/articles/browser-timing"
          className="group flex min-h-11 items-center gap-2 font-semibold md:ml-auto"
        >
          <span className="underline underline-offset-4">
            브라우저는 이 시간을 어떻게 쟀을까?
          </span>
          <ArrowRight
            className="size-[18px] shrink-0 transition-transform group-hover:translate-x-1"
            aria-hidden="true"
          />
        </Link>
      </div>
    </div>
  );
}
