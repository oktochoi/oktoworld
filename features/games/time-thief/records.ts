import { ENERGY } from "../../../engines/heist/tuning.ts";

export type Grade = "auto" | "low" | "medium" | "high";
/** 방향키가 화면의 위아래를 따르는가, 비스듬한 통로를 따르는가. */
export type Steer = "screen" | "aisle";
export interface Settings {
  volume: number;
  music: number;
  muted: boolean;
  grade: Grade;
  calm: boolean;
  steer: Steer;
}
export const DEFAULT: Settings = { volume: 0.7, music: 0.55, muted: false, grade: "auto", calm: false, steer: "screen" };
/** 층마다의 가장 좋은 기록. 별은 판마다 따로 얻어도 모인다. */
export interface Best {
  /** 비트로 적은 별. 1 끝냄, 2 들키지 않음, 4 시간 안. */
  stars: number;
  time: number;
  rewinds: number;
  /** 쓴 시간 에너지(초). */
  spent: number;
}
export interface Saved {
  version: 1;
  best: Record<string, Best>;
  relics: string[];
  marks: string[];
  /** 무한 모드에서 가장 멀리 간 방문과 보석. */
  far: number;
  gems: number;
  plays: number;
  rewinds: number;
  most: number;
  last: string;
  settings?: Partial<Settings>;
}
const KEY = "okto:time-thief";
export const VERSION = 1;
export const STAGES = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12", "13"] as const;
export const RELICS: Record<string, { name: string; note: string; from: string }> = {
  watch: { name: "고대의 회중시계", note: "바늘이 거꾸로만 돌아요", from: "01" },
  crystal: { name: "시간의 수정", note: "어제의 빛이 아직 갇혀 있어요", from: "02" },
  crown: { name: "이름 없는 왕관", note: "주인이 태어나기 전에 만들어졌어요", from: "03" },
  cat: { name: "황금 고양이", note: "보는 사람이 없을 때만 눈을 깜빡여요", from: "04" },
  map: { name: "미래의 지도", note: "아직 없는 길이 그려져 있어요", from: "05" },
  painting: { name: "사라진 화가의 그림", note: "달이 매일 밤 조금씩 움직여요", from: "06" },
  hourglass: { name: "신비한 모래시계", note: "모래가 위로 떨어져요", from: "07" },
  compass: { name: "멈춘 나침반", note: "북쪽이 아니라 그때를 가리켜요", from: "10" },
};
export interface Mark {
  id: string;
  name: string;
  note: string;
}
export const MARKS: readonly Mark[] = [
  { id: "first", name: "첫 보석", note: "층 하나를 끝내요" },
  { id: "undo", name: "없던 일", note: "처음으로 시간을 되감아요" },
  { id: "pair", name: "손발이 맞는 사이", note: "분신과 함께 층을 끝내요" },
  { id: "trio", name: "세 사람의 일", note: "분신 둘과 함께 층을 끝내요" },
  { id: "ghost", name: "그림자", note: "경비가 있는 층을 들키지 않고 끝내요" },
  { id: "pure", name: "시계를 두고 온 도둑", note: "두 발판 뒤의 층을 에너지 없이 끝내요" },
  { id: "keeper", name: "멈춘 수호자", note: "CHRONOS의 핵을 모두 꺼요" },
  { id: "museum", name: "완성된 전시실", note: "유물 여덟 점을 모두 모아요" },
  { id: "deep", name: "단골손님", note: "무한 모드에서 5번째 방문을 끝내요" },
  { id: "stars", name: "완벽한 범죄", note: "별 36개를 모두 모아요" },
];
const num = (v: unknown, low: number, high: number): v is number => typeof v === "number" && v >= low && v <= high;

export const empty = (): Saved => ({ version: 1, best: {}, relics: [], marks: [], far: 0, gems: 0, plays: 0, rewinds: 0, most: 0, last: "01" });
/** 저장된 글을 믿지 않고 아는 것만 골라 읽는다. */
export function parse(text: string | null): Saved {
  const out = empty();
  try {
    const raw = JSON.parse(text ?? "null");
    if (raw?.version !== 1) return out;
    for (const id of STAGES) {
      const b = raw.best?.[id];
      if (b && num(b.stars, 1, 7) && num(b.time, 0, 1e5) && num(b.rewinds, 0, 1e4) && num(b.spent, 0, 1e4)) out.best[id] = { stars: Math.floor(b.stars) & 7, time: b.time, rewinds: Math.floor(b.rewinds), spent: b.spent };
    }
    if (Array.isArray(raw.relics)) out.relics = Object.keys(RELICS).filter((r) => raw.relics.includes(r));
    if (Array.isArray(raw.marks)) out.marks = MARKS.map((m) => m.id).filter((m) => raw.marks.includes(m));
    for (const k of ["far", "gems", "plays", "rewinds", "most"] as const) if (num(raw[k], 0, 1e7)) out[k] = Math.floor(raw[k]);
    if ((STAGES as readonly string[]).includes(raw.last)) out.last = raw.last;
    const s = raw.settings;
    if (s && typeof s === "object") {
      out.settings = {};
      for (const k of ["volume", "music"] as const) if (num(s[k], 0, 1)) out.settings[k] = s[k];
      for (const k of ["muted", "calm"] as const) if (typeof s[k] === "boolean") out.settings[k] = s[k];
      if (["auto", "low", "medium", "high"].includes(s.grade)) out.settings.grade = s.grade;
      if (["screen", "aisle"].includes(s.steer)) out.settings.steer = s.steer;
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
    return empty();
  }
}
export function write(next: Partial<Saved>): Saved {
  const out = { ...read(), ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify(out));
  } catch {
    // 저장할 수 없어도 놀이는 이어진다.
  }
  return out;
}
export const count = (stars: number) => (stars & 1) + ((stars >> 1) & 1) + ((stars >> 2) & 1);
export const allStars = (s: Saved) => STAGES.slice(0, 12).reduce((n, id) => n + count(s.best[id]?.stars ?? 0), 0);
/** 바로 앞 층을 끝냈으면 열린다. 마지막 층은 유물을 모두 모아야 한다. */
export const opened = (s: Saved, id: string) => {
  if (id === "13") return s.relics.length >= Object.keys(RELICS).length;
  const i = (STAGES as readonly string[]).indexOf(id);
  return i === 0 || !!s.best[id] || !!s.best[STAGES[i - 1]];
};

export interface Finish {
  stage: string;
  stars: number;
  time: number;
  rewinds: number;
  spent: number;
  most: number;
  relic: string | null;
  guards: boolean;
}
/** 끝낸 층 하나를 기록에 더한다. 새로 얻은 업적도 함께 준다. */
export function settle(saved: Saved, f: Finish): { saved: Saved; fresh: string[]; better: boolean } {
  const old = saved.best[f.stage];
  const better = !old || f.time < old.time;
  const best = { ...saved.best, [f.stage]: { stars: (old?.stars ?? 0) | f.stars, time: Math.min(f.time, old?.time ?? Infinity), rewinds: Math.min(f.rewinds, old?.rewinds ?? Infinity), spent: Math.min(f.spent, old?.spent ?? Infinity) } };
  const relics = f.relic && !saved.relics.includes(f.relic) ? [...saved.relics, f.relic] : saved.relics;
  const next: Saved = { ...saved, best, relics, plays: saved.plays + 1, rewinds: saved.rewinds + f.rewinds, most: Math.max(saved.most, f.most) };
  const i = (STAGES as readonly string[]).indexOf(f.stage);
  if (i >= 0 && i < 11) next.last = STAGES[i + 1];
  const won = new Set(saved.marks);
  won.add("first");
  if (next.rewinds > 0) won.add("undo");
  if (f.most >= 1) won.add("pair");
  if (f.most >= 2) won.add("trio");
  if (f.guards && f.stars & 2) won.add("ghost");
  if (i > 2 && f.spent === 0) won.add("pure");
  if (f.stage === "12") won.add("keeper");
  if (relics.length >= Object.keys(RELICS).length) won.add("museum");
  if (allStars(next) >= 36) won.add("stars");
  const fresh = [...won].filter((m) => !saved.marks.includes(m));
  next.marks = MARKS.map((m) => m.id).filter((m) => won.has(m));
  return { saved: next, fresh, better };
}
/** 몇 사람의 일을 했는가. 실제로 함께 있었던 분신의 수에서 나온다. */
export const verdict = (most: number, rewinds: number, seen: boolean) =>
  most >= 3 ? "당신은 혼자서 네 사람의 일을 해냈습니다." : most === 2 ? "당신은 혼자서 세 사람의 일을 해냈습니다." : most === 1 ? "당신은 혼자서 두 사람의 일을 해냈습니다." : rewinds ? "아무도 당신이 실수한 줄 모릅니다." : seen ? "들켰지만, 잡히지는 않았습니다." : "당신이 다녀간 줄 아무도 모릅니다.";

export interface Dare {
  stage?: string;
  seed?: number;
}
/** 친구에게 보내는 주소. 판의 버전이 다르면 받지 않는다. */
export const dareLink = (base: string, d: Dare) => `${base}?${d.stage ? `stage=${d.stage}` : `seed=${d.seed}`}&v=${VERSION}`;
export function readDare(search: string): Dare | null {
  const q = new URLSearchParams(search);
  if (q.get("v") !== String(VERSION)) return null;
  const stage = q.get("stage");
  if (stage && (STAGES as readonly string[]).includes(stage) && stage !== "13") return { stage };
  const seed = Number(q.get("seed"));
  return Number.isInteger(seed) && seed > 0 && seed < 1e9 ? { seed } : null;
}
export const FULL = ENERGY;
