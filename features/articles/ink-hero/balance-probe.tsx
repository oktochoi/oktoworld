"use client";

import { useRef, useState } from "react";
import type { P } from "@/engines/ink/geometry";
import { THICK, type InkId } from "@/engines/ink/materials";
import { STEP } from "@/engines/ink/sim";
import { Slider } from "../face-match/slider";
import { Action, INK, Lab, useLoop } from "../gravity/plot";
import { solid, tilted, type Piece } from "./lab-world";
import { Choice } from "./pad";
import { Ball, Center, Line, px, py, RED, U } from "./parts";

const H = 5.4;
const INKCOLOR: Record<string, string> = { normal: "#263553", steel: "#8390A8" };
/** 무게추를 옮기며 기운 판 위의 그림이 언제 넘어지는지 본다. */
export function BalanceProbe() {
  const [slope, setSlope] = useState(15);
  const [weight, setWeight] = useState(1.9);
  const [half, setHalf] = useState(0.9);
  const [foot, setFoot] = useState<InkId>("normal");
  const [run, setRun] = useState(false);
  const [pose, setPose] = useState<{ x: number; y: number; a: number } | null>(null);
  const live = useRef<ReturnType<typeof solid> | null>(null);
  const world = useRef<ReturnType<typeof tilted> | null>(null);
  const acc = useRef(0);
  const base = THICK / 2;
  const pieces: Piece[] = [{ ink: foot, points: [[-half, base], [half, base]] }, { ink: "normal", points: [[0, base], [0, 2.4]] }];
  const ball = { x: 0, y: weight, r: 0.26, mass: 0.6 };
  const { center } = solid(tilted(0), pieces, [ball]);
  const limit = (Math.atan(half / center.y) * 180) / Math.PI;
  const loop = useLoop(run, (dt) => {
    acc.current += dt;
    while (acc.current >= STEP) {
      acc.current -= STEP;
      world.current?.step(STEP, 10, 4);
    }
    const b = live.current?.body;
    if (!b) return;
    const p = b.getPosition();
    setPose({ x: p.x, y: p.y, a: b.getAngle() });
    if (Math.abs(b.getAngle()) > 1.5 || p.x > 6) setRun(false);
  });
  const reset = () => {
    setRun(false);
    setPose(null);
  };
  const go = () => {
    world.current = tilted(slope);
    live.current = solid(world.current, pieces, [ball]);
    acc.current = 0;
    setRun(true);
  };
  const shift = (points: P[]) => points.map(([x, y]): P => [x - center.x, y - center.y]);
  const at = pose ?? { x: center.x, y: center.y, a: 0 };
  // 무게중심에서 똑바로 내린 선이 판과 만나는 자리
  const falls = center.y * Math.tan((slope * Math.PI) / 180);
  return (
    <Lab innerRef={loop} title="무게추를 옮겨 언제 넘어지는지 보기" note="빨간 점선은 무게중심에서 똑바로 아래로 내린 선이에요.">
      <svg viewBox={`0 0 ${10 * U} ${H * U}`} role="img" aria-label={`${slope}도 기운 판 위의 그림`} className="block w-full overflow-hidden rounded-control bg-paper">
        <g transform={`rotate(${slope} ${5 * U} ${(H - 1.3) * U}) translate(${5 * U} ${-1.3 * U})`}>
          <rect x={-12 * U} y={H * U} width={24 * U} height={8 * U} fill="#A7DB6A" stroke={INK} strokeWidth="2" />
          {!pose && <line x1={0} y1={py(center.y, H)} x2={falls * U} y2={H * U} stroke={RED} strokeWidth="2.5" strokeDasharray="5 5" />}
          <g transform={`translate(${px(at.x)} ${py(at.y, H)}) rotate(${(-at.a * 180) / Math.PI}) translate(0 ${-H * U})`}>
            {pieces.map((s, i) => <Line key={i} points={shift(s.points)} h={H} color={INKCOLOR[s.ink]} />)}
            <Ball x={ball.x - center.x} y={ball.y - center.y} r={ball.r} h={H} fill="#FFCA45" />
            <Center x={0} y={0} h={H} />
          </g>
        </g>
      </svg>
      <div className="mt-3 grid gap-x-6 sm:grid-cols-3">
        <Slider label={`무게추 높이 ${weight.toFixed(1)}m`} value={weight} min={0.5} max={2.3} step={0.1} onChange={(v) => { reset(); setWeight(v); }} />
        <Slider label={`발 너비 ${(half * 2).toFixed(1)}m`} value={half} min={0.3} max={1.6} step={0.1} onChange={(v) => { reset(); setHalf(v); }} />
        <Slider label={`판의 기울기 ${slope}°`} value={slope} min={0} max={50} onChange={(v) => { reset(); setSlope(v); }} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Choice label="발의 재질" value={foot} onChange={(v) => { reset(); setFoot(v); }} options={[["normal", "먹으로 된 발"], ["steel", "강철로 된 발"]]} />
        <span className="ml-auto"><Action onClick={pose ? reset : go}>{pose ? "되돌리기" : "놓아 보기"}</Action></span>
      </div>
      <p role="status" className="mt-3 text-[15px] tabular-nums">무게중심의 높이는 {center.y.toFixed(2)}m, 계산한 한계는 {limit.toFixed(1)}°예요. {slope < limit ? "점선이 발 안쪽에 떨어져 서 있을 수 있어요." : "점선이 발 밖에 떨어져 넘어져요."}</p>
    </Lab>
  );
}
