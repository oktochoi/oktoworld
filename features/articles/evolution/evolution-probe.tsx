"use client";

import { useState } from "react";
import { PRESETS } from "@/engines/evolution/presets";
import { Action, BLUE, Lab, ORANGE } from "@/features/articles/gravity/plot";
import { Choice } from "@/features/articles/motion/controls";
import { Curves } from "./curves";
import { Track } from "./track";
import { useEvolver, type Metric } from "./use-evolver";

const BODIES = ["quadruped", "caterpillar", "biped"] as const;
const creatureOf = (id: string) => PRESETS.find((item) => item.id === id)!.creature;
const still = (creature: { muscles: unknown[] }) => creature.muscles.flatMap(() => [0, 0, 0]);
const REST = Object.fromEntries(BODIES.map((id) => [id, still(creatureOf(id))]));

/** 1번 글: 한 세대씩 직접 넘겨 본다. */
export function EvolutionProbe() {
  const [body, setBody] = useState<(typeof BODIES)[number]>("quadruped");
  const [seed, setSeed] = useState(7);
  const creature = creatureOf(body);
  const { rounds, champion, busy, grow } = useEvolver(creature, "distance", seed);
  const last = rounds[rounds.length - 1];
  return (
    <Lab title="세대를 한 칸씩 넘겨 보세요" note="24마리를 12초씩 달리게 하고, 가장 멀리 간 한 마리를 보여 줍니다. 지금 이 화면에서 실제로 계산합니다.">
      <Choice label="생명체" options={BODIES.map((id) => ({ id, label: creatureOf(id).name }))} value={body} disabled={busy} onChange={setBody} />
      <div className="mt-3">
        <Track label={`${creature.name}의 1등이 달리는 모습`} creature={creature} genes={champion ?? REST[body]} />
      </div>
      <p role="status" className="mt-3 font-semibold tabular-nums">
        {last ? `${rounds.length}세대: 1등 ${last.best.toFixed(1)}m, 평균 ${last.mean.toFixed(1)}m` : "첫 세대를 재는 중입니다"}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Action disabled={busy} onClick={() => grow(1)}>
          다음 세대
        </Action>
        <Action disabled={busy} onClick={() => grow(10)}>
          10세대 더
        </Action>
        <Action disabled={busy} onClick={() => setSeed(seed + 1)}>
          다른 씨앗으로 처음부터
        </Action>
      </div>
      {rounds.length > 1 && (
        <div className="mt-4 rounded-control bg-paper p-3">
          <Curves
            label="세대마다 1등과 평균이 간 거리"
            curves={[
              { name: "1등", color: BLUE, values: rounds.map(({ best }) => best) },
              { name: "평균", color: ORANGE, values: rounds.map(({ mean }) => mean) },
            ]}
          />
        </div>
      )}
    </Lab>
  );
}

const GOALS: { id: Metric; label: string; wish: string; unit: string }[] = [
  { id: "distance", label: "앞으로 간 거리", wish: "멀리 가거라", unit: "m" },
  { id: "path", label: "움직인 길이", wish: "많이 움직여라", unit: "m" },
  { id: "peak", label: "순간 최고 속력", wish: "빨라져라", unit: "m/s" },
  { id: "high", label: "가장 높이 뜬 높이", wish: "높이 뛰어라", unit: "m" },
];

/** 2번 글: 상을 바꾸면 같은 몸이 무엇을 배우는가. */
export function GoalProbe() {
  const [goal, setGoal] = useState<Metric>("path");
  const [seed, setSeed] = useState(3);
  const creature = creatureOf("quadruped");
  const { rounds, champion, busy, grow } = useEvolver(creature, goal, seed);
  const info = GOALS.find(({ id }) => id === goal)!;
  const last = rounds[rounds.length - 1];
  return (
    <Lab title="무엇에 상을 줄까요?" note="몸도 물리도 그대로 두고 점수를 매기는 식만 바꿉니다. 목표를 고른 뒤 15세대를 진화시켜 보세요.">
      <Choice label="점수" options={GOALS} value={goal} disabled={busy} onChange={setGoal} />
      <div className="mt-3">
        <Track label="고른 목표에서 1등을 한 네발이" creature={creature} genes={champion ?? REST.quadruped} />
      </div>
      <p role="status" className="mt-3 font-semibold tabular-nums">
        {last ? `“${info.wish}” ${rounds.length}세대: ${info.label} ${last.best.toFixed(1)}${info.unit}, 실제로 간 거리 ${last.distance.toFixed(1)}m` : "첫 세대를 재는 중입니다"}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Action disabled={busy} onClick={() => grow(15)}>
          {busy ? "진화하는 중" : "15세대 진화"}
        </Action>
        <Action disabled={busy} onClick={() => setSeed(seed + 1)}>
          다른 씨앗으로
        </Action>
      </div>
    </Lab>
  );
}
