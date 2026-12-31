"use client";

import { useEffect, useRef, useState } from "react";
import { createRandom } from "@/engines/random";
import { hear, spread } from "@/engines/scream/hearing";
import { createSound, type Loop, type Sound } from "@/features/games/dont-scream/sound";
import { Slider } from "../face-match/slider";
import { Action, BLUE, INK, Lab, Legend, ORANGE } from "../gravity/plot";
import { Drag } from "../laser-escape/drag";
import { Choice } from "../motion/controls";
import { Chart, FAINT, Values, level, line } from "./chart";
import { CELL, FloorMap, MAP_H, MAP_W } from "./floor-map";

type Kind = "waltz" | "breath" | "motor";
/** 게임의 소리 장치를 그대로 쓴다. 누르기 전에는 만들지 않고, 작은 소리로 시작한다. */
export function SpaceProbe() {
  const [from, setFrom] = useState({ x: 185, y: 236 });
  const [me, setMe] = useState({ x: 185, y: 165 });
  const [turn, setTurn] = useState(0);
  const [doors, setDoors] = useState<"shut" | "open">("open");
  const [kind, setKind] = useState<Kind>("waltz");
  const [volume, setVolume] = useState(25);
  const [on, setOn] = useState(false);
  const gear = useRef<{ sound: Sound; loop: Loop } | null>(null);
  const shut = () => doors === "shut";
  const [sx, sy, x, y] = [from.x / CELL, from.y / CELL, me.x / CELL, me.y / CELL];
  const got = hear({ x: sx, y: sy, intensity: 200 }, x, y, shut);
  const flat = Math.hypot(sx - x, sy - y);
  const lost = ((200 - got.level) * 60) / 100;
  const muffle = Math.max(0, lost - spread(flat));
  const via = got.via;
  const heading = Math.atan2((via?.[0] ?? sx) - x, -((via?.[1] ?? sy) - y));
  const yaw = (turn * Math.PI) / 180;
  const side = Math.round((Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw)) * 180) / Math.PI);
  const stop = () => {
    void gear.current?.sound.close();
    gear.current = null;
  };
  useEffect(() => stop, []);
  useEffect(() => {
    const g = gear.current;
    if (!g || !on) return;
    g.sound.apply({ volume: volume / 100, effects: 1, music: 0, muted: false });
    g.sound.listener(x, y, 1.3, yaw, 0, () => doors === "shut");
    g.loop.set(0.6, sx, sy);
  }, [on, x, y, sx, sy, yaw, doors, volume]);
  const choose = (k: Kind) => {
    setKind(k);
    if (!gear.current) return;
    gear.current.loop.stop();
    gear.current.loop = gear.current.sound.loop(k, true);
    gear.current.loop.set(0.6, sx, sy);
  };
  const toggle = () => {
    if (on) stop();
    else {
      const sound = createSound(false);
      sound.apply({ volume: volume / 100, effects: 1, music: 0, muted: false });
      gear.current = { sound, loop: sound.loop(kind, true) };
      void sound.resume();
    }
    setOn(!on);
  };
  return (
    <Lab title="소리를 끌고 다니며 들어 보세요" note="이어폰을 끼세요. 파란 점이 소리, 주황 점이 나입니다. 게임과 같은 장치를 쓰고 누르기 전에는 아무 소리도 나지 않습니다.">
      <Drag width={MAP_W} height={MAP_H} label="지하 3층의 지도" grips={[{ id: "from", name: "소리", ...from, color: BLUE }, { id: "me", name: "나", ...me, color: ORANGE }]} onMove={(id, px, py) => (id === "from" ? setFrom : setMe)({ x: px, y: py })}>
        <FloorMap shut={shut} />
        <g transform={`translate(${me.x} ${me.y}) rotate(${turn})`}>
          <path d="M0 -26 L-10 -8 L10 -8Z" fill={ORANGE} opacity=".5" />
        </g>
        {via ? (
          <>
            <line x1={via[0] * CELL} y1={via[1] * CELL} x2={me.x} y2={me.y} stroke={BLUE} strokeWidth="3" />
            <circle cx={via[0] * CELL} cy={via[1] * CELL} r="5" fill={BLUE} />
          </>
        ) : (
          <line x1={from.x} y1={from.y} x2={me.x} y2={me.y} stroke={BLUE} strokeWidth="2" strokeDasharray="4 4" />
        )}
      </Drag>
      <Values rows={[["들려오는 쪽", Math.abs(side) < 8 ? "앞" : Math.abs(side) > 172 ? "뒤" : `${side > 0 ? "오른쪽" : "왼쪽"} ${Math.abs(side)}°`], ["거리로 준 크기", `-${spread(flat).toFixed(1)}dB`], ["벽과 문이 막은 크기", `-${muffle.toFixed(1)}dB`], ["남기는 높이", `${Math.round(Math.max(260, 18000 * 2 ** (-muffle / 4))).toLocaleString("ko-KR")}Hz 아래`]]} />
      <div className="mt-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <Action onClick={toggle}>{on ? "소리 끄기" : "소리 켜기"}</Action>
          <Choice label="소리" value={kind} onChange={choose} options={[{ id: "waltz", label: "라디오" }, { id: "breath", label: "숨소리" }, { id: "motor", label: "기계" }]} />
        </div>
        <Choice label="문" value={doors} onChange={setDoors} options={[{ id: "open", label: "문 열기" }, { id: "shut", label: "문 닫기" }]} />
        <div className="grid gap-x-6 sm:grid-cols-2">
          <Slider label={`고개 ${turn}°`} value={turn} min={-180} max={180} step={5} onChange={setTurn} />
          <Slider label={`음량 ${volume}%`} value={volume} min={0} max={70} step={5} onChange={setVolume} />
        </div>
      </div>
    </Lab>
  );
}

const SPAN = 2.4;
const M = 480;
/** 박수마다 울림을 한 벌씩 붙여 더한다. 합성곱의 뜻 그대로다. */
export function RoomProbe() {
  const [decay, setDecay] = useState(0.9);
  const [claps, setClaps] = useState(3);
  const context = useRef<AudioContext | null>(null);
  useEffect(() => () => void context.current?.close(), []);
  const times = [0.12, 0.62, 0.84, 1.3].slice(0, claps);
  const random = createRandom(3);
  const tail = Float64Array.from({ length: M }, (_, i) => (i ? (random() * 2 - 1) * 0.42 : 1) * 10 ** ((-3 * ((i / M) * SPAN)) / decay));
  const copies = times.map((t) => Float64Array.from({ length: M }, (_, i) => tail[i - Math.round((t / SPAN) * M)] ?? 0));
  const sum = copies.reduce((s, c) => s.map((v, i) => v + c[i]), new Float64Array(M));
  const play = (wet: boolean) => {
    const c = (context.current ??= new AudioContext());
    void c.resume();
    const n = Math.ceil(c.sampleRate * decay * 1.2);
    const ir = c.createBuffer(1, n, c.sampleRate);
    const d = ir.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * 10 ** ((-3 * i) / c.sampleRate / decay);
    const dry = c.createBuffer(1, Math.ceil(c.sampleRate * 1.6), c.sampleRate);
    const x = dry.getChannelData(0);
    for (const t of times) for (let i = 0; i < 480; i++) x[Math.round(t * c.sampleRate) + i] = (Math.random() * 2 - 1) * Math.exp(-i / 90);
    const s = new AudioBufferSourceNode(c, { buffer: dry });
    const g = new GainNode(c, { gain: wet ? 0.35 : 0.16 });
    if (wet) s.connect(new ConvolverNode(c, { buffer: ir })).connect(g);
    else s.connect(g);
    g.connect(c.destination);
    s.start();
  };
  return (
    <Lab title="박수마다 방의 울림이 한 벌씩" note="위의 색 줄은 박수마다 붙은 울림이고, 맨 아래 검은 줄은 그것을 모두 더한 것입니다.">
      <Chart
        className="h-60 sm:h-60"
        label={`박수 ${claps}번에 ${decay.toFixed(1)}초짜리 울림을 붙인 그림`}
        draw={(c, w, h) => {
          const row = h / (claps + 2);
          copies.forEach((v, k) => {
            level(c, w, row * (k + 0.6), FAINT);
            line(c, M, (i) => [(i / M) * w, row * (k + 0.6) - v[i] * row * 0.5], k % 2 ? ORANGE : BLUE, 1.3);
          });
          level(c, w, row * (claps + 1), FAINT);
          line(c, M, (i) => [(i / M) * w, row * (claps + 1) - sum[i] * row * 0.8], INK, 1.4);
        }}
      />
      <Legend items={[{ color: BLUE, name: "박수와 그 울림" }, { color: INK, name: "귀에 닿는 소리" }]} />
      <div className="mt-3 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`60dB 줄어드는 데 ${decay.toFixed(1)}초`} value={decay} min={0.2} max={3} step={0.1} onChange={setDecay} />
        <Slider label={`박수 ${claps}번`} value={claps} min={1} max={4} onChange={setClaps} />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Action onClick={() => play(false)}>맨 박수 듣기</Action>
        <Action onClick={() => play(true)}>방에서 듣기</Action>
      </div>
    </Lab>
  );
}
