"use client";

import { useMemo, useState } from "react";
import type { Level } from "@/engines/heist/level";
import { clearLine, ray } from "@/engines/heist/sight";
import { Sim } from "@/engines/heist/sim";
import { Drag } from "../laser-escape/drag";
import { Slider } from "../face-match/slider";
import { BLUE, INK, Lab, ORANGE } from "../gravity/plot";
import { CELL, Floor, Person, RED, TEAL } from "./top-view";

const LEVEL: Level = {
  id: "lab", name: "", goal: "", slots: 1, energy: 10, par: 9, rewinds: 1, things: {},
  map: ["################", "#..............#", "#....o....##...#", "#.........##...#", "#..............#", "#@.....o.......#", "#..........o...#", "#....##........#", "#....##.......X#", "################"],
};
/** 거리, 각도, 가림의 세 문을 차례로 통과해야 들킨다. 부채꼴도 같은 광선으로 그린다. */
export function ConeProbe() {
  const sim = useMemo(() => new Sim(LEVEL), []);
  const [guard, setGuard] = useState<[number, number]>([3, 4.6]);
  const [thief, setThief] = useState<[number, number]>([7.6, 3.4]);
  const [turn, setTurn] = useState(-10);
  const [wide, setWide] = useState(62);
  const [rays, setRays] = useState(24);
  const range = 6.6;
  const dir = (turn * Math.PI) / 180;
  const half = (wide * Math.PI) / 360;
  const [dx, dy] = [thief[0] - guard[0], thief[1] - guard[1]];
  const d = Math.hypot(dx, dy) || 1e-9;
  const dot = (dx * Math.cos(dir) + dy * Math.sin(dir)) / d;
  const near = d <= range;
  const inside = dot >= Math.cos(half);
  const clear = clearLine(sim.blocks, ...guard, ...thief);
  const seen = near && inside && clear;
  const fan = Array.from({ length: rays + 1 }, (_, i) => {
    const a = dir - half + (i / rays) * half * 2;
    const r = ray(sim.blocks, ...guard, Math.cos(a), Math.sin(a), range);
    return [guard[0] + Math.cos(a) * r, guard[1] + Math.sin(a) * r];
  });
  const [w, h] = [sim.plan.w * CELL, sim.plan.h * CELL];
  const gates = [
    ["거리", `${d.toFixed(2)} ≤ ${range}`, near],
    ["각도", `${dot.toFixed(3)} ≥ cos ${(wide / 2).toFixed(0)}° = ${Math.cos(half).toFixed(3)}`, inside],
    ["가림", clear ? "막는 것이 없음" : "벽이나 기둥에 막힘", clear],
  ] as const;
  return (
    <Lab title="경비와 도둑을 끌어 보세요" note="줄 수를 줄이면 부채꼴의 가장자리가 기둥 모서리와 어긋나요. 판정은 줄 수와 상관없이 그대로예요.">
      <Drag
        width={w}
        height={h}
        label={seen ? "경비가 도둑을 보고 있어요" : "경비가 도둑을 보지 못해요"}
        grips={[{ id: "guard", name: "경비", x: guard[0] * CELL, y: guard[1] * CELL, color: ORANGE }, { id: "thief", name: "도둑", x: thief[0] * CELL, y: thief[1] * CELL, color: seen ? RED : INK }]}
        onMove={(id, x, y) => {
          const p: [number, number] = [x / CELL, y / CELL];
          if (!sim.free(...p, false)) return;
          if (id === "guard") setGuard(p);
          else setThief(p);
        }}
      >
        <Floor plan={sim.plan} />
        <path d={`M${guard.map((v) => v * CELL).join(" ")}${fan.map(([x, y]) => `L${x * CELL} ${y * CELL}`).join("")}Z`} fill={seen ? RED : BLUE} fillOpacity="0.2" stroke={seen ? RED : BLUE} strokeWidth="1" />
        {rays <= 24 && fan.map(([x, y], i) => <path key={i} d={`M${guard[0] * CELL} ${guard[1] * CELL}L${x * CELL} ${y * CELL}`} stroke={BLUE} strokeOpacity="0.25" strokeWidth="1" />)}
        <path d={`M${guard[0] * CELL} ${guard[1] * CELL}L${thief[0] * CELL} ${thief[1] * CELL}`} stroke={clear ? TEAL : RED} strokeWidth="2" strokeDasharray="4 4" />
        <Person x={guard[0]} y={guard[1]} dir={dir} color={ORANGE} />
      </Drag>
      <ol className="mt-3 grid gap-2 sm:grid-cols-3">
        {gates.map(([name, body, ok], i) => {
          const asked = gates.slice(0, i).every((g) => g[2]);
          return (
            <li key={name} className="rounded-control bg-paper p-3 text-[15px] leading-snug" style={{ opacity: asked ? 1 : 0.45 }}>
              <b>{name} {asked ? (ok ? "통과" : "여기서 끝") : "묻지 않음"}</b>
              <span className="block tabular-nums">{body}</span>
            </li>
          );
        })}
      </ol>
      <div className="mt-2 grid gap-x-6 sm:grid-cols-3">
        <Slider label={`보는 쪽 ${turn}°`} value={turn} min={-180} max={180} onChange={setTurn} />
        <Slider label={`시야각 ${wide}°`} value={wide} min={20} max={160} onChange={setWide} />
        <Slider label={`그리는 줄 ${rays}`} value={rays} min={4} max={96} onChange={setRays} />
      </div>
      <p role="status" className="font-bold">{seen ? "들켰어요." : "들키지 않았어요."}</p>
    </Lab>
  );
}
