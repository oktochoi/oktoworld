"use client";

import { useMemo, useState } from "react";
import { UNSEEN, VISITED, heuristic, mazeGraph, solve, type HeuristicId } from "@/engines/maze/search";
import { Slider } from "@/features/articles/face-match/slider";
import { Action, Lab } from "@/features/articles/gravity/plot";
import { Choice } from "@/features/articles/motion/controls";
import { Board, blend, field } from "./board";

const W = 13;
const H = 9;
const START = 4 * W + 2;
const GOAL = 4 * W + 10;
const wall = (cells: [number, number][]) => new Set(cells.map(([x, y]) => y * W + x));
const SCENES = {
  open: wall([]),
  cup: wall([[4, 2], [5, 2], [6, 2], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6], [6, 6], [5, 6], [4, 6]]),
  gate: wall([[6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [6, 6], [6, 7]]),
};
const HS: { id: HeuristicId; label: string }[] = [
  { id: "manhattan", label: "맨해튼" },
  { id: "euclidean", label: "유클리드" },
  { id: "zero", label: "0" },
];

/** 2번 글: 벽을 그리고 어림과 가중치를 바꾸면 f의 지형이 어떻게 달라지는가. */
export function AStarProbe() {
  const [blocked, setBlocked] = useState<Set<number>>(SCENES.cup);
  const [h, setH] = useState<HeuristicId>("manhattan");
  const [weight, setWeight] = useState(1);
  const [show, setShow] = useState<"f" | "g" | "h">("f");
  const [erase, setErase] = useState(false);
  const { maze, found, best, guess } = useMemo(() => {
    const made = { ...field(W, H, (cell) => blocked.has(cell)), start: START, goal: GOAL };
    const estimate = heuristic(h, W, GOAL);
    return { maze: made, guess: estimate, best: solve("bfs", mazeGraph(made), START), found: solve("astar", mazeGraph(made), START, { h: estimate, weight }) };
  }, [blocked, h, weight]);
  const length = found.path.length - 1;
  const shortest = best.path.length - 1;
  const value = (cell: number) => {
    if (blocked.has(cell) || cell === START || cell === GOAL) return "";
    if (show === "h") return guess(cell).toFixed(h === "euclidean" ? 1 : 0);
    if (found.state[cell] === UNSEEN) return "";
    const number = show === "g" ? found.g[cell] : found.g[cell] + weight * guess(cell);
    return Number(number.toFixed(1)).toString();
  };
  return (
    <Lab title="벽을 그리고 어림을 바꿔 보세요" note="칸을 누르거나 문지르면 벽이 생기고, 벽에서 시작하면 지워집니다. 진한 파랑은 꺼내 본 칸, 노랑은 후보로 남은 칸입니다.">
      <div className="flex flex-wrap gap-2">
        <Action onClick={() => setBlocked(SCENES.cup)}>오목한 벽</Action>
        <Action onClick={() => setBlocked(SCENES.gate)}>긴 벽</Action>
        <Action onClick={() => setBlocked(SCENES.open)}>벌판</Action>
      </div>
      <Board
        className="mt-3"
        maze={maze}
        lines={false}
        label={`A*가 ${found.visited}칸을 살펴본 격자`}
        path={found.path}
        fill={(cell) => (blocked.has(cell) ? "#151723" : found.state[cell] === VISITED ? blend(0.35, [122, 145, 255], [255, 255, 255]) : found.state[cell] !== UNSEEN ? "#FFE98C" : null)}
        text={value}
        onCell={(cell, first) => {
          if (cell === START || cell === GOAL) return;
          const gone = first ? blocked.has(cell) : erase;
          if (first) setErase(gone);
          const next = new Set(blocked);
          if (gone) next.delete(cell);
          else next.add(cell);
          setBlocked(next);
        }}
      />
      <p role="status" className="mt-3 font-semibold tabular-nums">
        {found.path.length === 0 ? "길이 없습니다. 갈 수 있는 칸을 모두 보고 나서야 알 수 있습니다." : `${found.visited}칸을 꺼내 보고 ${length}칸짜리 길을 찾았습니다. ${length === shortest ? "가장 짧은 길입니다." : `가장 짧은 길은 ${shortest}칸입니다.`}`}
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-1 font-semibold">어림 h</p>
          <Choice label="어림 h" options={HS} value={h} onChange={setH} />
        </div>
        <div>
          <p className="mb-1 font-semibold">칸에 적을 값</p>
          <Choice label="칸에 적을 값" options={[{ id: "f", label: "f" }, { id: "g", label: "g" }, { id: "h", label: "h" }]} value={show} onChange={setShow} />
        </div>
      </div>
      <div className="mt-3">
        <Slider label={`가중치 w = ${weight}`} min={0} max={5} step={0.25} value={weight} onChange={setWeight} />
      </div>
    </Lab>
  );
}
