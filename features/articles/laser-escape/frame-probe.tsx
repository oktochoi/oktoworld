"use client";

import { useRef, useState } from "react";
import { Slider } from "../face-match/slider";
import { Action, BLUE, INK, Lab, Legend, ORANGE, Plot, dot, trace, useLoop } from "../gravity/plot";
import { Choice } from "../motion/controls";

const WAYS = [{ id: "hold", label: "마지막 자리에 머물기" }, { id: "blend", label: "두 장 사이 잇기" }, { id: "ahead", label: "앞질러 그리기" }] as const;
type Way = (typeof WAYS)[number]["id"];
/** 진짜 손의 자리. 빨랐다 느렸다 하며 오간다. */
const hand = (t: number) => 90 * Math.sin(t * 2.3) + 45 * Math.sin(t * 4.1 + 1);
/** t초에 화면에 그려지는 자리. 카메라는 1/fps마다 찍고 latency초 뒤에 결과가 온다. */
function drawn(t: number, fps: number, latency: number, way: Way) {
  const k = Math.floor((t - latency) * fps);
  const [a, b] = [(k - 1) / fps, k / fps];
  if (way === "hold") return hand(b);
  if (way === "blend") return hand(a) + (hand(b) - hand(a)) * Math.min(1, (t - latency - b) * fps);
  return hand(b) + (hand(b) - hand(a)) * fps * Math.min(0.09, t - b) * 0.7;
}
/** 추론이 느려도 화면은 1초에 60번 그린다. 그 사이를 무엇으로 채울까. */
export function ShowProbe() {
  const [fps, setFps] = useState(15);
  const [late, setLate] = useState(60);
  const [way, setWay] = useState<Way>("hold");
  const [run, setRun] = useState(false);
  const [now, setNow] = useState(3);
  const clock = useRef(3);
  const ref = useLoop(run, (dt) => setNow((clock.current += dt)));
  let [sum, jump] = [0, 0];
  for (let i = 0; i < 600; i++) {
    const t = 1 + i / 60;
    const d = drawn(t, fps, late / 1000, way);
    sum += (d - hand(t)) ** 2;
    jump += Math.abs(d - drawn(t - 1 / 60, fps, late / 1000, way) - (hand(t) - hand(t - 1 / 60)));
  }
  return (
    <Lab innerRef={ref} title="추론과 화면의 빠르기를 따로 바꿔 보세요" note="위쪽 점이 진짜 손, 아래쪽 점이 화면에 그린 손이에요. 뒤의 선은 지난 1.5초예요.">
      <Choice label="사이를 채우는 방법" options={WAYS} value={way} onChange={setWay} />
      <div className="mt-3">
        <Plot
          label={`진짜 손 ${hand(now).toFixed(0)}, 그린 손 ${drawn(now, fps, late / 1000, way).toFixed(0)}`}
          reach={110}
          draw={(c, k, { width }) => {
            const wide = Math.min(1, width / 300);
            const [real, shown]: [number[], number[]] = [[], []];
            for (let i = 0; i <= 90; i++) {
              const t = now - i / 60;
              const y = 66 - i * 1.75;
              real.push(hand(t) * wide, y);
              shown.push(drawn(t, fps, late / 1000, way) * wide, y);
            }
            trace(c, real, INK, 2 / k, [5 / k, 5 / k]);
            trace(c, shown, BLUE, 2.5 / k);
            dot(c, real[0], 90, 9, INK);
            dot(c, shown[0], 66, 9, BLUE);
          }}
        />
      </div>
      <Legend items={[{ color: INK, name: "진짜 손", dashed: true }, { color: BLUE, name: "화면에 그린 손" }]} />
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`추론 1초에 ${fps}번`} value={fps} min={5} max={60} onChange={setFps} />
        <Slider label={`찍고 결과가 오기까지 ${late}ms`} value={late} min={0} max={200} step={5} onChange={setLate} />
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <Action onClick={() => setRun(!run)}>{run ? "멈추기" : "움직이기"}</Action>
        <p role="status" className="text-[15px] tabular-nums">진짜와의 차이 <b>{Math.sqrt(sum / 600).toFixed(1)}</b>, 한 화면마다 덜컥거림 <b>{(jump / 600).toFixed(2)}</b></p>
      </div>
    </Lab>
  );
}

/** 빛은 1.0~1.3초에 켜진다. 몸은 그 앞뒤로 비켰다가 돌아온다. */
export function LateProbe() {
  const [go, setGo] = useState(0.98);
  const [late, setLate] = useState(120);
  const [fps, setFps] = useState(15);
  const [on, off] = [1, 1.3];
  const back = go + 0.42;
  const safe = (t: number) => t >= go && t < back;
  const shots = Array.from({ length: Math.floor(2 * fps) }, (_, i) => (i + 0.4) / fps);
  const truth = safe(on) && safe(off - 1e-6);
  const arrive = !shots.some((t) => t + late / 1000 >= on && t + late / 1000 < off && !safe(t));
  const taken = !shots.some((t) => t >= on && t < off && !safe(t));
  const x = (t: number) => 14 + ((t - 0.5) / 1.3) * 332;
  const say = (ok: boolean) => (ok ? "피했다" : "맞았다");
  return (
    <Lab title="언제의 몸으로 판정할까요" note="주황 띠는 빛이 켜진 시간, 파란 띠는 몸을 비킨 시간이에요. 위의 점은 찍은 때, 아래 점은 결과가 온 때예요.">
      <svg viewBox="0 0 360 150" role="img" aria-label={`참값 ${say(truth)}, 도착한 때로 판정하면 ${say(arrive)}, 찍은 때로 판정하면 ${say(taken)}`} className="block w-full rounded-control bg-paper">
        <rect x={x(on)} y="8" width={x(off) - x(on)} height="134" fill={ORANGE} fillOpacity="0.28" />
        <rect x={x(go)} y="22" width={x(Math.min(1.8, back)) - x(go)} height="22" rx="4" fill={BLUE} />
        {shots.filter((t) => t > 0.52 && t < 1.78).map((t) => (
          <g key={t}>
            {t + late / 1000 < 1.78 && <path d={`M${x(t)} 72L${x(t + late / 1000)} 118`} stroke={INK} strokeOpacity="0.4" />}
            <circle cx={x(t)} cy="72" r="5.5" fill={safe(t) ? BLUE : "#fff"} stroke={INK} strokeWidth="2" />
            {t + late / 1000 < 1.78 && <circle cx={x(t + late / 1000)} cy="118" r="5.5" fill={safe(t) ? BLUE : "#fff"} stroke={INK} strokeWidth="2" />}
          </g>
        ))}
      </svg>
      <div className="mt-2 grid gap-x-6 sm:grid-cols-3">
        <Slider label={`비키기 시작 ${go.toFixed(2)}초`} value={go} min={0.6} max={1.3} step={0.02} onChange={setGo} />
        <Slider label={`결과가 늦는 시간 ${late}ms`} value={late} min={0} max={250} step={10} onChange={setLate} />
        <Slider label={`추론 1초에 ${fps}번`} value={fps} min={8} max={60} onChange={setFps} />
      </div>
      <p role="status" className="text-[15px]">
        참값은 <b>{say(truth)}</b>. 결과가 온 때로 보면 <b>{say(arrive)}</b>, 찍은 때로 보면 <b>{say(taken)}</b>.
      </p>
    </Lab>
  );
}
