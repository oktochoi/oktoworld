"use client";

import { useRef, useState } from "react";
import { braid, generate } from "@/engines/maze/generate";
import { GENERATORS } from "@/engines/maze/maze";
import { heuristic, mazeGraph, solve, type AlgorithmId } from "@/engines/maze/search";
import { createRandom } from "@/engines/random";
import { Action, BLUE, Lab, useLoop } from "@/features/articles/gravity/plot";
import { Choice } from "@/features/articles/motion/controls";

const SIZE = 31;
const TOTAL = 200;
const IDS: { id: AlgorithmId; name: string }[] = [
  { id: "bfs", name: "BFS" },
  { id: "dfs", name: "DFS" },
  { id: "bidirectional", name: "양방향 BFS" },
  { id: "astar", name: "A*" },
  { id: "greedy", name: "Greedy" },
];
const BINS = 24;
type Rows = Record<string, { visited: number[]; ratio: number[] }>;
const empty = (): Rows => Object.fromEntries(IDS.map(({ id }) => [id, { visited: [], ratio: [] }]));

/** 5번 글: 독자의 브라우저에서 작은 규모로 다시 해 본다. */
export function ThousandProbe() {
  const [shape, setShape] = useState<"tree" | "loops">("loops");
  const [rows, setRows] = useState<Rows>(empty);
  const [running, setRunning] = useState(false);
  const from = useRef(0);
  const count = rows.bfs.visited.length;
  const ref = useLoop(running, () => {
    const next = Object.fromEntries(Object.entries(rows).map(([id, { visited, ratio }]) => [id, { visited: [...visited], ratio: [...ratio] }])) as Rows;
    for (let i = 0; i < 4 && next.bfs.visited.length < TOTAL; i++) {
      const seed = from.current++;
      const random = createRandom(seed);
      const maze = generate(GENERATORS[seed % 5], SIZE, SIZE, random);
      if (shape === "loops") braid(maze, 0.5, random);
      const best = solve("bfs", mazeGraph(maze), maze.start).cost;
      for (const { id } of IDS) {
        const found = solve(id, mazeGraph(maze), maze.start, { h: heuristic("manhattan", SIZE, maze.goal), goal: maze.goal });
        next[id].visited.push(found.visited);
        next[id].ratio.push(found.cost / best);
      }
    }
    setRows(next);
    if (next.bfs.visited.length >= TOTAL) setRunning(false);
  });
  const again = (kind: typeof shape) => {
    setShape(kind);
    setRows(empty());
    setRunning(false);
  };
  const cells = SIZE * SIZE;
  const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1] ?? 0;
  return (
    <Lab innerRef={ref} title="이 브라우저에서 200개를 풀어 보기" note="31×31 미로를 새로 만들어 다섯 방법으로 풉니다. 누를 때마다 다른 미로가 나옵니다.">
      <Choice label="미로의 종류" options={[{ id: "loops", label: "갈래가 여럿인 미로" }, { id: "tree", label: "외길 미로" }]} value={shape} onChange={again} />
      <div className="mt-3 space-y-3 rounded-control bg-paper p-3">
        {IDS.map(({ id, name }) => {
          const { visited, ratio } = rows[id];
          const bins = new Array<number>(BINS).fill(0);
          for (const value of visited) bins[Math.min(BINS - 1, Math.floor((value / cells) * BINS))]++;
          const top = Math.max(1, TOTAL / 4, ...bins);
          return (
            <div key={id}>
              <p className="flex flex-wrap justify-between gap-x-3 text-[15px]">
                <span className="font-semibold">{name}</span>
                <span className="tabular-nums">
                  {count ? `가운데 값 ${median(visited)}칸, 길이는 최단의 ${(ratio.reduce((sum, value) => sum + value, 0) / count).toFixed(2)}배` : "아직 풀지 않음"}
                </span>
              </p>
              <svg viewBox={`0 0 ${BINS * 10} 34`} preserveAspectRatio="none" role="img" aria-label={`${name}가 살펴본 칸 수의 분포`} className="block h-9 w-full">
                {bins.map((value, i) => (
                  <rect key={i} x={i * 10 + 0.6} width="8.8" y={33 - (value / top) * 32} height={(value / top) * 32} fill={BLUE} />
                ))}
                <path d={`M0 33.5H${BINS * 10}`} stroke="#151723" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
          );
        })}
        <p className="flex justify-between text-[13px] tabular-nums">
          <span>0칸</span>
          <span>살펴본 칸</span>
          <span>{cells}칸(전부)</span>
        </p>
      </div>
      <p role="status" className="mt-3 font-semibold tabular-nums">
        미로 {count}개를 풀었습니다.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Action
          onClick={() => {
            if (count >= TOTAL) setRows(empty());
            if (!from.current) from.current = Math.floor(Math.random() * 1e9);
            setRunning(!running);
          }}
        >
          {running ? "멈추기" : count >= TOTAL ? "다른 200개로" : "풀기"}
        </Action>
      </div>
    </Lab>
  );
}
