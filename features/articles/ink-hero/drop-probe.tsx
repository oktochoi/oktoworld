"use client";

import { Box, Circle, World } from "@/engines/ink/planck";
import { useMemo, useState } from "react";
import { STEP } from "@/engines/ink/sim";
import { Slider } from "../face-match/slider";
import { BLUE, INK, Lab, Legend, ORANGE, useLoop } from "../gravity/plot";
import { Ball, px, py, U } from "./parts";
import { tilted } from "./lab-world";

const R = 0.3;
const TOP = 3;
const LONG = 6;
/** 높이 3m에서 놓은 공의 높이를 걸음마다 적는다. */
const fall = (e: number) => {
  const world = new World({ gravity: { x: 0, y: -10 } });
  world.createBody().createFixture({ shape: new Box(20, 1, { x: 0, y: -1 }), restitution: 0 });
  const ball = world.createBody({ type: "dynamic", position: { x: 0, y: TOP + R }, bullet: true });
  ball.createFixture({ shape: new Circle(R), density: 1, restitution: e });
  return Array.from({ length: LONG * 60 }, () => {
    const y = ball.getPosition().y - R;
    world.step(STEP, 10, 4);
    return y;
  });
};
const peaks = (list: number[]) => list.filter((y, i) => i > 2 && i < list.length - 1 && y > list[i - 1] && y >= list[i + 1] && y > 0.02);
const W = 400;
/** 두 공을 함께 떨어뜨리고 높이의 자취를 견준다. */
export function DropProbe() {
  const [a, setA] = useState(0.86);
  const [b, setB] = useState(0.4);
  const [t, setT] = useState(0);
  const tracks = useMemo(() => [fall(a), fall(b)], [a, b]);
  const loop = useLoop(true, (dt) => setT((v) => (v + dt) % (LONG + 0.6)));
  const i = Math.min(LONG * 60 - 1, Math.floor(t * 60));
  const h = 3.9;
  const first = tracks.map((k) => peaks(k)[0] ?? 0);
  return (
    <Lab innerRef={loop} title="두 공을 같은 높이에서 놓기" note="반발계수를 바꾸면 다시 떨어뜨려요. 오른쪽은 시간에 따른 높이예요.">
      <svg viewBox={`0 0 ${W} ${h * U}`} role="img" aria-label="튀는 두 공과 높이 그래프" className="block w-full rounded-control bg-paper">
        <rect y={py(0.25, h)} width={W} height={0.25 * U} fill="#263553" />
        <line x1="120" x2="120" y1="8" y2={py(0.25, h)} stroke="#C9CEDC" />
        {tracks.map((k, n) => (
          <g key={n}>
            <polyline points={k.slice(0, i + 1).map((y, j) => `${(126 + (j / (LONG * 60)) * (W - 134)).toFixed(1)},${py(y + 0.25, h)}`).join(" ")} fill="none" stroke={n ? ORANGE : BLUE} strokeWidth="2.5" />
            <Ball x={n ? 2.2 : 0.85} y={k[i] + R + 0.25} r={R} h={h} fill={n ? ORANGE : BLUE} />
          </g>
        ))}
        <line x1="8" x2="120" y1={py(TOP + 0.25, h)} y2={py(TOP + 0.25, h)} stroke={INK} strokeDasharray="4 4" />
      </svg>
      <Legend items={[{ color: BLUE, name: `e ${a.toFixed(2)}` }, { color: ORANGE, name: `e ${b.toFixed(2)}` }]} />
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`파란 공의 반발계수 ${a.toFixed(2)}`} value={a} min={0} max={1} step={0.02} onChange={(v) => { setA(v); setT(0); }} />
        <Slider label={`주황 공의 반발계수 ${b.toFixed(2)}`} value={b} min={0} max={1} step={0.02} onChange={(v) => { setB(v); setT(0); }} />
      </div>
      <p role="status" className="text-[15px] tabular-nums">3m에서 놓은 첫 번째 튐: 파란 공 {first[0].toFixed(2)}m (식으로는 {(3 * a * a).toFixed(2)}m), 주황 공 {first[1].toFixed(2)}m (식으로는 {(3 * b * b).toFixed(2)}m)</p>
    </Lab>
  );
}
const slide = (mu: number, degrees: number, steps: number) => {
  const world = tilted(degrees, mu);
  const body = world.createBody({ type: "dynamic", position: { x: 0, y: 0.25 } });
  body.createFixture({ shape: new Box(0.4, 0.25), density: 1, friction: mu });
  return Array.from({ length: steps }, () => {
    const { x } = body.getPosition();
    world.step(STEP, 10, 4);
    return x;
  });
};
/** 기운 판에서 상자가 언제 미끄러지기 시작하는가. */
export function SlideProbe() {
  const [mu, setMu] = useState(0.55);
  const [angle, setAngle] = useState(24);
  const [t, setT] = useState(0);
  const track = useMemo(() => slide(mu, angle, 180), [mu, angle]);
  const loop = useLoop(true, (dt) => setT((v) => (v + dt) % 3));
  const x = track[Math.min(179, Math.floor(t * 60))];
  const limit = (Math.atan(mu) * 180) / Math.PI;
  const h = 4.6;
  return (
    <Lab innerRef={loop} title="마찰계수와 기울기" note="상자는 3초마다 처음 자리로 돌아와요.">
      <svg viewBox={`0 0 ${W} ${h * U}`} role="img" aria-label={`${angle}도 기운 판 위의 상자`} className="block w-full overflow-hidden rounded-control bg-paper">
        <g transform={`rotate(${angle} ${px(2.2)} ${py(3, h)})`}>
          <rect x={-10 * U} y={py(3, h)} width={40 * U} height={14 * U} fill="#A7DB6A" stroke={INK} strokeWidth="2" />
          <rect x={px(2.2 + x - 0.4)} y={py(3.5, h)} width={0.8 * U} height={0.5 * U} fill="#E3B26B" stroke={INK} strokeWidth="2" />
        </g>
      </svg>
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`마찰계수 ${mu.toFixed(2)}`} value={mu} min={0} max={1} step={0.05} onChange={(v) => { setMu(v); setT(0); }} />
        <Slider label={`기울기 ${angle}°`} value={angle} min={0} max={50} onChange={(v) => { setAngle(v); setT(0); }} />
      </div>
      <p role="status" className="text-[15px] tabular-nums">이 마찰계수가 버티는 기울기는 {limit.toFixed(1)}°까지예요. {angle > limit + 0.3 ? `1초에 ${(track[59] ?? 0).toFixed(2)}m를 미끄러졌어요.` : "상자가 그대로 있어요."}</p>
    </Lab>
  );
}
