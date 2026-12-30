"use client";

import { useState } from "react";
import { ACTIONS, ACTION_NAME, near, rise, scores, sigmoid, softmax, type Situation } from "@/engines/nemesis/utility";
import { BLUE, INK, Lab, Plot, dot, trace } from "../gravity/plot";
import { Slider } from "../face-match/slider";
import { Check, Choice } from "../motion/controls";

/** 게임이 쓰는 점수 함수를 그대로 부른다. */
export function UtilityProbe() {
  const [distance, setDistance] = useState(380);
  const [hp, setHp] = useState(80);
  const [danger, setDanger] = useState(20);
  const [hidden, setHidden] = useState(false);
  const [landed, setLanded] = useState(false);
  const [T, setT] = useState(0.12);
  const s: Situation = { hp: hp / 100, prey: 0.7, distance: distance / 1000, keep: 0.33, success: 0.3, danger: danger / 100, hidden, settled: 0.3, circling: 0.3, landed, rests: 0.6, helpers: 1, shieldReady: true, last: null, recent: () => 0, promise: () => 0.4 };
  const points = scores(s);
  const chances = softmax(points, T);
  const order = ACTIONS.map((_, i) => i).sort((a, b) => points[b] - points[a]);
  return (
    <Lab title="상황을 바꾸면 하고 싶은 일이 바뀌어요" note="막대는 점수, 숫자는 실제로 고를 확률이에요. 게임의 함수를 그대로 불러요.">
      <ul className="space-y-1">
        {order.map((i) => (
          <li key={ACTIONS[i]} className="grid grid-cols-[76px_1fr_44px] items-center gap-2 text-[14px]">
            <span className="font-semibold">{ACTION_NAME[ACTIONS[i]]}</span>
            <span className="h-4 rounded-[4px] bg-paper">
              <span className="block h-full rounded-[4px]" style={{ width: `${Math.min(100, (points[i] / 1.3) * 100)}%`, background: i === order[0] ? BLUE : "#5C6174" }} />
            </span>
            <span className="text-right font-semibold tabular-nums">{Math.round(chances[i] * 100)}%</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`플레이어와의 거리 ${distance}px`} value={distance} min={60} max={900} step={10} onChange={setDistance} />
        <Slider label={`적의 체력 ${hp}%`} value={hp} min={1} max={100} onChange={setHp} />
        <Slider label={`날아오는 탄환의 위협 ${danger}%`} value={danger} min={0} max={100} onChange={setDanger} />
        <Slider label={`온도 ${T.toFixed(2)}`} value={T} min={0.02} max={1} step={0.01} onChange={setT} />
        <Check label="사이에 기둥이 있음" checked={hidden} onChange={setHidden} />
        <Check label="플레이어의 대시가 방금 끝남" checked={landed} onChange={setLanded} />
      </div>
    </Lab>
  );
}

const CURVES = [
  { id: "line", label: "직선" },
  { id: "sigmoid", label: "시그모이드" },
  { id: "near", label: "종 모양" },
] as const;
type CurveId = (typeof CURVES)[number]["id"];
const FIT = { line: ["다 차는 곳", "너비"], sigmoid: ["절반이 되는 곳", "가파름"], near: ["가장 높은 곳", "너비"] } as const;
/** 입력을 점수로 휘는 세 가지 곡선. */
export function CurveProbe() {
  const [curve, setCurve] = useState<CurveId>("sigmoid");
  const [x, setX] = useState(0.45);
  const [m, setM] = useState(0.55);
  const [w, setW] = useState(0.45);
  const f = (v: number) => (curve === "line" ? rise((v - m + w) / w) : curve === "sigmoid" ? sigmoid(v, m, 2 + w * 28) : near(v, m, 0.05 + w * 0.5));
  return (
    <Lab title="같은 입력, 다른 마음" note="가로는 잃은 체력, 세로는 물러나고 싶은 정도예요.">
      <Choice label="곡선" options={CURVES} value={curve} onChange={setCurve} />
      <Plot
        label={`잃은 체력 ${Math.round(x * 100)}%일 때 점수 ${f(x).toFixed(2)}`}
        reach={1}
        className="mt-3 h-52 sm:h-60"
        draw={(c, k, { width, height }) => {
          const X = (v: number) => -width / 2 + (0.05 + v * 0.9) * width;
          const Y = (v: number) => -height / 2 + (0.1 + v * 0.8) * height;
          trace(c, [X(0), Y(1), X(0), Y(0), X(1), Y(0)], "#8A8FA3", 1.5 / k);
          trace(c, Array.from({ length: 101 }, (_, i) => [X(i / 100), Y(f(i / 100))]).flat(), BLUE, 3.5 / k);
          trace(c, [X(x), Y(0), X(x), Y(f(x)), X(0), Y(f(x))], INK, 1.5 / k, [6 / k, 5 / k]);
          dot(c, X(x), Y(f(x)), 7 / k, INK);
        }}
      />
      <div className="mt-2 grid gap-x-6 sm:grid-cols-3">
        <Slider label={`잃은 체력 ${Math.round(x * 100)}%`} value={x} min={0} max={1} step={0.01} onChange={setX} />
        <Slider label={FIT[curve][0]} value={m} min={0.1} max={1} step={0.01} onChange={setM} />
        <Slider label={FIT[curve][1]} value={w} min={0.05} max={1} step={0.01} onChange={setW} />
      </div>
      <p role="status" className="text-[15px]">
        점수 <b className="tabular-nums">{f(x).toFixed(2)}</b>
      </p>
    </Lab>
  );
}
