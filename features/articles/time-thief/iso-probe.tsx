"use client";

import { useState } from "react";
import { toFloor } from "@/features/games/time-thief/input";
import { Slider } from "../face-match/slider";
import { BLUE, INK, Lab, Legend, ORANGE } from "../gravity/plot";
import { Drag } from "../laser-escape/drag";
import { TEAL } from "./top-view";

type V = [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const TRUE = (Math.asin(1 / Math.sqrt(3)) * 180) / Math.PI;
/** 카메라의 높이와 도는 각, 원근을 바꿔 상자들이 어떻게 보이는지 본다. */
export function IsoProbe() {
  const [pitch, setPitch] = useState(20);
  const [yaw, setYaw] = useState(30);
  const [lens, setLens] = useState(100);
  const [p, y] = [(pitch * Math.PI) / 180, (yaw * Math.PI) / 180];
  const eye: V = [Math.cos(p) * Math.sin(y), Math.sin(p), Math.cos(p) * Math.cos(y)];
  const right: V = [Math.cos(y), 0, -Math.sin(y)];
  const up: V = [-Math.sin(p) * Math.sin(y), Math.cos(p), -Math.sin(p) * Math.cos(y)];
  // lens가 0이면 직교, 커질수록 카메라가 가까워진다.
  const see = (v: V) => {
    const k = lens ? 1 / (1 - (dot(v, eye) * lens) / 900) : 1;
    return [180 + dot(v, right) * 34 * k, 132 - (dot(v, up) - 0.4) * 34 * k] as const;
  };
  const poly = (list: V[]) => list.map((v) => see(v).map((n) => n.toFixed(1)).join(",")).join(" ");
  const box = (x: number, z: number, h: number, key: string) => (
    <g key={key} stroke={INK} strokeWidth="1" strokeLinejoin="round">
      <polygon points={poly([[x + 1, 0, z], [x + 1, 0, z + 1], [x + 1, h, z + 1], [x + 1, h, z]])} fill="#8FA0F5" />
      <polygon points={poly([[x, 0, z + 1], [x + 1, 0, z + 1], [x + 1, h, z + 1], [x, h, z + 1]])} fill={BLUE} />
      <polygon points={poly([[x, h, z], [x + 1, h, z], [x + 1, h, z + 1], [x, h, z + 1]])} fill="#DDE2FF" />
    </g>
  );
  const boxes: [number, number, number][] = [[-3, -3, 1], [0, -3, 1], [2, -3, 1], [-3, 0, 1], [0, 0, 1], [2, 0, 1], [-3, 2, 1], [0, 2, 1], [2, 2, 1]];
  const long = (v: V) => Math.hypot(dot(v, right), dot(v, up));
  const sides = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as V[]).map(long);
  const even = Math.max(...sides) - Math.min(...sides) < 0.012;
  return (
    <Lab title="세 모서리의 길이가 같아지는 각도를 찾아보세요" note="원근을 0으로 내리면 멀리 있는 상자도 같은 크기가 돼요. 도는 각과 내려다보는 각도 맞춰 보세요.">
      <svg viewBox="0 0 360 250" role="img" aria-label={`내려다보는 각 ${pitch}도, 도는 각 ${yaw}도에서 본 상자 아홉 개`} className="block w-full rounded-control bg-paper">
        <g stroke={INK} strokeOpacity="0.18">
          {Array.from({ length: 8 }, (_, i) => i - 3.5 + 0.5).map((k) => (
            <g key={k}>
              <polyline points={poly([[k, 0, -3], [k, 0, 4]])} />
              <polyline points={poly([[-3, 0, k], [4, 0, k]])} />
            </g>
          ))}
        </g>
        {boxes.map(([x, z, h]) => box(x, z, h, `${x},${z}`))}
      </svg>
      <div className="mt-2 grid gap-x-6 sm:grid-cols-3">
        <Slider label={`내려다보는 각 ${pitch.toFixed(1)}°`} value={pitch} min={10} max={80} step={0.1} onChange={setPitch} />
        <Slider label={`도는 각 ${yaw}°`} value={yaw} min={5} max={85} onChange={setYaw} />
        <Slider label={`원근 ${lens}`} value={lens} min={0} max={100} onChange={setLens} />
      </div>
      <p className="text-[15px] tabular-nums">직교로 볼 때 길이 1인 모서리: 가로 {sides[0].toFixed(3)}, 높이 {sides[1].toFixed(3)}, 세로 {sides[2].toFixed(3)}</p>
      <p role="status" className="font-bold">{even && lens === 0 ? "등각이에요. 세 모서리가 모두 0.816배로 보여요." : even ? "각도는 맞았어요. 이제 원근을 0으로 내려 보세요." : "아직 세 길이가 달라요."}</p>
      <button type="button" className="mt-2 min-h-11 rounded-control border border-ink px-4 font-semibold" onClick={() => { setPitch(TRUE); setYaw(45); setLens(0); }}>게임의 카메라로 맞추기</button>
    </Lab>
  );
}

/** 막대가 가리킨 쪽과 바닥에서 걷는 쪽. 눌린 만큼 되돌리지 않으면 어긋난다. */
export function StickProbe() {
  const [stick, setStick] = useState<[number, number]>([152, 62]);
  const [cx, cy] = [90, 100];
  const l = Math.hypot(stick[0] - cx, stick[1] - cy) || 1;
  const [sx, sy] = [(stick[0] - cx) / l, (stick[1] - cy) / l];
  const seen = (squash: boolean) => {
    const [x, z] = toFloor(sx, sy, squash);
    const n = Math.hypot(x, z);
    return [((x - z) / Math.SQRT2 / n) * 74, ((x + z) / Math.sqrt(6) / n) * 74] as const;
  };
  const [plain, fixed] = [seen(false), seen(true)];
  const off = Math.abs((Math.atan2(plain[0] * sy - plain[1] * sx, plain[0] * sx + plain[1] * sy) * 180) / Math.PI);
  const arrow = ([x, y]: readonly [number, number], color: string, dashed = false) => <path d={`M262 100L${262 + x} ${100 + y}`} stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={dashed ? "2 9" : undefined} />;
  return (
    <Lab title="막대를 돌려 보세요" note="오른쪽은 비스듬한 바닥에서 한 걸음에 닿는 곳이에요. 바닥의 원은 화면에서 눌린 타원으로 보여요.">
      <Drag width={360} height={200} label={`고치지 않으면 ${off.toFixed(1)}도 어긋나요`} grips={[{ id: "stick", name: "막대", x: cx + sx * 62, y: cy + sy * 62, color: "#F3C66A" }]} onMove={(_, x, y) => setStick([x, y])}>
        <circle cx={cx} cy={cy} r="62" fill="#fff" stroke={INK} strokeWidth="2" />
        <path d={`M${cx} ${cy}L${cx + sx * 62} ${cy + sy * 62}`} stroke={INK} strokeWidth="3" />
        <path d="M262 57L336 100L262 143L188 100Z" fill="#DDE2FF" />
        <ellipse cx="262" cy="100" rx="74" ry={74 / Math.sqrt(3)} fill="none" stroke={BLUE} strokeWidth="2" />
        <path d={`M262 100l${sx * 84} ${sy * 84}`} stroke={INK} strokeOpacity="0.35" strokeWidth="2" strokeDasharray="5 5" />
        {arrow(plain, ORANGE)}
        {arrow(fixed, TEAL)}
      </Drag>
      <Legend items={[{ color: INK, name: "막대가 가리킨 쪽", dashed: true }, { color: ORANGE, name: "45°만 돌렸을 때" }, { color: TEAL, name: "√3배까지 했을 때" }]} />
      <p role="status" className="mt-2 text-[15px] tabular-nums">45°만 돌리면 <b>{off.toFixed(1)}°</b> 어긋나고, √3배를 하면 0°예요.</p>
    </Lab>
  );
}
