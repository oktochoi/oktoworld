import type { Mode } from "../../../engines/laser/game.ts";

export type Look = "avatar" | "skeleton" | "camera";
export interface Best {
  score: number;
  time: number;
  level: number;
}
export interface Settings {
  volume: number;
  /** 배경음악의 크기. 전체 소리에 곱한다. */
  music: number;
  muted: boolean;
  look: Look;
  /** 번쩍임과 흔들림을 줄인다. */
  calm: boolean;
  stand: boolean;
  debug: boolean;
}
export const DEFAULT: Settings = { volume: 0.7, music: 0.6, muted: false, look: "avatar", calm: false, stand: false, debug: false };
export type Solo = Exclude<Mode, "party">;
/** 이 기기에 남기는 것. 영상과 관절의 자리는 넣지 않는다. */
export interface Saved {
  version: 1;
  plays: number;
  trained: boolean;
  best: Partial<Record<Solo, Best>>;
  settings?: Partial<Settings>;
}
const KEY = "okto:laser-escape";
const MODES: readonly Solo[] = ["classic", "agent", "pose", "boss"];
const number = (v: unknown, low: number, high: number): v is number => typeof v === "number" && v >= low && v <= high;

/** 저장된 글을 믿지 않고 아는 것만 골라 읽는다. */
export function parse(text: string | null): Saved {
  const out: Saved = { version: 1, plays: 0, trained: false, best: {} };
  try {
    const raw = JSON.parse(text ?? "null");
    if (raw?.version !== 1) return out;
    if (number(raw.plays, 0, 1e7)) out.plays = Math.floor(raw.plays);
    out.trained = raw.trained === true;
    for (const mode of MODES) {
      const b = raw.best?.[mode];
      if (b && number(b.score, 0, 1e9) && number(b.time, 0, 1e6) && number(b.level, 1, 9999)) out.best[mode] = { score: Math.floor(b.score), time: b.time, level: Math.floor(b.level) };
    }
    const s = raw.settings;
    if (s && typeof s === "object") {
      out.settings = {};
      for (const key of ["volume", "music"] as const) if (number(s[key], 0, 1)) out.settings[key] = s[key];
      if (["avatar", "skeleton", "camera"].includes(s.look)) out.settings.look = s.look;
      for (const key of ["muted", "calm", "stand", "debug"] as const) if (typeof s[key] === "boolean") out.settings[key] = s[key];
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
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
