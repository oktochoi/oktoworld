"use client";

import { useRef, useState } from "react";
import { Slider } from "../face-match/slider";
import { Action, BLUE, INK, Lab, Legend, ORANGE, useLoop } from "../gravity/plot";
import { Check, Choice } from "../motion/controls";
import { FRAMES } from "./samples";

const SIZE = 256;
const GRIDS = [{ id: "8", label: "8칸" }, { id: "16", label: "16칸" }, { id: "32", label: "32칸" }, { id: "64", label: "64칸" }] as const;

/** 열지도의 칸에서 관절의 자리를 읽는 두 가지 방법. */
export function HeatProbe() {
  const [grid, setGrid] = useState<(typeof GRIDS)[number]["id"]>("16");
  const [x, setX] = useState(118);
  const [spread, setSpread] = useState(14);
  const n = Number(grid);
  const cell = SIZE / n;
  const y = 131;
  const heat: number[] = [];
  let [sum, sx, sy, top] = [0, 0, 0, 0];
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const [cx, cy] = [(c + 0.5) * cell, (r + 0.5) * cell];
      const h = Math.exp(-((cx - x) ** 2 + (cy - y) ** 2) / (2 * spread * spread));
      if (h > (heat[top] ?? 0)) top = heat.length;
      heat.push(h);
      sum += h;
      sx += h * cx;
      sy += h * cy;
    }
  const peak = [((top % n) + 0.5) * cell, (Math.floor(top / n) + 0.5) * cell];
  const mean = [sx / sum, sy / sum];
  const off = (p: number[]) => Math.hypot(p[0] - x, p[1] - y).toFixed(1);
  const mark = (p: number[], color: string) => <path d={`M${p[0] - 9} ${p[1]}h18M${p[0]} ${p[1] - 9}v18`} stroke={color} strokeWidth="3" />;
  return (
    <Lab title="칸으로 된 지도에서 손목을 찾아요" note="진한 칸일수록 손목이 있을 것 같은 곳이에요. 진짜 자리는 검은 동그라미예요.">
      <svg viewBox={`40 60 176 140`} role="img" aria-label={`가장 진한 칸은 ${off(peak)}화소, 무게 평균은 ${off(mean)}화소 벗어남`} className="mx-auto block w-full max-w-lg rounded-control bg-paper">
        {heat.map((h, i) => h / heat[top] > 0.01 && <rect key={i} x={(i % n) * cell} y={Math.floor(i / n) * cell} width={cell} height={cell} fill={BLUE} fillOpacity={(h / heat[top]) * 0.6} />)}
        {n < 64 && Array.from({ length: n + 1 }, (_, i) => <path key={i} d={`M${i * cell} 0V256M0 ${i * cell}H256`} stroke={INK} strokeOpacity="0.13" strokeWidth="0.6" />)}
        <circle cx={x} cy={y} r="5" fill="none" stroke={INK} strokeWidth="2.5" />
        {mark(peak, ORANGE)}
        {mark(mean, "#0B7A53")}
      </svg>
      <Legend items={[{ color: ORANGE, name: "가장 진한 칸의 가운데" }, { color: "#0B7A53", name: "모든 칸의 무게 평균" }]} />
      <div className="mt-3"><Choice label="지도의 촘촘함" options={GRIDS} value={grid} onChange={setGrid} /></div>
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`손목의 진짜 자리 ${x}`} value={x} min={90} max={166} onChange={setX} />
        <Slider label={`번진 정도 ${spread}`} value={spread} min={4} max={26} onChange={setSpread} />
      </div>
      <p role="status" className="text-[15px] tabular-nums">
        가장 진한 칸은 <b>{off(peak)}화소</b>, 무게 평균은 <b>{off(mean)}화소</b> 벗어났어요. 관절 33개의 지도는 숫자 {(n * n * 33).toLocaleString("ko-KR")}개예요.
      </p>
    </Lab>
  );
}

const BONES = [[3, 4], [3, 5], [5, 7], [4, 6], [6, 8]] as const;
const NAMES = ["코", "귀", "귀", "어깨", "어깨", "팔꿈치", "팔꿈치", "손목", "손목"];
/** 촬영물에서 뽑은 실제 좌표를 켜고 끄며 본다. */
export function JointProbe() {
  const [at, setAt] = useState(0);
  const [play, setPlay] = useState(false);
  const [mirror, setMirror] = useState(true);
  const [fix, setFix] = useState(false);
  const [need, setNeed] = useState(0.3);
  const clock = useRef(0);
  const ref = useLoop(play, (dt) => {
    clock.current += dt * 15;
    if (clock.current >= 1) {
      setAt((v) => (v + Math.floor(clock.current)) % FRAMES.length);
      clock.current %= 1;
    }
  });
  const pose = FRAMES[at];
  // 비율을 고치지 않으면 가로 1과 세로 1을 같은 길이로 그린다.
  const w = fix ? 266.7 : 200;
  const p = pose.map(([x, y, c]) => ({ x: 180 + ((mirror ? 1 - x : x) - 0.5) * w, y: 8 + y * 200, c }));
  const wide = Math.hypot((pose[3][0] - pose[4][0]) * (fix ? 4 / 3 : 1), pose[3][1] - pose[4][1]);
  return (
    <Lab innerRef={ref} title="모델이 내놓은 실제 좌표예요" note="카메라 앞에 가만히 앉은 촬영물에서 뽑은 관절 아홉 개예요. 영상은 없고 좌표만 있어요.">
      <svg viewBox="0 0 360 216" role="img" aria-label={`${at + 1}번째 장의 관절`} className="block w-full rounded-control bg-paper">
        <rect x={180 - w / 2} y="8" width={w} height="200" fill="none" stroke={INK} strokeOpacity="0.35" strokeDasharray="5 5" />
        {BONES.map(([a, b]) => {
          const sure = p[a].c > need && p[b].c > need;
          return <path key={`${a}${b}`} d={`M${p[a].x} ${p[a].y}L${p[b].x} ${p[b].y}`} stroke={sure ? BLUE : "#8A8FA3"} strokeWidth={sure ? 5 : 2} strokeDasharray={sure ? undefined : "4 5"} strokeLinecap="round" />;
        })}
        {p.map((q, i) => <circle key={i} cx={q.x} cy={q.y} r={i < 3 ? 4 : 5.5} fill={q.c > need ? INK : "#fff"} stroke={INK} strokeWidth="2" />)}
      </svg>
      <div className="mt-1 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`장면 ${at + 1} / ${FRAMES.length}`} value={at} min={0} max={FRAMES.length - 1} onChange={(v) => { setPlay(false); setAt(v); }} />
        <Slider label={`믿을 신뢰도 ${need.toFixed(2)} 넘을 때`} value={need} min={0} max={0.95} step={0.05} onChange={setNeed} />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <Action onClick={() => setPlay(!play)}>{play ? "멈추기" : "이어 보기"}</Action>
        <Check label="거울처럼 뒤집기" checked={mirror} onChange={setMirror} />
        <Check label="가로세로 비율 고치기" checked={fix} onChange={setFix} />
      </div>
      <p role="status" className="mt-1 text-[15px] tabular-nums">
        어깨너비 <b>{wide.toFixed(3)}</b>, 믿지 못해 버린 관절 <b>{pose.flatMap((q, i) => (q[2] > need ? [] : [NAMES[i]])).join(", ") || "없음"}</b>
      </p>
    </Lab>
  );
}
