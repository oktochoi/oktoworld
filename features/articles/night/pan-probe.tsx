"use client";

import { useEffect, useRef, useState } from "react";
import { createRandom } from "@/engines/random";
import { Slider } from "@/features/articles/face-match/slider";
import { Action, BLUE, INK, Lab, ORANGE, Plot, dot, trace } from "@/features/articles/gravity/plot";
import { Choice } from "@/features/articles/motion/controls";

const HEAD = 0.0875;
const SOUND = 343;

/** 문 두드리는 소리. 소음을 좁은 띠로 걸러 만든다. 게임의 소리와 같은 방법이다. */
function knock(context: BaseAudioContext) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.round(rate * 1.1), rate);
  const data = buffer.getChannelData(0);
  const random = createRandom(4);
  let [low, high] = [0, 0];
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    const since = [0, 0.32, 0.64].map((s) => t - s).filter((s) => s >= 0).at(-1) ?? 0;
    const white = random() * 2 - 1;
    low += 0.05 * (white - low);
    high = white - low;
    data[i] = Math.min(1, since / 0.004) * (low * 3 * Math.exp(-since * 26) + high * 0.22 * Math.exp(-since * 120));
  }
  return buffer;
}

/** 5번 글: 소리를 머리 둘레에 놓고 세 가지 방법으로 들어 본다. */
export function PanProbe() {
  const [spot, setSpot] = useState({ angle: 60, far: 2 });
  const [way, setWay] = useState<"HRTF" | "pan" | "mono">("HRTF");
  const audio = useRef<{ context: AudioContext; buffer: AudioBuffer } | null>(null);
  useEffect(
    () => () => {
      void audio.current?.context.close();
      audio.current = null;
    },
    [],
  );
  const radians = (spot.angle * Math.PI) / 180;
  // 앞과 뒤에서 같은 값이 나온다. 두 귀의 차이만으로는 앞뒤를 알 수 없다.
  const delay = ((3 * HEAD) / SOUND) * Math.abs(Math.sin(radians));
  const pan = Math.sin(radians);
  const left = Math.cos(((pan + 1) * Math.PI) / 4);
  const right = Math.sin(((pan + 1) * Math.PI) / 4);
  const x = Math.sin(radians) * spot.far;
  const y = Math.cos(radians) * spot.far;

  const play = () => {
    if (!audio.current) {
      const context = new AudioContext();
      audio.current = { context, buffer: knock(context) };
    }
    const { context, buffer } = audio.current;
    void context.resume();
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = way === "HRTF" ? 0.9 : 0.9 / Math.max(1, spot.far);
    let node: AudioNode = gain;
    if (way === "pan") {
      const stereo = context.createStereoPanner();
      stereo.pan.value = pan;
      node = gain.connect(stereo);
    } else if (way === "HRTF") {
      const panner = new PannerNode(context, { panningModel: "HRTF", distanceModel: "inverse", refDistance: 1, positionX: x, positionY: 0, positionZ: -y });
      node = gain.connect(panner);
    }
    source.connect(gain);
    node.connect(context.destination);
    source.onended = () => node.disconnect();
    source.start();
  };
  const move = (event: React.PointerEvent<HTMLElement>) => {
    const area = event.currentTarget.getBoundingClientRect();
    const scale = Math.min(area.width, area.height) / 2 / 6;
    const px = (event.clientX - area.left - area.width / 2) / scale;
    const py = -(event.clientY - area.top - area.height / 2) / scale;
    setSpot({ angle: Math.round((Math.atan2(px, py) * 180) / Math.PI), far: Math.round(Math.min(5.5, Math.max(1, Math.hypot(px, py))) * 10) / 10 });
  };
  const names = { HRTF: "머리와 귀를 거친 소리", pan: "좌우 크기만", mono: "가운데" };
  return (
    <Lab title="두드리는 소리를 머리 둘레에 놓기" note="이어폰이나 헤드폰으로 들어야 차이가 납니다. 점을 끌어 자리를 정하고 소리를 내 보세요. 소리는 크지 않습니다.">
      <div
        className="cursor-grab touch-none select-none"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          move(event);
        }}
        onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && move(event)}
      >
        <Plot
          label={`소리가 앞에서 ${spot.angle}도, ${spot.far}미터에 있다`}
          reach={6}
          draw={(context) => {
            for (const r of [1, 2, 4]) {
              context.beginPath();
              context.arc(0, 0, r, 0, Math.PI * 2);
              context.strokeStyle = "rgba(21,23,35,0.16)";
              context.lineWidth = 0.03;
              context.stroke();
            }
            trace(context, [-0.62, 0, x, y], "rgba(41,70,232,0.5)", 0.05);
            trace(context, [0.62, 0, x, y], "rgba(217,98,43,0.6)", 0.05);
            dot(context, 0, 0, 0.6, "#fff");
            context.beginPath();
            context.arc(0, 0, 0.6, 0, Math.PI * 2);
            context.moveTo(-0.16, 0.57);
            context.lineTo(0, 0.86);
            context.lineTo(0.16, 0.57);
            context.strokeStyle = INK;
            context.lineWidth = 0.08;
            context.stroke();
            dot(context, -0.62, 0, 0.15, BLUE);
            dot(context, 0.62, 0, 0.15, ORANGE);
            dot(context, x, y, 0.28, INK);
          }}
        />
      </div>
      <p role="status" className="mt-3 font-semibold tabular-nums">
        {Math.abs(spot.angle) > 90 ? "뒤쪽" : "앞쪽"} {spot.angle < 0 ? "왼" : spot.angle > 0 ? "오른" : ""}
        {spot.angle ? "쪽 " : " "}
        {Math.abs(spot.angle)}°, {spot.far.toFixed(1)}m. {way === "HRTF" ? `낮은 소리가 두 귀에 닿는 시간 차 ${Math.round(delay * 1e6)}µs.` : way === "pan" ? `왼쪽 ${left.toFixed(2)}, 오른쪽 ${right.toFixed(2)}.` : "두 귀에 같은 소리."} 거리로 줄어든 크기 {(-20 * Math.log10(Math.max(1, spot.far))).toFixed(1)}dB.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Slider label={`방향 ${spot.angle}°`} min={-180} max={180} value={spot.angle} onChange={(angle) => setSpot({ ...spot, angle })} />
        <Slider label={`거리 ${spot.far.toFixed(1)}m`} min={1} max={5.5} step={0.1} value={spot.far} onChange={(far) => setSpot({ ...spot, far })} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Choice label="들려주는 방법" options={(["HRTF", "pan", "mono"] as const).map((id) => ({ id, label: names[id] }))} value={way} onChange={setWay} />
        <Action onClick={play}>두드리기</Action>
      </div>
    </Lab>
  );
}
