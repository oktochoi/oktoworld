"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_PROFILE, danger, peak, rms, toDb } from "@/engines/scream/level";
import { MicError, openMic, type Mic } from "@/features/games/dont-scream/mic";
import { Slider } from "../face-match/slider";
import { Action, BLUE, INK, Lab, Legend, ORANGE, useLoop } from "../gravity/plot";
import { Choice } from "../motion/controls";
import { Chart, FAINT, Values, level, line } from "./chart";

const N = 1024;
const WHY = { unsupported: "이 브라우저에서는 마이크를 읽을 수 없습니다.", denied: "마이크 허용을 받지 못했습니다. 아래에서 만든 파형으로 해 볼 수 있습니다.", missing: "마이크가 보이지 않습니다.", busy: "다른 프로그램이 마이크를 쓰고 있습니다.", failed: "마이크를 열지 못했습니다." };
type Shape = "sine" | "square" | "click" | "noise" | "mic";
/** 파형 하나에서 봉우리와 RMS, dBFS를 함께 읽는다. 마이크는 누른 뒤에만 켜고 소리는 저장하지 않는다. */
export function LevelProbe() {
  const [shape, setShape] = useState<Shape>("sine");
  const [size, setSize] = useState(-12);
  const [wave, setWave] = useState(() => new Float32Array(N));
  const [trouble, setTrouble] = useState("");
  const mic = useRef<{ mic: Mic; context: AudioContext } | null>(null);
  const ticket = useRef(0);
  const stop = () => {
    ticket.current++;
    mic.current?.mic.close();
    void mic.current?.context.close();
    mic.current = null;
  };
  useEffect(() => stop, []);
  const listen = async () => {
    stop();
    setTrouble("");
    const id = ticket.current;
    const context = new AudioContext();
    try {
      await context.resume();
      const got = await openMic(context, context.createGain(), false, DEFAULT_PROFILE, () => setShape("sine"));
      if (id !== ticket.current) {
        got.close();
        void context.close();
        return;
      }
      mic.current = { mic: got, context };
      setShape("mic");
    } catch (error) {
      void context.close();
      setTrouble(WHY[error instanceof MicError ? error.kind : "failed"]);
    }
  };
  const ref = useLoop(shape === "mic", () => {
    const next = new Float32Array(N);
    mic.current?.mic.wave(next);
    setWave(next);
  });
  const choose = (s: Shape) => {
    stop();
    setShape(s);
  };
  const x = shape === "mic" ? wave : made(shape, 10 ** (size / 20));
  const [top, mean] = [peak(x), rms(x)];
  const db = toDb(mean);
  return (
    <Lab innerRef={ref} title="봉우리와 RMS는 다른 것을 잽니다" note="파형을 바꿔 보세요. 파란 선은 봉우리, 주황 선은 RMS입니다. 마이크 소리는 화면에 그린 뒤 버립니다.">
      <Chart
        label={`파형. 봉우리 ${top.toFixed(3)}, RMS ${mean.toFixed(3)}`}
        draw={(c, w, h) => {
          const y = (v: number) => h / 2 - v * (h / 2 - 8);
          level(c, w, h / 2);
          line(c, N, (i) => [(i / (N - 1)) * w, y(x[i])], INK, 1.4);
          for (const [v, color] of [[top, BLUE], [mean, ORANGE]] as const) for (const s of [1, -1]) line(c, 2, (i) => [i * w, y(v * s)], color, 2, [7, 5]);
        }}
      />
      <Legend items={[{ color: BLUE, name: "봉우리", dashed: true }, { color: ORANGE, name: "RMS", dashed: true }]} />
      <Values rows={[["봉우리", `${toDb(top).toFixed(1)}dBFS`], ["RMS", `${db.toFixed(1)}dBFS`], ["둘의 차이", `${(toDb(top) - db).toFixed(1)}dB`], ["게임의 게이지", `${danger(db, DEFAULT_PROFILE).toFixed(0)}`]]} />
      <div className="mt-4 space-y-3">
        <Choice label="파형" value={shape} onChange={choose} options={[{ id: "sine", label: "사인" }, { id: "square", label: "네모" }, { id: "click", label: "딸깍" }, { id: "noise", label: "소음" }]} />
        {shape === "mic" ? <Action onClick={() => choose("sine")}>마이크 끄기</Action> : <Slider label={`봉우리의 크기 ${size}dBFS`} value={size} min={-60} max={0} onChange={setSize} />}
        {shape !== "mic" && <Action onClick={() => void listen()}>내 마이크로 보기</Action>}
        <p role="status" className="text-[15px]">{trouble}</p>
      </div>
    </Lab>
  );
}
function made(shape: Shape, a: number) {
  let seed = 11;
  return Float32Array.from({ length: N }, (_, i) => {
    seed = (seed * 16807) % 2147483647;
    const p = (i * 6) / N;
    if (shape === "square") return p % 1 < 0.5 ? a : -a;
    if (shape === "click") return i > 380 && i < 420 ? a * Math.sin((i - 380) * 0.5) * Math.exp(-(i - 380) / 9) * 1.4 : 0;
    if (shape === "noise") return a * ((seed / 1073741823.5) - 1);
    return a * Math.sin(2 * Math.PI * p);
  });
}

/** 표본의 간격과 눈금의 수를 바꿔 디지털 신호가 원래 곡선을 어떻게 놓치는지 본다. */
export function QuantProbe() {
  const [rate, setRate] = useState(24);
  const [bits, setBits] = useState(3);
  const [cycles, setCycles] = useState(3);
  const step = 2 / 2 ** bits;
  const snap = (v: number) => Math.max(-1 + step / 2, Math.min(1 - step / 2, (Math.floor(v / step) + 0.5) * step));
  const real = (t: number) => 0.95 * Math.sin(2 * Math.PI * cycles * t);
  const taken = Array.from({ length: rate + 1 }, (_, i) => snap(real(i / rate)));
  const alias = Math.abs(cycles - Math.round(cycles / rate) * rate);
  let [s, e] = [0, 0];
  for (let i = 0; i < 4000; i++) {
    const v = 0.95 * Math.sin(i * 0.7317);
    s += v * v;
    e += (snap(v) - v) ** 2;
  }
  return (
    <Lab title="얼마나 자주, 얼마나 곱게 잴까" note="가는 선은 진짜 소리, 점은 컴퓨터가 적은 숫자입니다. 표본을 한 주기에 둘보다 적게 줄여 보세요.">
      <Chart
        label={`한 화면에 ${cycles}번 떠는 소리를 ${rate}번 재고 ${2 ** bits}단계로 적은 그림`}
        draw={(c, w, h) => {
          const y = (v: number) => h / 2 - v * (h / 2 - 12);
          if (bits <= 5) for (let i = 0; i < 2 ** bits; i++) level(c, w, y(-1 + step * (i + 0.5)), FAINT);
          line(c, 600, (i) => [(i / 599) * w, y(real(i / 599))], "rgba(21,23,35,.45)", 1.5);
          line(c, rate * 2, (i) => [(Math.ceil(i / 2) / rate) * w, y(taken[Math.floor(i / 2)])], BLUE, 2);
          c.fillStyle = ORANGE;
          taken.forEach((v, i) => {
            c.beginPath();
            c.arc((i / rate) * w, y(v), 3.6, 0, 7);
            c.fill();
          });
        }}
      />
      <Values rows={[["한 주기에 표본", (rate / cycles).toFixed(1)], ["들리는 떨림", rate / cycles > 2 ? `${cycles}번` : `${alias}번으로 속음`], ["눈금의 수", `${2 ** bits}`], ["신호 대 오차", `${(10 * Math.log10(s / e)).toFixed(1)}dB`]]} />
      <div className="mt-4 grid gap-x-6 sm:grid-cols-3">
        <Slider label={`표본 ${rate}번`} value={rate} min={4} max={80} onChange={setRate} />
        <Slider label={`비트 ${bits}`} value={bits} min={1} max={8} onChange={setBits} />
        <Slider label={`떨림 ${cycles}번`} value={cycles} min={1} max={12} onChange={setCycles} />
      </div>
    </Lab>
  );
}
