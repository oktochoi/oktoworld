"use client";

import { Maximize, Minimize, Settings2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SoundToggle } from "@/components/content/sound-toggle";
import { createSynth, type Synth } from "@/engines/audio/synth";
import { cn } from "@/lib/utils";
import { IconButton, PanelHead, Range, Segments } from "./controls";
import type { Level } from "./levels";
import { Play } from "./play";
import { RaceView } from "./race-view";
import type { Draft } from "./workshop";
import { Workshop } from "./workshop-view";
import { DEFAULT, readSettings, writeSettings, type Settings } from "./settings";

const TABS = [
  { id: "duel", label: "AI와 대결" },
  { id: "race", label: "AI끼리 경주" },
  { id: "survival", label: "쫓기는 미로" },
  { id: "daily", label: "오늘의 미로" },
  { id: "make", label: "만들기" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export function MazeGame() {
  const [tab, setTab] = useState<Tab>("duel");
  const [settings, setSettings] = useState<Settings>(DEFAULT);
  const [synth, setSynth] = useState<Synth | null>(null);
  const [options, setOptions] = useState(false);
  const [full, setFull] = useState(false);
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  /** 만든 미로를 풀거나 경주시키는 중. */
  const [trying, setTrying] = useState<{ maze: Draft; level: Level } | null>(null);
  const [raced, setRaced] = useState<Draft | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const timer = useRef(0);

  useEffect(() => {
    const made = createSynth();
    const saved = readSettings();
    made.setVolume(saved.volume);
    made.setMuted(saved.muted);
    setSettings(saved);
    setSynth(made);
    return () => {
      clearTimeout(timer.current);
      made.dispose();
    };
  }, []);
  const change = useCallback(
    (next: Partial<Settings>) => {
      const after = { ...settings, ...next };
      setSettings(after);
      writeSettings(after);
      synth?.setVolume(after.volume);
      synth?.setMuted(after.muted);
    },
    [settings, synth],
  );
  const say = useCallback((text: string) => {
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(""), 4000);
  }, []);

  useEffect(() => {
    const onChange = () => {
      if (document.fullscreenEnabled) setFull(document.fullscreenElement === rootRef.current);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFull = () => {
    if (!document.fullscreenEnabled) setFull(!full);
    else if (document.fullscreenElement) void document.exitFullscreen();
    else void rootRef.current?.requestFullscreen().catch(() => setFull(true));
  };

  return (
    <div
      ref={rootRef}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        setOptions(!options);
      }}
      className={cn(
        "on-dark relative flex h-[min(760px,calc(100svh-88px))] min-h-[560px] flex-col overflow-hidden rounded-panel bg-[#080B14] text-[#F2F5FF] [&:fullscreen]:h-full [&:fullscreen]:rounded-none max-md:h-[min(720px,calc(100svh-96px))]",
        // 좁은 화면의 경주는 판을 크게 두고 길이를 내용에 맞춘다.
        tab === "race" && !full && "max-md:h-auto",
        full && "overflow-y-auto fixed inset-0 z-50 !h-[100dvh] rounded-none",
      )}
    >
      <header className="flex flex-wrap items-center border-b border-white/10 pl-3.5 pr-1.5">
        <p className="mr-4 text-[15px] font-extrabold tracking-[0.12em]">MAZE</p>
        <nav aria-label="놀이 방식" className="flex max-md:order-last max-md:-mx-1.5 max-md:w-[calc(100%+12px)] max-md:border-t max-md:border-white/10">
          {TABS.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => { setTab(id); setTrying(null); }} className={cn("relative min-h-11 whitespace-nowrap px-3 text-sm font-semibold max-md:flex-1 max-md:px-0.5 max-md:text-[13px] max-md:tracking-tight", tab === id ? "text-white after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-full after:bg-lime" : "text-[#B9C1D9] hover:text-white")}>
              {label}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center">
          <SoundToggle muted={settings.muted} onChange={(muted) => change({ muted })} />
          <IconButton label="설정" aria-expanded={options} onClick={() => setOptions(!options)}>
            <Settings2 aria-hidden="true" />
          </IconButton>
          <IconButton label="전체 화면" active={full} onClick={toggleFull}>
            {full ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
          </IconButton>
        </div>
      </header>
      {tab === "race" ? (
        <RaceView synth={synth} covered={options} mine={raced} />
      ) : tab === "make" ? (
        trying ? (
          <Play mode="custom" settings={settings} onSettings={change} synth={synth} custom={trying} onExit={() => setTrying(null)} covered={options} onMessage={say} />
        ) : (
          <Workshop initial={draft} onDraft={setDraft} onPlay={(maze, level) => { synth?.unlock(); setTrying({ maze, level }); }} onRace={(maze) => { setRaced(maze); setTab("race"); }} onMessage={say} />
        )
      ) : (
        <Play key={tab} mode={tab} settings={settings} onSettings={change} synth={synth} custom={null} covered={options} onMessage={say} />
      )}
      {options && (
        <div role="dialog" aria-label="설정" className="absolute right-2 top-12 z-20 max-h-[calc(100%-60px)] w-[min(320px,calc(100%-16px))] space-y-3 overflow-y-auto rounded-cover border border-white/15 bg-[#101521] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.7)]">
          <PanelHead title="설정" onClose={() => setOptions(false)} />
          <Segments label="손가락으로 움직이기" value={settings.touch} onChange={(touch) => change({ touch })} options={[{ id: "swipe", label: "밀기" }, { id: "pad", label: "방향키" }, { id: "stick", label: "조이스틱" }]} />
          <Segments label="방향키를 둘 쪽" value={settings.hand} onChange={(hand) => change({ hand })} options={[{ id: "left", label: "왼손" }, { id: "right", label: "오른손" }]} />
          <Range label="소리 크기" value={settings.volume} min={0} max={1} step={0.05} text={`${Math.round(settings.volume * 100)}%`} onChange={(volume) => change({ volume })} />
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-white/10 pt-3 text-[13px]">
            {[["방향키, WASD", "움직이기"], ["스페이스", "잠시 멈추기"], ["R", "같은 미로 다시"], ["E", "장애물 놓기"], ["Esc", "설정"]].map(([key, what]) => (
              <div key={key} className="contents">
                <dt className="font-bold">{key}</dt>
                <dd className="text-[#C7CEE3]">{what}</dd>
              </div>
            ))}
          </dl>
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
