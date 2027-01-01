"use client";

import { ArrowRight, Download } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ShareButton } from "@/components/content/share-button";
import { SoundToggle } from "@/components/content/sound-toggle";
import { Button } from "@/components/ui/button";
import type { Synth } from "@/engines/audio/synth";
import { recordScore } from "@/lib/record-score";
import { cn } from "@/lib/utils";
import { playEnd, playStart } from "@/lib/track";
import { keep, readKept } from "../keep";
import { FullButton, LeaveButton, useImmersion, useStage } from "../shell";
import { createVoice } from "../voice";
import { drawConstellation } from "./constellation-image";
import {
  MAX_CHANCES,
  createSequenceController,
  initialState,
  type GameState,
} from "./controller";
import {
  SKY_SIZE,
  STAR_COUNT,
  constellationName,
  createSky,
  seededRandom,
  starTone,
  type Star,
} from "./sky";

const FIRST_SKY = createSky(seededRandom(11));
/** 시작 전에 어떤 게임인지 보여 주는 예시 별자리. */
const DEMO = [3, 1, 5, 7, 4];

const DUST = (() => {
  const random = seededRandom(5);
  return Array.from({ length: 90 }, () => ({
    x: Math.round(random() * 1200),
    y: Math.round(random() * 560),
    r: random() > 0.85 ? 1.8 : 1,
    twinkle: random() > 0.8,
  }));
})();

function message(state: GameState) {
  const { phase, sequence, progress, chances, recovered } = state;
  switch (phase) {
    case "idle":
      return "별이 켜지는 순서를 기억하세요";
    case "showing":
      return `별 ${sequence.length}개를 잘 보세요`;
    case "input":
      return `순서대로 이어 주세요 ${progress}/${sequence.length}`;
    case "correct":
      return recovered ? "이어졌어요! 기회 하나를 되찾았어요" : "이어졌어요!";
    case "wrong":
      return `그 별이 아니에요. 기회 ${chances}번 남음`;
    case "paused":
      return "화면을 벗어나서 멈췄어요";
    case "over":
      return constellationName(sequence);
  }
}

function playSound(synth: Synth, state: GameState, previous: GameState) {
  if (state.phase === "wrong" || state.phase === "over") {
    if (previous.phase === "input") {
      synth.tone(196, { type: "triangle", slideTo: 98, duration: 0.5 });
    }
    return;
  }
  if (state.lit !== null && state.lit !== previous.lit) {
    synth.tone(starTone(state.lit), { duration: 0.5 });
  }
  if (state.phase === "correct" && previous.phase === "input") {
    [523.25, 659.25, 783.99, 1046.5].forEach((note, index) =>
      synth.tone(note, { delay: 0.16 + index * 0.08, volume: 0.09 }),
    );
  }
}

export function SequenceMemory() {
  const [state, setState] = useState<GameState>(initialState);
  const [stars, setStars] = useState<readonly Star[]>(FIRST_SKY);
  const [best, setBest] = useState(0);
  const [muted, setMuted] = useState(false);
  const [before, setBefore] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);
  const frame = useStage(boardRef);
  const synthRef = useRef<Synth | null>(null);
  const controllerRef = useRef<ReturnType<
    typeof createSequenceController
  > | null>(null);

  useEffect(() => {
    setState(initialState);
    const kept = readKept("sequence-memory", { best: 0, muted: false });
    setBest(kept.best);
    setBefore(kept.best);
    setMuted(kept.muted);
    const synth = createVoice();
    const controller = createSequenceController({
      random: Math.random,
      render: (next, previous) => {
        setState(next);
        // 새 순서에는 새 밤하늘을 쓴다. 틀려서 다시 볼 때는 그대로 둔다.
        if (next.sequence !== previous.sequence) {
          setStars(createSky(Math.random));
        }
        setBest((value) => Math.max(value, next.score));
        if (next.phase === "over" && previous.phase !== "over") {
          recordScore("sequence-memory", next.score);
          playEnd("fail", { score: next.score, stage: next.level, failPoint: "wrong_order" });
        }
        playSound(synth, next, previous);
      },
    });
    synthRef.current = synth;
    controllerRef.current = controller;

    const onVisibilityChange = () => {
      if (document.hidden) controller.interrupt();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      controller.dispose();
      synth.dispose();
    };
  }, []);

  useEffect(() => {
    synthRef.current?.setMuted(muted);
  }, [muted]);
  useEffect(() => {
    if (best > 0 || muted) keep("sequence-memory", { best, muted });
  }, [best, muted]);

  const { phase, level, sequence, progress, lit, missed, chances, score } =
    state;
  const over = phase === "over";
  useImmersion(phase !== "idle" && phase !== "paused" && !over, useCallback(() => controllerRef.current?.interrupt(), []));
  const text = message(state);

  /** 지금 화면에 그릴 선이 지나는 별. */
  const path =
    phase === "idle"
      ? DEMO
      : phase === "showing"
        ? sequence.slice(Math.max(0, progress - 2), progress)
        : phase === "input" || phase === "correct"
          ? sequence.slice(0, progress)
          : over
            ? sequence
            : [];

  const start = () => {
    synthRef.current?.unlock();
    setBefore(best);
    // 시작 버튼이 사라져도 키보드 위치를 판 안에 남긴다.
    boardRef.current?.focus({ preventScroll: true });
    playStart();
    controllerRef.current?.start();
  };

  return (
      <div
        ref={boardRef}
        tabIndex={-1}
        role="group"
        aria-label="별자리 판"
        className="on-dark relative flex flex-col overflow-y-auto overflow-x-hidden rounded-panel bg-ink text-paper outline-none"
        onKeyDown={(event) => {
          if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) {
            return;
          }
          const star = Number(event.key) - 1;
          if (Number.isInteger(star) && star >= 0 && star < STAR_COUNT) {
            controllerRef.current?.press(star);
          }
        }}
      >
        <svg
          viewBox="0 0 1200 560"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="absolute inset-0 size-full"
        >
          {DUST.map(({ x, y, r, twinkle }) => (
            <circle
              key={`${x}-${y}`}
              cx={x}
              cy={y}
              r={r}
              fill="#8D91A8"
              className={twinkle ? "star-twinkle" : undefined}
            />
          ))}
        </svg>

        <div aria-hidden="true" className={cn("sky-veil pointer-events-none absolute inset-0 transition-opacity duration-500", phase === "correct" || over ? "opacity-100" : "opacity-60")} />
        {phase === "correct" && <span key={level} aria-hidden="true" className="sky-shoot pointer-events-none absolute left-[12%] top-[14%]" />}

        <div className="relative flex shrink-0 items-center justify-between py-2 pl-3 pr-2">
          <LeaveButton />
          <div
            role="img"
            aria-label={`남은 기회 ${chances}번`}
            className="mr-auto flex gap-1.5 pl-2"
          >
            {Array.from({ length: MAX_CHANCES }, (_, index) => (
              <svg key={index} viewBox="0 0 24 24" className="size-[18px]">
                <path
                  d="M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"
                  className={index < chances ? "fill-lime" : "fill-paper/20"}
                />
              </svg>
            ))}
          </div>
          <div className="flex items-center gap-2 tabular-nums">
            {best > 0 && (
              <span className="text-sm text-paper/80">최고 레벨 {best}</span>
            )}
            {level > 0 && <span className="font-bold">레벨 {level}</span>}
            <SoundToggle muted={muted} onChange={setMuted} />
            <FullButton stage={frame} />
          </div>
        </div>

        <p
          role="status"
          className={cn(
            "relative px-5 text-center font-extrabold leading-snug tabular-nums",
            over ? "text-[28px] text-lime" : "text-xl",
          )}
        >
          {text}
        </p>
        <p aria-live="assertive" className="sr-only">
          {phase === "showing" && lit !== null && `${lit + 1}번`}
        </p>

        <div className={cn("relative mx-auto aspect-square w-full shrink-0", frame.immersed ? cn("my-auto", over ? "max-w-[min(560px,calc(100dvh-330px))] md:max-w-[min(560px,calc(100dvh-280px))] [@media(max-height:480px)]:max-w-[150px]" : "max-w-[min(620px,calc(100dvh-170px))]") : "max-w-[min(400px,calc(100svh-420px))] min-w-[250px]")}>
          <svg
            viewBox={`0 0 ${SKY_SIZE} ${SKY_SIZE}`}
            aria-hidden="true"
            className={cn("absolute inset-0 size-full", (phase === "idle" || phase === "paused") && "opacity-50")}
          >
            {path.slice(1).map((star, index) => {
              const from = stars[path[index]];
              const to = stars[star];
              return (
                <line
                  key={`${phase === "showing" ? progress : index}-${star}`}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  pathLength={1}
                  strokeWidth={phase === "correct" || over ? 4 : 3}
                  strokeLinecap="round"
                  className={cn(
                    "star-line",
                    phase === "showing" ? "stroke-paper/70" : "stroke-lime",
                  )}
                  style={
                    over || phase === "idle"
                      ? { animationDelay: `${index * 140}ms` }
                      : undefined
                  }
                />
              );
            })}
            {stars.map(({ x, y, radius }, star) => {
              const joined = path.includes(star) && phase !== "showing";
              const bright = lit === star;
              return (
                <g key={star}>
                  {bright && (
                    <>
                      <circle cx={x} cy={y} r="24" className="fill-lime/25" />
                      <circle
                        cx={x}
                        cy={y}
                        r="24"
                        fill="none"
                        strokeWidth="2.5"
                        className="star-ring stroke-lime"
                      />
                    </>
                  )}
                  {missed === star && (
                    <circle
                      cx={x}
                      cy={y}
                      r="20"
                      fill="none"
                      strokeWidth="3"
                      strokeDasharray="6 6"
                      className="stroke-apricot"
                    />
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={bright ? radius + 6 : joined ? radius + 2 : radius}
                    className={
                      bright || joined
                        ? "fill-lime"
                        : missed === star
                          ? "fill-apricot"
                          : "fill-paper"
                    }
                  />
                </g>
              );
            })}
          </svg>

          {!over &&
            stars.map(({ x, y }, star) => (
              <button
                key={star}
                type="button"
                aria-disabled={phase !== "input"}
                // 빠르게 이어 누를 수 있게 손을 떼기 전에 반응한다.
                onPointerDown={(event) => {
                  if (event.isPrimary && event.button === 0) {
                    controllerRef.current?.press(star);
                  }
                }}
                // 키보드와 보조 기기가 만드는 click만 받는다.
                onClick={(event) => {
                  if (event.detail === 0) controllerRef.current?.press(star);
                }}
                className={cn(
                  "group absolute size-[17%] min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 touch-manipulation select-none rounded-full",
                  phase === "input"
                    ? "cursor-pointer hover:bg-white/10"
                    : "cursor-default",
                )}
                style={{
                  left: `${(x / SKY_SIZE) * 100}%`,
                  top: `${(y / SKY_SIZE) * 100}%`,
                }}
              >
                <span
                  aria-hidden="true"
                  className="absolute right-2 top-1.5 hidden text-xs text-paper/60 md:block"
                >
                  {star + 1}
                </span>
                <span className="sr-only">{star + 1}번 별</span>
              </button>
            ))}

          {(phase === "idle" || phase === "paused") && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Button variant="signal" size="lg" onClick={start}>
                {phase === "idle" ? "시작하기" : "이어서 하기"}
              </Button>
            </div>
          )}
        </div>

        <div className={cn("relative flex min-h-5 flex-col items-center justify-center gap-3 px-5 pb-6")}>
          {over ? (
            <Result
              stars={stars}
              sequence={sequence}
              score={score}
              before={before}
              wrongAt={progress}
              onRestart={start}
            />
          ) : (
            <p className="hidden text-sm text-paper/70 [@media(pointer:fine)]:md:block">
              별 옆의 숫자 키로도 누를 수 있어요
            </p>
          )}
        </div>
      </div>
  );
}

function Result({
  stars,
  sequence,
  score,
  before,
  wrongAt,
  onRestart,
}: {
  stars: readonly Star[];
  sequence: readonly number[];
  score: number;
  /** 이 판을 시작하기 전의 최고 레벨. */
  before: number;
  /** 몇 번째 별에서 틀렸는가. 0부터 센다. */
  wrongAt: number;
  onRestart: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const name = constellationName(sequence);
  const summary =
    score > 0
      ? `레벨 ${score}까지 이었어요`
      : "첫 별자리를 잇다가 끝났어요";

  const save = async () => {
    setFailed(false);
    try {
      const blob = await drawConstellation({
        stars,
        sequence,
        name,
        caption: `${summary} · OKTO WORLD`,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${name}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setFailed(true);
    }
  };

  return (
    <>
      <p className="text-center">
        {summary}. {sequence.length}개 가운데 {wrongAt + 1}번째 별에서 길이 갈렸어요.
      </p>
      <p className="-mt-2 text-center text-sm font-semibold text-lime">
        {score > before && before > 0 ? `지난 최고 레벨 ${before}을 넘었어요!` : score > before ? "첫 기록이에요" : score === before ? "최고 레벨과 같아요. 하나만 더!" : `최고 레벨 ${before}까지 ${before - score}레벨 남았어요`}
      </p>
      <div className="flex w-full flex-wrap items-center justify-center gap-2">
        <Button variant="signal" size="lg" className="text-lg max-md:w-full max-md:max-w-[320px] md:min-w-[220px]" onClick={onRestart}>
          다시 하기
        </Button>
        <Button variant="onDark" onClick={save}>
          <Download aria-hidden="true" />
          별자리 저장
        </Button>
        <ShareButton
          variant="onDark"
          text={`${name}를 만들었어요. ${summary}.`}
        />
      </div>
      {failed && (
        <p role="alert" className="text-apricot">
          이미지를 만들지 못했어요. 화면을 캡처해 주세요.
        </p>
      )}
      <Link
        href="/articles/random-numbers"
        className="group flex min-h-11 items-center gap-2 font-semibold [@media(max-height:480px)]:hidden"
      >
        <span className="underline underline-offset-4">
          별의 순서는 어떻게 뽑았을까?
        </span>
        <ArrowRight
          className="size-[18px] transition-transform group-hover:translate-x-1"
          aria-hidden="true"
        />
      </Link>
    </>
  );
}
