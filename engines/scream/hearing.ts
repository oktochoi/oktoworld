import { DOORS, H, ROOMS, W, at, cellOf, facility } from "./map.ts";
import { walls, type Shut } from "./nav.ts";

export type Source = "voice" | "step" | "door" | "machine" | "thrown" | "lure" | "radio" | "event" | "locker";
/** 게임 속에서 난 소리 하나. intensity는 0~100이고 난 자리에서의 크기다. */
export interface SoundEvent {
  id: number;
  x: number;
  y: number;
  intensity: number;
  duration: number;
  at: number;
  source: Source;
  /** 이 거리까지 들린다. 트인 곳에서의 어림이며 화면의 표시에 쓴다. */
  radius: number;
}
/** 게이지 100을 60dB로 본다. 감쇠를 dB로 셈한 뒤 다시 0~100으로 돌린다. */
const PER_DB = 100 / 60;
export const WALL = 17;
export const DOOR = 9;
/** 트인 곳에서 거리 d만큼 멀어졌을 때의 손실(dB). 가까이에서는 거의 줄지 않는다. */
export const spread = (d: number) => 20 * Math.log10(Math.max(1, d / 1.6));
export const radiusOf = (intensity: number, threshold = 20) => (intensity <= threshold ? 0 : 1.6 * 10 ** ((intensity - threshold) / PER_DB / 20));

/** 모형 하나. 거리만 본다. 벽 너머도 트인 곳과 같다. 견주려고 남겨 둔다. */
export const byDistance = (e: Pick<SoundEvent, "x" | "y" | "intensity">, x: number, y: number) => Math.max(0, e.intensity - spread(Math.hypot(e.x - x, e.y - y)) * PER_DB);

/** 문을 마디로 삼은 방의 그래프. 방 안은 곧게 가고 방 사이는 문을 지나간다. */
interface Portal {
  x: number;
  y: number;
  door: number;
  rooms: [number, number];
}
/** 문 없이 맞닿은 복도도 한 마디로 잇는다. */
export const PORTALS: readonly Portal[] = (() => {
  const list: Portal[] = DOORS.map((d, door) => {
    const x = d.cells.reduce((s, c) => s + c[0] + 0.5, 0) / d.cells.length;
    const y = d.cells.reduce((s, c) => s + c[1] + 0.5, 0) / d.cells.length;
    const side = d.along === "x" ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
    const rooms = side.map(([dx, dy]) => facility.room[cellOf(x + dx, y + dy)]) as [number, number];
    return { x, y, door, rooms };
  });
  const seen = new Map<string, number[]>();
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const a = facility.room[at(x, y)];
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        if (x + dx >= W || y + dy >= H) continue;
        const b = facility.room[at(x + dx, y + dy)];
        if (a < 0 || b < 0 || a === b || facility.door[at(x, y)] >= 0 || facility.door[at(x + dx, y + dy)] >= 0) continue;
        const key = `${Math.min(a, b)}-${Math.max(a, b)}-${dx}`;
        const got = seen.get(key) ?? [0, 0, 0, a, b];
        seen.set(key, [got[0] + x + dx * 0.5 + 0.5, got[1] + y + dy * 0.5 + 0.5, got[2] + 1, a, b]);
      }
    }
  for (const [sx, sy, n, a, b] of seen.values()) list.push({ x: sx / n, y: sy / n, door: -1, rooms: [a, b] });
  return list;
})();
export interface Heard {
  /** 귀에 닿은 크기 0~100. */
  level: number;
  /** 소리가 지나온 길의 길이. */
  distance: number;
  /** 마지막으로 돌아 나온 모퉁이. 방향은 여기서 오는 것처럼 들린다. */
  via: [number, number] | null;
}
const best = new Float64Array(64);
const span = new Float64Array(64);
const settled = new Uint8Array(64);
/**
 * 게임이 쓰는 모형. 소리가 열린 문과 모퉁이를 돌아가는 길과, 벽을 뚫고 곧장 가는 길을 따로 셈해 큰 쪽을 쓴다.
 * 방 그래프 위의 다익스트라이며 마디가 스물 남짓이라 배열을 훑어도 충분하다.
 */
export function hear(e: Pick<SoundEvent, "x" | "y" | "intensity">, x: number, y: number, shut: Shut): Heard {
  const flat = Math.hypot(e.x - x, e.y - y);
  const through = walls(e.x, e.y, x, y, shut);
  const direct = spread(flat) + through * WALL;
  const out: Heard = { level: 0, distance: flat, via: null };
  let loss = direct;
  if (through) {
    const [a, b] = [facility.room[cellOf(e.x, e.y)], facility.room[cellOf(x, y)]];
    const n = PORTALS.length;
    // 문을 지난 손실은 거리로 바꾸지 않고 따로 쌓는다. 비교는 둘을 더한 값으로 한다.
    for (let i = 0; i < n; i++) {
      const p = PORTALS[i];
      settled[i] = 0;
      const mine = p.rooms.includes(a);
      span[i] = mine ? Math.hypot(p.x - e.x, p.y - e.y) : Infinity;
      best[i] = mine && p.door >= 0 && shut(p.door) ? DOOR : 0;
    }
    for (;;) {
      let at = -1;
      for (let i = 0; i < n; i++) if (!settled[i] && span[i] < Infinity && (at < 0 || span[i] + best[i] * 2 < span[at] + best[at] * 2)) at = i;
      if (at < 0) break;
      settled[at] = 1;
      const p = PORTALS[at];
      if (p.rooms.includes(b)) {
        const total = span[at] + Math.hypot(p.x - x, p.y - y);
        const lost = spread(total) + best[at] + 1.5;
        if (lost < loss) {
          loss = lost;
          out.distance = total;
          out.via = [p.x, p.y];
        }
      }
      for (let i = 0; i < n; i++) {
        if (settled[i] || !PORTALS[i].rooms.some((r) => r >= 0 && p.rooms.includes(r))) continue;
        const q = PORTALS[i];
        const far = span[at] + Math.hypot(p.x - q.x, p.y - q.y);
        const lost = best[at] + (q.door >= 0 && shut(q.door) ? DOOR : 0);
        if (far + lost * 2 < span[i] + best[i] * 2) {
          span[i] = far;
          best[i] = lost;
        }
      }
    }
  }
  out.level = Math.max(0, e.intensity - loss * PER_DB);
  return out;
}
export const roomName = (cell: number) => ROOMS[facility.room[cell]]?.name ?? "벽";
