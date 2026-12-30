"use client";

import { useState } from "react";
import { closest, crosses, pointSegment, segmentPolygon, segmentSegment } from "@/engines/laser/geometry";
import { createRandom } from "@/engines/random";
import { Slider } from "../face-match/slider";
import { Action, BLUE, INK, Lab, Legend, ORANGE } from "../gravity/plot";
import { Choice } from "../motion/controls";
import { Drag } from "./drag";

const RED = "#E0243F";
type Spot = [number, number];

/** 관절 셋과 레이저의 두 끝을 직접 끌어 본다. 거리는 게임이 쓰는 함수로 잰다. */
export function TouchProbe() {
  const [s, setS] = useState<Record<string, Spot>>({ shoulder: [70, 60], elbow: [150, 128], wrist: [246, 84], from: [196, 190], to: [330, 96] });
  const [arm, setArm] = useState(12);
  const [beam, setBeam] = useState(5);
  const { shoulder, elbow, wrist, from, to } = s;
  const bones = [["위팔", shoulder, elbow], ["아래팔", elbow, wrist]] as const;
  // 가장 가까운 두 점. 엇갈리지 않으면 네 끝점 가운데 하나에서 나온다.
  const near = ([, a, b]: (typeof bones)[number]) => {
    const far = segmentSegment(...a, ...b, ...from, ...to);
    if (crosses(...a, ...b, ...from, ...to)) return { far, line: null };
    const foot = (p: Spot, q: Spot, r: Spot): [Spot, Spot] => {
      const t = closest(...p, ...q, ...r);
      return [p, [q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]];
    };
    const list = [foot(a, from, to), foot(b, from, to), foot(from, a, b), foot(to, a, b)];
    list.sort((m, n) => Math.hypot(m[0][0] - m[1][0], m[0][1] - m[1][1]) - Math.hypot(n[0][0] - n[1][0], n[0][1] - n[1][1]));
    return { far, line: list[0] };
  };
  const found = bones.map((b) => ({ name: b[0], ...near(b) }));
  const least = found[0].far <= found[1].far ? found[0] : found[1];
  const gap = least.far - arm - beam;
  const dots = [shoulder, elbow, wrist].every((p) => pointSegment(...p, ...from, ...to) > arm + beam);
  const line = (a: Spot, b: Spot) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`;
  return (
    <Lab title="관절과 레이저를 끌어 보세요" note="동그라미 다섯 개를 모두 옮길 수 있어요. 점선은 팔과 빛이 가장 가까운 두 곳을 이어요.">
      <Drag
        width={360}
        height={232}
        label={`팔과 레이저의 틈 ${gap.toFixed(1)}`}
        onMove={(id, x, y) => setS((v) => ({ ...v, [id]: [x, y] }))}
        grips={[
          { id: "shoulder", name: "어깨", x: shoulder[0], y: shoulder[1], color: "#fff" },
          { id: "elbow", name: "팔꿈치", x: elbow[0], y: elbow[1], color: "#fff" },
          { id: "wrist", name: "손목", x: wrist[0], y: wrist[1], color: "#fff" },
          { id: "from", name: "레이저의 한쪽 끝", x: from[0], y: from[1], color: ORANGE },
          { id: "to", name: "레이저의 다른 쪽 끝", x: to[0], y: to[1], color: ORANGE },
        ]}
      >
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d={`${line(shoulder, elbow)}L${wrist[0]} ${wrist[1]}`} stroke={gap < 0 ? RED : BLUE} strokeOpacity="0.28" strokeWidth={arm * 2} />
          <path d={`${line(shoulder, elbow)}L${wrist[0]} ${wrist[1]}`} stroke={INK} strokeWidth="2" />
          <path d={line(from, to)} stroke={ORANGE} strokeOpacity="0.4" strokeWidth={beam * 2} />
          <path d={line(from, to)} stroke={ORANGE} strokeWidth="2" />
          {least.line && <path d={line(...least.line)} stroke={INK} strokeWidth="2" strokeDasharray="4 5" />}
        </g>
      </Drag>
      <Legend items={[{ color: BLUE, name: "팔의 캡슐" }, { color: ORANGE, name: "레이저" }, { color: INK, name: "가장 가까운 거리", dashed: true }]} />
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`팔의 반지름 ${arm}`} value={arm} min={0} max={26} onChange={setArm} />
        <Slider label={`레이저의 반지름 ${beam}`} value={beam} min={0} max={20} onChange={setBeam} />
      </div>
      <p role="status" className="text-[15px] tabular-nums">
        {least.name}까지의 거리 {least.far.toFixed(1)} − 두 반지름 {arm + beam} = 틈 <b>{gap.toFixed(1)}</b>. <b>{gap < 0 ? "닿았어요." : "닿지 않았어요."}</b>
        {gap < 0 && dots && " 관절 세 점만 봤다면 놓쳤을 거예요."}
      </p>
    </Lab>
  );
}

const ARM: readonly Spot[] = [[96, 62], [176, 142], [276, 96]];
const THICK = 13;
const SHAPES = [{ id: "dots", label: "관절 점" }, { id: "line", label: "두께 없는 선" }, { id: "box", label: "네모" }, { id: "capsule", label: "캡슐" }] as const;
type Shape = (typeof SHAPES)[number]["id"];
const PAIRS = [[ARM[0], ARM[1]], [ARM[1], ARM[2]]] as const;
/** 점 셋과 뼈 둘을 네모로 두른 판정. 네모는 가로세로로 반듯하게 둘러 게임에서 흔히 쓰는 어림이다. */
function touches(shape: Shape, a: Spot, b: Spot) {
  if (shape === "dots") return ARM.some((p) => pointSegment(...p, ...a, ...b) < THICK);
  if (shape === "box")
    return PAIRS.some(([p, q]) => {
      const [x1, x2] = [Math.min(p[0], q[0]) - THICK, Math.max(p[0], q[0]) + THICK];
      const [y1, y2] = [Math.min(p[1], q[1]) - THICK, Math.max(p[1], q[1]) + THICK];
      return segmentPolygon(...a, ...b, [x1, y1, x2, y1, x2, y2, x1, y2]) === 0;
    });
  return PAIRS.some(([p, q]) => segmentSegment(...p, ...q, ...a, ...b) < (shape === "line" ? 1e-6 : THICK));
}
/** 팔을 무엇으로 어림하느냐에 따라 어떤 레이저를 잘못 보는가. */
export function ShapeProbe() {
  const [shape, setShape] = useState<Shape>("dots");
  const [seed, setSeed] = useState(3);
  const random = createRandom(seed * 101);
  const beams = Array.from({ length: 36 }, () => {
    const [x, y, t, r] = [30 + random() * 300, 20 + random() * 176, random() * Math.PI, 16 + random() * 34];
    const a: Spot = [x - Math.cos(t) * r, y - Math.sin(t) * r];
    const b: Spot = [x + Math.cos(t) * r, y + Math.sin(t) * r];
    return { a, b, said: touches(shape, a, b), real: touches("capsule", a, b) };
  });
  const missed = beams.filter((b) => b.real && !b.said).length;
  const unfair = beams.filter((b) => !b.real && b.said).length;
  const d = `M${ARM.map((p) => p.join(" ")).join("L")}`;
  return (
    <Lab title="팔을 무엇으로 어림할까요" note="짧은 레이저 36개를 뿌렸어요. 반투명한 팔이 기준이고, 굵은 선이 잘못 판정한 레이저예요.">
      <Choice label="팔의 모양" options={SHAPES} value={shape} onChange={setShape} />
      <svg viewBox="0 0 360 216" role="img" aria-label={`놓친 레이저 ${missed}개, 억울한 레이저 ${unfair}개`} className="mt-3 block w-full rounded-control bg-paper">
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={d} stroke={BLUE} strokeOpacity="0.2" strokeWidth={THICK * 2} />
          {shape === "dots" && ARM.map((p) => <circle key={p[0]} cx={p[0]} cy={p[1]} r={THICK} stroke={BLUE} strokeWidth="2.5" />)}
          {shape === "line" && <path d={d} stroke={BLUE} strokeWidth="2.5" />}
          {shape === "capsule" && PAIRS.map(([p, q]) => <path key={p[0]} d={`M${p[0]} ${p[1]}L${q[0]} ${q[1]}`} stroke={BLUE} strokeOpacity="0.35" strokeWidth={THICK * 2} />)}
          {shape === "box" && PAIRS.map(([p, q]) => <rect key={p[0]} x={Math.min(p[0], q[0]) - THICK} y={Math.min(p[1], q[1]) - THICK} width={Math.abs(p[0] - q[0]) + THICK * 2} height={Math.abs(p[1] - q[1]) + THICK * 2} stroke={BLUE} strokeWidth="2.5" />)}
          {beams.map(({ a, b, said, real }, i) => (
            <path key={i} d={`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`} stroke={said === real ? "#8A8FA3" : real ? RED : ORANGE} strokeWidth={said === real ? 1.6 : 5} strokeDasharray={said !== real && !real ? "2 8" : undefined} />
          ))}
        </g>
      </svg>
      <Legend items={[{ color: RED, name: "닿았는데 놓침" }, { color: ORANGE, name: "안 닿았는데 맞음", dashed: true }, { color: "#8A8FA3", name: "맞게 판정함" }]} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Action onClick={() => setSeed(seed + 1)}>레이저 다시 뿌리기</Action>
        <p role="status" className="text-[15px] tabular-nums">놓침 <b>{missed}개</b>, 억울함 <b>{unfair}개</b></p>
      </div>
    </Lab>
  );
}
