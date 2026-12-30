import type { Difficulty, Vision } from "./levels.ts";

/** 기록과 설정. 이 브라우저에만 남고 어디에도 보내지 않는다. */
const KEY = "okto:maze";
export interface DailyRun {
  time: number;
  moved: number;
  tries: number;
}
export interface Records {
  /** 대결에서 지금 도전할 단계. 시야와 난이도마다 따로 센다. */
  level: Record<string, number>;
  wins: number;
  losses: number;
  survival: { stage: number; score: number; time: number } | null;
  /** UTC 날짜마다의 가장 빠른 기록. 최근 60일만 둔다. */
  daily: Record<string, DailyRun>;
}
const EMPTY: Records = { level: {}, wins: 0, losses: 0, survival: null, daily: {} };
type Store = Pick<Storage, "getItem" | "setItem">;

const count = (value: unknown) => (Number.isFinite(value) && (value as number) >= 0 ? (value as number) : 0);
const object = (value: unknown): Record<string, unknown> => (typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

/** 저장소가 막혔거나 값이 망가졌어도 게임은 된다. */
export function readRecords(store?: Store): Records {
  try {
    const raw = object(JSON.parse((store ?? localStorage).getItem(KEY) ?? "{}"));
    const survival = object(raw.survival);
    return {
      level: Object.fromEntries(Object.entries(object(raw.level)).filter(([key, value]) => /^(full|limited)-(easy|normal|hard)$/.test(key) && Number.isInteger(value) && (value as number) >= 1)) as Record<string, number>,
      wins: count(raw.wins),
      losses: count(raw.losses),
      survival: count(survival.stage) ? { stage: count(survival.stage), score: count(survival.score), time: count(survival.time) } : null,
      daily: Object.fromEntries(
        Object.entries(object(raw.daily))
          .filter(([key, value]) => /^\d{4}-\d\d-\d\d$/.test(key) && count(object(value).time))
          .map(([key, value]) => [key, { time: count(object(value).time), moved: count(object(value).moved), tries: count(object(value).tries) }]),
      ),
    };
  } catch {
    return { ...EMPTY, level: {}, daily: {} };
  }
}
function write(records: Records, store?: Store) {
  try {
    (store ?? localStorage).setItem(KEY, JSON.stringify(records));
  } catch {
    // 저장하지 못해도 이번 화면에서는 이어진다.
  }
  return records;
}

export const levelKey = (vision: Vision, difficulty: Difficulty) => `${vision}-${difficulty}`;
export function saveDuel(level: number, vision: Vision, difficulty: Difficulty, won: boolean, store?: Store) {
  const records = readRecords(store);
  const key = levelKey(vision, difficulty);
  if (won) {
    records.wins++;
    records.level[key] = Math.max(records.level[key] ?? 1, level + 1);
  } else records.losses++;
  return write(records, store);
}
export function saveSurvival(run: { stage: number; score: number; time: number }, store?: Store) {
  const records = readRecords(store);
  const isNew = run.score > (records.survival?.score ?? -1);
  if (isNew) records.survival = run;
  return { records: write(records, store), isNew };
}
export function saveDaily(date: string, time: number, moved: number, store?: Store) {
  const records = readRecords(store);
  const before = records.daily[date];
  const isNew = !before || time < before.time;
  records.daily[date] = { ...(isNew ? { time, moved } : before), tries: (before?.tries ?? 0) + 1 };
  records.daily = Object.fromEntries(Object.entries(records.daily).sort().slice(-60));
  return { records: write(records, store), isNew };
}
