"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/utils";
import { createReactionController, type ReactionState } from "./controller";

const SURFACE: Record<ReactionState["phase"], string> = {
  idle: "bg-blue text-white on-dark",
  waiting: "bg-ink text-paper on-dark",
  signal: "bg-lime text-ink",
  early: "bg-apricot text-ink",
  result: "bg-blue text-white on-dark",
};

function message(state: ReactionState): { title: string; hint: string } {
  switch (state.phase) {
    case "idle":
      return state.interrupted
        ? {
            title: "측정을 멈췄어요",
            hint: "화면을 벗어나서 이번 기록은 버렸어요. 누르면 다시 시작해요.",
          }
        : {
            title: "눌러서 시작",
            hint: "터치, 마우스, 스페이스바, 엔터를 쓸 수 있어요.",
          };
    case "waiting":
      return {
        title: "기다리세요",
        hint: "라임색으로 바뀌면 바로 누르세요.",
      };
    case "signal":
      return { title: "지금 누르세요!", hint: "" };
    case "early":
      return {
        title: "너무 빨랐어요",
        hint: "신호 전에 눌러서 기록하지 않았어요. 누르면 다시 시작해요.",
      };
    case "result":
      return {
        title: `${Math.round(state.ms)}ms`,
        hint: "누르면 다시 잽니다.",
      };
  }
}

export function ReactionTime() {
  const [state, setState] = useState<ReactionState>({
    phase: "idle",
    interrupted: false,
  });
  const [records, setRecords] = useState<number[]>([]);
  const controllerRef = useRef<ReturnType<
    typeof createReactionController
  > | null>(null);
  /** 이미 처리한 누르기에서 뒤따라오는 click을 무시한다. */
  const pressHandled = useRef(false);

  useEffect(() => {
    const controller = createReactionController({
      now: () => performance.now(),
      random: Math.random,
      onNextFrame: (callback) => {
        const id = requestAnimationFrame(callback);
        return () => cancelAnimationFrame(id);
      },
      render: (next) => {
        if (next.phase === "signal") {
          flushSync(() => setState(next));
          return;
        }
        setState(next);
        if (next.phase === "result") {
          setRecords((previous) => [...previous, next.ms]);
        }
      },
    });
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
    };
  }, []);

  const measuring = state.phase === "waiting" || state.phase === "signal";
  const { title, hint } = message(state);

  return (
    <div>
      <button
        type="button"
        className={cn(
          "flex min-h-[340px] w-full touch-manipulation select-none flex-col items-center justify-center rounded-panel px-6 py-10 text-center transition-none md:min-h-[440px]",
          SURFACE[state.phase],
        )}
        onPointerDown={(event) => {
          pressHandled.current = false;
          // 시작은 click으로 받아 스크롤하려던 터치를 누르기로 세지 않는다.
          if (!measuring || !event.isPrimary || event.button !== 0) return;
          pressHandled.current = true;
          controllerRef.current?.press();
        }}
        onKeyDown={(event) => {
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          if (!event.repeat) controllerRef.current?.press();
        }}
        onKeyUp={(event) => {
          if (event.key === " ") event.preventDefault();
        }}
        onClick={() => {
          if (pressHandled.current) {
            pressHandled.current = false;
            return;
          }
          controllerRef.current?.press();
        }}
        onContextMenu={(event) => {
          if (measuring) event.preventDefault();
        }}
      >
        <span
          className={cn(
            "font-extrabold leading-tight tracking-tight",
            state.phase === "result"
              ? "text-[clamp(64px,14vw,120px)] tabular-nums"
              : "text-[clamp(36px,7vw,64px)]",
          )}
        >
          {title}
        </span>
        <span className="mt-3 min-h-[1.65em] md:text-lg">{hint}</span>
      </button>

      <p role="status" className="sr-only">
        {title} {hint}
      </p>

      {records.length > 0 && <Records records={records} />}
    </div>
  );
}

function Records({ records }: { records: number[] }) {
  const recent = records.slice(-5);
  const average =
    recent.reduce((sum, record) => sum + record, 0) / recent.length;
  const stats = [
    { label: "가장 빠른 기록", value: Math.min(...records) },
    { label: `최근 ${recent.length}번 평균`, value: average },
  ];

  return (
    <div className="mt-6 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
      <dl className="flex gap-10">
        {stats.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-[28px] font-extrabold tabular-nums leading-tight">
              {Math.round(value)}ms
            </dd>
          </div>
        ))}
      </dl>
      <Link
        href="/articles/browser-timing"
        className="group flex min-h-11 items-center gap-2 font-semibold text-blue"
      >
        <span className="underline underline-offset-4">
          브라우저는 이 시간을 어떻게 잴까?
        </span>
        <ArrowRight
          className="size-[18px] shrink-0 transition-transform group-hover:translate-x-1"
          aria-hidden="true"
        />
      </Link>
    </div>
  );
}
