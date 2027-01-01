"use client";

import { ArrowLeft, Check, LayoutGrid, Lightbulb, Maximize, Minimize, Pause, Play, Redo2, RotateCcw, Settings2, Share2, Trash2, Undo2 } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { SoundToggle } from "@/components/content/sound-toggle";
import type { Synth } from "@/engines/audio/synth";
import { specialText } from "@/engines/ink/level";
import { build, clampPart, GROUNDS, openMade, packMade, PARTS, START, type Made, type PartId } from "@/engines/ink/maker";
import { INKS, type InkId } from "@/engines/ink/materials";
import { PHYSICS } from "@/engines/ink/replay";
import { cn } from "@/lib/utils";
import { shareLink } from "@/lib/short-links";
import { isPlaying, playEnd, playStart, shared } from "@/lib/track";
import { useImmersion, useStage } from "../shell";
import { createVoice } from "../voice";
import { DressPage, LosePanel, MapPage, MarksPage, ModesPage, Palette, PickPage, SetPage, WinPanel, type ModeId, type Page, type Share } from "./panels";
import { allStars, dareLink, DEFAULT, empty, nextOf, opened, read, readDare, STORY, today, write, type Dare, type Saved, type Settings } from "./records";
import { createSession, type Board, type Edges, type Gauge, type HintNote, type Phase, type Result, type Session } from "./session";
import { chaos, daily, endless, following, least, one, own, party, story, type Task } from "./tasks";
import { Dot, InkMark, Logo, PAPER, Portrait, Push, Star } from "./ui";

const calmNow = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const save = (blob: Blob, name: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
const seedNow = () => 1 + Math.floor(Math.random() * 9e8);
const WORK = "okto:ink-hero-made";
const readWork = (): Made => {
  try {
    return openMade(localStorage.getItem(WORK) ?? "") ?? START;
  } catch {
    return START;
  }
};
interface Duel {
  seed: number;
  round: number;
  score: [number, number];
  first: Result | null;
}

export function InkHero() {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const session = useRef<Session | null>(null);
  const synth = useRef<Synth | null>(null);
  const parts = useRef<Record<string, HTMLElement | null>>({});
  const bind = (name: string) => (node: HTMLElement | null) => void (parts.current[name] = node);
  const [phase, setPhase] = useState<Phase>("menu");
  const [page, setPage] = useState<Page>("home");
  const [settings, setSettings] = useState<Settings>(DEFAULT);
  const [saved, setSaved] = useState<Saved>(empty);
  // 날짜는 미리 만든 화면에 넣을 수 없어 저장된 기록을 읽을 때 함께 읽는다.
  const [day, setDay] = useState("");
  const [task, setTask] = useState<Task | null>(null);
  const [board, setBoard] = useState<Board>({ strokes: 0, undo: false, redo: false });
  const [ink, setInk] = useState<InkId>("normal");
  const [result, setResult] = useState<Result | null>(null);
  const [hint, setHint] = useState<HintNote | null>(null);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const [note, setNote] = useState("");
  const [recording, setRecording] = useState(false);
  const [wide, setWide] = useState(false);
  const [low, setLow] = useState(false);
  const frame = useStage(root);
  const { enter, immersed } = frame;
  const active = phase === "draw" || phase === "run" || phase === "edit" || phase === "replay";
  useImmersion(active, useCallback(() => session.current?.pause(), []));
  // 나갔다가 이어서 하면 단계가 바뀌는 순간 다시 화면을 채운다.
  useEffect(() => {
    if (active) enter();
  }, [active, phase, enter]);
  const [dare, setDare] = useState<Dare | null>(null);
  const [made, setMade] = useState<Made>(START);
  const [tool, setTool] = useState<PartId>("rock");
  const [picked, setPicked] = useState(-1);
  const [duel, setDuel] = useState<Duel | null>(null);
  const [guestMade, setGuestMade] = useState<Made | null>(null);
  const [failed, setFailed] = useState(false);
  const work = useRef({ made, tool, picked, drag: false });
  useEffect(() => {
    work.current = { ...work.current, made, tool, picked };
  }, [made, tool, picked]);

  const layout = useCallback(() => {
    const box = stage.current;
    const at = session.current;
    if (!box?.clientWidth || !at) return;
    const { clientWidth: w, clientHeight: h } = box;
    const flat = w > h * 1.12;
    setWide(flat);
    setLow(h < 520);
    const now = at.phase;
    const side = Math.min(236, Math.max(168, w * 0.245));
    const edge: Edges = flat
      ? now === "menu" ? { top: 6, bottom: 0, left: Math.min(400, w * 0.44), right: 0 } : now === "result" && at.sim.status === "won" ? { top: 6, bottom: 0, left: 0, right: Math.min(400, w * 0.46) } : { top: 6, bottom: 0, left: side, right: side }
      : now === "result" && at.sim.status === "won" ? { top: 12, bottom: Math.min(270, h * 0.36), left: 0, right: 0 } : now === "menu" ? { top: 118, bottom: 208, left: 0, right: 0 } : now === "edit" ? { top: 60, bottom: 178, left: 0, right: 0 } : { top: 116, bottom: at.task.level.inks.length > 1 ? 126 : 74, left: 0, right: 0 };
    at.resize(w, h, edge);
  }, []);
  // 단계가 바뀌면 조작부의 자리도 바뀐다.
  useLayoutEffect(layout, [layout, phase, task, immersed, frame.full]);

  const change = (next: Partial<Settings>) => {
    const after = { ...settings, ...next };
    setSettings(after);
    write({ settings: after });
    synth.current?.setVolume(after.volume);
    synth.current?.setMuted(after.muted);
    session.current?.apply(after, calmNow());
  };
  const remake = useCallback((next: Made, at = -1, whole = false) => {
    const m = { ...next, solved: 0 };
    work.current = { ...work.current, made: m, picked: at };
    setMade(m);
    setPicked(at);
    const p = m.parts[at];
    session.current?.edit(build(m), p ? { x: p.x, y: p.y, r: 0.75 } : null, whole);
    try {
      localStorage.setItem(WORK, packMade(m));
    } catch {
      // 저장하지 못해도 계속 만들 수 있다.
    }
  }, []);
  const editAt = useCallback((at: { x: number; y: number; down: boolean; up: boolean }) => {
    const w = work.current;
    const { parts: list } = w.made;
    if (at.up) return void (w.drag = false);
    if (at.down) {
      const found = list.findIndex((p) => Math.hypot(p.x - at.x, p.y - at.y) < 0.75);
      if (found >= 0) {
        w.drag = true;
        return remake(w.made, found);
      }
      const kind = PARTS.find((p) => p.id === w.tool)!;
      const same = list.findIndex((p) => p.id === w.tool);
      const part = clampPart({ id: w.tool, x: at.x, y: at.y });
      w.drag = true;
      // 더 놓을 수 없으면 있던 것을 옮긴다.
      if (list.filter((p) => p.id === w.tool).length >= kind.most) return remake({ ...w.made, parts: list.map((p, i) => (i === same ? { ...p, x: part.x, y: part.y } : p)) }, same);
      return remake({ ...w.made, parts: [...list, part] }, list.length);
    }
    if (w.drag && list[w.picked]) remake({ ...w.made, parts: list.map((p, i) => (i === w.picked ? clampPart({ ...p, x: at.x, y: at.y }) : p)) }, w.picked);
  }, [remake]);

  useEffect(() => {
    if (!canvas.current || !stage.current) return;
    const voice = createVoice();
    const kept = read();
    const begin = { ...DEFAULT, ...kept.settings };
    voice.setVolume(begin.volume);
    voice.setMuted(begin.muted);
    let made: Session;
    try {
      made = createSession(
        canvas.current,
        {
          onPhase: setPhase,
          onTask: (t) => {
            setTask(t);
            setInk(t.level.inks[0]);
          },
          onBoard: setBoard,
          onGauge: (g) => paint(parts.current, g),
          onResult: (r) => {
            setNote("");
            setResult(r);
            playEnd(r.won ? "complete" : "fail", { score: r.stars, failPoint: r.why });
            if (r.task.mode === "make" && r.won)
              setMade((m) => {
                const next = { ...m, solved: r.ink };
                work.current.made = next;
                try {
                  localStorage.setItem(WORK, packMade(next));
                } catch {
                  // 위와 같다.
                }
                return next;
              });
          },
          onSaved: (next) => {
            setSaved(next);
            setDay(today());
          },
          onHint: setHint,
          onToast: (text) => setToast({ text, id: performance.now() }),
          onReplay: ({ recording: on, file }) => {
            setRecording(on);
            if (file) save(file, `ink-hero.${file.type.includes("mp4") ? "mp4" : "webm"}`);
          },
          onEdit: editAt,
        },
        voice,
      );
    } catch {
      setFailed(true);
      return;
    }
    setSettings(begin);
    setSaved(kept);
    setDay(today());
    setMade(readWork());
    setDare(readDare(location.search));
    setGuestMade(openMade(new URLSearchParams(location.search).get("made") ?? ""));
    made.apply(begin, calmNow());
    session.current = made;
    synth.current = voice;
    made.begin();
    layout();
    const sizes = new ResizeObserver(layout);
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
  }, [editAt, layout]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const focus = useCallback(() => {
    enter();
    root.current?.focus({ preventScroll: true });
  }, [enter]);
  const start = useCallback((next: Task) => {
    focus();
    setResult(null);
    setPage("home");
    session.current?.wake();
    playStart({ mode: next.mode, stage: next.no });
    session.current?.start(next);
  }, [focus]);
  const menu = useCallback((to: Page = "home") => {
    setPage(to);
    setDuel(null);
    setResult(null);
    session.current?.menu();
  }, []);
  const edit = useCallback((next?: Made) => {
    focus();
    setResult(null);
    session.current?.wake();
    const m = next ?? work.current.made;
    setMade(m);
    work.current = { ...work.current, made: m, picked: -1 };
    setPicked(-1);
    session.current?.edit(build(m), null, true);
  }, [focus]);
  const mode = (id: ModeId) => {
    if (id === "one" || id === "least") setPage(id);
    else if (id === "endless") start(endless(seedNow(), 1));
    else if (id === "chaos") start(chaos(seedNow()));
    else if (id === "make") edit();
    else {
      const seed = seedNow();
      setDuel({ seed, round: 1, score: [0, 0], first: null });
      start(party(seed, 1, 0));
    }
  };
  const accept = (d: Dare) => {
    const base = d.day ? daily(d.day) : d.seed ? endless(d.seed, d.depth ?? 1) : story(d.stage!);
    start({ ...base, ...(d.ink ? { rival: { ink: d.ink, code: d.code } } : {}) });
    setDare(null);
  };
  const again = useCallback((keep: boolean) => {
    const at = session.current;
    if (!at) return;
    focus();
    setResult(null);
    // 그리던 것을 지우고 다시 그리는 것은 같은 판이다.
    if (!isPlaying()) playStart({ mode: at.task.mode, stage: at.task.no });
    if (at.task.mode === "chaos") at.start(chaos(seedNow()));
    else if (keep) at.retry();
    else at.fresh();
  }, [focus]);
  const next = result && following(result.task);
  const go = result?.won && result.task.mode !== "party" && result.task.mode !== "make" ? (next ? () => start(next) : result.task.no === "15" && opened(saved, "D1") ? () => start(story("D1")) : null) : null;
  const pickInk = useCallback((id: InkId) => {
    setInk(id);
    session.current?.setInk(id);
  }, []);
  // 둘이서: 두 사람이 모두 그린 뒤에 셈한다.
  const turn = () => {
    if (!duel || !result) return;
    if (!duel.first) {
      setDuel({ ...duel, first: result });
      start(party(duel.seed, duel.round, 1));
      return;
    }
    const w = winner(duel.first, result);
    const score: [number, number] = [duel.score[0] + (w === 0 ? 1 : 0), duel.score[1] + (w === 1 ? 1 : 0)];
    setDuel({ ...duel, round: duel.round + 1, score, first: null });
    start(party(duel.seed, duel.round + 1, 0));
  };

  useEffect(() => {
    const STEP = 0.22;
    const down = (event: KeyboardEvent) => {
      const at = session.current;
      const target = event.target as HTMLElement;
      if (!at || (target !== document.body && !root.current?.contains(target)) || target.matches("input, select, textarea")) return;
      if ((event.ctrlKey || event.metaKey) && event.code === "KeyZ" && phase === "draw") {
        event.preventDefault();
        if (event.shiftKey) at.redo();
        else at.undo();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const { code } = event;
      if (code === "Escape") {
        if (phase === "pause") at.resume();
        else if (phase === "run") at.pause();
        else if (phase === "replay") at.endReplay();
        else if (phase === "menu") setPage("home");
        else if (phase === "draw") menu("map");
        return;
      }
      if (phase === "draw" || phase === "run") {
        const move = ({ ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, STEP], ArrowDown: [0, -STEP] } as Record<string, [number, number]>)[code];
        if (move) {
          event.preventDefault();
          return at.steer(...move);
        }
        if (event.repeat) return;
        if (code === "KeyD") return at.press();
      }
      if (event.repeat) return;
      if (code === "KeyR" && (phase === "run" || phase === "result")) return again(true);
      if (code === "KeyZ" && phase === "draw") return at.undo();
      if (code === "KeyH" && phase === "draw") return at.hint();
      const digit = /^Digit([1-6])$/.exec(code);
      if (digit && task?.level.inks[Number(digit[1]) - 1] && phase !== "menu") return pickInk(task.level.inks[Number(digit[1]) - 1]);
      if (code === "Space" && !target.closest("button, a, summary")) {
        event.preventDefault();
        if (phase === "draw") at.run();
        else if (phase === "pause") at.resume();
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [phase, task, again, menu, pickInk]);

  const linkOf = (r: Result) => {
    const base = `${location.origin}/games/ink-hero`;
    const { task: t } = r;
    if (t.mode === "make") return `${base}?made=${packMade(work.current.made)}`;
    const code = r.won ? r.code : undefined;
    const spent = r.won ? r.ink : undefined;
    if (t.mode === "daily") return dareLink(base, { day: t.day, ink: spent, code });
    if (t.mode === "endless") return dareLink(base, { seed: t.seed, depth: t.depth, ink: spent, code });
    return t.mode === "chaos" ? base : dareLink(base, { stage: STORY.includes(t.no) ? t.no : "01", ink: STORY.includes(t.no) ? spent : undefined, code: STORY.includes(t.no) ? code : undefined });
  };
  const send = async (text: string, address: string) => {
    const link = shareLink(address);
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ text, url: link });
        shared("native");
      } else {
        await navigator.clipboard.writeText(`${text}\n${link}`);
        shared("copy");
        setNote("주소를 복사했어요");
        setToast({ text: "주소를 복사했어요", id: performance.now() });
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote("복사하지 못했어요. 다시 눌러 주세요");
    }
  };
  const share: Share = {
    link: () => {
      if (!result) return;
      const { task: t } = result;
      void send(t.mode === "chaos" ? `INK HERO 끝없는 소동에서 ${Math.floor(result.seconds)}초를 버텼어요.` : `INK HERO ${`${t.no} ${t.level.name}`.trim()}, 잉크 ${result.ink.toFixed(2)}로 구했어요. 더 적게 그릴 수 있나요?`, linkOf(result));
    },
    picture: async (kind) => {
      const blob = result && (await session.current?.picture(kind, result, linkOf(result)));
      if (blob) save(blob, `ink-hero-${kind}.png`);
      else setNote("그림을 만들지 못했어요");
    },
    video: () => {
      if (typeof MediaRecorder === "undefined" || !canvas.current?.captureStream) return setNote("이 브라우저에서는 영상을 만들 수 없어요. 그림으로 저장해 보세요");
      session.current?.replay(true);
    },
    file: () => {
      if (!result) return;
      const { task: t } = result;
      save(new Blob([JSON.stringify({ game: "ink-hero", physics: PHYSICS, stage: t.level.id, mode: t.mode, seed: t.seed, depth: t.depth, day: t.day, made: t.mode === "make" ? packMade(work.current.made) : undefined, ink: result.ink, strokes: result.code }, null, 2)], { type: "application/json" }), "ink-hero-solution.json");
    },
  };

  const drawing = phase === "draw";
  const running = phase === "run" || phase === "pause";
  const level = task?.level;
  const live = running && !!level?.live;
  const playing = drawing || running;
  const back = task?.mode === "make" ? () => edit() : () => menu(task?.mode === "story" ? "map" : task?.mode === "one" || task?.mode === "least" ? task.mode : "home");
  const goals = level && task.mode !== "chaos" && ([["구하기", 1], [`잉크 ${level.par} 이하`, 2], [specialText(level.special), 4]] as const);
  const had = level ? (saved.best[level.id]?.stars ?? 0) : 0;
  const title = task && (task.mode === "party" ? `${task.no} · ${task.turn ? "둘째" : "첫째"} 차례` : `${task.no} ${level!.name}`.trim());
  const nextId = nextOf(saved);
  const done = STORY.every((id) => saved.best[id]);
  const chip = "rounded-[13px] border-2 border-[#263553] bg-[#FFF8E9]";

  const inks = level && level.inks.length > 1 && (drawing || live) && (
    <div role="group" aria-label="잉크" className={cn(chip, "gap-1 p-1", wide ? "grid grid-cols-3" : "flex")}>
      {level.inks.map((id, i) => (
        <button key={id} type="button" aria-pressed={ink === id} title={INKS[id].note} onClick={() => pickInk(id)} className={cn("flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center rounded-[9px] px-1 text-[12px] font-bold leading-none", ink === id ? "bg-[#FFCA45]" : "hover:bg-[#263553]/10")}>
          <InkMark ink={id} className="-my-0.5 h-6 w-9" />
          {INKS[id].name.replace(" 잉크", "")}<span className="sr-only">, 1미터에 {INKS[id].cost}, 글쇠 {i + 1}</span>
        </button>
      ))}
    </div>
  );
  const gauge = (
    <div ref={bind("gauge")} className={cn(chip, "relative flex h-9 items-center gap-2 px-2")} role="img" aria-label="남은 잉크">
      <span ref={bind("left")} className="w-9 shrink-0 text-right text-[15px] font-black tabular-nums" />
      <span className="relative h-3.5 flex-1 rounded-full border-2 border-[#263553] bg-white">
        <span className="absolute inset-0 overflow-hidden rounded-full"><span ref={bind("fill")} className="absolute inset-0 origin-left bg-[#263553]" /></span>
        <span ref={bind("par")} className="absolute -top-[9px] -translate-x-1/2"><Star on className="size-[17px]" /></span>
      </span>
    </div>
  );
  const goalText = level && (
    <div className={cn(chip, "px-2.5 py-1.5", !wide && "min-w-0 flex-1")}>
      <p className={cn("text-sm font-bold leading-snug", !wide && "line-clamp-2 text-[13px]")}>{level.goal}</p>
      <span ref={bind("time")} className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[#263553]/15"><span ref={bind("timeFill")} className="block h-full origin-left bg-[#55B9E8]" /></span>
    </div>
  );
  const tools = drawing && (
    <>
      <Dot label="되돌리기" disabled={!board.undo} onClick={() => session.current?.undo()}><Undo2 aria-hidden="true" /></Dot>
      <Dot label="다시 하기" disabled={!board.redo} onClick={() => session.current?.redo()}><Redo2 aria-hidden="true" /></Dot>
      <Dot label="모두 지우기" disabled={!board.strokes} onClick={() => session.current?.clear()}><Trash2 aria-hidden="true" /></Dot>
      {task?.mode !== "make" && task?.mode !== "chaos" && <Dot label="힌트" active={!!hint} onClick={() => session.current?.hint()}><Lightbulb aria-hidden="true" /></Dot>}
    </>
  );
  const main = drawing ? (
    <Push tone="blue" onClick={() => session.current?.run()} className={cn("min-w-0 flex-1", wide && "min-h-[52px] w-full flex-none text-lg")}><Play fill="currentColor" aria-hidden="true" />시작</Push>
  ) : running ? (
    <Push onClick={() => again(true)} className={cn("min-w-0 flex-1", wide && "w-full flex-none")}><RotateCcw aria-hidden="true" />다시 그리기</Push>
  ) : null;
  const leave = immersed && <Dot label="게임 화면 나가기" onClick={frame.leave}><ArrowLeft aria-hidden="true" /></Dot>;
  const corner = (
    <>
      {phase === "run" && <Dot label="잠시 멈추기" onClick={() => session.current?.pause()}><Pause aria-hidden="true" /></Dot>}
      <div className={cn(chip, "flex items-center shadow-[0_2px_0_#263553] [&_button:hover]:bg-[#263553]/10 [&_button]:size-11")}>
        <SoundToggle muted={settings.muted} onChange={(muted) => change({ muted })} />
      </div>
      <Dot label="전체 화면" active={frame.full} onClick={frame.toggleFull} className={cn(!wide && immersed && "hidden")}>{frame.full ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}</Dot>
    </>
  );
  const pages: Partial<Record<Page, React.ReactNode>> = {
    map: <MapPage saved={saved} next={nextId} onPick={(id) => start(story(id))} onBack={() => setPage("home")} />,
    modes: <ModesPage saved={saved} onPick={mode} onBack={() => setPage("home")} />,
    one: <PickPage kind="one" saved={saved} onPick={(id) => start(one(id))} onBack={() => setPage("modes")} />,
    least: <PickPage kind="least" saved={saved} onPick={(id) => start(least(id))} onBack={() => setPage("modes")} />,
    dress: <DressPage saved={saved} onSave={(s) => session.current?.dress(s)} onBuy={() => session.current?.chime("buy")} onBack={() => setPage("home")} />,
    marks: <MarksPage saved={saved} onBack={() => setPage("home")} />,
    set: <SetPage settings={settings} onChange={change} onBack={() => setPage("home")} onErase={() => { session.current?.dress({ ...empty(), settings }); setPage("home"); }} />,
  };

  return (
    <div
      ref={root}
      data-stage=""
      tabIndex={-1}
      role="application"
      aria-label="INK HERO 그려서 구해줘"
      data-phase={failed ? "error" : phase}
      className={cn(
        "relative select-none overflow-hidden rounded-panel bg-[#A9DEFF] text-[#263553] outline-none [-webkit-touch-callout:none]",
      )}
    >
      <div ref={stage} className="relative size-full">
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />

        {/* ── 첫 화면 ── */}
        {phase === "menu" && !failed && (
          <div className={cn("pointer-events-none absolute inset-0 flex [&>*]:pointer-events-auto", wide ? cn("w-[min(400px,44%)] flex-col gap-3 p-4", low && "gap-2 p-2.5") : "flex-col justify-between gap-2 p-2.5", page !== "home" && "!w-full")}>
            {page === "home" ? (
              <>
                <div className={cn(wide ? (low ? "" : "pt-[7%]") : "flex items-start justify-between")}>
                  <div className="flex min-w-0 items-start gap-2">
                    {leave}
                    <h2 className="min-w-0 flex-1"><Logo className={cn("max-w-full", wide ? (low ? "w-[250px]" : "w-full max-w-[350px]") : "w-[214px]")} /></h2>
                  </div>
                  <p className={cn("w-fit rounded-[10px] bg-[#FFF8E9]/85 px-2.5 py-1 text-sm font-bold", wide ? "mt-2" : "hidden")}>선 하나가 작은 생명을 구해요</p>
                  {!wide && <div className="flex gap-1.5">{corner}</div>}
                </div>
                <div className="grid gap-2">
                  {dare && (
                    <div className={cn(PAPER, "flex items-center gap-2 bg-[#FFEFC2] px-3 py-2")}>
                      <p className="min-w-0 flex-1 text-sm font-bold leading-snug">{dare.stage ? `${dare.stage}층` : dare.day ? "그날의 퍼즐" : `끝없는 그림책 ${dare.depth}쪽`} 도전장이 왔어요{dare.ink && <span className="block tabular-nums text-[#4E5974]">잉크 {dare.ink.toFixed(2)}보다 적게 쓰면 이겨요</span>}</p>
                      {dare.code && saved.best[dare.stage ?? ""] && <Push onClick={() => { const t = dare.day ? daily(dare.day) : dare.seed ? endless(dare.seed, dare.depth ?? 1) : story(dare.stage!); focus(); if (!session.current?.watch({ ...t, rival: { ink: dare.ink ?? 99 } }, dare.code!)) setToast({ text: "읽을 수 없는 그림이에요", id: 1 }); }} className="px-2.5 text-sm">풀이 보기</Push>}
                      <Push tone="gold" onClick={() => accept(dare)}>받기</Push>
                    </div>
                  )}
                  {guestMade && <Push tone="gold" onClick={() => { const m = guestMade; setMade(m); work.current.made = m; start(own(m)); }}>친구가 만든 퍼즐 풀기{guestMade.solved > 0 && <span className="text-sm font-bold tabular-nums">(잉크 {guestMade.solved.toFixed(2)})</span>}</Push>}
                  <Push tone="blue" onClick={() => start(done ? endless(seedNow(), 1) : story(nextId))} className="min-h-[52px] justify-between px-4 text-lg">
                    <span className="flex items-center gap-2"><Play fill="currentColor" className="size-5" aria-hidden="true" />{done ? "끝없는 그림책" : saved.best["01"] ? "이어서 구하기" : "게임 시작"}</span>
                    {!done && <span className="truncate text-sm font-bold text-[#DDE3FF]">{nextId} {story(nextId).level.name}</span>}
                  </Push>
                  <div className={cn("grid grid-cols-2 gap-2", low && "grid-cols-4 [&>button]:px-1 [&>button]:text-[13px]")}>
                    <Push onClick={() => setPage("map")}>그림 지도<span className={cn("flex items-center gap-0.5 text-sm tabular-nums", low && "hidden")}><Star on />{allStars(saved)}</span></Push>
                    <Push onClick={() => start(daily(today()))}>오늘의 퍼즐{day in saved.days && <Check className="text-[#1C6B3A]" aria-label="풀었어요" />}</Push>
                    <Push onClick={() => setPage("modes")}>다른 놀이</Push>
                    <Push onClick={() => setPage("dress")}>꾸미기</Push>
                  </div>
                  <div className="flex items-center gap-2">
                    <Push onClick={() => setPage("marks")} className="flex-1 text-sm">모은 도장 <span className="tabular-nums">{saved.marks.length}</span></Push>
                    <Dot label="설정" onClick={() => setPage("set")}><Settings2 aria-hidden="true" /></Dot>
                    {wide && corner}
                  </div>
                </div>
              </>
            ) : <div className={cn("flex min-h-0 flex-1 flex-col", wide ? "w-full max-w-[440px]" : "justify-end")}>{pages[page]}</div>}
          </div>
        )}

        {/* ── 그리는 화면 ── */}
        {playing && level && (
          <>
            <div className={cn("pointer-events-none absolute inset-y-0 left-0 flex flex-col [&>*]:pointer-events-auto", wide ? cn("w-[min(236px,max(168px,24.5%))] gap-2 p-3", low && "gap-1.5 p-2") : "right-0 h-fit gap-1.5 p-2")}>
              <div className="flex items-center gap-2">
                {phase === "pause" ? leave && <span className="size-11 shrink-0" /> : leave}
                <Dot label={task?.mode === "make" ? "만들기로" : "고르는 화면으로"} onClick={back}><LayoutGrid aria-hidden="true" /></Dot>
                <h2 className={cn("min-w-0 text-base font-black leading-tight", wide ? "line-clamp-2" : "flex-1 truncate rounded-[10px]", "[text-shadow:0_0_6px_#fff,0_0_6px_#fff]", (level.theme === "storm" || level.theme === "dream") && "text-white [text-shadow:0_1px_6px_#1B2440,0_0_4px_#1B2440]")}>{title}</h2>
                {!wide && corner}
              </div>
              {wide ? <>{goalText}{gauge}</> : <div className="flex items-center gap-1.5">{goalText}<div className="w-[43%] max-w-[210px] shrink-0">{gauge}</div></div>}
              {wide && goals && drawing && (
                <ul className={cn(chip, "grid gap-0.5 px-2.5 py-1.5 text-[13px] font-bold", low && "hidden")} aria-label="별 조건">
                  {goals.map(([text, bit]) => <li key={bit} className="flex items-center gap-1.5"><Star on={(had & bit) > 0} />{text}</li>)}
                </ul>
              )}
              {wide && <div className="mt-auto">{inks}</div>}
              {duel && wide && <p className="rounded-[10px] bg-[#FFF8E9]/90 px-2.5 py-1 text-sm font-extrabold tabular-nums">첫째 {duel.score[0]} : {duel.score[1]} 둘째</p>}
            </div>
            <div className={cn("pointer-events-none absolute [&>*]:pointer-events-auto", wide ? cn("inset-y-0 right-0 flex w-[min(236px,max(168px,24.5%))] flex-col items-end gap-2 p-3", low && "p-2") : "inset-x-0 bottom-0 grid gap-1.5 p-2")}>
              {wide ? (
                <>
                  <div className="flex gap-1.5">{corner}</div>
                  <div className="mt-auto flex flex-wrap justify-end gap-1.5">{tools}</div>
                  {main}
                </>
              ) : (
                <>
                  {inks}
                  <div className="flex items-center gap-1.5">{tools}{main}</div>
                </>
              )}
            </div>
            {drawing && !board.strokes && !hint && (
              <div key={`${task.no}${task.turn}`} className="pointer-events-none absolute inset-x-0 top-[34%] flex justify-center motion-safe:animate-[ink-intro_3.4s_ease-out_both] motion-reduce:animate-[ink-intro_3.4s_linear_both]" aria-hidden="true">
                <p className="mx-4 rounded-[18px] bg-[#263553]/85 px-5 py-2.5 text-center text-white"><span className="block text-[clamp(20px,3vw,28px)] font-black leading-tight">{level.name}</span><span className="text-sm font-semibold text-[#E3E9F8]">{task.rival ? `잉크 ${task.rival.ink.toFixed(2)}보다 적게` : level.live ? "진행 중에도 그릴 수 있어요" : `${level.strokes > 100 ? "" : `${level.strokes}획까지, `}화면에 선을 그어 보세요`}</span></p>
              </div>
            )}
            <p ref={bind("wave")} hidden className="pointer-events-none absolute inset-x-0 top-[24%] mx-auto w-fit rounded-[14px] border-2 border-[#263553] bg-[#EF5366] px-4 py-1.5 text-lg font-black text-[#1F0A10]" />
          </>
        )}
        {hint && drawing && (
          <div role="status" className={cn("pointer-events-none absolute inset-x-0 flex justify-center px-3", wide ? "bottom-3" : level && level.inks.length > 1 ? "bottom-[128px]" : "bottom-[76px]")}>
            <p className={cn(PAPER, "max-w-[420px] bg-[#FFEFC2] px-3 py-2 text-sm font-bold leading-snug")}><span className="mr-1.5 tabular-nums text-[#2946E8]">힌트 {hint.step}</span>{hint.text}</p>
          </div>
        )}

        {/* ── 만들기 ── */}
        {phase === "edit" && (
          <>
            <div className="absolute inset-x-0 top-0 flex items-center gap-2 p-2 sm:p-3">
              {leave}
              <Dot label="고르는 화면으로" onClick={() => { session.current?.leaveEdit(); menu("modes"); }}><LayoutGrid aria-hidden="true" /></Dot>
              <h2 className="flex-1 text-base font-black [text-shadow:0_0_6px_#fff]">만들기</h2>
              {corner}
            </div>
            <div className={cn("absolute", wide ? "bottom-3 left-3 top-[68px] w-[min(220px,24%)]" : "inset-x-2 bottom-[62px]")}>
              <Palette made={made} tool={tool} picked={picked} wide={wide} onTool={setTool} onGround={() => remake({ ...made, ground: (made.ground + 1) % GROUNDS.length }, -1, true)} onFlip={() => remake({ ...made, parts: made.parts.map((p, i) => (i === picked ? { ...p, left: !p.left } : p)) }, picked)} onDelete={() => remake({ ...made, parts: made.parts.filter((_, i) => i !== picked) })} onReset={() => remake({ ...START, ground: made.ground, parts: START.parts.slice(0, 1) }, -1, true)} />
            </div>
            <div className={cn("absolute bottom-2 flex gap-2", wide ? "right-3 w-[min(210px,23%)] flex-col bottom-3" : "inset-x-2")}>
              <Push disabled={!made.solved} title={made.solved ? undefined : "직접 풀어야 보낼 수 있어요"} onClick={() => void send("INK HERO 퍼즐을 만들었어요. 풀 수 있나요?", `${location.origin}/games/ink-hero?made=${packMade(made)}`)} className={cn(!wide && "flex-1")}><Share2 aria-hidden="true" />{made.solved ? "보내기" : "풀면 보내기"}</Push>
              <Push tone="blue" onClick={() => start(own(made))} className={cn(!wide && "flex-1")}><Play fill="currentColor" aria-hidden="true" />해 보기</Push>
            </div>
          </>
        )}

        {/* ── 멈춤과 다시 보기 ── */}
        {(phase === "pause" || phase === "result") && <div className={cn("absolute left-2 top-2 z-10", wide && !low && "left-3 top-3")}>{leave}</div>}
        {phase === "pause" && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#263553]/35">
            <section aria-label="잠시 멈춤" className={cn(PAPER, "grid w-[min(300px,86%)] gap-2 p-4 text-center")}>
              <h2 className="text-xl font-black">잠깐 쉬어요</h2>
              <Push tone="blue" autoFocus onClick={() => session.current?.resume()}><Play fill="currentColor" aria-hidden="true" />이어서</Push>
              <Push onClick={() => again(true)}><RotateCcw aria-hidden="true" />다시 그리기</Push>
              <Push onClick={() => menu()}>처음 화면</Push>
            </section>
          </div>
        )}
        {phase === "replay" && (
          <div className="absolute inset-x-0 bottom-0 flex justify-center p-3">
            <Push onClick={() => session.current?.endReplay()}>{recording ? "영상으로 담는 중이에요. 그만두기" : result ? "다시 보기 끝내기" : "이제 내가 그려 볼게요"}</Push>
          </div>
        )}

        {/* ── 결과 ── */}
        {phase === "result" && result && (
          <>
            {!result.won && (
              <div ref={bind("bubble")} role="status" className="pointer-events-none absolute left-0 top-0 z-10 w-max max-w-[230px]">
                <p className="-translate-x-1/2 -translate-y-full rounded-[16px] border-2 border-[#263553] bg-white px-3 py-2 text-center text-[15px] font-extrabold leading-snug shadow-[0_3px_0_#263553] motion-safe:animate-[ink-pop_.3s_ease-out]">{result.say}</p>
              </div>
            )}
            <div className={cn("pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-2.5 [&>*]:pointer-events-auto", wide && (result.won || duel ? "inset-y-0 left-auto right-0 w-[min(400px,46%)] items-center p-3" : low ? (result.right ? "right-auto w-[47%] items-end" : "left-auto w-[47%] items-end") : "bottom-1"), low && "max-h-full overflow-y-auto", low && result.won && "items-start")}>
              {result.task.mode === "party" && duel ? (
                <PartyPanel duel={duel} result={result} saved={saved} onNext={turn} onQuit={() => menu("modes")} />
              ) : result.won ? (
                <WinPanel
                  result={result} note={note} share={share}
                  onNext={result.task.mode === "make" ? () => edit() : go}
                  onAgain={() => again(false)} onReplay={() => session.current?.replay(false)} onMap={() => menu("map")} onDing={(i) => session.current?.ding(i)}
                />
              ) : (
                <LosePanel result={result} note={note} share={share} onFix={() => again(true)} onFresh={() => again(false)} onHint={() => { again(true); session.current?.hint(); session.current?.hint(); }} onMap={() => menu(result.task.mode === "story" ? "map" : "modes")} />
              )}
            </div>
          </>
        )}
        {toast && !(phase === "result") && (
          <p key={toast.id} role="status" className={cn("pointer-events-none absolute inset-x-0 z-20 mx-auto w-fit max-w-[88%] rounded-[13px] bg-[#263553] px-3.5 py-2 text-center text-sm font-bold text-white motion-safe:animate-[ink-rise_.2s_ease-out]", wide ? "top-4" : "top-[122px]")}>{toast.text}</p>
        )}
        {failed && <p role="alert" className="absolute inset-0 flex items-center justify-center bg-[#FFF8E9] p-6 text-center font-bold">이 브라우저에서는 그림판을 열 수 없어요. 다른 브라우저로 열어 주세요.</p>}
      </div>
    </div>
  );
}
/** 둘 다 구했으면 적게 쓴 쪽, 한쪽만 구했으면 구한 쪽이 이긴다. */
const winner = (a: Result, b: Result) => (a.won === b.won ? (!a.won || Math.abs(a.ink - b.ink) < 0.005 ? -1 : a.ink < b.ink ? 0 : 1) : a.won ? 0 : 1);
function PartyPanel({ duel, result: r, saved, onNext, onQuit }: { duel: Duel; result: Result; saved: Saved; onNext: () => void; onQuit: () => void }) {
  const both = duel.first;
  const w = both ? winner(both, r) : -1;
  const line = (x: Result | null) => (!x ? "아직" : x.won ? `잉크 ${x.ink.toFixed(2)}` : "못 구했어요");
  return (
    <section aria-label="둘이서 결과" className={cn(PAPER, "w-full max-w-[400px] p-3 text-center motion-safe:animate-[ink-rise_.25s_ease-out]")}>
      <h2 className="text-xl font-black">{!both ? (r.won ? "첫째가 구했어요" : "첫째는 못 구했어요") : w < 0 ? "비겼어요" : `${w ? "둘째" : "첫째"}가 이겼어요`}</h2>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {([["첫째", both ?? r, 0, "coral"], ["둘째", both ? r : null, 1, "mint"]] as const).map(([name, x, i, skin]) => (
          <div key={name} className={cn("flex items-center gap-2 rounded-[13px] px-2 py-1.5 text-left", w === i ? "bg-[#FFEFC2]" : "bg-[#263553]/[0.06]")}>
            <Portrait skin={skin} wear={saved.wear} mood={w === i ? "joy" : "calm"} className="size-[54px] shrink-0" />
            <p className="text-[13px] font-bold leading-snug"><span className="block text-base font-black">{name} {duel.score[i] + (w === i ? 1 : 0)}</span><span className="tabular-nums">{line(x)}</span></p>
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex gap-2">
        <Push onClick={onQuit}>그만하기</Push>
        <Push tone="blue" autoFocus onClick={onNext} className="flex-1">{both ? "다음 판" : "둘째 차례로"}</Push>
      </div>
    </section>
  );
}
/** 매 장면 바뀌는 것은 React를 거치지 않고 바로 고친다. */
function paint(at: Record<string, HTMLElement | null>, g: Gauge) {
  const text = (name: string, value: string) => {
    const node = at[name];
    if (node && node.textContent !== value) node.textContent = value;
  };
  text("left", g.left.toFixed(1));
  if (at.fill) {
    at.fill.style.transform = `scaleX(${g.full ? Math.min(1, g.left / g.full) : 0})`;
    at.fill.style.backgroundColor = g.left < g.full * 0.12 ? "#EF5366" : g.par >= 0 && g.left < g.par - 1e-6 ? "#7D879F" : "#2946E8";
  }
  if (at.par) {
    at.par.hidden = g.par < 0;
    at.par.style.left = `${(g.par / g.full) * 100}%`;
    at.par.style.opacity = g.left < g.par - 1e-6 ? "0.35" : "1";
  }
  if (at.time) at.time.style.visibility = g.time < 0 ? "hidden" : "visible";
  if (at.timeFill) at.timeFill.style.transform = `scaleX(${Math.max(0, g.time)})`;
  if (at.wave) {
    at.wave.hidden = !g.wave;
    if (g.wave) text("wave", g.wave);
  }
  if (at.bubble) {
    const { clientWidth: w, clientHeight: h } = at.bubble.parentElement!;
    at.bubble.style.transform = `translate(${Math.max(116, Math.min(w - 116, g.octo.x))}px, ${Math.max(84, Math.min(h - 170, g.octo.y))}px)`;
  }
}
