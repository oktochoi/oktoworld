"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULTS, breed, type Settings } from "@/engines/evolution/ga";
import { createRandom, type Random } from "@/engines/random";
import { Action, Lab, Plot, dot, useLoop } from "@/features/articles/gravity/plot";
import { Slider } from "@/features/articles/face-match/slider";

const COUNT = 40;
const hill = (x: number, y: number, cx: number, cy: number, wide: number) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * wide * wide));
/** 낮고 넓은 언덕과 높고 좁은 언덕. 출발은 낮은 언덕 옆이다. */
export const height = (x: number, y: number) => 0.6 * hill(x, y, 0.28, 0.3, 0.17) + hill(x, y, 0.76, 0.74, 0.09) + 0.3 * hill(x, y, 0.72, 0.22, 0.12);
const LINES = 72;

function start(seed: number): { genes: Float64Array; random: Random } {
  const random = createRandom(seed);
  const genes = new Float64Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    genes[i * 3] = 0.08 + random() * 0.24;
    genes[i * 3 + 1] = 0.08 + random() * 0.24;
  }
  return { genes, random };
}

/** 3번 글: 봉우리가 둘인 땅에서 무리가 어디로 모이는지 본다. */
export function MutationProbe() {
  const [rate, setRate] = useState(0.1);
  const [strength, setStrength] = useState(0.04);
  const [tournament, setTournament] = useState(3);
  const [seed, setSeed] = useState(1);
  const [running, setRunning] = useState(false);
  const [view, setView] = useState<{ generation: number; genes: Float64Array }>(() => ({ generation: 0, genes: start(1).genes }));
  const state = useRef(start(1));
  const wait = useRef(0);

  useEffect(() => {
    state.current = start(seed);
    setView({ generation: 0, genes: state.current.genes });
  }, [seed]);

  const host = useLoop(running, (dt) => {
    wait.current += dt;
    if (wait.current < 0.12) return;
    wait.current = 0;
    const { genes, random } = state.current;
    const settings: Settings = { ...DEFAULTS, population: COUNT, rate, strength, tournament, elites: 1 };
    const fitness = Array.from({ length: COUNT }, (_, i) => height(genes[i * 3], genes[i * 3 + 1]));
    state.current.genes = breed(genes, fitness, COUNT, settings, 0, random).genes;
    setView(({ generation }) => ({ generation: generation + 1, genes: state.current.genes }));
    if (view.generation >= 199) setRunning(false);
  });

  const all = Array.from({ length: COUNT }, (_, i) => height(view.genes[i * 3], view.genes[i * 3 + 1]));
  const best = Math.max(...all);
  const across = all.filter((_, i) => view.genes[i * 3] > 0.6 && view.genes[i * 3 + 1] > 0.6).length;
  return (
    <Lab innerRef={host} title="낮은 언덕에서 높은 언덕으로 건너갈 수 있을까요?" note="점 하나가 한 마리입니다. 진한 곳일수록 점수가 높습니다. 모두 왼쪽 아래의 낮은 언덕 근처에서 시작합니다.">
      <Plot
        label={`점수의 땅과 무리의 자리. 높은 언덕에 ${across}마리가 있다`}
        reach={0.5}
        className="h-72 sm:h-96"
        draw={(context) => {
          const cell = 1 / LINES;
          for (let i = 0; i < LINES; i++)
            for (let j = 0; j < LINES; j++) {
              const value = height((i + 0.5) * cell, (j + 0.5) * cell);
              context.fillStyle = `rgba(41,70,232,${(0.04 + value * 0.7).toFixed(3)})`;
              context.fillRect(i * cell - 0.5, j * cell - 0.5, cell * 1.02, cell * 1.02);
            }
          for (let i = 0; i < COUNT; i++) {
            dot(context, view.genes[i * 3] - 0.5, view.genes[i * 3 + 1] - 0.5, 0.0135, "#FFFFFF");
            dot(context, view.genes[i * 3] - 0.5, view.genes[i * 3 + 1] - 0.5, 0.0095, "#D9622B");
          }
        }}
      />
      <p role="status" className="mt-3 font-semibold tabular-nums">
        {view.generation}세대, 최고 {best.toFixed(2)}, 높은 언덕에 {across}마리
      </p>
      <div className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-3">
        <Slider label={`돌연변이 비율 ${Math.round(rate * 100)}%`} value={rate} min={0} max={1} step={0.02} onChange={setRate} />
        <Slider label={`돌연변이 세기 ${strength.toFixed(2)}`} value={strength} min={0.01} max={0.4} step={0.01} onChange={setStrength} />
        <Slider label={`토너먼트 ${tournament}마리`} value={tournament} min={1} max={12} onChange={setTournament} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Action onClick={() => setRunning(!running)}>{running ? "멈추기" : "진화 시작"}</Action>
        <Action
          onClick={() => {
            setSeed(seed + 1);
            setRunning(false);
          }}
        >
          다른 씨앗으로 처음부터
        </Action>
      </div>
    </Lab>
  );
}
