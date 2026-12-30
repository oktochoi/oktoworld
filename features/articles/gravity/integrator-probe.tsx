"use client";

import { useMemo, useState } from "react";
import { circularSpeed, measure, orbitAround } from "@/engines/gravity/diagnostics";
import { directForces } from "@/engines/gravity/forces";
import {
  explicitEuler,
  leapfrog,
  rungeKutta4,
  semiImplicitEuler,
  velocityVerlet,
  type Integrator,
} from "@/engines/gravity/integrators";
import { AU } from "@/engines/gravity/units";
import { World } from "@/engines/gravity/world";
import { Slider } from "../face-match/slider";
import { Choice } from "../motion/controls";
import { BLUE, INK, Lab, Legend, ORANGE, Plot, dot, trace } from "./plot";

const METHODS = [
  { id: "euler", label: "Euler", run: explicitEuler },
  { id: "semi", label: "Semi-implicit", run: semiImplicitEuler },
  { id: "leapfrog", label: "Leapfrog", run: leapfrog },
  { id: "rk4", label: "RK4", run: rungeKutta4 },
] as const;
type MethodId = (typeof METHODS)[number]["id"];

function fly(method: Integrator, steps: number, turns: number) {
  const world = new World(2);
  world.add({ kind: "star", mass: 1000, radius: 1, x: 0, y: 0 });
  world.add({ kind: "rocky", mass: 1e-6, radius: 1, x: AU, y: 0, vy: circularSpeed(1000, AU, 1e-6) * 0.8 });
  const dt = orbitAround(world, 1, 0).period! / steps;
  const e0 = measure(world).energy;
  const points = [AU, 0];
  const errors: number[] = [];
  const every = Math.max(1, Math.floor((steps * turns) / 400));
  for (let i = 1; i <= steps * turns; i++) {
    method(world, dt, directForces);
    points.push(world.x[1] - world.x[0], world.y[1] - world.y[0]);
    if (i % every === 0) errors.push(Math.abs(measure(world).energy / e0 - 1));
    if (Math.hypot(world.x[1], world.y[1]) > 5000) break;
  }
  return { points, errors, worst: Math.max(...errors) };
}

const percent = (value: number) => {
  const p = value * 100;
  if (p >= 100) return `${Math.round(p)}%`;
  return p >= 0.01 ? `${p.toPrecision(2)}%` : `${p.toExponential(1)}%`;
};

/** 같은 궤도를 두 방법으로 돌려 보고 에너지 오차를 견준다. */
export function IntegratorProbe() {
  const [id, setId] = useState<MethodId>("euler");
  const [steps, setSteps] = useState(64);
  const [turns, setTurns] = useState(5);
  const method = METHODS.find((item) => item.id === id)!;
  const verlet = useMemo(() => fly(velocityVerlet, steps, turns), [steps, turns]);
  const other = useMemo(() => fly(method.run, steps, turns), [method, steps, turns]);
  // 세로 한 칸이 백 배. 1e-10에서 1까지.
  const y = (value: number) => 96 - ((Math.min(0, Math.max(-10, Math.log10(value || 1e-12))) + 10) / 10) * 90;
  const line = (errors: number[]) =>
    errors.map((value, i) => `${i ? "L" : "M"}${((i / 400) * 100).toFixed(2)} ${y(value).toFixed(2)}`).join("");

  return (
    <Lab title="같은 행성, 다른 계산법" note="별에서 100만큼 떨어진 곳에서 원 궤도 속력의 0.8배로 출발합니다. 정답은 닫힌 타원입니다.">
      <Plot
        label={`Velocity Verlet과 ${method.label}로 ${turns}바퀴를 돌린 궤도`}
        reach={150}
        draw={(context, scale) => {
          trace(context, other.points, ORANGE, 1.6 / scale);
          trace(context, verlet.points, BLUE, 1.6 / scale);
          dot(context, 0, 0, 7 / scale, INK);
          dot(context, AU, 0, 4 / scale, INK);
        }}
      />
      <Legend items={[{ color: BLUE, name: "Velocity Verlet" }, { color: ORANGE, name: method.label }]} />
      <div className="mt-3 rounded-control bg-paper p-3">
        <p className="text-[14px] font-semibold">에너지 오차(한 칸마다 백 배, 맨 위가 100%)</p>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="mt-1 h-32 w-full">
          {[1, 1e-2, 1e-4, 1e-6, 1e-8, 1e-10].map((value) => (
            <path key={value} d={`M0 ${y(value)}H100`} stroke={INK} strokeOpacity="0.18" vectorEffect="non-scaling-stroke" />
          ))}
          <path d={line(other.errors)} fill="none" stroke={ORANGE} strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <path d={line(verlet.errors)} fill="none" stroke={BLUE} strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <p role="status" className="mt-3 leading-normal">
        가장 큰 에너지 오차는 Velocity Verlet <strong>{percent(verlet.worst)}</strong>, {method.label} <strong>{percent(other.worst)}</strong>입니다.
      </p>
      <div className="mt-3 space-y-2">
        <Choice label="견줄 방법" options={METHODS} value={id} onChange={setId} />
        <Slider label={`한 바퀴를 ${steps}걸음으로`} value={steps} min={16} max={512} step={8} onChange={setSteps} />
        <Slider label={`${turns}바퀴`} value={turns} min={1} max={40} onChange={setTurns} />
      </div>
    </Lab>
  );
}
