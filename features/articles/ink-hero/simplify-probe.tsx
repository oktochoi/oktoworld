"use client";

import { useMemo, useState } from "react";
import { segmentDistance, simplify, type P } from "@/engines/ink/geometry";
import { Slider } from "../face-match/slider";
import { BLUE, INK, Lab, Legend } from "../gravity/plot";
import { Choice, Pad } from "./pad";
import { CORAL, Line, px, py, RED, U } from "./parts";
import { hand } from "./hand";

const H = 4.6;
const lower = (path: P[]): P[] => path.map(([x, y]) => [x, y - 2.7]);
const START = lower(hand(10_000));
const far = (raw: readonly P[], line: readonly P[]) => {
  let [best, at] = [0, 0];
  let k = 0;
  // 줄인 점은 원래 점의 일부이므로 같은 구간끼리만 견주면 된다.
  raw.forEach((p, i) => {
    if (k + 2 < line.length && p === line[k + 1]) k++;
    const d = segmentDistance(p, line[k], line[Math.min(line.length - 1, k + 1)]);
    if (d > best) [best, at] = [d, i];
  });
  return { best, at };
};
/** 허용값을 움직이며 점이 몇 개 남는지 본다. */
export function SimplifyProbe() {
  const [raw, setRaw] = useState<P[]>(START);
  const [e, setE] = useState(30);
  // 눈금 하나에 같은 배수로 커진다. 0.001m에서 1m까지.
  const epsilon = 10 ** (-3 + e / 25);
  const line = useMemo(() => simplify(raw, epsilon), [raw, epsilon]);
  const worst = useMemo(() => far(raw, line), [raw, line]);
  return (
    <Lab title="허용값을 밀어 보세요" note="처음 선은 점 10,000개예요. 직접 그어도 돼요.">
      <Pad h={H} label="점이 많은 선과 줄인 선" onDraw={setRaw}>
        <Line points={raw} h={H} color="#A9B6E8" width={6} />
        <Line points={line} h={H} color={INK} width={2} />
        {line.length < 400 && line.map((p, i) => <circle key={i} cx={px(p[0])} cy={py(p[1], H)} r={line.length > 120 ? 2 : 4} fill={CORAL} stroke={INK} strokeWidth={line.length > 120 ? 0.6 : 1.5} />)}
        {worst.best > 0 && <circle cx={px(raw[worst.at][0])} cy={py(raw[worst.at][1], H)} r="9" fill="none" stroke={RED} strokeWidth="2.5" />}
      </Pad>
      <Legend items={[{ color: "#A9B6E8", name: "원래 선" }, { color: INK, name: "줄인 선" }, { color: RED, name: "가장 많이 어긋난 곳" }]} />
      <div className="mt-2"><Slider label={`허용값 ε ${epsilon < 0.0095 ? `${(epsilon * 1000).toFixed(1)}mm` : `${(epsilon * 100).toFixed(1)}cm`}`} value={e} min={0} max={75} onChange={setE} /></div>
      <p role="status" className="text-[15px] tabular-nums">점 {raw.length.toLocaleString("ko")}개 가운데 <b>{line.length.toLocaleString("ko")}개</b>가 남았고, 가장 많이 어긋난 곳은 {(worst.best * 100).toFixed(2)}cm예요.</p>
    </Lab>
  );
}

const FEW: P[] = [[0.6, 0.9], [1.4, 1.5], [2.2, 2.6], [3, 3.5], [3.8, 3.7], [4.6, 3.1], [5.4, 2], [6.2, 1.2], [7, 1.1], [7.8, 1.6], [8.6, 2.6], [9.4, 3.2]];
interface Ask { from: number; to: number; at: number; far: number; keep: boolean }
/** 재귀가 묻는 순서를 그대로 적는다. */
const asks = (path: P[], epsilon: number) => {
  const out: Ask[] = [];
  const stack: [number, number][] = [[0, path.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop()!;
    if (to - from < 2) continue;
    let [best, at] = [0, from + 1];
    for (let i = from + 1; i < to; i++) {
      const d = segmentDistance(path[i], path[from], path[to]);
      if (d > best) [best, at] = [d, i];
    }
    out.push({ from, to, at, far: best, keep: best > epsilon });
    if (best > epsilon) stack.push([at, to], [from, at]);
  }
  return out;
};
/** 점 열둘을 한 번에 하나씩 묻는다. */
export function SplitProbe() {
  const [epsilon, setEpsilon] = useState("0.3");
  const [step, setStep] = useState(0);
  const list = useMemo(() => asks(FEW, Number(epsilon)), [epsilon]);
  const n = Math.min(step, list.length);
  const kept = [0, FEW.length - 1, ...list.slice(0, n).filter((a) => a.keep).map((a) => a.at)].sort((a, b) => a - b);
  const now = list[n - 1];
  return (
    <Lab title="가장 먼 점에게 묻기" note="단계를 밀면 알고리즘이 묻는 순서대로 진행돼요.">
      <svg viewBox={`0 0 ${10 * U} ${4.4 * U}`} role="img" aria-label="점 열두 개와 지금까지 정해진 선" className="block w-full rounded-control bg-paper">
        <Line points={FEW} h={4.4} color="#A9B6E8" width={2} />
        <Line points={kept.map((i) => FEW[i])} h={4.4} color={BLUE} width={3} />
        {now && <line x1={px(FEW[now.from][0])} y1={py(FEW[now.from][1], 4.4)} x2={px(FEW[now.to][0])} y2={py(FEW[now.to][1], 4.4)} stroke={RED} strokeWidth="2" strokeDasharray="5 5" />}
        {FEW.map((p, i) => <circle key={i} cx={px(p[0])} cy={py(p[1], 4.4)} r={kept.includes(i) ? 6.5 : 4} fill={now?.at === i ? RED : kept.includes(i) ? CORAL : "#fff"} stroke={INK} strokeWidth="1.6" />)}
      </svg>
      <div className="mt-3"><Choice label="허용값" value={epsilon} onChange={(v) => { setEpsilon(v); setStep(0); }} options={[["0.1", "ε 10cm"], ["0.3", "ε 30cm"], ["0.8", "ε 80cm"]]} /></div>
      <Slider label={`단계 ${n} / ${list.length}`} value={n} min={0} max={list.length} onChange={setStep} />
      <p role="status" className="min-h-[3em] text-[15px] tabular-nums">{now ? `${now.from + 1}번과 ${now.to + 1}번을 잇는 직선에서 가장 먼 점은 ${now.at + 1}번, ${(now.far * 100).toFixed(0)}cm 떨어져 있어요. ${now.keep ? "허용값보다 머니 남기고 둘로 나눠요." : "허용값 안이라 사이의 점을 모두 버려요."}` : "처음에는 양 끝의 점만 남긴 직선이에요."}</p>
    </Lab>
  );
}
