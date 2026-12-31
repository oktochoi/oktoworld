"use client";

import { ArrowDownToLine, Backpack, Flashlight, Footprints, Hand, Zap } from "lucide-react";
import { useRef } from "react";
import { MOOD_NAME } from "@/engines/scream/creature";
import { HARDNESS, type Focus, type Game } from "@/engines/scream/game";
import { ITEMS, TOOLS } from "@/engines/scream/items";
import { DOORS } from "@/engines/scream/map";
import { LIVES } from "@/engines/scream/vigil";
import { cn } from "@/lib/utils";
import type { Hud, Session } from "./session";

export type Nodes = Record<string, HTMLElement | null>;
type Bind = (name: string) => (node: HTMLElement | SVGElement | null) => void;
const PETAL = "M0 -3 C5 -7 5 -13 0 -16 C-5 -13 -5 -7 0 -3Z";
/** 귀꽃 표시. 벌어진 만큼 듣고 있다. */
function Bloom({ bind }: { bind: Bind }) {
  return (
    <svg aria-hidden="true" viewBox="-18 -18 36 36" className="size-9 shrink-0 overflow-visible">
      <g ref={bind("bloom")} className="fill-current">
        {Array.from({ length: 7 }, (_, i) => (
          <path key={i} d={PETAL} transform={`rotate(${(i * 360) / 7})`} opacity={i % 2 ? 0.65 : 0.95} />
        ))}
      </g>
      <circle r="3" className="fill-[#050708]" />
    </svg>
  );
}
export function GameHud({ bind, touch }: { bind: Bind; touch: boolean }) {
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 px-3 pt-2.5 [text-shadow:0_1px_4px_#000] sm:px-4">
        <div className="min-w-0">
          <p ref={bind("goal")} className="text-[15px] font-bold leading-snug text-[#F3E8CC] sm:text-[17px]" />
          <p ref={bind("sub")} className="mt-0.5 text-[13px] font-semibold text-[#AABBB0]" />
        </div>
        <div ref={bind("mood")} className="flex shrink-0 items-center gap-1.5 text-[#AABBB0] transition-colors">
          <p ref={bind("moodText")} className="whitespace-nowrap text-right text-[13px] font-bold sm:text-[15px]" />
          <Bloom bind={bind} />
        </div>
      </div>
      <span ref={bind("dot")} aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F3E8CC]/60 transition-transform" />
      <p ref={bind("act")} hidden className="pointer-events-none absolute left-1/2 top-[calc(50%+22px)] flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#050708]/75 px-2.5 py-1 text-[15px] font-bold text-[#F3E8CC]">
        {!touch && <kbd className="rounded border border-[#F3E8CC]/50 px-1.5 font-sans text-[13px]">E</kbd>}
        <span ref={bind("actText")} />
      </p>
      <span ref={bind("work")} hidden className="pointer-events-none absolute left-1/2 top-[calc(50%+60px)] block h-1.5 w-44 -translate-x-1/2 overflow-hidden rounded-full bg-black/70">
        <span ref={bind("workBar")} className="block size-full origin-left bg-[#F1BE62]" />
      </span>
      <div ref={bind("slats")} hidden aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(180deg,#030404_0_7%,transparent_7.6%_12.4%,#030404_13%)]" />
      <div className={cn("pointer-events-none absolute flex items-center gap-2 text-[13px] font-bold text-[#C9D4CB] [text-shadow:0_1px_4px_#000]", touch ? "left-3 top-[58px]" : "bottom-3 left-4")}>
        <span ref={bind("battery")} hidden className="flex items-center gap-1.5">
          <Flashlight aria-hidden="true" className="size-[18px]" />
          <span className="block h-2.5 w-16 overflow-hidden rounded-[3px] border border-[#C9D4CB]/60 p-px">
            <span ref={bind("batteryBar")} className="block size-full origin-left bg-[#F3E8CC]" />
          </span>
          <span ref={bind("batteryText")} className="sr-only" />
        </span>
        <span ref={bind("tool")} hidden className="flex items-center gap-1.5 rounded-md bg-[#050708]/60 px-2 py-1">
          {!touch && <kbd className="rounded border border-white/40 px-1 font-sans">Q</kbd>}
          <span ref={bind("toolText")} />
        </span>
        <span ref={bind("found")} hidden className="rounded-md bg-[#050708]/60 px-2 py-1 text-[#7DFFB0]" />
      </div>
    </>
  );
}
/** 장면을 보는 동안의 정보. */
export function VigilHud({ bind }: { bind: Bind }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between px-3 pt-2.5 [text-shadow:0_1px_4px_#000] sm:px-4">
      <p ref={bind("round")} className="text-[17px] font-black text-[#F3E8CC]" />
      <p className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: LIVES }, (_, i) => (
          <svg key={i} viewBox="-18 -18 36 36" ref={bind(`life${i}`)} className="size-7 fill-[#D8584C] transition-[fill,transform] duration-300 data-[off=true]:scale-75 data-[off=true]:fill-white/20">
            {Array.from({ length: 6 }, (_, k) => <path key={k} d={PETAL} transform={`rotate(${k * 60})`} />)}
          </svg>
        ))}
      </p>
    </div>
  );
}
/** 소리의 눈금. 위로 솟은 것은 내 목소리, 아래로 내려간 빗금은 게임 속 소리다. */
export function Meter({ canvas, bind, mic, touch }: { canvas: React.Ref<HTMLCanvasElement>; bind: Bind; mic: boolean; touch: boolean }) {
  return (
    <div className={cn("pointer-events-none absolute left-1/2 -translate-x-1/2", touch ? "bottom-1.5" : "bottom-3")}>
      <canvas ref={canvas} aria-hidden="true" className="block h-[58px] w-[250px] sm:w-[320px]" />
      <p className="flex justify-between px-0.5 text-[13px] font-semibold text-[#AABBB0] [text-shadow:0_1px_4px_#000]">
        <span className="flex items-center gap-1.5">
          <i ref={bind("live")} className="size-2 rounded-full bg-[#5b655f] data-[on=true]:bg-[#7DFFB0]" />
          <span ref={bind("liveText")}>{mic ? "마이크 켜짐" : "마이크 없이"}</span>
        </span>
        <span ref={bind("level")} />
      </p>
    </div>
  );
}

const doorName = (door: number, g: Game) => {
  const d = g.doors[door];
  const lock = DOORS[door].lock;
  if (d.locked) return lock === "card" ? (g.has("card") ? "카드 대기" : "잠긴 문") : g.has("card") && g.power ? "카드 대기" : "잠긴 보안문";
  return d.want ? "문 닫기" : "문 열기";
};
export function focusText(f: Focus, g: Game): string {
  switch (f.kind) {
    case "loot":
      return `${ITEMS[f.loot.item].name} 줍기`;
    case "door":
      return doorName(f.door, g);
    case "hide":
      return g.player.hidden ? "나가기" : "사물함에 숨기";
    case "engine":
      return (g.bag.part ?? 0) >= 3 ? "누르고 있으면 부품을 끼워요" : `부품이 모자라요 ${g.bag.part ?? 0}/3`;
    case "call":
      return "승강기 부르기";
    case "ride":
      return "문 닫고 올라가기";
    case "stash":
      return g.has("key") ? "보관함 열기" : "잠긴 보관함";
    case "radio":
      return "라디오 끄기";
  }
}
const TONE = { calm: "#AABBB0", warn: "#F1BE62", bad: "#F0705F" };
export const zone = (v: number) => (v < 20 ? "조용함" : v < 40 ? "작은 소리" : v < 60 ? "말소리" : v < 80 ? "큰 소리" : "아주 큰 소리");

const put = (node: HTMLElement | null, text: string) => {
  if (node && node.textContent !== text) node.textContent = text;
};
const show = (node: HTMLElement | null, on: boolean) => {
  if (node && node.hidden === on) node.hidden = !on;
};
const past = { mic: new Float32Array(80), world: new Float32Array(80), at: 0, wait: 0 };
export function clearMeter() {
  past.mic.fill(0);
  past.world.fill(0);
}
/** React를 거치지 않고 바로 고친다. */
export function paint(n: Nodes, h: Hud, meter: HTMLCanvasElement | null, mic: boolean, debug: boolean, session: Session | null) {
  const g = h.game;
  if (g) {
    const { goal, creature: k, player: p } = g;
    put(n.goal, goal.text);
    put(n.sub, g.mode === "escape" ? `지하 ${g.floor + 2}층${g.floor > 1 ? ` · ${HARDNESS[g.hardness].name}` : ""}` : `끈 라디오 ${g.tally.radios}대`);
    const tone = k.mood === "CHASE" || k.mood === "ATTACK" ? TONE.bad : k.mood === "PATROL" || k.mood === "IDLE" || k.mood === "RETURN" ? TONE.calm : TONE.warn;
    if (n.mood) n.mood.style.color = tone;
    put(n.moodText, k.deaf > 0 ? "못 듣는 중" : k.sniff > 0 ? "바로 앞을 살피는 중" : MOOD_NAME[k.mood]);
    if (n.bloom) n.bloom.setAttribute("transform", `scale(${(0.42 + Math.min(1, k.alert / 75) * 0.68).toFixed(2)}) rotate(${(k.alert * 0.4).toFixed(0)})`);
    show(n.act, !!g.focus && g.status === "play");
    if (g.focus) put(n.actText, focusText(g.focus, g));
    if (n.dot) n.dot.style.transform = `translate(-50%,-50%) scale(${g.focus ? 1.8 : 1})`;
    show(n.work, g.repair > 0 && !g.power && g.focus?.kind === "engine");
    if (n.workBar) n.workBar.style.transform = `scaleX(${Math.min(1, g.repair / 5)})`;
    show(n.slats, !!p.hidden);
    show(n.battery, g.has("light"));
    if (n.batteryBar) {
      n.batteryBar.style.transform = `scaleX(${(p.battery / 100).toFixed(3)})`;
      n.batteryBar.style.background = p.battery < 20 ? TONE.bad : "#F3E8CC";
    }
    put(n.batteryText, `건전지 ${Math.ceil(p.battery / 5) * 5}%`);
    show(n.tool, !!g.tool);
    if (g.tool) put(n.toolText, `${ITEMS[g.tool].name} ${g.bag[g.tool]}${TOOLS.filter((t) => g.has(t)).length > 1 ? "  R로 바꾸기" : ""}`);
    const far = Math.hypot(k.x - p.x, k.y - p.y);
    show(n.found, g.has("detector"));
    if (g.has("detector")) put(n.found, `감지기 ${far < 5 ? "아주 가까움" : far < 10 ? "가까움" : "멂"}`);
  }
  const v = h.vigil;
  if (v) {
    put(n.round, `버틴 장면 ${v.round}`);
    for (let i = 0; i < LIVES; i++) if (n[`life${i}`]) n[`life${i}`]!.dataset.off = String(i >= v.lives);
  }
  if (n.live) n.live.dataset.on = String(h.live);
  if (mic) put(n.liveText, h.live ? "마이크 켜짐" : "마이크 끊김");
  const most = Math.max(h.mic, h.world);
  put(n.level, h.world > h.mic + 3 ? `발소리 ${Math.round(h.world)}` : `${zone(most)} ${Math.round(most)}`);
  if (meter) drawMeter(meter, h, v ? v.limit : null);
  if (debug && n.debug && session?.view) {
    const s = session.view.stats;
    const a = session.mic?.applied;
    put(
      n.debug,
      [
        `화면 ${s.fps.toFixed(0)}fps  ${s.width}×${s.height} (${(s.scale * 100).toFixed(0)}%)`,
        `그리기 ${s.calls}번  삼각형 ${(s.triangles / 1000).toFixed(0)}k  CPU ${s.frame.toFixed(1)}ms`,
        `크기 ${h.db.toFixed(1)}dBFS  바닥 ${h.floor.toFixed(1)}  게이지 ${h.mic.toFixed(0)}`,
        a ? `메아리 ${a.echo ?? "?"}  잡음 억제 ${a.noise ?? "?"}  자동 음량 ${a.gain ?? "?"}  ${a.rate}Hz` : "마이크 없음",
        g ? `${g.creature.mood}  경계 ${g.creature.alert.toFixed(0)}  들은 자리 ${g.creature.heard ? `${g.creature.heard.x.toFixed(0)},${g.creature.heard.y.toFixed(0)}` : "없음"}` : "",
      ].join("\n"),
    );
  }
}
export function drawMeter(canvas: HTMLCanvasElement, h: Pick<Hud, "mic" | "world">, limit: number | null) {
  const now = performance.now();
  if (now > past.wait) {
    past.wait = now + 33;
    past.at = (past.at + 1) % 80;
    past.mic[past.at] = 0;
    past.world[past.at] = 0;
  }
  past.mic[past.at] = Math.max(past.mic[past.at], h.mic);
  past.world[past.at] = Math.max(past.world[past.at], h.world);
  const ratio = Math.min(2, devicePixelRatio || 1);
  const [w, t] = [canvas.clientWidth, canvas.clientHeight];
  if (!w) return;
  if (canvas.width !== Math.round(w * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(t * ratio);
  }
  const c = canvas.getContext("2d")!;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, t);
  const base = t - 15;
  const tall = base - 2;
  c.fillStyle = "rgba(5,7,8,.5)";
  c.beginPath();
  c.roundRect(0, 0, w, t, 6);
  c.fill();
  c.fillStyle = "rgba(170,187,176,.22)";
  for (const v of limit === null ? [20, 40, 60, 80] : [limit]) c.fillRect(0, base - (v / 100) * tall, w, 1);
  if (limit !== null) {
    c.fillStyle = "#F0705F";
    c.fillRect(0, base - (limit / 100) * tall - 0.5, w, 1.5);
  }
  const bar = w / 80;
  for (let i = 0; i < 80; i++) {
    const k = (past.at + 1 + i) % 80;
    const v = past.mic[k];
    const high = limit === null ? 60 : limit;
    c.fillStyle = v >= high ? TONE.bad : v >= high * 0.66 ? TONE.warn : "#DDE7DF";
    c.fillRect(i * bar, base - Math.max(1.5, (v / 100) * tall), bar - 1.2, Math.max(1.5, (v / 100) * tall));
    const q = past.world[k];
    if (q > 2) {
      // 게임 속 소리는 아래로, 비어 있는 막대로.
      c.strokeStyle = "#7FA9B8";
      c.lineWidth = 1;
      c.strokeRect(i * bar + 0.5, base + 2, Math.max(1, bar - 2.2), Math.min(12, (q / 60) * 12));
    }
  }
}

/** 손가락으로 하는 조작. 왼쪽 반은 걷기, 오른쪽 반은 둘러보기. */
export function Touch({ session, look, bind }: { session: React.RefObject<Session | null>; look: number; bind: Bind }) {
  const knob = useRef<HTMLSpanElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const move = useRef<{ id: number; x: number; y: number } | null>(null);
  const turn = useRef<{ id: number; x: number; y: number } | null>(null);
  const stick = (x: number, y: number) => {
    const l = Math.hypot(x, y);
    const k = l > 46 ? 46 / l : 1;
    if (knob.current) knob.current.style.transform = `translate(${x * k}px, ${y * k}px)`;
    session.current?.input.move((x * k) / 46, (-y * k) / 46);
  };
  const end = (id: number) => {
    if (move.current?.id === id) {
      move.current = null;
      stick(0, 0);
      if (ring.current) ring.current.style.transform = "";
    }
    if (turn.current?.id === id) turn.current = null;
  };
  const key = (label: string, Icon: typeof Hand, className: string, down: () => void, up?: () => void, name?: string) => (
    <button
      type="button"
      aria-label={label}
      ref={name ? bind(name) : undefined}
      className={cn("absolute flex size-14 touch-none items-center justify-center rounded-full border border-white/35 bg-[#0b1011]/60 text-[#E6EEE8] active:border-[#F1BE62] active:bg-[#F1BE62]/35 data-[on=true]:border-[#F1BE62] data-[on=true]:bg-[#F1BE62]/35 [&>svg]:size-6", className)}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        down();
      }}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={up}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Icon aria-hidden="true" />
    </button>
  );
  const input = () => session.current?.input;
  return (
    <div
      className="absolute inset-0 touch-none"
      onPointerDown={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        e.currentTarget.setPointerCapture(e.pointerId);
        const [x, y] = [e.clientX - box.left, e.clientY - box.top];
        if (x < box.width * 0.45 && !move.current) {
          move.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          // 닿은 자리에서 원이 생긴다.
          if (ring.current) ring.current.style.transform = `translate(${x - 76}px, ${y - (box.height - 128)}px)`;
        } else if (!turn.current) turn.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (move.current?.id === e.pointerId) stick(e.clientX - move.current.x, e.clientY - move.current.y);
        if (turn.current?.id === e.pointerId) {
          input()?.turn((e.clientX - turn.current.x) * 0.0058 * look, (e.clientY - turn.current.y) * 0.0048 * look);
          turn.current.x = e.clientX;
          turn.current.y = e.clientY;
        }
      }}
      onPointerUp={(e) => end(e.pointerId)}
      onPointerCancel={(e) => end(e.pointerId)}
    >
      <span ref={ring} aria-hidden="true" className="absolute bottom-[76px] left-6 flex size-[104px] items-center justify-center rounded-full border border-white/25 bg-white/5">
        <span ref={knob} className="size-11 rounded-full border border-white/50 bg-white/25" />
      </span>
      {key("줍기와 열기", Hand, "bottom-[92px] right-4 !size-[72px] [&>svg]:!size-8", () => input()?.hold("act", true), () => input()?.hold("act", false))}
      {key("손전등", Flashlight, "bottom-[178px] right-5", () => input()?.key("KeyF", true, false))}
      {key("달리기", Footprints, "bottom-[150px] right-[98px]", () => input()?.hold("run", true), () => input()?.hold("run", false))}
      {key("웅크리기", ArrowDownToLine, "bottom-[82px] right-[106px]", () => input()?.hold("crouch", !input()?.low), undefined, "crouchKey")}
      {key("도구 쓰기", Zap, "bottom-[244px] right-5", () => session.current?.input.key("KeyQ", true, false))}
      {key("가방", Backpack, "bottom-[212px] right-[88px] !size-12 [&>svg]:!size-5", () => session.current?.input.key("Tab", true, false))}
    </div>
  );
}
