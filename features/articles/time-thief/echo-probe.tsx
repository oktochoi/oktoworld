"use client";

import { useMemo, useState } from "react";
import type { Level } from "@/engines/heist/level";
import { Sim } from "@/engines/heist/sim";
import { D } from "@/engines/heist/state";
import { DASH_SPEED, RUN } from "@/engines/heist/tuning";
import { Slider } from "../face-match/slider";
import { INK, Lab, Legend } from "../gravity/plot";
import { CELL, Floor, Person, TEAL, VIOLET } from "./top-view";

const LEVEL: Level = {
  id: "lab", name: "", goal: "", slots: 1, energy: 10, par: 9, rewinds: 1,
  map: ["##############", "#@.....D.....#", "#s.....#....X#", "##############"],
  things: { D: { type: "door", need: "s" }, s: { type: "switch" } },
};
const ARRIVE = 84;
const N = 200;
type Spot = [number, number];
/** 같은 과거를 두 방법으로 되살린다. 몸을 옮기는 함수는 게임과 같다. */
function play(closed: number) {
  const sim = new Sim(LEVEL);
  const door = sim.dev0 + sim.plan.index.get("D")! * D.size + D.t;
  const open = (on: boolean) => {
    sim.s[door] = on ? 1 : 0;
    sim.derive();
  };
  const past: Spot[] = [[...sim.plan.start]];
  open(true);
  for (let i = 0; i < N; i++) {
    const [x, y] = sim.slide(...past[i], RUN / 60, 0, false, true);
    past.push([x, y]);
  }
  const tape: Spot[] = [[...past[0]]];
  const keys: Spot[] = [[...past[0]]];
  const most = (DASH_SPEED / 60) * 1.02;
  for (let i = 0; i < N; i++) {
    open(i < ARRIVE || i >= ARRIVE + closed);
    let [dx, dy] = [past[i + 1][0] - tape[i][0], past[i + 1][1] - tape[i][1]];
    const gap = Math.hypot(dx, dy);
    if (gap > most) [dx, dy] = [(dx * most) / gap, (dy * most) / gap];
    const a = sim.slide(...tape[i], dx, dy, false, true);
    tape.push([a[0], a[1]]);
    const b = sim.slide(...keys[i], past[i + 1][0] - past[i][0], past[i + 1][1] - past[i][1], false, true);
    keys.push([b[0], b[1]]);
  }
  return { sim, open, past, tape, keys };
}
export function ParadoxProbe() {
  const [closed, setClosed] = useState(45);
  const [at, setAt] = useState(120);
  const world = useMemo(() => play(closed), [closed]);
  const { sim, open, past, tape, keys } = world;
  open(at <= ARRIVE || at > ARRIVE + closed);
  const far = (p: Spot) => Math.hypot(p[0] - past[at][0], p[1] - past[at][1]);
  const lane = (points: Spot[]) => (
    <svg viewBox={`0 0 ${sim.plan.w * CELL} ${sim.plan.h * CELL}`} aria-hidden="true" className="block w-full rounded-control">
      <Floor plan={sim.plan} blocks={sim.blocks} />
      <circle cx={past[at][0] * CELL} cy={past[at][1] * CELL} r="9" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="3 3" />
      <Person x={points[at][0]} y={points[at][1]} color={points === tape ? VIOLET : TEAL} />
    </svg>
  );
  return (
    <Lab title="과거의 내가 지나간 문이 이번에는 닫혀 있다면" note="두 분신은 같은 과거를 되살려요. 시각을 밀어 보고 문이 닫혀 있는 시간도 바꿔 보세요.">
      <p className="mb-1 text-[15px] font-bold">있던 자리를 쫓는 분신 <span className="font-medium tabular-nums">기록과 {far(tape[at]).toFixed(2)}칸</span></p>
      {lane(tape)}
      <p className="mb-1 mt-3 text-[15px] font-bold">누른 키만 되풀이하는 분신 <span className="font-medium tabular-nums">기록과 {far(keys[at]).toFixed(2)}칸</span></p>
      {lane(keys)}
      <Legend items={[{ color: INK, name: "과거의 내가 있던 자리", dashed: true }, { color: "#D9A441", name: "닫힌 문" }]} />
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`시각 ${(at / 60).toFixed(1)}초`} value={at} min={0} max={N} onChange={setAt} />
        <Slider label={`문이 닫혀 있는 시간 ${(closed / 60).toFixed(2)}초`} value={closed} min={0} max={100} onChange={setClosed} />
      </div>
      <p role="status" className="text-[15px]">{far(tape[at]) >= 0.5 ? "기록에서 반 칸 넘게 벌어졌어요. 게임에서는 이 분신의 손과 발소리를 무시해요." : far(keys[at]) > 0.1 ? "문이 열린 뒤 위의 분신은 따라잡았고, 아래의 분신은 늦은 채로 걸어요." : "두 분신 모두 기록과 같은 자리에 있어요."}</p>
    </Lab>
  );
}
