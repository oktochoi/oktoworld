import { CODEX } from "../../../engines/night/anomalies.ts";
import { LEVEL_IDS, type Level } from "../../../engines/night/levels.ts";
import type { EndingId, Report } from "../../../engines/night/shift.ts";

export const ENDINGS: Record<EndingId, { name: string; text: string; hint: string }> = {
  normal: { name: "정상 퇴근", text: "여섯 시가 되었다. 교대할 사람은 오지 않았지만 문은 열려 있었다.", hint: "여섯 시까지 버틴다" },
  perfect: { name: "완벽한 근무", text: "놓친 것이 없다. 일지는 빈칸 없이 찼고, 건물은 어제와 똑같다.", hint: "하나도 놓치지 않는다" },
  handover: { name: "인수인계 실패", text: "달라진 것이 너무 많아졌다. 이제는 어느 쪽이 원래 모습인지 아무도 모른다.", hint: "이상현상이 한도까지 쌓인다" },
  visitor: { name: "방문자", text: "문은 잠겨 있지 않았다. 마지막 화면에는 비어 있는 의자가 찍혔다.", hint: "두드리는 소리를 그냥 둔다" },
  worker: { name: "존재하지 않는 근무자", text: "CAM 09에 관제실이 나온다. 의자에 앉은 사람은 당신이 아니다.", hint: "보지 말라는 것을 끝까지 본다" },
  truth: { name: "숨겨진 진실", text: "모니터 속의 관제실, 없는 카메라, 저절로 늘어난 지침. 세 가지를 이으면 답은 하나다. 이곳은 지난달에 이미 문을 닫았다.", hint: "화면 속 화면, 없는 카메라, 없던 줄을 한 밤에 모두 짚는다" },
};
export const ENDING_IDS = Object.keys(ENDINGS) as EndingId[];

export interface Best {
  score: number;
  grade: Report["grade"];
  /** 무한 근무에서 버틴 시간. */
  seconds: number;
}
export interface Settings {
  volume: number;
  muted: boolean;
  /** 불빛 떨림과 화면 간섭을 줄인다. */
  calm: boolean;
  /** 0~1. 화면 잡음의 양. */
  grain: number;
}
export const DEFAULT: Settings = { volume: 0.7, muted: false, calm: false, grain: 1 };
export interface Saved {
  version: 1;
  best: Partial<Record<Level, Best>>;
  daily?: { day: string } & Best;
  codex: string[];
  endings: EndingId[];
  settings?: Partial<Settings>;
}
const KEY = "okto:night-shift";
const between = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && v >= lo && v <= hi;
const GRADES = ["S", "A", "B", "C", "D"];

/** 저장된 글을 믿지 않고 아는 것만 골라 읽는다. */
export function parse(text: string | null): Saved {
  const out: Saved = { version: 1, best: {}, codex: [], endings: [] };
  try {
    const raw = JSON.parse(text ?? "null");
    if (raw?.version !== 1) return out;
    const best = (v: Best | undefined): Best | null => (v && between(v.score, 0, 1e9) && GRADES.includes(v.grade) && between(v.seconds, 0, 1e7) ? { score: Math.round(v.score), grade: v.grade, seconds: v.seconds } : null);
    for (const level of LEVEL_IDS) {
      const found = best(raw.best?.[level]);
      if (found) out.best[level] = found;
    }
    const today = best(raw.daily);
    if (today && /^\d{4}-\d\d-\d\d$/.test(raw.daily.day)) out.daily = { day: raw.daily.day, ...today };
    if (Array.isArray(raw.codex)) out.codex = CODEX.filter((id) => raw.codex.includes(id));
    if (Array.isArray(raw.endings)) out.endings = ENDING_IDS.filter((id) => raw.endings.includes(id));
    const s = raw.settings;
    if (s && typeof s === "object") {
      out.settings = {};
      if (between(s.volume, 0, 1)) out.settings.volume = s.volume;
      if (between(s.grain, 0, 1)) out.settings.grain = s.grain;
      for (const key of ["muted", "calm"] as const) if (typeof s[key] === "boolean") out.settings[key] = s[key];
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
function write(saved: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // 저장할 수 없어도 근무는 이어진다.
  }
}
export const saveSettings = (settings: Settings) => write({ ...read(), settings });

export function record({ level, daily, report, ending, found }: { level: Level; daily: string | null; report: Report; ending: EndingId; found: string[] }) {
  const saved = read();
  const mine: Best = { score: report.score, grade: report.grade, seconds: Math.round(report.elapsed) };
  const before = daily ? (saved.daily?.day === daily ? saved.daily : undefined) : saved.best[level];
  const newBest = !before || mine.score > before.score;
  const fresh = found.filter((id) => !saved.codex.includes(id));
  if (newBest) {
    if (daily) saved.daily = { day: daily, ...mine };
    else saved.best[level] = mine;
  }
  saved.codex = CODEX.filter((id) => saved.codex.includes(id) || found.includes(id));
  const newEnding = !saved.endings.includes(ending);
  if (newEnding) saved.endings = [...saved.endings, ending];
  write(saved);
  return { before: before ?? null, newBest, fresh, newEnding };
}

/** 하루는 한국 시각으로 바뀐다. */
export const today = (now = Date.now()) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
export function daySeed(day: string) {
  let h = 0x811c9dc5;
  for (const c of `night-shift:${day}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  return h >>> 0;
}

export interface Challenge {
  level: Level;
  seed: number;
  score: number;
}
/** 자료가 바뀌면 같은 씨앗이라도 다른 밤이 된다. 주소에 판 번호를 함께 적는다. */
export const EDITION = 1;
export const challengeUrl = (origin: string, { level, seed, score }: Challenge) => `${origin}/games/night-shift?v=${EDITION}&level=${level}&seed=${seed.toString(36)}&score=${score}`;
export function readChallenge(search: string): Challenge | "old" | null {
  const q = new URLSearchParams(search);
  if (!q.has("seed")) return null;
  if (q.get("v") !== String(EDITION)) return "old";
  const level = LEVEL_IDS.find((id) => id === q.get("level"));
  const text = q.get("seed") ?? "";
  const seed = parseInt(text, 36);
  const score = Number(q.get("score"));
  if (!level || !/^[0-9a-z]{1,7}$/.test(text) || seed > 0xffffffff) return null;
  return { level, seed, score: Number.isInteger(score) && score >= 0 && score < 1e7 ? score : 0 };
}
