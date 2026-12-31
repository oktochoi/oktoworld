import { MODES, type Mode } from "../../../engines/echo/rules.ts";
import type { World } from "../../../engines/echo/world.ts";

export interface Best {
  score: number;
  time: number;
}
export interface Settings {
  volume: number;
  muted: boolean;
  /** 분신이 갈 길을 점선으로 미리 보여 준다. */
  hints: boolean;
  shake: boolean;
  hand: "left" | "right";
}
export const DEFAULT: Settings = { volume: 0.7, muted: false, hints: true, shake: true, hand: "right" };
interface Saved {
  version: 1;
  best: Partial<Record<Mode, Best>>;
  daily?: { day: string } & Best;
  settings?: Partial<Settings>;
  played?: number;
}
const KEY = "okto:echo";
const number = (value: unknown, low: number, high: number) => typeof value === "number" && value >= low && value <= high;

/** 저장된 글을 믿지 않고 아는 것만 골라 읽는다. */
export function parse(text: string | null): Saved {
  const out: Saved = { version: 1, best: {} };
  try {
    const raw = JSON.parse(text ?? "null");
    if (raw?.version !== 1) return out;
    const best = (value: unknown): Best | null => {
      const v = value as Best | null;
      return v && number(v.score, 0, 1e9) && number(v.time, 0, 1e6) ? { score: Math.round(v.score), time: v.time } : null;
    };
    for (const mode of MODES) {
      const found = best(raw.best?.[mode]);
      if (found) out.best[mode] = found;
    }
    const today = best(raw.daily);
    if (today && /^\d{4}-\d\d-\d\d$/.test(raw.daily.day)) out.daily = { day: raw.daily.day, ...today };
    if (number(raw.played, 0, 1e9)) out.played = raw.played;
    const s = raw.settings;
    if (s && typeof s === "object") {
      out.settings = {};
      if (number(s.volume, 0, 1)) out.settings.volume = s.volume;
      for (const key of ["muted", "hints", "shake"] as const) if (typeof s[key] === "boolean") out.settings[key] = s[key];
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
    return { version: 1, best: {} };
  }
}
function write(saved: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // 저장이 막혀 있어도 놀이는 이어진다.
  }
}
export const saveSettings = (settings: Settings) => write({ ...read(), settings });

export const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
export function daySeed(day: string) {
  let h = 2166136261;
  for (const letter of `echo:${day}`) h = Math.imul(h ^ letter.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** 기록을 남기고 새 최고 기록인지 돌려준다. 연습은 남기지 않는다. */
export function save(mode: Mode, score: number, time: number, day = today()) {
  const saved = read();
  saved.played = (saved.played ?? 0) + 1;
  let before: Best | null = null;
  if (mode === "daily") {
    before = saved.daily?.day === day ? { score: saved.daily.score, time: saved.daily.time } : null;
    if (!before || score > before.score) saved.daily = { day, score, time };
  } else if (mode !== "practice") {
    before = saved.best[mode] ?? null;
    saved.best[mode] = { score: Math.max(score, before?.score ?? 0), time: Math.max(time, before?.time ?? 0) };
  }
  write(saved);
  return { before, newBest: mode !== "practice" && score > 0 && score > (before?.score ?? 0) };
}

export interface Title {
  name: string;
  why: string;
}
/** 칭호의 기준. 위에서부터 처음 맞는 하나를 준다. 다른 사람과 견준 것이 아니다. */
export function title(world: World): Title {
  const { stats, time, tick } = world;
  if (time >= 100) return { name: "시공간 도망자", why: "100초를 넘겨 살아남았어요" };
  if (stats.near >= 6 && stats.near / (time / 10) >= 1.2) return { name: "아슬아슬한 생존자", why: `과거의 나를 ${stats.near}번 스쳐 지나갔어요` };
  if (stats.items >= 4) return { name: "시간의 지배자", why: `아이템을 ${stats.items}개 썼어요` };
  if (tick > 600 && stats.corner / tick >= 0.3) return { name: "구석의 은둔자", why: `시간의 ${Math.round((stats.corner / tick) * 100)}%를 구석에서 보냈어요` };
  if (time >= 20 && stats.gems / time >= 1.05) return { name: "보석에 눈이 먼 자", why: `1초에 보석을 ${(stats.gems / time).toFixed(1)}개씩 모았어요` };
  if (stats.echoes >= 5) return { name: "분신 제조기", why: `분신을 ${stats.echoes}명 만들었어요` };
  return { name: "과거에 발목 잡힌 사람", why: "과거의 나는 생각보다 가까이 있어요" };
}

/** 몇 초 전의 나였는지. 되감긴 분신이라도 그 모습이 기록된 때를 센다. */
export const blame = (world: World) =>
  world.death?.cause === "zone" ? "달아오른 바닥에 닿았어요" : world.death ? `${Math.round(world.death.ago)}초 전의 당신에게 잡혔어요` : "";

/** 다음 판에 바꿔 볼 것 하나. 이번 판에서 실제로 센 값으로만 고른다. */
export function tip(world: World): string {
  const { stats, tick, death, rules } = world;
  if (death?.cause === "zone") return "바닥에 테두리가 보이면 2초 뒤에 달아올라요. 보석보다 먼저 빠져나오세요";
  if (stats.echoes === 0) return "10초가 지나면 첫 분신이 나와요. 그때까지 보석을 이어서 모아 보세요";
  if (rules.dash && stats.dashes === 0) return "대시를 한 번도 쓰지 않았어요. 잡히기 직전에 쓰면 분신을 뚫고 지나가요";
  if (tick > 600 && stats.corner / tick >= 0.3) return "구석에 오래 있으면 빠져나갈 길이 막혀요. 가운데를 지나는 길을 남겨 두세요";
  if (stats.maxCombo < 4) return "3.5초 안에 다음 보석을 먹으면 콤보가 이어져요. 4콤보부터 점수가 두 배예요";
  if (stats.near === 0) return "분신 바로 옆을 스치면 점수가 더 붙어요";
  return `다음에는 분신 ${stats.echoes + 1}명까지 만들어 보세요`;
}
