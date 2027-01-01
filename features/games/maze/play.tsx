"use client";

import { ArrowRight, Heart, ImageDown, Play as PlayIcon, Pause, RotateCcw, Shield, Zap, Eye } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Synth } from "@/engines/audio/synth";
import type { Direction, Maze } from "@/engines/maze/maze";
import type { GearKind } from "@/engines/maze/world";
import { shareFile } from "@/features/lab/gravity/share";
import { cn } from "@/lib/utils";
import { playEnd, playStart } from "@/lib/track";
import { Joystick } from "../joystick";
import { useImmersion } from "../shell";
import { IconButton, Pad, Portrait, Segments, TextButton } from "./controls";
import { dailyRecipe, dateKey } from "./daily";
import { KEYS, towards, watchTouch } from "./input";
import { duelLevel, type Level } from "./levels";
import { createPlaySession, rivalInfo, type Hud, type PlaySession, type PlayView, type Setup } from "./play-session";
import { levelKey, readRecords, saveDaily, saveDuel, saveSurvival, type Records } from "./records";
import type { Settings } from "./settings";
import { resultCard } from "./share";
import { createMazeSound } from "./sound";

export type PlayMode = "duel" | "survival" | "daily" | "custom";
const GEAR: Record<GearKind, [string, string]> = {
  ice: ["얼음", "막힐 때까지 미끄러져요"],
  key: ["열쇠와 문", "열쇠를 먼저 주워야 문이 열려요"],
  portal: ["포털", "들어가면 짝이 되는 포털로 나와요"],
  oneway: ["일방통행", "화살표 쪽으로만 지나가요"],
  gate: ["여닫이 문", "박자에 맞춰 열리고 닫혀요"],
};
const seconds = (value: number) => `${value.toFixed(1)}초`;
const clock = (value: number) => `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, "0")}.${Math.floor((value * 10) % 10)}`;
const milliseconds = (value: number) => (value < 0.01 ? "0.01ms보다 짧아요" : `${value.toFixed(value < 1 ? 2 : 1)}ms`);
const factsOf = (mode: PlayMode, setup: Setup) => ({ mode, ...(setup.mode === "duel" && { stage: setup.level, difficulty: setup.difficulty }) });
const freshSeed = () => Math.floor(Math.random() * 2 ** 31);

export function Play({ mode, settings, onSettings, synth, custom, onExit, covered, onMessage }: { mode: PlayMode; settings: Settings; onSettings: (change: Partial<Settings>) => void; synth: Synth | null; custom: { maze: Maze; level: Level } | null; /** 만든 미로를 풀다가 편집기로 돌아간다. */ onExit?: () => void; covered: boolean; onMessage: (text: string) => void }) {
  const boardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sessionRef = useRef<PlaySession | null>(null);
  const settingsRef = useRef(settings);
  const [view, setView] = useState<PlayView | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [stick, setStick] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const [records, setRecords] = useState<Records | null>(null);
  const [started, setStarted] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [coarse, setCoarse] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const today = useRef("");
  const { vision, difficulty } = settings;
  const reached = records?.level[levelKey(vision, difficulty)] ?? 1;
  const level = Math.min(picked ?? reached, reached);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const onEnd = useCallback(
    (ended: PlayView) => {
      const { setup, report } = ended;
      if (ended.survival) playEnd("fail", { stage: ended.survival.stage, score: ended.survival.score, failPoint: "caught" });
      else playEnd(report && !report.won && setup.mode === "duel" ? "fail" : "complete", { failPoint: "rival_first" });
      if (setup.mode === "duel" && report) setRecords(saveDuel(setup.level, setup.vision, setup.difficulty, report.won));
      else if (setup.mode === "survival" && ended.survival) {
        const saved = saveSurvival(ended.survival);
        setRecords(saved.records);
        setIsNew(saved.isNew && ended.survival.score > 0);
      } else if (mode === "daily" && report) {
        const saved = saveDaily(today.current, report.time, report.moved);
        setRecords(saved.records);
        setIsNew(saved.isNew);
      }
    },
    [mode],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const board = boardRef.current;
    if (!canvas || !board || !synth) return;
    const session = createPlaySession(canvas, { sound: createMazeSound(synth), onView: setView, onHud: setHud, onEnd, calm: matchMedia("(prefers-reduced-motion: reduce)").matches });
    sessionRef.current = session;
    setRecords(readRecords());
    setCoarse(matchMedia("(pointer: coarse)").matches);
    session.showcase();
    const unwatch = watchTouch(canvas, session, () => settingsRef.current.touch, setStick);
    const eye = new IntersectionObserver(([entry]) => session.setVisible(entry.isIntersecting && !document.hidden));
    eye.observe(board);
    const onVisibility = () => session.setVisible(!document.hidden);
    const letGo = () => session.letGo();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", letGo);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", letGo);
      eye.disconnect();
      unwatch();
      session.dispose();
      sessionRef.current = null;
      setStarted(false);
      setView(null);
      setHud(null);
    };
  }, [synth, onEnd]);

  const begin = useCallback((setup: Setup) => {
    synth?.unlock();
    setIsNew(false);
    setStarted(true);
    playStart(factsOf(mode, setup));
    sessionRef.current?.begin(setup);
    boardRef.current?.focus({ preventScroll: true });
  }, [synth, mode]);

  const start = useCallback(
    (at?: number) => {
      if (mode === "duel") begin({ mode: "duel", level: at ?? level, vision, difficulty, seed: freshSeed() });
      else if (mode === "survival") begin({ mode: "survival", seed: freshSeed() });
      else if (mode === "daily") {
        today.current = dateKey(new Date());
        const recipe = dailyRecipe(today.current);
        begin({ mode: "solo", level: { recipe, vision: "full", range: Infinity, rival: null }, seed: recipe.seed });
      } else if (custom) begin({ mode: "solo", level: custom.level, maze: custom.maze, seed: 1 });
    },
    [mode, begin, level, vision, difficulty, custom],
  );
  const retry = useCallback(() => {
    if (view?.setup.mode === "survival") start();
    else {
      setIsNew(false);
      if (view) playStart(factsOf(mode, view.setup));
      sessionRef.current?.retry();
      boardRef.current?.focus({ preventScroll: true });
    }
  }, [view, start, mode]);

  // 편집기에서 넘어오면 바로 시작한다.
  useEffect(() => {
    if (mode !== "custom" || !custom || !synth) return;
    const id = requestAnimationFrame(() => {
      setStarted(true);
      playStart({ mode: "custom" });
      sessionRef.current?.begin({ mode: "solo", level: custom.level, maze: custom.maze, seed: 1 });
      boardRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [mode, custom, synth]);
  const menu = useCallback(() => {
    if (onExit) return onExit();
    setStarted(false);
    sessionRef.current?.showcase();
  }, [onExit]);

  const { phase } = view ?? {};
  const playing = started && (phase === "count" || phase === "run");
  const ended = started && phase === "over";
  useImmersion(playing, useCallback(() => sessionRef.current?.pause(true), []));

  // 설정이나 다른 판이 화면을 덮으면 멈춘다.
  useEffect(() => {
    if (covered && playing) sessionRef.current?.pause(true);
  }, [covered, playing]);

  // 방향키로 페이지가 움직이지 않게 노는 동안에만 가로챈다.
  useEffect(() => {
    if (!started || covered) return;
    const onKey = (event: KeyboardEvent) => {
      const session = sessionRef.current;
      const target = event.target as HTMLElement;
      if (!session || event.ctrlKey || event.metaKey || event.altKey || target.closest("input, select, textarea")) return;
      const direction = KEYS[event.code];
      const down = event.type === "keydown";
      if (direction && (playing || !down)) {
        if (playing) event.preventDefault();
        if (down && !event.repeat) session.press(direction);
        else if (!down) session.release(direction);
      } else if (!down || event.repeat) return;
      else if (event.code === "Space" && phase !== "over" && !target.closest("button, a")) {
        event.preventDefault();
        session.pause(phase !== "paused");
      } else if (event.code === "KeyR") {
        event.preventDefault();
        retry();
      } else if ((event.code === "KeyE" || event.code === "ShiftLeft") && view?.setup.mode === "survival") session.drop();
      else if (event.code === "Enter" && phase === "over" && !target.closest("button, a")) {
        event.preventDefault();
        if (view?.setup.mode === "duel" && view.report?.won) start(view.setup.level + 1);
        else retry();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, [started, covered, playing, phase, view, retry, start]);

  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const panel = resultRef.current;
    const board = boardRef.current;
    if (!ended || !panel || !board) return;
    const wide = board.clientWidth > 700;
    sessionRef.current?.setInset({ top: 0, right: wide ? panel.offsetWidth + 24 : 0, bottom: wide ? 0 : panel.offsetHeight + 16, left: 0 });
    panel.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [ended]);

  const picture = async (tall: boolean) => {
    const arena = sessionRef.current?.arena;
    if (!arena?.report || !view) return;
    const { report } = arena;
    const title = mode === "daily" ? `오늘의 미로 ${today.current}` : view.setup.mode === "duel" ? `${view.setup.level}단계 ${report.won ? "승리" : "패배"}` : report.won ? "도착" : "패배";
    const lines: [string, string][] = [
      ["시간", seconds(report.time)],
      ["걸은 칸", `${report.moved}칸`],
      ["가장 짧은 길", `${report.shortest}칸`],
      ...(report.won ? ([["경로 효율", `${Math.round(report.efficiency * 100)}%`]] as [string, string][]) : []),
      ...(view.rival ? ([[view.rival.name, seconds(report.rivalTime)]] as [string, string][]) : []),
    ];
    try {
      await shareFile(await resultCard(arena, title, lines, tall), `okto-maze-${mode === "daily" ? today.current : Date.now()}.png`);
    } catch {
      onMessage("그림을 만들지 못했어요.");
    }
  };

  const survival = hud?.survival;
  const showStick = started && coarse && settings.touch === "stick" && !ended;
  const lean = useRef<Direction | 0>(0);
  const tilt = (x: number, y: number) => {
    const next = Math.hypot(x, y) > 0.35 ? towards(x, y) : 0;
    if (next === lean.current) return;
    if (lean.current) sessionRef.current?.release(lean.current);
    if (next) sessionRef.current?.press(next);
    lean.current = next;
  };
  const showPad = started && coarse && settings.touch === "pad" && !ended;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {started && view && hud && (
        <div className="flex min-h-[52px] items-center gap-x-4 border-b border-white/10 px-3.5 text-sm">
          {survival ? (
            <>
              <span className="font-extrabold tabular-nums">{survival.stage}단계</span>
              <span className="flex gap-0.5" role="img" aria-label={`목숨 ${survival.lives}개`}>
                {[0, 1, 2].map((i) => (
                  <Heart key={i} aria-hidden="true" className={cn("size-[18px]", i < survival.lives ? "fill-[#FF526F] text-[#FF526F]" : "text-white/35")} />
                ))}
              </span>
              <span className="tabular-nums">
                조각 <b>{survival.cores}</b>/{survival.needed}
              </span>
              <span className={cn("tabular-nums max-sm:hidden", survival.chased && "font-bold text-[#FF9BAD]")}>{survival.chased ? "들켰어요" : "추격자"} {survival.threat}칸</span>
              <span className="ml-auto flex items-center gap-3 tabular-nums">
                {survival.eye > 0 && (
                  <span className="flex items-center gap-1">
                    <Eye aria-label="넓은 시야" className="size-4 text-[#78D6FF]" />
                    {Math.ceil(survival.eye)}
                  </span>
                )}
                {survival.bolt > 0 && (
                  <span className="flex items-center gap-1">
                    <Zap aria-label="빨라짐" className="size-4 text-[#FFE36E]" />
                    {Math.ceil(survival.bolt)}
                  </span>
                )}
                <b>{survival.score}점</b>
              </span>
            </>
          ) : (
            <>
              {view.setup.mode === "duel" && <span className="font-extrabold tabular-nums">{view.setup.level}단계</span>}
              {mode === "daily" && <span className="font-extrabold">{today.current}</span>}
              <span className="font-bold tabular-nums">{clock(hud.time)}</span>
              {view.rival && hud.rival && (
                <span className="ml-auto flex min-w-0 items-center gap-1.5">
                  <Portrait look={view.rival.look} color={view.rival.color} className="size-9" />
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate font-bold">{view.rival.name}</span>
                    <span className="block truncate text-[13px] tabular-nums text-[#B9C1D9]">
                      {hud.rival.state === "waiting" ? "준비 중" : hud.rival.state === "thinking" ? `생각하는 중, ${hud.rival.examined}칸 살펴봄` : hud.rival.progress > 0 ? `걷는 중, ${Math.min(100, Math.round(hud.rival.progress * 100))}%` : `걷는 중, ${hud.rival.moved}칸`}
                    </span>
                  </span>
                </span>
              )}
              {!view.rival && <span className="ml-auto tabular-nums">{hud.moved}칸</span>}
            </>
          )}
          {(phase === "run" || phase === "count") && (
            <IconButton label="잠시 멈추기" className="-mr-2" onClick={() => sessionRef.current?.pause(true)}>
              <Pause aria-hidden="true" />
            </IconButton>
          )}
        </div>
      )}
      <div
        ref={boardRef}
        tabIndex={0}
        role="application"
        aria-label="미로. 방향키나 WASD로 움직이고, 스페이스로 멈추고, R로 같은 미로를 다시 시작해요."
        className="relative min-h-0 flex-1 overflow-hidden outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-lime"
      >
        <canvas ref={canvasRef} className={cn("absolute inset-0 size-full select-none", started && "touch-none")} />
        {started && phase === "count" && view?.level?.recipe.gears?.length ? (
          <ul className="pointer-events-none absolute inset-x-3 bottom-3 mx-auto w-fit max-w-[calc(100%-24px)] space-y-1 rounded-control bg-[#101521]/95 px-4 py-2.5 text-sm">
            {view.level.recipe.gears.map((kind) => (
              <li key={kind}>
                <b className="mr-1.5">{GEAR[kind][0]}</b>
                {GEAR[kind][1]}
              </li>
            ))}
          </ul>
        ) : null}
        {stick && (
          <span aria-hidden="true" className="pointer-events-none absolute size-[104px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/30 bg-white/5" style={{ left: stick.x, top: stick.y }}>
            <span className="absolute left-1/2 top-1/2 size-12 rounded-full bg-lime/90" style={{ transform: `translate(calc(-50% + ${stick.dx}px), calc(-50% + ${stick.dy}px))` }} />
          </span>
        )}
        {started && phase === "count" && hud && hud.count > 0 && (
          <p aria-live="assertive" className="pointer-events-none absolute inset-x-0 top-[12%] text-center text-[84px] font-extrabold leading-none [text-shadow:0_4px_28px_rgba(8,11,20,0.95)]">
            {hud.count}
          </p>
        )}
        {started && phase === "paused" && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#080B14]/70">
            <div className="w-[min(280px,calc(100%-32px))] space-y-2 rounded-cover border border-white/15 bg-[#101521] p-4">
              <h2 className="pb-1 text-center text-lg font-bold">잠시 멈췄어요</h2>
              <TextButton primary className="w-full" onClick={() => { sessionRef.current?.pause(false); boardRef.current?.focus({ preventScroll: true }); }}>
                <PlayIcon aria-hidden="true" />
                이어서 하기
              </TextButton>
              <TextButton className="w-full" onClick={retry}>
                <RotateCcw aria-hidden="true" />
                처음부터
              </TextButton>
              <TextButton className="w-full" onClick={menu}>
                {onExit ? "고치러 가기" : "그만하기"}
              </TextButton>
            </div>
          </div>
        )}
        {!started && view && mode !== "custom" && <Intro mode={mode} settings={settings} onSettings={(change) => { setPicked(null); onSettings(change); }} level={level} reached={reached} onLevel={setPicked} records={records} onStart={() => start()} coarse={coarse} />}
        {ended && view && (
          <div ref={resultRef} className="absolute bottom-3 right-3 max-h-[calc(100%-24px)] w-[min(340px,calc(100%-24px))] overflow-y-auto rounded-cover border border-white/15 bg-[#101521]/[0.97] p-4 shadow-[0_18px_50px_rgba(0,0,0,0.55)]">
            <Result view={view} mode={mode} isNew={isNew} records={records} date={today.current} onNext={() => view.setup.mode === "duel" && start(view.setup.level + 1)} onRetry={retry} onFresh={() => start(view.setup.mode === "duel" ? view.setup.level : undefined)} onPicture={picture} onMenu={menu} />
          </div>
        )}
        {showStick && <Joystick side={settings.hand} tint="#CFFF70" onMove={tilt} />}
        {showPad && (
          <div className={cn("absolute bottom-3", settings.hand === "right" ? "right-3" : "left-3")}>
            <Pad onPress={(direction) => sessionRef.current?.press(direction)} onRelease={(direction) => sessionRef.current?.release(direction)} />
          </div>
        )}
        {started && survival && !ended && phase !== "paused" && (
          <button
            type="button"
            disabled={survival.blocks < 1}
            onPointerDown={(event) => {
              event.preventDefault();
              sessionRef.current?.drop();
            }}
            onClick={(event) => event.detail === 0 && sessionRef.current?.drop()}
            className={cn("absolute bottom-4 flex h-14 items-center gap-2 rounded-[16px] border border-white/20 bg-[#141B30]/95 px-4 text-sm font-bold disabled:opacity-45", settings.hand === "right" && (showPad || showStick) ? "left-4" : settings.hand === "left" && !showPad && !showStick ? "left-4" : "right-4")}
          >
            <Shield aria-hidden="true" className="size-5 text-[#FF944D]" />
            장애물 {survival.blocks}
            {!coarse && <kbd className="rounded bg-white/15 px-1.5 font-sans text-[13px]">E</kbd>}
          </button>
        )}
      </div>
    </div>
  );
}

function Intro({ mode, settings, onSettings, level, reached, onLevel, records, onStart, coarse }: { mode: PlayMode; settings: Settings; onSettings: (change: Partial<Settings>) => void; level: number; reached: number; onLevel: (level: number) => void; records: Records | null; onStart: () => void; coarse: boolean }) {
  const rival = rivalInfo(duelLevel(level, settings.vision, settings.difficulty, 1))!;
  const date = dateKey(new Date());
  const best = records?.daily[date];
  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-[#080B14]/60 p-3">
      <div className="w-[min(400px,100%)] space-y-3 rounded-cover border border-white/15 bg-[#101521]/[0.96] p-5 shadow-[0_18px_60px_rgba(0,0,0,0.6)]">
        {mode === "duel" && (
          <>
            <h2 className="text-[22px] font-extrabold leading-tight">인간은 AI보다 빠를까?</h2>
            <Segments label="보이는 곳" value={settings.vision} onChange={(vision) => onSettings({ vision })} options={[{ id: "full", label: "미로 전체" }, { id: "limited", label: "내 주변만" }]} />
            <Segments label="상대의 빠르기" value={settings.difficulty} onChange={(difficulty) => onSettings({ difficulty })} options={[{ id: "easy", label: "느긋하게" }, { id: "normal", label: "보통" }, { id: "hard", label: "빠르게" }]} />
            <div className="flex items-center gap-3 rounded-control bg-white/[0.07] p-3">
              <Portrait look={rival.look} color={rival.color} className="size-14" />
              <p className="min-w-0 text-sm leading-snug">
                <span className="block font-bold">{rival.name}</span>
                {rival.trait}
              </p>
            </div>
            {settings.vision === "limited" && <p className="text-[13px] leading-snug text-[#B9C1D9]">상대도 똑같이 앞의 네 칸까지만 봐요. 가 보지 않은 길은 모르는 채로 길을 다시 짜요.</p>}
            {reached > 1 && (
              <div className="flex items-center justify-between text-sm">
                <span>
                  도전할 단계 <span className="text-[#B9C1D9]">(최고 {reached})</span>
                </span>
                <span className="flex items-center gap-1">
                  <TextButton aria-label="한 단계 낮추기" disabled={level <= 1} onClick={() => onLevel(level - 1)} className="w-11 px-0">
                    −
                  </TextButton>
                  <b className="w-9 text-center tabular-nums">{level}</b>
                  <TextButton aria-label="한 단계 높이기" disabled={level >= reached} onClick={() => onLevel(level + 1)} className="w-11 px-0">
                    +
                  </TextButton>
                </span>
              </div>
            )}
          </>
        )}
        {mode === "survival" && (
          <>
            <h2 className="text-[22px] font-extrabold leading-tight">쫓기는 미로</h2>
            <p className="text-sm leading-relaxed">조각을 모두 모으면 출구가 열려요. 추격자는 복도로 이어진 곳을 보고, 가까운 발소리를 들어요. 모퉁이를 돌아 눈을 피하세요.</p>
            <ul className="grid grid-cols-3 gap-2 text-center text-[13px] leading-tight">
              <li className="rounded-control bg-white/[0.07] p-2.5">
                <Eye aria-hidden="true" className="mx-auto mb-1 size-5 text-[#78D6FF]" />
                멀리 보기
              </li>
              <li className="rounded-control bg-white/[0.07] p-2.5">
                <Zap aria-hidden="true" className="mx-auto mb-1 size-5 text-[#FFE36E]" />
                빨라지기
              </li>
              <li className="rounded-control bg-white/[0.07] p-2.5">
                <Shield aria-hidden="true" className="mx-auto mb-1 size-5 text-[#FF944D]" />
                길 막기
              </li>
            </ul>
            {records?.survival && (
              <p className="text-sm">
                내 최고 <b className="tabular-nums">{records.survival.score}점</b>, {records.survival.stage}단계
              </p>
            )}
          </>
        )}
        {mode === "daily" && (
          <>
            <h2 className="text-[22px] font-extrabold leading-tight">오늘의 미로</h2>
            <p className="text-sm leading-relaxed">
              {date}의 미로는 누구에게나 똑같아요. 한국 시각으로 아침 9시에 바뀌어요. 여러 번 풀 수 있고 가장 빠른 기록이 이 브라우저에 남아요.
            </p>
            <p className="text-sm">{best ? <>오늘 내 기록 <b className="tabular-nums">{seconds(best.time)}</b>, {best.tries}번 도전</> : "아직 오늘 기록이 없어요."}</p>
          </>
        )}
        <TextButton primary className="h-12 w-full text-base" onClick={onStart}>
          <PlayIcon aria-hidden="true" />
          {mode === "duel" ? `${level}단계 시작` : "시작"}
        </TextButton>
        <p className="text-center text-[13px] text-[#B9C1D9]">{coarse ? { swipe: "가고 싶은 쪽으로 밀면 갈림길까지 달려요", pad: "화면의 방향키를 눌러요", stick: "조이스틱을 가고 싶은 쪽으로 기울여요" }[settings.touch] : "방향키나 WASD로 움직여요"}</p>
      </div>
    </div>
  );
}

function Row({ name, small, children }: { name: string; /** 좁은 화면에서는 뺀다. */ small?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3 py-[3px] max-sm:py-0.5", small && "max-sm:hidden")}>
      <dt className="text-[#B9C1D9]">{name}</dt>
      <dd className="text-right font-bold tabular-nums">{children}</dd>
    </div>
  );
}

function Result({ view, mode, isNew, records, date, onNext, onRetry, onFresh, onPicture, onMenu }: { view: PlayView; mode: PlayMode; isNew: boolean; records: Records | null; date: string; onNext: () => void; onRetry: () => void; onFresh: () => void; onPicture: (tall: boolean) => void; onMenu: () => void }) {
  const { report, rival, setup, survival, measured } = view;
  if (survival)
    return (
      <div role="status" className="space-y-3">
        <h2 className="text-xl font-extrabold">{survival.stage}단계에서 잡혔어요</h2>
        <dl className="text-sm">
          <Row name="점수">{survival.score}점</Row>
          <Row name="버틴 시간">{clock(survival.time)}</Row>
          {records?.survival && <Row name="내 최고">{records.survival.score}점</Row>}
        </dl>
        {isNew && <p className="text-sm font-bold text-lime">내 최고 기록이에요.</p>}
        <TextButton primary className="w-full" onClick={onRetry}>
          <RotateCcw aria-hidden="true" />
          다시 하기
        </TextButton>
        <TextButton className="w-full" onClick={onMenu}>처음으로</TextButton>
      </div>
    );
  if (!report) return null;
  const gap = rival ? report.rivalTime - report.time : 0;
  return (
    <div role="status" className="space-y-3">
      <div>
        <h2 className="text-xl font-extrabold leading-tight">{!rival ? `${seconds(report.time)}에 도착했어요` : report.won ? `${seconds(gap)} 먼저 도착했어요` : `${rival.name}에게 졌어요`}</h2>
        {!report.won && (
          <p className="mt-0.5 text-sm [word-break:keep-all]">
            출구까지 {report.remaining}칸 남아 있었어요. {report.deadEnds > 1 ? `막다른 길에 ${report.deadEnds}번 들어갔어요. 출구에서 거꾸로 길을 더듬어 보세요.` : "움직이면서 다음 갈림길을 미리 보세요."}
          </p>
        )}
        {isNew && <p className="mt-0.5 text-sm font-bold text-lime">{mode === "daily" ? "오늘의 내 최고 기록이에요." : "내 최고 기록이에요."}</p>}
      </div>
      <div className="space-y-2">
        {setup.mode === "duel" && report.won ? (
          <TextButton primary className="w-full" onClick={onNext}>
            {setup.level + 1}단계로
            <ArrowRight aria-hidden="true" />
          </TextButton>
        ) : (
          <TextButton primary className="w-full" onClick={onRetry}>
            <RotateCcw aria-hidden="true" />
            같은 미로 다시
          </TextButton>
        )}
        <div className="flex gap-1.5 [&>button]:flex-1 [&>button]:px-2">
          {setup.mode === "duel" && <TextButton onClick={report.won ? onRetry : onFresh}>{report.won ? "한 번 더" : "다른 미로"}</TextButton>}
          <TextButton onClick={() => onPicture(false)}>
            <ImageDown aria-hidden="true" />
            결과 그림
          </TextButton>
          <TextButton onClick={onMenu}>{mode === "custom" ? "고치러 가기" : "처음으로"}</TextButton>
        </div>
      </div>
      <dl className="text-sm">
        <Row name="내 시간">{seconds(report.time)}</Row>
        <Row name="걸은 칸 / 가장 짧은 길">
          {report.moved} / {report.shortest}
        </Row>
        {report.won && (
          <Row name="경로 효율">
            {Math.round(report.efficiency * 100)}%{report.waste > 0 && `, ${report.waste}칸 더 걸음`}
          </Row>
        )}
        <Row name="막다른 길에 들어간 횟수">{report.deadEnds}번</Row>
        {mode === "daily" && records?.daily[date] && <Row name="오늘 내 최고">{seconds(records.daily[date].time)}</Row>}
      </dl>
      {rival && (
        <dl className="border-t border-white/10 pt-2 text-sm">
          <Row name={`${rival.name}의 시간`}>{seconds(report.rivalTime)}</Row>
          <Row name="생각 / 이동">
            {seconds(report.rivalThinking)} / {seconds(report.rivalTime - report.rivalThinking)}
          </Row>
          <Row small name="걸은 칸">{report.rivalMoved}칸</Row>
          {measured > 0 && <Row name="실제 계산 시간">{milliseconds(measured)}</Row>}
          {measured > 0 && <p className="pt-1 text-[13px] leading-snug max-sm:hidden text-[#B9C1D9]">생각하는 시간은 눈으로 볼 수 있게 늘린 것이에요.</p>}
        </dl>
      )}
    </div>
  );
}
