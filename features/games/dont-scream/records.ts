import type { Profile } from "../../../engines/scream/level.ts";

export type Kind = "escape" | "survive" | "scream" | "laugh";
export type Hard = "soft" | "normal" | "nightmare";
export interface Best {
  /** 탈출은 내려간 층, 나머지는 끈 라디오나 버틴 장면. */
  count: number;
  time: number;
}
export interface Settings {
  volume: number;
  effects: number;
  music: number;
  muted: boolean;
  /** 이어폰이면 false. */
  speaker: boolean;
  sensitivity: number;
  look: number;
  fov: number;
  /** 머리 움직임과 흔들림. 0이면 없다. */
  sway: number;
  /** 번쩍임을 줄인다. */
  calm: boolean;
  /** 0은 끔, 3이 가장 무섭다. */
  scare: 0 | 1 | 2 | 3;
  bright: number;
  hard: Hard;
  debug: boolean;
}
export const DEFAULT: Settings = { volume: 0.7, effects: 0.9, music: 0.6, muted: false, speaker: false, sensitivity: 1, look: 1, fov: 72, sway: 0.7, calm: false, scare: 2, bright: 1, hard: "normal", debug: false };
/** 이 기기에 남기는 것. 소리는 없고 숫자뿐이다. */
export interface Saved {
  version: 1;
  plays: number;
  trained: boolean;
  /** 마이크로 한 기록과 마이크 없이 한 기록을 나눈다. */
  best: { mic: Partial<Record<Kind, Best>>; free: Partial<Record<Kind, Best>> };
  profile?: Profile;
  settings?: Partial<Settings>;
}
const KEY = "okto:dont-scream";
const number = (v: unknown, low: number, high: number): v is number => typeof v === "number" && v >= low && v <= high;

/** 저장된 글을 믿지 않고 아는 것만 골라 읽는다. */
export function parse(text: string | null): Saved {
  const out: Saved = { version: 1, plays: 0, trained: false, best: { mic: {}, free: {} } };
  try {
    const raw = JSON.parse(text ?? "null");
    if (raw?.version !== 1) return out;
    if (number(raw.plays, 0, 1e7)) out.plays = Math.floor(raw.plays);
    out.trained = raw.trained === true;
    for (const how of ["mic", "free"] as const)
      for (const kind of ["escape", "survive", "scream", "laugh"] as const) {
        const b = raw.best?.[how]?.[kind];
        if (b && number(b.count, 0, 1e5) && number(b.time, 0, 1e6)) out.best[how][kind] = { count: Math.floor(b.count), time: b.time };
      }
    const p = raw.profile;
    if (p && number(p.floor, -120, -10) && number(p.voice, p.floor + 6, 0) && number(p.leak, 0, 2) && number(p.sensitivity, 0.4, 2)) out.profile = { floor: p.floor, voice: p.voice, leak: p.leak, sensitivity: p.sensitivity };
    const s = raw.settings;
    if (s && typeof s === "object") {
      const got: Partial<Settings> = (out.settings = {});
      for (const [key, low, high] of [["volume", 0, 1], ["effects", 0, 1], ["music", 0, 1], ["sensitivity", 0.4, 2], ["look", 0.2, 3], ["fov", 55, 95], ["sway", 0, 1], ["bright", 0.6, 1.8]] as const) if (number(s[key], low, high)) got[key] = s[key];
      for (const key of ["muted", "speaker", "calm", "debug"] as const) if (typeof s[key] === "boolean") got[key] = s[key];
      if ([0, 1, 2, 3].includes(s.scare)) got.scare = s.scare;
      if (["soft", "normal", "nightmare"].includes(s.hard)) got.hard = s.hard;
    }
  } catch {
    // 깨진 기록은 없는 것으로 본다.
  }
  return out;
}
export function read(): Saved {
  try {
    return parse(localStorage.getItem(KEY));
  } catch {
    return parse(null);
  }
}
export function write(change: Partial<Saved>) {
  const next = { ...read(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // 저장이 막혀 있어도 놀이는 이어진다.
  }
  return next;
}
/** 많이 갈수록 좋다. 같으면 오래 버틴 쪽이 앞이지만, 탈출에 성공했다면 빠른 쪽이 앞이다. */
export const better = (kind: Kind, a: Best, b: Best | undefined) => !b || a.count > b.count || (a.count === b.count && (kind === "escape" && a.count > 0 ? a.time < b.time : a.time > b.time));
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
