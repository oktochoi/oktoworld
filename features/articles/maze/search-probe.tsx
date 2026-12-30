"use client";

import { useMemo, useState } from "react";
import { braid, generate } from "@/engines/maze/generate";
import { WAITING, createSearch, mazeGraph } from "@/engines/maze/search";
import { createRandom } from "@/engines/random";
import { Action, Lab, useLoop } from "@/features/articles/gravity/plot";
import { Choice } from "@/features/articles/motion/controls";
import { Board, blend } from "./board";

const W = 12;
const H = 8;
const name = (cell: number) => `${"ABCDEFGHIJKL"[cell % W]}${Math.floor(cell / W) + 1}`;

/** 1번 글: 줄에 선 칸을 눈으로 보며 한 걸음씩 나아간다. */
export function SearchProbe() {
  const [id, setId] = useState<"bfs" | "dfs">("bfs");
  const [seed, setSeed] = useState(5);
  const [at, setAt] = useState(0);
  const [running, setRunning] = useState(false);
  const maze = useMemo(() => {
    const random = createRandom(seed);
    const made = generate("kruskal", W, H, random);
    braid(made, 0.5, random);
    return made;
  }, [seed]);
  /** 처음부터 끝까지 미리 돌려 걸음마다의 모습을 적어 둔다. 뒤로도 갈 수 있다. */
  const frames = useMemo(() => {
    const search = createSearch(id, mazeGraph(maze), maze.start);
    const list = [{ state: search.state.slice(), current: -1, line: [maze.start], path: [] as number[] }];
    // 기다리는 순서는 엔진과 같은 규칙으로 따로 따라 적는다.
    let line = [maze.start];
    const done = new Set<number>();
    while (!search.done) {
      search.step();
      const now = search.current;
      done.add(now);
      const added = [1, 2, 4, 8].filter((d) => maze.open[now] & d).map((d) => now + { 1: -W, 2: 1, 4: W, 8: -1 }[d as 1 | 2 | 4 | 8]);
      if (id === "bfs") line = [...line.filter((cell) => cell !== now), ...added.filter((cell) => !done.has(cell) && !line.includes(cell))];
      else line = [...added.filter((cell) => !done.has(cell)), ...line.filter((cell) => cell !== now && !added.includes(cell) && !done.has(cell))];
      if (now === maze.goal) line = line.filter((cell) => !added.includes(cell) || list[list.length - 1].line.includes(cell));
      list.push({ state: search.state.slice(), current: now, line, path: search.done ? search.path : [] });
    }
    return list;
  }, [maze, id]);
  const step = Math.min(at, frames.length - 1);
  const frame = frames[step];
  const order = useMemo(() => {
    const seen = new Int32Array(W * H).fill(-1);
    frames.forEach(({ current }, i) => current >= 0 && seen[current] < 0 && (seen[current] = i));
    return seen;
  }, [frames]);
  const [wait, setWait] = useState(0);
  const ref = useLoop(running, (dt) => {
    if (wait + dt < 0.11) return setWait(wait + dt);
    setWait(0);
    if (step >= frames.length - 1) setRunning(false);
    else setAt(step + 1);
  });
  const restart = () => {
    setAt(0);
    setRunning(false);
  };
  return (
    <Lab innerRef={ref} title="기다리는 줄을 보며 한 칸씩" note="파란 칸은 이미 본 칸, 노란 칸은 줄에 서서 기다리는 칸입니다. 줄의 맨 왼쪽이 다음 차례입니다.">
      <Choice label="탐색 방법" options={[{ id: "bfs", label: "BFS: 뒤에 세운다" }, { id: "dfs", label: "DFS: 앞에 끼운다" }]} value={id} onChange={(next) => { setId(next); restart(); }} />
      <Board
        className="mt-3"
        maze={maze}
        label={`${id.toUpperCase()}로 ${step}칸을 살펴본 미로`}
        path={frame.path}
        fill={(cell) => (cell === frame.current ? "#2946E8" : order[cell] >= 0 && order[cell] <= step ? blend(Math.min(1, (step - order[cell]) / 30), [122, 145, 255], [205, 213, 255]) : frame.state[cell] === WAITING || frame.line.includes(cell) ? "#FFE36E" : null)}
      />
      <div className="mt-3 rounded-control bg-paper p-3">
        <p className="text-[15px] font-semibold">
          {id === "bfs" ? "큐" : "스택"}에 {frame.line.length}칸
        </p>
        <p className="mt-1 flex min-h-8 flex-wrap gap-1 text-[14px] tabular-nums">
          {frame.line.slice(0, 14).map((cell, i) => (
            <span key={cell} className={i ? "rounded bg-[#FFE36E]/60 px-1.5 py-0.5" : "rounded bg-ink px-1.5 py-0.5 font-bold text-paper"}>
              {name(cell)}
            </span>
          ))}
          {frame.line.length > 14 && <span>+{frame.line.length - 14}</span>}
        </p>
      </div>
      <p role="status" className="mt-3 font-semibold">
        {frame.path.length ? `${step}칸을 살펴보고 ${frame.path.length - 1}칸짜리 길을 찾았습니다.` : `${step}칸을 살펴봤습니다.`}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Action onClick={() => { if (step >= frames.length - 1) setAt(0); setRunning(!running); }}>{running ? "멈추기" : step === 0 ? "탐색 시작" : step >= frames.length - 1 ? "처음부터 다시" : "이어서 보기"}</Action>
        <Action disabled={step === 0} onClick={() => { setRunning(false); setAt(step - 1); }}>
          한 칸 뒤로
        </Action>
        <Action disabled={step >= frames.length - 1} onClick={() => { setRunning(false); setAt(step + 1); }}>
          한 칸 앞으로
        </Action>
        <Action onClick={() => { setSeed(seed + 1); restart(); }}>다른 미로</Action>
      </div>
    </Lab>
  );
}
