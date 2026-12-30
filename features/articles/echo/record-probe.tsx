"use client";

import { useRef, useState } from "react";
import { Recording, sample } from "@/engines/echo/recording";
import { BLUE, INK, Lab, ORANGE, Action, Legend, Plot, dot, trace, useLoop } from "@/features/articles/gravity/plot";
import { Check, Choice } from "@/features/articles/motion/controls";

const RATE = 60;
const LENGTH = RATE * 5;
const REACH = 100;
const RATES = [{ id: "60", label: "60번" }, { id: "20", label: "20번" }, { id: "6", label: "6번" }, { id: "2", label: "2번" }] as const;

/** 손을 대지 않아도 볼 수 있는 보기. 크게 돌다가 한 번 급하게 꺾는다. */
function example() {
  const tape = new Recording(LENGTH, 0);
  for (let i = 0; i < LENGTH; i++) {
    const t = i / LENGTH;
    const zig = t > 0.55 && t < 0.8 ? Math.abs(((t - 0.55) * 12) % 2 - 1) * 60 - 60 : 0;
    tape.write(i, -120 + t * 220, Math.sin(t * Math.PI * 3) * 52 + zig, 0);
  }
  return tape;
}
/** every 걸음마다 하나씩만 남긴 기록. */
function thin(tape: Recording, every: number) {
  const out = new Recording(Math.floor((tape.length - 1) / every) + 1, 0);
  for (let i = 0; i < out.length; i++) out.write(i, tape.x[i * every], tape.y[i * every], 0);
  return out;
}

/** 1번 글: 5초 동안 끈 길을 적고, 적은 간격과 잇는 방법을 바꿔 되풀이한다. */
export function RecordProbe() {
  const [tape, setTape] = useState(example);
  const [writing, setWriting] = useState<Recording | null>(null);
  const [count, setCount] = useState(0);
  const [rate, setRate] = useState<(typeof RATES)[number]["id"]>("6");
  const [join, setJoin] = useState(true);
  const [seam, setSeam] = useState(false);
  const [at, setAt] = useState(0);
  const hand = useRef<{ x: number; y: number } | null>(null);
  const time = useRef(0);
  const every = RATE / Number(rate);
  const kept = thin(tape, every);
  const spot = { x: 0, y: 0 };

  const ref = useLoop(true, (dt) => {
    time.current += dt;
    if (writing) {
      // 화면이 몇 번 그려졌든, 지난 시간만큼 1/60초 간격으로 적는다.
      const until = Math.min(LENGTH, Math.floor(time.current * RATE));
      if (!hand.current) return;
      for (let i = count; i < until; i++) writing.write(i, hand.current.x, hand.current.y, 0);
      setCount(until);
      if (until < LENGTH) return;
      setTape(writing);
      setWriting(null);
      time.current = 0;
      return;
    }
    // 끝과 처음을 이을 때는 돌아오는 구간이 하나 더 생긴다.
    const span = LENGTH / RATE + (seam ? every / RATE : 0);
    if (time.current > span) time.current %= span;
    setAt(time.current * RATE);
  });
  const phase = at / every;
  const last = kept.length - 1;
  if (seam && phase > last) {
    const t = Math.min(1, phase - last);
    spot.x = kept.x[last] + (kept.x[0] - kept.x[last]) * t;
    spot.y = kept.y[last] + (kept.y[0] - kept.y[last]) * t;
  } else sample(kept, join ? phase : Math.floor(phase), spot);

  let off = 0;
  for (let i = 0; i <= last * every; i++) {
    const got = sample(kept, join ? i / every : Math.floor(i / every), { x: 0, y: 0 });
    off = Math.max(off, Math.hypot(got.x - tape.x[i], got.y - tape.y[i]));
  }
  const place = (event: React.PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const scale = Math.min(box.width, box.height) / 2 / REACH;
    hand.current = { x: (event.clientX - box.left - box.width / 2) / scale, y: -(event.clientY - box.top - box.height / 2) / scale };
  };
  return (
    <Lab innerRef={ref} title="직접 움직여 기록해 보세요" note="판 위를 5초 동안 끌면 끝나는 대로 분신이 같은 길을 되풀이합니다. 처음에는 준비해 둔 보기가 돕니다.">
      <div
        className="cursor-crosshair touch-none select-none"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          place(event);
          if (writing) return;
          time.current = 0;
          setCount(0);
          setWriting(new Recording(LENGTH, 0));
        }}
        onPointerMove={(event) => writing && place(event)}
      >
        <Plot
          label={writing ? "지금 기록하는 길" : "기록한 길과 그 길을 되풀이하는 분신"}
          reach={REACH}
          draw={(context) => {
            const line = (from: Recording, n: number) => Array.from({ length: n * 2 }, (_, i) => (i % 2 ? from.y : from.x)[i >> 1]);
            if (writing) {
              trace(context, line(writing, count), BLUE, 3);
              if (hand.current) dot(context, hand.current.x, hand.current.y, 9, BLUE);
              return;
            }
            trace(context, line(tape, LENGTH), "rgba(21,23,35,0.28)", 3);
            if (join) trace(context, line(kept, kept.length), ORANGE, 1.6);
            if (seam) trace(context, [kept.x[last], kept.y[last], kept.x[0], kept.y[0]], ORANGE, 1.6, [2, 5]);
            if (every > 1) for (let i = 0; i < kept.length; i++) dot(context, kept.x[i], kept.y[i], 2.6, ORANGE);
            dot(context, spot.x, spot.y, 10, INK);
            dot(context, spot.x, spot.y, 7.5, "#FFB46B");
          }}
        />
      </div>
      <p className="mt-3 font-semibold tabular-nums">
        {writing ? `기록하는 중 ${(count / RATE).toFixed(1)} / 5.0초` : `표본 ${kept.length}개, ${(kept.length * 9).toLocaleString("ko-KR")}바이트. 가장 크게 벗어난 거리는 판 높이의 ${(off / 2).toFixed(1)}%입니다.`}
      </p>
      <Legend items={[{ color: "rgba(21,23,35,0.4)", name: "실제로 지나간 길" }, { color: ORANGE, name: "기록에서 되살린 길" }]} />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-1 font-semibold">1초에 적는 횟수</p>
          <Choice label="1초에 적는 횟수" options={RATES} value={rate} onChange={setRate} />
        </div>
        <div>
          <Check label="표본 사이를 곧게 잇기" checked={join} onChange={setJoin} />
          <Check label="마지막과 처음도 잇기" checked={seam} onChange={setSeam} />
        </div>
      </div>
      <div className="mt-3">
        <Action
          onClick={() => {
            setWriting(null);
            setTape(example());
            time.current = 0;
          }}
        >
          보기로 되돌리기
        </Action>
      </div>
    </Lab>
  );
}
