"use client";

import { useState } from "react";
import { sweep } from "@/engines/echo/collide";
import { BODY } from "@/engines/echo/rules";
import { Slider } from "@/features/articles/face-match/slider";
import { BLUE, INK, Lab, Legend, ORANGE, Plot, dot, trace } from "@/features/articles/gravity/plot";
import { Choice } from "@/features/articles/motion/controls";

const ring = (context: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, width = 2, dash: number[] = []) => {
  context.beginPath();
  context.arc(x, y, r, 0, Math.PI * 2);
  context.setLineDash(dash);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
  context.setLineDash([]);
};
const box = (context: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.strokeRect(x - r, y - r, r * 2, r * 2);
};

/** 2번 글: 분신을 끌어 겹쳐 보고 판정의 모양과 크기를 바꾼다. */
export function OverlapProbe() {
  const [at, setAt] = useState({ x: 36, y: 27 });
  const [shape, setShape] = useState<"circle" | "box">("circle");
  const [size, setSize] = useState(17);
  const far = Math.hypot(at.x, at.y);
  const round = far < size * 2;
  const square = Math.abs(at.x) < size * 2 && Math.abs(at.y) < size * 2;
  const hit = shape === "circle" ? round : square;
  const body = far < BODY * 2;
  const move = (event: React.PointerEvent<HTMLElement>) => {
    const area = event.currentTarget.getBoundingClientRect();
    const scale = Math.min(area.width, area.height) / 2 / 80;
    const clamp = (value: number, most: number) => Math.max(-most, Math.min(most, value));
    setAt({ x: Math.round(clamp((event.clientX - area.left - area.width / 2) / scale, 95)), y: Math.round(clamp(-(event.clientY - area.top - area.height / 2) / scale, 70)) });
  };
  return (
    <Lab title="분신을 끌어 겹쳐 보세요" note="옅은 원이 눈에 보이는 몸이고, 안쪽의 선이 부딪혔는지 따지는 영역입니다. ECHO의 몸은 반지름 25, 판정은 17입니다.">
      <div
        className="cursor-grab touch-none select-none"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          move(event);
        }}
        onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && move(event)}
      >
        <Plot
          label={hit ? "두 판정 영역이 겹쳐 있다" : "두 판정 영역이 떨어져 있다"}
          reach={80}
          draw={(context) => {
            dot(context, 0, 0, BODY, "rgba(120,190,40,0.32)");
            dot(context, at.x, at.y, BODY, "rgba(255,85,119,0.28)");
            trace(context, [0, 0, at.x, at.y], INK, 1.2, [3, 4]);
            const draw = shape === "circle" ? ring : box;
            draw(context, 0, 0, size, hit ? ORANGE : BLUE);
            draw(context, at.x, at.y, size, hit ? ORANGE : BLUE);
          }}
        />
      </div>
      <p role="status" className="mt-3 font-semibold tabular-nums">
        {hit ? "부딪혔습니다." : body ? "몸은 겹쳐 보이지만 살았습니다." : "닿지 않았습니다."} 중심 사이 {far.toFixed(1)}, 반지름의 합 {size * 2}.
        {shape === "box" && square && !round && " 원으로 재면 닿지 않은 자리입니다."}
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-1 font-semibold">판정의 모양</p>
          <Choice label="판정의 모양" options={[{ id: "circle", label: "원" }, { id: "box", label: "네모" }]} value={shape} onChange={setShape} />
        </div>
        <Slider label={`판정의 반지름 ${size}`} min={6} max={25} value={size} onChange={setSize} />
        <Slider label={`분신의 가로 자리 ${at.x}`} min={-95} max={95} value={at.x} onChange={(x) => setAt({ ...at, x })} />
        <Slider label={`분신의 세로 자리 ${at.y}`} min={-70} max={70} value={at.y} onChange={(y) => setAt({ ...at, y })} />
      </div>
    </Lab>
  );
}

const R = 34;
/** 2번 글: 빠르게 지나가는 원을 끝점 검사와 연속 검사가 어떻게 다르게 보는가. */
export function TunnelProbe() {
  const [step, setStep] = useState(110);
  const [aim, setAim] = useState(14);
  const [phase, setPhase] = useState(0.2);
  const [parts, setParts] = useState<"1" | "2" | "4">("1");
  const n = Number(parts);
  const from = -150 - step * phase;
  const spots: number[] = [];
  for (let x = from; x < 190; x += step / n) spots.push(x);
  const seen = spots.findIndex((x) => x * x + aim * aim < R * R);
  let touch: number | null = null;
  let when = 0;
  let order = 0;
  for (let x = from, i = 1; touch === null && x < 190; x += step, i++) {
    const t = sweep(x, aim, step, 0, R);
    if (t < 0) continue;
    touch = x + step * t;
    when = t;
    order = i;
  }
  const perSecond = Math.round(step * 60).toLocaleString("ko-KR");
  return (
    <Lab title="속도를 올려 보세요" note="오른쪽으로 날아가는 점이 가운데 원에 닿는지 봅니다. 두 원의 충돌은 한쪽을 점으로 줄이고 다른 쪽의 반지름에 그만큼 더한 것과 같습니다.">
      <Plot
        label={`${touch === null ? "지나는 길이 원에 닿지 않는다" : seen < 0 ? "원을 지나가지만 멈춘 자리는 모두 원 밖이다" : "멈춘 자리 하나가 원 안에 있다"}`}
        reach={56}
        className="h-44 sm:h-60"
        draw={(context, _scale, { width }) => {
          const half = width / 2;
          dot(context, 0, 0, R, "rgba(41,70,232,0.14)");
          ring(context, 0, 0, R, BLUE, 1.6);
          trace(context, [-half, aim, half, aim], "rgba(21,23,35,0.35)", 0.8);
          spots.forEach((x, i) => dot(context, x, aim, i % n ? 2.4 : 3.6, x * x + aim * aim < R * R ? ORANGE : INK));
          if (touch !== null) ring(context, touch, aim, 5.5, ORANGE, 2);
        }}
      />
      <Legend items={[{ color: INK, name: "검사하는 자리" }, { color: ORANGE, name: "닿았다고 본 자리(고리는 연속 검사)" }]} />
      <ul className="mt-3 space-y-1 font-semibold tabular-nums">
        <li>자리만 보는 검사: {touch === null ? "닿지 않음" : seen < 0 ? "놓쳤습니다" : `${Math.ceil(seen / n)}번째 걸음에 알아챔`}</li>
        <li>연속 검사: {touch === null ? "닿지 않음" : `${order}번째 걸음의 ${(when * 100).toFixed(0)}% 지점에서 닿음`}</li>
      </ul>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Slider label={`한 걸음에 ${step}, 60분의 1초 걸음이면 초당 ${perSecond}`} min={6} max={160} value={step} onChange={setStep} />
        <Slider label={`중심에서 비껴간 거리 ${aim}`} min={-45} max={45} value={aim} onChange={setAim} />
        <Slider label={`첫 자리 ${Math.round(phase * 100)}%`} min={0} max={1} step={0.01} value={phase} onChange={setPhase} />
        <div>
          <p className="mb-1 font-semibold">한 걸음을 나누어 보기</p>
          <Choice label="한 걸음을 나누어 보기" options={[{ id: "1", label: "그대로" }, { id: "2", label: "둘로" }, { id: "4", label: "넷으로" }]} value={parts} onChange={setParts} />
        </div>
      </div>
    </Lab>
  );
}
