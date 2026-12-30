"use client";

import { useState } from "react";
import { PILOTS, Pilot, type PilotId } from "@/engines/nemesis/pilots";
import { AIMS } from "@/engines/nemesis/attacks";
import type { Style } from "@/engines/nemesis/mind";
import { World } from "@/engines/nemesis/world";
import { Action, Lab } from "../gravity/plot";
import { Choice } from "../motion/controls";

const STYLE = [
  { id: "random", label: "무작위" },
  { id: "rules", label: "정한 규칙" },
  { id: "linear", label: "등속 예측" },
  { id: "markov", label: "버릇 예측" },
  { id: "adaptive", label: "학습" },
] as const satisfies readonly { id: Style; label: string }[];
const PLAYER = PILOTS.filter((p) => p.id !== "careful").map((p) => ({ id: p.id, label: p.name }));

interface Row {
  key: number;
  pilot: string;
  style: string;
  taken: number;
  rate: string;
  liked: string;
}
/** 실험과 같은 60초 전투를 화면 없이 바로 돌린다. */
export function DuelProbe() {
  const [pilot, setPilot] = useState<PilotId>("rightward");
  const [style, setStyle] = useState<Style>("adaptive");
  const [rows, setRows] = useState<Row[]>([]);
  const [seed, setSeed] = useState(1);
  const run = () => {
    const world = new World({ seed: seed * 31, stage: 9, style, fixed: { hp: 1e9 } });
    const player = new Pilot(pilot, seed);
    let next = 20;
    while (world.tally.time < 60) {
      world.step(player.read(world));
      world.events.length = 0;
      world.player.hp = world.stats.maxHp;
      if (world.tally.time >= next) {
        world.mind.adapt();
        next += 20;
      }
    }
    const used = AIMS.map((a) => ({ name: a.name, n: world.tally.guesses.filter((g) => g.how === a.id).length })).sort((a, b) => b.n - a.n)[0];
    setRows([{ key: seed, pilot: PLAYER.find((p) => p.id === pilot)!.label, style: STYLE.find((s) => s.id === style)!.label, taken: Math.round(world.tally.taken), rate: `${Math.round((world.tally.landed / world.tally.casts) * 100)}%`, liked: used.name }, ...rows].slice(0, 6));
    setSeed(seed + 1);
  };
  return (
    <Lab title="60초 전투를 바로 돌려 보세요" note="글의 표와 같은 조건이에요. 한 판의 결과는 크게 흔들리니 여러 번 돌려 보세요.">
      <p className="mb-1.5 text-[15px] font-semibold">모의 플레이어</p>
      <Choice label="모의 플레이어" options={PLAYER} value={pilot} onChange={setPilot} />
      <p className="mb-1.5 mt-3 text-[15px] font-semibold">적의 머리</p>
      <Choice label="적의 머리" options={STYLE} value={style} onChange={setStyle} />
      <div className="mt-4">
        <Action onClick={run}>60초 싸우기</Action>
      </div>
      <div role="status">
        {rows.length > 0 && (
          <table className="mt-4 w-full text-left text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-ink">
                <th scope="col" className="py-1.5 pr-2">전투</th>
                <th scope="col" className="py-1.5 pr-2">준 피해</th>
                <th scope="col" className="py-1.5 pr-2">적중</th>
                <th scope="col" className="py-1.5">가장 많이 쓴 조준</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-b border-ink/15">
                  <td className="py-1.5 pr-2">{r.pilot}, {r.style}</td>
                  <td className="py-1.5 pr-2 font-bold">{r.taken}</td>
                  <td className="py-1.5 pr-2">{r.rate}</td>
                  <td className="py-1.5">{r.liked}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Lab>
  );
}
