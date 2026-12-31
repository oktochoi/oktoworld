"use client";

import { ArrowLeft, Maximize, Minimize } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { noteRecent } from "@/lib/recent";
import { IconButton } from "./controls";

interface Shell {
  /** 화면을 꽉 채우고 있다. */
  immersed: boolean;
  enter: () => void;
  leave: () => void;
  /** 나갈 때 게임을 멈추는 일을 맡긴다. */
  onLeave: RefObject<(() => void) | null>;
}
const OPEN = "okto:open-stage";
const Context = createContext<Shell | null>(null);

/**
 * 모든 체험을 감싸는 틀. 생김새는 건드리지 않고 화면의 크기와 나가는 길만 맡는다.
 * 놀이를 시작하면 사이트의 헤더와 설명을 덮고 화면을 꽉 채운다. 주소는 그대로다.
 */
export function GameShell({ id, children }: { /** 콘텐츠 키. 실제로 시작한 것만 최근 목록에 남긴다. */ id?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [immersed, setImmersed] = useState(false);
  const onLeave = useRef<(() => void) | null>(null);
  const enter = useCallback(() => setImmersed(true), []);
  const leave = useCallback(() => {
    onLeave.current?.();
    if (document.fullscreenElement) void document.exitFullscreen();
    setImmersed(false);
  }, []);

  useEffect(() => {
    if (immersed && id) noteRecent(id);
  }, [immersed, id]);
  // 설명 옆의 단추가 부른다.
  useEffect(() => {
    window.addEventListener(OPEN, enter);
    return () => window.removeEventListener(OPEN, enter);
  }, [enter]);

  useEffect(() => {
    const node = box.current;
    if (!immersed || !node) return;
    const page = document.documentElement;
    page.dataset.immersed = "";
    // 가려진 헤더와 글에는 키보드와 화면 낭독기가 들어가지 않게 한다.
    const hidden: Element[] = [];
    for (let at: Element = node; at !== document.body && at.parentElement; at = at.parentElement)
      for (const other of at.parentElement.children)
        if (other !== at && !other.hasAttribute("inert") && !["SCRIPT", "STYLE", "LINK", "TEMPLATE"].includes(other.tagName)) {
          other.setAttribute("inert", "");
          hidden.push(other);
        }
    return () => {
      delete page.dataset.immersed;
      hidden.forEach((other) => other.removeAttribute("inert"));
      node.scrollIntoView({ block: "nearest" });
    };
  }, [immersed]);

  const value = useMemo(() => ({ immersed, enter, leave, onLeave }), [immersed, enter, leave]);
  return (
    <Context.Provider value={value}>
      <div ref={box} data-immersed={immersed || undefined} className="game-shell">
        {children}
      </div>
    </Context.Provider>
  );
}

/** 가로로 누인 휴대폰에서는 게임판이 첫 화면 아래로 밀린다. 그때만 제목 옆에 보여 바로 연다. */
export function OpenStage() {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN))} className="hidden min-h-11 shrink-0 items-center gap-1.5 rounded-control bg-ink px-4 text-[15px] font-bold text-white [@media(max-height:480px)]:inline-flex [&_svg]:size-4">
      <Maximize aria-hidden="true" /> 화면에 열기
    </button>
  );
}

/** playing이 참이 되는 순간 화면을 채운다. 나가기를 누르면 pause로 멈춘다. */
export function useImmersion(playing: boolean, pause?: () => void) {
  const shell = useContext(Context);
  const enter = shell?.enter;
  const onLeave = shell?.onLeave;
  useEffect(() => {
    if (playing) enter?.();
  }, [playing, enter]);
  useEffect(() => {
    if (!onLeave || !pause) return;
    onLeave.current = pause;
    return () => {
      if (onLeave.current === pause) onLeave.current = null;
    };
  }, [onLeave, pause]);
}

/** 게임 화면의 크기. 전체 화면은 사용자가 단추를 누를 때만 쓴다. */
export function useStage(root: RefObject<HTMLElement | null>) {
  const shell = useContext(Context);
  const [full, setFull] = useState(false);
  const enter = shell?.enter;
  useEffect(() => {
    const change = () => setFull(!!root.current && document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, [root]);
  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    // 아이폰처럼 전체 화면이 없는 곳에서는 창을 채우는 것까지만 한다.
    else if (document.fullscreenEnabled) void root.current?.requestFullscreen().catch(() => enter?.());
    else if (shell?.immersed) shell.leave();
    else enter?.();
  }, [root, enter, shell]);
  return { full: full || (!!shell?.immersed && typeof document !== "undefined" && !document.fullscreenEnabled), immersed: !!shell?.immersed, toggleFull, enter: enter ?? (() => {}), leave: shell?.leave ?? (() => {}) };
}

/** 화면을 채운 동안에만 보이는 나가기. 게임의 머리 줄 맨 앞에 둔다. */
export function LeaveButton({ className }: { className?: string }) {
  const shell = useContext(Context);
  if (!shell?.immersed) return null;
  return (
    <IconButton label="게임 화면 나가기" onClick={shell.leave} className={className}>
      <ArrowLeft aria-hidden="true" />
    </IconButton>
  );
}

export function FullButton({ stage, className }: { stage: ReturnType<typeof useStage>; className?: string }) {
  return (
    <IconButton label="전체 화면" active={stage.full} onClick={stage.toggleFull} className={cn(className)}>
      {stage.full ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
    </IconButton>
  );
}
