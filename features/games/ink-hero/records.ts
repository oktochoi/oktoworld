import { DREAMS, LEVELS } from "../../../engines/ink/levels.ts";
import type { Special } from "../../../engines/ink/level.ts";
import type { Cause, Sim } from "../../../engines/ink/sim.ts";
import { costOf, massOfStroke, type Stroke } from "../../../engines/ink/stroke.ts";
import { shapeOf } from "../../../engines/ink/geometry.ts";

export type Mode = "story" | "one" | "least" | "daily" | "endless" | "chaos" | "party" | "make";
export interface Settings {
  volume: number;
  music: number;
  muted: boolean;
  calm: boolean;
}
export const DEFAULT: Settings = { volume: 0.7, music: 0.5, muted: false, calm: false };
export interface Best {
  /** 비트로 적은 별. 판마다 따로 얻어도 모인다. */
  stars: number;
  ink: number;
  strokes: number;
  /** 가장 적은 잉크로 풀었을 때의 획. */
  code: string;
  one: boolean;
}
export interface Saved {
  version: 1;
  best: Record<string, Best>;
  coins: number;
  owned: string[];
  wear: string[];
  skin: string;
  tint: string;
  pencil: string;
  trail: string;
  marks: string[];
  shapes: string[];
  streak: number;
  depth: number;
  chaos: number;
  /** 날짜마다의 가장 적은 잉크. 최근 것만 남긴다. */
  days: Record<string, number>;
  settings?: Partial<Settings>;
}
const KEY = "okto:ink-hero";
export const VERSION = 1;
export const STORY = LEVELS.map((l) => l.id);
export const DREAM = DREAMS.map((l) => l.id);

export interface Good {
  id: string;
  kind: "wear" | "skin" | "tint" | "pencil" | "trail";
  name: string;
  price: number;
  value?: string;
  /** 다른 놀이를 해 본 사람에게 주는 선물. 저장 열쇠와 주소. */
  gift?: { keys: string[]; href: string; from: string };
}
export const GOODS: readonly Good[] = [
  { id: "detective", kind: "wear", name: "탐정 모자", price: 40 },
  { id: "bunny", kind: "wear", name: "토끼 귀", price: 40 },
  { id: "shades", kind: "wear", name: "선글라스", price: 30 },
  { id: "wings", kind: "wear", name: "작은 날개", price: 60 },
  { id: "bee", kind: "wear", name: "꿀벌 의상", price: 60 },
  { id: "lab", kind: "wear", name: "연구원 가운", price: 50 },
  { id: "pirate", kind: "wear", name: "해적 모자", price: 70 },
  { id: "wizard", kind: "wear", name: "마법사 모자", price: 80 },
  { id: "crown", kind: "wear", name: "왕관", price: 120 },
  { id: "space", kind: "wear", name: "우주 헬멧", price: 0, gift: { keys: ["okto-gravity-levels", "okto-gravity-seen", "okto-gravity-universes"], href: "/lab/gravity", from: "GRAVITY" } },
  { id: "guard", kind: "wear", name: "경비원 모자", price: 0, gift: { keys: ["okto:night-shift"], href: "/games/night-shift", from: "NIGHT SHIFT" } },
  { id: "cape", kind: "wear", name: "도둑 망토", price: 0, gift: { keys: ["okto:time-thief"], href: "/games/time-thief", from: "TIME THIEF" } },
  { id: "coral", kind: "skin", name: "산호", price: 0 },
  { id: "mint", kind: "skin", name: "박하", price: 50 },
  { id: "sea", kind: "skin", name: "바다", price: 50 },
  { id: "plum", kind: "skin", name: "자두", price: 50 },
  { id: "honey", kind: "skin", name: "꿀", price: 50 },
  { id: "t-ink", kind: "tint", name: "먹색", price: 0, value: "#263553" },
  { id: "t-blue", kind: "tint", name: "파랑", price: 20, value: "#2946E8" },
  { id: "t-green", kind: "tint", name: "숲", price: 20, value: "#2F7D5B" },
  { id: "t-wine", kind: "tint", name: "포도", price: 20, value: "#7A2F5E" },
  { id: "classic", kind: "pencil", name: "노란 연필", price: 0 },
  { id: "rose", kind: "pencil", name: "장미 연필", price: 20 },
  { id: "p-mint", kind: "pencil", name: "박하 연필", price: 20 },
  { id: "night", kind: "pencil", name: "밤하늘 연필", price: 30 },
  { id: "feather", kind: "pencil", name: "깃펜", price: 60 },
  { id: "none", kind: "trail", name: "자취 없음", price: 0 },
  { id: "spark", kind: "trail", name: "반짝이", price: 30 },
  { id: "tr-star", kind: "trail", name: "별가루", price: 40 },
  { id: "tr-heart", kind: "trail", name: "하트", price: 40 },
];
const FREE = GOODS.filter((g) => !g.price && !g.gift).map((g) => g.id);
export interface Mark {
  id: string;
  name: string;
  note: string;
}
export const MARKS: readonly Mark[] = [
  { id: "first", name: "첫 구조", note: "문덕을 처음으로 구해요" },
  { id: "one", name: "일필휘지", note: "한 획으로 해결해요" },
  { id: "drop", name: "한 방울이면 충분", note: "주어진 잉크의 20% 이하로 해결해요" },
  { id: "aloft", name: "공중 부양", note: "그림이 땅에 한 번도 닿지 않고 이겨요" },
  { id: "clash", name: "서로 부딪쳐 봐", note: "위험한 것끼리 부딪치게 하고 이겨요" },
  { id: "lever", name: "아르키메데스", note: "널에 무게를 얹어 이겨요" },
  { id: "streak", name: "다섯 번 연속", note: "지지 않고 다섯 판을 이겨요" },
  { id: "bounce", name: "통통통", note: "한 판에 고무로 세 번 넘게 튕기고 이겨요" },
  { id: "still", name: "꼼짝 마", note: "문덕을 제자리에 둔 채 지켜요" },
  { id: "odd", name: "이게 되네", note: "열 번 넘게 꺾인 그림으로 이겨요" },
  { id: "circle", name: "컴퍼스 손", note: "원에 아주 가까운 그림을 그려요" },
  { id: "heart", name: "마음을 전해요", note: "하트를 그려요" },
  { id: "star", name: "한붓별", note: "별을 한 번에 그려요" },
  { id: "deep", name: "단골 화가", note: "끝없는 그림책 10쪽을 넘겨요" },
  { id: "storm", name: "폭풍 속의 60초", note: "끝없는 소동에서 60초를 버텨요" },
  { id: "all", name: "별 마흔다섯", note: "이야기의 별을 모두 모아요" },
];
export const empty = (): Saved => ({ version: 1, best: {}, coins: 0, owned: [...FREE], wear: [], skin: "coral", tint: "t-ink", pencil: "classic", trail: "none", marks: [], shapes: [], streak: 0, depth: 0, chaos: 0, days: {} });
const num = (v: unknown, low: number, high: number): v is number => typeof v === "number" && v >= low && v <= high;
const known = (id: unknown, kind: Good["kind"], owned: string[]) => typeof id === "string" && owned.includes(id) && (GOODS.some((g) => g.id === id && g.kind === kind) || (kind === "skin" && id === "paper"));
/** 저장된 글을 믿지 않고 아는 것만 골라 읽는다. */
export function parse(text: string | null): Saved {
  const out = empty();
  try {
    const raw = JSON.parse(text ?? "null");
    if (raw?.version !== 1) return out;
    for (const id of [...STORY, ...DREAM]) {
      const b = raw.best?.[id];
      if (b && num(b.stars, 1, 7) && num(b.ink, 0, 100) && num(b.strokes, 0, 100)) out.best[id] = { stars: Math.floor(b.stars) & 7, ink: b.ink, strokes: Math.floor(b.strokes), code: typeof b.code === "string" && b.code.length < 6000 && /^[A-Za-z0-9_-]*$/.test(b.code) ? b.code : "", one: b.one === true };
    }
    for (const k of ["coins", "streak", "depth", "chaos"] as const) if (num(raw[k], 0, 1e6)) out[k] = k === "chaos" ? raw[k] : Math.floor(raw[k]);
    if (Array.isArray(raw.owned)) out.owned = [...new Set([...FREE, ...raw.owned.filter((g: unknown) => g === "paper" || GOODS.some((k) => k.id === g))])] as string[];
    if (Array.isArray(raw.wear)) out.wear = raw.wear.filter((w: unknown) => known(w, "wear", out.owned)).slice(0, 3);
    for (const k of ["skin", "tint", "pencil", "trail"] as const) if (known(raw[k], k, out.owned)) out[k] = raw[k];
    if (Array.isArray(raw.marks)) out.marks = MARKS.map((m) => m.id).filter((m) => raw.marks.includes(m));
    if (Array.isArray(raw.shapes)) out.shapes = ["circle", "heart", "star"].filter((s) => raw.shapes.includes(s));
    if (raw.days && typeof raw.days === "object") for (const [d, v] of Object.entries(raw.days).slice(-40)) if (/^\d{4}-\d\d-\d\d$/.test(d) && num(v, 0, 100)) out.days[d] = v;
    const s = raw.settings;
    if (s && typeof s === "object") {
      out.settings = {};
      for (const k of ["volume", "music"] as const) if (num(s[k], 0, 1)) out.settings[k] = s[k];
      for (const k of ["muted", "calm"] as const) if (typeof s[k] === "boolean") out.settings[k] = s[k];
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
/** 다른 놀이의 기록이 있으면 선물을 받는다. 기록의 내용은 읽지 않는다. */
export const gifted = (g: Good) => {
  try {
    return !!g.gift?.keys.some((k) => localStorage.getItem(k) !== null);
  } catch {
    return false;
  }
};
export const count = (stars: number) => (stars & 1) + ((stars >> 1) & 1) + ((stars >> 2) & 1);
export const allStars = (s: Saved) => STORY.reduce((n, id) => n + count(s.best[id]?.stars ?? 0), 0);
export const opened = (s: Saved, id: string) => {
  if (DREAM.includes(id)) return allStars(s) >= STORY.length * 3 && (id === DREAM[0] || !!s.best[DREAM[DREAM.indexOf(id) - 1]]);
  const i = STORY.indexOf(id);
  return i === 0 || !!s.best[id] || !!s.best[STORY[i - 1]];
};
/** 이어서 할 층. */
export const nextOf = (s: Saved) => STORY.find((id) => !s.best[id]) ?? STORY[STORY.length - 1];

export interface Finish {
  mode: Mode;
  id: string;
  won: boolean;
  stars: number;
  ink: number;
  budget: number;
  strokes: readonly Stroke[];
  code: string;
  seconds: number;
  day?: string;
  depth?: number;
  sim: Pick<Sim, "stats">;
}
/** 꺾임을 센다. 30도 넘게 방향이 바뀐 곳이다. */
export const bends = (s: Stroke) => {
  let n = 0;
  for (let i = 2; i < s.points.length; i++) {
    const [a, b, c] = [s.points[i - 2], s.points[i - 1], s.points[i]];
    const turn = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])));
    if (turn > Math.PI / 6) n++;
  }
  return n;
};
export function settle(saved: Saved, f: Finish): { saved: Saved; fresh: string[]; coins: number; better: boolean } {
  const next: Saved = { ...saved, best: { ...saved.best }, days: { ...saved.days } };
  const won = new Set(saved.marks);
  let coins = 0;
  let better = false;
  if (f.mode === "chaos") {
    better = f.seconds > saved.chaos;
    next.chaos = Math.max(saved.chaos, f.seconds);
    coins = Math.floor(f.seconds / 15);
    if (f.seconds >= 60) won.add("storm");
  } else if (f.won) {
    if (f.mode !== "make" && f.mode !== "party") next.streak = saved.streak + 1;
    if (f.mode === "story" || f.mode === "one" || f.mode === "least" || f.mode === "party") {
      const old = saved.best[f.id];
      // 이야기 밖에서 이겨도 별과 가장 적은 잉크는 함께 쌓인다.
      if (old || f.mode === "story") {
        const stars = (old?.stars ?? 0) | f.stars;
        better = !!old && f.ink < old.ink - 0.005;
        coins += (count(stars) - count(old?.stars ?? 0)) * 10;
        next.best[f.id] = { stars, ink: Math.min(f.ink, old?.ink ?? Infinity), strokes: Math.min(f.strokes.length, old?.strokes ?? Infinity), code: !old || f.ink < old.ink ? f.code : old.code, one: !!old?.one || f.strokes.length === 1 };
      }
    } else if (f.mode === "daily" && f.day) {
      const old = saved.days[f.day];
      better = old !== undefined && f.ink < old;
      if (old === undefined) coins += 15;
      next.days[f.day] = Math.min(f.ink, old ?? Infinity);
      const days = Object.keys(next.days).sort();
      while (days.length > 40) delete next.days[days.shift()!];
    } else if (f.mode === "endless") {
      better = (f.depth ?? 0) > saved.depth;
      next.depth = Math.max(saved.depth, f.depth ?? 0);
      coins += 3 + count(f.stars);
    }
    if (f.mode !== "make") {
      const { stats } = f.sim;
      won.add("first");
      if (f.strokes.length === 1) won.add("one");
      if (f.strokes.length && f.ink <= f.budget * 0.2) won.add("drop");
      if (f.strokes.length && !stats.touched) won.add("aloft");
      if (stats.clash) won.add("clash");
      if (stats.lever) won.add("lever");
      if (stats.bounces >= 3) won.add("bounce");
      if (stats.moved < 0.1) won.add("still");
      if (f.strokes.some((s) => bends(s) >= 10)) won.add("odd");
      if (next.streak >= 5) won.add("streak");
      if (next.depth >= 10) won.add("deep");
      if (allStars(next) >= STORY.length * 3) won.add("all");
    }
  } else if (f.mode !== "make" && f.mode !== "party") next.streak = 0;
  next.coins += coins;
  const fresh = [...won].filter((m) => !saved.marks.includes(m));
  next.marks = MARKS.map((m) => m.id).filter((m) => won.has(m));
  return { saved: next, fresh, coins, better };
}
/** 특별한 모양을 그렸는가. 셋을 모두 그리면 도화지 색을 얻는다. */
export function sketch(saved: Saved, stroke: Stroke): { saved: Saved; shape: "circle" | "heart" | "star" | null; fresh: string[] } {
  const s = shapeOf(stroke.points);
  const shape = s.heart ? "heart" : s.star ? "star" : s.round > 0.955 && s.width > 0.7 && Math.abs(s.width / s.height - 1) < 0.09 ? "circle" : null;
  if (!shape) return { saved, shape, fresh: [] };
  const shapes = saved.shapes.includes(shape) ? saved.shapes : [...saved.shapes, shape];
  const fresh = saved.marks.includes(shape) ? [] : [shape as string];
  const owned = shapes.length === 3 && !saved.owned.includes("paper") ? [...saved.owned, "paper"] : saved.owned;
  return { saved: { ...saved, shapes, owned, marks: MARKS.map((m) => m.id).filter((m) => saved.marks.includes(m) || fresh.includes(m)) }, shape, fresh };
}
/** 창의성 점수. 계산할 수 있는 것만 더하고, 어떻게 더했는지 함께 보인다. */
export function creative(level: { ink: number; strokes: number }, f: Pick<Finish, "ink" | "strokes" | "sim">) {
  const parts = [
    { name: "아낀 잉크", value: Math.round(60 * Math.max(0, 1 - f.ink / level.ink)) },
    { name: "적은 획", value: Math.max(0, 20 - (f.strokes.length - 1) * 7) },
    { name: "공중에서", value: f.sim.stats.touched || !f.strokes.length ? 0 : 10 },
    { name: "맞부딪침", value: f.sim.stats.clash ? 10 : 0 },
  ];
  return { total: parts.reduce((s, p) => s + p.value, 0), parts };
}

/** 진 까닭에 맞는 한마디. 같은 까닭이라도 그림에 따라 달라진다. */
export function excuse(sim: Sim, turn: number): { why: string; say: string } {
  const pick = (list: string[]) => list[turn % list.length];
  const cause = sim.cause as Cause;
  const drew = sim.strokes.length > 0;
  const octo = sim.octos.find((o) => !o.home) ?? sim.octos[0];
  const p = octo.thing.body.getPosition();
  const around = sim.things.some((t) => t.kind === "ink" && t.strokes.some((s) => !s.broken && shapeOf(s.points).closed && Math.abs(t.body.getPosition().x - p.x) < 0.9 && Math.abs(t.body.getPosition().y - p.y) < 1.1));
  const floated = sim.strokes.some((s) => s.ink === "balloon");
  const weight = sim.strokes.reduce((s, k) => s + massOfStroke(k).mass, 0);
  if (!drew && cause !== "broken") return { why: "아무것도 그리지 않았어요", say: pick(["분명히 구해준다고 했잖아요.", "저기요, 연필은 장식인가요?", "그냥 보고만 계셨네요?"]) };
  if (around && cause !== "crush") return { why: "그림에 갇혔어요", say: pick(["저기요. 지붕이 아니라 감옥인데요?", "문은 어디에 그리셨어요?", "보호막이 저를 데리고 가네요."]) };
  switch (cause) {
    case "drop":
      return { why: "빗방울을 맞았어요", say: pick(["우산에 구멍이 났나 봐요.", "이게 최선이었나요?", "저 방금 말렸는데요."]) };
    case "hail":
      return { why: "우박을 맞았어요", say: pick(["아야. 별이 보여요.", "지붕이 조금만 더 넓었으면요.", "머리에 혹이 하나 더 생겼어요."]) };
    case "rock":
      return { why: "바위에 부딪혔어요", say: pick(["이게 최선이었나요?", "바위랑 친해질 뻔했어요.", "다음에는 조금만 더 신중하게 부탁해요."]) };
    case "thorn":
      return { why: "가시에 찔렸어요", say: pick(["따가워요. 아주 많이요.", "저기만 아니면 됐는데요.", "가시밭길이 비유가 아니었네요."]) };
    case "sea":
      return { why: "물에 빠졌어요", say: pick(["문어지만 수영은 안 배웠어요.", "길이 끊겨 있던데요?", "물은 아직 차가워요."]) };
    case "fell":
      return { why: "아래로 떨어졌어요", say: pick(["바닥이 어디까지예요?", "내려가는 길은 안 물어봤어요."]) };
    case "flew":
      return floated || p.y > 10 ? { why: "하늘로 날아갔어요", say: pick(["우주여행은 아직 신청 안 했는데요.", "내려주는 버튼은 어디 있어요?"]) } : { why: "화면 밖으로 날아갔어요", say: pick(["저를 어디로 보내신 거예요?", "다음에는 조금만 더 신중하게 부탁해요."]) };
    case "crush":
      return { why: weight > 2 ? "무거운 그림에 눌렸어요" : "그림에 눌렸어요", say: pick(["혹시 저한테 개인적인 감정이 있으신가요?", "납작한 문어가 유행인가요?", "구해 주는 거 맞죠?"]) };
    case "bolt":
      return { why: "번개를 맞았어요", say: pick(["찌릿했어요. 머리 위가 비어 있었거든요.", "번개는 위에서 처음 만나는 것에 떨어진대요."]) };
    case "late":
      return { why: sim.level.aim === "reach" ? "제때 닿지 못했어요" : "아무 일도 일어나지 않았어요", say: pick(["저 여기 계속 있어도 돼요?", "거의 다 왔는데 길이 없어요.", "기다리다 졸았어요."]) };
    default:
      return { why: "계산이 어긋났어요. 이번 판은 세지 않아요", say: "세상이 잠깐 접혔어요. 다시 해 주세요." };
  }
}

export interface Dare {
  stage?: string;
  day?: string;
  seed?: number;
  depth?: number;
  /** 이겨야 할 잉크. */
  ink?: number;
  code?: string;
}
/** 주소가 이보다 길면 그림은 빼고 조건만 보낸다. */
export const LONGEST = 1400;
export function dareLink(base: string, d: Dare) {
  const q = new URLSearchParams();
  if (d.stage) q.set("stage", d.stage);
  if (d.day) q.set("day", d.day);
  if (d.seed) q.set("seed", String(d.seed));
  if (d.depth) q.set("depth", String(d.depth));
  if (d.ink) q.set("ink", d.ink.toFixed(2));
  if (d.code && d.code.length < LONGEST) q.set("draw", d.code);
  q.set("v", String(VERSION));
  return `${base}?${q}`;
}
export function readDare(search: string): Dare | null {
  const q = new URLSearchParams(search);
  if (q.get("v") !== String(VERSION)) return null;
  const out: Dare = {};
  const ink = Number(q.get("ink"));
  if (ink > 0 && ink < 60) out.ink = ink;
  const code = q.get("draw");
  if (code && code.length < 6000 && /^[A-Za-z0-9_-]+$/.test(code)) out.code = code;
  const stage = q.get("stage");
  if (stage && STORY.includes(stage)) return { ...out, stage };
  const day = q.get("day");
  if (day && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(day)) return { ...out, day };
  const [seed, depth] = [Number(q.get("seed")), Number(q.get("depth"))];
  return Number.isInteger(seed) && seed > 0 && seed < 1e9 && Number.isInteger(depth) && depth > 0 && depth < 1000 ? { ...out, seed, depth } : null;
}
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export { costOf, type Special };
