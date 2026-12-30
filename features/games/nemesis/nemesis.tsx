"use client";

import { BookOpen, BrainCircuit, Crosshair, Home, Maximize, Minimize, Pause, Play, RotateCcw, Settings2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SoundToggle } from "@/components/content/sound-toggle";
import { createSynth, type Synth } from "@/engines/audio/synth";
import { FORMS, PLAYER, formOf, isBoss } from "@/engines/nemesis/rules";
import { level, type EvolutionId, type Offer, type UpgradeId } from "@/engines/nemesis/upgrades";
import type { World } from "@/engines/nemesis/world";
import { cn } from "@/lib/utils";
import { IconButton, TextButton } from "../controls";
import { ChoicePanel, Owned } from "./choice";
import { Icon, type IconId } from "./icons";
import { DEFAULT, favorite, parse, read, write, type Saved, type Settings } from "./records";
import { ResultPanel } from "./report";
import { createSession, type Choice, type Phase, type Result, type Session } from "./session";
import { Dex, Log, Options, Sheet, Train, type SheetId } from "./sheets";
import type { Stick } from "./input";

type Nodes = Record<string, HTMLElement | null>;
type Skill = "dash" | "special" | "skill" | "alt";
const SKILLS: { id: Skill; name: string; key: string; icon: IconId }[] = [
  { id: "dash", name: "대시", key: "Space", icon: "dashing" },
  { id: "special", name: "특수탄", key: "우클릭", icon: "special" },
  { id: "skill", name: "중력 파동", key: "Q", icon: "wave" },
  { id: "alt", name: "미끼", key: "E", icon: "lure" },
];
const calmNow = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function Wordmark() {
  return (
    <p aria-hidden="true" className="relative w-fit text-[clamp(52px,9.4vw,112px)] font-black italic leading-[0.86] tracking-[-0.055em]">
      <span className="absolute inset-0 translate-x-[0.045em] translate-y-[0.03em] text-[#FF365E]">NEMESIS</span>
      <span className="absolute inset-0 -translate-x-[0.03em] text-[#6BE8FF]/70 mix-blend-screen">NEMESIS</span>
      <span className="relative text-white">NEMESIS</span>
      <span className="absolute left-0 top-[52%] h-[0.045em] w-[104%] -rotate-1 bg-[#080B16]" />
    </p>
  );
}

export function NemesisGame() {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const session = useRef<Session | null>(null);
  const synth = useRef<Synth | null>(null);
  const hud = useRef<Nodes>({});
  const sticks = useRef<Partial<Record<Stick["side"], HTMLDivElement | null>>>({});
  const [phase, setPhase] = useState<Phase>("menu");
  const [settings, setSettings] = useState<Settings>(DEFAULT);
  const [saved, setSaved] = useState<Saved>(() => parse(null));
  const [choice, setChoice] = useState<Choice | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [owned, setOwned] = useState<{ build: Partial<Record<UpgradeId, number>>; evolved: EvolutionId[] }>({ build: {}, evolved: [] });
  const [sheet, setSheet] = useState<SheetId | "">("");
  const [banner, setBanner] = useState<{ title: string; note: string; at: number } | null>(null);
  const [full, setFull] = useState(false);
  const [touch, setTouch] = useState(false);
  const last = useRef<{ practice: boolean; stage?: number }>({ practice: false });
  const bind = (name: string) => (node: HTMLElement | null) => {
    hud.current[name] = node;
  };

  useEffect(() => {
    if (!canvas.current || !stage.current) return;
    const voice = createSynth();
    const kept = read();
    const start = { ...DEFAULT, ...kept.settings };
    voice.setVolume(start.volume);
    voice.setMuted(start.muted);
    // 다른 페이지에 다녀오면 화면의 상태만 남아 있으므로 모두 처음으로 돌린다.
    setSettings(start);
    setSaved(kept);
    setTouch(matchMedia("(pointer: coarse)").matches);
    setSheet("");
    setChoice(null);
    setResult(null);
    setBanner(null);
    const sync = (world: World) => setOwned({ build: world.build, evolved: [...world.evolved] });
    const made = createSession(
      canvas.current,
      {
        onPhase: (next) => {
          setPhase(next);
          if (next !== "choose") setChoice(null);
          if (next !== "result") setResult(null);
          if (next === "fight") sync(made.world);
        },
        onHud: (world) => paint(hud.current, world),
        onChoice: (next) => {
          sync(made.world);
          setChoice(next);
        },
        onResult: setResult,
        onStick: (side, stick) => {
          const node = sticks.current[side];
          if (!node) return;
          node.style.opacity = stick ? "1" : "0";
          if (!stick) return;
          node.style.transform = `translate(${stick.x}px,${stick.y}px)`;
          (node.lastElementChild as HTMLElement).style.transform = `translate(${stick.dx * 44}px,${stick.dy * 44}px)`;
        },
        onBanner: (title, note) => setBanner({ title, note, at: performance.now() }),
        onSaved: setSaved,
      },
      voice,
    );
    made.apply(start, calmNow());
    const fit = () => {
      const box = stage.current;
      if (box?.clientWidth) made.resize(box.clientWidth, box.clientHeight, 58);
    };
    fit();
    made.menu(kept.best?.stage ?? 1);
    made.begin();
    session.current = made;
    synth.current = voice;
    const sizes = new ResizeObserver(fit);
    sizes.observe(stage.current);
    const eye = new IntersectionObserver(([entry]) => !entry.isIntersecting && made.pause(true));
    eye.observe(canvas.current);
    const leave = () => made.pause(true);
    const hide = () => document.hidden && leave();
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

  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setBanner(null), 1700);
    return () => clearTimeout(timer);
  }, [banner]);

  const change = (next: Partial<Settings>) => {
    const after = { ...settings, ...next };
    setSettings(after);
    write({ settings: after });
    synth.current?.setVolume(after.volume);
    synth.current?.setMuted(after.muted);
    session.current?.apply(after, calmNow());
  };
  const open = (id: SheetId) => {
    session.current?.pause(true);
    setSheet(sheet === id ? "" : id);
  };
  const begin = useCallback((options: { practice: boolean; stage?: number }) => {
    last.current = options;
    setSheet("");
    // 단추에 초점이 남으면 스페이스가 대시가 아니라 단추를 누른다.
    root.current?.focus({ preventScroll: true });
    session.current?.start(options);
  }, []);
  const again = useCallback(() => begin(last.current), [begin]);
  const resume = useCallback(() => {
    setSheet("");
    root.current?.focus({ preventScroll: true });
    session.current?.pause(false);
  }, []);
  const menu = useCallback(() => {
    const kept = read();
    setSaved(kept);
    session.current?.menu(kept.best?.stage ?? 1);
  }, []);
  const pick = useCallback((offer: Offer) => {
    root.current?.focus({ preventScroll: true });
    session.current?.choose(offer);
  }, []);
  const forget = (all: boolean) => {
    const next = write(all ? { fights: 0, falls: 0, kills: 0, best: null, found: [], memory: null } : { memory: null });
    setSaved(next);
    if (phase === "menu") session.current?.menu(next.best?.stage ?? 1);
  };

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const at = session.current;
      const target = event.target as HTMLElement;
      if (!at || event.metaKey || event.ctrlKey || event.altKey) return;
      if (target !== document.body && !root.current?.contains(target)) return;
      if (target.matches("input, select, textarea")) return;
      if (event.code === "Escape") {
        if (sheet) setSheet("");
        else if (phase === "pause") resume();
        else at.pause(true);
        return;
      }
      if (sheet) return;
      if (phase === "fight") {
        if (at.key(event.code, true)) event.preventDefault();
        return;
      }
      if (event.repeat || target.closest("button, a")) return;
      if (event.code === "Enter" && phase === "menu") begin({ practice: false });
      else if (event.code === "Enter" && phase === "pause") resume();
      else if ((event.code === "Enter" || event.code === "KeyR") && phase === "result") again();
      else return;
      event.preventDefault();
    };
    const up = (event: KeyboardEvent) => session.current?.key(event.code, false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [phase, sheet, begin, resume, again]);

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

  const running = phase === "fight" || phase === "pause";
  const form = FORMS[formOf(saved.best?.stage ?? 1)];
  const liked = favorite(saved.memory);
  const flip = settings.hand === "left";

  return (
    <div
      ref={root}
      tabIndex={-1}
      role="application"
      aria-label="NEMESIS 경기장"
      className={cn(
        "on-dark relative flex h-[min(780px,calc(100svh-88px))] min-h-[540px] select-none flex-col overflow-hidden rounded-panel bg-[#080B16] text-white outline-none [&:fullscreen]:h-full [&:fullscreen]:rounded-none",
        full && "fixed inset-0 z-50 !h-[100dvh] rounded-none",
      )}
    >
      <header className="relative z-10 flex items-center border-b border-white/10 bg-[#0C1020] pl-4 pr-1.5">
        <p className="text-[15px] font-black italic tracking-[0.06em]">NEMESIS</p>
        <div className="ml-auto flex items-center">
          {phase === "fight" && (
            <IconButton label="잠시 멈추기" onClick={() => session.current?.pause(true)}>
              <Pause aria-hidden="true" />
            </IconButton>
          )}
          <SoundToggle muted={settings.muted} onChange={(muted) => change({ muted })} />
          <IconButton label="설정" aria-expanded={sheet === "settings"} onClick={() => open("settings")}>
            <Settings2 aria-hidden="true" />
          </IconButton>
          <IconButton label="전체 화면" active={full} onClick={toggleFull}>
            {full ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
          </IconButton>
        </div>
      </header>

      <div ref={stage} className="relative min-h-0 flex-1">
        <canvas ref={canvas} aria-hidden="true" className={cn("absolute inset-0 size-full touch-none", phase === "fight" && !touch && "cursor-crosshair")} />

        {/* 정보판. 숫자는 React를 거치지 않고 바로 고친다. */}
        <div aria-hidden={!running} className={cn("pointer-events-none absolute inset-x-0 top-0 grid grid-cols-[1fr_1.5fr_auto] sm:grid-cols-[1fr_1.35fr_auto] items-start gap-3 px-3 pt-2 sm:gap-6 sm:px-4", !running && "invisible")}>
          <div className="max-w-[260px]">
            <div className="flex items-baseline justify-between text-[13px] font-bold tabular-nums">
              <span ref={bind("hp")} />
              <span ref={bind("shield")} className="text-[#9BEFFF]" />
            </div>
            <span className="relative mt-0.5 block h-3 -skew-x-[18deg] overflow-hidden bg-white/15">
              <span ref={bind("hpLag")} className="absolute inset-0 origin-left bg-[#FF365E] transition-transform duration-500 ease-out" />
              <span ref={bind("hpBar")} className="absolute inset-0 origin-left bg-[#79FF98]" />
            </span>
            <span className="mt-1 block h-1.5 -skew-x-[18deg] overflow-hidden bg-white/10" ref={bind("shieldBox")}>
              <span ref={bind("shieldBar")} className="block size-full origin-left bg-[#6BE8FF]" />
            </span>
          </div>
          <div className="mx-auto w-full max-w-[460px] text-center">
            <p className="flex items-baseline justify-center gap-1.5 whitespace-nowrap text-[13px] font-bold sm:gap-2">
              <span ref={bind("foe")} className="tracking-[0.08em] text-[#FF9DB1]" />
              <span ref={bind("stage")} className="tabular-nums" />
            </p>
            <span className="relative mt-0.5 block h-3 -skew-x-[18deg] overflow-hidden bg-white/15">
              <span ref={bind("foeLag")} className="absolute inset-0 origin-left bg-white/70 transition-transform duration-500 ease-out" />
              <span ref={bind("foeBar")} className="absolute inset-0 origin-left bg-[#FF365E]" />
              <span ref={bind("foeShield")} className="absolute inset-0 origin-left bg-[#AC77FF]" />
              <span ref={bind("marks")} className="absolute inset-0" />
            </span>
          </div>
          <div className="w-[64px] text-right sm:w-[150px]">
            <p className="text-[13px] font-bold tabular-nums">
              학습 <span ref={bind("learn")} />
            </p>
            <span className="mt-0.5 block h-1.5 -skew-x-[18deg] overflow-hidden bg-white/15">
              <span ref={bind("learnBar")} className="block size-full origin-left bg-[#FFD469]" />
            </span>
            <p ref={bind("guess")} className="mt-1 hidden text-[13px] font-semibold tabular-nums text-[#C7CFEA] sm:block" />
          </div>
        </div>

        {running && !touch && (
          <>
            <Owned build={owned.build} evolved={owned.evolved} className="pointer-events-none absolute bottom-3 left-3 max-w-[calc(50%-150px)]" />
            <ul className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto flex w-fit gap-2">
              {SKILLS.map((s) => (
                <li key={s.id} className="flex flex-col items-center gap-0.5">
                  <span className="relative flex size-12 items-center justify-center overflow-hidden rounded-control border border-white/20 bg-[#0C1122]/90">
                    <Icon id={s.icon} className="size-7" />
                    <span ref={bind(`cool-${s.id}`)} className="absolute inset-0 origin-top bg-[#080B16]/75" />
                    {s.id === "dash" && <span ref={bind("charges")} className="absolute bottom-0 right-1 text-[13px] font-black tabular-nums" />}
                  </span>
                  <span className="rounded bg-[#080B16]/80 px-1.5 text-[12px] font-bold text-[#D3DAF2]">
                    <span className="sr-only">{s.name} </span>
                    {s.key}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        {(["move", "aim"] as const).map((side) => (
          <div
            key={side}
            ref={(node) => {
              sticks.current[side] = node;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 opacity-0"
          >
            <span className={cn("absolute -left-14 -top-14 size-28 rounded-full border-2", side === "move" ? "border-white/40 bg-white/[0.06]" : "border-[#6BE8FF]/60 bg-[#6BE8FF]/[0.06]")} />
            <span className={cn("absolute -left-6 -top-6 size-12 rounded-full", side === "move" ? "bg-white/60" : "bg-[#6BE8FF]/70")} />
          </div>
        ))}
        {phase === "fight" && touch && (
          <div className={cn("pointer-events-none absolute bottom-3 h-[190px] w-[190px]", flip ? "left-2" : "right-2")}>
            {SKILLS.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-label={s.name}
                className={cn(
                  "pointer-events-auto absolute flex touch-none items-center justify-center overflow-hidden rounded-full border-2 border-white/50 bg-[#0C1122]/80 active:border-white active:bg-[#6BE8FF]/40",
                  s.id === "dash" ? "bottom-0 size-[84px]" : "size-[60px]",
                  { dash: flip ? "left-0" : "right-0", special: flip ? "bottom-0 left-[98px]" : "bottom-0 right-[98px]", skill: flip ? "bottom-[82px] left-[72px]" : "bottom-[82px] right-[72px]", alt: flip ? "bottom-[104px] left-0" : "bottom-[104px] right-0" }[s.id],
                )}
                onPointerDown={(event) => {
                  event.preventDefault();
                  session.current?.button(s.id, true);
                }}
                onPointerUp={() => session.current?.button(s.id, false)}
                onPointerCancel={() => session.current?.button(s.id, false)}
                onPointerLeave={() => session.current?.button(s.id, false)}
                onContextMenu={(event) => event.preventDefault()}
              >
                <Icon id={s.icon} className={s.id === "dash" ? "size-10" : "size-7"} />
                <span ref={bind(`cool-${s.id}`)} className="absolute inset-0 origin-top bg-[#080B16]/75" />
                {s.id === "dash" && <span ref={bind("charges")} className="absolute bottom-1.5 text-sm font-black tabular-nums" />}
              </button>
            ))}
          </div>
        )}

        {banner && phase === "fight" && (
          <div key={banner.at} role="status" className="pointer-events-none absolute inset-x-0 top-[30%] text-center motion-safe:animate-[nemesis-banner_1.7s_ease-out_both]">
            <p className="text-[clamp(38px,7vw,76px)] font-black italic leading-none tracking-[-0.03em] [text-shadow:0_4px_0_#FF365E]">{banner.title}</p>
            {banner.note && <p className="mt-2 text-[17px] font-bold">{banner.note}</p>}
          </div>
        )}

        {phase === "menu" && (
          <div className="absolute inset-0 overflow-y-auto bg-[linear-gradient(0deg,rgba(8,11,22,.94),rgba(8,11,22,.5)_55%,rgba(8,11,22,0))] sm:bg-[linear-gradient(90deg,rgba(8,11,22,.95),rgba(8,11,22,.72)_42%,rgba(8,11,22,0)_68%)]">
            <div className="flex min-h-full max-w-[560px] flex-col justify-end p-5 sm:justify-center sm:p-9">
              <h2 className="sr-only">NEMESIS 시작 화면</h2>
              <Wordmark />
              <p className="mt-4 text-[17px] font-bold">당신이 강해질수록, 녀석도 강해진다.</p>
              <div className="mt-4 rounded-control border-l-4 border-[#FF365E] bg-[#0C1122]/85 px-3.5 py-2.5 text-sm">
                {saved.memory ? (
                  <>
                    <p className="font-bold text-[#FF9DB1]">{form.name}{/[LM]$/.test(form.name) ? "이" : "가"} 당신을 기억해요</p>
                    <p className="mt-0.5 leading-relaxed text-[#D3DAF2]">{memoryLine(saved)}{liked && ` 가장 잘 통한 공격은 ${liked.name}.`}</p>
                  </>
                ) : (
                  <>
                    <p className="font-bold text-[#FF9DB1]">아직 당신을 몰라요</p>
                    <p className="mt-0.5 leading-relaxed text-[#D3DAF2]">피하는 방향, 대시 습관, 자주 서는 자리를 싸우면서 배워요.</p>
                  </>
                )}
                <p className="mt-1 font-semibold tabular-nums text-[#FFD469]">
                  전투 {saved.fights}번{saved.best && <span className="ml-3">최고 {saved.best.stage}스테이지</span>}
                </p>
              </div>
              <button type="button" onClick={() => begin({ practice: false })} className="mt-4 flex min-h-[58px] w-full max-w-[300px] items-center justify-center gap-2 rounded-control bg-[#FF365E] text-xl font-black text-[#180008] transition-transform hover:bg-[#FF6B88] active:scale-95">
                <Play aria-hidden="true" className="size-6 fill-current" />
                전투 시작
              </button>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <TextButton onClick={() => open("train")}><Crosshair aria-hidden="true" /> 훈련</TextButton>
                <TextButton onClick={() => open("dex")}><BookOpen aria-hidden="true" /> 능력 도감</TextButton>
                <TextButton onClick={() => open("log")}><BrainCircuit aria-hidden="true" /> AI 분석 기록</TextButton>
              </div>
              {!touch && (
                <p className="mt-3.5 text-[13px] leading-relaxed text-[#B7C0E2]">
                  <b className="text-white">WASD</b> 이동 <b className="ml-2.5 text-white">마우스</b> 조준 <b className="ml-2.5 text-white">Space</b> 대시 <b className="ml-2.5 text-white">우클릭</b> 특수탄 <b className="ml-2.5 text-white">Q</b> 파동 <b className="ml-2.5 text-white">E</b> 미끼
                </p>
              )}
            </div>
          </div>
        )}

        {phase === "pause" && !sheet && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 overflow-y-auto bg-[#080B16]/75 p-4">
            <p className="mb-1 text-3xl font-black">잠시 멈춤</p>
            <Owned build={owned.build} evolved={owned.evolved} className="mb-2 max-w-[440px] justify-center" />
            <TextButton primary className="min-w-48" onClick={resume}><Play aria-hidden="true" /> 이어서 하기</TextButton>
            <TextButton className="min-w-48" onClick={again}><RotateCcw aria-hidden="true" /> 처음부터</TextButton>
            <TextButton className="min-w-48" onClick={() => open("dex")}><BookOpen aria-hidden="true" /> 능력 도감</TextButton>
            <TextButton className="min-w-48" onClick={() => session.current?.quit()}><Home aria-hidden="true" /> 전투 끝내기</TextButton>
          </div>
        )}
        {phase === "choose" && choice && <ChoicePanel key={choice.stage} choice={choice} build={owned.build} evolved={owned.evolved} onPick={pick} />}
        {phase === "result" && result && <ResultPanel result={result} onRetry={again} onMenu={menu} />}

        {sheet === "settings" && <Sheet title="설정" onClose={() => setSheet("")}><Options settings={settings} touch={touch} change={change} /></Sheet>}
        {sheet === "dex" && <Sheet title="능력 도감" wide onClose={() => setSheet("")}><Dex found={saved.found} /></Sheet>}
        {sheet === "log" && <Sheet title="AI 분석 기록" wide onClose={() => setSheet("")}><Log saved={saved} onForget={() => forget(false)} onReset={() => forget(true)} /></Sheet>}
        {sheet === "train" && <Sheet title="훈련" onClose={() => setSheet("")}><Train onStart={(at) => begin({ practice: true, stage: at })} /></Sheet>}
      </div>
    </div>
  );
}

function memoryLine(saved: Saved) {
  const dodge = saved.memory!.dodge;
  const sum = dodge.reduce((a, b) => a + b, 0);
  if (sum < 8) return "버릇을 읽기에는 아직 표본이 모자라요.";
  const top = dodge.indexOf(Math.max(...dodge));
  return `공격받으면 ${["오른쪽으로 피하는", "왼쪽으로 피하는", "뒤로 물러서는", "앞으로 파고드는", "제자리에 머무는"][top]} 비율 ${Math.round((dodge[top] / sum) * 100)}%.`;
}

/** 바뀐 글자와 막대만 고친다. */
function paint(at: Nodes, world: World) {
  const text = (name: string, value: string) => {
    const node = at[name];
    if (node && node.textContent !== value) node.textContent = value;
  };
  const scale = (name: string, t: number, axis = "X") => {
    const node = at[name];
    if (node) node.style.transform = `scale${axis}(${Math.max(0, Math.min(1, t)).toFixed(3)})`;
  };
  const { player: p, stats, foe, behavior: b } = world;
  text("hp", `${Math.max(0, Math.ceil(p.hp))} / ${Math.round(stats.maxHp)}`);
  scale("hpBar", p.hp / stats.maxHp);
  scale("hpLag", p.hp / stats.maxHp);
  if (at.hpBar) at.hpBar.style.background = p.hp < stats.maxHp * 0.3 ? "#FF9F43" : "#79FF98";
  const shield = world.shieldMax;
  text("shield", shield ? `보호막 ${Math.ceil(p.shield)}` : "");
  if (at.shieldBox) at.shieldBox.style.visibility = shield ? "visible" : "hidden";
  scale("shieldBar", shield ? p.shield / shield : 0);
  text("foe", FORMS[foe.form].name);
  text("stage", `STAGE ${world.stage}`);
  scale("foeBar", foe.hp / foe.max);
  scale("foeLag", foe.hp / foe.max);
  scale("foeShield", foe.shield / foe.shieldMax);
  // 보스가 모습을 바꾸는 고비를 눈금으로 보인다.
  const gates = isBoss(world.stage) ? [2 / 3, 1 / 3] : [];
  if (at.marks && at.marks.dataset.stage !== String(world.stage)) {
    at.marks.dataset.stage = String(world.stage);
    at.marks.replaceChildren(
      ...gates.map((g) => {
        const tick = document.createElement("span");
        tick.style.cssText = `position:absolute;top:0;bottom:0;width:3px;background:#080B16;left:${g * 100}%`;
        return tick;
      }),
    );
  }
  const tries = world.mind.attacks.arms.reduce((sum, a) => sum + a.tries, 0);
  const learned = world.mind.style === "adaptive" ? (Math.min(1, b.dodges / 8) + Math.min(1, b.guesses / 60) + Math.min(1, tries / 30)) / 3 : 0;
  text("learn", world.mind.style === "adaptive" ? `${Math.round(learned * 100)}%` : "꺼짐");
  scale("learnBar", learned);
  text("guess", world.mind.style !== "adaptive" ? "" : b.guesses < 60 ? "움직임 관찰 중" : `예측 정확도 ${Math.round((b.right / b.guesses) * 100)}%`);
  scale("cool-dash", p.charges > 0 ? 0 : p.recharge / stats.dashCooldown, "Y");
  text("charges", world.dashes > 1 ? String(p.charges) : "");
  scale("cool-special", p.special / (PLAYER.specialCooldown * (1 - level(world.build, "overcharge") * 0.1)), "Y");
  scale("cool-skill", p.skill / stats.skillCooldown, "Y");
  scale("cool-alt", p.alt / PLAYER.altCooldown, "Y");
}
