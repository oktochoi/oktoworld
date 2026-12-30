"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { analyze } from "@/engines/maze/analyze";
import { generateSteps } from "@/engines/maze/generate";
import { createMaze, type GeneratorId, type Maze } from "@/engines/maze/maze";
import { createRandom } from "@/engines/random";
import { Action, Lab, useLoop } from "@/features/articles/gravity/plot";
import { Choice } from "@/features/articles/motion/controls";
import { Board } from "./board";

const W = 20;
const H = 13;
const IDS: { id: GeneratorId; label: string }[] = [
  { id: "backtracker", label: "깊이 우선" },
  { id: "prim", label: "프림" },
  { id: "kruskal", label: "크러스컬" },
  { id: "division", label: "재귀 분할" },
  { id: "wilson", label: "윌슨" },
];
const HINT: Record<GeneratorId, string> = {
  backtracker: "한 줄기가 막힐 때까지 뻗고, 막히면 되돌아와 다른 가지를 냅니다.",
  prim: "이미 만든 덩어리의 가장자리에서 아무 데나 한 칸씩 붙입니다.",
  kruskal: "여기저기서 조각이 생겨나 서로 이어집니다. 같은 색은 같은 조각입니다.",
  division: "빈 방에 벽을 세우고 문을 하나만 냅니다. 유일하게 벽을 더하는 방법입니다.",
  wilson: "아무렇게나 헤매다가 고리를 지운 자취만 남깁니다. 처음이 가장 오래 걸립니다.",
};

/** 3번 글: 다섯 방법이 벽을 허무는 순서를 본다. */
export function MakerProbe() {
  const [id, setId] = useState<GeneratorId>("backtracker");
  const [seed, setSeed] = useState(3);
  const [running, setRunning] = useState(false);
  const [fast, setFast] = useState(1);
  const work = useRef<{ maze: Maze; steps: ReturnType<typeof generateSteps>; group: Int32Array; walk: number[]; count: number; done: boolean } | null>(null);
  const [view, setView] = useState<{ maze: Maze; group: Int32Array; walk: number[]; count: number; done: boolean } | null>(null);
  const begin = useMemo(
    () => () => {
      const maze = createMaze(W, H);
      work.current = { maze, steps: generateSteps(id, maze, createRandom(seed)), group: Int32Array.from({ length: W * H }, (_, i) => (id === "division" ? 0 : i)), walk: [], count: 0, done: false };
      if (id === "division") work.current.steps.next();
      setView({ ...work.current, maze: { ...maze, open: maze.open.slice() } });
    },
    [id, seed],
  );
  useEffect(() => begin(), [begin]);
  const advance = (times: number) => {
    const now = work.current;
    if (!now || now.done) return;
    for (let i = 0; i < times && !now.done; i++) {
      const { value, done } = now.steps.next();
      if (done || !value) {
        now.done = true;
        break;
      }
      now.count++;
      if (value.kind === "walk") {
        // 고리를 만나면 그 뒤를 지운다.
        const loop = now.walk.indexOf(value.other);
        if (!now.walk.length) now.walk = [value.cell];
        now.walk = loop >= 0 ? now.walk.slice(0, loop + 1) : [...now.walk, value.other];
      } else {
        now.walk = value.kind === "open" && id === "wilson" ? now.walk.filter((cell) => cell !== value.cell) : [];
        if (value.kind === "open") {
          const [a, b] = [now.group[value.cell], now.group[value.other]];
          for (let cell = 0; cell < now.group.length; cell++) if (now.group[cell] === a) now.group[cell] = b;
        }
      }
    }
    if (now.done) setRunning(false);
    setView({ maze: { ...now.maze, open: now.maze.open.slice() }, group: now.group.slice(), walk: now.walk, count: now.count, done: now.done });
  };
  const ref = useLoop(running, () => advance(fast));
  const facts = view?.done ? analyze(view.maze) : null;
  const size = new Map<number, number>();
  view?.group.forEach((group) => size.set(group, (size.get(group) ?? 0) + 1));
  const color = (cell: number) => {
    if (!view) return null;
    if (view.walk.includes(cell)) return "#FFB46B";
    if (id === "division" || view.done) return null;
    const group = view.group[cell];
    if ((size.get(group) ?? 1) < 2) return "#E3E4EC";
    return id === "kruskal" ? `hsl(${(group * 137.5) % 360} 75% 82%)` : "#C9D3FF";
  };
  return (
    <Lab innerRef={ref} title="미로가 생겨나는 순서" note={HINT[id]}>
      <Choice label="만드는 방법" options={IDS} value={id} onChange={(next) => { setRunning(false); setId(next); }} />
      <div className="mt-3">{view && <Board maze={view.maze} label={`${IDS.find((item) => item.id === id)!.label} 방법으로 만드는 미로`} fill={color} />}</div>
      <p role="status" className="mt-3 min-h-12 font-semibold tabular-nums">
        {facts ? `완성했습니다. 막다른 길 ${facts.deadEnds}곳, 갈림길 ${facts.junctions}곳, 출발에서 도착까지 ${facts.shortest}칸입니다.` : `${view?.count ?? 0}걸음째입니다.`}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Action onClick={() => { if (view?.done) begin(); setRunning(!running); }}>{running ? "멈추기" : view?.done ? "다시 만들기" : "만들기"}</Action>
        <Action onClick={() => setFast(fast === 1 ? 6 : 1)}>{fast === 1 ? "여섯 배 빠르게" : "천천히"}</Action>
        <Action onClick={() => { setRunning(false); advance(1e6); }}>끝까지</Action>
        <Action onClick={() => { setRunning(false); setSeed(seed + 1); }}>다른 씨앗</Action>
      </div>
    </Lab>
  );
}
