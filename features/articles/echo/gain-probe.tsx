"use client";

import { useState } from "react";
import { DT, MOVE } from "@/engines/echo/rules";
import { Curves } from "@/features/articles/evolution/curves";
import { Slider } from "@/features/articles/face-match/slider";
import { Action, Lab } from "@/features/articles/gravity/plot";

/** 0.6초 누르고 0.6초 뗀다. */
function run(gain: number, brake: number) {
  const speed: number[] = [0];
  let v = 0;
  let slid = 0;
  let to90 = 0;
  let stop = 0;
  for (let i = 1; i <= 72; i++) {
    const on = i <= 36;
    v += ((on ? MOVE.speed : 0) - v) * (on ? gain : brake);
    if (on && !to90 && v >= MOVE.speed * 0.9) to90 = i;
    if (!on) {
      slid += v * DT;
      if (!stop && v < 15) stop = i - 36;
    }
    speed.push(Math.round((v / MOVE.speed) * 1000) / 10);
  }
  return { speed, slid, to90, stop };
}
const ms = (ticks: number) => (ticks ? `${Math.round((ticks / 60) * 1000)}ms` : "0.6초 안에는 안 됨");
const GAME = run(MOVE.gain, MOVE.brake);

/** 4번 글: 가속과 감속의 비율을 바꿔 속도의 모양을 본다. */
export function GainProbe() {
  const [gain, setGain] = useState(0.08);
  const [brake, setBrake] = useState(0.06);
  const mine = run(gain, brake);
  return (
    <Lab title="출발과 멈춤의 모양 바꾸기" note="0.6초 동안 누르고 손을 뗐을 때의 속도입니다. 점선이 ECHO가 쓰는 값입니다.">
      <Curves
        label="누르면 속도가 오르고 떼면 내려가는 곡선"
        from={0}
        xStep={1 / 60}
        xName="초"
        unit="%"
        max={100}
        curves={[
          { name: "지금 고른 값", color: "#2946E8", values: mine.speed },
          { name: "ECHO", color: "#D9622B", dashed: true, values: GAME.speed },
        ]}
      />
      <p role="status" className="mt-3 font-semibold tabular-nums">
        최고 속도의 90%까지 {ms(mine.to90)}, 멈출 때까지 {ms(mine.stop)}, 떼고 나서 미끄러진 거리 {mine.slid.toFixed(0)}. ECHO는 {ms(GAME.to90)}, {ms(GAME.stop)}, {GAME.slid.toFixed(0)}입니다.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Slider label={`가속 비율 ${gain}`} min={0.02} max={1} step={0.02} value={gain} onChange={setGain} />
        <Slider label={`감속 비율 ${brake}`} min={0.02} max={1} step={0.02} value={brake} onChange={setBrake} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Action onClick={() => { setGain(0.06); setBrake(0.04); }}>얼음판</Action>
        <Action onClick={() => { setGain(MOVE.gain); setBrake(MOVE.brake); }}>ECHO</Action>
        <Action onClick={() => { setGain(1); setBrake(1); }}>곧바로</Action>
      </div>
    </Lab>
  );
}
