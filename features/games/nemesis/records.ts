import { ATTACKS } from "../../../engines/nemesis/attacks.ts";
import { parseMemory, type Memory } from "../../../engines/nemesis/mind.ts";

export interface Best {
  stage: number;
  time: number;
  dealt: number;
}
export interface Settings {
  volume: number;
  /** 배경음악의 크기. 전체 소리에 곱한다. */
  music: number;
  muted: boolean;
  shake: number;
  numbers: boolean;
  autoFire: boolean;
  autoAim: boolean;
  hand: "left" | "right";
}
export const DEFAULT: Settings = { volume: 0.7, music: 0.6, muted: false, shake: 1, numbers: true, autoFire: true, autoAim: false, hand: "right" };
export interface Saved {
  version: 1;
  fights: number;
  /** 적이 플레이어를 쓰러뜨린 횟수와, 플레이어가 적을 무너뜨린 횟수. */
  falls: number;
  kills: number;
  best: Best | null;
  /** 본 능력과 진화. 도감에 쓴다. */
  found: string[];
  memory: Memory | null;
  settings?: Partial<Settings>;
}
const KEY = "okto:nemesis";
const number = (v: unknown, low: number, high: number): v is number => typeof v === "number" && v >= low && v <= high;

/** 저장된 글을 믿지 않고 아는 것만 골라 읽는다. */
export function parse(text: string | null): Saved {
  const out: Saved = { version: 1, fights: 0, falls: 0, kills: 0, best: null, found: [], memory: null };
  try {
    const raw = JSON.parse(text ?? "null");
    if (raw?.version !== 1) return out;
    for (const key of ["fights", "falls", "kills"] as const) if (number(raw[key], 0, 1e7)) out[key] = Math.floor(raw[key]);
    const b = raw.best;
    if (b && number(b.stage, 1, 9999) && number(b.time, 0, 1e6) && number(b.dealt, 0, 1e12)) out.best = { stage: Math.floor(b.stage), time: b.time, dealt: b.dealt };
    if (Array.isArray(raw.found)) out.found = raw.found.filter((v: unknown) => typeof v === "string" && /^[a-z]{3,16}$/.test(v)).slice(0, 80);
    out.memory = parseMemory(raw.memory);
    const s = raw.settings;
    if (s && typeof s === "object") {
      out.settings = {};
      for (const key of ["volume", "music", "shake"] as const) if (number(s[key], 0, 1)) out.settings[key] = s[key];
      for (const key of ["muted", "numbers", "autoFire", "autoAim"] as const) if (typeof s[key] === "boolean") out.settings[key] = s[key];
      if (s.hand === "left" || s.hand === "right") out.settings.hand = s.hand;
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
/** 적이 기억하는 것 가운데 가장 잘 통한 공격. */
export function favorite(memory: Memory | null) {
  if (!memory) return null;
  let best = -1;
  memory.attacks.forEach(([tries, wins], i) => {
    if (tries >= 4 && (best < 0 || (wins + 1) / (tries + 2) > (memory.attacks[best][1] + 1) / (memory.attacks[best][0] + 2))) best = i;
  });
  return best < 0 ? null : { name: ATTACKS[best].name, rate: memory.attacks[best][1] / memory.attacks[best][0] };
}
