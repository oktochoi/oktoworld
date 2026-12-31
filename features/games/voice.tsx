"use client";

import { useEffect, useRef, useState } from "react";
import { createMusic } from "@/engines/audio/music";
import type { Heat, Song } from "@/engines/audio/songs";
import { createSynth, type Synth } from "@/engines/audio/synth";
import { Range } from "./controls";
import { keep, readKept } from "./keep";

/** 효과음과 배경음악의 비율. 어느 게임에서 바꿔도 모든 게임이 함께 따른다. */
const BASE = { effects: 1, music: 0.6 };
const level = (value: number) => Math.min(1, value);
export const readMix = () => {
  const mix = readKept("sound", BASE);
  return { effects: level(mix.effects), music: level(mix.music) };
};
/** 한 페이지에는 게임이 하나뿐이다. 설정 창이 깊은 곳에 있어도 지금 소리를 바로 바꾼다. */
let voice: Synth | null = null;
export function createVoice(): Synth {
  voice = createSynth();
  voice.setEffects(readMix().effects);
  return voice;
}

const percent = (value: number) => `${Math.round(value * 100)}%`;
/** 설정 창에 넣는 줄. 자기 배경음악 설정이 따로 있는 게임은 onMusic을 넘기지 않는다. */
export function MixRanges({ onMusic }: { onMusic?: (value: number) => void }) {
  const [mix, setMix] = useState(BASE);
  useEffect(() => setMix(readMix()), []);
  const change = (next: Partial<typeof BASE>) => {
    const after = { ...mix, ...next };
    setMix(after);
    keep("sound", after);
  };
  return (
    <>
      <Range label="효과음" value={mix.effects} min={0} max={1} step={0.05} text={percent(mix.effects)} onChange={(effects) => { change({ effects }); voice?.setEffects(effects); }} />
      {onMusic && <Range label="배경음악" value={mix.music} min={0} max={1} step={0.05} text={percent(mix.music)} onChange={(music) => { change({ music }); onMusic(music); }} />}
    </>
  );
}

/**
 * 자기 그리기 틀에서 음악을 돌리지 않는 화면이 쓴다.
 * 가려진 창에서는 브라우저가 이 시계를 늦추지만, 돌아오면 새 마디부터 잇는다.
 */
export function useMusic(voice: Synth | null, song: (random: () => number) => Song, { on, heat, pace = 0, muffled = false }: { on: boolean; heat: Heat; pace?: number; muffled?: boolean }) {
  const music = useRef<ReturnType<typeof createMusic> | null>(null);
  const now = useRef({ on, heat, pace, muffled });
  now.current = { on, heat, pace, muffled };
  useEffect(() => {
    if (!voice) return;
    if (typeof song !== "function") {
      console.warn("Background music unavailable", window.location.pathname, typeof song);
      return;
    }
    const made = createMusic(voice, song(Math.random));
    made.setVolume(readMix().music);
    made.play();
    music.current = made;
    const timer = setInterval(() => {
      const at = now.current;
      if (!at.on || document.hidden) return;
      made.mood(at.heat, at.pace);
      made.muffle(at.muffled);
      made.tick();
    }, 60);
    return () => {
      clearInterval(timer);
      music.current = null;
    };
  }, [voice, song]);
  return (value: number) => music.current?.setVolume(value);
}
