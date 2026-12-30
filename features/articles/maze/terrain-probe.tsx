"use client";

import { useMemo, useState } from "react";
import { mazeGraph, solve } from "@/engines/maze/search";
import { Action, Lab } from "@/features/articles/gravity/plot";
import { Choice } from "@/features/articles/motion/controls";
import { Board, field } from "./board";

const W = 12;
const H = 8;
const START = 3 * W;
const GOAL = 3 * W + W - 1;
const swampy = () => {
  const cost = new Uint8Array(W * H).fill(1);
  for (let y = 1; y < 7; y++) for (let x = 4; x < 8; x++) cost[y * W + x] = y > 1 && y < 6 ? 4 : 2;
  return cost;
};
const COLOR: Record<number, string> = { 2: "#F3D9AE", 4: "#9FD8CB" };

/** 4번 글: 땅을 칠하면 가장 짧은 길과 가장 싼 길이 갈라진다. */
export function TerrainProbe() {
  const [cost, setCost] = useState(swampy);
  const [brush, setBrush] = useState<"1" | "2" | "4">("4");
  const [view, setView] = useState<"bfs" | "dijkstra">("bfs");
  const { maze, bfs, dijkstra } = useMemo(() => {
    const made = { ...field(W, H, () => false, cost), start: START, goal: GOAL };
    return { maze: made, bfs: solve("bfs", mazeGraph(made), START), dijkstra: solve("dijkstra", mazeGraph(made), START) };
  }, [cost]);
  const shown = view === "bfs" ? bfs : dijkstra;
  return (
    <Lab title="땅을 칠해 보세요" note="하얀 땅은 1, 모래는 2, 늪은 4가 듭니다. 출발은 왼쪽 연두, 도착은 오른쪽 주황입니다.">
      <Choice label="칠할 땅" options={[{ id: "1", label: "보통 땅 1" }, { id: "2", label: "모래 2" }, { id: "4", label: "늪 4" }]} value={brush} onChange={setBrush} />
      <Board
        className="mt-3"
        maze={maze}
        lines={false}
        label="비용이 칠해진 땅과 찾은 길"
        path={shown.path}
        fill={(cell) => COLOR[cost[cell]] ?? null}
        text={(cell) => (cost[cell] > 1 && !shown.path.includes(cell) ? String(cost[cell]) : "")}
        onCell={(cell) => {
          if (cell === START || cell === GOAL) return;
          const next = cost.slice();
          next[cell] = Number(brush);
          setCost(next);
        }}
      />
      <div className="mt-3">
        <Choice label="보여 줄 길" options={[{ id: "bfs", label: `칸이 가장 적은 길: ${bfs.path.length - 1}칸, 비용 ${bfs.cost}` }, { id: "dijkstra", label: `비용이 가장 적은 길: ${dijkstra.path.length - 1}칸, 비용 ${dijkstra.cost}` }]} value={view} onChange={setView} />
      </div>
      <p role="status" className="mt-3 font-semibold">
        {bfs.cost === dijkstra.cost ? "지금은 두 길의 비용이 같습니다." : `칸만 세면 ${(bfs.cost / dijkstra.cost).toFixed(2)}배 비싼 길로 갑니다.`}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Action onClick={() => setCost(swampy())}>처음 늪으로</Action>
        <Action onClick={() => setCost(new Uint8Array(W * H).fill(1))}>모두 지우기</Action>
      </div>
    </Lab>
  );
}
