"use client";

import { useMemo, useState } from "react";
import { Ema, Kalman, MovingAverage, OneEuro, type Filter } from "@/engines/laser/filters";
import { createRandom } from "@/engines/random";
import { Slider } from "../face-match/slider";
import { Action, BLUE, INK, Lab, Legend } from "../gravity/plot";
import { Check, Choice } from "../motion/controls";
import { BARE_NOSE, TRUE_NOSE } from "./samples";

const FPS = 30;
const COUNT = 240;
/** 4초 가만히 있다가 두 번 재빨리 옮기고 천천히 오간다. 단위는 어깨너비의 %. */
const MADE = Array.from({ length: COUNT }, (_, i) => {
  const t = i / FPS;
  const ease = (from: number) => {
    const k = Math.min(1, Math.max(0, (t - from) / 0.3));
    return k * k * (3 - 2 * k);
  };
  return t < 4 ? 0 : 40 * ease(4.2) - 80 * ease(5.2) + 40 * ease(6.2) + (t > 6.8 ? 12 * Math.sin((t - 6.8) * Math.PI) : 0);
});
const WAYS = [{ id: "ma", label: "이동 평균" }, { id: "ema", label: "지수 평균" }, { id: "euro", label: "One Euro" }, { id: "kalman", label: "칼만" }] as const;
const SOURCES = [{ id: "made", label: "만든 신호" }, { id: "real", label: "실제 코의 좌표" }] as const;
const mean = (a: readonly number[]) => a.reduce((x, y) => x + y, 0) / a.length;

/** 참값을 얼마나 늦추면 거른 값과 가장 잘 겹치는가(ms). */
function lag(truth: readonly number[], got: readonly number[]) {
  let best = [Infinity, 0];
  for (let ms = -40; ms <= 400; ms += 4) {
    let e = 0;
    for (let i = 125; i < COUNT; i++) {
      const k = Math.min(COUNT - 1, i - (ms / 1000) * FPS);
      const lo = Math.floor(k);
      e += (truth[lo] + (truth[Math.min(COUNT - 1, lo + 1)] - truth[lo]) * (k - lo) - got[i]) ** 2;
    }
    if (e < best[0]) best = [e, ms];
  }
  return best[1];
}

/** 잡음을 만들고 거르개를 골라 흔들림과 늦음을 함께 본다. */
export function NoiseProbe() {
  const [source, setSource] = useState<"made" | "real">("made");
  const [noise, setNoise] = useState(2);
  const [seed, setSeed] = useState(1);
  const [way, setWay] = useState<(typeof WAYS)[number]["id"]>("ma");
  const [size, setSize] = useState(5);
  const [alpha, setAlpha] = useState(0.4);
  const [min, setMin] = useState(1.6);
  const [beta, setBeta] = useState(0.12);
  const [q, setQ] = useState(20);
  const [close, setClose] = useState(false);
  const truth = source === "made" ? MADE : TRUE_NOSE;
  const raw = useMemo(() => {
    if (source === "real") return BARE_NOSE;
    const random = createRandom(seed * 77);
    return MADE.map((v) => v + noise * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random()));
  }, [source, noise, seed]);
  // 필터는 어깨너비를 1로 센다. 그래프만 %로 바꾼다.
  const make = (): Filter => (way === "ma" ? new MovingAverage(size) : way === "ema" ? new Ema(alpha) : way === "euro" ? new OneEuro(min, beta * 100) : new Kalman(q, 0.0004));
  const filter = make();
  const got = raw.map((v, i) => filter.push(v / 100, 1 + i / FPS) * 100);
  const shake = (a: readonly number[]) => mean(a.slice(31, 118).map((v, i) => Math.abs(v - a[30 + i])));
  const [w, top] = [360, close ? Math.max(3, noise * 2.2) : 62];
  const [a, b] = close ? [20, 118] : [0, COUNT - 1];
  const line = (list: readonly number[]) =>
    list.slice(a, b + 1).map((v, i) => `${i ? "L" : "M"}${(4 + (i / (b - a)) * (w - 8)).toFixed(1)} ${(100 - (v / top) * 92).toFixed(1)}`).join("");
  return (
    <Lab title="떨림을 지우면 무엇을 잃을까요" note="앞의 4초는 가만히, 그 뒤로는 움직여요. 회색은 카메라가 준 값이고 파란 선은 거른 값이에요.">
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Choice label="신호" options={SOURCES} value={source} onChange={setSource} />
        <Choice label="거르는 방법" options={WAYS} value={way} onChange={setWay} />
      </div>
      <svg viewBox={`0 0 ${w} 200`} role="img" aria-label="참값, 카메라가 준 값, 거른 값의 그래프" className="mt-3 block w-full rounded-control bg-paper">
        <path d={line(raw)} fill="none" stroke="#9AA0B5" strokeWidth="1.4" />
        <path d={line(truth)} fill="none" stroke={INK} strokeWidth="1.6" strokeDasharray="5 4" />
        <path d={line(got)} fill="none" stroke={BLUE} strokeWidth="2.2" />
      </svg>
      <Legend items={[{ color: INK, name: "참값", dashed: true }, { color: "#9AA0B5", name: "카메라가 준 값" }, { color: BLUE, name: "거른 값" }]} />
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        {source === "made" && <Slider label={`잡음의 크기 ${noise.toFixed(1)}%`} value={noise} min={0} max={8} step={0.5} onChange={setNoise} />}
        {way === "ma" && <Slider label={`평균 낼 장 수 ${size}`} value={size} min={1} max={15} onChange={setSize} />}
        {way === "ema" && <Slider label={`새 값을 받는 비율 α ${alpha.toFixed(2)}`} value={alpha} min={0.05} max={1} step={0.05} onChange={setAlpha} />}
        {way === "euro" && <Slider label={`가장 낮은 차단 주파수 ${min.toFixed(1)}Hz`} value={min} min={0.1} max={6} step={0.1} onChange={setMin} />}
        {way === "euro" && <Slider label={`빠르기를 따르는 정도 β ${(beta * 100).toFixed(0)}`} value={beta} min={0} max={0.4} step={0.01} onChange={setBeta} />}
        {way === "kalman" && <Slider label={`움직임을 의심하는 정도 q ${q}`} value={q} min={0.5} max={200} step={0.5} onChange={setQ} />}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        {source === "made" && <Action onClick={() => setSeed(seed + 1)}>잡음 다시 만들기</Action>}
        <Check label="가만히 있는 곳만 크게" checked={close} onChange={setClose} />
      </div>
      <p role="status" className="mt-1 text-[15px] tabular-nums">
        한 장마다 떠는 폭 {shake(raw).toFixed(2)}% → <b>{shake(got).toFixed(2)}%</b>, 움직일 때 늦음 <b>{lag(truth, got)}ms</b>
      </p>
    </Lab>
  );
}
