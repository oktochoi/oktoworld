"use client";

import { Home, Maximize, MicOff, Minimize, Pause, Play, RotateCcw, Settings2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SoundToggle } from "@/components/content/sound-toggle";
import type { Game } from "@/engines/scream/game";
import { cn } from "@/lib/utils";
import { IconButton, PanelHead, TextButton } from "../controls";
import { saveCard } from "./card";
import { GameHud, Meter, Touch, VigilHud, clearMeter, paint, type Nodes } from "./hud";
import { Bag, ErrorPanel, KIND_NAME, Loading, Menu, Note, Options, Primary, RankingPanel, ResultPanel, SetupPanel, TurnPanel } from "./panels";
import { DEFAULT, parse, read, write, type Saved, type Settings } from "./records";
import { createSession, type PauseWhy, type Phase, type Player, type Result, type Session, type Setup, type Start, type Trouble } from "./session";

const PAUSED: Record<PauseWhy, { title: string; text: string }> = {
  asked: { title: "잠시 멈춤", text: "녀석도 멈췄어요. 숨을 고르세요" },
  hidden: { title: "잠시 멈췄어요", text: "다른 화면을 보는 동안 멈춰 뒀어요" },
  mic: { title: "마이크가 끊겼어요", text: "다시 연결하거나 마이크 없이 이어 할 수 있어요" },
};
/** 움직임을 줄여 달라는 기기 설정이 있으면 깜빡임과 흔들림을 줄여 시작한다. */
const eased = (): Partial<Settings> => (matchMedia("(prefers-reduced-motion: reduce)").matches ? { calm: true, sway: 0 } : {});

export function DontScream() {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const meter = useRef<HTMLCanvasElement>(null);
  const session = useRef<Session | null>(null);
  const nodes = useRef<Nodes>({});
  const last = useRef<Start>({ kind: "escape", mic: true });
  const now = useRef({ mic: true, debug: false, drag: false });
  const [phase, setPhase] = useState<Phase>("menu");
  const [error, setError] = useState<Trouble | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT);
  const [saved, setSaved] = useState<Saved>(() => parse(null));
  const [ratio, setRatio] = useState(0);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [why, setWhy] = useState<PauseWhy>("asked");
  const [say, setSay] = useState<{ text: string; note?: string; at: number } | null>(null);
  const [note, setNote] = useState<number | null>(null);
  const [bag, setBag] = useState<Game | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [party, setParty] = useState<{ players: Player[]; turn: number }>({ players: [], turn: 0 });
  const [start, setStart] = useState<Start>(last.current);
  const [options, setOptions] = useState(false);
  const [full, setFull] = useState(false);
  const [touch, setTouch] = useState(false);
  const [saving, setSaving] = useState(false);
  const [live, setLive] = useState(false);
  const bind = useCallback(
    (name: string) => (node: HTMLElement | SVGElement | null) => {
      nodes.current[name] = node as HTMLElement | null;
    },
    [],
  );

  useEffect(() => {
    if (!canvas.current || !stage.current) return;
    const kept = read();
    const first = { ...DEFAULT, ...eased(), ...kept.settings };
    const coarse = matchMedia("(pointer: coarse)").matches;
    // 다른 페이지에 다녀오면 화면의 상태만 남아 있으므로 모두 처음으로 돌린다.
    setSettings(first);
    setSaved(kept);
    setTouch(coarse);
    setPhase("menu");
    setError(null);
    setResult(null);
    setBag(null);
    setNote(null);
    setOptions(false);
    setLive(false);
    now.current.debug = first.debug;
    const made = createSession(
      canvas.current,
      {
        onPhase: (p) => {
          setPhase(p);
          if (p !== "play") {
            setBag(null);
            if (document.pointerLockElement) document.exitPointerLock();
          }
          if (p === "play" || p === "setup") setLive(true);
        },
        onError: setError,
        onLoad: setRatio,
        onSetup: setSetup,
        onPause: setWhy,
        onHud: (h) => {
          const n = nodes.current;
          paint(n, h, meter.current, now.current.mic, now.current.debug, session.current);
          if (n.db) n.db.textContent = h.db > -119 ? `${h.db.toFixed(0)}dBFS` : "소리 없음";
          if (n.gauge) n.gauge.textContent = `게이지 ${Math.round(h.mic)}`;
          if (n.progress) n.progress.style.transform = `scaleX(${Math.min(1, h.progress).toFixed(3)})`;
          if (n.crouchKey) n.crouchKey.dataset.on = String(!!session.current?.input.low);
        },
        onSay: (text, more) => setSay(text ? { text, note: more, at: performance.now() } : null),
        onNote: setNote,
        onBag: () => setBag((b) => (b ? null : (session.current?.game ?? null))),
        onResult: setResult,
        onParty: (players, turn) => setParty({ players, turn }),
        onSaved: setSaved,
      },
      coarse,
    );
    made.apply(first);
    const fit = () => {
      const box = stage.current;
      if (box?.clientWidth) made.resize(box.clientWidth, box.clientHeight);
    };
    fit();
    session.current = made;
    const sizes = new ResizeObserver(fit);
    sizes.observe(stage.current);
    const eye = new IntersectionObserver(([entry]) => !entry.isIntersecting && made.pause("asked"));
    eye.observe(canvas.current);
    const leave = () => made.pause("asked");
    const hide = () => document.hidden && made.pause("hidden");
    window.addEventListener("blur", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      sizes.disconnect();
      eye.disconnect();
      window.removeEventListener("blur", leave);
      document.removeEventListener("visibilitychange", hide);
      if (document.pointerLockElement) document.exitPointerLock();
      made.dispose();
      session.current = null;
      clearMeter();
    };
  }, []);

  useEffect(() => {
    if (!say) return;
    const timer = setTimeout(() => setSay(null), 3600);
    return () => clearTimeout(timer);
  }, [say]);
  useEffect(() => {
    if (note === null) return;
    const timer = setTimeout(() => setNote(null), 14000);
    return () => clearTimeout(timer);
  }, [note]);

  const change = (next: Partial<Settings>) => {
    const after = { ...settings, ...next };
    setSettings(after);
    now.current.debug = after.debug;
    write({ settings: after });
    session.current?.apply(after);
  };
  const world = start.kind === "escape" || start.kind === "survive";
  /** 마우스를 화면에 가둔다. 막힌 곳에서는 누른 채 끌어서 둘러본다. */
  const lock = useCallback(() => {
    if (matchMedia("(pointer: coarse)").matches || !canvas.current?.requestPointerLock) return;
    try {
      const wait = canvas.current.requestPointerLock() as unknown as Promise<void> | undefined;
      wait?.catch?.(() => undefined);
    } catch {
      // 끌어서 보기로 이어진다.
    }
  }, []);
  const begin = useCallback((s: Start) => {
    last.current = s;
    now.current.mic = s.mic;
    setStart(s);
    setOptions(false);
    setNote(null);
    setSay(null);
    clearMeter();
    root.current?.focus({ preventScroll: true });
    void session.current?.begin(s);
    // 마이크 없이 하면 보정 화면이 없으므로 지금 누른 김에 가둔다.
    if (!s.mic && (s.kind === "escape" || s.kind === "survive")) lock();
  }, [lock]);
  const again = useCallback(() => begin({ ...last.current, floor: 1 }), [begin]);
  const menu = useCallback(() => session.current?.menu(), []);
  const resume = useCallback(() => {
    setOptions(false);
    root.current?.focus({ preventScroll: true });
    if (last.current.kind === "escape" || last.current.kind === "survive") lock();
    void session.current?.resume();
  }, [lock]);
  const play = () => {
    root.current?.focus({ preventScroll: true });
    if (world) lock();
    clearMeter();
    session.current?.play();
  };

  // 자판
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const at = session.current;
      const target = e.target as HTMLElement;
      if (!at || e.metaKey || e.altKey) return;
      if (target !== document.body && !root.current?.contains(target)) return;
      if (target.matches("input, select, textarea")) return;
      if (e.code === "Escape") {
        if (options) setOptions(false);
        else if (bag) setBag(null);
        else if (phase === "pause") resume();
        else at.pause("asked");
        return;
      }
      if (phase === "play" && !options) {
        if (world) {
          if (target.closest("button") && (e.code === "Tab" || e.code === "Enter" || e.code === "Space")) return;
          if (note !== null && e.code === "KeyE") setNote(null);
          if (at.input.key(e.code, true, e.repeat)) e.preventDefault();
        } else if (e.code === "Space" && !target.closest("button")) {
          e.preventDefault();
          at.pause("asked");
        }
        return;
      }
      if (e.repeat || options || error || target.closest("button, a")) return;
      if (e.code !== "Enter") return;
      if (phase === "pause" && why !== "mic") resume();
      else if (phase === "result") again();
      else return;
      e.preventDefault();
    };
    const up = (e: KeyboardEvent) => session.current?.input.key(e.code, false, false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [phase, options, error, why, world, bag, note, resume, again]);

  // 마우스
  useEffect(() => {
    if (phase !== "play" || !world || touch) return;
    let first = true;
    const move = (e: MouseEvent) => {
      const locked = document.pointerLockElement === canvas.current;
      if (!locked && !(now.current.drag && e.buttons & 1)) return;
      // 가둔 바로 뒤에 튀는 값이 오는 브라우저가 있다.
      if (first || Math.abs(e.movementX) > 260 || Math.abs(e.movementY) > 260) {
        first = false;
        return;
      }
      session.current?.input.turn(e.movementX * 0.0022 * settings.look, e.movementY * 0.0022 * settings.look);
    };
    let was = document.pointerLockElement === canvas.current;
    const changed = () => {
      const locked = document.pointerLockElement === canvas.current;
      // ESC로 풀리면 멈춘다. 가방을 볼 때는 우리가 풀었다.
      if (was && !locked && !bagOpen.current) session.current?.pause("asked");
      was = locked;
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("pointerlockchange", changed);
    return () => {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("pointerlockchange", changed);
    };
  }, [phase, world, touch, settings.look]);
  const bagOpen = useRef(false);
  useEffect(() => {
    bagOpen.current = !!bag;
    if (bag && document.pointerLockElement) document.exitPointerLock();
  }, [bag]);
  const closeBag = () => {
    setBag(null);
    root.current?.focus({ preventScroll: true });
    if (phase === "play") lock();
  };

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

  const playing = phase === "play" || phase === "pause";
  const name = party.players[party.turn]?.name;
  return (
    <div
      ref={root}
      tabIndex={-1}
      role="application"
      aria-label="DON'T SCREAM 지하 연구시설"
      data-phase={error ? "error" : phase}
      className={cn(
        "on-dark relative flex [&_[hidden]]:!hidden h-[min(800px,calc(100svh-88px))] min-h-[560px] select-none flex-col overflow-hidden rounded-panel bg-[#050708] text-white outline-none [&:fullscreen]:h-full [&:fullscreen]:rounded-none",
        full && "fixed inset-0 z-50 !h-[100dvh] rounded-none",
      )}
    >
      <header className="relative z-20 flex items-center border-b border-white/10 bg-[#090D0E] pl-4 pr-1.5">
        <p className="text-[15px] font-black tracking-[0.02em] text-[#F3E8CC]">DON&rsquo;T SCREAM</p>
        <div className="ml-auto flex items-center">
          {phase === "play" && (
            <IconButton label="잠시 멈추기" onClick={() => session.current?.pause("asked")}>
              <Pause aria-hidden="true" />
            </IconButton>
          )}
          <SoundToggle muted={settings.muted} onChange={(muted) => change({ muted })} />
          <IconButton
            label="설정"
            aria-expanded={options}
            onClick={() => {
              session.current?.pause("asked");
              setOptions(!options);
            }}
          >
            <Settings2 aria-hidden="true" />
          </IconButton>
          <IconButton label="전체 화면" active={full} onClick={toggleFull}>
            {full ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
          </IconButton>
        </div>
      </header>

      <div ref={stage} className="relative min-h-0 flex-1">
        <canvas
          ref={canvas}
          aria-hidden="true"
          className={cn("absolute inset-0 size-full transition-opacity duration-500", !live && "opacity-0")}
          onPointerDown={(e) => {
            if (phase !== "play" || !world || e.pointerType === "touch") return;
            now.current.drag = true;
            if (document.pointerLockElement !== canvas.current) lock();
          }}
          onPointerUp={() => (now.current.drag = false)}
        />
        {playing && world && <GameHud bind={bind} touch={touch} />}
        {playing && !world && <VigilHud bind={bind} />}
        {phase === "play" && world && touch && <Touch session={session} look={settings.look} bind={bind} />}
        {playing && <Meter canvas={meter} bind={bind} mic={start.mic} touch={touch} />}
        {settings.debug && playing && <pre ref={bind("debug")} className="pointer-events-none absolute left-2 top-[92px] rounded-control bg-black/75 p-2 font-mono text-[12px] leading-[1.5] text-[#D5DFD7]" />}
        {say && phase === "play" && (
          <div key={say.at} role="status" className="pointer-events-none absolute inset-x-4 top-[26%] text-center [text-shadow:0_2px_12px_#000,0_0_3px_#000] motion-safe:animate-[match-in_.25s_ease-out]">
            <p className="text-[clamp(20px,4vw,30px)] font-black text-[#F3E8CC]">{say.text}</p>
            {say.note && <p className="mt-1 text-[15px] font-semibold text-[#D5DFD7]">{say.note}</p>}
          </div>
        )}
        {note !== null && phase === "play" && <Note note={note} onClose={() => setNote(null)} />}
        {bag && phase === "play" && <Bag game={bag} onPick={(i) => session.current?.pick(i)} onNote={setNote} onClose={closeBag} />}

        {phase === "menu" && !error && <Menu saved={saved} settings={settings} change={change} onStart={begin} live={live} />}
        {phase === "loading" && !error && <Loading ratio={ratio} onCancel={menu} />}
        {phase === "setup" && setup && !error && (
          <SetupPanel setup={setup} name={party.players.length ? name : undefined} settings={settings} change={change} meter={meter} bind={bind} onAgain={() => session.current?.remeasure()} onAccept={() => session.current?.accept()} onPlay={play} onMenu={menu} />
        )}
        {phase === "pause" && !options && !error && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 overflow-y-auto bg-[#050708]/75 p-4 text-center">
            <p role="status" className="text-3xl font-black text-[#F3E8CC]">{PAUSED[why].title}</p>
            <p className="mb-1.5 text-[15px] text-[#CBD6CD]">{PAUSED[why].text}</p>
            {why === "mic" ? (
              <>
                <Primary className="min-w-52" onClick={() => void session.current?.rejoin()}><Play aria-hidden="true" /> 마이크 다시 연결</Primary>
                {world && <TextButton className="min-w-52" onClick={() => { now.current.mic = false; setStart({ ...start, mic: false }); session.current?.forgo(); resume(); }}><MicOff aria-hidden="true" /> 마이크 없이 이어 하기</TextButton>}
              </>
            ) : (
              <Primary className="min-w-52" onClick={resume}><Play aria-hidden="true" /> 이어서 하기</Primary>
            )}
            {!party.players.length && <TextButton className="min-w-52" onClick={again}><RotateCcw aria-hidden="true" /> 처음부터</TextButton>}
            <TextButton className="min-w-52" onClick={() => session.current?.quit()}><Home aria-hidden="true" /> 끝내기</TextButton>
          </div>
        )}
        {phase === "result" && result && (
          <ResultPanel
            result={result}
            saving={saving}
            onAgain={again}
            onDeeper={() => begin({ ...last.current, floor: result.floor + 1 })}
            onMenu={menu}
            onSave={() => {
              setSaving(true);
              void saveCard(result, KIND_NAME[result.kind]).catch(() => undefined).finally(() => setSaving(false));
            }}
          />
        )}
        {phase === "turn" && !error && <TurnPanel players={party.players} turn={party.turn} onGo={() => void session.current?.ready()} onMenu={menu} />}
        {phase === "ranking" && <RankingPanel players={party.players} onAgain={again} onMenu={menu} />}
        {error && <ErrorPanel kind={error} onRetry={() => (party.players.length && start.names ? void session.current?.ready() : begin(last.current))} onFree={() => begin({ kind: world ? start.kind : "escape", mic: false })} onMenu={menu} />}
        {options && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#050708]/70 p-3">
            <div role="dialog" aria-label="설정" className="max-h-full w-full max-w-[400px] overflow-y-auto rounded-panel border border-white/15 bg-[#0B1011] p-4">
              <PanelHead title="설정" onClose={() => setOptions(false)} />
              <div className="space-y-2.5"><Options settings={settings} change={change} /></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
