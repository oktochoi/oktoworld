"use client";

import { Hand, Home, Maximize, Minimize, Pause, Play, RotateCcw, Settings2, Sparkles, Undo2, Wind, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SoundToggle } from "@/components/content/sound-toggle";
import { createSynth, type Synth } from "@/engines/audio/synth";
import type { Perk } from "@/engines/heist/endless";
import { E, SLOTS } from "@/engines/heist/state";
import { ABILITIES, type Ability } from "@/engines/heist/tuning";
import { cn } from "@/lib/utils";
import { IconButton, TextButton } from "../controls";
import { Menu, OptionsPanel, PerkPanel, PLATE, ResultPanel, TroublePanel, type Page } from "./panels";
import { DEFAULT, dareLink, empty, read, readDare, write, type Dare, type Saved, type Settings } from "./records";
import { LINES } from "./scene/thief";
import { createSession, type Hud, type Phase, type Result, type Run, type Session, type Trouble } from "./session";
import { EDGE } from "./timeline";

const calmNow = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
type Info = { id: string; name: string; goal: string; ability: Ability | null; slots: number; run: Run | null };
const save = (blob: Blob, name: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
const RING = 2 * Math.PI * 19;

export function TimeThief() {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const line = useRef<HTMLCanvasElement>(null);
  const session = useRef<Session | null>(null);
  const synth = useRef<Synth | null>(null);
  const hud = useRef<Record<string, HTMLElement | SVGElement | null>>({});
  const [phase, setPhase] = useState<Phase>("menu");
  const [page, setPage] = useState<Page>("home");
  const [settings, setSettings] = useState<Settings>(DEFAULT);
  const [saved, setSaved] = useState<Saved>(empty);
  const [info, setInfo] = useState<Info | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [perks, setPerks] = useState<{ list: Perk[]; run: Run } | null>(null);
  const [over, setOver] = useState<{ run: Run; record: boolean } | null>(null);
  const [recording, setRecording] = useState(false);
  const [options, setOptions] = useState(false);
  const [holding, setHolding] = useState(false);
  const [full, setFull] = useState(false);
  const [touch, setTouch] = useState(false);
  const [note, setNote] = useState("");
  const [intro, setIntro] = useState(0);
  const [dare, setDare] = useState<Dare | null>(null);
  const [failed, setFailed] = useState(false);
  const bind = (name: string) => (node: HTMLElement | SVGElement | null) => {
    hud.current[name] = node;
  };

  useEffect(() => {
    if (!canvas.current || !stage.current || !line.current) return;
    const voice = createSynth();
    const kept = read();
    const begin = { ...DEFAULT, ...kept.settings };
    voice.setVolume(begin.volume);
    voice.setMuted(begin.muted);
    setSettings(begin);
    setSaved(kept);
    setTouch(matchMedia("(pointer: coarse)").matches);
    setDare(readDare(location.search));
    setPhase("menu");
    setPage("home");
    setOptions(false);
    let made: Session;
    try {
      made = createSession(
        canvas.current,
        line.current,
        {
          onPhase: setPhase,
          onStage: (next) => {
            setInfo(next);
            setIntro(performance.now());
          },
          onTrouble: setTrouble,
          onResult: (r) => {
            setNote("");
            setResult(r);
          },
          onPerks: (list, run) => setPerks({ list, run }),
          onOver: (run, record) => setOver({ run, record }),
          onSaved: setSaved,
          onHud: (h) => paint(hud.current, h, session.current),
          onReplay: ({ recording: on, file }) => {
            setRecording(on);
            if (file) save(file, `time-thief.${file.type.includes("mp4") ? "mp4" : "webm"}`);
          },
        },
        voice,
      );
    } catch {
      setFailed(true);
      return;
    }
    made.apply(begin, calmNow());
    const fit = () => {
      const box = stage.current;
      if (box?.clientWidth) made.resize(box.clientWidth, box.clientHeight);
    };
    fit();
    made.begin();
    session.current = made;
    synth.current = voice;
    const sizes = new ResizeObserver(fit);
    sizes.observe(stage.current);
    const eye = new IntersectionObserver(([entry]) => !entry.isIntersecting && made.pause());
    eye.observe(canvas.current);
    const leave = () => made.pause();
    const hide = () => document.hidden && made.pause();
    window.addEventListener("blur", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      sizes.disconnect();
      eye.disconnect();
      window.removeEventListener("blur", leave);
      document.removeEventListener("visibilitychange", hide);
      made.dispose();
      session.current = null;
    };
  }, []);

  const change = (next: Partial<Settings>) => {
    const after = { ...settings, ...next };
    setSettings(after);
    write({ settings: after });
    synth.current?.setVolume(after.volume);
    synth.current?.setMuted(after.muted);
    session.current?.apply(after, calmNow());
  };
  // 시간줄이 판의 맨 아래에 있다. 놀기 시작할 때 판 전체가 화면에 들어오게 맞춘다.
  const focus = () => {
    root.current?.focus({ preventScroll: true });
    root.current?.scrollIntoView({ block: "nearest" });
  };
  const start = useCallback((id: string) => {
    setOptions(false);
    focus();
    session.current?.wake();
    session.current?.start(id);
  }, []);
  const night = (seed?: number) => {
    focus();
    session.current?.wake();
    session.current?.endless(seed);
  };
  const resume = useCallback(() => {
    setOptions(false);
    focus();
    session.current?.resume();
  }, []);
  const again = useCallback(() => {
    focus();
    session.current?.restart();
  }, []);
  const menu = useCallback(() => {
    setPage("home");
    session.current?.menu();
  }, []);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const at = session.current;
      const target = event.target as HTMLElement;
      if (!at || event.metaKey || event.ctrlKey || event.altKey) return;
      if (target !== document.body && !root.current?.contains(target)) return;
      if (target.matches("input, select, textarea")) return;
      if (event.code === "Escape") {
        if (options) setOptions(false);
        else if (phase === "pause") resume();
        else if (phase === "replay") at.endReplay();
        else if (phase === "menu") setPage("home");
        else at.pause();
        return;
      }
      if (options) return;
      if (phase === "play" || phase === "caught") {
        // 단추에 초점이 있을 때의 스페이스는 그 단추의 것이다.
        if (event.code === "Space" && target.closest("button")) return;
        if (phase === "caught" && event.code !== "KeyR") return;
        if (event.code === "Tab" && phase === "play" && !event.shiftKey && target === root.current) {
          event.preventDefault();
          line.current?.parentElement?.focus();
          return;
        }
        // 누르고 있는 글쇠가 되풀이해 오는 것은 버린다. 화면이 스크롤되는 것만 막는다.
        if (event.repeat) {
          event.preventDefault();
          return;
        }
        if (at.input.key(event.code, true)) event.preventDefault();
        return;
      }
      if (event.repeat || target.closest("button, a")) return;
      if (event.code !== "Enter" && event.code !== "Space") return;
      event.preventDefault();
      if (phase === "pause") resume();
      else if (phase === "menu" && page === "home") start(saved.last);
      else if (phase === "result" && result) {
        if (result.endless) at.perks();
        else if (result.next) at.start(result.next);
      } else if (phase === "replay") at.endReplay();
    };
    const up = (event: KeyboardEvent) => session.current?.input.key(event.code, false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [phase, options, page, saved.last, result, resume, start]);

  useEffect(() => {
    const onChange = () => {
      if (document.fullscreenEnabled) setFull(document.fullscreenElement === root.current);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFull = () => {
    if (!document.fullscreenEnabled) setFull(!full);
    else if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen().catch(() => setFull(true));
  };
  const share = async () => {
    const r = result;
    const run = session.current?.run;
    if (!r) return;
    const link = dareLink(`${location.origin}/games/time-thief`, run ? { seed: run.seed } : { stage: r.stage === "13" ? "12" : r.stage });
    const text = run ? `TIME THIEF 끝없는 밤 ${run.depth}번째 방문까지 다녀왔어요.` : `TIME THIEF ${r.stage}층 ${r.name}, ${r.time.toFixed(1)}초. 되감기 ${r.rewinds}번.`;
    try {
      if (navigator.share && touch) await navigator.share({ text, url: link });
      else {
        await navigator.clipboard.writeText(`${text}\n${link}`);
        setNote("주소를 복사했어요");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote("복사하지 못했어요. 다시 눌러 주세요");
    }
  };
  const picture = async () => {
    const blob = await session.current?.picture();
    if (blob) save(blob, "time-thief.png");
    else setNote("그림을 만들지 못했어요");
  };
  const portrait = useCallback((id: string) => session.current?.view.strip(id) ?? "", []);
  const video = () => {
    if (typeof MediaRecorder === "undefined" || !canvas.current?.captureStream) {
      setNote("이 브라우저는 영상 저장을 지원하지 않아 그림으로 저장했어요");
      void picture();
    } else session.current?.replay(true);
  };

  const live = phase === "play" || phase === "caught";
  const ability = info?.ability ?? null;
  return (
    <div
      ref={root}
      tabIndex={-1}
      role="application"
      aria-label="TIME THIEF 자정의 미술관"
      data-phase={failed ? "error" : phase}
      className={cn(
        "on-dark relative flex scroll-mb-3 scroll-mt-[68px] h-[min(820px,calc(100svh-88px))] min-h-[560px] select-none flex-col overflow-hidden rounded-panel bg-[#10182B] text-white outline-none [&:fullscreen]:h-full [&:fullscreen]:rounded-none",
        full && "fixed inset-0 z-50 !h-[100dvh] rounded-none",
      )}
    >
      <header className="relative z-20 flex items-center border-b border-[#F3C66A]/20 bg-[#10182B] pl-4 pr-1.5">
        <p className={cn("shrink-0 whitespace-nowrap text-[15px] font-black tracking-[0.02em]", info && live && "max-sm:hidden")}>TIME <span className="text-[#F3C66A]">THIEF</span></p>
        {info && live && <p className="min-w-0 truncate text-sm text-[#CADCFF] sm:ml-3 sm:border-l sm:border-white/20 sm:pl-3">{info.run ? `${info.name} · 태엽 ${info.run.springs}` : `${info.id} ${info.name}`}</p>}
        <div className="ml-auto flex items-center">
          {phase === "play" && (
            <>
              <IconButton label="처음부터" onClick={again}><RotateCcw aria-hidden="true" /></IconButton>
              <IconButton label="잠시 멈추기" onClick={() => session.current?.pause()}><Pause aria-hidden="true" /></IconButton>
            </>
          )}
          <SoundToggle muted={settings.muted} onChange={(muted) => change({ muted })} />
          <IconButton label="설정" aria-expanded={options} onClick={() => { session.current?.pause(); setOptions(!options); }}><Settings2 aria-hidden="true" /></IconButton>
          <IconButton label="전체 화면" active={full} onClick={toggleFull}>{full ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}</IconButton>
        </div>
      </header>

      <div ref={stage} className="relative min-h-0 flex-1">
        <canvas ref={canvas} aria-hidden="true" className={cn("absolute inset-0 size-full", live && "touch-none")} />
        <div ref={bind("alarm") as never} aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-0 shadow-[inset_0_0_110px_#FF5267]" />

        {/* 정보판. 숫자는 React를 거치지 않고 바로 고친다. */}
        <div className={cn("pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-2.5 sm:p-3.5", !live && "invisible")}>
          <div className="flex items-center gap-2.5 rounded-[16px] bg-[#10182B]/80 py-1.5 pl-1.5 pr-3">
            <svg viewBox="0 0 48 48" className="size-[52px]" role="img" aria-label="시간 에너지">
              <circle cx="24" cy="24" r="19" fill="#182745" stroke="#ffffff22" strokeWidth="5" />
              <circle ref={bind("energy") as never} cx="24" cy="24" r="19" fill="none" stroke="#61F5E3" strokeWidth="5" strokeLinecap="round" strokeDasharray={RING} transform="rotate(-90 24 24)" />
              <circle ref={bind("cost") as never} cx="24" cy="24" r="19" fill="none" stroke="#B79BFF" strokeWidth="5" strokeDasharray={`0 ${RING}`} transform="rotate(-90 24 24)" />
              <text ref={bind("left") as never} x="24" y="29" textAnchor="middle" fontSize="14" fontWeight="800" fill="#F5F0E6" className="tabular-nums" />
            </svg>
            <div className="text-[13px] leading-tight">
              <p className="flex items-center gap-1 text-[15px] font-bold tabular-nums"><Diamond /> <span ref={bind("gems")} /></p>
              <p className="mt-1.5 flex gap-1" aria-label="분신">
                {Array.from({ length: SLOTS }, (_, i) => (
                  <span key={i} ref={bind(`slot${i}`)} hidden={i >= (info?.slots ?? 1)} className="relative h-4 w-7 overflow-hidden rounded-[5px] border border-white/30">
                    <span ref={bind(`fill${i}`)} className="absolute inset-0 origin-left scale-x-0" />
                  </span>
                ))}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p ref={bind("time")} className="inline-block rounded-[10px] bg-[#10182B]/80 px-2.5 py-1 text-lg font-black tabular-nums" />
            {ability && (
              <p ref={bind("ability")} className="relative mt-1.5 flex items-center justify-end gap-1.5 overflow-hidden rounded-[10px] bg-[#10182B]/80 px-2.5 py-1.5 text-[13px] font-bold max-sm:hidden">
                <span ref={bind("abilityBar")} className="absolute inset-0 origin-left scale-x-0 bg-[#61F5E3]/30" />
                <kbd className="relative rounded bg-white/15 px-1.5 font-sans">Q</kbd><span className="relative">{ABILITIES[ability].name}</span>
              </p>
            )}
          </div>
        </div>
        {phase === "play" && info && (
          <div key={intro} className="pointer-events-none absolute inset-x-0 bottom-[9%] mx-auto w-fit max-w-[92%] px-10 py-5 max-sm:bottom-[36%] text-center opacity-0 [background:radial-gradient(closest-side,#0B1226e6,#0B122600)] motion-safe:animate-[thief-intro_4.8s_ease-out] motion-reduce:animate-[thief-intro_4.8s_linear]">
            <p className="text-[clamp(26px,4.6vw,46px)] font-black leading-tight tracking-[-0.03em] text-[#F5F0E6] [text-shadow:0_2px_18px_#0B1226]">{info.name}</p>
            <p className="mt-1 text-base font-medium text-[#FFE3A8] [text-shadow:0_1px_8px_#0B1226]">{touch ? info.goal.replace("R을", "되감기 단추를") : info.goal}</p>
          </div>
        )}
        <p ref={bind("hint")} hidden className="pointer-events-none absolute left-0 top-0 whitespace-nowrap rounded-lg bg-[#10182B]/90 px-2 py-1 text-[13px] font-bold will-change-transform max-sm:hidden"><kbd className="mr-1.5 rounded bg-[#F3C66A] px-1.5 font-sans text-[#1A1530]">E</kbd>만지기</p>
        <p ref={bind("ago")} hidden className="pointer-events-none absolute left-1/2 top-[14%] -translate-x-1/2 text-[clamp(34px,6vw,60px)] font-black tabular-nums text-[#D8FFFA] [text-shadow:0_0_26px_#61F5E3,0_2px_0_#10182B]" />

        {phase === "menu" && !failed && <Menu saved={saved} page={page} setPage={setPage} onStart={start} onEndless={() => night()} dare={dare} onDare={(d) => (d.stage ? start(d.stage) : night(d.seed))} onOptions={() => setOptions(true)} portrait={portrait} />}
        {phase === "caught" && trouble && <TroublePanel trouble={trouble} run={info?.run ?? null} holding={holding} onUndo={() => { focus(); session.current?.undo(); }} onCheck={() => { focus(); session.current?.checkpoint(); }} onRestart={again} onMenu={menu} />}
        {phase === "result" && result && (
          <ResultPanel r={result} run={session.current?.run ?? null} recording={recording} note={note} onNext={(id) => { focus(); session.current?.start(id); }} onPerks={() => session.current?.perks()} onAgain={again} onReplay={() => session.current?.replay(false)} onVideo={video} onImage={() => void picture()} onShare={() => void share()} onMenu={menu} />
        )}
        {phase === "replay" && (
          <>
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[7%] bg-black" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[7%] bg-black" />
            <div className="absolute inset-x-0 bottom-[9%] flex items-center justify-between px-4">
              <p className="text-[15px] font-bold [text-shadow:0_1px_8px_#000]">{recording ? "영상을 만들고 있어요" : "완벽한 범죄"}</p>
              <TextButton onClick={() => session.current?.endReplay()}><X aria-hidden="true" /> 그만 보기</TextButton>
            </div>
          </>
        )}
        {phase === "loading" && <p role="status" className="absolute inset-0 z-10 flex items-center justify-center gap-2 bg-[#0B1226]/80 text-lg font-bold"><Sparkles className="size-5 text-[#F3C66A] motion-safe:animate-spin" aria-hidden="true" /> 풀 수 있는 전시실을 찾고 있어요</p>}
        {phase === "perk" && perks && <PerkPanel {...perks} onTake={(id) => { focus(); session.current?.take(id); }} />}
        {phase === "over" && over && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0B1226]/70 p-4">
            <div role="status" className={cn("w-full max-w-[340px] rounded-panel p-5 text-center", PLATE)}>
              <p className="text-2xl font-black">태엽이 다 풀렸어요</p>
              <p className="mt-2 text-[15px] text-[#CADCFF]">{over.run.depth - 1}번의 방문을 마치고 보석 {over.run.gems}개를 챙겼어요{over.record && <b className="block text-[#F3C66A]">가장 멀리 간 밤이에요</b>}</p>
              <div className="mt-4 grid gap-2">
                <TextButton primary className="!bg-[#F3C66A] !text-[#1A1530]" onClick={() => { focus(); session.current?.endless(); }}><RotateCcw aria-hidden="true" /> 새로운 밤</TextButton>
                <TextButton onClick={menu}><Home aria-hidden="true" /> 미술관 입구로</TextButton>
              </div>
            </div>
          </div>
        )}
        {phase === "pause" && !options && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#0B1226]/75 p-4">
            <p role="status" className="mb-2 text-3xl font-black">잠시 멈춤</p>
            <TextButton primary className="min-w-52 !bg-[#F3C66A] !text-[#1A1530]" onClick={resume}><Play aria-hidden="true" /> 이어서 하기</TextButton>
            <TextButton className="min-w-52" onClick={again}><RotateCcw aria-hidden="true" /> 처음부터{info?.run && ` (태엽 ${info.run.springs})`}</TextButton>
            <TextButton className="min-w-52" onClick={menu}><Home aria-hidden="true" /> 그만하기</TextButton>
          </div>
        )}
        {options && <OptionsPanel touch={touch} settings={settings} change={change} onClose={() => setOptions(false)} />}
        {failed && (
          <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <p className="text-xl font-bold">3D 화면을 열지 못했어요</p>
            <p className="mt-2 text-[15px] text-[#CADCFF]">브라우저의 하드웨어 가속(WebGL)을 켠 뒤 새로고침해 주세요</p>
          </div>
        )}
        {touch && phase === "play" && <TouchPad session={session} ability={ability} bind={bind} />}
      </div>

      <div className={cn("relative z-20 h-[52px] border-t border-[#F3C66A]/20 bg-[#10182B]", !live && "hidden")}>
        <Scrub line={line} session={session} onHold={setHolding} />
      </div>
    </div>
  );
}
const Diamond = () => (
  <svg viewBox="0 0 24 24" className="size-4" aria-label="보석" role="img"><path fill="#FF8FB8" d="M6 3h12l4 6-10 12L2 9z" /><path fill="#ffffff80" d="M6 3h12l-3 6H9z" /></svg>
);

/** 아래 시간줄. 끌면 그때의 미술관이 보이고, 놓으면 그때로 돌아간다. */
function Scrub({ line, session, onHold }: { line: React.RefObject<HTMLCanvasElement | null>; session: React.RefObject<Session | null>; onHold: (on: boolean) => void }) {
  const at = useRef(0);
  const ratio = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const s = session.current?.sim;
    if (!s) return 0;
    const steps = ((r.right - EDGE - e.clientX) / (r.width - EDGE * 2)) * s.kit.rewind;
    return steps / Math.max(1, s.reach());
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="되감을 때 고르기"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      aria-valuetext="왼쪽 화살표로 과거를 고르고 Enter로 돌아가요"
      className="block size-full cursor-ew-resize touch-none outline-offset-[-3px]"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        onHold(true);
        session.current?.scrub(ratio(e), false);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && session.current?.scrub(ratio(e), false)}
      onPointerUp={(e) => {
        onHold(false);
        session.current?.scrub(ratio(e), true);
      }}
      onPointerCancel={() => {
        onHold(false);
        session.current?.scrub(0, true);
      }}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Enter") return;
        e.preventDefault();
        e.stopPropagation();
        at.current = e.key === "Enter" ? at.current : Math.max(0, Math.min(1, at.current + (e.key === "ArrowLeft" ? 0.05 : -0.05)));
        session.current?.scrub(at.current, e.key === "Enter");
        onHold(e.key !== "Enter" && at.current > 0);
        if (e.key === "Enter") at.current = 0;
      }}
    >
      <canvas ref={line} aria-hidden="true" className="pointer-events-none size-full" />
    </div>
  );
}

function TouchPad({ session, ability, bind }: { session: React.RefObject<Session | null>; ability: Ability | null; bind: (n: string) => (node: HTMLElement | null) => void }) {
  const knob = useRef<HTMLSpanElement>(null);
  const home = useRef<{ x: number; y: number } | null>(null);
  const move = (e: React.PointerEvent) => {
    if (!home.current) return;
    let [dx, dy] = [(e.clientX - home.current.x) / 48, (e.clientY - home.current.y) / 48];
    const l = Math.hypot(dx, dy);
    if (l > 1) [dx, dy] = [dx / l, dy / l];
    session.current?.input.setStick(dx, dy);
    if (knob.current) knob.current.style.transform = `translate(${dx * 38}px, ${dy * 38}px)`;
  };
  const end = () => {
    home.current = null;
    session.current?.input.setStick(0, 0);
    if (knob.current) knob.current.style.transform = "";
  };
  useEffect(() => () => session.current?.input.clear(), [session]);
  const round = "pointer-events-auto flex touch-none items-center justify-center rounded-full border border-[#F3C66A]/50 bg-[#10182B]/75 active:bg-[#F3C66A] active:text-[#1A1530] [&>svg]:size-6";
  const tap = (kind: "dash" | "act" | "power") => (e: React.PointerEvent) => {
    e.preventDefault();
    session.current?.input.tap(kind);
  };
  return (
    <div className="pointer-events-none absolute inset-0 z-[5]">
      <div
        aria-label="걷기"
        className="pointer-events-auto absolute bottom-0 left-0 h-[58%] w-1/2 touch-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const r = e.currentTarget.querySelector("[data-base]")!.getBoundingClientRect();
          home.current = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
          move(e);
        }}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <span data-base className="absolute bottom-4 left-4 flex size-[112px] items-center justify-center rounded-full border border-white/25 bg-[#10182B]/50">
          <span ref={knob} className="size-12 rounded-full bg-[#F3C66A]/90" />
        </span>
      </div>
      <button type="button" aria-label="누르는 동안 되감기" className={cn(round, "absolute bottom-4 right-3 size-[78px] !border-[#61F5E3] text-[#61F5E3] active:!bg-[#61F5E3]")} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); session.current?.input.setBack(true); }} onPointerUp={() => session.current?.input.setBack(false)} onPointerCancel={() => session.current?.input.setBack(false)} onContextMenu={(e) => e.preventDefault()}><Undo2 aria-hidden="true" className="!size-8" /></button>
      <button type="button" aria-label="대시" className={cn(round, "absolute bottom-[86px] right-[86px] size-14")} onPointerDown={tap("dash")}><Wind aria-hidden="true" /></button>
      <button type="button" aria-label="만지기" ref={bind("touchAct")} className={cn(round, "absolute bottom-3 right-[96px] size-14 opacity-50 data-[on=true]:!border-[#F3C66A] data-[on=true]:!bg-[#F3C66A] data-[on=true]:text-[#1A1530] data-[on=true]:opacity-100")} onPointerDown={tap("act")}><Hand aria-hidden="true" /></button>
      {ability && <button type="button" aria-label={ABILITIES[ability].name} className={cn(round, "absolute bottom-[104px] right-3 size-14")} onPointerDown={tap("power")}><Sparkles aria-hidden="true" /></button>}
    </div>
  );
}

type Nodes = Record<string, HTMLElement | SVGElement | null>;
/** 매 화면 부른다. 바뀐 글자만 고쳐 쓴다. */
function paint(n: Nodes, { sim, back, reach, hint, heat }: Hud, session: Session | null) {
  const text = (k: string, v: string) => {
    const node = n[k];
    if (node && node.textContent !== v) node.textContent = v;
  };
  const real = session?.sim ?? sim;
  const max = Math.max(real.plan.level.energy, real.ledger.energy);
  const left = real.ledger.energy - back / 60;
  text("left", left.toFixed(left < 9.95 ? 1 : 0));
  n.energy?.setAttribute("stroke-dasharray", `${(RING * left) / max} ${RING}`);
  n.energy?.setAttribute("stroke", left < 1 ? "#FF5267" : "#61F5E3");
  n.cost?.setAttribute("stroke-dasharray", `${(RING * back) / 60 / max} ${RING}`);
  n.cost?.setAttribute("transform", `rotate(${-90 + (360 * left) / max} 24 24)`);
  text("gems", real.plan.gems ? `${sim.s[14]}/${real.plan.gems}` : `핵 ${sim.s[28]}/3`);
  text("time", (sim.tick / 60).toFixed(1));
  for (let i = 0; i < SLOTS; i++) {
    const fill = n[`fill${i}`] as HTMLElement | null;
    if (!fill) continue;
    const id = real.cast[i];
    const tape = id ? real.tapes.get(id) : undefined;
    const k = tape ? Math.max(0, Math.min(1, 1 - (sim.tick - tape.start) / tape.length)) : 0;
    fill.style.transform = `scaleX(${k.toFixed(3)})`;
    fill.style.background = tape ? LINES[id % 3] : "";
    fill.style.opacity = tape && sim.tick >= tape.start && !sim.echo(i, E.live) ? "0.35" : "1";
  }
  const ago = n.ago as HTMLElement | null;
  if (ago) {
    ago.hidden = back < 1;
    if (back) text("ago", `−${(back / 60).toFixed(1)}초${back >= reach ? " 끝" : ""}`);
  }
  const tag = n.hint as HTMLElement | null;
  if (tag && session) {
    tag.hidden = hint < 0;
    if (hint >= 0) {
      const [x, y] = session.view.project(sim.dev(hint, 2), sim.dev(hint, 3), 1.1);
      tag.style.transform = `translate(calc(${x.toFixed(1)}px - 50%), ${(y - 26).toFixed(1)}px)`;
    }
  }
  const act = n.touchAct as HTMLElement | null;
  if (act) act.dataset.on = String(hint >= 0);
  const alarm = n.alarm as HTMLElement | null;
  if (alarm) alarm.style.opacity = String(heat * 0.55);
  const a = session?.abilityLeft();
  const bar = n.abilityBar as HTMLElement | null;
  if (a && bar) {
    bar.style.transform = `scaleX(${a.ratio.toFixed(3)})`;
    (n.ability as HTMLElement).style.opacity = a.can || a.ratio ? "1" : "0.45";
  }
}
