"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  TILE_COUNT,
  createSequenceController,
  initialState,
  type SequenceState,
} from "./controller";

function message({ phase, round, progress }: SequenceState) {
  switch (phase) {
    case "idle":
      return "불이 켜지는 순서를 외우세요";
    case "showing":
      return `${round}칸을 잘 보세요`;
    case "input":
      return `순서대로 누르세요 ${progress}/${round}`;
    case "correct":
      return "맞았어요!";
    case "paused":
      return "화면을 벗어나서 멈췄어요";
    case "over":
      return round > 1
        ? `${round - 1}칸까지 기억했어요`
        : "첫 칸에서 끝났어요";
  }
}

const ACTION: Partial<Record<SequenceState["phase"], string>> = {
  idle: "시작하기",
  paused: "이 순서 다시 보기",
  over: "다시 하기",
};

export function SequenceMemory() {
  const [state, setState] = useState<SequenceState>(initialState);
  const [best, setBest] = useState<number | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<ReturnType<
    typeof createSequenceController
  > | null>(null);

  useEffect(() => {
    // 화면을 떠났다 돌아오면 이전 판이 끝난 상태로 남지 않게 새로 시작한다.
    setState(initialState);
    const controller = createSequenceController({
      random: Math.random,
      render: (next) => {
        setState(next);
        if (next.phase === "over") {
          setBest((previous) => Math.max(previous ?? 0, next.round - 1));
        }
      },
    });
    controllerRef.current = controller;

    const onVisibilityChange = () => {
      if (document.hidden) controller.interrupt();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      controller.dispose();
    };
  }, []);

  const { phase, lit } = state;
  const action = ACTION[phase];
  const text = message(state);

  return (
    <div>
      <div
        ref={boardRef}
        tabIndex={-1}
        role="group"
        aria-label="순서 기억 판"
        className="flex flex-col items-center rounded-panel bg-apricot px-5 py-6 outline-none"
        onKeyDown={(event) => {
          if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) {
            return;
          }
          const tile = Number(event.key) - 1;
          if (Number.isInteger(tile) && tile >= 0 && tile < TILE_COUNT) {
            controllerRef.current?.press(tile);
          }
        }}
      >
        <p role="status" className="text-xl font-extrabold tabular-nums">
          {text}
        </p>
        {/* 화면을 보지 않고도 할 수 있게 켜진 칸의 번호를 읽어 준다. */}
        <p aria-live="assertive" className="sr-only">
          {phase === "showing" && lit !== null && `${lit + 1}번`}
          {phase === "over" && lit !== null && `정답은 ${lit + 1}번이었어요`}
        </p>

        <div className="mt-4 grid w-full max-w-[276px] grid-cols-3 gap-2.5">
          {Array.from({ length: TILE_COUNT }, (_, tile) => (
            <button
              key={tile}
              type="button"
              aria-disabled={phase !== "input"}
              onClick={() => controllerRef.current?.press(tile)}
              className={cn(
                "flex aspect-square touch-manipulation select-none items-start rounded-control p-2 text-[13px] font-semibold leading-none",
                lit === tile ? "bg-lime text-ink" : "bg-ink text-paper/70",
                phase === "input" ? "cursor-pointer" : "cursor-default",
              )}
            >
              <span aria-hidden="true">{tile + 1}</span>
              <span className="sr-only">{tile + 1}번 칸</span>
            </button>
          ))}
        </div>

        <div className="mt-4 flex h-11 items-center">
          {action ? (
            <Button
              className="bg-ink hover:bg-blue"
              onClick={() => {
                // 시작 버튼이 사라져도 키보드 위치를 판 안에 남긴다.
                boardRef.current?.focus({ preventScroll: true });
                controllerRef.current?.start();
              }}
            >
              {action}
            </Button>
          ) : (
            <p className="text-sm">숫자 키 1~9로도 누를 수 있어요</p>
          )}
        </div>
      </div>

      {best !== null && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <p>
            이번 최고 기록{" "}
            <strong className="text-[22px] font-extrabold tabular-nums">
              {best}칸
            </strong>
          </p>
          <Link
            href="/articles/random-numbers"
            className="group flex min-h-11 items-center gap-2 font-semibold text-blue"
          >
            <span className="underline underline-offset-4">
              이 순서는 어떻게 뽑았을까?
            </span>
            <ArrowRight
              className="size-[18px] shrink-0 transition-transform group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </div>
      )}
    </div>
  );
}
