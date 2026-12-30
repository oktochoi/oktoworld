"use client";

import { Bone, Circle, Eraser, FlipHorizontal2, Grid3x3, Magnet, MousePointer2, Play, Redo2, Save, Square, Trash2, Undo2, Zap, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LIMITS, inspect, isPlayable, type Creature } from "@/engines/evolution/creature";
import { GENES_PER_MUSCLE, amplitudeOf, frequencyOf } from "@/engines/evolution/genome";
import { Body, STEP } from "@/engines/evolution/physics";
import { EARTH, createTerrain } from "@/engines/evolution/terrain";
import { cn } from "@/lib/utils";
import { IconButton, Range, TextButton } from "./controls";
import { drawCreature, headOf } from "./draw/creature";
import { drawGround, drawShadow, drawTag, drawWall, screenSpace, toScreen, toWorld, worldSpace, type Camera, type Frame } from "./draw/stage";
import {
  EMPTY,
  GRID,
  addNode,
  begin,
  changeMuscle,
  changeNodes,
  commit,
  connect,
  linkAt,
  mirror,
  moveNodes,
  nodeAt,
  place,
  problemText,
  redo,
  removeLink,
  removeNodes,
  troubled,
  undo,
  type LinkRef,
  type Timeline,
} from "./editor-model";

type Tool = "select" | "node" | "bone" | "muscle" | "erase";
const TOOLS = [
  { id: "node", label: "관절", icon: Circle, help: "빈 곳을 누르면 관절이 생겨요. 끌면 옮겨져요." },
  { id: "bone", label: "뼈", icon: Bone, help: "관절에서 관절로 끌어 뼈로 이어요. 빈 곳까지 끌면 새 관절이 생겨요." },
  { id: "muscle", label: "근육", icon: Zap, help: "관절에서 관절로 끌어 근육으로 이어요." },
  { id: "select", label: "고르기", icon: MousePointer2, help: "눌러서 고르고, 빈 곳에서 끌면 여러 개를 한꺼번에 골라요." },
  { id: "erase", label: "지우기", icon: Eraser, help: "지울 관절이나 연결을 눌러요." },
] as const satisfies readonly { id: Tool; label: string; icon: unknown; help: string }[];

const FLAT = createTerrain(EARTH);

type Drag =
  | { kind: "move"; from: Creature; which: number[]; x: number; y: number; moved: boolean }
  | { kind: "link"; from: number; x: number; y: number; moved: boolean }
  | { kind: "box"; x0: number; y0: number; x: number; y: number }
  | null;

export function Editor({
  creature,
  limits,
  onStart,
  onSave,
  onClose,
}: {
  creature: Creature;
  /** 챌린지에서 정한 한도. */
  limits?: { nodes?: number; muscles?: number };
  onStart: (creature: Creature) => void;
  onSave: (creature: Creature) => void;
  onClose: () => void;
}) {
  const [line, setLine] = useState<Timeline>(() => begin(structuredClone(creature)));
  const [draft, setDraft] = useState<Creature | null>(null);
  const [tool, setTool] = useState<Tool>("node");
  const [chosen, setChosen] = useState<number[]>([]);
  const [link, setLink] = useState<LinkRef | null>(null);
  const [grid, setGrid] = useState(true);
  const [snap, setSnap] = useState(true);
  const [running, setRunning] = useState(false);
  const [genes, setGenes] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag>(null);
  const pending = useRef(-1);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ gap: number; scale: number } | null>(null);
  const camera = useRef<Camera>({ x: 0, y: 0, scale: 150 });
  const frame = useRef<Frame>({ width: 1, height: 1, ratio: 1, originX: 0, originY: 0 });
  const body = useRef<Body | null>(null);

  const now = draft ?? line.now;
  const problems = useMemo(() => inspect(now), [now]);
  const bad = useMemo(() => troubled(problems), [problems]);
  const broken = limits && ((limits.nodes && now.nodes.length > limits.nodes) || (limits.muscles && now.muscles.length > limits.muscles));
  const playable = isPlayable(problems) && !broken;
  const muscleChosen = link?.kind === "muscle" && now.muscles[link.index] ? link.index : -1;

  const change = useCallback((next: Creature) => {
    setLine((previous) => commit(previous, next));
    setNote("");
  }, []);
  const clearChoice = () => {
    setChosen([]);
    setLink(null);
    pending.current = -1;
  };

  const draw = useCallback(() => {
    const context = canvasRef.current?.getContext("2d");
    if (!context) return;
    const view = frame.current;
    const cam = camera.current;
    drawWall(context, cam, view, EARTH);
    screenSpace(context, view);
    if (grid && !running) {
      context.fillStyle = "rgba(41,70,232,0.28)";
      const [left] = toWorld(cam, view, 0, 0);
      const [right, top] = toWorld(cam, view, view.width, 0);
      const step = cam.scale * GRID < 9 ? GRID * 5 : GRID;
      for (let x = Math.ceil(Math.max(-2.5, left) / step) * step; x <= Math.min(2.5, right) + 1e-6; x += step)
        for (let y = 0; y <= Math.min(2.8, top) + 1e-6; y += step) {
          const [sx, sy] = toScreen(cam, view, x, y);
          context.fillRect(sx - 1, sy - 1, 2, 2);
        }
      const [mid] = toScreen(cam, view, 0, 0);
      context.strokeStyle = "rgba(41,70,232,0.35)";
      context.setLineDash([5, 6]);
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(mid, 0);
      context.lineTo(mid, view.originY);
      context.stroke();
      context.setLineDash([]);
    }
    drawGround(context, cam, view, FLAT, EARTH, { numbers: running });

    const live = running ? body.current : null;
    // 설계도는 관절의 중심이 y이고, 가장 낮은 관절이 바닥에 닿도록 놓인다.
    const lift = now.nodes.length ? Math.max(...now.nodes.map((n) => n.radius - n.y)) : 0;
    const pose = live ?? { x: now.nodes.map((n) => n.x), y: now.nodes.map((n) => n.y + lift) };
    const at = (i: number) => toScreen(cam, view, pose.x[i], pose.y[i]);
    if (now.nodes.length) {
      drawShadow(context, cam, view, FLAT, now, pose);
      worldSpace(context, cam, view);
      const head = headOf(now);
      drawCreature(context, now, pose, {
        hue: now.hue,
        lookX: live ? Math.max(-1, Math.min(1, live.vx[head] * 0.4)) : 0.3,
        lookY: 0,
        blink: 0,
      });
    }
    screenSpace(context, view);
    if (live) {
      drawTag(context, view, toScreen(cam, view, live.centerX, 0)[0], Math.max(30, toScreen(cam, view, 0, Math.max(...live.y) + 0.25)[1]), `${live.distance.toFixed(1)}m`);
      return;
    }
    if (link) {
      const item = now[link.kind === "bone" ? "bones" : "muscles"][link.index];
      if (item) {
        context.strokeStyle = "#2946E8";
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(...at(item.a));
        context.lineTo(...at(item.b));
        context.stroke();
      }
    }
    now.nodes.forEach((item, i) => {
      const picked = chosen.includes(i) || pending.current === i;
      if (!picked && !bad.has(i)) return;
      context.beginPath();
      context.arc(...at(i), item.radius * cam.scale + 5, 0, 7);
      context.strokeStyle = picked ? "#2946E8" : "#E03E2F";
      context.lineWidth = 3;
      context.stroke();
    });
    const active = drag.current;
    if (active?.kind === "link") {
      context.beginPath();
      context.moveTo(...at(active.from));
      context.lineTo(active.x, active.y);
      context.lineWidth = 6;
      context.lineCap = "round";
      context.strokeStyle = tool === "bone" ? "rgba(23,25,35,0.6)" : "rgba(255,101,91,0.75)";
      context.stroke();
    } else if (active?.kind === "box") {
      context.fillStyle = "rgba(41,70,232,0.1)";
      context.strokeStyle = "#2946E8";
      context.lineWidth = 1.5;
      const box = [Math.min(active.x0, active.x), Math.min(active.y0, active.y), Math.abs(active.x - active.x0), Math.abs(active.y - active.y0)] as const;
      context.fillRect(...box);
      context.strokeRect(...box);
    }
  }, [bad, chosen, grid, link, now, running, tool]);

  useEffect(draw, [draw]);
  const drawRef = useRef(draw);
  useEffect(() => {
    drawRef.current = draw;
  }, [draw]);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      frame.current = { width, height, ratio, originX: width / 2, originY: height * 0.82 };
      camera.current.scale = Math.min(width / 3.4, height / 2.6);
      drawRef.current();
    });
    resize.observe(host);
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      camera.current.scale = Math.min(420, Math.max(50, camera.current.scale * Math.exp(-event.deltaY * 0.0016)));
      drawRef.current();
    };
    host.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      resize.disconnect();
      host.removeEventListener("wheel", onWheel);
    };
  }, []);

  // 물리 미리보기. 근육의 박자는 아래에서 직접 맞춘다.
  const genesRef = useRef(genes);
  useEffect(() => {
    genesRef.current = genes;
  }, [genes]);
  useEffect(() => {
    if (!running) return;
    const made = new Body(line.now, FLAT, { gravity: EARTH.gravity });
    made.reset(genesRef.current);
    body.current = made;
    let handle = 0;
    let last = performance.now();
    let owed = 0;
    const cam = camera.current;
    const tick = (time: number) => {
      handle = requestAnimationFrame(tick);
      owed += Math.min(0.05, (time - last) / 1000);
      last = time;
      for (; owed >= STEP; owed -= STEP) made.step();
      cam.x += (made.centerX - cam.x) * 0.06;
      drawRef.current();
    };
    handle = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(handle);
      body.current = null;
      cam.x = 0;
    };
  }, [running, line.now]);
  useEffect(() => {
    body.current?.reset(genes);
  }, [genes]);

  const togglePlay = () => {
    if (!running) {
      setGenes((previous) =>
        previous.length === line.now.muscles.length * GENES_PER_MUSCLE ? previous : line.now.muscles.flatMap((_, i) => [0.6, 0.45, (i * 0.37) % 1]),
      );
      setChosen([]);
      if (muscleChosen < 0) setLink({ kind: "muscle", index: 0 });
    } else setLink(null);
    setRunning(!running);
  };

  const local = (event: React.PointerEvent) => {
    const box = hostRef.current!.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const world = (x: number, y: number) => {
    const [wx, wy] = toWorld(camera.current, frame.current, x, y);
    const lift = now.nodes.length ? Math.max(...now.nodes.map((n) => n.radius - n.y)) : 0.09;
    return [wx, wy - lift] as const;
  };

  const down = (event: React.PointerEvent) => {
    if (running || event.button > 0) return;
    const at = local(event);
    pointers.current.set(event.pointerId, at);
    hostRef.current?.setPointerCapture(event.pointerId);
    if (pointers.current.size === 2) {
      // 두 손가락은 언제나 확대와 축소다. 첫 손가락이 하던 일은 없던 것으로 한다.
      const [a, b] = [...pointers.current.values()];
      pinch.current = { gap: Math.hypot(a.x - b.x, a.y - b.y) || 1, scale: camera.current.scale };
      drag.current = null;
      setDraft(null);
      return;
    }
    const [wx, wy] = world(at.x, at.y);
    const reach = 24 / camera.current.scale;
    const hit = nodeAt(now, wx, wy, reach);
    if (tool === "erase") {
      if (hit >= 0) change(removeNodes(now, [hit]));
      else {
        const line_ = linkAt(now, wx, wy, reach * 0.8);
        if (line_) change(removeLink(now, line_));
      }
      clearChoice();
      return;
    }
    if (tool === "bone" || tool === "muscle") {
      if (hit < 0) {
        const near = linkAt(now, wx, wy, reach * 0.6);
        pending.current = -1;
        setChosen([]);
        setLink(near);
        return;
      }
      if (pending.current >= 0 && pending.current !== hit) {
        change(connect(now, pending.current, hit, tool));
        pending.current = -1;
        setChosen([]);
        return;
      }
      drag.current = { kind: "link", from: hit, ...at, moved: false };
      draw();
      return;
    }
    if (hit >= 0) {
      const which = event.shiftKey ? (chosen.includes(hit) ? chosen.filter((i) => i !== hit) : [...chosen, hit]) : chosen.includes(hit) ? chosen : [hit];
      setChosen(which);
      setLink(null);
      drag.current = { kind: "move", from: now, which: which.includes(hit) ? [hit, ...which.filter((i) => i !== hit)] : which, ...at, moved: false };
      return;
    }
    if (tool === "node") {
      const near = linkAt(now, wx, wy, reach * 0.5);
      if (near) {
        setLink(near);
        setChosen([]);
        return;
      }
      if (now.nodes.length >= LIMITS.nodes) {
        setNote(`관절은 ${LIMITS.nodes}개까지 놓을 수 있어요.`);
        return;
      }
      change(addNode(now, ...place(wx, wy, snap)));
      setChosen([now.nodes.length]);
      setLink(null);
      return;
    }
    const near = linkAt(now, wx, wy, reach * 0.6);
    setLink(near);
    setChosen([]);
    if (!near) drag.current = { kind: "box", x0: at.x, y0: at.y, ...at };
  };

  const move = (event: React.PointerEvent) => {
    if (!pointers.current.has(event.pointerId)) return;
    const at = local(event);
    pointers.current.set(event.pointerId, at);
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      camera.current.scale = Math.min(420, Math.max(50, (pinch.current.scale * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.current.gap));
      draw();
      return;
    }
    const active = drag.current;
    if (!active) return;
    if (active.kind === "move") {
      const dx = (at.x - active.x) / camera.current.scale;
      const dy = -(at.y - active.y) / camera.current.scale;
      if (!active.moved && Math.hypot(at.x - active.x, at.y - active.y) < 5) return;
      active.moved = true;
      setDraft(moveNodes(active.from, active.which, dx, dy, snap));
    } else {
      if (active.kind === "link" && Math.hypot(at.x - active.x, at.y - active.y) > 4) active.moved = true;
      active.x = at.x;
      active.y = at.y;
      draw();
    }
  };

  const up = (event: React.PointerEvent) => {
    if (!pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size < 2) pinch.current = null;
    const active = drag.current;
    drag.current = null;
    if (!active) return;
    if (active.kind === "move") {
      if (draft) change(draft);
      setDraft(null);
    } else if (active.kind === "link") {
      const [wx, wy] = world(active.x, active.y);
      const hit = nodeAt(now, wx, wy, 26 / camera.current.scale);
      if (!active.moved || hit === active.from) {
        // 끌지 않고 누르기만 했다면 다음에 누르는 관절과 잇는다.
        pending.current = active.from;
        setChosen([active.from]);
      } else if (hit >= 0) change(connect(now, active.from, hit, tool as "bone" | "muscle"));
      else if (now.nodes.length < LIMITS.nodes) {
        const grown = addNode(now, ...place(wx, wy, snap));
        change(connect(grown, active.from, grown.nodes.length - 1, tool as "bone" | "muscle"));
      }
      draw();
    } else {
      const [x0, y0] = world(Math.min(active.x0, active.x), Math.max(active.y0, active.y));
      const [x1, y1] = world(Math.max(active.x0, active.x), Math.min(active.y0, active.y));
      setChosen(now.nodes.flatMap(({ x, y }, i) => (x >= x0 && x <= x1 && y >= y0 && y <= y1 ? [i] : [])));
      draw();
    }
  };

  const removeChosen = () => {
    if (chosen.length) change(removeNodes(now, chosen));
    else if (link) change(removeLink(now, link));
    clearChoice();
  };
  const step = (go: (line: Timeline) => Timeline) => {
    setLine(go);
    clearChoice();
  };
  const reflectBody = () => {
    const next = mirror(now, chosen);
    if (!next) setNote("복제하면 관절이나 연결이 너무 많아져요.");
    else if (next.nodes.length === now.nodes.length && next.bones.length + next.muscles.length === now.bones.length + now.muscles.length)
      setNote("이미 좌우가 똑같아요. 한쪽만 만든 뒤에 눌러 보세요.");
    else change(next);
    clearChoice();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest("input")) return;
    const command = event.metaKey || event.ctrlKey;
    const nudge: Record<string, [number, number]> = { ArrowLeft: [-GRID, 0], ArrowRight: [GRID, 0], ArrowUp: [0, GRID], ArrowDown: [0, -GRID] };
    if (command && event.key.toLowerCase() === "z") step(event.shiftKey ? redo : undo);
    else if (command && event.key.toLowerCase() === "a") setChosen(now.nodes.map((_, i) => i));
    else if (command) return;
    else if (event.key === "Delete" || event.key === "Backspace") removeChosen();
    else if (event.key in nudge && chosen.length && !running) change(moveNodes(now, chosen, ...nudge[event.key], false));
    else if (event.key === "Escape" && (chosen.length || link)) clearChoice();
    else if (/^[1-5]$/.test(event.key)) setTool(TOOLS[Number(event.key) - 1].id);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const single = chosen.length ? now.nodes[chosen[0]] : null;
  const setGene = (g: number, value: number) => setGenes((previous) => previous.map((old, i) => (i === muscleChosen * GENES_PER_MUSCLE + g ? value : old)));
  const zoomBy = (factor: number) => {
    camera.current.scale = Math.min(420, Math.max(50, camera.current.scale * factor));
    draw();
  };

  return (
    <section aria-label="생명체 만들기" onKeyDown={onKeyDown} className="absolute inset-0 z-30 flex flex-col bg-paper">
      <div className="flex items-center gap-1 overflow-x-auto border-b border-line bg-white px-1.5 py-1">
        <div role="group" aria-label="도구" className="flex">
          {TOOLS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={tool === id}
              disabled={running}
              onClick={() => {
                setTool(id);
                clearChoice();
              }}
              className={cn(
                "flex h-12 min-w-[50px] flex-col items-center justify-center gap-0.5 rounded-control px-1.5 text-xs font-semibold disabled:opacity-35 [&>svg]:size-[18px]",
                tool === id && !running ? "bg-ink text-white" : "hover:bg-[#171923]/[0.07]",
              )}
            >
              <Icon aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <span className="mx-1 h-7 w-px shrink-0 bg-line" aria-hidden="true" />
        <IconButton label="실행 취소" disabled={!line.past.length || running} onClick={() => step(undo)}>
          <Undo2 aria-hidden="true" />
        </IconButton>
        <IconButton label="다시 실행" disabled={!line.future.length || running} onClick={() => step(redo)}>
          <Redo2 aria-hidden="true" />
        </IconButton>
        <IconButton label={chosen.length ? "고른 부분을 좌우로 복제" : "좌우로 복제"} disabled={!now.nodes.length || running} onClick={reflectBody}>
          <FlipHorizontal2 aria-hidden="true" />
        </IconButton>
        <IconButton label="격자 표시" active={grid} onClick={() => setGrid(!grid)}>
          <Grid3x3 aria-hidden="true" />
        </IconButton>
        <IconButton label="격자에 맞추기" active={snap} onClick={() => setSnap(!snap)}>
          <Magnet aria-hidden="true" />
        </IconButton>
        <IconButton label="크게" onClick={() => zoomBy(1.25)}>
          <ZoomIn aria-hidden="true" />
        </IconButton>
        <IconButton label="작게" onClick={() => zoomBy(0.8)}>
          <ZoomOut aria-hidden="true" />
        </IconButton>
        <IconButton
          label="모두 지우기"
          disabled={!now.nodes.length || running}
          onClick={() => {
            change({ ...EMPTY, name: now.name, hue: now.hue });
            clearChoice();
          }}
        >
          <Trash2 aria-hidden="true" />
        </IconButton>
        <span className="flex-1" />
        <TextButton onClick={onClose}>닫기</TextButton>
      </div>

      <div
        ref={hostRef}
        role="application"
        aria-label={`설계 화면. 관절 ${now.nodes.length}개, 뼈 ${now.bones.length}개, 근육 ${now.muscles.length}개. 고른 관절은 방향키로 옮기고 Delete로 지워요.`}
        tabIndex={0}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        className={cn("relative min-h-0 flex-1 touch-none select-none", !running && "cursor-crosshair")}
      >
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 size-full" />
        <p className="pointer-events-none absolute left-3 top-2.5 max-w-[min(420px,calc(100%-24px))] rounded-lg bg-white/90 px-2.5 py-1.5 text-[13px] leading-snug">
          {running ? "근육을 골라 박자를 직접 맞춰 보세요. 진화는 이 일을 대신 해 줘요." : TOOLS.find(({ id }) => id === tool)!.help}
        </p>
        {!running && (
          <div role="status" className="pointer-events-none absolute bottom-2.5 left-3 right-3 text-[13px] font-semibold leading-snug">
            {note ? (
              <p className="inline-block rounded-lg bg-white/95 px-2.5 py-1.5">{note}</p>
            ) : broken ? (
              <p className="inline-block rounded-lg bg-white/95 px-2.5 py-1.5 text-[#B3261E]">
                이 챌린지에서는 {limits?.nodes ? `관절을 ${limits.nodes}개` : `근육을 ${limits?.muscles}개`}까지만 쓸 수 있어요.
              </p>
            ) : now.nodes.length > 0 && problems.length > 0 ? (
              <ul className="inline-block rounded-lg bg-white/95 px-2.5 py-1.5">
                {[...new Set(problems.map((problem) => problemText(problem, now)))].slice(0, 3).map((text) => (
                  <li key={text} className={cn(!isPlayable(problems) && "text-[#B3261E]")}>
                    {text}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
      </div>

      <div className="flex max-h-[42%] flex-wrap items-end gap-x-4 gap-y-1.5 overflow-y-auto border-t border-line bg-white px-3 py-2">
        <div className="grid min-w-[240px] flex-1 grid-cols-[repeat(auto-fit,minmax(110px,1fr))] items-end gap-x-4">
          {running ? (
            muscleChosen >= 0 && genes.length > muscleChosen * GENES_PER_MUSCLE + 2 ? (
              <>
                <label className="text-[13px]">
                  맞출 근육
                  <select
                    value={muscleChosen}
                    onChange={(event) => setLink({ kind: "muscle", index: Number(event.target.value) })}
                    className="mt-0.5 block h-9 w-full rounded-lg border border-line bg-white px-2 text-sm"
                  >
                    {now.muscles.map((_, i) => (
                      <option key={i} value={i}>
                        근육 {i + 1}
                      </option>
                    ))}
                  </select>
                </label>
                <Range label="진폭" value={genes[muscleChosen * 3]} min={0} max={1} text={`${Math.round(amplitudeOf(genes[muscleChosen * 3]) * 100)}%`} onChange={(v) => setGene(0, v)} />
                <Range label="빠르기" value={genes[muscleChosen * 3 + 1]} min={0} max={1} text={`${frequencyOf(genes[muscleChosen * 3 + 1]).toFixed(1)}Hz`} onChange={(v) => setGene(1, v)} />
                <Range label="시작 시점" value={genes[muscleChosen * 3 + 2]} min={0} max={1} text={`${Math.round(genes[muscleChosen * 3 + 2] * 360)}°`} onChange={(v) => setGene(2, v)} />
              </>
            ) : null
          ) : single ? (
            <>
              <Range label={chosen.length > 1 ? `무게 (${chosen.length}개)` : "무게"} value={single.mass} min={0.2} max={3} step={0.1} text={`${single.mass.toFixed(1)}kg`} onChange={(mass) => change(changeNodes(now, chosen, { mass }))} />
              <Range label="크기" value={single.radius} min={0.05} max={0.24} text={`${Math.round(single.radius * 200)}cm`} onChange={(radius) => change(changeNodes(now, chosen, { radius }))} />
              <Range label="마찰" value={single.friction} min={0} max={2} step={0.05} text={single.friction.toFixed(2)} onChange={(friction) => change(changeNodes(now, chosen, { friction }))} />
            </>
          ) : muscleChosen >= 0 ? (
            <Range label="근육의 뻣뻣함" value={now.muscles[muscleChosen].stiffness} min={200} max={2500} step={50} text={`${now.muscles[muscleChosen].stiffness}N/m`} onChange={(v) => change(changeMuscle(now, muscleChosen, v))} />
          ) : (
            <>
              <label className="text-[13px]">
                이름
                <input
                  value={now.name}
                  maxLength={20}
                  onChange={(event) => setLine((previous) => ({ ...previous, now: { ...previous.now, name: event.target.value } }))}
                  className="mt-0.5 block h-9 w-full rounded-lg border border-line bg-white px-2 text-sm"
                />
              </label>
              <Range label="색" value={now.hue} min={0} max={360} step={1} text=" " onChange={(hue) => setLine((previous) => ({ ...previous, now: { ...previous.now, hue } }))} />
            </>
          )}
        </div>
        <div className="flex flex-1 flex-wrap justify-end gap-1.5 max-sm:[&>button]:flex-1">
          <TextButton disabled={!isPlayable(problems)} onClick={togglePlay}>
            {running ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />}
            {running ? "멈추기" : "움직여 보기"}
          </TextButton>
          <TextButton disabled={!isPlayable(problems)} onClick={() => onSave(line.now)}>
            <Save aria-hidden="true" />
            저장
          </TextButton>
          <TextButton primary disabled={!playable} onClick={() => onStart({ ...line.now, name: line.now.name.trim() || "내 생명체" })}>
            진화 시작
          </TextButton>
        </div>
      </div>
    </section>
  );
}
