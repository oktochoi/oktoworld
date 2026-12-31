import * as THREE from "three";
import type { Plan } from "@/engines/heist/level";
import { COLUMN, LOW, PIT, STATUE, WALL } from "@/engines/heist/level";
import { ray, type Blocks } from "@/engines/heist/sight";

/** 한 칸을 몇 점으로 나눠 굽는가. */
export const DENSE = 10;
export interface Lamp {
  x: number;
  y: number;
  color: [number, number, number];
  reach: number;
  power: number;
}
/** 창으로 든 달빛. 창틀 무늬 그대로 바닥에 떨어진다. */
export interface Window {
  x: number;
  y: number;
  /** 빛이 뻗는 쪽. */
  dx: number;
  dy: number;
}
/**
 * 움직이지 않는 등불의 빛과 구석의 그늘을 층을 열 때 한 번만 셈해 그림 한 장에 담는다.
 * 경비의 눈과 같은 ray()로 가려진 곳을 가리므로 등불의 그림자도 벽과 기둥을 따라 진다.
 */
export function bake(plan: Plan, lamps: readonly Lamp[], windows: readonly Window[]) {
  const [w, h] = [plan.w * DENSE, plan.h * DENSE];
  const data = new Float32Array(w * h * 4);
  const b: Blocks = { plan, shut: new Uint8Array(plan.w * plan.h), crates: new Float64Array(0), count: 0 };
  const kind = (x: number, y: number) => (x < 0 || y < 0 || x >= plan.w || y >= plan.h ? WALL : plan.cells[y * plan.w + x]);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const [x, y] = [(i + 0.5) / DENSE, (j + 0.5) / DENSE];
      const [cx, cy] = [Math.floor(x), Math.floor(y)];
      let near = 1;
      for (let a = -1; a <= 1; a++)
        for (let c = -1; c <= 1; c++) {
          const k = kind(cx + c, cy + a);
          if (k === 0 || k === PIT) continue;
          const [mx, my] = [cx + c + 0.5, cy + a + 0.5];
          const d =
            k === WALL
              ? Math.hypot(Math.max(0, Math.abs(x - mx) - 0.5), Math.max(0, Math.abs(y - my) - 0.5))
              : Math.max(0, Math.hypot(x - mx, y - my) - (k === COLUMN || k === STATUE ? 0.36 : k === LOW ? 0.4 : 0.4));
          near = Math.min(near, 0.36 + 0.64 * Math.min(1, d / (k === WALL ? 0.5 : 0.34)));
        }
      data[(j * w + i) * 4 + 3] = near;
    }
  for (const l of lamps) {
    const r = l.reach;
    for (let j = Math.max(0, Math.floor((l.y - r) * DENSE)); j < Math.min(h, (l.y + r) * DENSE); j++)
      for (let i = Math.max(0, Math.floor((l.x - r) * DENSE)); i < Math.min(w, (l.x + r) * DENSE); i++) {
        const [x, y] = [(i + 0.5) / DENSE, (j + 0.5) / DENSE];
        const d = Math.hypot(x - l.x, y - l.y);
        if (d > r) continue;
        const k = kind(Math.floor(x), Math.floor(y));
        // 벽 속의 점은 그 벽의 겉면 색으로 쓰인다. 등불이 붙은 벽은 스스로도 밝다.
        let open = k === WALL ? 0.5 : 1;
        if (k !== WALL && d > 0.2) {
          let clear = 0;
          for (const off of [-0.12, 0, 0.12]) {
            const [ox, oy] = [l.x + (off * (y - l.y)) / d, l.y - (off * (x - l.x)) / d];
            const e = Math.hypot(x - ox, y - oy);
            clear += ray(b, ox, oy, (x - ox) / e, (y - oy) / e, e) >= e - 0.02 ? 1 : 0;
          }
          open = clear / 3;
        }
        const v = open * l.power * (1 - d / r) ** 2 * (1 / (1 + d * d * 0.35));
        for (let c = 0; c < 3; c++) data[(j * w + i) * 4 + c] += l.color[c] * v;
      }
  }
  for (const n of windows) {
    const [sx, sy] = [-n.dy, n.dx];
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const [x, y] = [(i + 0.5) / DENSE - n.x, (j + 0.5) / DENSE - n.y];
        const along = x * n.dx + y * n.dy;
        const side = x * sx + y * sy - along * 0.35;
        if (along < 0.25 || along > 2.9 || Math.abs(side) > 0.6) continue;
        if (kind(Math.floor((i + 0.5) / DENSE), Math.floor((j + 0.5) / DENSE)) === WALL) continue;
        const u = (along - 0.25) / 2.65;
        const bar = Math.min(Math.abs(Math.abs(side) - 0.001), Math.abs(side)) < 0.045 || Math.abs(u - 0.36) < 0.02 || Math.abs(u - 0.68) < 0.02 ? 0.35 : 1;
        const soft = Math.min(1, (0.6 - Math.abs(side)) / 0.16) * Math.min(1, u / 0.06) * Math.min(1, (1 - u) / 0.3);
        const v = 0.75 * bar * soft;
        const at = (j * w + i) * 4;
        data[at] += 0.52 * v;
        data[at + 1] += 0.72 * v;
        data[at + 2] += 1.15 * v;
      }
  }
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.min(4, data[i]));
  const t = new THREE.DataTexture(half, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
