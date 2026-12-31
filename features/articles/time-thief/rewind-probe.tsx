"use client";

import { useRef, useState } from "react";
import { LEVELS } from "@/engines/heist/levels";
import { Sim } from "@/engines/heist/sim";
import solutions from "@/engines/heist/solutions.json";
import { D, E, G, PLAY, SLOTS } from "@/engines/heist/state";
import { Slider } from "../face-match/slider";
import { Action, INK, Lab, Legend, useLoop } from "../gravity/plot";
import { CELL, Floor, Person, TEAL, VIOLET } from "./top-view";

const LEVEL = LEVELS.find((l) => l.id === "03")!;
/** 게임의 풀이에서 처음 되감기까지의 입력. */
const WALK = (() => {
  const out: number[] = [];
  const { runs } = (solutions as Record<string, { runs: number[] }>)["03"];
  for (let i = 0; i < runs.length && runs[i] >= 0; i += 2) for (let n = 0; n < runs[i + 1]; n++) out.push(runs[i]);
  return out;
})();
const begin = () => {
  const sim = new Sim(LEVEL);
  for (const c of WALK) sim.step(c);
  return sim;
};

/** 진짜 엔진으로 되감는다. 미리 보는 동안에는 상태를 건드리지 않고, 놓을 때 한 번 바꾼다. */
export function TimelineProbe() {
  const [sim, setSim] = useState(begin);
  const [back, setBack] = useState(0);
  const [, draw] = useState(0);
  const [running, setRunning] = useState(false);
  const left = useRef(0);
  const ref = useLoop(running, (dt) => {
    left.current += dt * 60;
    while (left.current >= 1 && sim.status === PLAY) {
      left.current--;
      sim.step(0);
    }
    draw((n) => n + 1);
    if (!sim.living && sim.cast.every((id) => sim.tick > sim.tapes.get(id)!.start + sim.tapes.get(id)!.length)) setRunning(false);
  });
  const reach = sim.reach();
  const shown = new Float64Array(sim.size);
  sim.peek(back, shown);
  const path: string[] = [];
  for (let n = back; n >= 0; n -= 4) path.push(`${sim.ring.peek(sim.tick - n, G.x) * CELL} ${sim.ring.peek(sim.tick - n, G.y) * CELL}`);
  const slot = (tick: number) => tick % sim.ring.room;
  const cells = 60;
  const each = sim.ring.room / cells;
  return (
    <Lab innerRef={ref} title="고리에서 과거를 꺼내 봐요" note="막대를 왼쪽으로 끌면 그 순간을 미리 볼 수 있어요. 단추를 누르기 전까지 진짜 세계는 바뀌지 않아요.">
      <svg viewBox={`0 0 ${sim.plan.w * CELL} ${sim.plan.h * CELL}`} role="img" aria-label={`${back}걸음 전의 전시실`} className="mx-auto block w-full max-w-[460px] rounded-control">
        <Floor plan={sim.plan} blocks={sim.blocks} />
        {sim.plan.devices.map((d, i) => d.thing.type === "plate" && <rect key={d.key} x={d.x * CELL - 8} y={d.y * CELL - 8} width="16" height="16" rx="3" fill={shown[sim.dev0 + i * D.size + D.on] ? TEAL : "#fff"} stroke={TEAL} strokeWidth="2" />)}
        {back > 0 && <path d={`M${path.join("L")}`} fill="none" stroke={VIOLET} strokeWidth="2.5" strokeDasharray="2 5" strokeLinecap="round" />}
        {Array.from({ length: SLOTS }, (_, i) => {
          const o = sim.echo0 + i * E.size;
          return shown[o + E.live] > 0 && <Person key={i} x={shown[o + E.x]} y={shown[o + E.y]} dir={shown[o + E.dir]} color={VIOLET} faded />;
        })}
        <Person x={shown[G.x]} y={shown[G.y]} dir={shown[G.dir]} color={INK} />
      </svg>
      <svg viewBox="0 0 360 34" aria-hidden="true" className="mt-3 block w-full">
        {Array.from({ length: cells }, (_, i) => {
          const lo = i * each;
          const has = Array.from({ length: Math.ceil(each) }, (_, k) => Math.floor(lo + k)).some((k) => sim.ring.has(sim.tick - ((slot(sim.tick) - k + sim.ring.room) % sim.ring.room)));
          const now = Math.floor(slot(sim.tick - back) / each) === i;
          return <rect key={i} x={i * 6 + 0.5} y={now ? 2 : 8} width="5" height={now ? 30 : 18} rx="1.5" fill={now ? INK : has ? TEAL : "#fff"} fillOpacity={has && !now ? 0.55 : 1} />;
        })}
      </svg>
      <Legend items={[{ color: TEAL, name: "고리에 남은 순간(한 칸에 약 5걸음)" }, { color: INK, name: "지금 읽는 칸" }, { color: VIOLET, name: "버려질 미래", dashed: true }]} />
      <Slider label={back ? `${back}걸음 전 (${(back / 60).toFixed(1)}초)` : "지금"} value={-back} min={-Math.max(1, reach)} max={0} onChange={(v) => { setRunning(false); setBack(-v); }} />
      <div className="flex flex-wrap gap-2">
        <Action disabled={back < 1} onClick={() => { sim.rewind(back); setBack(0); setRunning(true); }}>여기로 돌아가기</Action>
        <Action onClick={() => { setRunning(false); setSim(begin()); setBack(0); }}>처음부터</Action>
      </div>
      <p role="status" className="mt-3 text-[15px] tabular-nums">
        게임 시각 {(shown[G.tick] / 60).toFixed(1)}초, 되감은 총량 {sim.ledger.spent.toFixed(1)}초, 남은 힘 {sim.ledger.energy.toFixed(1)}초. {sim.living > 0 ? "버린 미래가 분신이 되어 발판까지 걸어가요." : sim.ledger.rewinds ? "분신이 제 할 일을 마치고 사라졌어요." : ""}
      </p>
    </Lab>
  );
}

/** 네 가지 저장 방법의 크기. 잰 값(한 걸음에 바뀌는 수, 입력이 바뀌는 잦기)을 기본으로 둔다. */
export function StoreProbe() {
  const [values, setValues] = useState(129);
  const [seconds, setSeconds] = useState(5);
  const [changed, setChanged] = useState(13);
  const n = seconds * 60;
  const rows = [
    ["통째로, 8바이트", values * 8 * (n + 1)],
    ["통째로, 4바이트", values * 4 * (n + 1)],
    ["바뀐 칸만", n * (1 + Math.min(changed, values) * 9)],
    ["입력만", Math.ceil(n * 0.263) * 4],
  ] as const;
  const max = Math.log10(Math.max(...rows.map((r) => r[1])));
  const size = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`);
  return (
    <Lab title="무엇을 적으면 얼마나 클까요?" note="막대는 로그 눈금이에요. 한 칸 길어질 때마다 열 배가 돼요.">
      <ul className="space-y-2">
        {rows.map(([name, b]) => (
          <li key={name} className="text-[15px]">
            <span className="flex justify-between"><span>{name}</span><b className="tabular-nums">{size(b)}</b></span>
            <span aria-hidden="true" className="mt-1 block h-3 rounded bg-paper"><span className="block h-full rounded bg-blue" style={{ width: `${(Math.log10(b) / max) * 100}%` }} /></span>
          </li>
        ))}
      </ul>
      <div className="mt-3 grid gap-x-6 sm:grid-cols-3">
        <Slider label={`상태의 수 ${values}`} value={values} min={20} max={5000} onChange={setValues} />
        <Slider label={`되감는 길이 ${seconds}초`} value={seconds} min={1} max={60} onChange={setSeconds} />
        <Slider label={`걸음마다 바뀌는 수 ${changed}`} value={changed} min={1} max={300} onChange={setChanged} />
      </div>
      <p role="status" className="text-[15px]">{Math.min(changed, values) * 9 > values * 8 ? "이만큼 바뀌면 바뀐 칸만 적는 쪽이 오히려 더 커요. 값마다 번호를 함께 적기 때문이에요." : `바뀐 칸만 적으면 통째로 적을 때의 ${((rows[2][1] / rows[0][1]) * 100).toFixed(0)}%예요.`}</p>
    </Lab>
  );
}
