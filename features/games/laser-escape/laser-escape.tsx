"use client";

import { ArrowDown, Hand, Home, Pause, PersonStanding, Play, RotateCcw, Settings2, SkipForward } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SoundToggle } from "@/components/content/sound-toggle";
import type { Synth } from "@/engines/audio/synth";
import { JOINTS } from "@/engines/laser/body";
import { LIVES, type Game } from "@/engines/laser/game";
import { ITEMS, ITEM_IDS } from "@/engines/laser/items";
import { cn } from "@/lib/utils";
import { playArm, playEnd, playGo } from "@/lib/track";
import { IconButton, PanelHead, TextButton } from "../controls";
import { Joystick } from "../joystick";
import { FullButton, LeaveButton, useImmersion, useStage } from "../shell";
import { createVoice } from "../voice";
import { GLYPH } from "./draw/orbs";
import type { Pad } from "./input";
import { ErrorPanel, Loading, Menu, Options, RankingPanel, ResultPanel, SetupPanel, TurnPanel, levelName } from "./panels";
import { DEFAULT, parse, read, write, type Saved, type Settings } from "./records";
import { createSession, type ErrorKind, type Options as Start, type PauseWhy, type Phase, type Player, type Result, type Session, type Setup } from "./session";

type Nodes = Record<string, HTMLElement | null>;
const calmNow = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const PAUSED: Record<PauseWhy, { title: string; text: string }> = {
  asked: { title: "잠시 멈춤", text: "어깨를 풀고 쉬어 가세요" },
  lost: { title: "얼굴이 안 보여요", text: "화면 앞으로 돌아오면 저절로 이어져요" },
  hidden: { title: "잠시 멈췄어요", text: "다른 화면을 보는 동안 카메라를 껐어요" },
};

export function LaserEscape() {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const session = useRef<Session | null>(null);
  const synth = useRef<Synth | null>(null);
  const hud = useRef<Nodes>({});
  const fill = useRef<HTMLElement | null>(null);
  const last = useRef<Start>({ mode: "classic", keys: false });
  const [phase, setPhase] = useState<Phase>("menu");
  const [error, setError] = useState<ErrorKind | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT);
  const [saved, setSaved] = useState<Saved>(() => parse(null));
  const [load, setLoad] = useState({ ratio: 0, opened: false });
  const [setup, setSetup] = useState<Setup>({ step: "find", problem: "away" });
  const [count, setCount] = useState(3);
  const [why, setWhy] = useState<PauseWhy>("asked");
  const [training, setTraining] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [party, setParty] = useState<{ players: Player[]; turn: number }>({ players: [], turn: 0 });
  const [banner, setBanner] = useState<{ title: string; note: string; at: number } | null>(null);
  const [keys, setKeys] = useState(false);
  const [options, setOptions] = useState(false);
  const [touch, setTouch] = useState(false);
  const bind = (name: string) => (node: HTMLElement | null) => {
    hud.current[name] = node;
  };

  useEffect(() => {
    if (!canvas.current || !stage.current) return;
    const voice = createVoice();
    const kept = read();
    const start = { ...DEFAULT, ...kept.settings };
    voice.setVolume(start.volume);
    voice.setMuted(start.muted);
    // 다른 페이지에 다녀오면 화면의 상태만 남아 있으므로 모두 처음으로 돌린다.
    setSettings(start);
    setSaved(kept);
    setTouch(matchMedia("(pointer: coarse)").matches);
    setPhase("menu");
    setError(null);
    setResult(null);
    setBanner(null);
    setOptions(false);
    const made = createSession(
      canvas.current,
      {
        onPhase: (next) => {
          setPhase(next);
          if (next === "play") playGo();
        },
        onError: setError,
        onLoad: (ratio, opened) => setLoad({ ratio, opened }),
        onSetup: setSetup,
        onFill: (ratio) => {
          if (fill.current) fill.current.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio)).toFixed(3)})`;
        },
        onCount: setCount,
        onPause: setWhy,
        onHud: (game) => paint(hud.current, game),
        onBanner: (title, note) => setBanner({ title, note, at: performance.now() }),
        onTraining: setTraining,
        onResult: (next) => {
          setResult(next);
          playEnd("fail", { score: next.stats.score, stage: next.stats.level, failPoint: "laser" });
        },
        onParty: (players, turn) => setParty({ players, turn }),
        onSaved: setSaved,
      },
      voice,
    );
    made.apply(start, calmNow());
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
    const hide = () => document.hidden && made.pause("hidden");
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
  const begin = useCallback((next: Start) => {
    last.current = next;
    setKeys(next.keys);
    setOptions(false);
    root.current?.focus({ preventScroll: true });
    playArm({ mode: next.mode, input: next.keys ? "keys" : "camera" });
    session.current?.start(next);
  }, []);
  const again = useCallback(() => begin(last.current), [begin]);
  const menu = useCallback(() => session.current?.menu(), []);
  const resume = useCallback(() => {
    setOptions(false);
    root.current?.focus({ preventScroll: true });
    void session.current?.resume();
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
        else if (phase === "replay") at.skipReplay();
        else at.pause();
        return;
      }
      if (options || error) return;
      if (phase === "play") {
        if (keys && at.key(event.code, true)) event.preventDefault();
        else if (event.code === "Space" && !target.closest("button")) {
          event.preventDefault();
          at.pause();
        }
        return;
      }
      if (event.repeat || target.closest("button, a")) return;
      if (event.code !== "Enter" && event.code !== "Space") return;
      if (phase === "pause") resume();
      else if (phase === "result") again();
      else if (phase === "replay") at.skipReplay();
      else if (phase === "turn") at.play();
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
  }, [phase, options, error, keys, resume, again]);

  const frame = useStage(root);
  useImmersion(["loading", "setup", "count", "play"].includes(phase), useCallback(() => session.current?.pause(), []));

  const running = !error && (phase === "play" || phase === "pause" || phase === "count");
  const name = party.players[party.turn]?.name;
  return (
    <div
      ref={root}
      data-stage=""
      tabIndex={-1}
      role="application"
      aria-label="LASER ESCAPE 보안 구역"
      data-phase={error ? "error" : phase}
      className={cn(
        "on-dark relative flex select-none flex-col overflow-hidden rounded-panel bg-[#070B14] text-white outline-none",
      )}
    >
      <header className="relative z-20 flex items-center border-b border-white/10 bg-[#0B1120] pl-4 pr-1.5">
        <LeaveButton className="-ml-2.5 mr-0.5" />
        <p className="text-[15px] font-black tracking-[0.02em]">
          LASER <span className="text-[#D9FF72]">ESCAPE</span>
        </p>
        <div className="ml-auto flex items-center">
          {phase === "play" && (
            <IconButton label="잠시 멈추기" onClick={() => session.current?.pause()}>
              <Pause aria-hidden="true" />
            </IconButton>
          )}
          <SoundToggle muted={settings.muted} onChange={(muted) => change({ muted })} />
          <IconButton
            label="설정"
            aria-expanded={options}
            onClick={() => {
              session.current?.pause();
              setOptions(!options);
            }}
          >
            <Settings2 aria-hidden="true" />
          </IconButton>
          <FullButton stage={frame} />
        </div>
      </header>

      <div ref={stage} className="relative min-h-0 flex-1">
        <canvas ref={canvas} aria-hidden="true" className={cn("absolute inset-0 size-full", keys && phase === "play" && "touch-none")} />

        {/* 정보판. 숫자는 React를 거치지 않고 바로 고친다. */}
        <div aria-hidden={!running} className={cn("pointer-events-none absolute inset-x-0 top-0 grid grid-cols-[1fr_1.1fr_1fr] items-start gap-2 px-3 pt-2.5 sm:px-4", !running && "invisible")}>
          <div>
            <p className="flex gap-1" ref={bind("lives")}>
              <span className="sr-only" ref={bind("livesText")} />
              {Array.from({ length: LIVES }, (_, i) => (
                <svg key={i} aria-hidden="true" viewBox="0 0 24 24" className="size-6 fill-[#FF2548] stroke-white/80 transition-[transform,fill] duration-300 data-[off=true]:scale-75 data-[off=true]:fill-transparent data-[off=true]:stroke-white/40 sm:size-7" ref={(node) => { hud.current[`life${i}`] = node as unknown as HTMLElement; }}>
                  <path strokeWidth="1.6" d="M12 20.5S3.5 15.2 3.5 9.3A4.5 4.5 0 0 1 12 7.2a4.5 4.5 0 0 1 8.5 2.1c0 5.9-8.5 11.2-8.5 11.2z" />
                </svg>
              ))}
            </p>
            <ul className="mt-1.5 flex flex-wrap gap-1">
              {ITEM_IDS.filter((id) => ITEMS[id].seconds > 0).map((id) => (
                <li key={id} hidden ref={bind(`fx-${id}`)} className="relative overflow-hidden rounded-md bg-[#0C1322]/90 px-1.5 py-1 text-[13px] font-bold">
                  <span className="relative flex items-center gap-1">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 fill-none" stroke={ITEMS[id].color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={GLYPH[id]} /></svg>
                    <span className="hidden sm:inline">{ITEMS[id].name}</span>
                  </span>
                  <span ref={bind(`fxbar-${id}`)} className="absolute inset-x-0 bottom-0 h-[3px] origin-left" style={{ background: ITEMS[id].color }} />
                </li>
              ))}
            </ul>
          </div>
          <div className="text-center">
            <p ref={bind("where")} className="truncate text-[13px] font-bold tracking-[0.04em] [text-shadow:0_1px_5px_#070B14] sm:text-[15px]" />
            <span className="mx-auto mt-1 block h-2.5 max-w-[340px] overflow-hidden rounded-full bg-white/15">
              <span ref={bind("bar")} className="block size-full origin-left bg-[#36D8FF]" />
            </span>
          </div>
          <div className="text-right tabular-nums">
            <p ref={bind("score")} className="text-[22px] font-black leading-none tracking-[-0.02em] sm:text-[30px]" />
            <p ref={bind("combo")} className="mt-1 text-[13px] font-bold text-[#D9FF72] sm:text-[15px]" />
          </div>
        </div>

        {settings.debug && !error && phase !== "menu" && <Debug session={session} />}
        {phase === "play" && training && (
          <div className="absolute inset-x-0 bottom-3 flex justify-center">
            <TextButton className="bg-[#0C1322]" onClick={() => session.current?.skipTraining()}>연습 건너뛰기</TextButton>
          </div>
        )}
        {phase === "play" && keys && touch && <Buttons onPress={(pad, down) => session.current?.press(pad, down)} />}
        {(phase === "count" || phase === "play") && keys && !touch && (
          <p className={cn("pointer-events-none absolute inset-x-0 bottom-1.5 mx-auto w-fit rounded-md bg-[#070B14]/80 px-2.5 py-1 text-[13px] font-semibold text-[#D5DDEE]")}>
            <b className="text-white">← →</b> 기울이기 <b className="ml-2.5 text-white">↓</b> 낮추기 <b className="ml-2.5 text-white">Q E</b> 손 뻗기 <b className="ml-2.5 text-white">W</b> 팔 벌리기
          </p>
        )}
        {banner && phase === "play" && (
          <div key={banner.at} role="status" className="pointer-events-none absolute inset-x-0 top-[56%] text-center motion-safe:animate-[nemesis-banner_1.7s_ease-out_both]">
            <p className="text-[clamp(36px,7vw,74px)] font-black leading-none tracking-[-0.03em] [text-shadow:0_0_28px_#FF2548,0_3px_0_#070B14]">{banner.title}</p>
            {banner.note && <p className="mt-2 text-[17px] font-bold [text-shadow:0_1px_6px_#070B14]">{banner.note}</p>}
          </div>
        )}
        {phase === "count" && !error && (
          <div role="status" className="pointer-events-none absolute inset-0 flex flex-col items-center pt-[72px]">
            <p key={count} className="text-[clamp(96px,18vw,170px)] font-black leading-none tabular-nums text-[#D9FF72] [text-shadow:0_4px_30px_#070B14] motion-safe:animate-[match-in_.2s_ease-out]">{count || "시작"}</p>
            {training && <p className="text-xl font-bold [text-shadow:0_1px_8px_#070B14]">먼저 하나만 피해 보세요</p>}
          </div>
        )}

        {phase === "menu" && !error && <Menu saved={saved} settings={settings} change={change} onStart={(mode, byKeys, names) => begin({ mode, keys: byKeys, names })} />}
        {phase === "loading" && !error && <Loading {...load} onCancel={menu} />}
        {phase === "setup" && !error && (
          <SetupPanel
            setup={setup}
            name={name}
            fill={(node) => {
              fill.current = node;
            }}
            onSkip={() => session.current?.nextStep()}
            onSit={() => {
              change({ stand: false });
              session.current?.remeasure();
            }}
            onMenu={menu}
          />
        )}
        {phase === "pause" && !options && !error && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 overflow-y-auto bg-[#070B14]/75 p-4 text-center">
            <p role="status" className="text-3xl font-black">{PAUSED[why].title}</p>
            <p className="mb-1.5 text-[15px] text-[#D5DDEE]">{PAUSED[why].text}</p>
            <TextButton primary className="min-w-52" onClick={resume}><Play aria-hidden="true" /> 이어서 하기</TextButton>
            <TextButton className="min-w-52" onClick={again}><RotateCcw aria-hidden="true" /> 처음부터</TextButton>
            <TextButton className="min-w-52" onClick={() => session.current?.quit()}><Home aria-hidden="true" /> 끝내기</TextButton>
          </div>
        )}
        {phase === "replay" && (
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4">
            <p className="w-fit rounded-md bg-[#0C1322]/90 px-2.5 py-1.5 text-[15px] font-bold">마지막 순간</p>
            <TextButton primary className="pointer-events-auto ml-auto" onClick={() => session.current?.skipReplay()}><SkipForward aria-hidden="true" /> 건너뛰기</TextButton>
          </div>
        )}
        {phase === "result" && result && <ResultPanel result={result} look={keys ? "keys" : "camera"} onRetry={again} onReplay={() => session.current?.replay()} onMenu={menu} />}
        {phase === "turn" && !error && <TurnPanel players={party.players} turn={party.turn} onGo={() => session.current?.play()} onMenu={menu} />}
        {phase === "ranking" && <RankingPanel players={party.players} onAgain={again} onMenu={menu} />}
        {error && <ErrorPanel kind={error} onRetry={again} onKeys={() => begin({ ...last.current, keys: true })} onMenu={menu} />}
        {options && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070B14]/70 p-3">
            <div role="dialog" aria-label="설정" className="max-h-full w-full max-w-[400px] overflow-y-auto rounded-panel border border-white/15 bg-[#0F1729] p-4">
              <PanelHead title="설정" onClose={() => setOptions(false)} />
              <div className="space-y-3"><Options settings={settings} change={change} /></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const BUTTONS: { pad: Pad; label: string; icon: typeof Hand; className: string }[] = [
  { pad: "down", label: "낮추기", icon: ArrowDown, className: "bottom-[92px] right-3 size-[66px]" },
  { pad: "out", label: "팔 벌리기", icon: PersonStanding, className: "bottom-[92px] right-[86px] size-[66px]" },
  { pad: "handL", label: "왼손", icon: Hand, className: "bottom-3 right-[86px] size-[66px] [&>svg]:-scale-x-100" },
  { pad: "handR", label: "오른손", icon: Hand, className: "bottom-3 right-3 size-[66px]" },
];
function Buttons({ onPress }: { onPress: (pad: Pad, down: boolean) => void }) {
  const on = useRef(new Set<Pad>());
  const tilt = (x: number, y: number) => {
    const want: [Pad, boolean][] = [["left", x < -0.38], ["right", x > 0.38], ["down", y > 0.55], ["out", y < -0.55]];
    for (const [pad, down] of want) {
      if (on.current.has(pad) === down) continue;
      if (down) on.current.add(pad);
      else on.current.delete(pad);
      onPress(pad, down);
    }
  };
  const buttons = BUTTONS.map(({ pad, label, icon: Icon, className }) => (
    <button
      key={pad}
      type="button"
      aria-label={label}
      className={cn("absolute flex touch-none items-center justify-center rounded-full border-2 border-white/50 bg-[#0C1322]/75 active:border-[#D9FF72] active:bg-[#D9FF72]/40 [&>svg]:size-7", className)}
      onPointerDown={(event) => {
        event.preventDefault();
        onPress(pad, true);
      }}
      onPointerUp={() => onPress(pad, false)}
      onPointerCancel={() => onPress(pad, false)}
      onPointerLeave={() => onPress(pad, false)}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Icon aria-hidden="true" />
    </button>
  ));
  return (
    <>
      <Joystick tint="#D9FF72" onMove={tilt} />
      {buttons}
    </>
  );
}

/** 인식 상태. 1초에 네 번만 고친다. */
function Debug({ session }: { session: React.RefObject<Session | null> }) {
  const [data, setData] = useState<ReturnType<Session["debug"]> | null>(null);
  useEffect(() => {
    const timer = setInterval(() => {
      const now = session.current?.debug();
      if (now) setData({ ...now });
    }, 250);
    return () => clearInterval(timer);
  }, [session]);
  if (!data) return null;
  const rows: [string, string][] = [
    ["화면", `${data.renderFps.toFixed(0)}fps`],
    ["추론", `${data.poseFps.toFixed(1)}fps`],
    ["추론 시간", `평균 ${data.inferMean.toFixed(1)} · P95 ${data.inferP95.toFixed(1)}ms`],
    ["찍고 그리기까지", `${data.latency.toFixed(0)}ms (추정)`],
    ["떨림 거르기 전", `${(data.jitterRaw * 100).toFixed(2)}%`],
    ["떨림 거른 뒤", `${(data.jitterFiltered * 100).toFixed(2)}%`],
  ];
  return (
    <div className="pointer-events-none absolute left-2 top-[76px] max-h-[calc(100%-90px)] w-[290px] overflow-hidden whitespace-nowrap rounded-control bg-[#070B14]/85 p-2 font-mono text-[12px] leading-[1.45] text-[#D5DDEE]">
      <dl>
        {rows.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-2"><dt>{name}</dt><dd className="tabular-nums text-white">{value}</dd></div>
        ))}
      </dl>
      <table className="mt-1.5 w-full text-right tabular-nums">
        <thead><tr><th className="text-left font-normal">관절</th><th className="font-normal text-[#FF9BE4]">원본</th><th className="font-normal text-[#D9FF72]">거름</th><th className="font-normal">신뢰</th></tr></thead>
        <tbody>
          {JOINTS.slice(0, 11).map((joint, i) => (
            <tr key={joint}>
              <td className="text-left">{joint}</td>
              {[data.raw, data.body].map((b, k) => <td key={k}>{b.c[i] > 0 ? `${b.p[i * 2].toFixed(2)},${b.p[i * 2 + 1].toFixed(2)}` : "-"}</td>)}
              <td>{data.body.c[i].toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 바뀐 글자와 막대만 고친다. */
function paint(at: Nodes, game: Game) {
  const text = (name: string, value: string) => {
    const node = at[name];
    if (node && node.textContent !== value) node.textContent = value;
  };
  const scale = (name: string, t: number) => {
    const node = at[name];
    if (node) node.style.transform = `scaleX(${Math.max(0, Math.min(1, t)).toFixed(3)})`;
  };
  for (let i = 0; i < LIVES; i++) if (at[`life${i}`]) at[`life${i}`]!.dataset.off = String(i >= game.lives);
  text("livesText", `생명 ${Math.max(0, game.lives)}`);
  text("score", Math.round(game.stats.score).toLocaleString());
  text("combo", game.combo > 1 ? `${game.combo} 콤보 ×${game.multiplier.toFixed(2)}` : "");
  text("where", game.boss ? game.boss.spec.name : levelName(game.mode, game.stats.level));
  scale("bar", game.boss ? game.boss.hp / game.boss.max : game.progress);
  if (at.bar) at.bar.style.background = game.boss ? "#FF2548" : "#36D8FF";
  for (const id of ITEM_IDS) {
    const left = game.effects[id];
    const node = at[`fx-${id}`];
    if (node) node.hidden = !left;
    if (left) scale(`fxbar-${id}`, left / ITEMS[id].seconds);
  }
}
