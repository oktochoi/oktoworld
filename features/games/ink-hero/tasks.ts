import solutions from "../../../engines/ink/solutions.json" with { type: "json" };
import { CHAOS } from "../../../engines/ink/chaos.ts";
import { daySeed, make } from "../../../engines/ink/generate.ts";
import type { Level } from "../../../engines/ink/level.ts";
import { DREAMS, LEVELS, levelOf } from "../../../engines/ink/levels.ts";
import { build, type Made } from "../../../engines/ink/maker.ts";
import { decode } from "../../../engines/ink/replay.ts";
import { costOf, type Stroke } from "../../../engines/ink/stroke.ts";
import type { Mode } from "./records.ts";

export interface Task {
  mode: Mode;
  /** 화면에 보이는 번호. */
  no: string;
  level: Level;
  solution: readonly Stroke[];
  seed: number;
  depth?: number;
  day?: string;
  /** 도전장을 보낸 사람이 쓴 잉크와 그림. */
  rival?: { ink: number; code?: string };
  /** 둘이서 할 때 누구 차례인가. */
  turn?: 0 | 1;
}
const book = solutions as Record<string, string[]>;
const total = (list: readonly Stroke[]) => list.reduce((s, k) => s + costOf(k), 0);
/** 검증해 둔 풀이. 첫 번째가 흔들어도 가장 잘 버틴 것이다. */
export const solved = (level: Level): Stroke[][] => (book[level.id] ?? []).flatMap((c) => decode(c, level) ?? []).length ? book[level.id].map((c) => decode(c, level)!).filter(Boolean) : [];
export const story = (id: string): Task => {
  const level = levelOf(id)!;
  return { mode: "story", no: id, level, solution: solved(level)[0] ?? [], seed: 7 };
};
/** 한 획으로 풀리는 것을 확인한 층만 고른다. */
export const ONES = [...LEVELS, ...DREAMS].filter((l) => solved(l).some((s) => s.length === 1)).map((l) => l.id);
export const one = (id: string): Task => {
  const level = levelOf(id)!;
  return { mode: "one", no: id, level: { ...level, strokes: 1 }, solution: solved(level).find((s) => s.length === 1)!, seed: 7 };
};
/** 확인한 풀이 가운데 가장 적은 잉크에 15%만 얹어 준다. */
export const least = (id: string): Task => {
  const level = levelOf(id)!;
  const best = solved(level).sort((a, b) => total(a) - total(b))[0];
  const ink = Math.ceil(total(best) * 11.5) / 10;
  return { mode: "least", no: id, level: { ...level, ink, par: Math.min(level.par, ink) }, solution: best, seed: 7 };
};
export const daily = (day: string): Task => {
  const { level, solution } = make(daySeed(day), 6);
  return { mode: "daily", no: day.slice(5).replace("-", "."), level: { ...level, name: "오늘의 퍼즐" }, solution, seed: 7, day };
};
export const endless = (seed: number, depth: number): Task => {
  const { level, solution } = make((seed + depth * 7907) % 1e9, depth);
  return { mode: "endless", no: `${depth}쪽`, level, solution, seed, depth };
};
export const chaos = (seed: number): Task => ({ mode: "chaos", no: "", level: CHAOS, solution: [], seed });
export const party = (seed: number, round: number, turn: 0 | 1): Task => {
  const { level, solution } = make((seed + round * 7907) % 1e9, 3 + round);
  return { mode: "party", no: `${round}판`, level, solution, seed, depth: round, turn };
};
export const own = (m: Made): Task => ({ mode: "make", no: "", level: build(m), solution: [], seed: 7 });
/** 다음에 이어질 것. 끝이 없는 놀이는 언제나 다음이 있다. */
export function following(t: Task): Task | null {
  const list = t.mode === "one" ? ONES : LEVELS.map((l) => l.id);
  if (t.mode === "endless") return endless(t.seed, (t.depth ?? 0) + 1);
  if (t.mode === "story" || t.mode === "one" || t.mode === "least") {
    const dream = DREAMS.findIndex((d) => d.id === t.no);
    if (t.mode === "story" && dream >= 0) return DREAMS[dream + 1] ? story(DREAMS[dream + 1].id) : null;
    const id = list[list.indexOf(t.no) + 1];
    return id ? { story, one, least }[t.mode](id) : null;
  }
  return null;
}
