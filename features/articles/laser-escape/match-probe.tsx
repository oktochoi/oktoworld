"use client";

import { useState } from "react";
import { copyBody, defaultFit, J, makeBody, N, pose, type Arms, type Body } from "@/engines/laser/body";
import { procrustes, similarity } from "@/engines/laser/match";
import { Slider } from "../face-match/slider";
import { BLUE, INK, Lab, Legend, ORANGE } from "../gravity/plot";
import { Choice } from "../motion/controls";
import { Drag } from "./drag";

const GOALS = [{ id: "up", label: "만세" }, { id: "out", label: "두 팔 벌리기" }, { id: "right", label: "한 팔 들기" }, { id: "rest", label: "내린 팔" }] as const;
const JOINTS = [0, 3, 4, 5, 6, 7, 8];
const [CX, CY, U] = [180, 128, 62];
const flat = (b: Body) => JOINTS.flatMap((j) => [b.p[j * 2], b.p[j * 2 + 1]]);

/** 팔 관절을 끌어 목표와 견준다. 세 가지 재는 법이 무엇을 무시하는지 드러난다. */
export function MatchProbe() {
  const [goal, setGoal] = useState<Arms>("up");
  const [arms, setArms] = useState(() => {
    const b = pose(defaultFit(), 0, 0, "up", makeBody());
    return [5, 6, 7, 8].map((j) => [b.p[j * 2], b.p[j * 2 + 1]]);
  });
  const [move, setMove] = useState(0);
  const [size, setSize] = useState(1);
  const [roll, setRoll] = useState(0);
  const want = pose(defaultFit(), 0, 0, goal, makeBody());
  const mine = copyBody(pose(defaultFit(), 0, 0, "rest", makeBody()), makeBody());
  arms.forEach(([x, y], i) => {
    mine.p[(5 + i) * 2] = x;
    mine.p[(5 + i) * 2 + 1] = y;
  });
  const [s, c] = [Math.sin((roll * Math.PI) / 180), Math.cos((roll * Math.PI) / 180)];
  for (let i = 0; i < N; i++) {
    const [x, y] = [mine.p[i * 2], mine.p[i * 2 + 1]];
    mine.p[i * 2] = (x * c - y * s) * size + move;
    mine.p[i * 2 + 1] = (x * s + y * c) * size;
  }
  const at = (b: Body, j: number) => [CX + b.p[j * 2] * U, CY + b.p[j * 2 + 1] * U];
  const draw = (b: Body, color: string, width: number, dash?: string) => (
    <g fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash}>
      <path d={[7, 5, 3, 4, 6, 8].map((j, i) => `${i ? "L" : "M"}${at(b, j).join(" ")}`).join("")} />
      <circle cx={at(b, J.nose)[0]} cy={at(b, J.nose)[1]} r={17 * (b === mine ? size : 1)} />
    </g>
  );
  const plain = JOINTS.reduce((sum, j) => sum + Math.hypot(mine.p[j * 2] - want.p[j * 2], mine.p[j * 2 + 1] - want.p[j * 2 + 1]), 0) / JOINTS.length;
  const score = similarity(mine, want).score;
  return (
    <Lab title="팔을 끌어 자세를 맞춰 보세요" note="주황 점선이 목표예요. 아래 막대로 몸 전체를 옮기고 키우고 기울여 보세요.">
      <Choice label="목표 자세" options={GOALS} value={goal as "up"} onChange={setGoal} />
      <div className="mt-3">
        <Drag
          width={360}
          height={240}
          label={`게임 점수 ${Math.round(score * 100)}점`}
          grips={[5, 6, 7, 8].map((j, i) => ({ id: String(i), name: ["화면 왼쪽 팔꿈치", "화면 오른쪽 팔꿈치", "화면 왼쪽 손목", "화면 오른쪽 손목"][i], x: at(mine, j)[0], y: at(mine, j)[1], color: "#fff" }))}
          onMove={(id, px, py) => {
            const [x, y] = [((px - CX) / U - move) / size, (py - CY) / U / size];
            setArms((v) => v.map((a, i) => (i === Number(id) ? [x * c + y * s, -x * s + y * c] : a)));
          }}
        >
          {draw(want, ORANGE, 4, "3 8")}
          {draw(mine, BLUE, 7)}
        </Drag>
      </div>
      <Legend items={[{ color: BLUE, name: "내 자세" }, { color: ORANGE, name: "목표", dashed: true }]} />
      <div className="mt-2 grid gap-x-6 sm:grid-cols-3">
        <Slider label={`옆으로 옮기기 ${move.toFixed(1)}`} value={move} min={-1} max={1} step={0.1} onChange={setMove} />
        <Slider label={`몸의 크기 ${size.toFixed(1)}배`} value={size} min={0.5} max={1.3} step={0.1} onChange={setSize} />
        <Slider label={`몸 전체 기울이기 ${roll}°`} value={roll} min={-45} max={45} step={5} onChange={setRoll} />
      </div>
      <p role="status" className="text-[15px] tabular-nums">
        좌표 그대로의 평균 거리 <b>{plain.toFixed(2)}</b> · 게임의 점수 <b>{Math.round(score * 100)}점</b> · 프로크루스테스 거리 <b>{procrustes(flat(mine), flat(want)).toFixed(2)}</b>
      </p>
      <p className="mt-1 text-[14px] leading-snug">거리는 0일수록, 점수는 100일수록 같아요.</p>
    </Lab>
  );
}

const LONG = 60;
const lift = (wait: number, fast: number, high: number) =>
  Array.from({ length: LONG }, (_, i) => {
    const t = Math.min(1, Math.max(0, (i / 30 - wait) * fast));
    return high * t * t * (3 - 2 * t);
  });
const BASE = lift(0.1, 1, 1);
/** 빠르기가 다른 두 동작을 시간의 짝을 지어 견준다. */
export function TimeProbe() {
  const [wait, setWait] = useState(0.5);
  const [fast, setFast] = useState(1.5);
  const [high, setHigh] = useState(1);
  const b = lift(wait, fast, high);
  const cost = Array.from({ length: LONG + 1 }, () => Array<number>(LONG + 1).fill(Infinity));
  cost[0][0] = 0;
  for (let i = 1; i <= LONG; i++) for (let j = 1; j <= LONG; j++) cost[i][j] = Math.abs(BASE[i - 1] - b[j - 1]) + Math.min(cost[i - 1][j - 1], cost[i - 1][j], cost[i][j - 1]);
  const pairs: [number, number][] = [];
  for (let i = LONG, j = LONG; i && j; ) {
    pairs.push([i - 1, j - 1]);
    const [d, u, l] = [cost[i - 1][j - 1], cost[i - 1][j], cost[i][j - 1]];
    if (d <= u && d <= l) { i--; j--; } else if (u <= l) i--;
    else j--;
  }
  const direct = BASE.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0);
  const x = (i: number) => 8 + (i / (LONG - 1)) * 344;
  const line = (list: number[], base: number) => list.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${(base - v * 56).toFixed(1)}`).join("");
  return (
    <Lab title="빠르기가 달라도 같은 동작일까요" note="선은 팔을 든 높이가 시간에 따라 바뀌는 모습이에요. 가는 선이 DTW가 지은 짝이에요.">
      <svg viewBox="0 0 360 178" role="img" aria-label="두 동작의 높이와 시간의 짝" className="block w-full rounded-control bg-paper">
        {pairs.filter((_, i) => i % 3 === 0).map(([i, j]) => <path key={`${i}-${j}`} d={`M${x(i)} ${74 - BASE[i] * 56}L${x(j)} ${166 - b[j] * 56}`} stroke={INK} strokeOpacity="0.3" />)}
        <path d={line(BASE, 74)} fill="none" stroke={ORANGE} strokeWidth="3" />
        <path d={line(b, 166)} fill="none" stroke={BLUE} strokeWidth="3" />
      </svg>
      <Legend items={[{ color: ORANGE, name: "본보기 동작" }, { color: BLUE, name: "내 동작" }]} />
      <div className="mt-2 grid gap-x-6 sm:grid-cols-3">
        <Slider label={`늦게 시작 ${wait.toFixed(1)}초`} value={wait} min={0} max={1} step={0.1} onChange={setWait} />
        <Slider label={`빠르기 ${fast.toFixed(1)}배`} value={fast} min={0.8} max={4} step={0.1} onChange={setFast} />
        <Slider label={`든 높이 ${Math.round(high * 100)}%`} value={high} min={0.2} max={1.2} step={0.1} onChange={setHigh} />
      </div>
      <p role="status" className="text-[15px] tabular-nums">
        같은 시각끼리 뺀 차이 <b>{direct.toFixed(1)}</b>, 짝을 지어 뺀 차이 <b>{cost[LONG][LONG].toFixed(1)}</b>
      </p>
    </Lab>
  );
}
