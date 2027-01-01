"use client";

import {
  FolderOpen,
  Globe2,
  Grid3x3,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scan,
  Settings,
  SlidersHorizontal,
  Spline,
  Trophy,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SoundToggle } from "@/components/content/sound-toggle";
import { orbit } from "@/engines/audio/songs";
import type { Synth } from "@/engines/audio/synth";
import { createVoice, useMusic } from "@/features/games/voice";
import type { BodyKind } from "@/engines/gravity/world";
import { keep, readKept } from "@/features/games/keep";
import { FullButton, LeaveButton, useImmersion, useStage } from "@/features/games/shell";
import { cn } from "@/lib/utils";
import { playEnd, playStart } from "@/lib/track";
import { KIND_INFO, kindInfo } from "./bodies";
import { CHALLENGES, findChallenge } from "./challenges";
import { IconButton, PANEL, TextButton } from "./controls";
import { number, years } from "./format";
import { addSave, readLevels, saveLevel } from "./library";
import {
  ChallengesPanel,
  CreatePanel,
  InfoPanel,
  NumbersPanel,
  Palette,
  SavesPanel,
  SettingsPanel,
  WorldsPanel,
} from "./panels";
import type { Quality } from "./scene";
import { SPEEDS, freshDraft, type Details, type Draft, type GravitySession, type Snapshot } from "./session";
import { download, fileName, screenshot, shareCard, shareFile, thumbnail } from "./share";
import { createGravitySound } from "./sound";
import { decodeShared, type Universe } from "./universe-file";

type Open = "worlds" | "challenges" | "saves" | "settings" | null;
const HINT_KEY = "okto-gravity-seen";

function pickQuality(): Quality {
  const touch = matchMedia("(pointer: coarse)").matches;
  return touch || (navigator.hardwareConcurrency ?? 8) <= 4 ? 1 : 2;
}

export function Gravity() {
  const [session, setSession] = useState<GravitySession | null>(null);
  const [view, setView] = useState<Snapshot | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState<Open>(null);
  const [draft, setDraft] = useState<Draft>(() => freshDraft("earth"));
  const [details, setDetails] = useState<Details | null>(null);
  const [portraits, setPortraits] = useState<Partial<Record<BodyKind, string>>>({});
  const [preview, setPreview] = useState<string>();
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [message, setMessage] = useState("");
  const [hint, setHint] = useState(false);
  const [tuning, setTuning] = useState(false);
  const [quality, setQuality] = useState<"auto" | "0" | "1" | "2">("auto");
  const [numbers, setNumbers] = useState(false);
  const [muted, setMuted] = useState(false);
  /** 시작 화면. 뒤에서는 우주가 이미 움직인다. */
  const [intro, setIntro] = useState(true);
  const [begun, setBegun] = useState(false);
  const [voice, setVoice] = useState<Synth | null>(null);
  const [shared, setShared] = useState("");

  const stageRef = useRef<HTMLDivElement>(null);
  const frame = useStage(stageRef);
  const showIntro = useCallback(() => setIntro(true), []);
  useImmersion(!intro, showIntro);
  const hostRef = useRef<HTMLDivElement>(null);
  const reticleRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const ghostSpeedRef = useRef<HTMLSpanElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const paceRef = useRef<HTMLSpanElement>(null);
  const synthRef = useRef<Synth | null>(null);
  const sessionRef = useRef<GravitySession | null>(null);
  const messageTimer = useRef(0);
  const active = useRef(false);

  const say = useCallback((text: string) => {
    setMessage(text);
    clearTimeout(messageTimer.current);
    messageTimer.current = window.setTimeout(() => setMessage(""), 4200);
  }, []);

  // 3D 엔진은 이 페이지가 열린 뒤에 내려받는다. 떠나면 모두 놓아준다.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let gone = false;
    let made: GravitySession | null = null;
    const cleanups: (() => void)[] = [];
    const synth = createVoice();
    synth.setVolume(0.7);
    synthRef.current = synth;
    setVoice(synth);

    void (async () => {
      try {
        const { createSession } = await import("./session");
        if (gone) return;
        const canvas = document.createElement("canvas");
        canvas.className = "block size-full touch-none select-none outline-none";
        canvas.setAttribute("aria-hidden", "true");
        host.append(canvas);
        cleanups.push(() => canvas.remove());
        const coarse = matchMedia("(pointer: coarse)").matches;
        made = createSession(
          canvas,
          {
            onChange: setView,
            onHud: ({ count, time, pace }) => {
              if (countRef.current) countRef.current.textContent = count.toLocaleString("ko-KR");
              if (timeRef.current) timeRef.current.textContent = years(time);
              if (paceRef.current) paceRef.current.hidden = pace > 0.9;
            },
            onReticle: (at) => {
              const element = reticleRef.current;
              if (!element) return;
              element.hidden = !at;
              if (!at) return;
              const size = Math.max(26, at.radius * 2 + 14);
              element.style.transform = `translate(${at.x - size / 2}px, ${at.y - size / 2}px)`;
              element.style.width = element.style.height = `${size}px`;
            },
            onGhost: (at) => {
              const element = ghostRef.current;
              if (!element) return;
              element.hidden = !at;
              if (!at) return;
              const size = Math.max(6, at.radius * 2);
              element.style.transform = `translate(${at.x - size / 2}px, ${at.y - size / 2}px)`;
              element.style.width = element.style.height = `${size}px`;
              if (ghostSpeedRef.current) {
                ghostSpeedRef.current.textContent = at.speed === null ? "" : `속력 ${number(at.speed, 2)}`;
              }
            },
            onMessage: say,
            onMerge: (merge) => {
              if (merge.became === "dwarf") say("가스 거인이 충분히 무거워져 별이 됐어요!");
              if (merge.became === "blackhole") say("중성자별이 스스로를 버티지 못하고 블랙홀이 됐어요!");
            },
          },
          createGravitySound(synth),
          {
            quality: pickQuality(),
            autoQuality: true,
            reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
            maxBodies: coarse ? 500 : 1000,
          },
        );
        const current = made;
        sessionRef.current = current;
        current.resize(host.clientWidth, host.clientHeight);

        const shared = /^#u=([\w-]+)/.exec(location.hash);
        const result = shared && decodeShared(shared[1]);
        current.openPreset("solar");
        if (result?.ok) {
          current.openUniverse(result.universe);
          setShared(result.universe.name);
        } else if (result) say(result.reason);
        current.start();
        setSession(current);
        setLevels(readLevels());
        setMuted(readKept("gravity", { muted: false }).muted);
        try {
          setHint(!localStorage.getItem(HINT_KEY));
        } catch {
          setHint(true);
        }

        const resize = new ResizeObserver(([entry]) => {
          const { width, height } = entry.contentRect;
          if (width && height) current.resize(width, height);
        });
        resize.observe(host);
        const seen = new IntersectionObserver(([entry]) => current.setVisible(entry.isIntersecting));
        seen.observe(host);
        cleanups.push(() => resize.disconnect(), () => seen.disconnect());

        // 고르는 단추의 그림을 한 프레임에 하나씩 그려 화면이 멈칫하지 않게 한다.
        const queue = KIND_INFO.map(({ kind }) => kind);
        let timer = 0;
        const draw = () => {
          const kind = queue.shift();
          if (!kind || gone) return;
          const url = current.portrait(kind);
          setPortraits((previous) => ({ ...previous, [kind]: url }));
          timer = window.setTimeout(draw, 40);
        };
        timer = window.setTimeout(draw, 300);
        cleanups.push(() => clearTimeout(timer));
      } catch {
        if (!gone) setFailed(true);
      }
    })();

    return () => {
      gone = true;
      cleanups.forEach((clean) => clean());
      made?.dispose();
      sessionRef.current = null;
      synth.dispose();
      setVoice(null);
      setSession(null);
      setView(null);
      // 돌아오면 새로 시작한 화면이다. 이어서 할 것이 없다.
      setBegun(false);
      setShared("");
      setIntro(true);
      setPortraits({});
    };
  }, [attempt, say]);

  useEffect(() => synthRef.current?.setMuted(muted), [muted]);

  const tool = view?.tool ?? null;
  const challenge = view?.challenge ?? null;
  const setMusic = useMusic(voice, orbit, { on: !muted, heat: challenge ? 2 : intro ? 0 : 1 });
  const result = challenge?.progress.result;

  // 만드는 값은 세션이 원본이다. 종류가 바뀌면 그 종류의 기본값을 다시 읽는다.
  useEffect(() => {
    if (session) setDraft(session.draft);
  }, [session, tool, challenge?.id, challenge?.level]);

  const changeDraft = (change: Partial<Draft>) => {
    session?.setDraft(change);
    setDraft((previous) => ({ ...previous, ...change }));
  };

  // 색을 바꾸면 미리보기도 같은 셰이더로 다시 그린다.
  const { hue } = draft;
  useEffect(() => {
    if (!session || !tool) return;
    const timer = setTimeout(() => setPreview(session.portrait(tool, hue)), 120);
    return () => clearTimeout(timer);
  }, [session, tool, hue]);

  const selected = view?.selected ?? 0;
  useEffect(() => {
    if (!session || !selected) {
      setDetails(null);
      return;
    }
    const read = () => setDetails(session.details());
    read();
    const timer = setInterval(read, 200);
    return () => clearInterval(timer);
  }, [session, selected]);

  const mission = challenge?.id;
  const missionLevel = challenge?.level;
  useEffect(() => {
    if (!mission) return;
    if (!result) playStart({ mode: mission, stage: missionLevel });
    else playEnd(result === "won" ? "complete" : "fail", { failPoint: result });
  }, [mission, missionLevel, result]);
  useEffect(() => {
    if (challenge && result === "won") setLevels(saveLevel(challenge.id, challenge.level));
    // 같은 결과를 두 번 저장해도 값은 같다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  // 첫 천체를 만들고 나면 안내를 지운다.
  const canUndo = view?.canUndo ?? false;
  useEffect(() => {
    if (!hint || !canUndo) return;
    setHint(false);
    try {
      localStorage.setItem(HINT_KEY, "1");
    } catch {
      // 다음에 한 번 더 보일 뿐이다.
    }
  }, [hint, canUndo]);

  // 휠은 우주를 한 번 만진 뒤에만 확대에 쓴다. 그 전에는 페이지를 내린다.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !session) return;
    const onWheel = (event: WheelEvent) => {
      if (!active.current && !event.ctrlKey && !frame.immersed) return;
      event.preventDefault();
      session.wheel(event);
    };
    const onOutside = (event: PointerEvent) => {
      active.current = stageRef.current?.contains(event.target as Node) ?? false;
    };
    host.addEventListener("wheel", onWheel, { passive: false });
    document.addEventListener("pointerdown", onOutside);
    return () => {
      host.removeEventListener("wheel", onWheel);
      document.removeEventListener("pointerdown", onOutside);
    };
  }, [session, frame.immersed]);


  const setSpeed = (step: number) => {
    if (!session || !view) return;
    const next = SPEEDS[SPEEDS.indexOf(view.speed) + step];
    if (next) session.setSpeed(next);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!session || !view || intro) return;
    const target = event.target as HTMLElement;
    const typing = target.closest("input, select, textarea") !== null;
    if (event.key === "Escape") {
      if (open) setOpen(null);
      else session.cancel();
      return;
    }
    if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === " " && target.closest("button")) return;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const number = Number(event.key);
    if (event.key === " ") session.setPaused(!view.paused);
    else if (event.key === "Delete" || event.key === "Backspace") session.remove(view.selected);
    else if (event.key in moves) session.pan(...moves[event.key]);
    else if (event.key === "+" || event.key === "=") session.zoom(0.8);
    else if (event.key === "-") session.zoom(1.25);
    else if (event.key.toLowerCase() === "f") session.follow(!view.following);
    else if (number >= 1 && number <= KIND_INFO.length) session.setTool(KIND_INFO[number - 1].kind);
    else return;
    event.preventDefault();
  };

  const randomDraft = () => {
    if (!tool) return;
    const [low, high] = kindInfo(tool).massRange;
    changeDraft({
      mass: low * (high / low) ** Math.random(),
      radius: null,
      hue: Math.random() * 2 - 1,
      ring: tool === "gas" && Math.random() < 0.5,
    });
  };

  const save = (name: string) => {
    if (!session) return false;
    const problem = addSave(session.universe(name), thumbnail(session.capture(280, 176)));
    say(
      problem === "full"
        ? "24개까지 저장할 수 있어요. 오래된 것을 지워 주세요."
        : problem
          ? "저장 공간이 부족해요."
          : `“${name}”를 저장했어요.`,
    );
    return !problem;
  };
  const picture = async (kind: "photo" | "card") => {
    if (!session || !view) return;
    try {
      const portrait = stageRef.current && stageRef.current.clientHeight > stageRef.current.clientWidth;
      if (kind === "photo") {
        const blob = await screenshot(portrait ? session.capture(2160, 3840) : session.capture(3840, 2160));
        await shareFile(blob, fileName(view.title, "png"));
      } else {
        const card = session.capture(1200, 630);
        const blob = await shareCard(card, view.title, session.world.count, years(session.world.time));
        await shareFile(blob, fileName(`${view.title}-card`, "png"));
      }
    } catch {
      say("그림을 만들지 못했어요.");
    }
  };
  const openUniverse = (universe: Universe) => {
    session?.openUniverse(universe);
    setOpen(null);
  };

  const toggle = (name: Exclude<Open, null>) => setOpen(open === name ? null : name);
  const mute = (value: boolean) => {
    setMuted(value);
    keep("gravity", { muted: value });
  };
  const enter = (start?: () => void) => {
    if (!begun && !start) playStart({ mode: "free" });
    start?.();
    setBegun(true);
    setIntro(false);
    stageRef.current?.focus({ preventScroll: true });
  };
  // 아직 깨지 못한 미션을 먼저 권하고, 모두 깼으면 단계가 가장 낮은 것을 이어 간다.
  const next = [...CHALLENGES].sort((a, b) => (levels[a.id] ?? 0) - (levels[b.id] ?? 0))[0];
  const nextLevel = (levels[next.id] ?? 0) + 1;
  const ready = session !== null && view !== null;
  const side = "absolute z-20 overflow-y-auto overscroll-contain";

  return (
    <div
      ref={stageRef}
      data-stage=""
      role="application"
      aria-label="나만의 우주 만들기. 스페이스로 멈추고, 숫자로 천체를 고르고, 방향키로 화면을 옮겨요."
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={() => {
        if (!muted) synthRef.current?.unlock();
      }}
      className={cn(
        "on-dark relative overflow-hidden rounded-panel bg-[#03050B] text-[#F2F5FF]",
      )}
    >
      <div ref={hostRef} className="absolute inset-0" />
      <div ref={reticleRef} hidden aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-10 rounded-full border-2 border-[#8AA8FF]/90 shadow-[0_0_16px_rgba(138,168,255,0.5)]" />
      <div ref={ghostRef} hidden aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-10 rounded-full border border-white/70">
        <span ref={ghostSpeedRef} className="absolute left-full top-full ml-2 mt-1 whitespace-nowrap rounded-lg bg-[#03050B]/80 px-2 text-[13px] font-semibold tabular-nums text-[#FFD9AE] empty:hidden" />
      </div>

      {!ready && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center" role="status">
          {failed ? (
            <>
              <p className="max-w-sm">이 브라우저에서 3D 화면을 열지 못했어요. 하드웨어 가속이 꺼져 있으면 켠 뒤에 다시 해 보세요.</p>
              <TextButton
                primary
                onClick={() => {
                  setFailed(false);
                  setAttempt(attempt + 1);
                }}
              >
                다시 열기
              </TextButton>
            </>
          ) : (
            <p className="font-semibold">별을 켜는 중이에요</p>
          )}
        </div>
      )}

      {ready && intro && (
        <div className="absolute inset-0 z-30 flex flex-col justify-end overflow-y-auto bg-gradient-to-t from-[#03050B] via-[#03050B]/55 to-transparent p-4 sm:p-7 md:justify-center md:bg-gradient-to-r md:p-10">
          <p className="text-[clamp(38px,8vw,64px)] font-black leading-none tracking-[0.04em]">GRAVITY</p>
          <p className="mt-2 max-w-[340px] text-[15px] font-semibold leading-snug text-[#D5DDF5]">
            {shared ? `공유받은 우주 “${shared}”가 뒤에서 움직이고 있어요.` : "별을 놓고 던져요. 돌지, 부딪칠지, 날아갈지는 중력이 정해요."}
          </p>
          <div className="mt-4 grid w-full max-w-[340px] gap-2">
            {(begun || shared) && (
              <TextButton primary className="min-h-12" onClick={() => enter()}>
                {begun ? "이어서 하기" : "이 우주 열기"}
              </TextButton>
            )}
            <TextButton primary={!begun && !shared} className="min-h-12" onClick={() => enter(() => session.startChallenge(next.id, nextLevel))}>
              미션 시작: {next.label} {nextLevel}단계
            </TextButton>
            {!begun && !shared && (
              <TextButton className="min-h-11" onClick={() => enter()}>
                내 우주 만들기
              </TextButton>
            )}
          </div>
        </div>
      )}

      {ready && !intro && (
        <>
          <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 bg-gradient-to-b from-[#03050B]/70 to-transparent p-1.5 pl-4">
            <LeaveButton className="pointer-events-auto -ml-2.5" />
            <div className="mr-auto pt-1.5 leading-tight">
              <p className="text-[15px] font-extrabold tracking-[0.12em]">GRAVITY</p>
              <p className="mt-1 text-[13px] text-[#C3CDEB]">
                <span className="font-semibold text-[#F2F5FF] max-sm:block">{view.title}</span>
                <span className="sm:ml-2.5">
                  천체 <span ref={countRef} className="tabular-nums" />
                </span>
                <span ref={timeRef} className="ml-2 tabular-nums" />
                <span ref={paceRef} hidden className="ml-2 text-[#FFB86B]">
                  계산이 밀려 느리게 흘러요
                </span>
              </p>
            </div>
            <div className="pointer-events-auto flex items-center">
              <IconButton label="우주 고르기" aria-expanded={open === "worlds"} active={open === "worlds"} onClick={() => toggle("worlds")}>
                <Globe2 aria-hidden="true" />
              </IconButton>
              <IconButton label="챌린지" aria-expanded={open === "challenges"} active={open === "challenges"} onClick={() => toggle("challenges")}>
                <Trophy aria-hidden="true" />
              </IconButton>
              {!challenge && (
                <IconButton label="저장과 공유" aria-expanded={open === "saves"} active={open === "saves"} onClick={() => toggle("saves")}>
                  <FolderOpen aria-hidden="true" />
                </IconButton>
              )}
              <IconButton label="설정" aria-expanded={open === "settings"} active={open === "settings"} onClick={() => toggle("settings")}>
                <Settings aria-hidden="true" />
              </IconButton>
              <SoundToggle muted={muted} onChange={mute} />
              <FullButton stage={frame} />
            </div>
          </header>

          {open && (
            <div className={cn(PANEL, side, "right-2 top-[58px] max-h-[calc(100%-66px)] max-sm:top-[74px] max-sm:max-h-[calc(100%-82px)] w-[min(340px,calc(100%-16px))] z-30")}>
              {open === "worlds" && (
                <WorldsPanel
                  current={view.title}
                  onOpen={(id) => {
                    session.openPreset(id);
                    setOpen(null);
                  }}
                  onClose={() => setOpen(null)}
                />
              )}
              {open === "challenges" && (
                <ChallengesPanel
                  levels={levels}
                  onStart={(id, level) => {
                    session.startChallenge(id, level);
                    setOpen(null);
                  }}
                  onClose={() => setOpen(null)}
                />
              )}
              {open === "saves" && (
                <SavesPanel
                  session={session}
                  title={view.title}
                  onSave={save}
                  onOpen={openUniverse}
                  onExport={(universe) =>
                    download(new Blob([JSON.stringify(universe)], { type: "application/json" }), fileName(universe.name, "json"))
                  }
                  onScreenshot={() => void picture("photo")}
                  onCard={() => void picture("card")}
                  onMessage={say}
                  onClose={() => setOpen(null)}
                />
              )}
              {open === "settings" && (
                <SettingsPanel
                  session={session}
                  quality={quality}
                  showNumbers={numbers}
                  onQuality={(value) => {
                    setQuality(value);
                    session.setQuality(value === "auto" ? "auto" : (Number(value) as Quality));
                  }}
                  onNumbers={setNumbers}
                  onMusic={setMusic}
                  onClose={() => setOpen(null)}
                />
              )}
            </div>
          )}

          {challenge && (
            <section
              aria-label={`${findChallenge(challenge.id).label} ${challenge.level}단계`}
              className={cn(PANEL, "absolute left-2 top-[58px] max-sm:top-[74px] z-10 w-[min(360px,calc(100%-16px))] p-3.5 md:left-1/2 md:-translate-x-1/2")}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#FFB86B]">{challenge.level}단계</h2>
                <button type="button" onClick={() => session.leaveChallenge()} className="-my-2 -mr-1 min-h-11 rounded-control px-2 text-[13px] font-semibold text-[#C3CDEB] underline underline-offset-4">
                  챌린지 나가기
                </button>
              </div>
              <p className="mt-0.5 text-[15px] font-semibold leading-snug">{challenge.stage.goal}</p>
              {challenge.placed === 0 && <p className="mt-1 text-[13px] leading-snug text-[#AEB9DB]">{challenge.stage.hint}</p>}
              {challenge.placed > 0 && (
                <div className="mt-2">
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
                    <div className="h-full origin-left bg-[#FFB86B] transition-transform duration-200" style={{ transform: `scaleX(${challenge.progress.value})` }} />
                  </div>
                  <p role="status" className={cn("mt-1.5 text-sm font-semibold", result === "won" && "text-[#7DF0B2]", result === "lost" && "text-[#FFB3A1]")}>
                    {challenge.progress.text}
                  </p>
                </div>
              )}
              {challenge.placed > 0 && (
                <div className="mt-2 flex gap-2">
                  {result === "won" && (
                    <TextButton primary className="flex-1" onClick={() => session.startChallenge(challenge.id, challenge.level + 1)}>
                      {challenge.level + 1}단계로
                    </TextButton>
                  )}
                  <TextButton primary={result === "lost"} className="flex-1" onClick={() => session.reset()}>
                    다시 던지기
                  </TextButton>
                </div>
              )}
            </section>
          )}

          {tool && (
            <div
              className={cn(
                PANEL,
                side,
                "bottom-[148px] left-2 w-[min(272px,calc(100%-16px))] lg:bottom-auto lg:top-[72px] lg:max-h-[calc(100%-230px)]",
                "max-h-[calc(100%-216px)]",
                !tuning && "max-lg:hidden",
                challenge && "lg:hidden",
              )}
            >
              <CreatePanel
                kind={tool}
                draft={draft}
                portrait={preview}
                locked={{ values: !!challenge?.stage.fixed, orbit: !!challenge }}
                onDraft={changeDraft}
                onPlace={() => session.placeHere()}
                onRandom={randomDraft}
              />
            </div>
          )}

          {details && (
            <div
              className={cn(
                PANEL,
                side,
                "right-2 w-[min(264px,calc(100%-16px))] max-lg:bottom-[148px] lg:top-[72px] max-h-[min(400px,calc(100%-216px))]",
              )}
            >
              <InfoPanel
                details={details}
                following={view.following}
                canRemove={!challenge}
                onFollow={() => session.follow(!view.following)}
                onRemove={() => session.remove(view.selected)}
                onClose={() => session.select(0)}
              />
            </div>
          )}

          {numbers && (
            <div className="pointer-events-none absolute bottom-[150px] left-2 z-10 lg:bottom-3">
              <NumbersPanel session={session} />
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-[146px] z-20 flex justify-center px-4">
            <p
              role="status"
              className={cn(
                "max-w-md rounded-control bg-[#10141F]/90 px-4 py-2 text-center text-sm font-semibold leading-snug transition-opacity",
                !message && (!hint || challenge) && "opacity-0",
              )}
            >
              {message || (hint && !challenge && "우주를 눌러 보세요. 행성이 바로 궤도에 올라요. 누른 채 끌면 원하는 쪽으로 던질 수 있어요.")}
            </p>
          </div>

          <div className={cn(PANEL, "absolute bottom-2 left-1/2 z-10 max-w-[calc(100%-16px)] -translate-x-1/2")}>
            <Palette tool={tool} kinds={challenge?.stage.kinds ?? null} portraits={portraits} onPick={(kind) => session.setTool(kind)} />
            <div className="flex items-center justify-center border-t border-white/10 px-1 py-0.5">
              <IconButton label="실행 취소" disabled={!canUndo} onClick={() => session.undo()}>
                <Undo2 aria-hidden="true" />
              </IconButton>
              <IconButton label="처음으로" onClick={() => session.reset()}>
                <RotateCcw aria-hidden="true" />
              </IconButton>
              <IconButton
                label={view.paused ? "움직이기" : "멈추기"}
                className="mx-0.5 bg-[#8AA8FF] text-[#0B1020] hover:bg-[#A9BFFF]"
                onClick={() => session.setPaused(!view.paused)}
              >
                {view.paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
              </IconButton>
              <IconButton label="느리게" className="max-sm:w-10" disabled={view.speed === SPEEDS[0]} onClick={() => setSpeed(-1)}>
                <Minus aria-hidden="true" />
              </IconButton>
              <span className="w-9 text-center text-sm font-bold tabular-nums" aria-label={`속도 ${view.speed}배`} role="status">
                {view.speed}배
              </span>
              <IconButton label="빠르게" className="max-sm:w-10" disabled={view.speed === SPEEDS[SPEEDS.length - 1]} onClick={() => setSpeed(1)}>
                <Plus aria-hidden="true" />
              </IconButton>
              <IconButton label="궤적" active={view.trails} className="max-[400px]:hidden" onClick={() => session.setTrails(!view.trails)}>
                <Spline aria-hidden="true" />
              </IconButton>
              <IconButton label="중력장" active={view.field} onClick={() => session.setField(!view.field)}>
                <Grid3x3 aria-hidden="true" />
              </IconButton>
              <IconButton label="처음 자리로 보기" className="max-sm:hidden" onClick={() => session.fit()}>
                <Scan aria-hidden="true" />
              </IconButton>
              {tool && (
                <IconButton label="천체 값 바꾸기" active={tuning} className={cn(!challenge && "lg:hidden")} onClick={() => setTuning(!tuning)}>
                  <SlidersHorizontal aria-hidden="true" />
                </IconButton>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
