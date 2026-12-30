"use client";

import { BrickWall, CheckCircle2, Dices, Download, FolderOpen, Play, Redo2, Save, Trash2, TriangleAlert, Undo2, Upload } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GENERATORS, type Direction } from "@/engines/maze/maze";
import type { AlgorithmId } from "@/engines/maze/search";
import { DOOR_A, GATE, ICE, KEY_A, ONE_EAST, PORTAL_A } from "@/engines/maze/world";
import { download } from "@/features/lab/gravity/share";
import { cn } from "@/lib/utils";
import { IconButton, PanelHead, Range, TextButton } from "./controls";
import { drawGear } from "./draw/gear";
import { Stage } from "./draw/stage";
import { build, type Level } from "./levels";
import { ALGORITHM, EXIT, PLAYER, rgba } from "./palette";
import { SIDES, asDraft, blank, check, paint, parse, readSaved, serialize, setEdge, writeSaved, type Draft, type Saved, type Tool } from "./workshop";

const NAMES: Record<Tool, string> = { path: "길 뚫기", wall: "벽 세우기", start: "출발", goal: "도착", floor: "지우개", sand: "모래", swamp: "늪", ice: "얼음", key: "열쇠", door: "문", portal: "포털", oneway: "일방통행", gate: "여닫이 문" };
const HINTS: Record<Tool, string> = {
  path: "칸을 이어 그으면 사이의 벽이 뚫려요.",
  wall: "칸과 칸 사이를 누르거나 문지르면 벽이 서요.",
  start: "출발할 칸을 눌러요.",
  goal: "도착할 칸을 눌러요.",
  floor: "땅과 장치를 지우고 보통 바닥으로 돌려요.",
  sand: "지나가는 데 두 배 걸려요.",
  swamp: "지나가는 데 네 배 걸려요.",
  ice: "막힐 때까지 미끄러져요.",
  key: "주우면 노란 문을 모두 열 수 있어요.",
  door: "열쇠가 있어야 지나가요.",
  portal: "두 개를 놓으면 서로 이어져요.",
  oneway: "다시 누르면 방향이 돌아가요.",
  gate: "박자에 맞춰 열리고 닫혀요.",
};
const RIVALS: (AlgorithmId | "none")[] = ["none", "astar", "dijkstra", "bfs", "greedy", "dfs"];
const random = () => Math.floor(Math.random() * 2 ** 31);

/** 도구의 그림. 미로 속 장치와 같은 그림이다. */
function Glyph({ tool }: { tool: Tool }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    canvas.width = canvas.height = 56;
    c.translate(28, 28);
    const kind = { ice: ICE, key: KEY_A, door: DOOR_A, portal: PORTAL_A, oneway: ONE_EAST, gate: GATE }[tool as string];
    if (kind) drawGear(c, kind, 0, { ...blank(5, 5, true) }, 0, 0, 50, 0.45, 0, { open: 0.4, left: 1 });
    else {
      c.lineWidth = 6;
      c.lineCap = "round";
      c.beginPath();
      if (tool === "path") {
        c.setLineDash([1, 11]);
        c.moveTo(-20, 12);
        c.lineTo(0, 12);
        c.lineTo(0, -12);
        c.lineTo(20, -12);
        c.strokeStyle = "#F2F5FF";
        c.stroke();
      } else if (tool === "start" || tool === "goal") {
        c.fillStyle = rgba(tool === "start" ? PLAYER : EXIT, 1);
        if (tool === "start") c.roundRect(-15, -15, 30, 30, 9);
        else {
          c.rotate(0.4);
          c.rect(-15, -15, 30, 30);
        }
        c.fill();
      } else if (tool === "sand" || tool === "swamp") {
        c.fillStyle = tool === "sand" ? "rgba(255,186,107,0.5)" : "rgba(64,196,170,0.5)";
        c.fillRect(-20, -20, 40, 40);
        c.strokeStyle = "#fff";
        c.lineWidth = 3;
        if (tool === "swamp") for (const y of [-7, 8]) {
          c.moveTo(-13, y);
          c.bezierCurveTo(-5, y - 9, 5, y + 9, 13, y);
        }
        else for (const [x, y] of [[-9, -8], [8, -10], [0, 2], [-10, 11], [10, 10]]) {
          c.moveTo(x, y);
          c.lineTo(x + 0.1, y);
        }
        c.stroke();
      } else if (tool === "floor") {
        c.strokeStyle = "#F2F5FF";
        c.moveTo(-12, -12);
        c.lineTo(12, 12);
        c.moveTo(12, -12);
        c.lineTo(-12, 12);
        c.stroke();
      }
    }
    return () => c.reset();
  }, [tool]);
  return tool === "wall" ? <BrickWall aria-hidden="true" className="size-6 shrink-0" /> : <canvas ref={ref} aria-hidden="true" className="size-7 shrink-0" />;
}

export function Workshop({ initial, onDraft, onPlay, onRace, onMessage }: { initial: Draft | null; /** 탭을 옮겨도 잃지 않게 위에서 들고 있는다. */ onDraft: (draft: Draft) => void; onPlay: (draft: Draft, level: Level) => void; onRace: (draft: Draft) => void; onMessage: (text: string) => void }) {
  const [history, setHistory] = useState<{ past: Draft[]; now: Draft; future: Draft[] }>(() => ({ past: [], now: initial ?? asDraft(build({ generator: "kruskal", width: 11, height: 11, braid: 0.4, terrain: 0, seed: 7 })), future: [] }));
  const [tool, setTool] = useState<Tool>("path");
  const [cursor, setCursor] = useState(-1);
  const [rival, setRival] = useState<AlgorithmId | "none">("astar");
  const [panel, setPanel] = useState<"make" | "saves" | null>(null);
  const [saves, setSaves] = useState<Saved[]>([]);
  const [name, setName] = useState("내 미로");
  const [size, setSize] = useState(history.now.width);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const stroke = useRef<{ id: number; cell: number; before: Draft; x: number; y: number } | null>(null);
  const draft = history.now;
  const result = useMemo(() => check(draft), [draft]);

  useEffect(() => onDraft(draft), [draft, onDraft]);
  // 한 번 그은 것이 되돌리기 한 번이다. 긋는 동안에는 now만 바뀐다.
  const change = useCallback((next: Draft) => setHistory((was) => (next === was.now ? was : { past: [...was.past.slice(-99), was.now], now: next, future: [] })), []);
  const undo = useCallback(() => setHistory((was) => (was.past.length ? { past: was.past.slice(0, -1), now: was.past[was.past.length - 1], future: [was.now, ...was.future] } : was)), []);
  const redo = useCallback(() => setHistory((was) => (was.future.length ? { past: [...was.past, was.now], now: was.future[0], future: was.future.slice(1) } : was)), []);

  const latest = useRef({ draft, cursor });
  useEffect(() => {
    latest.current = { draft, cursor };
  }, [draft, cursor]);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const stage = new Stage(canvas);
    stage.calm = true;
    stageRef.current = stage;
    const observer = new ResizeObserver(([{ contentRect }]) => contentRect.width && stage.resize(contentRect.width, contentRect.height, Math.min(2, devicePixelRatio || 1)));
    observer.observe(canvas);
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (!stage.width) return;
      const { draft: maze, cursor: at } = latest.current;
      Object.assign(stage.camera, stage.fit(maze));
      const middle = (cell: number) => ({ x: (cell % maze.width) + 0.5, y: Math.floor(cell / maze.width) + 0.5 });
      stage.draw({ maze, known: null, seenAt: null, tint: PLAYER, now: now / 1000, goal: true, minimap: false, gear: { kinds: maze.gear, keys: 0, gate: { open: 0, left: 1 } }, actors: [{ id: "me", look: "player", color: PLAYER, ...middle(maze.start), heading: 0, speed: 0, stride: 0, light: 2.4 }] }, 1 / 60);
      const c = canvas.getContext("2d")!;
      const { x, y, scale } = stage.camera;
      const [ox, oy] = [stage.width / 2 - x * scale, stage.height / 2 - y * scale];
      // 칸의 자리. 벽이 없으면 어디가 칸인지 보이지 않는다.
      c.fillStyle = "rgba(170,186,232,0.4)";
      for (let i = 1; i < maze.width; i++) for (let k = 1; k < maze.height; k++) c.fillRect(ox + i * scale - 1.5, oy + k * scale - 1.5, 3, 3);
      if (at >= 0) {
        c.strokeStyle = "#FFFFFF";
        c.lineWidth = 2;
        const { x: cx, y: cy } = middle(at);
        c.strokeRect(ox + (cx - 0.42) * scale, oy + (cy - 0.42) * scale, scale * 0.84, scale * 0.84);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  const locate = (event: React.PointerEvent) => {
    const stage = stageRef.current!;
    const box = canvasRef.current!.getBoundingClientRect();
    const { x, y, scale } = stage.camera;
    const px = (event.clientX - box.left - stage.width / 2) / scale + x;
    const py = (event.clientY - box.top - stage.height / 2) / scale + y;
    const inside = px >= 0 && py >= 0 && px < draft.width && py < draft.height;
    return { x: px, y: py, cell: inside ? Math.floor(py) * draft.width + Math.floor(px) : -1 };
  };
  const apply = (from: Draft, at: { x: number; y: number; cell: number }): Draft => {
    if (at.cell < 0) return from;
    if (tool === "wall") {
      // 칸 안에서 가장 가까운 변. 모서리 근처는 어느 쪽인지 알 수 없으므로 건너뛴다.
      const fx = at.x % 1;
      const fy = at.y % 1;
      const near = ([[fy, 1], [1 - fx, 2], [1 - fy, 4], [fx, 8]] as [number, Direction][]).sort((a, b) => a[0] - b[0]);
      if (near[0][0] > 0.38 || near[1][0] < 0.16) return from;
      return setEdge(from, at.cell, near[0][1], false);
    }
    return paint(from, at.cell, tool);
  };
  const onDown = (event: React.PointerEvent) => {
    if (stroke.current || event.button) return;
    const at = locate(event);
    if (at.cell < 0) return;
    event.preventDefault();
    canvasRef.current!.focus({ preventScroll: true });
    canvasRef.current!.setPointerCapture(event.pointerId);
    stroke.current = { id: event.pointerId, cell: at.cell, before: draft, x: at.x, y: at.y };
    setCursor(-1);
    const next = apply(draft, at);
    if (next !== draft) setHistory((was) => ({ ...was, now: next }));
  };
  const onMove = (event: React.PointerEvent) => {
    const pen = stroke.current;
    if (pen?.id !== event.pointerId) return;
    const to = locate(event);
    let next = draft;
    // 빠르게 그어도 사이의 칸을 건너뛰지 않는다.
    const count = Math.ceil(Math.hypot(to.x - pen.x, to.y - pen.y) / 0.2);
    for (let i = 1; i <= count; i++) {
      const x = pen.x + ((to.x - pen.x) * i) / count;
      const y = pen.y + ((to.y - pen.y) * i) / count;
      const cell = x >= 0 && y >= 0 && x < draft.width && y < draft.height ? Math.floor(y) * draft.width + Math.floor(x) : -1;
      if (tool === "path") {
        if (cell >= 0 && cell !== pen.cell) {
          const direction = ([1, 2, 4, 8] as const).find((d) => cell === pen.cell + { 1: -draft.width, 2: 1, 4: draft.width, 8: -1 }[d]);
          if (direction) next = setEdge(next, pen.cell, direction, true);
          pen.cell = cell;
        }
      } else if (tool === "wall") next = apply(next, { x, y, cell });
      else if (cell !== pen.cell && tool !== "oneway") {
        next = apply(next, { x, y, cell });
        pen.cell = cell;
      }
    }
    pen.x = to.x;
    pen.y = to.y;
    if (next !== draft) setHistory((was) => ({ ...was, now: next }));
  };
  const onUp = (event: React.PointerEvent) => {
    const pen = stroke.current;
    if (pen?.id !== event.pointerId) return;
    stroke.current = null;
    setHistory((was) => (was.now === pen.before ? was : { past: [...was.past.slice(-99), pen.before], now: was.now, future: [] }));
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.code === "KeyZ") {
      event.preventDefault();
      return event.shiftKey ? redo() : undo();
    }
    if (event.target !== canvasRef.current) return;
    const direction = ({ ArrowUp: 1, ArrowRight: 2, ArrowDown: 4, ArrowLeft: 8 } as Record<string, Direction>)[event.code];
    const at = cursor < 0 ? draft.start : cursor;
    if (direction) {
      event.preventDefault();
      const [x, y] = [at % draft.width, Math.floor(at / draft.width)];
      const nx = x + (direction === 2 ? 1 : direction === 8 ? -1 : 0);
      const ny = y + (direction === 4 ? 1 : direction === 1 ? -1 : 0);
      if (event.shiftKey && (tool === "path" || tool === "wall")) change(setEdge(draft, at, direction, tool === "path"));
      if (event.shiftKey && tool === "wall") setCursor(at);
      else if (nx >= 0 && ny >= 0 && nx < draft.width && ny < draft.height) setCursor(ny * draft.width + nx);
    } else if (event.code === "Space" || event.code === "Enter") {
      event.preventDefault();
      change(paint(draft, at, tool));
      setCursor(at);
    }
  };

  const make = (kind: "random" | "walls" | "open") => {
    if (kind === "random") {
      const seed = random();
      change(asDraft(build({ generator: GENERATORS[seed % GENERATORS.length], width: size, height: size, braid: 0.35, terrain: 0, seed })));
    } else change(blank(size, size, kind === "walls"));
    setPanel(null);
  };
  const save = () => {
    const title = name.trim().slice(0, 24) || "내 미로";
    const items = [{ name: title, json: serialize(draft, title) }, ...readSaved().filter((item) => item.name !== title)];
    if (writeSaved(items)) {
      setSaves(items.slice(0, 30));
      onMessage(`"${title}" 저장했어요.`);
    } else onMessage("이 브라우저에 저장할 자리가 없어요. 파일로 받아 두세요.");
  };
  const load = (json: string) => {
    const found = parse(json);
    if (!found) return onMessage("OKTO WORLD에서 만든 미로 파일이 아니거나 내용이 깨졌어요.");
    change(found.draft);
    setName(found.name);
    setSize(found.draft.width);
    setPanel(null);
  };
  const { ok } = result;
  const plain = !draft.gear.some((kind) => kind > 0);
  const play = () =>
    onPlay(draft, {
      recipe: { generator: "backtracker", width: draft.width, height: draft.height, braid: 0, terrain: 0, seed: 1 },
      vision: "full",
      range: Infinity,
      rival: rival === "none" ? null : { kind: "planner", algorithm: rival, rate: 160, speed: 4.6 },
    });

  return (
    <div className="relative flex min-h-0 flex-1 flex-col lg:flex-row" onKeyDown={onKeyDown}>
      <div className="flex shrink-0 flex-col border-white/10 max-lg:border-b lg:w-[210px] lg:border-r">
        <div role="group" aria-label="도구" className="flex gap-1 overflow-x-auto p-2 [scrollbar-width:none] lg:grid lg:grid-cols-2">
          {(Object.keys(NAMES) as Tool[]).map((id) => (
            <button key={id} type="button" aria-pressed={tool === id} onClick={() => setTool(id)} className={cn("flex min-h-[58px] min-w-[68px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-control px-1 text-[13px] font-semibold", tool === id ? "bg-white/20 ring-2 ring-inset ring-lime" : "bg-white/[0.06] hover:bg-white/[0.12]")}>
              <Glyph tool={id} />
              {NAMES[id]}
            </button>
          ))}
        </div>
        <p className="px-3 pb-2 text-[13px] leading-snug text-[#C7CEE3] lg:min-h-[44px]">{HINTS[tool]}</p>
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-0.5 border-b border-white/10 px-1.5">
          <IconButton label="되돌리기" disabled={!history.past.length} onClick={undo}>
            <Undo2 aria-hidden="true" />
          </IconButton>
          <IconButton label="다시 하기" disabled={!history.future.length} onClick={redo}>
            <Redo2 aria-hidden="true" />
          </IconButton>
          <TextButton className="ml-1" aria-expanded={panel === "make"} onClick={() => setPanel(panel === "make" ? null : "make")}>
            <Dices aria-hidden="true" />새 미로
          </TextButton>
          <TextButton className="ml-1" aria-expanded={panel === "saves"} onClick={() => { setSaves(readSaved()); setPanel(panel === "saves" ? null : "saves"); }}>
            <FolderOpen aria-hidden="true" />
            보관함
          </TextButton>
        </div>
        <canvas ref={canvasRef} tabIndex={0} role="application" aria-label="미로 편집판. 방향키로 칸을 옮기고 스페이스로 칠해요. 길 뚫기와 벽 세우기는 시프트와 방향키를 함께 눌러요." onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} className="min-h-0 w-full flex-1 touch-none select-none outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-lime" />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-white/10 px-3 py-2">
          <p role="status" className="flex min-w-0 flex-1 basis-[240px] items-start gap-2 text-sm leading-snug">
            {ok ? <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-lime" /> : <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#FFE36E]" />}
            <span>
              {result.message}
              {ok && <span className="text-[#C7CEE3]"> 가장 짧은 길 {result.shortest}칸, 막다른 길 {result.deadEnds}곳{result.unreachable > 0 && `, 닿지 않는 칸 ${result.unreachable}개`}</span>}
            </span>
          </p>
          <div className="flex items-center gap-1.5 max-sm:w-full">
            <label className="sr-only" htmlFor="maze-rival">
              함께 겨룰 상대
            </label>
            <select id="maze-rival" value={rival} onChange={(event) => setRival(event.target.value as AlgorithmId | "none")} className="min-h-11 min-w-0 rounded-control bg-white/10 px-2.5 text-sm font-semibold max-sm:flex-1 [&>option]:text-ink">
              {RIVALS.map((id) => (
                <option key={id} value={id}>
                  {id === "none" ? "혼자 풀기" : `상대: ${ALGORITHM[id].name}`}
                </option>
              ))}
            </select>
            {plain && (
              <TextButton disabled={!ok} onClick={() => onRace(draft)}>
                AI끼리 경주
              </TextButton>
            )}
            <TextButton primary disabled={!ok} onClick={play}>
              <Play aria-hidden="true" />
              풀어 보기
            </TextButton>
          </div>
        </div>
      </div>
      {panel && (
        <div className="absolute left-1/2 top-14 z-10 max-h-[calc(100%-70px)] w-[min(340px,calc(100%-16px))] -translate-x-1/2 space-y-3 overflow-y-auto rounded-cover border border-white/15 bg-[#101521] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.7)] max-lg:top-[136px] max-lg:max-h-[calc(100%-150px)]">
          <PanelHead title={panel === "make" ? "새 미로" : "보관함"} onClose={() => setPanel(null)} />
          {panel === "make" ? (
            <>
              <Range label="한 변의 칸 수" value={size} min={SIDES.min} max={SIDES.max} step={1} text={`${size}칸`} onChange={setSize} />
              <TextButton primary className="w-full" onClick={() => make("random")}>
                <Dices aria-hidden="true" />
                무작위로 만들기
              </TextButton>
              <div className="grid grid-cols-2 gap-2">
                <TextButton onClick={() => make("walls")}>모두 막힌 채로</TextButton>
                <TextButton onClick={() => make("open")}>벽 없이</TextButton>
              </div>
              <p className="text-[13px] text-[#C7CEE3]">지금 미로가 바뀌어도 되돌리기로 돌아갈 수 있어요.</p>
            </>
          ) : (
            <>
              <div className="flex gap-2">
                <input aria-label="이름" value={name} maxLength={24} onChange={(event) => setName(event.target.value)} className="min-h-11 min-w-0 flex-1 rounded-control bg-white/10 px-3 text-sm" />
                <TextButton primary onClick={save}>
                  <Save aria-hidden="true" />
                  저장
                </TextButton>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <TextButton onClick={() => download(new Blob([serialize(draft, name)], { type: "application/json" }), `okto-maze-${Date.now()}.json`)}>
                  <Download aria-hidden="true" />
                  파일로 받기
                </TextButton>
                <TextButton onClick={() => fileRef.current?.click()}>
                  <Upload aria-hidden="true" />
                  파일 열기
                </TextButton>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  aria-label="미로 파일"
                  className="sr-only"
                  tabIndex={-1}
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) load(file.size > 60_000 ? "" : await file.text());
                  }}
                />
              </div>
              {saves.length ? (
                <ul className="divide-y divide-white/10">
                  {saves.map((item) => (
                    <li key={item.name} className="flex items-center gap-1">
                      <button type="button" onClick={() => load(item.json)} className="min-h-11 min-w-0 flex-1 truncate text-left text-sm font-semibold hover:underline">
                        {item.name}
                      </button>
                      <IconButton
                        label={`${item.name} 지우기`}
                        onClick={() => {
                          const left = saves.filter((other) => other !== item);
                          writeSaved(left);
                          setSaves(left);
                        }}
                      >
                        <Trash2 aria-hidden="true" />
                      </IconButton>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[#C7CEE3]">저장한 미로가 없어요. 저장하면 이 브라우저에 남아요.</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
