import { parseCareer, type Career } from "../../../engines/airport/career.ts";

export interface Settings {
  volume: number;
  /** 배경음악의 크기. 전체 소리에 곱한다. */
  music: number;
  muted: boolean;
  /** 움직임을 줄인다. 처음에는 기기의 설정을 따른다. */
  calm: boolean;
  /** 화면을 덜 곱게 그려 가볍게 한다. */
  light: boolean;
}
export const DEFAULT: Settings = { volume: 0.7, music: 0.55, muted: false, calm: false, light: false };
export interface Saved {
  version: 1;
  career: Career | null;
  settings: Partial<Settings>;
}
const KEY = "okto:airport-security";

/** 저장된 글을 믿지 않고 아는 것만 골라 읽는다. */
export function parse(text: string | null): Saved {
  const out: Saved = { version: 1, career: null, settings: {} };
  try {
    const raw = JSON.parse(text ?? "null");
    if (raw?.version !== 1) return out;
    out.career = parseCareer(raw.career);
    const s = raw.settings ?? {};
    for (const key of ["volume", "music"] as const) if (typeof s[key] === "number" && s[key] >= 0 && s[key] <= 1) out.settings[key] = s[key];
    for (const key of ["muted", "calm", "light"] as const) if (typeof s[key] === "boolean") out.settings[key] = s[key];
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
/** 저장이 막혀 있으면 false. 놀이는 이어진다. */
export function write(change: Partial<Saved>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), ...change }));
    return true;
  } catch {
    return false;
  }
}
const KIND = "okto-airport-security";
export const toFile = (career: Career) => JSON.stringify({ kind: KIND, career }, null, 1);
/** 내보낸 파일을 읽는다. 다른 파일이면 null이다. */
export function fromFile(text: string): Career | null {
  try {
    const raw = JSON.parse(text);
    return raw?.kind === KIND ? parseCareer(raw.career) : null;
  } catch {
    return null;
  }
}
