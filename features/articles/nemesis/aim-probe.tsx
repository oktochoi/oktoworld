"use client";

import { useRef, useState } from "react";
import { intercept } from "@/engines/nemesis/aim";
import { Action, BLUE, INK, Lab, Legend, ORANGE, Plot, dot, trace, useLoop } from "../gravity/plot";
import { Slider } from "../face-match/slider";

const GUN = [-150, -70] as const;
const START = [70, 80] as const;
/** 쏘는 순간의 상대를 보고 만날 자리를 푼다. */
export function AimProbe() {
  const [speed, setSpeed] = useState(120);
  const [turn, setTurn] = useState(-60);
  const [bullet, setBullet] = useState(170);
  const [t, setT] = useState(-1);
  const time = useRef(0);
  const a = (turn * Math.PI) / 180;
  const v = [Math.cos(a) * speed, Math.sin(a) * speed];
  const r = [START[0] - GUN[0], START[1] - GUN[1]];
  const hit = intercept(r[0], r[1], v[0], v[1], bullet);
  const A = v[0] ** 2 + v[1] ** 2 - bullet ** 2;
  const B = r[0] * v[0] + r[1] * v[1];
  const C = r[0] ** 2 + r[1] ** 2;
  const D = B * B - A * C;
  const meet = hit > 0 ? [START[0] + v[0] * hit, START[1] + v[1] * hit] : null;
  const end = Math.min(4, (hit > 0 ? hit : 2.5) + 0.3);
  const ref = useLoop(t >= 0, (dt) => {
    time.current += dt;
    setT(time.current > end ? -1 : time.current);
  });
  const now = Math.max(0, t);
  const reset = (set: (n: number) => void) => (n: number) => {
    set(n);
    setT(-1);
  };
  return (
    <Lab innerRef={ref} title="어디를 겨눠야 만날까요" note="파란 점선은 예측 사격, 주황 점선은 보이는 자리를 겨눈 사격이에요.">
      <Plot
        label={meet ? `${hit.toFixed(2)}초 뒤에 만난다` : "만날 수 없다"}
        reach={170}
        draw={(c, k) => {
          const far = 420;
          const aim = (x: number, y: number) => {
            const l = Math.hypot(x, y) || 1;
            return [x / l, y / l];
          };
          trace(c, [START[0] - v[0] * 4, START[1] - v[1] * 4, START[0] + v[0] * 4, START[1] + v[1] * 4], "#A9AEC2", 2 / k);
          const seen = aim(r[0], r[1]);
          trace(c, [...GUN, GUN[0] + seen[0] * far, GUN[1] + seen[1] * far], ORANGE, 2 / k, [6 / k, 6 / k]);
          if (meet) {
            trace(c, [...GUN, ...meet], BLUE, 2.5 / k, [6 / k, 6 / k]);
            c.beginPath();
            c.arc(meet[0], meet[1], 12, 0, 7);
            c.strokeStyle = BLUE;
            c.lineWidth = 2.5 / k;
            c.stroke();
            const lead = aim(meet[0] - GUN[0], meet[1] - GUN[1]);
            const go = Math.min(now, hit) * bullet;
            if (t >= 0) dot(c, GUN[0] + lead[0] * go, GUN[1] + lead[1] * go, 6, BLUE);
          }
          if (t >= 0) dot(c, GUN[0] + seen[0] * now * bullet, GUN[1] + seen[1] * now * bullet, 6, ORANGE);
          dot(c, GUN[0], GUN[1], 10, INK);
          dot(c, START[0] + v[0] * now, START[1] + v[1] * now, 10, "#7A3FD1");
        }}
      />
      <Legend items={[{ color: BLUE, name: "예측 사격", dashed: true }, { color: ORANGE, name: "보이는 자리로 사격", dashed: true }, { color: "#A9AEC2", name: "상대가 지나는 길" }]} />
      <div className="mt-2 grid gap-x-6 sm:grid-cols-3">
        <Slider label={`상대의 빠르기 ${speed}`} value={speed} min={0} max={300} step={5} onChange={reset(setSpeed)} />
        <Slider label={`가는 방향 ${turn}°`} value={turn} min={-180} max={180} step={5} onChange={reset(setTurn)} />
        <Slider label={`탄환의 빠르기 ${bullet}`} value={bullet} min={60} max={400} step={5} onChange={reset(setBullet)} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Action onClick={() => { time.current = 0; setT(0); }}>쏘기</Action>
        <p role="status" className="text-[15px] tabular-nums">
          판별식 D는 <b>{D < 0 ? "음수" : "0 이상"}</b>. {meet ? <><b>{hit.toFixed(2)}초</b> 뒤에 만나요</> : D < 0 ? "만날 수 없어요" : "식의 답은 있지만 이미 지나간 과거예요"}
        </p>
      </div>
    </Lab>
  );
}
