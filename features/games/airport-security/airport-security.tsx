"use client";

import { BookOpen, Download, DoorOpen, Heart, Home, Maximize, Minimize, Pause, Play, Plane, RotateCcw, Settings2, ShieldCheck, Upload, Wallet, Zap } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SoundToggle } from "@/components/content/sound-toggle";
import { newCareer, type Career, type Settled } from "@/engines/airport/career";
import { RANKS, won } from "@/engines/airport/economy";
import { rulesFor } from "@/engines/airport/rulebook";
import { shiftLength, type Shift } from "@/engines/airport/shift";
import { createSynth, type Synth } from "@/engines/audio/synth";
import { cn } from "@/lib/utils";
import { IconButton } from "../controls";
import { Dex, Office, Slip } from "./office";
import { Button, RuleRow, Rules, Sheet, focusHere, type Thumb } from "./pieces";
import { DEFAULT, fromFile, read, toFile, write, type Settings } from "./records";
import { createSession, type Session } from "./session";
import { Buttons, Fold, Guest, Scan, Side, StoryCard, type Result } from "./work";

type Screen = "title" | "brief" | "work" | "slip" | "office";
type SheetId = "settings" | "dex" | "restart" | "";
const RING = { allow: "#22B980", reject: "#F05252", special: "#966BFF" };

/** 처음 며칠은 새로 생긴 일을 한 줄로 짚어 준다. */
function tipFor(shift: Shift): string {
  const { day, log, stage, now } = shift;
  if (!now || log.length > 2) return "";
  if (day === 1) return log.length === 0 ? "화면의 물건을 오늘의 규칙과 견줘 보세요" : log.length === 1 ? "걸리는 물건이 없으면 통과예요" : "";
  if (day === 3 && log.length < 2) return stage === "open" ? "집어서 뒤집으면 뒷면의 확인표가 보여요" : "색과 확인표는 추가 검사로 열어야 보여요";
  if (day === 2 && log.length === 0) return "규칙이 하나 늘었어요. 탑승권의 목적지도 함께 보세요";
  return "";
}
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AirportSecurity() {
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const session = useRef<Session | null>(null);
  const synth = useRef<Synth | null>(null);
  const spots = useRef<Record<"hall" | "close" | "scan", HTMLElement | null>>({ hall: null, close: null, scan: null });
  const hud = useRef<Record<string, HTMLElement | null>>({});
  const keep = useRef<{ settled: Settled; log: Shift["log"] } | null>(null);
  const [live, setLive] = useState<Session | null>(null);
  const [broken, setBroken] = useState(false);
  const [screen, setScreen] = useState<Screen>("title");
  const [career, setCareer] = useState<Career | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT);
  const [sheet, setSheet] = useState<SheetId>("");
  const [paused, setPaused] = useState(false);
  const [line, setLine] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [named, setNamed] = useState<{ key: number; name: string } | null>(null);
  const [note, setNote] = useState<{ text: string; at: number } | null>(null);
  const [notice, setNotice] = useState("");
  const [full, setFull] = useState(false);
  const [, redraw] = useState(0);
  const bind = useCallback((name: string) => (node: HTMLElement | null) => void (hud.current[name] = node), []);
  const spot = useCallback((name: "hall" | "close" | "scan") => (node: HTMLElement | null) => void (spots.current[name] = node), []);

  useEffect(() => {
    if (!canvas.current || !box.current) return;
    const voice = createSynth();
    const saved = read();
    const start = { ...DEFAULT, calm: matchMedia("(prefers-reduced-motion: reduce)").matches, ...saved.settings };
    voice.setVolume(start.volume);
    voice.setMuted(start.muted);
    setSettings(start);
    setCareer(saved.career);
    setScreen("title");
    setSheet("");
    setPaused(false);
    let made: Session;
    try {
      made = createSession(
        canvas.current,
        box.current,
        {
          places: () => spots.current,
          onEvent: (e) => {
            if (e.type === "say") {
              const now = made.shift?.now;
              if (!now || now.p.id === e.who) setLine(e.line.text);
            } else if (e.type === "enter") setNamed(null);
            else if (e.type === "judged") setResult({ at: performance.now(), visit: e.visit, verdict: e.verdict, truth: e.truth, correct: e.correct, tip: e.tip, streak: e.streak });
            else if (e.type === "named") setNamed({ key: e.key, name: e.name });
            else {
              const text = {
                complaint: "기다리던 승객이 민원을 넣었어요", walkaway: "줄이 너무 길어 한 승객이 돌아갔어요", helped: "보조 직원이 쉬운 가방 하나를 봐 줬어요", rule: "새 규정이 게시판에 붙었어요",
                caught: "슬라임을 잡았어요!", closing: "문을 닫았어요. 남은 가방만 마무리해요", call: "옆 검색대가 어려운 가방을 보내왔어요", rush: "다섯 번 연속! 줄에서 박수가 나와요",
              }[e.type as string] ?? (e.type === "sniff" ? (e.key === null ? "킁킁이가 고개를 저어요" : "킁킁이가 한 물건을 가리켜요") : e.type === "solved" ? `사건 해결${e.tip ? ` +${won(e.tip)}` : ""}` : "");
              if (text) setNote({ text, at: performance.now() });
            }
          },
          onChange: () => redraw((n) => n + 1),
          onFrame: (shift) => paint(hud.current, shift),
          onEnd: (settled) => {
            keep.current = { settled, log: made.shift?.log ?? [] };
            write({ career: settled.career });
            setCareer(settled.career);
            setResult(null);
            setScreen("slip");
          },
        },
        voice,
      );
    } catch {
      // WebGL을 쓸 수 없는 기기
      setBroken(true);
      return;
    }
    made.apply(start);
    made.title(saved.career);
    session.current = made;
    synth.current = voice;
    setLive(made);
    const sizes = new ResizeObserver(() => made.measure());
    sizes.observe(box.current);
    const leave = () => {
      if (made.mode !== "work" || made.paused) return;
      made.pause(true);
      setPaused(true);
    };
    const eye = new IntersectionObserver(([entry]) => !entry.isIntersecting && leave());
    eye.observe(canvas.current);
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
      setLive(null);
    };
  }, []);

  // 배치가 바뀌면 그릴 자리를 다시 잰다
  useEffect(() => {
    session.current?.measure();
  });
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), result.correct ? 1500 : 3200);
    return () => clearTimeout(timer);
  }, [result]);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 2600);
    return () => clearTimeout(timer);
  }, [note]);

  const change = (next: Partial<Settings>) => {
    const after = { ...settings, ...next };
    setSettings(after);
    write({ settings: after });
    synth.current?.setVolume(after.volume);
    synth.current?.setMuted(after.muted);
    session.current?.apply(after);
  };
  const store = (next: Career) => {
    setCareer(next);
    write({ career: next });
    session.current?.office(next);
  };
  const start = (next: Career) => {
    session.current?.unlock();
    // 낮은 화면에서도 계기판과 판정 단추가 함께 보이게 맞춘다
    root.current?.scrollIntoView({ block: "start" });
    setCareer(next);
    write({ career: next });
    setSheet("");
    setScreen("brief");
  };
  const work = () => {
    if (!career) return;
    setLine("");
    setNamed(null);
    setResult(null);
    setPaused(false);
    session.current?.begin(career);
    setScreen("work");
    root.current?.focus({ preventScroll: true });
  };
  const stop = useCallback((on: boolean) => {
    session.current?.pause(on);
    setPaused(on);
    if (!on) root.current?.focus({ preventScroll: true });
  }, []);
  const title = () => {
    session.current?.title(career);
    setPaused(false);
    setScreen("title");
  };
  const open = (id: SheetId) => {
    if (screen === "work") stop(true);
    setSheet(sheet === id ? "" : id);
  };

  useEffect(() => {
    const node = spots.current.scan;
    if (!node || screen !== "work") return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      session.current?.zoom(Math.exp(-e.deltaY * 0.0022));
    };
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, [screen]);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = session.current;
      const target = e.target as HTMLElement;
      if (!s || e.metaKey || e.ctrlKey || e.altKey || target.matches("input, select, textarea")) return;
      if (target !== document.body && !root.current?.contains(target)) return;
      if (e.code === "Escape") {
        if (sheet) setSheet("");
        else if (screen === "work") {
          if (!paused && s.stage.table.held !== null) s.hold(null);
          else stop(!paused);
        }
        return;
      }
      if (sheet || paused || screen !== "work" || !s.shift || e.repeat) return;
      const n = Number(e.key);
      if (s.shift.card) {
        const choice = s.shift.card.choices[n - 1];
        if (choice) s.choose(choice);
        return;
      }
      const inspecting = s.shift.stage === "open";
      const held = s.stage.table.held;
      const act: Record<string, () => void> = {
        "1": () => s.decide("pass"), "2": () => s.open(), "3": () => s.decide("reject"), "4": () => s.decide("special"),
        q: () => s.drink(), e: () => s.sniff(), "+": () => s.zoom(1.45), "=": () => s.zoom(1.45), "-": () => s.zoom(1 / 1.45),
        ArrowLeft: () => (inspecting ? s.step(-1) : s.drag(60, 0)), ArrowRight: () => (inspecting ? s.step(1) : s.drag(-60, 0)), ArrowUp: () => s.drag(0, inspecting ? -40 : 40), ArrowDown: () => s.drag(0, inspecting ? 40 : -40),
        f: () => held !== null && s.flip(), t: () => held !== null && s.aim(held), o: () => held !== null && s.unwrap(held), p: () => stop(true),
      };
      const run = act[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!run) return;
      e.preventDefault();
      run();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [screen, sheet, paused, stop]);
  useEffect(() => {
    const onChange = () => document.fullscreenEnabled && setFull(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFull = () => {
    if (!document.fullscreenEnabled) setFull(!full);
    else if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen().catch(() => setFull(true));
  };
  const load = async (file: File | undefined) => {
    if (!file) return;
    const next = file.size < 200_000 ? fromFile(await file.text()) : null;
    if (!next) return setNotice("이 게임에서 내보낸 파일이 아니에요.");
    setNotice(`${next.day}일째 ${RANKS[next.rank].name}의 기록을 불러왔어요.`);
    setCareer(next);
    write({ career: next });
    session.current?.title(next);
    setScreen("title");
  };

  const shift = screen === "work" ? (live?.shift ?? null) : null;
  const thumb: Thumb | null = live ? (id, color) => live.stage.item(id, color ?? undefined) : null;
  const rank = RANKS[career?.rank ?? 0];
  const rules = career ? rulesFor(career.seed, career.day) : [];
  const fresh = rules.filter((r) => r.since === career?.day);

  return (
    <div
      ref={root}
      tabIndex={-1}
      role="application"
      aria-label="공항 보안검색대"
      className={cn("relative flex scroll-mt-3 h-[min(800px,calc(100svh-88px))] min-h-[600px] select-none flex-col overflow-hidden rounded-panel bg-[#EAF0F5] text-[#182D4A] outline-none [&:fullscreen]:h-full [&:fullscreen]:rounded-none", full && "fixed inset-0 z-50 !h-[100dvh] rounded-none")}
    >
      <header className="on-dark relative z-20 flex shrink-0 items-center gap-3 bg-[#182D4A] pl-3 pr-1 text-white">
        <p className="flex items-center gap-1.5 text-[14px] font-black tracking-tight">
          <span className="flex size-7 items-center justify-center rounded-full bg-[#326BEE]"><Plane className="size-4 -rotate-45 fill-white" aria-hidden="true" /></span>
          <span className="hidden lg:inline">OKTO INTERNATIONAL</span>
        </p>
        {career && screen !== "title" && (
          <p className="flex min-w-0 items-center gap-2 whitespace-nowrap text-[13px] font-bold tabular-nums">
            <span>{screen === "slip" ? career.day - 1 : career.day}일째</span>
            <span className="rounded bg-[#FFD460] px-1.5 text-[#182D4A]" data-rank={career.rank}>{rank.name}</span>
            <span className={cn("flex items-center gap-1", shift && "max-lg:hidden")} data-money={career.money}><Wallet className="size-4 text-[#FFD460]" aria-hidden="true" />{won(career.money)}</span>
          </p>
        )}
        {shift && (
          <div className="ml-1 hidden flex-1 items-center gap-4 text-[13px] font-bold tabular-nums lg:flex">
            <Clock bind={bind} suffix="" />
            <Gauges bind={bind} suffix="" />
          </div>
        )}
        <div className="ml-auto flex items-center">
          {shift && !paused && <IconButton label="잠시 멈추기" onClick={() => stop(true)}><Pause aria-hidden="true" /></IconButton>}
          <SoundToggle muted={settings.muted} onChange={(muted) => change({ muted })} />
          <IconButton label="설정" aria-expanded={sheet === "settings"} onClick={() => open("settings")} className="max-[380px]:hidden"><Settings2 aria-hidden="true" /></IconButton>
          <IconButton label="전체 화면" active={full} onClick={toggleFull} className="max-sm:hidden">{full ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}</IconButton>
        </div>
      </header>
      {shift && (
        <div className="on-dark z-10 flex shrink-0 items-center gap-3 bg-[#213A5E] px-3 py-1 text-[13px] font-bold tabular-nums text-white lg:hidden">
          <Clock bind={bind} suffix="2" />
          <Gauges bind={bind} suffix="2" />
        </div>
      )}

      <div ref={box} className="relative flex min-h-0 flex-1 flex-col">
        <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />
        <div ref={spot("hall")} aria-hidden="true" className={cn("relative shrink-0", screen === "title" || screen === "brief" ? "absolute inset-0" : screen === "work" ? "h-[19%] min-h-[104px] lg:h-[29%]" : "h-[24%] min-h-[110px] lg:h-[30%]")} />

        {broken && <p className="absolute inset-0 flex items-center justify-center bg-[#EAF0F5] p-6 text-center font-semibold">이 브라우저에서는 3D 화면(WebGL)을 켤 수 없어 게임을 시작하지 못했어요. 다른 브라우저로 열어 주세요.</p>}

        {screen === "title" && !broken && (
          <div className="absolute inset-0 flex flex-col justify-end bg-[linear-gradient(0deg,rgba(13,29,50,.86),rgba(13,29,50,.5)_38%,transparent_62%)] p-4 text-white sm:p-6">
            <p className="text-[clamp(38px,6.6vw,76px)] font-black leading-[0.9] tracking-[-0.045em] drop-shadow-lg" aria-hidden="true">AIRPORT<br /><span className="text-[#FFD460]">SECURITY</span></p>
            <p className="mt-2 max-w-[560px] text-[15px] font-semibold leading-snug [word-break:keep-all]">가방 속 두리안을 찾아내고 월급을 모아 수습사원에서 공항장까지. 규칙은 날마다 조금씩 바뀌어요.</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button primary disabled={!live} onClick={() => start(career ?? newCareer((Math.random() * 2 ** 31) | 0))} className="min-h-12 px-6 text-[16px]"><Play aria-hidden="true" />{career ? `${career.day}일째 출근하기` : "첫 출근하기"}</Button>
              {career && <Button onClick={() => { session.current?.office(career); setScreen("office"); }} className="min-h-12"><DoorOpen aria-hidden="true" />준비실</Button>}
              <Button disabled={!live} onClick={() => setSheet("dex")} className="min-h-12"><BookOpen aria-hidden="true" />물건 도감</Button>
              {career && <Button onClick={() => setSheet("restart")} className="min-h-12"><RotateCcw aria-hidden="true" />처음부터</Button>}
            </div>
            <p className="mt-2 text-[13px] text-[#D5E2F0]">공항과 규칙은 모두 지어낸 것이라 실제 반입 규정과 달라요. 여행 전에는 항공사와 공항의 안내를 확인하세요.</p>
          </div>
        )}

        {screen === "brief" && career && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0B1B30]/45 p-3">
            <section aria-label="오늘의 근무 지침" className="flex max-h-full w-full max-w-[540px] flex-col rounded-cover bg-[#B98F5E] p-2.5 pt-6 shadow-2xl motion-safe:animate-in motion-safe:slide-in-from-bottom-6">
              <span aria-hidden="true" className="absolute left-1/2 -mt-9 h-7 w-28 -translate-x-1/2 rounded-t-xl rounded-b-md bg-[#AEBAC8] shadow" />
              <div className="flex min-h-0 flex-col rounded-control bg-[#FFFEFA] p-3 sm:p-4">
                <h2 className="text-[21px] font-black">{career.day}일째 근무 지침</h2>
                <p className="mb-2 text-[13px] text-[#4C607C]">{RANKS[career.rank].name} · 게임 속 가상 규정이에요</p>
                <div className="min-h-0 space-y-2.5 overflow-y-auto">
                  {fresh.length > 0 && (
                    <div className="rounded-control bg-[#FFF1C7] p-2">
                      <h3 className="mb-1 text-[14px] font-bold">{career.day === 1 ? "첫날의 규칙" : "오늘 바뀐 규칙"}</h3>
                      <ul className="space-y-1">{fresh.map((r) => <RuleRow key={r.id} rule={r} day={-1} thumb={thumb} big />)}</ul>
                    </div>
                  )}
                  {rules.length > fresh.length && (
                    <div>
                      <h3 className="mb-1 text-[14px] font-bold">이어지는 규칙</h3>
                      <Rules rules={rules.filter((r) => !fresh.includes(r))} day={-1} thumb={thumb} />
                    </div>
                  )}
                  <p className="text-[13px] leading-relaxed text-[#3D5270] [word-break:keep-all]">
                    {career.day === 1 ? "규칙에 걸리는 물건이 하나라도 있으면 거절, 특별 처리 물건이 있으면 특별 처리, 아무것도 없으면 통과예요." : career.day === 3 ? "색이나 확인표가 붙은 규칙은 스캐너로는 알 수 없어요. 추가 검사로 가방을 열어 보세요." : "확실하면 바로 판정하고, 알 수 없을 때만 여세요. 여는 동안에도 줄은 길어져요."}
                  </p>
                </div>
                <div className="mt-3 flex justify-end gap-2">
                  <Button onClick={title}>돌아가기</Button>
                  <Button primary ref={focusHere} onClick={work}><Play aria-hidden="true" />근무 시작</Button>
                </div>
              </div>
            </section>
          </div>
        )}

        {shift && live && thumb && (
          <>
            {note && <p key={note.at} role="status" className="pointer-events-none absolute left-1/2 top-2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#182D4A] px-3.5 py-1.5 text-[13px] font-bold text-white shadow-lg motion-safe:animate-in motion-safe:fade-in">{note.text}</p>}
            {shift.chief > 0 && <p className="absolute right-2 top-2 rounded-full bg-[#14181F] px-3 py-1 text-[13px] font-bold text-[#FFD460]">공항장이 보고 있어요</p>}
            <div className="relative grid min-h-0 flex-1 gap-2 p-2 lg:grid-cols-[212px_minmax(0,1fr)_232px] lg:gap-2.5 lg:p-2.5">
              <aside className="hidden min-h-0 flex-col gap-2 lg:flex" aria-label="지금 승객">
                <div ref={spot("close")} aria-hidden="true" className="min-h-[90px] flex-1 rounded-[7px] ring-[4px] ring-white" />
                <Guest shift={shift} line={line} bind={bind} />
              </aside>
              <div className="flex min-h-0 min-w-0 flex-col gap-2 lg:gap-3">
                <div className="flex items-center gap-2 rounded-control bg-white px-2.5 py-1.5 text-[13px] leading-snug lg:hidden">
                  <span className="shrink-0 border-r border-dashed border-[#9FB2C6] pr-2">
                    <b className="block text-[14px]">{shift.now?.p.name ?? "…"}</b>
                    <span className="font-semibold text-[#326BEE]">{shift.now ? `${placeOf(shift)}행` : ""}</span>
                  </span>
                  <span className="line-clamp-2 min-h-9 content-center font-medium">{shift.now ? line : "다음 승객이 오고 있어요"}</span>
                </div>
                <div className="flex min-h-0 flex-1 p-1.5"><Scan session={live} shift={shift} bindScan={spot("scan")} result={result} thumb={thumb} bind={bind} named={named} tip={tipFor(shift)} /></div>
                <div className="lg:hidden">
                  <Fold label={<span className="flex items-center gap-1.5 whitespace-nowrap">규칙 {shift.rules.length}<span className="flex gap-1">{shift.rules.slice(0, 6).map((r) => {
                    const id = r.target.item ?? ({ fruit: "banana", gold: "trophy", alien: "egg", screen: "tablet", wear: "cap", ancient: "relic" } as const)[r.target.tag!];
                    // eslint-disable-next-line @next/next/no-img-element
                    return <img key={r.id} src={thumb(id, r.when.color)} alt="" className="size-8 rounded-lg bg-[#F1F6FA] max-[340px]:[&:nth-child(n+6)]:hidden" style={{ boxShadow: `inset 0 0 0 2px ${RING[r.action]}` }} />;
                  })}</span></span>}>
                    <Side shift={shift} session={live} thumb={thumb} bind={bind} />
                  </Fold>
                </div>
                <Buttons shift={shift} session={live} />
              </div>
              <aside className="hidden min-h-0 flex-col gap-2 lg:flex" aria-label="규칙과 장비"><Side shift={shift} session={live} thumb={thumb} bind={bind} /></aside>
            </div>
            {shift.card && <StoryCard story={shift.card} session={live} />}
            {paused && !sheet && (
              <Sheet title="잠시 멈춤" onClose={() => stop(false)} foot={<><Button onClick={() => live.leave()}><DoorOpen aria-hidden="true" />일찍 퇴근</Button><Button onClick={title}><Home aria-hidden="true" />근무 버리고 나가기</Button><Button primary ref={focusHere} onClick={() => stop(false)}><Play aria-hidden="true" />계속하기</Button></>}>
                <Rules rules={shift.rules} day={shift.day} thumb={thumb} />
                <p className="mt-3 text-[13px] leading-relaxed text-[#3D5270]">일찍 퇴근하면 지금까지 일한 만큼 정산해요.</p>
              </Sheet>
            )}
          </>
        )}
        {screen === "slip" && live && thumb && keep.current && (
          <div className="min-h-0 flex-1"><Slip done={keep.current.settled} log={keep.current.log} thumb={thumb} session={live} calm={settings.calm} onNext={() => { live.office(career!); setScreen("office"); }} /></div>
        )}
        {screen === "office" && live && thumb && career && (
          <div className="min-h-0 flex-1"><Office career={career} session={live} thumb={thumb} onChange={store} onNext={() => start(career)} /></div>
        )}

        {sheet === "dex" && thumb && <Sheet title="물건 도감" wide onClose={() => setSheet("")}><Dex career={career} thumb={thumb} /></Sheet>}
        {sheet === "restart" && (
          <Sheet title="처음부터 시작" onClose={() => setSheet("")} foot={<><Button onClick={() => setSheet("")}>그만두기</Button><Button danger onClick={() => start(newCareer((Math.random() * 2 ** 31) | 0))}>기록을 지우고 시작</Button></>}>
            <p className="text-[14px] leading-relaxed">{career?.day}일째 {rank.name}의 기록과 장비, 모은 돈이 모두 사라져요. 남겨 두려면 설정에서 먼저 내보내세요.</p>
          </Sheet>
        )}
        {sheet === "settings" && (
          <Sheet title="설정" onClose={() => setSheet("")}>
            <div className="space-y-3">
              {([["volume", "전체 소리"], ["music", "배경음악"]] as const).map(([key, name]) => (
                <label key={key} className="block text-[14px] font-semibold">
                  <span className="flex justify-between">{name}<span className="tabular-nums">{Math.round(settings[key] * 100)}%</span></span>
                  <input type="range" min={0} max={1} step={0.05} value={settings[key]} aria-valuetext={`${Math.round(settings[key] * 100)}%`} onChange={(e) => change({ [key]: Number(e.target.value) })} className="block h-8 w-full accent-[#326BEE]" />
                </label>
              ))}
              {([["calm", "움직임 줄이기", "사람과 물건의 흔들림을 멈춰요"], ["light", "가볍게 그리기", "그림자를 끄고 화소를 줄여요"]] as const).map(([key, name, about]) => (
                <label key={key} className="flex min-h-11 items-center gap-3 rounded-control bg-white px-3 py-1.5">
                  <input type="checkbox" checked={settings[key]} onChange={(e) => change({ [key]: e.target.checked })} className="size-5 accent-[#326BEE]" />
                  <span><b className="block text-[14px]">{name}</b><span className="text-[13px] text-[#3D5270]">{about}</span></span>
                </label>
              ))}
              <div className="rounded-control bg-white p-3">
                <b className="text-[14px]">기록</b>
                <p className="text-[13px] text-[#3D5270]">이 기기에만 저장돼요. 파일로 내보내 다른 기기에서 이어 할 수 있어요.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button disabled={!career} onClick={() => career && download(`airport-security-${career.day}.json`, toFile(career))}><Download aria-hidden="true" />내보내기</Button>
                  <label className={cn("flex min-h-11 cursor-pointer items-center gap-1.5 rounded-control bg-[#DDE7F1] px-4 text-sm font-bold focus-within:outline focus-within:outline-2 focus-within:outline-[#326BEE] hover:bg-[#CDDBE9]", screen === "work" && "hidden")}>
                    <Upload className="size-4" aria-hidden="true" />불러오기
                    <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ""; }} />
                  </label>
                </div>
                {notice && <p role="status" className="mt-2 text-[13px] font-semibold">{notice}</p>}
              </div>
              <details className="rounded-control bg-white p-3 text-[13px] leading-relaxed">
                <summary className="cursor-pointer text-[14px] font-bold">키보드</summary>
                1 통과, 2 추가 검사, 3 거절, 4 특별 처리. 방향키로 화면을 옮기거나 물건을 넘기고, +와 -로 확대해요. 집은 물건은 F로 뒤집고 O로 상자를 열고 T로 짚어요. Q 커피, E 킁킁이, P나 Esc로 멈춰요.
              </details>
            </div>
          </Sheet>
        )}
      </div>
    </div>
  );
}
const placeOf = (shift: Shift) => ({ cloud: "구름섬", moon: "달빛항", lime: "라임시티", octo: "문어만", desert: "모래역", polar: "북극점", space: "우주항" })[shift.now!.p.to];

function Clock({ bind, suffix }: { bind: (name: string) => (n: HTMLElement | null) => void; suffix: string }) {
  return (
    <div className="flex min-w-[96px] flex-1 items-center gap-2" role="timer" aria-label="근무 종료까지">
      <span ref={bind(`left${suffix}`)} className="w-9" />
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/20"><span ref={bind(`time${suffix}`)} className="block h-full origin-left rounded-full bg-[#FFD460]" /></span>
    </div>
  );
}
function Gauges({ bind, suffix }: { bind: (name: string) => (n: HTMLElement | null) => void; suffix: string }) {
  return (
    <>
      <span className="flex items-center gap-1" title="승객 만족도"><Heart className="size-4 fill-[#FF8A88] text-[#FF8A88]" aria-hidden="true" /><span className="sr-only">승객 만족도</span><span ref={bind(`love${suffix}`)} className="w-7 whitespace-nowrap" /></span>
      <span className="flex items-center gap-1" title="관리자 신뢰도"><ShieldCheck className="size-4 text-[#8CC4FF]" aria-hidden="true" /><span className="sr-only">관리자 신뢰도</span><span ref={bind(`trust${suffix}`)} className="w-7 whitespace-nowrap" /></span>
      <span className="flex items-center gap-1" title="연속 정답"><Zap className="size-4 fill-[#FFD460] text-[#FFD460]" aria-hidden="true" /><span className="sr-only">연속 정답</span><span ref={bind(`combo${suffix}`)} className="w-7 whitespace-nowrap" /></span>
    </>
  );
}
/** 프레임마다 바뀌는 값은 React를 거치지 않고 바로 고친다. */
function paint(nodes: Record<string, HTMLElement | null>, shift: Shift) {
  const text = (name: string, value: string) => {
    const n = nodes[name];
    if (n && n.textContent !== value) n.textContent = value;
  };
  const scale = (name: string, value: number) => {
    const n = nodes[name];
    if (n) n.style.transform = `scaleX(${Math.max(0, Math.min(1, value)).toFixed(3)})`;
  };
  const left = Math.ceil(shift.left);
  for (const s of ["", "2"]) {
    text(`left${s}`, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`);
    scale(`time${s}`, shift.left / shiftLength(shift.day));
    text(`love${s}`, String(Math.round(shift.satisfaction)));
    text(`trust${s}`, String(Math.round(shift.trust)));
    text(`combo${s}`, String(shift.combo));
  }
  text("queue", `${shift.queue.length}명`);
  scale("opening", shift.stage === "opening" ? shift.at : 0);
  scale("coffee", shift.coffee / 8);
  const line = nodes.line;
  if (line) {
    // 안내판을 사면 저마다의 남은 참을성이 칸으로 보인다
    const board = !!shift.gear.board;
    while (line.childElementCount < shift.queue.length) line.append(Object.assign(document.createElement("span"), { className: "flex-1 max-w-6 rounded-sm" }));
    while (line.childElementCount > shift.queue.length) line.lastElementChild!.remove();
    shift.queue.forEach((v, i) => {
      const u = Math.min(1, v.p.waited / v.p.patience);
      (line.children[i] as HTMLElement).style.background = !board ? "#9DB6D0" : u > 0.85 ? "#F05252" : u > 0.55 ? "#FFB547" : "#22B980";
    });
  }
}
