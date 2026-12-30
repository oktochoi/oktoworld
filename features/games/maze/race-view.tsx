"use client";

import { FlaskConical, Pause, Play, RotateCcw, Shuffle, StepForward } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Synth } from "@/engines/audio/synth";
import { GENERATORS, type GeneratorId, type Maze } from "@/engines/maze/maze";
import { ALGORITHMS, HEURISTICS, type AlgorithmId, type HeuristicId } from "@/engines/maze/search";
import { cn } from "@/lib/utils";
import { IconButton, PanelHead, Range, Segments, TextButton } from "./controls";
import { build, type MazeRecipe } from "./levels";
import { ALGORITHM } from "./palette";
import { Race } from "./race";
import { RaceBoard } from "./race-board";

type Shape = "tree" | "loops" | "terrain" | "mine";
const SHAPES: { id: Shape; label: string }[] = [
  { id: "tree", label: "외길" },
  { id: "loops", label: "여러 갈래" },
  { id: "terrain", label: "모래와 늪" },
];
const GENERATOR: Record<GeneratorId, string> = { backtracker: "깊이 우선", prim: "프림", kruskal: "크러스컬", division: "재귀 분할", wilson: "윌슨" };
const HEURISTIC: Record<HeuristicId, string> = { manhattan: "맨해튼", euclidean: "유클리드", octile: "옥타일", zero: "0" };
const PACES = [0.25, 1, 4, 16] as const;
const SIZES = [15, 31, 51, 101] as const;

interface Row {
  visited: number;
  length: number;
  cost: number;
  ratio: number;
  frontier: number;
  measured: number;
  done: boolean;
  found: boolean;
  optimal: boolean;
  place: number;
}
const fresh = () => Math.floor(Math.random() * 2 ** 31);
const ms = (value: number) => (value < 0.01 ? "<0.01ms" : `${value.toFixed(value < 1 ? 2 : 1)}ms`);

export function RaceView({ synth, covered, mine }: { synth: Synth | null; covered: boolean; /** 편집기에서 보낸 미로. */ mine: Maze | null }) {
  const [count, setCount] = useState<2 | 4>(4);
  const [picks, setPicks] = useState<AlgorithmId[]>(["bfs", "dfs", "greedy", "astar"]);
  const [shape, setShape] = useState<Shape>(mine ? "mine" : "loops");
  const [size, setSize] = useState<number>(31);
  const [generator, setGenerator] = useState<GeneratorId>("backtracker");
  const [seed, setSeed] = useState(20261);
  const [h, setH] = useState<HeuristicId>("manhattan");
  const [weight, setWeight] = useState(1);
  const [pace, setPace] = useState<number>(1);
  const [playing, setPlaying] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [done, setDone] = useState(false);
  const [lab, setLab] = useState(false);
  const raceRef = useRef<Race | null>(null);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const live = useRef({ playing: false, pace: 1, left: 0 });
  const hostRef = useRef<HTMLDivElement>(null);

  const recipe: MazeRecipe = useMemo(() => ({ generator, width: size, height: size, braid: shape === "tree" ? 0 : 0.5, terrain: shape === "terrain" ? 0.4 : 0, seed }), [generator, size, shape, seed]);
  const maze = useMemo(() => (shape === "mine" && mine ? mine : build(recipe)), [recipe, shape, mine]);
  const runners = useMemo(() => picks.slice(0, count).map((algorithm) => ({ algorithm, weight: algorithm === "astar" ? weight : 1 })), [picks, count, weight]);

  const read = useCallback(() => {
    const race = raceRef.current;
    if (!race) return;
    setRows(
      race.lanes.map(({ search, optimal, measured, place }) => ({
        visited: search.visited,
        length: Math.max(0, search.path.length - 1),
        cost: search.cost,
        ratio: search.cost / race.best,
        frontier: search.maxFrontier,
        measured,
        done: search.done,
        found: search.path.length > 0,
        optimal,
        place,
      })),
    );
    setDone(race.done);
  }, []);
  const reset = useCallback(
    (run: boolean) => {
      raceRef.current = new Race(maze, runners, h, seed);
      live.current.left = 0;
      setPlaying(run);
      read();
    },
    [maze, runners, h, seed, read],
  );
  // 조건이 바뀌면 처음부터 다시 돌린다.
  const first = useRef(true);
  useEffect(() => {
    reset(first.current || live.current.playing);
    first.current = false;
  }, [reset]);
  useEffect(() => {
    live.current.playing = playing && !covered;
    live.current.pace = pace;
  }, [playing, pace, covered]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const boards = canvases.current.slice(0, count).map((canvas) => canvas && new RaceBoard(canvas));
    const fit = () => canvases.current.slice(0, count).forEach((canvas, i) => canvas && boards[i]?.resize(canvas.clientWidth, canvas.clientHeight, Math.min(2, devicePixelRatio || 1)));
    const observer = new ResizeObserver(fit);
    observer.observe(host);
    fit();
    let visible = true;
    const eye = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    eye.observe(host);
    let frame = 0;
    let last = performance.now();
    let readAt = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const race = raceRef.current;
      if (!race || !visible || race.lanes.length !== boards.length) return;
      const { playing: going, pace: speed } = live.current;
      if (going) {
        // 미로가 넓어도 배속 1에서 10초쯤에 끝나게 한 걸음의 빠르기를 칸 수에 맞춘다.
        live.current.left += (dt * speed * Math.max(24, race.maze.open.length / 10));
        let budget = 4000;
        while (live.current.left >= 1 && budget-- > 0 && !race.done) {
          live.current.left--;
          const before = race.lanes.filter(({ place }) => place).length;
          race.step();
          const after = race.lanes.filter(({ place }) => place).length;
          if (after > before) synth?.tone(520 + after * 130, { duration: 0.18, type: "triangle", volume: 0.16 });
        }
        if (race.done) live.current.left = 0;
      }
      for (const lane of race.lanes) if (lane.search.done && lane.walked < lane.search.path.length - 1) lane.walked += dt * Math.max(14, lane.search.path.length / 2.2);
      race.lanes.forEach((lane, i) => boards[i]?.draw(race.maze, lane, race.steps, now / 1000));
      if (now - readAt > 110) {
        readAt = now;
        if (going) read();
        if (going && race.done) setPlaying(false);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      eye.disconnect();
    };
  }, [count, read, synth]);

  const again = () => {
    synth?.unlock();
    if (done) reset(true);
    else setPlaying(!playing);
  };
  const step = () => {
    setPlaying(false);
    if (raceRef.current && !raceRef.current.done) raceRef.current.step();
    read();
  };

  const verdict = useMemo(() => {
    if (!done || !rows.length) return shape === "tree" ? "외길 미로에는 길이 하나뿐이라 누가 찾아도 길은 같아요. 살펴본 칸만 비교돼요." : "모두 같은 빠르기로 한 칸씩 살펴봐요. 밝은 칸이 다음에 볼 후보예요.";
    const found = rows.map((row, i) => ({ ...row, name: ALGORITHM[runners[i]?.algorithm ?? "bfs"].name })).filter((row) => row.found);
    if (!found.length) return "아무도 길을 찾지 못했어요.";
    const fast = [...found].sort((a, b) => a.visited - b.visited)[0];
    if (shape === "tree") return `모두 같은 ${fast.length}칸 길을 찾았어요. 가장 먼저 닿은 쪽은 ${fast.name}, ${fast.visited}칸만 봤어요.`;
    const long = fast.ratio - 1;
    const best = found.filter((row) => row.ratio < 1.0001).map((row) => row.name);
    return `${fast.name}: ${fast.visited}칸만 보고 가장 먼저 찾았고, ${long > 0.0001 ? `가장 싼 길보다 ${Math.round(long * 100)}% 비싼 길이에요.` : "길도 가장 싸요."}${long > 0.0001 && best.length ? ` 가장 싼 길은 ${best.join(", ")}.` : ""}`;
  }, [done, rows, runners, shape]);

  const head = "px-1.5 py-1 lg:py-2 text-left font-normal text-[#B9C1D9]";
  const cell = "px-1.5 py-1 lg:py-2 text-right font-semibold tabular-nums";
  const lines: { name: string; value: (row: Row) => string }[] = [
    { name: "살펴본 칸", value: (row) => String(row.visited) },
    { name: "찾은 길", value: (row) => (row.found ? `${row.length}칸` : row.done ? "못 찾음" : "") },
    { name: "길의 비용", value: (row) => (row.found ? String(row.cost) : "") },
    { name: "최저 대비", value: (row) => (row.found ? (row.ratio < 1.0001 ? "가장 쌈" : `${row.ratio.toFixed(2)}배`) : "") },
    { name: "대기열", value: (row) => String(row.frontier) },
    { name: "실제 계산", value: (row) => ms(row.measured) },
  ];
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 border-b border-white/10 px-2 py-1">
        <TextButton primary onClick={again} className="min-w-[92px]">
          {playing ? <Pause aria-hidden="true" /> : done ? <RotateCcw aria-hidden="true" /> : <Play aria-hidden="true" />}
          {playing ? "멈추기" : done ? "다시" : "출발"}
        </TextButton>
        <IconButton label="한 칸씩" onClick={step} disabled={done}>
          <StepForward aria-hidden="true" />
        </IconButton>
        <IconButton label="처음으로" onClick={() => reset(false)}>
          <RotateCcw aria-hidden="true" />
        </IconButton>
        <IconButton label="새 미로" onClick={() => { live.current.playing = true; if (shape === "mine") setShape("loops"); setSeed(fresh()); }}>
          <Shuffle aria-hidden="true" />
        </IconButton>
        <div className="max-sm:order-last max-sm:flex-1">
          <Segments label="배속" hideLabel value={pace} onChange={setPace} options={PACES.map((id) => ({ id, label: `×${id}` }))} />
        </div>
        <TextButton aria-expanded={lab} onClick={() => setLab(!lab)} className="ml-auto">
          <FlaskConical aria-hidden="true" />
          조건
        </TextButton>
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <div ref={hostRef} className={cn("grid min-h-0 grid-cols-2 gap-2 p-2 md:flex-1", count === 4 && "md:grid-rows-2")}>
        {runners.map(({ algorithm }, i) => (
          <div key={i} className="flex min-h-0 min-w-0 flex-col">
            <div className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: `rgb(${ALGORITHM[algorithm].color.join()})` }} />
              <select aria-label={`${i + 1}번 판의 알고리즘`} value={algorithm} onChange={(event) => setPicks(picks.map((was, k) => (k === i ? (event.target.value as AlgorithmId) : was)))} className="min-h-10 min-w-0 flex-1 truncate rounded-control bg-transparent text-sm font-bold [&>option]:text-ink">
                {ALGORITHMS.map((id) => (
                  <option key={id} value={id}>
                    {ALGORITHM[id].name}
                    {id === "astar" && weight !== 1 ? ` (${weight}배)` : ""}
                  </option>
                ))}
              </select>
              {rows[i]?.place > 0 && rows[i].found && <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[13px] font-bold tabular-nums">{rows[i].place}등</span>}
            </div>
            <canvas ref={(node) => { canvases.current[i] = node; }} role="img" aria-label={`${ALGORITHM[algorithm].name}의 탐색 모습`} className="aspect-square w-full md:aspect-auto md:min-h-0 md:flex-1" />
          </div>
        ))}
      </div>
      <div className="border-t border-white/10 px-2 pb-1.5 pt-1 lg:w-[388px] lg:shrink-0 lg:border-l lg:border-t-0 lg:p-3">
        <p role="status" className="min-h-[38px] px-1.5 text-[13px] leading-snug lg:mb-3 lg:min-h-[84px] lg:text-[15px] lg:leading-relaxed">
          {verdict}
        </p>
        <table className="w-full table-fixed text-[13px] leading-tight">
          <thead className="max-lg:sr-only">
            <tr>
              <th scope="col">항목</th>
              {runners.map(({ algorithm }, i) => (
                <th key={i} scope="col" className="px-1.5 pb-1.5 text-right align-bottom text-[13px] font-bold leading-tight">
                  {ALGORITHM[algorithm].name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map(({ name, value }) => (
              <tr key={name} className="border-t border-white/[0.07]">
                <th scope="row" className={head}>
                  {name}
                </th>
                {rows.map((row, i) => (
                  <td key={i} className={cell}>
                    {value(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </div>
      {lab && (
        <div className="absolute inset-x-2 bottom-2 z-10 max-h-[calc(100%-16px)] space-y-3 overflow-y-auto rounded-cover border border-white/15 bg-[#101521] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.7)] sm:left-auto sm:top-14 sm:bottom-auto sm:w-[340px]">
          <PanelHead title="경주 조건" onClose={() => setLab(false)} />
          <Segments label="함께 달릴 수" value={count} onChange={setCount} options={[{ id: 2, label: "둘" }, { id: 4, label: "넷" }]} />
          <Segments label="미로" value={shape} onChange={setShape} options={mine ? [...SHAPES, { id: "mine" as const, label: "내 미로" }] : SHAPES} />
          <Segments label="크기" disabled={shape === "mine"} value={size} onChange={setSize} options={SIZES.map((id) => ({ id: id as number, label: String(id) }))} />
          <label className="block text-[13px] text-[#B9C1D9]">
            만드는 방법
            <select value={generator} onChange={(event) => setGenerator(event.target.value as GeneratorId)} className="mt-1 block min-h-11 w-full rounded-control bg-white/10 px-3 text-sm font-semibold text-white [&>option]:text-ink">
              {GENERATORS.map((id) => (
                <option key={id} value={id}>
                  {GENERATOR[id]}
                </option>
              ))}
            </select>
          </label>
          <Segments label="남은 거리를 어림하는 법 (A*, Greedy)" value={h} onChange={setH} options={HEURISTICS.map((id) => ({ id, label: HEURISTIC[id] }))} />
          <Range label="A*의 어림에 곱하는 값" value={weight} min={0} max={5} step={0.25} text={`${weight}배`} onChange={setWeight} />
          {weight > 1 && <p className="text-[13px] leading-snug text-[#FFE36E]">1배를 넘으면 더 빨리 닿는 대신 가장 싼 길이라는 보장이 없어져요.</p>}
          <p className="text-[13px] leading-snug text-[#B9C1D9]">화면은 눈으로 따라갈 수 있게 늦춰 보여 줘요. 표의 실제 계산은 그리지 않고 여러 번 돌려 잰 시간의 가운데 값이에요.</p>
        </div>
      )}
    </div>
  );
}
