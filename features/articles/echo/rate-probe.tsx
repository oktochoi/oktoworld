"use client";

import { useRef, useState } from "react";
import { DT, MOVE } from "@/engines/echo/rules";
import { Slider } from "@/features/articles/face-match/slider";
import { Action, Lab, useLoop } from "@/features/articles/gravity/plot";
import { Choice } from "@/features/articles/motion/controls";

const SCREENS = [30, 60, 144];
const METHODS = [
  { id: "frame", label: "장면마다 더하기" },
  { id: "delta", label: "지난 시간 곱하기" },
  { id: "fixed", label: "고정된 걸음" },
] as const;
type Method = (typeof METHODS)[number]["id"];
const RUN = 1.5;
const END = 2.5;
const fresh = () => SCREENS.map(() => ({ frames: 0, ticks: 0, left: 0, v: 0, x: 0, slid: 0 }));

/** 화면 하나가 1/fps초를 보낸다. 1.5초까지 오른쪽을 누르고 그 뒤로는 손을 뗀다. */
function frame(lane: ReturnType<typeof fresh>[number], fps: number, method: Method) {
  const time = lane.frames / fps;
  lane.frames++;
  const push = (now: number) => (now < RUN - 1e-6 ? MOVE.speed : 0);
  const from = lane.x;
  const gain = (want: number) => (want ? MOVE.gain : MOVE.brake);
  if (method === "frame") {
    const want = push(time);
    lane.v += (want - lane.v) * gain(want);
    lane.x += lane.v / 60;
  } else if (method === "delta") {
    const want = push(time);
    lane.v += (want - lane.v) * Math.min(1, gain(want) * 60 / fps);
    lane.x += lane.v / fps;
  } else {
    lane.left += 1 / fps;
    while (lane.left >= DT - 1e-9) {
      const want = push(lane.ticks * DT);
      lane.v += (want - lane.v) * gain(want);
      lane.x += lane.v * DT;
      lane.ticks++;
      lane.left -= DT;
    }
  }
  if (time >= RUN - 1e-6) lane.slid += lane.x - from;
}

/** 3번 글: 주사율이 다른 세 화면을 흉내 내어 같은 1.5초를 달린다. */
export function RateProbe() {
  const [method, setMethod] = useState<Method>("frame");
  const [running, setRunning] = useState(false);
  const [lanes, setLanes] = useState(() => {
    const made = fresh();
    made.forEach((lane, i) => {
      while (lane.frames < SCREENS[i] * END) frame(lane, SCREENS[i], "frame");
    });
    return made;
  });
  const time = useRef(0);
  const ref = useLoop(running, (dt) => {
    time.current += dt;
    const next = lanes.map((lane) => ({ ...lane }));
    next.forEach((lane, i) => {
      while (lane.frames + 1 <= Math.min(END, time.current) * SCREENS[i] + 1e-6) frame(lane, SCREENS[i], method);
    });
    setLanes(next);
    if (time.current >= END) setRunning(false);
  });
  const go = (id: Method) => {
    setMethod(id);
    time.current = 0;
    setLanes(fresh());
    setRunning(true);
  };
  const range = (values: number[]) => (Math.max(...values) - Math.min(...values)).toFixed(1);
  return (
    <Lab innerRef={ref} title="같은 1.5초를 세 화면에서 달리기" note="세 화면 모두 1.5초 동안 오른쪽을 누르고 손을 뗍니다. 지금 보고 계신 화면이 아니라, 1초에 그 횟수만큼 그리는 화면을 계산으로 흉내 낸 것입니다.">
      <ul className="space-y-3">
        {lanes.map((lane, i) => (
          <li key={SCREENS[i]}>
            <p className="flex justify-between font-semibold tabular-nums">
              <span>1초에 {SCREENS[i]}번</span>
              <span>
                {lane.x.toFixed(1)} <span className="font-normal">(그중 미끄러진 거리 {lane.slid.toFixed(1)})</span>
              </span>
            </p>
            <span aria-hidden="true" className="mt-1 block h-8 rounded-control bg-paper pr-8">
              <span className="relative block h-8">
                <span className="absolute inset-y-3 left-0 rounded-full bg-blue/30" style={{ width: `calc(${(lane.x / 1220) * 100}% + 16px)` }} />
                <span className="absolute top-1 size-6 rounded-full border-2 border-ink bg-lime" style={{ left: `calc(${(lane.x / 1220) * 100}% + 4px)` }} />
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p role="status" className="mt-3 font-semibold tabular-nums">
        {running ? "달리는 중입니다." : `세 화면의 차이는 간 거리에서 ${range(lanes.map(({ x }) => x))}, 미끄러진 거리에서 ${range(lanes.map(({ slid }) => slid))}입니다.`}
      </p>
      <div className="mt-3">
        <Choice label="시간을 다루는 방법" options={METHODS} value={method} onChange={go} />
      </div>
      <div className="mt-3">
        <Action onClick={() => go(method)}>다시 달리기</Action>
      </div>
    </Lab>
  );
}

const CAPS = [{ id: "none", label: "없음" }, { id: "6", label: "6걸음" }, { id: "2", label: "2걸음" }] as const;
/** 3번 글: 한 걸음의 계산이 비싸지면 장면이 어떻게 길어지는지 식으로 따라간다. */
export function SpiralProbe() {
  const [cost, setCost] = useState(20);
  const [cap, setCap] = useState<(typeof CAPS)[number]["id"]>("none");
  const most = cap === "none" ? Infinity : Number(cap);
  const budget = 1000 / 60;
  const frames: { steps: number; ms: number }[] = [];
  let left = 0;
  let last = budget;
  for (let i = 0; i < 16; i++) {
    left += last;
    let steps = Math.floor(left / budget + 1e-6);
    left -= steps * budget;
    if (steps > most) {
      steps = most;
      left = 0;
    }
    last = Math.max(budget, steps * cost);
    frames.push({ steps, ms: last });
  }
  const top = Math.max(200, ...frames.map(({ ms }) => ms));
  return (
    <Lab title="한 걸음의 계산을 비싸게 만들어 보세요" note="막대 하나가 화면 한 장면이고 높이는 그 장면에 걸린 시간입니다. 첫 장면은 1/60초 만에 왔다고 놓고 식으로 계산한 값입니다.">
      <div role="img" aria-label={`장면이 이어지며 걸리는 시간이 ${Math.round(frames[0].ms)}ms에서 ${Math.round(last)}ms가 됨`} className="flex h-40 items-end gap-1 rounded-control bg-paper p-3">
        {frames.map(({ steps, ms }, i) => (
          <span key={i} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center text-[13px] tabular-nums leading-tight">
            {steps}
            <span className="block rounded-t bg-blue" style={{ height: `${(ms / top) * 82}%` }} />
          </span>
        ))}
      </div>
      <p className="mt-2 text-[14px]">막대 위의 수는 그 장면에서 계산한 걸음 수입니다.</p>
      <p role="status" className="mt-2 font-semibold tabular-nums">
        마지막 장면은 {Math.round(last).toLocaleString("ko-KR")}ms 걸렸습니다. {cost <= budget ? "계산이 1/60초 안에 끝나 밀리지 않습니다." : `게임 속 시간은 실제의 ${Math.round((budget / cost) * 100)}% 안팎으로 흐릅니다.`}
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Slider label={`한 걸음의 계산 ${cost}ms`} min={4} max={30} value={cost} onChange={setCost} />
        <div>
          <p className="mb-1 font-semibold">한 장면의 걸음 상한</p>
          <Choice label="한 장면의 걸음 상한" options={CAPS} value={cap} onChange={setCap} />
        </div>
      </div>
    </Lab>
  );
}
