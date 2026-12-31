"use client";

import { useEffect, useRef, useState } from "react";
import { spectrum, type WindowId } from "@/engines/scream/fft";
import { toDb } from "@/engines/scream/level";
import { Slider } from "../face-match/slider";
import { Action, BLUE, INK, Lab, Legend, ORANGE, Plot, dot, trace } from "../gravity/plot";
import { Choice } from "../motion/controls";
import { Chart, FAINT, Values, level, line } from "./chart";

const FS = 48000;
const N = 2048;
const PRESETS = { two: [[220, 0.6], [550, 0.3], [990, 0]], square: [[220, 0.7], [660, 0.233], [1100, 0.14]], close: [[440, 0.5], [463, 0.5], [990, 0]] } as const;
/** 사인파 셋을 섞고, 같은 소리를 시간과 높이로 함께 본다. 재생은 누른 뒤에만 작게 한다. */
export function SumProbe() {
  const [parts, setParts] = useState<[number, number][]>([[220, 0.6], [550, 0.3], [990, 0]]);
  const [on, setOn] = useState(false);
  const audio = useRef<{ context: AudioContext; nodes: { o: OscillatorNode; g: GainNode }[] } | null>(null);
  const stop = () => {
    void audio.current?.context.close();
    audio.current = null;
  };
  useEffect(() => stop, []);
  useEffect(() => {
    const a = audio.current;
    a?.nodes.forEach(({ o, g }, i) => {
      o.frequency.setTargetAtTime(parts[i][0], a.context.currentTime, 0.02);
      g.gain.setTargetAtTime(parts[i][1] * 0.09, a.context.currentTime, 0.03);
    });
  }, [parts]);
  const toggle = () => {
    if (on) stop();
    else {
      const context = new AudioContext();
      const nodes = parts.map(([f, a]) => {
        const o = new OscillatorNode(context, { frequency: f });
        const g = new GainNode(context, { gain: 0 });
        g.gain.setTargetAtTime(a * 0.09, context.currentTime, 0.05);
        o.connect(g).connect(context.destination);
        o.start();
        return { o, g };
      });
      audio.current = { context, nodes };
    }
    setOn(!on);
  };
  const x = Float64Array.from({ length: N }, (_, i) => parts.reduce((s, [f, a]) => s + a * Math.sin((2 * Math.PI * f * i) / FS), 0));
  const s = spectrum(x, "hann");
  const set = (i: number, k: 0 | 1, v: number) => setParts(parts.map((p, j) => (j === i ? (k ? [p[0], v] : [v, p[1]]) : p)));
  const last = Math.ceil((1500 * N) / FS);
  return (
    <Lab title="사인파 셋을 섞어 보세요" note="위는 시간에 따른 파형, 아래는 같은 소리를 높이로 나눈 것입니다. 듣는다면 음량을 낮춰 두세요.">
      <Chart className="h-36 sm:h-36" label="섞은 파형" draw={(c, w, h) => { level(c, w, h / 2); line(c, N / 2, (i) => [(i / (N / 2 - 1)) * w, h / 2 - x[i] * (h / 2 - 6) * 0.7], INK, 1.8); }} />
      <Chart
        className="mt-2 h-40 sm:h-40"
        label="높이마다의 진폭"
        draw={(c, w, h) => {
          for (const f of [500, 1000]) {
            line(c, 2, (i) => [(f / 1500) * w, i * (h - 20)], FAINT, 1);
            c.fillStyle = INK;
            c.textAlign = "center";
            c.fillText(`${f}Hz`, (f / 1500) * w, h - 9);
          }
          c.fillStyle = BLUE;
          for (let k = 1; k <= last; k++) c.fillRect(((k - 0.5) / last) * w, h - 20 - s[k] * (h - 30), Math.max(1.5, w / last - 1), s[k] * (h - 30));
        }}
      />
      <div className="mt-4 grid gap-x-6 sm:grid-cols-2">
        {parts.map(([f, a], i) => (
          <div key={i} className="contents">
            <Slider label={`${i + 1}번 높이 ${f}Hz`} value={f} min={60} max={1400} onChange={(v) => set(i, 0, v)} />
            <Slider label={`${i + 1}번 크기 ${a.toFixed(2)}`} value={a} min={0} max={0.8} step={0.01} onChange={(v) => set(i, 1, v)} />
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Action onClick={toggle}>{on ? "소리 끄기" : "작게 듣기"}</Action>
        <Action onClick={() => setParts(PRESETS.square.map(([f, a]) => [f, a]))}>네모파에 가깝게</Action>
        <Action onClick={() => setParts(PRESETS.close.map(([f, a]) => [f, a]))}>가까운 두 음</Action>
      </div>
    </Lab>
  );
}

/** 신호를 원에 감는다. 무게중심이 원점에서 멀어지는 높이가 들어 있는 높이다. */
export function WindProbe() {
  const [turns, setTurns] = useState(2);
  const f = 5;
  const n = 800;
  const value = (t: number) => 0.5 + 0.5 * Math.cos(2 * Math.PI * f * t);
  const at = (t: number, k: number): [number, number] => [value(t) * Math.cos(2 * Math.PI * k * t), -value(t) * Math.sin(2 * Math.PI * k * t)];
  const center = (k: number) => {
    let [x, y] = [0, 0];
    for (let i = 0; i < n; i++) {
      const p = at(i / n, k);
      x += p[0] / n;
      y += p[1] / n;
    }
    return [x, y] as const;
  };
  const [cx, cy] = center(turns);
  const curve = Array.from({ length: 141 }, (_, i) => Math.hypot(...center(0.5 + i * 0.05)));
  return (
    <Lab title="1초에 5번 떠는 신호를 원에 감기" note="감는 빠르기를 5에 가깝게 옮겨 보세요. 주황 점은 감긴 선의 무게중심입니다.">
      <div className="grid gap-2 sm:grid-cols-2">
        <Plot
          label={`1초에 ${turns.toFixed(2)}바퀴로 감은 신호. 무게중심까지 ${Math.hypot(cx, cy).toFixed(2)}`}
          reach={1.12}
          className="h-60 sm:h-60"
          draw={(c, s) => {
            trace(c, Array.from({ length: 73 }, (_, i) => [Math.cos((i * Math.PI) / 36), Math.sin((i * Math.PI) / 36)]).flat(), FAINT, 1 / s);
            trace(c, Array.from({ length: n + 1 }, (_, i) => at(i / n, turns)).flat(), BLUE, 1.7 / s);
            trace(c, [0, 0, cx, cy], ORANGE, 3 / s);
            dot(c, cx, cy, 6 / s, ORANGE);
          }}
        />
        <Chart
          className="h-60 sm:h-60"
          label="감는 빠르기마다 무게중심까지의 거리"
          draw={(c, w, h) => {
            const [x, y] = [(k: number) => ((k - 0.5) / 7) * w, (v: number) => h - 26 - v * (h - 44) * 1.8];
            level(c, w, y(0));
            line(c, curve.length, (i) => [x(0.5 + i * 0.05), y(curve[i])], INK, 2);
            line(c, 2, (i) => [x(turns), y(0) - i * (h - 34)], ORANGE, 1.5, [4, 4]);
            c.fillStyle = ORANGE;
            c.beginPath();
            c.arc(x(turns), y(Math.hypot(cx, cy)), 5, 0, 7);
            c.fill();
            c.fillStyle = INK;
            c.textAlign = "center";
            for (const k of [1, 3, 5, 7]) c.fillText(`${k}`, x(k), h - 11);
          }}
        />
      </div>
      <Slider label={`1초에 ${turns.toFixed(2)}바퀴`} value={turns} min={0.5} max={7.5} step={0.05} onChange={setTurns} />
    </Lab>
  );
}

/** 높이가 칸에 맞지 않을 때 힘이 새는 모습과 창의 효과. 큰 음 옆에 40dB 작은 음을 숨겨 둔다. */
export function LeakProbe() {
  const [bin, setBin] = useState(20.5);
  const [id, setId] = useState<WindowId>("rect");
  const n = 1024;
  const x = Float64Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * bin * i) / n) + 0.01 * Math.sin((2 * Math.PI * 34 * i) / n));
  const s = spectrum(x, id);
  const top = Math.max(...s);
  return (
    <Lab title="작은 소리가 큰 소리 옆에 숨는다" note="34번 칸에 40dB 작은 음을 넣어 두었습니다. 창을 바꾸면 드러납니다.">
      <Chart
        label={`${bin}번 칸의 큰 음과 34번 칸의 작은 음의 스펙트럼`}
        draw={(c, w, h) => {
          const y = (db: number) => ((-Math.max(-100, db) + 4) / 104) * (h - 18);
          for (let k = 1; k <= 60; k++) {
            c.fillStyle = k === 34 ? ORANGE : BLUE;
            c.fillRect(((k - 1) / 60) * w + 1, y(toDb(s[k])), w / 60 - 2, h - 18 - y(toDb(s[k])));
          }
          for (const db of [0, -40, -80]) level(c, w, y(db), FAINT, `${db}dB`);
          c.fillStyle = INK;
          c.textAlign = "center";
          for (const k of [10, 20, 34, 50]) c.fillText(`${k}`, ((k - 0.5) / 60) * w, h - 7);
        }}
      />
      <Legend items={[{ color: BLUE, name: "1,024표본의 칸" }, { color: ORANGE, name: "작은 음이 있는 칸" }]} />
      <Values rows={[["큰 음의 봉우리", `${toDb(top).toFixed(1)}dB`], ["34번 칸", `${toDb(s[34]).toFixed(1)}dB`], ["그 옆 37번 칸", `${toDb(s[37]).toFixed(1)}dB`], ["큰 음의 높이", `${((bin * FS) / n).toFixed(0)}Hz`]]} />
      <div className="mt-4 space-y-3">
        <Choice label="창" value={id} onChange={setId} options={[{ id: "rect", label: "창 없음" }, { id: "hann", label: "한 창" }, { id: "blackman", label: "블랙먼 창" }]} />
        <Slider label={`큰 음의 자리 ${bin.toFixed(1)}번 칸`} value={bin} min={16} max={26} step={0.1} onChange={setBin} />
      </div>
    </Lab>
  );
}
