import { box, H, W, type Item, type Level } from "./level.ts";

/** 만들기에서 놓을 수 있는 것. 순서가 주소의 글자가 되므로 뒤에만 더한다. */
export const PARTS = [
  { id: "octo", name: "옥토", most: 1 },
  { id: "nest", name: "둥지", most: 1 },
  { id: "star", name: "별", most: 3 },
  { id: "rock", name: "바위", most: 4 },
  { id: "rain", name: "비구름", most: 2 },
  { id: "hail", name: "우박", most: 2 },
  { id: "thorn", name: "가시", most: 4 },
  { id: "crate", name: "상자", most: 4 },
  { id: "domino", name: "도미노", most: 6 },
  { id: "wind", name: "바람", most: 1 },
  { id: "bolt", name: "번개", most: 2 },
] as const;
export type PartId = (typeof PARTS)[number]["id"];
export interface Part {
  id: PartId;
  x: number;
  y: number;
  /** 방향이 있는 것의 쪽. */
  left?: boolean;
}
export const GROUNDS = [
  { name: "평지", items: [box(-7, -3, 24, 5)] },
  { name: "골짜기", items: [box(-7, -3, 10.4, 6.4), box(6.6, -3, 10.4, 6.4), { t: "sea", y: 1 }] },
  { name: "외딴섬", items: [box(3, -3, 4, 5.5, "stone"), { t: "sea", y: 1 }] },
  { name: "계단", items: [box(-7, -3, 10.5, 7.6), box(3.4, -3, 3.3, 5.8), box(6.6, -3, 10.4, 4.4)] },
] as const satisfies readonly { name: string; items: readonly Item[] }[];
export interface Made {
  ground: number;
  parts: readonly Part[];
  /** 만든 사람이 직접 풀었을 때 쓴 잉크. 0이면 아직 풀지 못했다. */
  solved: number;
}
export const START: Made = { ground: 0, parts: [{ id: "octo", x: 5, y: 2.45 }, { id: "rain", x: 5, y: 9.2 }], solved: 0 };
/** 놓인 것들로 판을 짠다. 둥지가 있으면 도착, 별이 있으면 모으기, 아니면 버티기가 된다. */
export function build(m: Made): Level {
  const has = (id: PartId) => m.parts.find((p) => p.id === id);
  const octo = has("octo") ?? { x: 5, y: 2.42 };
  const goal = has("nest") ?? has("star");
  const items: Item[] = [...GROUNDS[m.ground].items];
  for (const p of m.parts) {
    const { x, y } = p;
    if (p.id === "nest") items.push({ t: "nest", x, y: y - 0.42 });
    if (p.id === "star") items.push({ t: "star", x, y });
    if (p.id === "rock") items.push({ t: "rock", x, y, r: 0.45, vx: p.left ? -1.5 : 1.5 });
    if (p.id === "rain") items.push({ t: "cloud", x, y, w: 2.2, fall: "drop", from: 0.4, to: 6.5, every: 0.18 });
    if (p.id === "hail") items.push({ t: "cloud", x, y, w: 2, fall: "hail", from: 0.6, to: 6.5, every: 0.5 });
    if (p.id === "thorn") items.push({ t: "thorn", x, y, w: 1 });
    if (p.id === "crate") items.push({ t: "crate", x, y, w: 0.9, h: 0.9 });
    if (p.id === "domino") items.push({ t: "domino", x, y: y - 0.8, h: 1.6 });
    if (p.id === "wind") items.push({ t: "wind", x: 5, y, w: 13, h: 3.4, push: p.left ? -6 : 6, from: 1, to: 5.5 });
    if (p.id === "bolt") items.push({ t: "bolt", x, at: 3 + (x % 1) });
  }
  const aim = has("nest") ? "reach" : has("star") ? "collect" : "survive";
  return {
    id: "made", name: "내가 만든 퍼즐", theme: "meadow", aim, time: aim === "survive" ? 8 : 16, ink: 12, par: m.solved ? Math.round(m.solved * 100 + 1) / 100 : 6, strokes: 6, inks: ["normal", "rubber", "steel", "balloon", "ice", "glass"],
    goal: aim === "reach" ? "옥토가 둥지에 닿게 해요" : aim === "collect" ? "옥토가 별을 모두 얻게 해요" : "끝까지 옥토를 지켜요", idea: "",
    octos: [{ x: octo.x, y: octo.y, ...(goal ? { walk: goal.x < octo.x ? -1 : 1 } : {}) }], items, special: { k: "strokes", n: 1 },
  };
}
export const clampPart = (p: Part): Part => ({ ...p, x: Math.max(0.5, Math.min(W - 0.5, Math.round(p.x * 20) / 20)), y: Math.max(0.5, Math.min(p.id === "rain" || p.id === "hail" ? H - 0.9 : H - 0.6, Math.round(p.y * 20) / 20)) });
const CODE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const two = (n: number) => CODE[(n >> 6) & 63] + CODE[n & 63];
/** 한 개가 다섯 글자. 앞의 세 글자는 땅과 만든 사람의 잉크다. */
export const packMade = (m: Made) => CODE[m.ground] + two(Math.round(m.solved * 100)) + m.parts.map((p) => CODE[PARTS.findIndex((k) => k.id === p.id) * 2 + (p.left ? 1 : 0)] + two(Math.round(p.x * 20)) + two(Math.round(p.y * 20))).join("");
/** 주소에서 온 퍼즐. 하나라도 이상하면 받지 않는다. */
export function openMade(text: string): Made | null {
  if (text.length > 170 || (text.length - 3) % 5 || !/^[A-Za-z0-9_-]+$/.test(text)) return null;
  const n = (i: number) => CODE.indexOf(text[i]);
  const pair = (i: number) => (n(i) << 6) | n(i + 1);
  if (n(0) >= GROUNDS.length) return null;
  const parts: Part[] = [];
  for (let i = 3; i < text.length; i += 5) {
    const kind = PARTS[n(i) >> 1];
    const [x, y] = [pair(i + 1) / 20, pair(i + 3) / 20];
    if (!kind || x < 0.5 || x > W - 0.5 || y < 0.5 || y > H - 0.5 || parts.filter((p) => p.id === kind.id).length >= kind.most) return null;
    parts.push({ id: kind.id, x, y, ...(n(i) & 1 ? { left: true } : {}) });
  }
  return parts.some((p) => p.id === "octo") && pair(1) <= 1200 ? { ground: n(0), solved: pair(1) / 100, parts } : null;
}
