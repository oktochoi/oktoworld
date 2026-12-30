"use client";

import { useMemo, useState } from "react";
import { circularSpeed, orbitAround } from "@/engines/gravity/diagnostics";
import { directForces } from "@/engines/gravity/forces";
import { velocityVerlet } from "@/engines/gravity/integrators";
import { AU, YEAR } from "@/engines/gravity/units";
import { World } from "@/engines/gravity/world";
import { Slider } from "../face-match/slider";
import { BLUE, INK, Lab, ORANGE, Plot, dot, trace } from "./plot";

/** 던지는 속력 하나로 궤도의 모양이 달라지는 것을 본다. 게임과 같은 엔진을 쓴다. */
export function OrbitProbe() {
  const [percent, setPercent] = useState(100);
  const { points, orbit, crashed } = useMemo(() => {
    const world = new World(2);
    world.add({ kind: "star", mass: 1000, radius: 12, x: 0, y: 0 });
    world.add({ kind: "earth", mass: 1e-6, radius: 2, x: AU, y: 0, vy: (circularSpeed(1000, AU) * percent) / 100 });
    const orbit = orbitAround(world, 1, 0);
    const points: number[] = [AU, 0];
    let crashed = false;
    const dt = 1 / 480;
    const end = Math.min(orbit.period ?? YEAR * 4, YEAR * 8);
    for (let i = 0; i * dt < end; i++) {
      velocityVerlet(world, dt, directForces);
      const r = Math.hypot(world.x[1], world.y[1]);
      if (r < 14) {
        crashed = true;
        break;
      }
      if (i % 6 === 0) points.push(world.x[1], world.y[1]);
      if (r > AU * 9) break;
    }
    return { points, orbit, crashed };
  }, [percent]);

  const words = crashed
    ? "별에 떨어집니다."
    : orbit.period === null
      ? "별의 손아귀를 벗어나 돌아오지 않습니다."
      : `${(orbit.period / YEAR).toFixed(2)}년에 한 바퀴 돕니다. 이심률은 ${orbit.eccentricity.toFixed(2)}입니다.`;

  return (
    <Lab title="얼마나 세게 옆으로 던져야 할까요" note="별에서 100(1AU)만큼 떨어진 곳에서 위쪽으로 던집니다.">
      <Plot
        label={`원 궤도 속력의 ${percent}%로 던진 행성의 길. ${words}`}
        reach={190}
        draw={(context, scale) => {
          context.beginPath();
          context.arc(0, 0, AU, 0, 7);
          context.setLineDash([4 / scale, 5 / scale]);
          context.strokeStyle = "rgba(21,23,35,0.35)";
          context.lineWidth = 1 / scale;
          context.stroke();
          trace(context, points, BLUE, 2.5 / scale);
          dot(context, 0, 0, 12, ORANGE);
          dot(context, AU, 0, 5 / scale, INK);
        }}
      />
      <p role="status" className="mt-3 leading-normal">
        {words}
      </p>
      <Slider label={`던지는 속력: 원 궤도의 ${percent}%`} value={percent} min={20} max={160} onChange={setPercent} />
    </Lab>
  );
}
