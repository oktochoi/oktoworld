"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Flag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Action, Lab } from "@/features/articles/gravity/plot";
import { Check } from "@/features/articles/motion/controls";
import { cn } from "@/lib/utils";
import { GOAL, HINT, HOLES, SIDE, createGa, createQ, play, type Learner } from "./grid-world";

const ARROWS = [ArrowUp, ArrowRight, ArrowDown, ArrowLeft];
interface Shown {
  policy: Uint8Array;
  steps: number;
  episodes: number;
  path: number[];
  solved: boolean;
}
const show = (learner: Learner, hint: number): Shown => {
  const policy = learner.policy;
  const { path, solved } = play(policy, hint);
  return { policy, steps: learner.steps, episodes: learner.episodes, path, solved };
};

function Board({ name, how, view }: { name: string; how: string; view: Shown }) {
  return (
    <section className="rounded-control bg-paper p-3">
      <h3 className="!m-0 !text-base font-bold">{name}</h3>
      <p className="!mt-0.5 text-[14px] leading-snug">{how}</p>
      <div role="img" aria-label={`${name}의 정책. ${view.solved ? "가장 짧은 길을 찾았다" : "아직 찾지 못했다"}`} className="mt-2 grid grid-cols-6 gap-0.5">
        {Array.from({ length: SIDE * SIDE }, (_, state) => {
          const hole = (HOLES as readonly number[]).includes(state);
          const Arrow = ARROWS[view.policy[state] ?? 0];
          return (
            <span key={state} className={cn("flex aspect-square items-center justify-center rounded-[5px]", hole ? "bg-ink" : state === GOAL ? "bg-lime" : view.path.includes(state) ? "bg-blue text-white" : "bg-ink/[0.07]")}>
              {state === GOAL ? <Flag className="size-4" /> : !hole && <Arrow className="size-4" />}
            </span>
          );
        })}
      </div>
      <p className="!mt-2 text-[14px] font-semibold tabular-nums leading-snug">
        {view.steps.toLocaleString("ko-KR")}걸음, {view.episodes.toLocaleString("ko-KR")}판
        <br />
        {view.solved ? "가장 짧은 길을 찾았습니다" : "찾는 중"}
      </p>
    </section>
  );
}

/** 5번 글: 같은 격자에서 한 걸음마다 배우는 방법과 끝나고 배우는 방법. */
export function GridProbe() {
  const [hint, setHint] = useState(true);
  const [seed, setSeed] = useState(1);
  const [running, setRunning] = useState(false);
  const learners = useRef<[Learner, Learner]>([createQ(1, HINT), createGa(1, HINT)]);
  const [views, setViews] = useState<Shown[]>(() => [createQ(1, HINT), createGa(1, HINT)].map((learner) => show(learner, HINT)));
  const amount = hint ? HINT : 0;

  useEffect(() => {
    learners.current = [createQ(seed, amount), createGa(seed, amount)];
    setViews(learners.current.map((learner) => show(learner, amount)));
    setRunning(false);
  }, [seed, amount]);

  useEffect(() => {
    if (!running) return;
    // 걸음 수를 맞추어 함께 나아간다. 먼저 푼 쪽은 거기서 멈춘다.
    let budget = 0;
    const timer = setInterval(() => {
      budget = Math.max(budget + 40, budget * 1.12);
      const [q, ga] = learners.current;
      for (const learner of [q, ga]) while (learner.steps < budget && !play(learner.policy, amount).solved) learner.round();
      const next = [q, ga].map((learner) => show(learner, amount));
      setViews(next);
      if (next.every(({ solved }) => solved) || budget > 400_000) setRunning(false);
    }, 90);
    return () => clearInterval(timer);
  }, [running, amount]);

  return (
    <Lab title="같은 길을 두 방법으로 배워 봅니다" note="왼쪽 위에서 깃발까지 가는 가장 짧은 길은 10걸음입니다. 검은 칸은 구멍입니다. 파란 칸이 지금의 정책이 걷는 길입니다.">
      <div className="grid grid-cols-2 gap-3">
        <Board name="Q-learning" how="한 걸음마다 배웁니다" view={views[0]} />
        <Board name="유전 알고리즘" how="한 판이 끝난 뒤 점수만 봅니다" view={views[1]} />
      </div>
      <div className="mt-2">
        <Check label="깃발에 가까워질 때마다 작은 상 주기" checked={hint} onChange={setHint} />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Action onClick={() => setRunning(!running)}>{running ? "멈추기" : "배우기 시작"}</Action>
        <Action onClick={() => setSeed(seed + 1)}>다른 씨앗으로 처음부터</Action>
      </div>
    </Lab>
  );
}
