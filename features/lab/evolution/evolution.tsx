"use client";

import { ChartSpline, Dna, FastForward, Flag, FolderOpen, LocateFixed, Pause, Play, RotateCcw, Trophy } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SoundToggle } from "@/components/content/sound-toggle";
import { stroll } from "@/engines/audio/songs";
import type { Synth } from "@/engines/audio/synth";
import { createVoice, useMusic } from "@/features/games/voice";
import type { Creature } from "@/engines/evolution/creature";
import { PRESETS } from "@/engines/evolution/presets";
import { keep, readKept } from "@/features/games/keep";
import { FullButton, LeaveButton, useImmersion, useStage } from "@/features/games/shell";
import { cn } from "@/lib/utils";
import { playEnd, playStart } from "@/lib/track";
import { CHALLENGES, obeys, type ChallengeId } from "./challenges";
import { IconButton, PanelHead, TextButton } from "./controls";
import { Editor } from "./editor";
import { environmentLabel } from "./environments";
import type { Experiment } from "./experiment-file";
import { addSave, readLevels, saveCreature, saveLevel } from "./library";
import { ChallengesPanel, RacePanel, SavesPanel, StatsPanel, WorldPanel } from "./panels";
import { NO_OVERLAYS, SPEEDS, createSession, type Session, type View } from "./session";
import { download, fileName, record, resultCard, shareFile } from "./share";
import { createEvolutionSound } from "./sound";

type Open = "race" | "challenges" | "saves" | null;
type Side = "world" | "stats" | null;
const WIDE = "(min-width: 1024px)";

export function Evolution() {
  const [session, setSession] = useState<Session | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  /** 좁은 화면에서만 쓴다. 넓으면 두 판이 늘 양옆에 있다. */
  const [side, setSide] = useState<Side>(null);
  const [wide, setWide] = useState(false);
  const [editing, setEditing] = useState(false);
  const [expert, setExpert] = useState(false);
  const [overlays, setOverlays] = useState(NO_OVERLAYS);
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [creaturesKey, setCreaturesKey] = useState(0);
  const [message, setMessage] = useState("");
  const [muted, setMuted] = useState(false);
  const [recording, setRecording] = useState(false);
  /** 시작 화면. 뒤에서는 첫 세대가 이미 걷고 있다. */
  const [intro, setIntro] = useState(true);
  const [begun, setBegun] = useState(false);
  const [voice, setVoice] = useState<Synth | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const frame = useStage(stageRef);
  const showIntro = useCallback(() => setIntro(true), []);
  useImmersion(!intro, showIntro);
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const leadRef = useRef<HTMLSpanElement>(null);
  const paceRef = useRef<HTMLSpanElement>(null);
  const synthRef = useRef<Synth | null>(null);
  const recorder = useRef<ReturnType<typeof record>>(null);
  const messageTimer = useRef(0);
  const touched = useRef(false);

  const say = useCallback((text: string) => {
    setMessage(text);
    clearTimeout(messageTimer.current);
    messageTimer.current = window.setTimeout(() => setMessage(""), 4000);
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const synth = createVoice();
    synth.setVolume(0.7);
    synthRef.current = synth;
    setVoice(synth);
    const made = createSession(
      canvas,
      {
        onChange: setView,
        onHud: ({ time, seconds, leader, pace }) => {
          if (barRef.current) barRef.current.style.transform = `scaleX(${Math.min(1, time / seconds)})`;
          if (leadRef.current) leadRef.current.textContent = `${leader.toFixed(1)}m`;
          if (paceRef.current) paceRef.current.hidden = pace > 0.85;
        },
        onMessage: say,
        onFailed: () => setFailed(true),
      },
      createEvolutionSound(synth),
      { reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches },
    );
    made.resize(host.clientWidth, host.clientHeight);
    made.open(PRESETS[0].creature, { seed: Math.floor(Math.random() * 1e9) });
    made.start();
    setSession(made);
    setLevels(readLevels());
    setMuted(readKept("evolution", { muted: false }).muted);
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) made.resize(width, height);
    });
    resize.observe(host);
    const seen = new IntersectionObserver(([entry]) => made.setVisible(entry.isIntersecting));
    seen.observe(host);
    const media = matchMedia(WIDE);
    const onMedia = () => setWide(media.matches);
    onMedia();
    media.addEventListener("change", onMedia);
    return () => {
      resize.disconnect();
      seen.disconnect();
      media.removeEventListener("change", onMedia);
      clearTimeout(messageTimer.current);
      recorder.current?.stop();
      made.dispose();
      synth.dispose();
      setVoice(null);
      setSession(null);
      setView(null);
      // 돌아오면 새로 시작한 화면이다. 이어서 할 것이 없다.
      setBegun(false);
      setIntro(true);
    };
  }, [say]);

  useEffect(() => synthRef.current?.setMuted(muted), [muted]);
  useEffect(() => session?.setOverlays(overlays), [session, overlays]);
  // 판이 올라오면 그 위의 남은 자리에 생명체를 맞춘다.
  useEffect(() => session?.setCovered(!wide && side ? (sheetRef.current?.offsetHeight ?? 0) : 0), [session, wide, side]);
  // 만드는 동안에는 뒤의 진화를 멈춰 둔다.
  useEffect(() => session?.setVisible(!editing), [session, editing]);

  const challenge = view?.challenge ?? null;
  const setMusic = useMusic(voice, stroll, { on: !muted, heat: intro ? 0 : view?.race || challenge ? 2 : 1 });
  const result = challenge?.result;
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

  /* 화면을 끌고, 누르고, 벌린다. */
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !session) return;
    const points = new Map<number, { x: number; y: number }>();
    let start = { x: 0, y: 0 };
    let dragged = false;
    let gap = 0;
    const spread = () => {
      const [a, b] = [...points.values()];
      return Math.hypot(a.x - b.x, a.y - b.y) || 1;
    };
    const down = (event: PointerEvent) => {
      points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (points.size === 1) {
        start = { x: event.clientX, y: event.clientY };
        dragged = false;
      } else {
        dragged = true;
        gap = spread();
      }
    };
    const move = (event: PointerEvent) => {
      const old = points.get(event.pointerId);
      if (!old) return;
      points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (points.size === 2) {
        const next = spread();
        session.zoom(next / gap);
        gap = next;
        return;
      }
      if (!dragged && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 7) {
        dragged = true;
        host.setPointerCapture(event.pointerId);
      }
      if (dragged) session.pan(event.clientX - old.x);
    };
    const up = (event: PointerEvent) => {
      if (!points.delete(event.pointerId) || dragged || event.type === "pointercancel") return;
      const box = host.getBoundingClientRect();
      session.pick(event.clientX - box.left, event.clientY - box.top);
    };
    const wheel = (event: WheelEvent) => {
      if (!touched.current && !event.ctrlKey && !frame.immersed) return;
      event.preventDefault();
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) session.pan(-event.deltaX);
      else session.zoom(Math.exp(-event.deltaY * 0.0016));
    };
    const outside = (event: PointerEvent) => {
      touched.current = stageRef.current?.contains(event.target as Node) ?? false;
    };
    host.addEventListener("pointerdown", down);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerup", up);
    host.addEventListener("pointercancel", up);
    host.addEventListener("wheel", wheel, { passive: false });
    document.addEventListener("pointerdown", outside);
    return () => {
      host.removeEventListener("pointerdown", down);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerup", up);
      host.removeEventListener("pointercancel", up);
      host.removeEventListener("wheel", wheel);
      document.removeEventListener("pointerdown", outside);
    };
  }, [session, frame.immersed]);


  const ready = session !== null && view !== null && view.ready;
  const { race = null, training = null } = view ?? {};
  const startOver = () => (challenge ? session?.retryChallenge() : session?.restart());

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!session || !view || editing || intro) return;
    const target = event.target as HTMLElement;
    if (event.key === "Escape") {
      if (open) setOpen(null);
      else if (side) setSide(null);
      else session.select(-1);
      return;
    }
    if (target.closest("input, select, textarea") || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === " " && target.closest("button")) return;
    const speed = SPEEDS[Number(event.key) - 1];
    if (event.key === " ") session.setPaused(!view.paused);
    else if (event.key === "ArrowLeft") session.pan(60);
    else if (event.key === "ArrowRight") session.pan(-60);
    else if (event.key === "+" || event.key === "=") session.zoom(1.2);
    else if (event.key === "-") session.zoom(1 / 1.2);
    else if (event.key.toLowerCase() === "f") session.follow();
    else if (event.key.toLowerCase() === "n") session.advance(1);
    else if (speed) session.setSpeed(speed);
    else return;
    event.preventDefault();
  };

  const save = (name: string) => {
    const experiment = session?.experiment(name);
    if (!experiment) return false;
    const problem = addSave(experiment);
    say(problem === "full" ? "20개까지 저장할 수 있어요. 오래된 것을 지워 주세요." : problem ? "저장 공간이 부족해요. 파일로 받아 주세요." : `“${name}”를 저장했어요.`);
    return !problem;
  };
  const picture = async () => {
    if (!session || !view) return;
    const { creature } = view.plan;
    const last = view.history[view.history.length - 1];
    if (!last) {
      say("첫 세대가 끝나면 만들 수 있어요.");
      return;
    }
    try {
      const blob = await resultCard(session.capture(1200, 630), {
        title: creature.name,
        generation: last.generation,
        first: view.history[0].bestDistance,
        best: view.record.distance,
        bestGeneration: view.record.generation,
      });
      await shareFile(blob, fileName(`${creature.name}-${last.generation}`, "png"));
    } catch {
      say("그림을 만들지 못했어요.");
    }
  };
  const video = async () => {
    if (recorder.current) {
      recorder.current.stop();
      return;
    }
    if (!canvasRef.current || !view) return;
    const made = record(canvasRef.current, 8);
    if (!made) return;
    recorder.current = made;
    setRecording(true);
    setOpen(null);
    try {
      const { blob, extension } = await made.done;
      await shareFile(blob, fileName(view.plan.creature.name, extension));
    } catch {
      say("영상을 만들지 못했어요.");
    }
    recorder.current = null;
    setRecording(false);
  };
  const openExperiment = (experiment: Experiment) => {
    session?.openExperiment(experiment);
    setOpen(null);
    say(`“${experiment.name}”를 ${experiment.checkpoint.generation}세대부터 이어서 진화해요.`);
  };
  const startWith = (creature: Creature) => {
    if (challenge) session?.startChallenge(challenge.id, challenge.level, creature);
    else session?.restart({ creature });
    setEditing(false);
    setSide(null);
  };
  const startChallenge = (id: ChallengeId, level: number) => {
    if (!session || !view) return;
    const before = view.plan.creature;
    session.startChallenge(id, level, before);
    setOpen(null);
  };
  const mute = (value: boolean) => {
    setMuted(value);
    keep("evolution", { muted: value });
  };
  const enter = (start?: () => void) => {
    if (!begun) playStart({ mode: "free" });
    start?.();
    setBegun(true);
    setIntro(false);
    stageRef.current?.focus({ preventScroll: true });
  };
  const toggle = (name: Exclude<Open, null>) => {
    setSide(null);
    setOpen(open === name ? null : name);
  };
  const toggleSide = (name: Exclude<Side, null>) => {
    setOpen(null);
    setSide(side === name ? null : name);
  };

  const world = ready && <WorldPanel session={session} view={view} creaturesKey={creaturesKey} onEdit={() => setEditing(true)} />;
  const stats = ready && <StatsPanel session={session} view={view} expert={expert} onExpert={setExpert} overlays={overlays} onOverlays={setOverlays} onMusic={setMusic} />;
  const last = view?.history[view.history.length - 1];

  return (
    <div
      ref={stageRef}
      data-stage=""
      role="application"
      aria-label="진화 실험실. 스페이스로 멈추고, 숫자 1부터 4로 배속을 바꾸고, N으로 다음 세대로 가요."
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={() => {
        if (!muted) synthRef.current?.unlock();
      }}
      className={cn(
        "relative flex flex-col overflow-hidden rounded-panel border border-line bg-white text-ink",
      )}
    >
      <header hidden={intro} className="[&:not([hidden])]:flex items-center gap-2 border-b border-line py-1 pl-3.5 pr-1.5">
        <LeaveButton className="-ml-2" />
        <p className="text-[15px] font-extrabold tracking-[0.08em] max-sm:hidden">EVOLUTION</p>
        <p className="min-w-0 flex-1 truncate text-sm leading-tight sm:ml-3">
          {view && (
            <>
              <span className="font-bold tabular-nums">{view.generation}세대</span>
              {last && (
                <span className="max-sm:block max-sm:text-[13px] sm:ml-2.5">
                  최고 <span className="font-bold tabular-nums">{view.record.distance.toFixed(1)}m</span>
                </span>
              )}
              <span className="ml-2.5 text-[#4A4E5C] max-md:hidden">
                {view.plan.creature.name}, {environmentLabel(view.plan.environment)}, {view.plan.settings.population}마리
              </span>
            </>
          )}
        </p>
        <div className="flex">
          <span className="contents lg:hidden">
            <IconButton label="생명체와 환경" aria-expanded={side === "world"} active={side === "world"} disabled={!ready} onClick={() => toggleSide("world")}>
              <Dna aria-hidden="true" />
            </IconButton>
            <IconButton label="그래프" aria-expanded={side === "stats"} active={side === "stats"} disabled={!ready} onClick={() => toggleSide("stats")}>
              <ChartSpline aria-hidden="true" />
            </IconButton>
          </span>
          <IconButton label="챌린지" aria-expanded={open === "challenges"} active={open === "challenges"} disabled={!ready} onClick={() => toggle("challenges")}>
            <Trophy aria-hidden="true" />
          </IconButton>
          <IconButton label="저장과 공유" aria-expanded={open === "saves"} active={open === "saves"} disabled={!ready || challenge !== null} onClick={() => toggle("saves")}>
            <FolderOpen aria-hidden="true" />
          </IconButton>
          <span className="[&>button:hover]:bg-[#171923]/[0.07]">
            <SoundToggle muted={muted} onChange={mute} />
          </span>
          <FullButton stage={frame} />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {wide && !intro && <aside aria-label="생명체와 환경" className="w-[204px] shrink-0 overflow-y-auto overscroll-contain border-r border-line">{world}</aside>}
        <div className="relative min-w-0 flex-1 bg-paper">
          <div ref={hostRef} className="absolute inset-0 touch-pan-y">
            <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block size-full select-none" />
          </div>
          {!ready && (
            <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center font-semibold">
              {failed ? "이 브라우저에서 진화 계산을 시작하지 못했어요. 새로고침한 뒤에 다시 해 보세요." : "첫 세대를 만드는 중이에요"}
            </div>
          )}

          {ready && !race && (
            <div className="pointer-events-none absolute inset-x-0 top-0">
              <div className="h-1 bg-[#171923]/10">
                <div ref={barRef} className="h-full origin-left bg-blue" />
              </div>
              <span ref={paceRef} hidden className="absolute right-2.5 top-3 rounded-lg bg-white/90 px-2 py-1 text-xs font-semibold">
                계산이 밀려 조금 느려요
              </span>
              <span ref={leadRef} className="sr-only" />
            </div>
          )}

          {ready && challenge && !race && (
            <section aria-label={`챌린지 ${challenge.level}단계`} className="absolute left-1/2 top-3 w-[min(380px,calc(100%-20px))] -translate-x-1/2 rounded-cover border border-line bg-white/95 p-3 shadow-[0_8px_24px_rgba(23,25,35,0.12)]">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-bold leading-snug">
                  <span className="mr-1.5 text-blue">{challenge.level}단계</span>
                  {challenge.stage.goal}
                </p>
                <button type="button" onClick={() => session.leaveChallenge()} className="-my-2 -mr-1 min-h-11 shrink-0 px-1 text-[13px] font-semibold underline underline-offset-4">
                  나가기
                </button>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#171923]/10">
                <div className="h-full origin-left bg-[#FF655B] transition-transform" style={{ transform: `scaleX(${Math.min(1, challenge.best / challenge.stage.target)})` }} />
              </div>
              <p role="status" className="mt-1 text-[13px] font-semibold tabular-nums">
                {result === "won"
                  ? `${challenge.best.toFixed(1)}m! 목표를 넘었어요.`
                  : result === "lost"
                    ? `${challenge.best.toFixed(1)}m에서 멈췄어요. 몸이나 돌연변이 설정을 바꿔 보세요.`
                    : `${challenge.best.toFixed(1)}m / ${challenge.stage.target}m, ${Math.max(0, challenge.stage.generations - view.generation)}세대 남음`}
              </p>
              {result && (
                <div className="mt-2 flex gap-1.5">
                  {result === "won" && (
                    <TextButton primary className="flex-1" onClick={() => session.startChallenge(challenge.id, challenge.level + 1, view.plan.creature)}>
                      {challenge.level + 1}단계로
                    </TextButton>
                  )}
                  <TextButton primary={result === "lost"} className="flex-1" onClick={() => session.retryChallenge()}>
                    다시 하기
                  </TextButton>
                </div>
              )}
            </section>
          )}

          {session && race?.phase === "done" && (
            <section role="status" aria-label="대결 결과" className="absolute bottom-3 left-3 w-[min(310px,calc(100%-24px))] rounded-cover border border-line bg-white p-4 shadow-[0_16px_40px_rgba(23,25,35,0.22)]">
              <h2 className="font-bold">{race.racers.find(({ place }) => place === 1)!.label} 우승</h2>
              <ol className="mt-2 space-y-1.5 text-sm">
                {[...race.racers]
                  .sort((a, b) => a.place - b.place)
                  .map((racer) => (
                    <li key={racer.key} className="flex items-center gap-2">
                      <span className="flex size-6 items-center justify-center rounded-full text-[13px] font-bold" style={{ background: `hsl(${racer.hue} 88% 78%)` }}>
                        {racer.place}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{racer.label}</span>
                      <span className="font-bold tabular-nums">{racer.distance.toFixed(1)}m</span>
                    </li>
                  ))}
              </ol>
              <div className="mt-3 flex gap-1.5">
                <TextButton className="flex-1" onClick={() => session.leaveRace()}>
                  진화로 돌아가기
                </TextButton>
                <TextButton
                  primary
                  className="flex-1"
                  onClick={() => {
                    session.leaveRace();
                    toggle("race");
                  }}
                >
                  다시 대결
                </TextButton>
              </div>
            </section>
          )}

          {ready && !intro && !race && !training && view.selected >= 0 && !(side && !wide) && (
            <div className="absolute bottom-16 left-1/2 w-max max-w-[calc(100%-24px)] -translate-x-1/2 text-center">
              <TextButton primary={view.favorite !== view.selected} aria-pressed={view.favorite === view.selected} className={cn("mx-auto shadow-[0_4px_16px_rgba(23,25,35,0.18)]", view.favorite === view.selected && "!bg-lime !text-ink")} onClick={() => session.favor(view.selected)}>
                <Dna aria-hidden="true" />
                {view.favorite === view.selected ? `${view.selected + 1}번을 부모로 골랐어요` : `${view.selected + 1}번의 몸짓 물려주기`}
              </TextButton>
              <p className="mt-1 rounded-lg bg-white/90 px-2 py-0.5 text-[13px] font-semibold">다음 세대의 절반이 이 녀석을 닮아요</p>
            </div>
          )}
          {ready && !race && !view.following && (
            <TextButton className="absolute bottom-3 left-1/2 -translate-x-1/2 !bg-white shadow-[0_4px_16px_rgba(23,25,35,0.18)]" onClick={() => session.follow()}>
              <LocateFixed aria-hidden="true" />
              선두 따라가기
            </TextButton>
          )}
          {session && training && (
            <div role="status" className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full bg-ink py-1 pl-4 pr-1.5 text-sm font-semibold text-white">
              <span className="whitespace-nowrap tabular-nums">
                {last ? `${last.generation}세대까지 진화했어요` : "진화하는 중"}
              </span>
              <button type="button" onClick={() => session.stopTraining()} className="min-h-10 rounded-full bg-white px-3.5 text-ink">
                멈추기
              </button>
            </div>
          )}
          {message && (
            <p role="status" className={cn("pointer-events-none absolute left-1/2 z-40 w-max max-w-[calc(100%-24px)] -translate-x-1/2 rounded-control bg-ink px-3.5 py-2 text-sm font-semibold text-white", view && view.selected >= 0 ? "top-3" : "bottom-16")}>
              {message}
            </p>
          )}

          {ready && intro && (
            <div className="absolute inset-0 z-30 flex flex-col justify-start overflow-y-auto bg-gradient-to-b from-white via-white/75 via-35% to-transparent to-60% p-4 sm:p-7 md:p-10">
              <p className="text-[clamp(34px,8vw,60px)] font-black leading-none tracking-[0.02em]">EVOLUTION</p>
              <p className="mt-2 max-w-[350px] text-[15px] font-semibold leading-snug text-[#3B3F4D]">걷는 법을 아무도 가르치지 않아요. 멀리 간 몸만 남기면 스스로 걷기 시작해요.</p>
              <div className="mt-4 grid w-full max-w-[340px] gap-2">
                <TextButton primary className="min-h-12" onClick={() => enter(() => {
                  if (!begun) say("마음에 드는 녀석을 누르면 다음 세대의 부모로 고를 수 있어요");
                })}>
                  {begun ? "이어서 하기" : "진화 시작하기"}
                </TextButton>
                <div className="grid grid-cols-2 gap-2">
                  <TextButton className="!bg-white" onClick={() => enter(() => toggle("challenges"))}>
                    <Trophy aria-hidden="true" /> 미션 {CHALLENGES.length}가지
                  </TextButton>
                  <TextButton className="!bg-white" onClick={() => enter(() => setEditing(true))}>
                    <Dna aria-hidden="true" /> 몸 만들기
                  </TextButton>
                </div>
              </div>
            </div>
          )}
          {!wide && side && ready && (
            <div ref={sheetRef} className="absolute inset-x-0 bottom-0 z-20 max-h-[58%] overflow-y-auto overscroll-contain rounded-t-panel border-t border-line bg-white shadow-[0_-10px_30px_rgba(23,25,35,0.14)]">
              <PanelHead title={side === "world" ? "생명체와 환경" : "그래프"} onClose={() => setSide(null)} />
              {side === "world" ? world : stats}
            </div>
          )}
          {open && ready && (
            <div className="absolute right-2 top-2 z-20 max-h-[calc(100%-16px)] w-[min(330px,calc(100%-16px))] overflow-y-auto overscroll-contain rounded-cover border border-line bg-white shadow-[0_12px_36px_rgba(23,25,35,0.2)]">
              <PanelHead title={open === "race" ? "세대 대결" : open === "challenges" ? "챌린지" : "저장과 공유"} onClose={() => setOpen(null)} />
              {open === "race" && (
                <RacePanel
                  session={session}
                  view={view}
                  onStart={(entrants, environment) => {
                    session.startRace(entrants, environment);
                    setOpen(null);
                  }}
                />
              )}
              {open === "challenges" && <ChallengesPanel levels={levels} onStart={startChallenge} />}
              {open === "saves" && (
                <SavesPanel
                  session={session}
                  view={view}
                  recording={recording}
                  onSave={save}
                  onOpen={openExperiment}
                  onExport={(experiment) => download(new Blob([JSON.stringify(experiment)], { type: "application/json" }), fileName(experiment.name, "json"))}
                  onPicture={() => void picture()}
                  onVideo={() => void video()}
                  onMessage={say}
                />
              )}
            </div>
          )}
        </div>
        {wide && !intro && <aside aria-label="그래프와 설정" className="w-[260px] shrink-0 overflow-y-auto overscroll-contain border-l border-line">{stats}</aside>}
      </div>

      <footer hidden={intro} className="[&:not([hidden])]:flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line px-2 py-1.5">
        <IconButton label={view?.paused ? "재생" : "일시정지"} disabled={!ready} onClick={() => session?.setPaused(!view?.paused)} className="bg-ink text-white hover:bg-[#2A2D3B]">
          {view?.paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </IconButton>
        <div role="group" aria-label="배속" className="flex rounded-control bg-[#171923]/[0.06] p-0.5">
          {SPEEDS.map((value) => (
            <button
              key={value}
              type="button"
              aria-label={`×${value} 배속`}
              aria-pressed={view?.speed === value}
              disabled={!ready}
              onClick={() => session?.setSpeed(value)}
              className={cn("min-h-11 min-w-10 rounded-[10px] px-1.5 text-[13px] font-bold tabular-nums", view?.speed === value ? "bg-white shadow-[0_1px_3px_rgba(23,25,35,0.22)]" : "text-[#4A4E5C] hover:text-ink")}
            >
              ×{value}
            </button>
          ))}
        </div>
        {race ? (
          <TextButton onClick={() => session?.leaveRace()}>대결 나가기</TextButton>
        ) : (
          <div role="group" aria-label="건너뛰며 진화" className="flex gap-1">
            {[1, 10, 100].map((count) => (
              <TextButton key={count} disabled={!ready || training !== null || Boolean(result)} onClick={() => session?.advance(count)} aria-label={`+${count} 세대 건너뛰기`} className="min-w-11 px-2.5 tabular-nums">
                +{count}{" "}
                <span className="max-sm:sr-only">세대</span>
              </TextButton>
            ))}
            {!challenge && (
              <TextButton disabled={!ready || training !== null} onClick={() => session?.advance(Infinity)} className="max-sm:hidden">
                <FastForward aria-hidden="true" />
                계속 학습
              </TextButton>
            )}
          </div>
        )}
        <span className="flex-1" />
        <IconButton label="처음부터 다시" disabled={!ready} onClick={startOver}>
          <RotateCcw aria-hidden="true" />
        </IconButton>
        {!challenge && (
          <TextButton primary disabled={!ready || race !== null} aria-expanded={open === "race"} onClick={() => toggle("race")}>
            <Flag aria-hidden="true" />
            <span className="max-sm:hidden">세대</span> 대결
          </TextButton>
        )}
      </footer>

      {editing && view && (
        <Editor
          creature={view.plan.creature}
          limits={challenge ? { nodes: challenge.stage.maxNodes, muscles: challenge.stage.maxMuscles } : undefined}
          onStart={(creature) => {
            if (challenge && !obeys(creature, challenge.stage)) return;
            startWith(creature);
          }}
          onSave={(creature) => {
            const problem = saveCreature(creature);
            say(problem ? "저장하지 못했어요. 오래된 생명체를 지워 주세요." : `“${creature.name}”를 저장했어요.`);
            setCreaturesKey((key) => key + 1);
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
}
