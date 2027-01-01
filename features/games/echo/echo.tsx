"use client";

import { Eye, Home, Link2, Pause, Play, RotateCcw, Settings2, Share2, Smartphone, Square, Zap } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SoundToggle } from "@/components/content/sound-toggle";
import type { Synth } from "@/engines/audio/synth";
import { COMBO, DASH, LAST, RATE, multiplier, type ItemKind, type Mode } from "@/engines/echo/rules";
import type { World } from "@/engines/echo/world";
import { cn } from "@/lib/utils";
import { shareLink } from "@/lib/short-links";
import { playEnd, playStart, shared } from "@/lib/track";
import { IconButton, PanelHead, Range, Segments, TextButton } from "../controls";
import { Joystick } from "../joystick";
import { FullButton, LeaveButton, useImmersion, useStage } from "../shell";
import { MixRanges, createVoice, readMix } from "../voice";
import { ITEM } from "./draw/things";
import type { Stick } from "./input";
import { DEFAULT, daySeed, read, saveSettings, today, type Best, type Settings } from "./records";
import { createSession, type Phase, type Result, type Session } from "./session";
import { card, challengeUrl, readChallenge, shareFile, type Challenge } from "./share";

const MODE: Record<Mode, { label: string; about: string }> = {
  classic: { label: "클래식", about: "10초마다 분신이 한 명씩 늘어요" },
  chaos: { label: "카오스", about: "분신이 5초마다 나와요" },
  pure: { label: "퓨어", about: "아이템도 대시도 장애물도 없어요" },
  daily: { label: "오늘의 도전", about: "오늘은 누구에게나 같은 배치예요" },
  practice: { label: "연습", about: "부딪혀도 끝나지 않아요" },
};
const ORDER: Mode[] = ["classic", "chaos", "pure", "daily", "practice"];
const TIMED = (Object.keys(LAST) as ItemKind[]).filter((kind) => LAST[kind] > 0);
const count = (value: number) => value.toLocaleString("ko-KR");
const fresh = () => crypto.getRandomValues(new Uint32Array(1))[0];

/** 겹겹이 번지는 글자. 뒤로 갈수록 오래된 나다. */
function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("relative inline-block font-black leading-none tracking-[-0.04em]", className)}>
      {["#FF9C52", "#49DFFF", "#AC80FF", "#FF5577"].map((color, i) => (
        <span key={color} aria-hidden="true" className="absolute inset-0 motion-safe:animate-[echo-drift_3.2s_ease-in-out_infinite]" style={{ color, opacity: 0.35 + i * 0.13, "--d": `${(4 - i) * 0.055}em`, transform: "translate(var(--d), calc(var(--d) * 0.6))", animationDelay: `${i * -0.12}s` } as React.CSSProperties}>
          ECHO
        </span>
      ))}
      <span className="relative text-white">ECHO</span>
    </span>
  );
}

export function EchoGame() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const session = useRef<Session | null>(null);
  const synth = useRef<Synth | null>(null);
  const hud = useRef<Record<string, HTMLElement | null>>({});
  const stickRef = useRef<HTMLDivElement>(null);
  const seed = useRef(0);
  const [phase, setPhase] = useState<Phase>("menu");
  const [mode, setMode] = useState<Mode>("classic");
  const [settings, setSettings] = useState<Settings>(DEFAULT);
  const [best, setBest] = useState<Partial<Record<Mode, Best>>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [options, setOptions] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [touch, setTouch] = useState(false);
  const [hint, setHint] = useState("");
  const [left, setLeft] = useState(0);
  const [message, setMessage] = useState("");
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const bind = (name: string) => (node: HTMLElement | null) => {
    hud.current[name] = node;
  };

  const readBest = useCallback(() => {
    const saved = read();
    setBest({ ...saved.best, ...(saved.daily?.day === today() && { daily: saved.daily }) });
    return saved;
  }, []);

  useEffect(() => {
    if (!canvas.current || !root.current) return;
    const voice = createVoice();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saved = { ...DEFAULT, ...readBest().settings };
    voice.setVolume(saved.volume);
    voice.setMuted(saved.muted);
    setSettings(saved);
    // 다른 페이지에 다녀오면 화면의 상태는 남고 판은 새로 만들어진다. 이미 끝난 판의 멈춤 화면을 지운다.
    setPhase("menu");
    setResult(null);
    setOptions(false);
    setSharing(false);
    setTouch(matchMedia("(pointer: coarse)").matches);
    const made = createSession(
      canvas.current,
      {
        onPhase: (next) => {
          setPhase(next);
          if (next === "countdown") setResult(null);
        },
        onResult: (found) => {
          setResult(found);
          playEnd("fail", { score: found.world.score, failPoint: found.world.death?.cause });
          readBest();
        },
        onHud: (world, goal) => paint(hud.current, world, goal),
        onHint: setHint,
        onCount: setLeft,
        onStick: (stick: Stick | null) => {
          const node = stickRef.current;
          if (!node) return;
          node.style.opacity = stick ? "1" : "0";
          if (!stick) return;
          node.style.transform = `translate(${stick.x}px,${stick.y}px)`;
          (node.lastElementChild as HTMLElement).style.transform = `translate(${stick.dx * 34}px,${stick.dy * 34}px)`;
        },
      },
      voice,
    );
    made.apply(saved, calm);
    made.setMusic(readMix().music);
    made.begin();
    session.current = made;
    synth.current = voice;
    const got = readChallenge(location.search);
    if (got === "old") setMessage("규칙이 바뀌어 받은 도전을 그대로 열 수 없어요");
    else if (got) {
      setChallenge(got);
      setMode(got.mode);
    }
    const eye = new IntersectionObserver(([entry]) => made.show(entry.isIntersecting));
    eye.observe(canvas.current);
    return () => {
      eye.disconnect();
      made.dispose();
      voice.dispose();
      session.current = null;
    };
  }, [readBest]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4500);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    session.current?.cover(options || sharing);
  }, [options, sharing]);

  const change = (next: Partial<Settings>) => {
    const after = { ...settings, ...next };
    setSettings(after);
    saveSettings(after);
    synth.current?.setVolume(after.volume);
    synth.current?.setMuted(after.muted);
    session.current?.apply(after, matchMedia("(prefers-reduced-motion: reduce)").matches);
  };
  const begin = useCallback(
    (which: Mode) => {
      seed.current = which === "daily" ? daySeed(today()) : challenge?.mode === which ? challenge.seed : fresh();
      setMode(which);
      setOptions(false);
      setSharing(false);
      setMessage("");
      // 단추에 초점이 남으면 스페이스가 대시가 아니라 단추를 누른다.
      root.current?.focus({ preventScroll: true });
      playStart({ mode: which });
      session.current?.start(which, seed.current);
    },
    [challenge],
  );

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const at = session.current;
      const target = event.target as HTMLElement;
      if (!at || event.metaKey || event.ctrlKey || event.altKey) return;
      if (target !== document.body && !root.current?.contains(target)) return;
      if (target.matches("input, select, textarea")) return;
      const { phase: now } = at;
      if (event.code === "Escape") {
        if (options) setOptions(false);
        else if (sharing) setSharing(false);
        else if (now === "playing" || now === "countdown") at.pause();
        else if (now === "paused") at.resume();
        else at.skip();
        return;
      }
      if (options || sharing) return;
      const button = target.closest("button, a");
      if (now === "playing" || now === "countdown") {
        if (event.code === "KeyR" && !event.repeat) begin(at.world.mode);
        else if (at.input.press(event.code)) event.preventDefault();
        return;
      }
      if (event.repeat || button) return;
      if (event.code === "Enter") {
        event.preventDefault();
        if (now === "paused") at.resume();
        else begin(now === "menu" ? mode : at.world.mode);
      } else if (event.code === "KeyR" && now !== "menu") begin(at.world.mode);
    };
    const up = (event: KeyboardEvent) => session.current?.input.release(event.code);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [begin, mode, options, sharing]);

  const stage = useStage(root);
  useImmersion(phase === "playing" || phase === "countdown", useCallback(() => session.current?.pause(), []));

  const running = phase === "playing" || phase === "countdown" || phase === "paused";
  const mine = best[mode];
  const sendCard = async (tall: boolean) => {
    if (!result) return;
    try {
      await shareFile(await card(result, tall), `okto-echo-${tall ? "story" : "square"}.png`);
    } catch {
      setMessage("그림을 만들지 못했어요. 다시 눌러 주세요");
    }
  };
  const copyLink = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(shareLink(challengeUrl(location.origin, { mode: result.world.mode, seed: result.world.seed, score: result.world.score })));
      shared("copy");
      setMessage("주소를 복사했어요. 같은 배치에서 내 점수에 도전할 수 있어요");
    } catch {
      setMessage("주소를 복사하지 못했어요");
    }
  };

  return (
    <div
      ref={root}
      data-stage=""
      tabIndex={-1}
      role="application"
      aria-label="ECHO 경기장"
      className={cn(
        "on-dark relative flex select-none flex-col overflow-hidden rounded-panel bg-[#101326] text-white outline-none",
      )}
    >
      <header className="relative z-10 flex items-center border-b border-white/10 pl-4 pr-1.5">
        <LeaveButton className="-ml-2.5 mr-0.5" />
        <p className="text-[15px] font-extrabold tracking-[0.12em]">ECHO</p>
        {phase !== "menu" && <p className="ml-3 text-[13px] font-semibold text-[#B7C0E2]">{MODE[mode].label}</p>}
        <div className="ml-auto flex items-center">
          {(phase === "playing" || phase === "countdown") && (
            <IconButton label="잠시 멈추기" onClick={() => session.current?.pause()}>
              <Pause aria-hidden="true" />
            </IconButton>
          )}
          <SoundToggle muted={settings.muted} onChange={(muted) => change({ muted })} />
          <IconButton label="설정" aria-expanded={options} onClick={() => setOptions(!options)}>
            <Settings2 aria-hidden="true" />
          </IconButton>
          <FullButton stage={stage} />
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full touch-none" onClick={() => session.current?.skip()} />

        <div className={cn("pointer-events-none absolute inset-x-0 top-0 grid grid-cols-3 items-start px-4 pt-2 transition-opacity", running ? "opacity-100" : "opacity-0")} aria-hidden={!running}>
          <div>
            <p className="text-[22px] font-extrabold leading-tight tabular-nums md:text-[32px]" ref={bind("score")}>0</p>
            <p className="text-[13px] font-semibold tabular-nums text-[#B7C0E2] empty:hidden" ref={bind("goal")} />
            <div className="flex items-center gap-1.5 opacity-0 transition-opacity" ref={bind("combo")}>
              <span className="text-[13px] font-bold tabular-nums text-[#FFE667]" ref={bind("comboText")} />
              <span className="h-1.5 w-14 overflow-hidden rounded-full bg-white/15">
                <span className="block size-full origin-left rounded-full bg-[#FFE667]" ref={bind("comboBar")} />
              </span>
            </div>
          </div>
          <p className="text-center text-[34px] font-black md:text-[42px] leading-none tabular-nums" ref={bind("time")}>0.0</p>
          <div className="text-right">
            <p className="text-[15px] font-bold leading-tight">
              분신 <span className="text-[22px] font-extrabold tabular-nums" ref={bind("echoes")}>0</span>
            </p>
            <p className="text-[13px] font-semibold tabular-nums text-[#B7C0E2]" ref={bind("next")} />
          </div>
        </div>
        <div className={cn("pointer-events-none absolute inset-x-0 top-[72px] flex justify-center gap-1.5", !running && "opacity-0")}>
          {TIMED.map((kind) => (
            <span key={kind} ref={bind(`fx-${kind}`)} hidden className="relative overflow-hidden rounded-full bg-[#0C1022]/90 px-3 py-1 text-[13px] font-bold" style={{ color: ITEM[kind].color }}>
              {ITEM[kind].name}
              <span className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-current" />
            </span>
          ))}
        </div>

        {hint && phase === "playing" && (
          <p role="status" className="pointer-events-none absolute inset-x-4 top-[68px] mx-auto w-fit max-w-[92%] rounded-full bg-white/95 px-4 py-2 text-center text-[15px] font-bold text-ink">
            {hint}
          </p>
        )}
        {phase === "countdown" && left > 0 && (
          <p aria-hidden="true" key={left} className="pointer-events-none absolute inset-0 flex items-center justify-center text-[110px] font-black motion-safe:animate-[echo-count_.42s_ease-out]">
            {left}
          </p>
        )}

        <div ref={stickRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 opacity-0">
          <span className="absolute -left-12 -top-12 size-24 rounded-full border-2 border-white/40 bg-white/[0.07]" />
          <span className="absolute -left-6 -top-6 size-12 rounded-full bg-white/70" />
        </div>
        {touch && (phase === "playing" || phase === "countdown") && <Joystick side={settings.hand === "right" ? "left" : "right"} tint="#CFFF70" onMove={(x, y) => session.current?.input.push(x, y)} />}
        {touch && mode !== "pure" && (phase === "playing" || phase === "countdown") && (
          <button
            type="button"
            aria-label="대시"
            className={cn("absolute bottom-5 flex size-[78px] touch-none items-center justify-center rounded-full border-[3px] border-white/70 bg-[#101326]/70 text-white active:bg-lime active:text-ink", settings.hand === "right" ? "right-5" : "left-5")}
            onPointerDown={(event) => {
              event.preventDefault();
              session.current?.input.dash(true);
            }}
            onPointerUp={() => session.current?.input.dash(false)}
            onPointerCancel={() => session.current?.input.dash(false)}
            onContextMenu={(event) => event.preventDefault()}
          >
            <span ref={bind("dash")} className="absolute inset-0 rounded-full" />
            <Zap aria-hidden="true" className="relative size-8" />
          </button>
        )}

        {phase === "menu" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto px-5 py-4 text-center">
            <h2 className="sr-only">ECHO 시작 화면</h2>
            <Wordmark className="text-[clamp(84px,15vw,150px)]" />
            <p className="mt-5 text-[17px] font-bold [text-wrap:balance]">가장 위험한 적은 10초 전의 당신입니다</p>
            <div role="group" aria-label="놀이 방식" className="mt-5 flex flex-wrap justify-center gap-1.5">
              {ORDER.map((id) => (
                <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)} className={cn("min-h-11 rounded-full px-4 text-sm font-bold", mode === id ? "bg-white text-ink" : "bg-[#0C1022]/80 text-[#D3DAF2] hover:bg-[#262D4A]")}>
                  {MODE[id].label}
                </button>
              ))}
            </div>
            <p className="mt-2.5 text-sm font-semibold text-[#D3DAF2]">{MODE[mode].about}</p>
            <button type="button" onClick={() => begin(mode)} className="mt-4 flex min-h-[60px] min-w-[220px] items-center justify-center gap-2 rounded-full bg-lime px-9 text-xl font-extrabold text-ink transition-transform hover:bg-white active:scale-95">
              <Play aria-hidden="true" className="size-6 fill-current" />
              시작
            </button>
            <p className="mt-3 min-h-5 text-sm font-semibold tabular-nums text-[#FFE667]">
              {challenge?.mode === mode && challenge.score > 0 ? `받은 도전: ${count(challenge.score)}점을 넘어 보세요` : mine ? `내 최고 기록 ${count(mine.score)}점, ${mine.time.toFixed(1)}초` : ""}
            </p>
            {!touch && (
              <p className="mt-2 text-[13px] text-[#B7C0E2]">
                <b className="text-white">방향키, WASD</b> 이동 <b className="ml-3 text-white">스페이스</b> 대시 <b className="ml-3 text-white">Esc</b> 멈춤 <b className="ml-3 text-white">R</b> 다시
              </p>
            )}
          </div>
        )}

        {phase === "paused" && !options && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#101326]/70">
            <p className="mb-2 text-3xl font-black">잠시 멈춤</p>
            <TextButton primary className="min-w-44" onClick={() => { root.current?.focus({ preventScroll: true }); session.current?.resume(); }}>
              <Play aria-hidden="true" /> 이어서 하기
            </TextButton>
            <TextButton className="min-w-44" onClick={() => begin(mode)}>
              <RotateCcw aria-hidden="true" /> 처음부터
            </TextButton>
            <TextButton className="min-w-44" onClick={() => session.current?.menu()}>
              <Home aria-hidden="true" /> 시작 화면
            </TextButton>
          </div>
        )}

        {phase === "replay" && (
          <div className="absolute right-3 top-2 flex gap-1.5">
            <TextButton onClick={() => session.current?.skip()} className="bg-[#0C1022]/90">건너뛰기</TextButton>
            <TextButton primary onClick={() => begin(mode)}>
              <RotateCcw aria-hidden="true" /> 바로 다시
            </TextButton>
          </div>
        )}
        {phase === "replay" && <p className="pointer-events-none absolute left-4 top-3 rounded-full bg-[#0C1022]/90 px-3 py-1.5 text-[13px] font-bold">잡힌 순간 다시 보기</p>}

        {phase === "result" && result && (
          <div className="absolute inset-0 flex items-center justify-center overflow-y-auto p-3">
            <ResultPanel
              result={result}
              target={challenge?.mode === result.world.mode && challenge.seed === result.world.seed ? challenge.score : 0}
              onRetry={() => begin(mode)}
              onReplay={() => session.current?.again()}
              onShare={() => setSharing(true)}
              onMenu={() => session.current?.menu()}
            />
          </div>
        )}
      </div>

      {sharing && result && (
        <div role="dialog" aria-label="공유하기" className="absolute inset-x-0 bottom-0 z-20 mx-auto max-w-md rounded-t-panel border border-white/15 bg-[#171C36] p-4">
          <PanelHead title="공유하기" onClose={() => setSharing(false)} />
          <p className="mb-3 text-sm text-[#C7CFEA]">내가 실제로 움직인 길이 그림에 들어가요.</p>
          <div className="grid grid-cols-2 gap-2">
            <TextButton onClick={() => void sendCard(true)}><Smartphone aria-hidden="true" /> 세로 그림</TextButton>
            <TextButton onClick={() => void sendCard(false)}><Square aria-hidden="true" /> 정사각형 그림</TextButton>
            {result.world.mode !== "daily" && <TextButton className="col-span-2" onClick={() => void copyLink()}><Link2 aria-hidden="true" /> 같은 배치로 도전하는 주소 복사</TextButton>}
          </div>
        </div>
      )}
      {options && (
        <div role="dialog" aria-label="설정" className="absolute right-2 top-12 z-20 max-h-[calc(100%-60px)] w-[min(320px,calc(100%-16px))] space-y-3 overflow-y-auto rounded-cover border border-white/15 bg-[#171C36] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.6)]">
          <PanelHead title="설정" onClose={() => setOptions(false)} />
          <Range label="전체 소리" value={settings.volume} min={0} max={1} step={0.05} text={`${Math.round(settings.volume * 100)}%`} onChange={(volume) => change({ volume })} />
          <MixRanges onMusic={(value) => session.current?.setMusic(value)} />
          <Segments label="분신이 갈 길 점선" value={settings.hints ? "on" : "off"} onChange={(next) => change({ hints: next === "on" })} options={[{ id: "on", label: "보기" }, { id: "off", label: "숨기기" }]} />
          <Segments label="화면 흔들림" value={settings.shake ? "on" : "off"} onChange={(next) => change({ shake: next === "on" })} options={[{ id: "on", label: "켜기" }, { id: "off", label: "끄기" }]} />
          <Segments label="대시 단추를 둘 쪽" value={settings.hand} onChange={(hand) => change({ hand })} options={[{ id: "left", label: "왼쪽" }, { id: "right", label: "오른쪽" }]} />
        </div>
      )}
      {message && (
        <p role="status" className="absolute inset-x-4 bottom-4 z-30 mx-auto w-fit rounded-control bg-white px-4 py-2.5 text-sm font-semibold text-ink">
          {message}
        </p>
      )}
    </div>
  );
}

/** 바뀐 글자만 고친다. */
function paint(at: Record<string, HTMLElement | null>, world: World, goal: number) {
  const text = (name: string, value: string) => {
    const node = at[name];
    if (node && node.textContent !== value) node.textContent = value;
  };
  const scale = (node: Element | null | undefined, t: number) => {
    if (node) (node as HTMLElement).style.transform = `scaleX(${Math.max(0, Math.min(1, t)).toFixed(3)})`;
  };
  text("score", count(world.score));
  text("goal", goal ? `최고까지 ${count(goal - world.score)}` : "");
  text("time", world.time.toFixed(1));
  text("echoes", String(world.echoes.length));
  text("next", `다음 ${Math.ceil(world.untilEcho / RATE)}초`);
  if (at.combo) at.combo.style.opacity = world.combo > 1 ? "1" : "0";
  if (world.combo > 1) {
    const times = multiplier(world.combo);
    text("comboText", `${world.combo}콤보${times > 1 ? ` ×${times}` : ""}`);
    scale(at.comboBar, world.comboHold > 0 ? 1 : world.comboLeft / COMBO.ticks);
  }
  for (const kind of TIMED) {
    const node = at[`fx-${kind}`];
    if (!node) continue;
    const left = world.effects[kind];
    if (node.hidden !== left <= 0) node.hidden = left <= 0;
    if (left > 0) scale(node.lastElementChild, left / LAST[kind]);
  }
  if (at.dash) {
    const ready = 1 - world.dashWait / DASH.cooldown;
    at.dash.style.background = ready >= 1 ? "rgba(217,255,114,.35)" : `conic-gradient(rgba(255,255,255,.28) ${ready * 360}deg, transparent 0)`;
  }
}

function ResultPanel({ result, target, onRetry, onReplay, onShare, onMenu }: { result: Result; target: number; onRetry: () => void; onReplay: () => void; onShare: () => void; onMenu: () => void }) {
  const { world, title, blame, tip, before, newBest } = result;
  const { stats } = world;
  const longer = before !== null && world.time > before.time;
  const rows: [string, string, boolean?][] = [
    ["버틴 시간", `${world.time.toFixed(1)}초`, longer],
    ["만든 분신", `${stats.echoes}명`],
    ["최대 콤보", count(stats.maxCombo)],
    ["아슬아슬", `${stats.near}번`],
  ];
  return (
    <section aria-label="결과" className="my-auto w-full max-w-[430px] rounded-panel border border-white/15 bg-[#171C36]/95 p-5 motion-safe:animate-[echo-rise_.3s_ease-out] [@media(max-height:480px)]:grid [@media(max-height:480px)]:max-w-[720px] [@media(max-height:480px)]:grid-cols-2 [@media(max-height:480px)]:gap-x-5 [@media(max-height:480px)]:p-4">
      <div>
        <h2 className="text-[17px] font-bold text-[#FFB3C2]">{blame}</h2>
        <p className="mt-1.5 text-[46px] font-black leading-none tabular-nums">
          {count(world.score)}
          <span className="ml-1 text-xl font-bold">점</span>
        </p>
        <p className={cn("mt-2 text-sm font-bold tabular-nums", newBest ? "text-[#FFE667]" : "text-[#B7C0E2]")}>
          {target > 0 && (world.score > target ? `받은 도전 ${count(target)}점을 넘었어요. ` : `받은 도전까지 ${count(target - world.score)}점 남았어요. `)}
          {newBest ? (before ? `새 최고 기록! ${count(world.score - before.score)}점 올랐어요` : "첫 기록을 남겼어요") : before ? `최고 기록까지 ${count(before.score - world.score)}점` : ""}
        </p>
        <p className="mt-2.5 text-[15px] font-semibold leading-snug [word-break:keep-all]">{tip}</p>
        <TextButton primary onClick={onRetry} className="mt-3.5 min-h-[52px] w-full text-base">
          <RotateCcw aria-hidden="true" /> 다시 하기
        </TextButton>
      </div>
      <div>
        <dl className="mt-3 grid grid-cols-2 gap-x-5 [@media(max-height:480px)]:mt-0">
          {rows.map(([name, value, up]) => (
            <div key={name} className="flex justify-between border-b border-white/10 py-1.5 text-sm">
              <dt className="text-[#B7C0E2]">{name}</dt>
              <dd className={cn("font-bold tabular-nums", up && "text-[#FFE667]")}>{value}{up && <span className="ml-1 text-[13px]">최고</span>}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 rounded-control bg-white/[0.07] px-3.5 py-2.5">
          <p className="font-extrabold">{title.name}</p>
          <p className="text-[13px] text-[#C7CFEA]">{title.why}</p>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <TextButton onClick={onReplay} className="px-2"><Eye aria-hidden="true" /> 다시 보기</TextButton>
          <TextButton onClick={onShare} className="px-2"><Share2 aria-hidden="true" /> 공유</TextButton>
          <TextButton onClick={onMenu} className="px-2"><Home aria-hidden="true" /> 처음으로</TextButton>
        </div>
      </div>
    </section>
  );
}
