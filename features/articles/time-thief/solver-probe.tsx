"use client";

import { useState } from "react";
import { LEVELS } from "@/engines/heist/levels";
import { search } from "@/engines/heist/search";
import { Sim } from "@/engines/heist/sim";
import { G } from "@/engines/heist/state";
import { Action, INK, Lab } from "../gravity/plot";
import { Choice } from "../motion/controls";
import { CELL, Floor, Person, RED, TEAL } from "./top-view";

const LEVEL = LEVELS.find((l) => l.id === "02")!;
const WEIGHTS = [{ id: "1", label: "1배" }, { id: "1.2", label: "1.2배" }, { id: "2", label: "2배" }, { id: "4", label: "4배" }] as const;
type Weight = (typeof WEIGHTS)[number]["id"];
interface Row { weight: Weight; opened: number; seconds: number; ms: number }
/** 게임을 만들 때 쓰는 탐색을 그대로 이 브라우저에서 돌린다. */
export function SolverProbe() {
  const [sim] = useState(() => new Sim(LEVEL));
  const [weight, setWeight] = useState<Weight>("1.2");
  const [busy, setBusy] = useState(false);
  const [path, setPath] = useState<[number, number][]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const run = () => {
    setBusy(true);
    // 누른 표시가 먼저 그려진 다음에 센다.
    setTimeout(() => {
      const from = performance.now();
      const found = search(sim, sim.plan.exit, { via: sim.plan.marks.get("g"), weight: Number(weight) });
      const ms = performance.now() - from;
      const walk = sim.fork();
      const spots: [number, number][] = [];
      for (const c of found.codes ?? []) {
        walk.step(c);
        spots.push([walk.s[G.x], walk.s[G.y]]);
      }
      setPath(spots);
      setRows((old) => [...old.filter((r) => r.weight !== weight), { weight, opened: found.seen, seconds: spots.length / 60, ms }].sort((a, b) => Number(a.weight) - Number(b.weight)));
      setBusy(false);
    }, 40);
  };
  const guard = [sim.guard(0, 0), sim.guard(0, 1)];
  return (
    <Lab title="02층을 풀게 해 보세요" note="보석을 챙겨 나가는 길을 진짜 규칙으로 찾아요. 어림값에 무게를 줄수록 출구 쪽을 고집해요.">
      <svg viewBox={`0 0 ${sim.plan.w * CELL} ${sim.plan.h * CELL}`} role="img" aria-label={path.length ? `${(path.length / 60).toFixed(1)}초짜리 길` : "아직 찾지 않은 전시실"} className="mx-auto block w-full max-w-[460px] rounded-control">
        <Floor plan={sim.plan} />
        {sim.plan.devices.filter((d) => d.thing.type === "gem").map((d) => <path key={d.key} d={`M${d.x * CELL} ${d.y * CELL - 7}l7 7l-7 7l-7-7z`} fill="#E0559B" />)}
        <circle cx={sim.plan.exit[0] * CELL} cy={sim.plan.exit[1] * CELL} r="7" fill="none" stroke={TEAL} strokeWidth="3" />
        {path.length > 0 && <path d={`M${path.map(([x, y]) => `${(x * CELL).toFixed(1)} ${(y * CELL).toFixed(1)}`).join("L")}`} fill="none" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />}
        <Person x={guard[0]} y={guard[1]} color={RED} />
        <Person x={sim.plan.start[0]} y={sim.plan.start[1]} color={INK} />
      </svg>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Choice label="어림값의 무게" options={WEIGHTS} value={weight} disabled={busy} onChange={setWeight} />
        <Action disabled={busy} onClick={run}>{busy ? "찾는 중" : "길 찾기"}</Action>
      </div>
      {rows.length > 0 && (
        <table className="mt-3 w-full text-left text-[15px] tabular-nums">
          <thead><tr><th>무게</th><th>펼친 상태</th><th>길의 길이</th><th>걸린 시간</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.weight} className="border-t border-ink/20"><td className="py-1.5">{r.weight}배</td><td>{r.opened.toLocaleString("ko-KR")}</td><td>{r.seconds.toFixed(1)}초</td><td>{r.ms.toFixed(0)}ms</td></tr>)}</tbody>
        </table>
      )}
    </Lab>
  );
}
