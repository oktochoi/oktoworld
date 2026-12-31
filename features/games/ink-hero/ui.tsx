"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { InkId } from "@/engines/ink/materials";
import { WEARS } from "./scene/wear";
import { drawOcto, FACES, SKINS } from "./scene/octo";
import { INK_LOOK } from "./scene/things";

/** 종이를 오려 붙인 느낌의 부품들. 굵은 먹선과 아래로 떨어지는 딱딱한 그림자를 쓴다. */
export const PAPER = "rounded-[18px] border-2 border-[#263553] bg-[#FFF8E9] text-[#263553] shadow-[0_3px_0_#263553]";
type Props = React.ButtonHTMLAttributes<HTMLButtonElement>;
export function Push({ tone = "paper", className, ...props }: { tone?: "blue" | "paper" | "gold" } & Props) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-[14px] border-2 border-[#263553] px-3.5 text-[15px] font-extrabold shadow-[0_3px_0_#263553] transition-transform duration-75 active:translate-y-[2px] active:shadow-[0_1px_0_#263553] disabled:pointer-events-none disabled:opacity-45 [&>svg]:size-[18px] [&>svg]:shrink-0",
        tone === "blue" ? "bg-[#2946E8] text-white hover:bg-[#3D59F2]" : tone === "gold" ? "bg-[#FFCA45] text-[#263553] hover:bg-[#FFD769]" : "bg-[#FFF8E9] text-[#263553] hover:bg-white",
        className,
      )}
      {...props}
    />
  );
}
export function Dot({ label, active, className, ...props }: { label: string; active?: boolean } & Props) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn("flex size-11 shrink-0 items-center justify-center rounded-[14px] border-2 border-[#263553] shadow-[0_2px_0_#263553] transition-transform duration-75 active:translate-y-[2px] active:shadow-none disabled:pointer-events-none disabled:opacity-40 [&>svg]:size-5", active ? "bg-[#FFCA45] text-[#263553]" : "bg-[#FFF8E9] text-[#263553] hover:bg-white", className)}
      {...props}
    />
  );
}
const STAR = "M12 1.8c.7 0 1.2.5 1.5 1.1l2.2 4.7 5 .7c1.4.2 1.9 1.8.9 2.8L18 14.7l.9 5.1c.2 1.4-1.2 2.4-2.4 1.7L12 19l-4.5 2.5c-1.2.7-2.6-.3-2.4-1.7l.9-5.1-3.6-3.6c-1-1-.5-2.6.9-2.8l5-.7 2.2-4.7c.3-.6.8-1.1 1.5-1.1z";
export function Star({ on, className }: { on: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-4", className)}>
      <path d={STAR} fill={on ? "#FFCA45" : "#EADFC7"} stroke="#263553" strokeWidth="1.7" strokeLinejoin="round" />
      {on && <path d="M9.2 7.6 7.4 10" stroke="#FFF3C4" strokeWidth="1.7" strokeLinecap="round" />}
    </svg>
  );
}
export function Coin({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-[18px]", className)}>
      <circle cx="12" cy="12" r="10" fill="#FFCA45" stroke="#263553" strokeWidth="2" />
      <path d="M12 6.4c2.6 3 3.9 5 3.9 6.7a3.9 3.9 0 0 1-7.8 0c0-1.7 1.3-3.7 3.9-6.7z" fill="#263553" />
    </svg>
  );
}
/** 잉크마다의 질감을 짧은 획으로 보인다. */
export function InkMark({ ink, className }: { ink: InkId; className?: string }) {
  const { line, body, light } = INK_LOOK[ink];
  const d = "M7 20C13 5 21 27 34 10";
  return (
    <svg viewBox="0 0 41 28" aria-hidden="true" className={cn("h-7 w-10", className)} fill="none" strokeLinecap="round">
      <path d={d} stroke={line} strokeWidth="11" />
      <path d={d} stroke={body} strokeWidth="7.5" />
      <path d={d} stroke={light} strokeWidth="1.8" transform="translate(-1 -1.6)" strokeDasharray={ink === "balloon" ? "3 6" : ink === "steel" ? "9 3" : undefined} />
    </svg>
  );
}
const LETTERS = [
  "M14 14C13 34 15 54 14 76", "M38 77C37 55 39 34 38 15C50 34 60 54 72 75C71 54 73 34 72 14", "M96 14C95 34 97 56 96 77M128 15C118 28 108 38 98 46C110 54 121 65 131 77",
  "M172 14C171 34 173 56 172 77M205 14C206 34 204 56 205 77M173 46C184 43 194 48 204 45", "M262 16C250 14 240 16 229 15C230 36 228 56 229 76C240 77 252 74 263 76M230 45C240 43 248 47 257 45", "M285 77C284 56 286 36 285 15C302 11 318 16 317 31C316 45 300 48 287 47C298 53 310 65 319 77", "M356 13C339 14 334 31 335 47C336 64 345 78 358 77C374 76 380 60 379 44C378 27 371 12 356 13",
];
/** 실제 잉크와 같은 굵기로 그어 쓴 이름. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 394 92" role="img" aria-label="INK HERO" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {LETTERS.map((d, i) => (
        <g key={i} transform={`rotate(${[-3, 2, -2, 2, -2, 3, -3][i]} ${[14, 55, 112, 188, 246, 302, 357][i]} 46)`}>
          <path d={d} stroke="#263553" strokeWidth="21" transform="translate(0 3)" />
          <path d={d} stroke="#FFF8E9" strokeWidth="17" />
          <path d={d} stroke={i < 3 ? "#2946E8" : "#FF8C92"} strokeWidth="13" pathLength={1} strokeDasharray="1 1" className="motion-safe:animate-[ink-write_.5s_ease-out_both]" style={{ animationDelay: `${i * 0.11}s` }} />
          <path d={d} stroke={i < 3 ? "#93A5FF" : "#FFD3D2"} strokeWidth="2.6" transform="translate(-2.2 -2.6)" pathLength={1} strokeDasharray="1 1" className="motion-safe:animate-[ink-write_.5s_ease-out_both]" style={{ animationDelay: `${i * 0.11 + 0.12}s` }} />
        </g>
      ))}
    </svg>
  );
}
/** 문덕의 초상. 꾸미기 화면과 결과에서 쓴다. */
export function Portrait({ skin, wear, mood = "smile", live, className }: { skin: string; wear: readonly string[]; mood?: keyof typeof FACES; live?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = wear.join();
  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const k = Math.min(2, devicePixelRatio);
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    canvas.width = w * k;
    canvas.height = h * k;
    let frame = 0;
    const draw = (now: number) => {
      const t = now / 1000;
      c.setTransform(k, 0, 0, k, 0, 0);
      c.clearRect(0, 0, w, h);
      const r = Math.min(w / 2.9, h / 3.1);
      drawOcto(c, { x: w / 2, y: h * 0.58, r, face: FACES[mood], lookX: live ? Math.sin(t * 0.9) * 0.6 : 0.15, lookY: 0.1, squash: live ? Math.sin(t * 2.6) * 0.03 : 0, lean: 0, gait: 0, phase: 0, float: 0, time: t, blink: live && t % 3.4 < 0.13 ? 1 : 0, sway: 0, skin: SKINS[skin] ?? SKINS.coral, wear: WEARS.filter((one) => key.split(",").includes(one.id)) });
      if (live) frame = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [skin, key, mood, live]);
  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
export function Slide({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block text-sm font-bold">
      <span className="flex justify-between">{label}<span className="tabular-nums">{Math.round(value * 100)}</span></span>
      <input type="range" min={0} max={1} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} className="block h-8 w-full accent-[#2946E8]" />
    </label>
  );
}
