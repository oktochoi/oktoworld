"use client";

import { BookOpen, ChevronLeft, ChevronRight, ClipboardList, DoorClosed, Pause, Play, Settings2, TriangleAlert, Unplug, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SoundToggle } from "@/components/content/sound-toggle";
import type { Synth } from "@/engines/audio/synth";
import { catalogs,isTheme,location as place,themes,type Theme } from "@/engines/night/themes";
import { CAMERAS, KINDS, KIND_IDS, type CameraId, type Kind } from "@/engines/night/anomalies";
import { LEVELS, LEVEL_IDS, type Level } from "@/engines/night/levels";
import { label, type Event, type Shift } from "@/engines/night/shift";
import { cn } from "@/lib/utils";
import { shareLink } from "@/lib/short-links";
import { playArm, playEnd, playGo, shared } from "@/lib/track";
import { IconButton, PanelHead, Range, Segments } from "../controls";
import { FullButton, LeaveButton, useImmersion, useStage } from "../shell";
import { MixRanges, createVoice } from "../voice";
import { Button, ReportSheet } from "./panels";
import { Codex, Manual } from "./papers";
import { DEFAULT, challengeUrl, read, readChallenge, saveSettings, type Challenge, type Saved, type Settings } from "./records";
import { createSession, type Phase, type Result, type Session } from "./session";

type Choice = Level;
type Sheet = "none" | "kinds" | "manual" | "codex" | "settings";
const fresh = () => crypto.getRandomValues(new Uint32Array(1))[0];
const clockText = (hour: number) => {
  const h = Math.floor(hour) % 12;
  return `${String(h === 0 ? 12 : h)}:${String(Math.floor((hour % 1) * 60)).padStart(2, "0")}`;
};
/** 화면에 찍히는 시각. 촬영 시각처럼 초까지 적는다. */
const stamp = (hour: number) => {
  const s = Math.floor(hour * 3600);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
};
interface Line {
  id: number;
  text: string;
  tone: "good" | "bad" | "plain";
  at: string;
}

export function NightShift() {
  const [inspecting,inspect]=useState(false);
  const [selected,selectTheme]=useState<Theme|null>(null);
  const theme=selected??"lab";
  const CODEX=catalogs[theme].codex;
  useEffect(()=>{
    if(process.env.NODE_ENV==="development")inspect(new URLSearchParams(location.search).has("night-inspect"));
    const link=readChallenge(location.search);
    if(link&&link!=="old"){selectTheme(link.theme??"lab");return}
    try{const saved=localStorage.getItem("okto:night-shift:theme");selectTheme(isTheme(saved)?saved:"lab")}catch{selectTheme("lab")}
  },[]);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const session = useRef<Session | null>(null);
  const synth = useRef<Synth | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [phase, setPhase] = useState<Phase>("menu");
  const [choice, setChoice] = useState<Choice>("easy");
  const [settings, setSettings] = useState<Settings>(DEFAULT);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [sheet, setSheet] = useState<Sheet>("none");
  const [, setTick] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [notice, setNotice] = useState<{ text: string; tone: Line["tone"] } | null>(null);
  const [trouble, setTrouble] = useState(false);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [message, setMessage] = useState("");
  const counter = useRef(0);

  const tell = useCallback((text: string, tone: Line["tone"], show = true) => {
    const shift = session.current?.shift;
    setLines((before) => [{ id: ++counter.current, text, tone, at: shift ? clockText(shift.hour) : "" }, ...before].slice(0, 5));
    if (show) setNotice({ text, tone });
  }, []);
  const onEvent = useCallback(
    (event: Event) => {
      if (event.type === "found") tell(`${event.name}, 처리 완료`, "good");
      else if (event.type === "wrong") tell(event.near ? "이상은 있지만 종류가 달라요" : "이상을 확인하지 못했어요", "bad");
      else if (event.type === "missed") tell(`놓쳤어요: ${event.name}`, "bad");
      else if (event.type === "suspended") tell("틀린 신고가 이어져 신고가 잠시 막혔어요", "bad");
      else if (event.type === "alarm") {
        if (event.on) tell("이상현상이 한도까지 쌓였어요. 하나라도 줄이세요", "bad");
        else tell("경보가 멎었어요", "good");
      } else if (event.type === "knock") tell("누가 문을 두드려요", "bad");
      else if (event.type === "lock") tell(event.useful ? "문을 잠갔어요. 발소리가 멀어져요" : "문을 잠갔어요. 아무도 없었어요", event.useful ? "good" : "plain");
      else if (event.type === "cut") tell(event.useful ? "회선을 끊어 막았어요" : "회선을 끊었지만 막을 것이 없었어요", event.useful ? "good" : "bad");
      else if (event.type === "page") tell(event.right ? "없던 지침을 지웠어요" : "그 줄은 원래 있던 지침이에요", event.right ? "good" : "bad");
      else if (event.type === "hour" && event.hour > 0 && event.hour < 6) tell(`${event.hour}시`, "plain");
      else if (event.type === "end") setSheet("none");
    },
    [tell],
  );

  useEffect(() => {
    if (!selected||!canvas.current || !root.current) return;
    const voice = createVoice();
    const found = read(theme);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mine = { ...DEFAULT, calm, ...read().settings };
    voice.setVolume(mine.volume);
    voice.setMuted(mine.muted);
    setSettings(mine);
    setSaved(found);
    const made = createSession(
      canvas.current,
      {
        onPhase: (next) => {
          setPhase(next);
          if (next === "playing") playGo();
        },
        onTick: () => setTick((n) => n + 1),
        onEvent,
        onResult: (next) => {
          setResult(next);
          const { ending } = next.shift;
          const lost = ending === "handover" || ending === "visitor" || ending === "worker";
          playEnd(lost ? "fail" : "complete", { score: next.report.score, failPoint: ending ?? undefined });
          setSaved(read(theme));
        },
        onTrouble: setTrouble,
      },
      voice,theme,
    );
    made.apply(mine);
    session.current = made;
    synth.current = voice;
    // 다른 페이지에 다녀오면 화면의 상태는 남아 있고 게임만 새로 만들어진다. 시작 화면으로 맞춘다.
    setPhase("menu");
    setSheet("none");
    setResult(null);
    setLines([]);
    setNotice(null);
    setTrouble(false);
    const got = readChallenge(location.search);
    if (got === "old") setMessage("이상현상이 바뀌어 받은 밤을 그대로 열 수 없어요");
    else if (got && (got.theme??"lab")===theme) {
      setChallenge(got);
      setChoice(got.level);
    }
    const eye = new IntersectionObserver(([entry]) => made.show(entry.isIntersecting));
    eye.observe(canvas.current);
    return () => {
      eye.disconnect();
      made.dispose();
      voice.dispose();
      session.current = null;
    };
  }, [onEvent,theme,selected]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3200);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4500);
    return () => clearTimeout(timer);
  }, [message]);

  const change = (next: Partial<Settings>) => {
    const after = { ...settings, ...next };
    setSettings(after);
    saveSettings(after);
    synth.current?.setVolume(after.volume);
    synth.current?.setMuted(after.muted);
    session.current?.apply(after);
  };
  const begin = useCallback(
    (which: Choice) => {
      const level: Level = which;
      const seed = challenge?.level === level ? challenge.seed : fresh();
      setChoice(which);
      setSheet("none");
      setLines([]);
      setNotice(null);
      setMessage("");
      setResult(null);
      root.current?.focus({ preventScroll: true });
      try{localStorage.setItem("okto:night-shift:theme",theme)}catch{}
      playArm({ mode: theme, difficulty: String(level) });
      void session.current?.start(level, seed).then(() => {
        if (session.current?.phase === "playing") tell("평소 모습을 외워 두세요. 곧 달라지기 시작해요", "plain");
      });
    },
    [challenge, tell,theme],
  );
  const openKinds = useCallback(() => {
    if (session.current?.shift?.canReport) setSheet("kinds");
  }, []);
  const send = (kind: Kind) => {
    session.current?.report(kind);
    setSheet("none");
    root.current?.focus({ preventScroll: true });
  };
  const look = (camera: CameraId) => {
    session.current?.look(camera);
    setSheet((now) => (now === "kinds" ? "none" : now));
  };

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const at = session.current;
      const target = event.target as HTMLElement;
      if (!at || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if (target !== document.body && !root.current?.contains(target)) return;
      if (target.matches("input, select, textarea")) return;
      if (event.code === "Escape") {
        if (sheet !== "none") setSheet("none");
        else if (at.phase === "playing") at.pause();
        else if (at.phase === "paused") at.resume();
        return;
      }
      if (at.phase === "paused" && event.code === "KeyP") return at.resume();
      if (at.phase !== "playing" || !at.shift) return;
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
      if (digit) {
        const camera = at.shift.cameras.find((id) => CAMERAS[id].no === Number(digit[1]));
        if (camera) look(camera);
        return;
      }
      const onButton = Boolean(target.closest("button, a"));
      if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
        event.preventDefault();
        at.turn(event.code === "ArrowLeft" ? -1 : 1);
        setSheet((now) => (now === "kinds" ? "none" : now));
      } else if (event.code === "KeyF" || (event.code === "Space" && !onButton)) {
        event.preventDefault();
        if (sheet === "kinds") setSheet("none");
        else openKinds();
      } else if (event.code === "KeyM") setSheet((now) => (now === "manual" ? "none" : "manual"));
      else if (event.code === "KeyL") at.lock();
      else if (event.code === "KeyC") at.cut();
      else if (event.code === "KeyP") at.pause();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [sheet, openKinds]);

  const stage = useStage(root);
  useImmersion(phase === "loading" || phase === "playing", useCallback(() => session.current?.pause(), []));
  const share = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(shareLink(challengeUrl(location.origin, { theme,level: result.shift.level, seed: result.shift.seed, score: result.report.score })));
      shared("copy");
      setMessage("주소를 복사했어요. 받은 사람도 같은 순서로 같은 일을 겪어요");
    } catch {
      setMessage("주소를 복사하지 못했어요");
    }
  };

  // 진행 상황은 세션이 들고 있고, 눈금이 울릴 때마다 다시 읽는다.
  const shift = session.current?.shift ?? null;
  const on = phase === "playing" || phase === "paused";
  const wrongName = shift?.view().effect === "label";
  const shown: CameraId = wrongName && shift ? (["parking", "storage", "laboratory"] as const)[shift.seed % 3] : (shift?.viewing ?? "lobby");
  const best = saved?.best[choice as Level];
  // 날짜는 브라우저에서 기록을 읽은 뒤에만 확인한다.

  return (
    <div
      ref={root}
      data-stage=""
      tabIndex={-1}
      role="application"
      aria-label="NIGHT SHIFT 관제실"
      className={cn(
        "on-dark relative flex select-none flex-col overflow-hidden rounded-panel bg-[#0A0E11] text-[#B8C7BE] outline-none",
      )}
    >
      <header className="relative z-10 flex items-center border-b border-white/10 pl-4 pr-1.5">
        <LeaveButton className="-ml-2.5 mr-0.5" />
        <p className={cn("whitespace-nowrap text-[15px] font-black tracking-[0.04em] text-[#F0F6F2]", on && "mr-3 max-sm:hidden")}>NIGHT SHIFT</p>
        {on && shift && (
          <p className="whitespace-nowrap text-[15px] font-extrabold tabular-nums text-[#F0F6F2]">
            {shift.cycle > 0 ? `${shift.cycle + 1}번째 밤 ` : ""}
            {clockText(shift.hour)}
            <span className="ml-1 text-[13px] font-semibold text-[#9FB0A6]">AM</span>
          </p>
        )}
        <div className="ml-auto flex items-center">
          {phase === "playing" && (
            <IconButton label="잠시 멈추기" onClick={() => session.current?.pause()}>
              <Pause aria-hidden="true" />
            </IconButton>
          )}
          <SoundToggle muted={settings.muted} onChange={(muted) => change({ muted })} />
          <IconButton label="설정" aria-expanded={sheet === "settings"} onClick={() => setSheet(sheet === "settings" ? "none" : "settings")}>
            <Settings2 aria-hidden="true" />
          </IconButton>
          <FullButton stage={stage} />
        </div>
      </header>

      <div className={cn("relative flex min-h-0 flex-1", on || phase === "ending" ? "flex-col lg:flex-row landscape:max-lg:flex-row" : "")}>
        <div className={cn("relative flex min-w-0 flex-col justify-center bg-[#050709]", on || phase === "ending" ? "min-h-[180px] flex-1 lg:min-h-0" : "flex-1")}>
          <div
            className={cn("relative w-full touch-pan-y", on || phase === "ending" ? "mx-auto aspect-video lg:max-h-full" : "h-full")}
            onPointerDown={(event) => {
              swipe.current = { x: event.clientX, y: event.clientY };
            }}
            onPointerUp={(event) => {
              const from = swipe.current;
              swipe.current = null;
              if (!from || event.pointerType === "mouse" || phase !== "playing") return;
              const dx = event.clientX - from.x;
              if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(event.clientY - from.y) * 1.5) session.current?.turn(dx < 0 ? 1 : -1);
            }}
          >
            <canvas key={theme} ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
            {process.env.NODE_ENV==="development"&&inspecting&&phase==="playing"&&shift&&(
              <select aria-label="카메라 사건 검수" className="absolute left-2 top-10 z-20 max-w-[80%] bg-black text-xs text-white" value="" onChange={event=>{
                const [camera,id]=event.target.value.split(":")
                session.current?.inspect(camera as CameraId,id)
              }}>
                <option disabled value="">개발용 · 카메라와 사건</option>
                {([...shift.rules.cameras,"unknown"] as CameraId[]).map(camera=>
                  <optgroup key={camera} label={place(theme,camera).name||"CAM 09"}>
                    <option value={camera+":"}>{label(camera)} 정상</option>
                    {[...catalogs[theme].byId.values()].filter(a=>a.cameraId===camera&&a.progressionStages.every(s=>!s.camera||shift.cameras.includes(s.camera))).map(a=><option key={a.id} value={camera+":"+a.id}>{a.name}</option>)}
                  </optgroup>)}
              </select>
            )}
            {on && shift && <Overlay shift={shift} shown={shown} notice={notice} />}
            {trouble && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#050709]/80 p-4 text-center">
                <p className="font-bold text-[#F0F6F2]">영상을 불러오지 못했어요. 연결을 확인하고 다시 눌러 주세요</p>
                <Button primary onClick={() => session.current?.retry()}>다시 불러오기</Button>
              </div>
            )}
          </div>
        </div>
        {on && shift && (
          <Desk
            shift={shift}
            lines={lines}
            picking={sheet === "kinds"}
            onLook={look}
            onTurn={(by) => {
              session.current?.turn(by);
              if (sheet === "kinds") setSheet("none");
            }}
            onPick={openKinds}
            onSend={send}
            onCancel={() => setSheet("none")}
            onManual={() => setSheet("manual")}
            onLock={() => session.current?.lock()}
            onCut={() => session.current?.cut()}
          />
        )}
        {(phase === "menu" || phase === "loading") && (
          <div className="absolute inset-0 overflow-y-auto bg-gradient-to-r from-[#050709]/95 via-[#050709]/70 to-[#050709]/10 max-sm:bg-[#050709]/70">
            <div className="flex min-h-full max-w-[520px] flex-col justify-center px-5 py-5 sm:px-9">
              <h2 className="text-[clamp(52px,8.4vw,92px)] font-black leading-[0.86] tracking-[-0.045em] text-[#F0F6F2]">
                NIGHT
                <br />
                SHIFT
              </h2>
              <p className="mt-4 text-[17px] font-bold leading-relaxed text-[#DCE6E0]">
                {themes[theme].about}
              </p>
              <div role="group" aria-label="감시 장소" className="mt-3 grid grid-cols-3 gap-1.5">
                {(Object.keys(themes) as Theme[]).map(id=>(
                  <button key={id} type="button" disabled={phase==="loading"} aria-pressed={id===theme}
                    onClick={()=>{if(id!==theme){setChallenge(null);selectTheme(id)}}}
                    className={cn("relative overflow-hidden rounded-[9px] border-2 bg-[#101518] py-2 text-sm font-bold text-[#F0F6F2]",id===theme?"border-[#85E6BA]":"border-transparent hover:border-[#B8C7BE]")}>
                    <span aria-hidden="true" className="absolute inset-0 bg-cover bg-center opacity-45" style={{backgroundImage:`url(/games/night-shift/expansion/thumb-${id}.webp)`}}/>
                    <span className="relative block [text-shadow:0_1px_3px_black]">{themes[id].name}</span>
                    <span className="relative block text-xs [text-shadow:0_1px_3px_black]">{id==="lab"?"연구소":id==="school"?"폐교":"놀이공원"} · 9구역</span>
                  </button>
                ))}
              </div>
              <div role="group" aria-label="근무 난이도" className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {LEVEL_IDS.map((id) => (
                  <button key={id} type="button" aria-pressed={choice === id} onClick={() => setChoice(id)} className={cn("min-h-11 rounded-[9px] px-3 text-sm font-bold", choice === id ? "bg-[#85E6BA] text-[#07110D]" : "bg-[#101518]/90 text-[#DCE6E0] hover:bg-[#222C31]")}>
                    {LEVELS[id].name}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-sm font-semibold text-[#B8C7BE]">
                {LEVELS[choice].about}
                {challenge?.level === choice && challenge.score > 0 ? `, 받은 도전 ${challenge.score.toLocaleString("ko-KR")}점` : best ? `, 최고 ${best.score.toLocaleString("ko-KR")}점` : ""}
              </p>
              <Button primary disabled={phase === "loading"} onClick={() => begin(choice)} className="mt-4 min-h-[54px] w-full max-w-[300px] text-lg">
                <Play aria-hidden="true" className="fill-current" /> {phase === "loading" ? "카메라 연결 중" : "근무 시작"}
              </Button>
              <div className="mt-2 flex max-w-[300px] gap-2">
                <Button onClick={() => setSheet("manual")} className="flex-1">
                  <ClipboardList aria-hidden="true" /> 지침서
                </Button>
                <Button onClick={() => setSheet("codex")} className="flex-1">
                  <BookOpen aria-hidden="true" /> 도감 {saved?.codex.length ?? 0}/{CODEX.length}
                </Button>
              </div>
              <p className="mt-4 text-[13px] leading-relaxed text-[#B8C7BE]">
                어두운 화면과 불안한 소리가 나와요. 갑자기 튀어나오는 장면과 큰 소리는 없어요. 이어폰을 끼면 소리가 난 쪽을 알 수 있어요.
              </p>
              <label className="mt-1 flex min-h-11 items-center gap-2 text-sm font-semibold text-[#DCE6E0]">
                <input type="checkbox" checked={settings.calm} onChange={(event) => change({ calm: event.target.checked })} className="size-5 accent-[#85E6BA]" />
                깜빡임과 화면 간섭 줄이기
              </label>
            </div>
          </div>
        )}
        {phase === "paused" && sheet === "none" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#050709]/85">
            <p className="mb-2 text-2xl font-black text-[#F0F6F2]">잠시 자리를 비웠어요</p>
            <Button primary className="min-w-48" onClick={() => { root.current?.focus({ preventScroll: true }); session.current?.resume(); }}>
              <Play aria-hidden="true" /> 자리로 돌아가기
            </Button>
            <Button className="min-w-48" onClick={() => begin(choice)}>처음부터 다시</Button>
            <Button className="min-w-48" onClick={() => session.current?.menu()}>시작 화면</Button>
          </div>
        )}
      </div>

      {phase === "report" && result && (
        <ReportSheet
          result={result}
          target={challenge && challenge.level === result.shift.level && challenge.seed === result.shift.seed ? challenge.score : 0}
          onRetry={() => begin(choice)}
          onCodex={() => setSheet("codex")}
          onShare={() => void share()}
          onMenu={() => session.current?.menu()}
        />
      )}
      {sheet === "manual" && <Manual theme={theme} hour={phase === "playing" ? shift?.hour ?? 0 : 0} changed={Boolean(shift?.page) && phase === "playing"} playing={phase === "playing"} onFlag={(line) => session.current?.flag(line)} onClose={() => setSheet("none")} />}
      {sheet === "codex" && saved && <Codex theme={theme} saved={saved} onClose={() => setSheet("none")} />}
      {sheet === "settings" && (
        <div role="dialog" aria-label="설정" className="absolute right-2 top-12 z-40 w-[min(320px,calc(100%-16px))] space-y-3 rounded-cover border border-white/15 bg-[#151C20] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.6)]">
          <PanelHead title="설정" onClose={() => setSheet("none")} />
          <Range label="전체 소리" value={settings.volume} min={0} max={1} step={0.05} text={`${Math.round(settings.volume * 100)}%`} onChange={(volume) => change({ volume })} />
          <MixRanges />
          <Range label="화면 잡음" value={settings.grain} min={0} max={1} step={0.1} text={`${Math.round(settings.grain * 100)}%`} onChange={(grain) => change({ grain })} />
          <Segments label="깜빡임과 화면 간섭" value={settings.calm ? "less" : "all"} onChange={(next) => change({ calm: next === "less" })} options={[{ id: "all", label: "그대로" }, { id: "less", label: "줄이기" }]} />
        </div>
      )}
      {message && (
        <p role="status" className="absolute inset-x-4 bottom-4 z-50 mx-auto w-fit rounded-control bg-white px-4 py-2.5 text-sm font-semibold text-ink">
          {message}
        </p>
      )}
    </div>
  );
}

const print = "font-bold tabular-nums text-[#F0F6F2] [text-shadow:0_1px_3px_#000,0_0_8px_rgba(0,0,0,.8)]";
function Overlay({ shift, shown, notice }: { shift: Shift; shown: CameraId; notice: { text: string; tone: Line["tone"] } | null }) {
  const view = shift.view();
  const nobody = shift.viewing === "unknown" && !!shift.cam09;
  const frozen = view.effect === "freeze" ? view.effectAge : 0;
  const at = shift.hour - (6 * frozen) / shift.rules.night;
  return (
    <div className="pointer-events-none absolute inset-0 p-2.5 text-[13px] sm:p-3.5 sm:text-[15px]">
      <div className="flex justify-between">
        <p className={print}>
          {label(nobody ? "unknown" : shown)} <span className="ml-1">{nobody ? "" : place(shift.theme,shown).en}</span>
        </p>
        <p className={cn(print, "flex items-center gap-1.5")}>
          <span aria-hidden="true" className="size-2.5 rounded-full bg-[#D94A4A] motion-safe:animate-[night-rec_2s_steps(1)_infinite]" />
          녹화 중
        </p>
      </div>
      <p className={cn(print, "absolute bottom-2.5 left-2.5 sm:bottom-3.5 sm:left-3.5")}>2026.12.31 {stamp(Math.max(0, at))}</p>
      {shift.sending && (
        <p role="status" className="absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 bg-[#050709]/85 px-4 py-2 text-[15px] font-bold text-[#85E6BA]">
          {label(shift.sending.camera)} 신고 확인 중
        </p>
      )}
      {view.offline && !shift.sending && <p className="absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 bg-[#050709]/85 px-4 py-2 text-[15px] font-bold text-[#F0F6F2]">신호 복구 중</p>}
      {notice && (
        <p role="status" className={cn("absolute inset-x-3 bottom-9 mx-auto w-fit max-w-[94%] bg-[#050709]/85 px-3.5 py-1.5 text-center text-[15px] font-bold sm:bottom-12", notice.tone === "good" ? "text-[#85E6BA]" : notice.tone === "bad" ? "text-[#FFB59E]" : "text-[#F0F6F2]")}>
          {notice.text}
        </p>
      )}
    </div>
  );
}

function Desk({ shift, lines, picking, onLook, onTurn, onPick, onSend, onCancel, onManual, onLock, onCut }: { shift: Shift; lines: Line[]; picking: boolean; onLook: (camera: CameraId) => void; onTurn: (by: number) => void; onPick: () => void; onSend: (kind: Kind) => void; onCancel: () => void; onManual: () => void; onLock: () => void; onCut: () => void }) {
  const rate = shift.load / shift.rules.most;
  const state = shift.alarm !== null ? { text: `위험, ${Math.ceil(shift.alarm)}초 안에 줄이세요`, color: "#FF8A80", bars: 4 } : rate >= 0.6 ? { text: "불안정", color: "#E6AD59", bars: 3 } : rate > 0.3 ? { text: "주의", color: "#E3D27B", bars: 2 } : { text: "안정", color: "#85E6BA", bars: 1 };
  const knock = shift.active.some((a) => a.breach !== null);
  if (picking)
    return (
      <section aria-label="신고할 종류" className="max-h-[68%] min-h-0 flex-none overflow-y-auto bg-[#101518] p-3 lg:max-h-none lg:w-[290px] landscape:max-lg:max-h-none landscape:max-lg:w-[290px]">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-[#F0F6F2]">{label(shift.viewing)}에서 달라진 것</h3>
          <IconButton label="신고 취소" onClick={onCancel} className="-mr-1.5">
            <X aria-hidden="true" />
          </IconButton>
        </div>
        <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1 lg:gap-1">
          {KIND_IDS.map((kind) => (
            <button key={kind} type="button" onClick={() => onSend(kind)} className="rounded-[9px] bg-[#1C2429] px-3 py-2 text-left hover:bg-[#2D3A41] lg:py-1.5">
              <span className="block text-sm font-bold text-[#F0F6F2]">{KINDS[kind].name}</span>
              <span className="block text-[13px] leading-snug text-[#9FB0A6]">{KINDS[kind].hint}</span>
            </button>
          ))}
        </div>
      </section>
    );
  return (
    <section aria-label="조작대" className="flex min-h-0 flex-none flex-col gap-2.5 overflow-y-auto bg-[#101518] p-3 lg:w-[290px] landscape:max-lg:w-[290px]">
      <div className="flex items-center gap-2 text-sm">
        <span aria-hidden="true" className="flex items-end gap-[3px]">
          {[1, 2, 3, 4].map((n) => (
            <span key={n} className="w-[5px]" style={{ height: 4 + n * 3, background: n <= state.bars ? state.color : "#2A353B" }} />
          ))}
        </span>
        <p>
          시설 상태 <b style={{ color: state.color }}>{state.text}</b>
        </p>
      </div>
      <div role="group" aria-label="카메라" className="grid grid-cols-4 gap-1.5 lg:grid-cols-2 landscape:max-lg:grid-cols-2">
        {shift.cameras.map((id) => (
          <button key={id} type="button" aria-pressed={shift.viewing === id} aria-label={`${label(id)} ${(id==="unknown"&&shift.cam09?"":place(shift.theme,id).name)}`} onClick={() => onLook(id)} className={cn("min-h-[46px] rounded-[9px] px-1 text-[13px] font-bold leading-tight lg:min-h-[42px] lg:px-2.5 lg:text-left", shift.viewing === id ? "bg-[#85E6BA] text-[#07110D]" : id === "unknown" && shift.cam09 ? "bg-[#3A1413] text-[#FFB59E] hover:bg-[#54201E]" : "bg-[#1C2429] text-[#DCE6E0] hover:bg-[#2A353B]")}>
            <span className="tabular-nums lg:mr-0.5">{String(CAMERAS[id].no).padStart(2, "0")}</span>{" "}
            <span className="max-lg:block">{(id==="unknown"&&shift.cam09?"":place(shift.theme,id).name)}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[48px_1fr_48px] gap-1.5">
        <Button aria-label="이전 카메라" onClick={() => onTurn(-1)} className="px-0"><ChevronLeft aria-hidden="true" /></Button>
        <Button primary disabled={!shift.canReport} onClick={onPick} className="min-h-[50px] text-base">
          <TriangleAlert aria-hidden="true" />
          {shift.sending ? "확인 중" : shift.suspended > 0 ? `신고 막힘 ${Math.ceil(shift.suspended)}` : shift.wait > 0 ? `다시 ${Math.ceil(shift.wait)}초 뒤` : "신고하기"}
        </Button>
        <Button aria-label="다음 카메라" onClick={() => onTurn(1)} className="px-0"><ChevronRight aria-hidden="true" /></Button>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        <Button onClick={onManual} className="px-1 text-[13px]"><ClipboardList aria-hidden="true" /> 지침서</Button>
        <Button danger={knock} disabled={shift.lock.wait > 0} onClick={onLock} className="px-1 text-[13px]"><DoorClosed aria-hidden="true" /> {shift.lock.wait > 0 ? `${Math.ceil(shift.lock.wait)}초` : "문 잠금"}</Button>
        <Button disabled={shift.cut.wait > 0} onClick={onCut} className="px-1 text-[13px]"><Unplug aria-hidden="true" /> {shift.cut.wait > 0 ? `${Math.ceil(shift.cut.wait)}초` : "회선 차단"}</Button>
      </div>
      <ol aria-label="근무 기록" className="space-y-1 text-[13px] leading-snug max-lg:portrait:order-first max-lg:portrait:h-[62px] max-lg:portrait:overflow-hidden">
        {lines.map((line) => (
          <li key={line.id} className={line.tone === "good" ? "text-[#85E6BA]" : line.tone === "bad" ? "text-[#FFB59E]" : "text-[#B8C7BE]"}>
            <span className="mr-1.5 tabular-nums text-[#8FA197]">{line.at}</span>
            {line.text}
          </li>
        ))}
      </ol>
      <p className="mt-auto hidden text-[13px] leading-relaxed text-[#8FA197] lg:block">
        <b className="text-[#DCE6E0]">1~9, ← →</b> 카메라 <b className="ml-1.5 text-[#DCE6E0]">F</b> 신고 <b className="ml-1.5 text-[#DCE6E0]">M</b> 지침서
        <br />
        <b className="text-[#DCE6E0]">L</b> 문 잠금 <b className="ml-1.5 text-[#DCE6E0]">C</b> 회선 차단 <b className="ml-1.5 text-[#DCE6E0]">Esc</b> 멈춤
      </p>
    </section>
  );
}
