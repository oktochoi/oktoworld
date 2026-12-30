import type { Random } from "../random.ts";
import { H, W } from "./rules.ts";

export interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
  /** 부술 수 있는 구조물의 체력. 없으면 부서지지 않는다. */
  hp?: number;
  max?: number;
  /** 왕복 이동. */
  move?: { dx: number; dy: number; period: number };
  /** 처음 자리. */
  bx: number;
  by: number;
}
export interface Zone {
  kind: "hazard" | "heal" | "safe" | "pull";
  x: number;
  y: number;
  r: number;
  /** 켜졌다 꺼지는 주기. 0이면 늘 켜져 있다. 주기의 앞쪽 lit 동안 켜지고, 켜지기 1초 전부터 미리 보인다. */
  period: number;
  lit: number;
  phase: number;
}
export interface Arena {
  id: number;
  blocks: Block[];
  zones: Zone[];
  /** 가운데에서 도는 에너지 장벽. */
  barrier: { x: number; y: number; length: number; spin: number; angle: number } | null;
}
export const ARENAS = [
  { name: "훈련실", en: "TRAINING CHAMBER", from: 1, tint: "#2B8FB8" },
  { name: "원자로", en: "REACTOR CORE", from: 5, tint: "#FF7A45" },
  { name: "네온 공장", en: "NEON FACTORY", from: 10, tint: "#3BC98B" },
  { name: "중력장", en: "GRAVITY FIELD", from: 15, tint: "#8B63E8" },
  { name: "부서진 연구소", en: "BROKEN LABORATORY", from: 20, tint: "#C9A13B" },
  { name: "마지막 모의 실험", en: "FINAL SIMULATION", from: 30, tint: "#D9DEFF" },
] as const;
export const arenaOf = (stage: number) => ARENAS.reduce((best, a, i) => (stage >= a.from ? i : best), 0);

const block = (x: number, y: number, w: number, h: number, more: Partial<Block> = {}): Block => ({ x, y, w, h, bx: x, by: y, ...more, max: more.hp });
const zone = (kind: Zone["kind"], x: number, y: number, r: number, period = 0, lit = 1, phase = 0): Zone => ({ kind, x, y, r, period, lit, phase });

export function buildArena(stage: number, random: Random): Arena {
  const id = arenaOf(stage);
  const out: Arena = { id, blocks: [], zones: [], barrier: null };
  const n = stage - ARENAS[id].from;
  if (id === 0) {
    // 첫 판은 비워 두고, 기둥은 두 번째 판부터 세운다.
    if (n === 1 || n === 3) for (const [x, y] of [[330, 230], [950, 230], [330, 570], [950, 570]]) out.blocks.push(block(x - 32, y - 32, 64, 64));
    if (n === 2) out.blocks.push(block(250, 375, 170, 40), block(860, 375, 170, 40));
  } else if (id === 1) {
    out.barrier = { x: W / 2, y: H / 2, length: 150 + n * 12, spin: random() < 0.5 ? 0.5 : -0.5, angle: random() * 6.28 };
    out.blocks.push(block(W / 2 - 34, H / 2 - 34, 68, 68));
    out.zones.push(zone("heal", 130, 130, 52, 16, 0.4), zone("heal", W - 130, H - 130, 52, 16, 0.4, 0.5));
    if (n > 1) out.zones.push(zone("hazard", 210, H - 170, 92, 7, 0.4), zone("hazard", W - 210, 170, 92, 7, 0.4, 0.5));
  } else if (id === 2) {
    out.blocks.push(block(300, 200, 130, 44, { move: { dx: 0, dy: 340, period: 9 } }), block(850, 540, 130, 44, { move: { dx: 0, dy: -340, period: 9 } }));
    for (const [x, y] of [[600, 150], [600, 594], [130, 372], [1094, 372]]) out.blocks.push(block(x, y, 56, 56, { hp: 90 + stage * 6 }));
    if (n > 1) out.zones.push(zone("hazard", W / 2, H / 2, 110, 8, 0.4));
  } else if (id === 3) {
    out.zones.push(zone("pull", 340, 280, 170), zone("pull", W - 340, H - 280, 170));
    out.zones.push(zone("heal", W / 2, 110, 50, 18, 0.35));
    if (n > 1) out.blocks.push(block(W / 2 - 24, H / 2 - 100, 48, 200));
  } else if (id === 4) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283 + random() * 0.5;
      out.blocks.push(block(W / 2 + Math.cos(a) * 400 - 34, H / 2 + Math.sin(a) * 240 - 34, 68, 68, i % 2 ? { hp: 140 + stage * 6 } : {}));
    }
    out.zones.push(zone("hazard", 230, 400, 96, 7, 0.45), zone("hazard", W - 230, 400, 96, 7, 0.45, 0.5), zone("safe", W / 2, H - 110, 62, 20, 0.3));
  } else {
    // 마지막 전장은 고비마다 다시 짜인다.
    const pattern = random.int(3);
    if (pattern === 0) for (const x of [280, 480, 800, 1000]) out.blocks.push(block(x - 20, random() < 0.5 ? 150 : 450, 40, 200));
    else if (pattern === 1) for (let i = 0; i < 4; i++) out.blocks.push(block(260 + i * 210, i % 2 ? 200 : 520, 120, 40, { move: { dx: i % 2 ? 90 : -90, dy: 0, period: 6 } }));
    else out.barrier = { x: W / 2, y: H / 2, length: 230, spin: 0.42, angle: random() * 6.28 };
    out.zones.push(zone("hazard", 200 + random() * 200, 200 + random() * 400, 100, 6, 0.45), zone("hazard", W - 200 - random() * 200, 200 + random() * 400, 100, 6, 0.45, 0.5));
    out.zones.push(zone("safe", W / 2, random() < 0.5 ? 110 : H - 110, 62, 18, 0.3), zone("heal", random() < 0.5 ? 120 : W - 120, H / 2, 50, 20, 0.3, 0.4));
  }
  return out;
}

/** 지금 켜져 있으면 1, 켜지기 전 1초 동안은 0~1 사이, 꺼져 있으면 0. */
export function glow(zone: Zone, time: number) {
  if (!zone.period) return 1;
  const at = (time / zone.period + zone.phase) % 1;
  // 주기는 꺼진 채로 시작한다. 판이 시작되자마자 바닥이 달아오르지 않는다.
  if (at >= 1 - zone.lit) return 1;
  const left = (1 - zone.lit - at) * zone.period;
  return left < 1 ? (1 - left) * 0.9 : 0;
}
export function moveBlocks(arena: Arena, time: number) {
  for (const b of arena.blocks) {
    if (!b.move) continue;
    const s = 0.5 - 0.5 * Math.cos((time / b.move.period) * 2 * Math.PI);
    b.x = b.bx + b.move.dx * s;
    b.y = b.by + b.move.dy * s;
  }
}
/** 원이 네모와 겹치면 바깥으로 밀어낼 거리를 out에 적는다. */
export function push(x: number, y: number, r: number, b: Block, out: [number, number]) {
  const nx = Math.max(b.x, Math.min(b.x + b.w, x));
  const ny = Math.max(b.y, Math.min(b.y + b.h, y));
  const dx = x - nx;
  const dy = y - ny;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return false;
  if (d2 > 1e-6) {
    const d = Math.sqrt(d2);
    out[0] = (dx / d) * (r - d);
    out[1] = (dy / d) * (r - d);
    return true;
  }
  // 가운데가 네모 안에 들어왔으면 가장 가까운 변으로 내보낸다.
  const left = x - b.x + r;
  const right = b.x + b.w - x + r;
  const up = y - b.y + r;
  const down = b.y + b.h - y + r;
  const least = Math.min(left, right, up, down);
  out[0] = least === left ? -left : least === right ? right : 0;
  out[1] = out[0] ? 0 : least === up ? -up : down;
  return true;
}
/** 두 점 사이가 구조물에 가리는가. */
export function blocked(blocks: readonly Block[], x0: number, y0: number, x1: number, y1: number) {
  for (const b of blocks) if (clip(b, x0, y0, x1, y1) < 1) return true;
  return false;
}
/** 선분이 네모에 처음 닿는 자리(0~1). 닿지 않으면 1. */
export function clip(b: Block, x0: number, y0: number, x1: number, y1: number) {
  let near = 0;
  let far = 1;
  for (const [p, d, low, high] of [[x0, x1 - x0, b.x, b.x + b.w], [y0, y1 - y0, b.y, b.y + b.h]] as const) {
    if (Math.abs(d) < 1e-9) {
      if (p < low || p > high) return 1;
      continue;
    }
    const a = (low - p) / d;
    const c = (high - p) / d;
    near = Math.max(near, Math.min(a, c));
    far = Math.min(far, Math.max(a, c));
  }
  return near < far ? near : 1;
}
/** 점과 선분 사이의 거리. */
export function toLine(px: number, py: number, x0: number, y0: number, x1: number, y1: number) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - x0 - dx * t, py - y0 - dy * t);
}
