"use client";

import { useState } from "react";
import { createBarnesHut } from "@/engines/gravity/barnes-hut";
import { directForces, type ForceSolver } from "@/engines/gravity/forces";
import { World } from "@/engines/gravity/world";
import { mulberry32 } from "@/features/lab/gravity/random";
import { Action, Lab } from "./plot";

const SIZES = [100, 300, 1000, 3000];

function disk(count: number) {
  const random = mulberry32(42);
  const world = new World(count);
  world.add({ kind: "star", mass: 1000, radius: 20, x: 0, y: 0 });
  while (world.count < count) {
    const r = Math.sqrt(40 ** 2 + random() * (400 ** 2 - 40 ** 2));
    const a = random() * Math.PI * 2;
    world.add({ kind: "asteroid", mass: 0.01, radius: 0.8, x: r * Math.cos(a), y: r * Math.sin(a) });
  }
  return world;
}

/** 브라우저의 시계는 0.1ms 안팎으로 뭉뚱그려져 있어 여러 번 묶어서 잰다. */
function time(solve: ForceSolver, world: World) {
  for (let i = 0; i < 12; i++) solve(world);
  const start = performance.now();
  let rounds = 0;
  while (performance.now() - start < 220) {
    solve(world);
    rounds++;
  }
  return (performance.now() - start) / rounds;
}

const ms = (value: number) => (value < 0.1 ? value.toFixed(3) : value.toFixed(2));

/** 읽는 사람의 기기에서 두 방법을 직접 잰다. */
export function SpeedProbe() {
  const [rows, setRows] = useState<{ count: number; direct: number; tree: number }[]>([]);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    setRows([]);
    for (const count of SIZES) {
      // 단추의 모습이 먼저 바뀌도록 화면을 한 번 그리게 한 뒤에 잰다.
      await new Promise((resolve) => setTimeout(resolve, 60));
      const world = disk(count);
      const row = { count, direct: time(directForces, world), tree: time(createBarnesHut(0.5), world) };
      setRows((previous) => [...previous, row]);
    }
    setBusy(false);
  };

  return (
    <Lab title="내 기기에서 재 보기" note="힘 계산 한 번에 걸리는 시간입니다. 재는 동안 2초쯤 화면이 멈칫합니다. 결과는 이 화면에만 보입니다.">
      <Action disabled={busy} onClick={() => void run()}>
        {busy ? "재는 중" : rows.length ? "다시 재기" : "재기"}
      </Action>
      <div role="status">
        {rows.length > 0 && (
          <table className="mt-4 w-full text-[15px] tabular-nums">
            <thead>
              <tr className="border-b border-ink text-left">
                <th className="py-2">천체</th>
                <th>직접 합</th>
                <th>Barnes-Hut</th>
                <th>빠른 쪽</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ count, direct, tree }) => (
                <tr key={count} className="border-b border-ink/20">
                  <td className="py-2">{count.toLocaleString("ko-KR")}</td>
                  <td>{ms(direct)}ms</td>
                  <td>{ms(tree)}ms</td>
                  <td className="font-semibold">{direct < tree ? "직접 합" : "나무"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Lab>
  );
}
