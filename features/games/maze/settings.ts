import type { TouchMode } from "./input";
import type { Difficulty, Vision } from "./levels";

const KEY = "okto:maze:settings";
export interface Settings {
  touch: TouchMode;
  /** 방향키를 두는 쪽. */
  hand: "left" | "right";
  volume: number;
  muted: boolean;
  vision: Vision;
  difficulty: Difficulty;
}
export const DEFAULT: Settings = { touch: "stick", hand: "right", volume: 0.7, muted: false, vision: "full", difficulty: "normal" };

export function readSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings> & { stick?: boolean };
    const pick = <T,>(value: unknown, all: readonly T[], or: T) => (all.includes(value as T) ? (value as T) : or);
    return {
      // 예전에는 밀기가 기본값이라 고르지 않아도 저장됐다. 한 번만 조이스틱으로 옮긴다.
      touch: raw.stick || raw.touch !== "swipe" ? pick(raw.touch, ["swipe", "pad", "stick"], DEFAULT.touch) : DEFAULT.touch,
      hand: pick(raw.hand, ["left", "right"], DEFAULT.hand),
      volume: typeof raw.volume === "number" && raw.volume >= 0 && raw.volume <= 1 ? raw.volume : DEFAULT.volume,
      muted: raw.muted === true,
      vision: pick(raw.vision, ["full", "limited"], DEFAULT.vision),
      difficulty: pick(raw.difficulty, ["easy", "normal", "hard"], DEFAULT.difficulty),
    };
  } catch {
    return DEFAULT;
  }
}
export function writeSettings(settings: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...settings, stick: true }));
  } catch {
    // 저장하지 못해도 지금 화면에는 쓰인다.
  }
}
