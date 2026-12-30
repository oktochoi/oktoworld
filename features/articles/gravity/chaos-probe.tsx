"use client";

import { useMemo, useRef, useState } from "react";
import { createStepper } from "@/engines/gravity/simulation";
import { STEP, YEAR } from "@/engines/gravity/units";
import { World } from "@/engines/gravity/world";
import { Choice } from "../motion/controls";
import { Action, BLUE, INK, Lab, Legend, ORANGE, Plot, dot, trace, useLoop } from "./plot";

const NUDGES = [
  { id: "0.1", label: "0.1만큼" },
  { id: "0.001", label: "0.001만큼" },
  { id: "0.00001", label: "0.00001만큼" },
] as const;

const make = (nudge: number) => {
  const world = new World(3);
  const star = (x: number, y: number, vx: number, vy: number) =>
    world.add({ kind: "star", mass: 700, radius: 4, x, y, vx, vy });
  star(-111, 29, 2, 25);
  star(69, -13, 4, 36);
  star(42 + nudge, -17, -6, -61);
  return world;
};

/** 거의 같은 두 우주를 나란히 돌리며 셋째 별이 얼마나 벌어지는지 잰다. */
export function ChaosProbe() {
  const [nudge, setNudge] = useState<(typeof NUDGES)[number]["id"]>("0.001");
  const [running, setRunning] = useState(false);
  const [, setTick] = useState(0);
  const start = () => ({ a: make(0), b: make(Number(nudge)), tails: [[], []] as number[][], gaps: [Number(nudge)], count: 0 });
  const state = useRef<ReturnType<typeof start> | null>(null);
  const first = useMemo(() => ({ a: make(0), b: make(0), tails: [[], []] as number[][], gaps: [0], count: 0 }), []);
  const steppers = useMemo(() => [createStepper(), createStepper()], []);
  // 렌더링 중에는 ref를 읽지 않고, 반복이 끝날 때마다 상태로 옮긴 것을 그린다.
  const [shown, setShown] = useState(first);

  const ref = useLoop(running, (dt) => {
    const now = (state.current ??= start());
    const steps = Math.round((dt * 4) / STEP);
    for (let i = 0; i < steps; i++) {
      [now.a, now.b].forEach((world, k) => {
        steppers[k].step(world, STEP, () => {});
        const last = world.count - 1;
        if (now.count % 3 === 0) {
          now.tails[k].push(world.x[last], world.y[last]);
          if (now.tails[k].length > 900) now.tails[k].splice(0, 2);
        }
      });
      now.count++;
      if (now.count % 12 === 0) {
        const [i2, j2] = [now.a.count - 1, now.b.count - 1];
        now.gaps.push(Math.hypot(now.a.x[i2] - now.b.x[j2], now.a.y[i2] - now.b.y[j2]));
      }
    }
    setShown(now);
    setTick((tick) => tick + 1);
    if (now.a.count < 3 || now.b.count < 3 || now.a.time > YEAR * 8) setRunning(false);
  });

  const reset = (id = nudge) => {
    setRunning(false);
    state.current = { a: make(0), b: make(Number(id)), tails: [[], []], gaps: [Number(id)], count: 0 };
    setShown(state.current);
    setTick((tick) => tick + 1);
  };
  const { a, b, tails, gaps } = shown;
  const gap = gaps[gaps.length - 1];
  const over = a.count < 3 || b.count < 3;
  // 세로는 10의 거듭제곱마다 한 칸. 0.00001부터 1000까지.
  const y = (value: number) => 92 - ((Math.log10(Math.max(1e-6, value)) + 6) / 9) * 84;
  const path = gaps
    .filter((_, i) => i % Math.ceil(gaps.length / 300) === 0)
    .map((value, i, all) => `${i ? "L" : "M"}${((i / Math.max(1, all.length - 1)) * 100 * Math.min(1, a.time / (YEAR * 8))).toFixed(2)} ${y(value).toFixed(2)}`)
    .join("");

  return (
    <Lab
      innerRef={ref}
      title="거의 똑같은 두 우주"
      note="세 별의 출발은 같습니다. 두 번째 우주에서만 셋째 별을 아주 조금 옮겨 놓습니다."
    >
      <Plot
        label="두 우주의 별과 셋째 별이 지나온 길"
        reach={135}
        draw={(context, scale) => {
          trace(context, tails[0], BLUE, 2 / scale);
          trace(context, tails[1], ORANGE, 2 / scale, [5 / scale, 5 / scale]);
          for (const [world, color] of [[a, BLUE], [b, ORANGE]] as const) {
            for (let i = 0; i < world.count; i++) dot(context, world.x[i], world.y[i], (i === world.count - 1 ? 6 : 4) / scale, i === world.count - 1 ? color : INK);
          }
        }}
      />
      <Legend items={[{ color: BLUE, name: "첫 번째 우주의 셋째 별" }, { color: ORANGE, name: "조금 옮긴 우주의 셋째 별", dashed: true }]} />
      <div className="mt-3 rounded-control bg-paper p-3">
        <p className="text-[14px] font-semibold">셋째 별 사이의 거리(한 칸마다 천 배)</p>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`지금 거리 ${gap.toPrecision(2)}`} className="mt-1 h-28 w-full">
          {[1e-6, 1e-3, 1, 1e3].map((value) => (
            <path key={value} d={`M0 ${y(value)}H100`} stroke={INK} strokeOpacity="0.2" vectorEffect="non-scaling-stroke" />
          ))}
          <path d={path} fill="none" stroke={BLUE} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <p role="status" className="mt-3 leading-normal">
        {(a.time / YEAR).toFixed(1)}년이 지났고, 두 별은 <strong className="tabular-nums">{gap < 0.01 ? gap.toExponential(1) : gap.toFixed(2)}</strong>만큼 떨어져 있습니다.
        {over && " 한 우주에서 별이 부딪혀 멈췄습니다."}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Action onClick={() => (over || a.time > YEAR * 8 ? reset() : setRunning(!running))}>
          {over || a.time > YEAR * 8 ? "처음으로" : running ? "멈추기" : "움직이기"}
        </Action>
        <Choice
          label="옮기는 거리"
          options={NUDGES}
          value={nudge}
          onChange={(id) => {
            setNudge(id);
            reset(id);
          }}
        />
      </div>
    </Lab>
  );
}
