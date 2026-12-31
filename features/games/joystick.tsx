"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** 가운데 손잡이가 움직일 수 있는 거리. */
export const REACH = 42;
const TICKS = ["left-1/2 top-1.5 -translate-x-1/2", "right-1.5 top-1/2 -translate-y-1/2 rotate-90", "bottom-1.5 left-1/2 -translate-x-1/2 rotate-180", "left-1.5 top-1/2 -translate-y-1/2 -rotate-90"];

/** 조이스틱의 생김새. 움직임은 쓰는 쪽에서 knob에 넣는다. */
export function StickFace({ knob, base, tint = "#FFFFFF", className }: { knob: React.Ref<HTMLSpanElement>; base?: React.Ref<HTMLSpanElement>; tint?: string; className?: string }) {
  return (
    <span ref={base} data-base aria-hidden="true" className={cn("relative flex size-[124px] items-center justify-center rounded-full border-2 border-white/45 bg-[#0B1020]/45", className)}>
      {TICKS.map((at) => (
        <svg key={at} viewBox="0 0 12 8" className={cn("absolute w-3 fill-white/65", at)}>
          <path d="M6 0l6 8H0z" />
        </svg>
      ))}
      <span ref={knob} className="size-[54px] rounded-full border-2 border-[#0B1020]/50 will-change-transform" style={{ background: tint }} />
    </span>
  );
}

/**
 * 자판의 WASD를 대신하는 조이스틱. 늘 같은 자리에 보인다.
 * 오른쪽과 아래가 +이고 가장 멀리 밀면 1이다. 손을 떼거나 화면을 떠나면 0을 보낸다.
 */
export function Joystick({ onMove, side = "left", tint, className }: { onMove: (x: number, y: number) => void; side?: "left" | "right"; tint?: string; className?: string }) {
  const knob = useRef<HTMLSpanElement>(null);
  const base = useRef<HTMLSpanElement>(null);
  const finger = useRef<number | null>(null);
  const send = useRef(onMove);
  useEffect(() => {
    send.current = onMove;
  });
  const put = (x: number, y: number) => {
    if (knob.current) knob.current.style.transform = x || y ? `translate(${x * REACH}px, ${y * REACH}px)` : "";
    send.current(x, y);
  };
  const aim = (event: React.PointerEvent) => {
    if (finger.current !== event.pointerId || !base.current) return;
    const box = base.current.getBoundingClientRect();
    const x = (event.clientX - box.x - box.width / 2) / REACH;
    const y = (event.clientY - box.y - box.height / 2) / REACH;
    const far = Math.max(1, Math.hypot(x, y));
    put(x / far, y / far);
  };
  const end = (event: React.PointerEvent) => {
    if (finger.current !== event.pointerId) return;
    finger.current = null;
    put(0, 0);
  };
  useEffect(() => {
    const drop = () => {
      finger.current = null;
      put(0, 0);
    };
    window.addEventListener("blur", drop);
    return () => {
      window.removeEventListener("blur", drop);
      if (finger.current !== null) send.current(0, 0);
      finger.current = null;
    };
  }, []);
  return (
    <div
      role="group"
      aria-label="이동 조이스틱"
      // 둘레까지 넉넉히 받는다. 엄지가 조금 빗나가도 잡힌다.
      className={cn("absolute bottom-0 z-[6] touch-none select-none p-4", side === "left" ? "left-0 pr-8" : "right-0 pl-8", className)}
      onPointerDown={(event) => {
        if (finger.current !== null) return;
        event.preventDefault();
        event.stopPropagation();
        finger.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        aim(event);
      }}
      onPointerMove={aim}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onContextMenu={(event) => event.preventDefault()}
    >
      <StickFace knob={knob} base={base} tint={tint} />
    </div>
  );
}
