import * as THREE from "three";
import { createRandom } from "@/engines/random";
import { DOORS, H, PROPS, ROOMS, W, at, cellOf, facility, roomAt } from "@/engines/scream/map";
import { walls } from "@/engines/scream/nav";
import { Kit, build, type Bake, type Surface } from "./kit";
import { PAINT, buildProp } from "./props";
import type { SignId } from "./textures";

/** 벽에 붙이는 것. 벽 면의 가운데 자리와 바라보는 쪽(0 남, 1 서, 2 북, 3 동). */
type Side = 0 | 1 | 2 | 3;
const turn = (s: Side) => (s * Math.PI) / 2;
export const DOOR_TALL = 2.12;

// ── 불빛. 굽는 빛이라 많아도 그릴 때 값이 들지 않는다.
interface Glow {
  x: number;
  y: number;
  z: number;
  color: THREE.Color;
  power: number;
  range: number;
}
const glow = (x: number, y: number, z: number, color: string, power: number, range: number): Glow => ({ x, y, z, color: new THREE.Color(color), power, range });
/** 비상등. 벽에 붙은 자리. */
const RED: readonly [number, number, Side][] = [
  [12, 7.4, 3], [14, 12.6, 1], [12, 17.4, 3], [14, 22.6, 1], [23, 11.4, 3], [25, 15.8, 1], [23, 18.4, 3], [25, 24, 1], [20.6, 8, 0], [16.4, 19, 0], [20.2, 21, 2],
  [2, 3.6, 3], [6.4, 28, 2], [22, 15.4, 1], [19.6, 22, 0], [26, 4.4, 3], [38, 8.4, 1], [26, 24.6, 3], [38, 25.4, 1], [15.7, 4, 0], [5, 13.4, 3], [32, 14, 1],
];
const WARM = "#ff3a24";
/** 형광등. 몇은 죽었고 몇은 껌벅인다. */
export const TUBES: readonly { x: number; y: number; long: "x" | "y"; dead?: boolean; weak?: boolean }[] = [
  ...[5.5, 9.5, 13.5, 17.5, 21.5].flatMap((y, i) => [{ x: 13, y, long: "y" as const, dead: i === 2 }, { x: 24, y: y + 0.8, long: "y" as const, dead: i === 1, weak: i === 3 }]),
  { x: 16.5, y: 9, long: "x" }, { x: 21, y: 9, long: "x", weak: true }, { x: 16.5, y: 20, long: "x", weak: true }, { x: 20.8, y: 20, long: "x" },
  { x: 4.6, y: 5.5, long: "y" }, { x: 8.4, y: 5.5, long: "y", weak: true }, { x: 4, y: 24, long: "y", weak: true }, { x: 6.7, y: 24, long: "y" }, { x: 9.6, y: 23.5, long: "y", dead: true },
  { x: 17, y: 14.5, long: "y" }, { x: 20, y: 14.5, long: "y", dead: true }, { x: 17, y: 24, long: "x" }, { x: 20.3, y: 24.4, long: "x", weak: true },
  { x: 29, y: 4.4, long: "x" }, { x: 34, y: 4.4, long: "x" }, { x: 29.4, y: 8.8, long: "x", weak: true }, { x: 34, y: 8.8, long: "x" },
  { x: 28.6, y: 21, long: "x" }, { x: 34.6, y: 21.6, long: "x" }, { x: 29, y: 26, long: "x", dead: true }, { x: 34, y: 26, long: "x" }, { x: 18.5, y: 5.4, long: "x" }, { x: 18.5, y: 2, long: "x" }, { x: 6, y: 14.5, long: "y", weak: true }, { x: 31, y: 15, long: "y" },
];
const wallAt = (x: number, y: number) => x < 0 || y < 0 || x >= W || y >= H || !!facility.wall[at(Math.floor(x), Math.floor(y))];

export function lightLists() {
  const night: Glow[] = RED.map(([x, y, s]) => glow(x + [0, -0.22, 0, 0.22][s], 2.14, y + [0.22, 0, -0.22, 0][s], WARM, 1.15, 8.5));
  night.push(glow(5, 1.15, 3.3, "#55e6b4", 0.75, 5), glow(36.45, 1.1, 3.85, "#38c9a4", 0.9, 5.5), glow(36.45, 1.1, 7.05, "#38c9a4", 0.9, 5.5), glow(33.2, 1.8, 2.7, "#8fdac4", 0.5, 4), glow(18.5, 2.42, 7.0, "#3fe08c", 0.5, 4), glow(18.5, 2.42, 8.2, "#3fe08c", 0.55, 4.5), glow(30.2, 1.1, 24.3, "#ff3b2d", 0.3, 3));
  const day: Glow[] = TUBES.filter((t) => !t.dead).map((t) => glow(t.x, (roomAt(t.x, t.y)?.tall ?? 2.7) - 0.22, t.y, t.weak ? "#b9d6b4" : "#cfe6dc", t.weak ? 1.05 : 2.1, 11));
  return { night, day };
}
/** 꼭짓점에 빛을 굽는다. 벽 너머의 빛은 닿지 않고, 구석과 가구 밑은 어둡다. */
export function createBake(): Bake {
  const { night, day } = lightLists();
  const shut = (door: number) => !DOORS[door].open;
  const around = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.cos((i * Math.PI) / 4) * 0.42, Math.sin((i * Math.PI) / 4) * 0.42]);
  return (x, y, z, nx, ny, nz, out) => {
    const [px, pz] = [x + nx * 0.09, z + nz * 0.09];
    let ao = 1;
    let blocked = 0;
    for (const [ax, az] of around) if (wallAt(px + ax, pz + az)) blocked++;
    // 평평한 벽 앞은 셋쯤 막힌다. 그보다 많으면 구석이다.
    ao -= Math.max(0, blocked - (Math.abs(ny) > 0.5 ? 0 : 3)) * 0.075;
    const tall = roomAt(px, pz)?.tall ?? 2.7;
    if (Math.abs(ny) < 0.5) ao *= 0.62 + 0.38 * Math.min(1, y / 0.4) - 0.24 * Math.max(0, 1 - (tall - y) / 0.35);
    if (y < 0.3 && ny > 0.4) {
      let near = 9;
      for (const p of PROPS) near = Math.min(near, Math.hypot(Math.max(p.x - x, 0, x - p.x - p.w), Math.max(p.y - z, 0, z - p.y - p.h)));
      ao *= 0.34 + 0.66 * Math.min(1, near / 0.45);
    }
    const gather = (list: readonly Glow[], k: number, r: number, g: number, b: number) => {
      out[k] = r;
      out[k + 1] = g;
      out[k + 2] = b;
      for (const l of list) {
        const [dx, dy, dz] = [l.x - x, l.y - y, l.z - z];
        const d = Math.hypot(dx, dy, dz);
        if (d > l.range) continue;
        const face = (dx * nx + dy * ny + dz * nz) / Math.max(d, 0.05);
        const lit = Math.max(0, face * 0.82 + 0.18);
        if (lit <= 0 || walls(l.x, l.z, px, pz, shut)) continue;
        const fall = (l.power * lit * (1 - d / l.range) ** 2) / (0.25 + d * d * 0.42);
        out[k] += l.color.r * fall;
        out[k + 1] += l.color.g * fall;
        out[k + 2] += l.color.b * fall;
      }
      for (let i = 0; i < 3; i++) out[k + i] *= Math.max(0.12, ao);
    };
    gather(night, 0, 0.011, 0.0155, 0.018);
    gather(day, 3, 0.024, 0.031, 0.031);
  };
}

const leaf = (k: Kit, id: string, wide: number) => {
  const tall = DOOR_TALL - 0.03;
  if (id === "gate" || id === "lift") {
    const lift = id === "lift";
    for (const s of [-1, 1]) {
      k.at((s * wide) / 4, 0, 0, 0, () => {
        const w = wide / 2 - 0.01;
        k.box("metal", lift ? "#a7aca6" : PAINT.steel, 0, 0.01, 0, w, tall, 0.09, 0.012);
        if (lift) for (const f of [-1, 1]) for (let i = 0; i < 3; i++) k.box("metal", "#8e938e", (i - 1) * w * 0.3, 0.1, f * 0.047, 0.03, tall - 0.2, 0.012, 0.004);
        else
          for (const f of [-1, 1]) {
            for (const y of [0.12, 0.78, 1.46]) k.box("metal", PAINT.dark, 0, y, f * 0.05, w - 0.12, 0.5, 0.03, 0.02);
            for (let i = 0; i < 6; i++) k.tilt(-w / 2 + 0.16 + i * (w / 6), 1.36, f * 0.056, 0, 0, 0.7, () => k.box("metal", i % 2 ? PAINT.yellow : PAINT.rubber, 0, -0.06, 0, 0.09, 0.15, 0.012, 0.002));
            for (const y of [0.3, 1.7]) for (const x of [-1, 1]) k.cyl("metal", PAINT.steel, x * (w / 2 - 0.04), y, f * 0.05, 0.02, 0.02, { axis: "z", seg: 6 });
          }
      });
    }
    return;
  }
  // 경첩이 0, 문짝은 +x로 뻗는다.
  const w = wide - 0.05;
  const color = { office: PAINT.green, office2: PAINT.green, lab: PAINT.cream, lab2: PAINT.cream, generator: PAINT.yellow, generator2: PAINT.yellow, cooling: PAINT.blue }[id] ?? PAINT.steel;
  k.box("metal", color, w / 2, 0.01, 0, w, 1.18, 0.055, 0.008);
  k.box("metal", color, w / 2, 1.78, 0, w, tall - 1.78, 0.055, 0.008);
  k.box("metal", color, 0.14, 1.17, 0, 0.28, 0.63, 0.055, 0.008);
  k.box("metal", color, w - 0.14, 1.17, 0, 0.28, 0.63, 0.055, 0.008);
  k.box("glass", "#8fb3a8", w / 2, 1.18, 0, w - 0.52, 0.61, 0.012);
  for (let i = 1; i < 4; i++) k.tube("metal", PAINT.dark, [[0.28 + (i * (w - 0.56)) / 4, 1.18, 0], [0.28 + (i * (w - 0.56)) / 4, 1.79, 0]], 0.006, 5, false);
  for (const f of [-1, 1]) {
    k.box("metal", PAINT.steel, w / 2, 0.05, f * 0.03, w - 0.1, 0.24, 0.008, 0.003);
    k.box("metal", PAINT.dark, w / 2, 0.5, f * 0.03, w - 0.22, 0.5, 0.012, 0.01);
    k.box("metal", PAINT.steel, w - 0.1, 0.94, f * 0.034, 0.05, 0.19, 0.014, 0.006);
    k.tube("metal", PAINT.steel, [[w - 0.1, 1.06, f * 0.04], [w - 0.1, 1.06, f * 0.085], [w - 0.23, 1.06, f * 0.085]], 0.012, 6);
  }
};

export interface Materials {
  get(surface: Surface): THREE.Material;
}
export function buildFacilityMeshes(materials: Materials, small: boolean) {
  const bake = createBake();
  const kits = ROOMS.map(() => new Kit());
  const random = createRandom(20);
  const roomIndex = (x: number, y: number) => facility.room[cellOf(x, y)];
  const kit = (x: number, y: number) => kits[Math.max(0, roomIndex(x, y))];
  /** 벽에서 조금 안쪽의 방을 찾는다. */
  const inside = (x: number, y: number, s: Side) => kit(x + [0, -0.3, 0, 0.3][s], y + [0.3, 0, -0.3, 0][s]);
  const hang = (x: number, y: number, s: Side, make: (k: Kit) => void) => {
    const k = inside(x, y, s);
    k.at(x, 0, y, turn(s), () => make(k));
  };
  const step = small ? 2 : 3;
  const tallOf = (x: number, y: number) => (facility.door[at(x, y)] >= 0 ? DOOR_TALL : ROOMS[facility.room[at(x, y)]].tall);

  // 벽, 바닥, 천장
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (facility.wall[at(x, y)]) continue;
      const k = kits[facility.room[at(x, y)]];
      const tall = tallOf(x, y);
      k.sheet("floor", [x, 0, y + 1], [1, 0, 0], [0, 0, -1], step, step, (a, _b, c) => [a / 4, -c / 4]);
      k.sheet("ceiling", [x, tall, y], [1, 0, 0], [0, 0, 1], 2, 2, (a, _b, c) => [a / 3, c / 3]);
      const sides: [number, number, [number, number], [number, number]][] = [[0, -1, [x, y], [1, 0]], [0, 1, [x + 1, y + 1], [-1, 0]], [-1, 0, [x, y + 1], [0, -1]], [1, 0, [x + 1, y], [0, 1]]];
      for (const [dx, dy, o, a] of sides) {
        const solid = wallAt(x + dx + 0.5, y + dy + 0.5);
        const from = solid ? 0 : tallOf(x + dx, y + dy);
        if (from >= tall) continue;
        const flip = dx + dy > 0 ? -1 : 1;
        k.sheet("wall", [o[0], from, o[1]], [a[0], 0, a[1]], [0, tall - from, 0], 2, Math.max(1, Math.ceil((tall - from) / 0.42)), (p, q, r) => [((dx ? -r : p) * flip) / 4 + (dx ? 0.37 : 0), q / 3.4]);
        // 걸레받이
        if (solid && facility.door[at(x, y)] < 0) k.at(o[0] + a[0] / 2, 0, o[1] + a[1] / 2, dy === -1 ? 0 : dy === 1 ? Math.PI : dx === -1 ? -Math.PI / 2 : Math.PI / 2, () => k.box("metal", "#333b39", 0, 0, 0.012, 1, 0.11, 0.025, 0.006));
      }
    }
  PROPS.forEach((p, i) => {
    if (!p.loose) buildProp(kit(p.x + p.w / 2, p.y + p.h / 2), p, i + 1);
  });

  // 문틀과 문 위의 표지
  DOORS.forEach((d) => {
    const n = d.cells.length;
    const [x, y] = [d.cells[0][0] + (d.along === "x" ? n / 2 : 0.5), d.cells[0][1] + 0.5];
    for (const f of [0, 1]) {
      const s = (d.along === "x" ? (f ? 0 : 2) : f ? 3 : 1) as Side;
      const [wx, wy] = [x + [0, -0.5, 0, 0.5][s], y + [0.5, 0, -0.5, 0][s]];
      if (roomIndex(wx + [0, -0.2, 0, 0.2][s], wy + [0.2, 0, -0.2, 0][s]) < 0) continue;
      hang(wx, wy, s, (k) => {
        for (const q of [-1, 1]) k.box("metal", "#4a5552", q * (n / 2 + 0.05), 0, 0.02, 0.11, DOOR_TALL + 0.1, 0.07, 0.012);
        k.box("metal", "#4a5552", 0, DOOR_TALL, 0.02, n + 0.2, 0.1, 0.07, 0.012);
      });
    }
  });
  const plate = (id: SignId, x: number, y: number, s: Side, up = 1.72, w = 0.62) =>
    hang(x, y, s, (k) => {
      const [h, big] = { quiet: [0.74, 0.56], poster: [0.8, 0.6], map: [0.62, 0.86], danger: [0.34, 0.55] }[id as string] ?? [w * 0.375, w];
      k.box("metal", PAINT.dark, 0, up - h / 2 - 0.015, 0.012, big + 0.03, h + 0.03, 0.02, 0.006);
      k.sign(id, 0, up, 0.024, big, h);
    });
  plate("office", 12, 4.2, 3);
  plate("storage", 12, 21.2, 3);
  plate("lab", 25, 7.3, 1);
  plate("generator", 25, 21.2, 1);
  plate("lockers", 17.1, 10, 2);
  plate("lockers", 18.5, 19, 0);
  plate("cooling", 19.5, 21, 2);
  hang(18.5, 8, 0, (k) => {
    k.box("metal", PAINT.dark, 0, 2.27, 0.05, 0.86, 0.26, 0.09, 0.02);
    k.sign("exit", 0, 2.4, 0.098, 0.8, 0.2, { surface: "screen", color: "#c6ffe0" });
  });
  plate("toLab", 23, 7.2, 3, 1.95, 0.8);
  plate("toGen", 23, 20.6, 3, 1.95, 0.8);
  plate("toExit", 15.4, 8, 0, 1.95, 0.7);
  plate("quiet", 12, 9.4, 3);
  plate("quiet", 25, 12.6, 1);
  plate("quiet", 38, 5.4, 1);
  plate("poster", 14, 15.4, 1);
  plate("poster", 8.6, 20, 0);
  plate("map", 14, 6, 1);
  plate("map", 2, 4.4, 3);
  plate("danger", 25, 20.4, 1, 1.5);
  hang(8, 2, 0, (k) => k.at(-0.3, 1.95, 0, 0, () => {
    k.cyl("metal", PAINT.dark, 0, 0, 0.03, 0.19, 0.05, { axis: "z", seg: 24 });
    k.sign("clock", 0, 0, 0.058, 0.33, 0.33);
  }));
  // 바닥의 큰 글자
  kit(13, 11).sign("floor", 13, 0.006, 10.6, 1.5, 0.9, { flat: true });
  kit(24, 13).sign("floor", 24, 0.006, 13, 1.5, 0.9, { flat: true });

  // 비상등
  for (const [x, y, s] of RED)
    hang(x, y, s, (k) => {
      k.box("metal", PAINT.dark, 0, 2.02, 0.03, 0.17, 0.24, 0.06, 0.02);
      k.ball("red", "#ffffff", 0, 2.14, 0.09, 0.062, 1.25, 12);
      for (const a of [0, Math.PI / 2]) k.at(0, 2.14, 0.09, a, () => k.ring("metal", PAINT.dark, 0, 0, 0, 0.088, 0.007, "z", Math.PI * 2, 14));
      k.ring("metal", PAINT.dark, 0, 2.14, 0.09, 0.088, 0.007);
      k.tube("metal", PAINT.rubber, [[0, 2.26, 0.03], [0.02, 2.5, 0.02], [0, 2.69, 0.02]], 0.011, 5);
    });
  // 형광등. 하나는 한쪽이 떨어져 매달렸다.
  for (const t of TUBES) {
    const tall = roomAt(t.x, t.y)!.tall;
    const k = kit(t.x, t.y);
    k.tilt(t.x, tall, t.y, 0, t.long === "x" ? 0 : Math.PI / 2, t.dead ? -0.2 : 0, () => {
      const drop = t.dead ? 0.24 : 0;
      k.box("metal", "#7b8480", 0, -0.09 - drop, 0, 1.26, 0.05, 0.2, 0.01);
      for (const q of [-1, 1]) {
        k.cyl(t.dead ? "metal" : "tube", t.weak ? "#a9c49e" : "#e8fff4", 0, -0.115 - drop, q * 0.055, 0.017, 1.14, { axis: "x", seg: 8 });
        k.tube("metal", PAINT.dark, [[q * 0.5, 0.2, 0], [q * 0.5, -0.06 - drop, 0]], 0.007, 5, false);
      }
    });
  }

  // 복도의 관과 전선 통로, 들보
  const run = (pts: [number, number, number][], r: number, color: string, flat = false) => kit(pts[0][0], pts[0][2]).tube("metal", color, pts, r, 10, flat);
  for (const [x0, side] of [[12, 1], [25, -1]] as const) {
    const lane = (i: number) => x0 + side * (0.13 + i * 0.15);
    run([[lane(0), 2.52, 4.05], [lane(0), 2.52, 24.95]], 0.055, PAINT.rust);
    run([[lane(1), 2.5, 4.05], [lane(1), 2.5, 12], [lane(1), 2.5, 24.95]], 0.075, PAINT.white);
    run([[lane(2) + side * 0.02, 2.56, 4.05], [lane(2) + side * 0.02, 2.56, 24.95]], 0.035, PAINT.red);
    for (let y = 5; y < 25; y += 2.5) {
      const k = kit(x0 + side * 0.5, y);
      k.box("metal", PAINT.dark, x0 + side * 0.26, 2.4, y, 0.5, 0.03, 0.05, 0.006);
      k.ring("metal", PAINT.steel, lane(1), 2.5, y + 0.7, 0.078, 0.014, "z");
    }
    // 맞은편의 전선 통로.
    const tray = x0 + side * 1.78;
    const k = kit(x0 + side, 5);
    k.box("metal", PAINT.steel, tray, 2.44, 14.5, 0.24, 0.015, 20.8, 0.003);
    for (const q of [-1, 1]) k.box("metal", PAINT.steel, tray + q * 0.12, 2.44, 14.5, 0.012, 0.08, 20.8, 0.003);
    for (let i = 0; i < 4; i++) {
      const pts: [number, number, number][] = [];
      for (let y = 4.2; y < 25; y += 1.6) pts.push([tray - 0.08 + i * 0.05 + (random() - 0.5) * 0.03, 2.475 + random() * 0.02, y]);
      k.tube("metal", [PAINT.rubber, "#4a2f2a", PAINT.rubber, "#2d3f4a"][i], pts, 0.014, 5);
    }
    // 늘어진 전선.
    for (const y of [9.4, 16.2, 21]) k.tube("metal", PAINT.rubber, [[tray, 2.45, y], [tray - side * 0.2, 2.05, y + 0.25], [tray - side * 0.1, 1.86 + random() * 0.2, y + 0.4], [tray - side * 0.02, 2.44, y + 0.9]], 0.011, 5);
    for (const y of [7.7, 11.2, 14.6, 17.9, 24.2]) {
      const b = kit(x0 + side, y);
      b.box("wall", "#b9beb8", x0 + side, 2.6, y, 2, 0.12, 0.26, 0.015);
      for (const wx of [x0, x0 + side * 2]) if (wallAt(wx + (wx === x0 ? -side : side) * 0.5, y)) b.box("wall", "#c4c9c2", wx + (wx === x0 ? side : -side) * 0.05, 0, y, 0.12, 2.7, 0.3, 0.02);
    }
  }
  for (const y of [8, 19]) {
    // 가로 복도의 큰 환기관.
    const k = kit(18, y + 1);
    k.box("metal", PAINT.steel, 18.5, 2.28, y + 0.36, 8.9, 0.34, 0.46, 0.012);
    for (let x = 14.8; x < 23; x += 1.45) k.box("metal", PAINT.dark, x, 2.26, y + 0.36, 0.05, 0.38, 0.5, 0.006);
    for (const x of [16.1, 20.4]) k.tilt(x, 2.27, y + 0.36, Math.PI / 2, 0, 0, () => {
      k.box("metal", PAINT.dark, 0, -0.14, 0, 0.42, 0.28, 0.02, 0.006);
      for (let i = 0; i < 5; i++) k.box("metal", PAINT.steel, 0, -0.12 + i * 0.05, 0.014, 0.36, 0.016, 0.02, 0.004);
    });
    k.tube("metal", PAINT.rust, [[14.05, 2.46, y + 1.82], [23, 2.46, y + 1.82]], 0.05, 9, false);
    k.tube("metal", PAINT.white, [[14.05, 2.58, y + 1.7], [23, 2.58, y + 1.7]], 0.035, 8, false);
  }
  // 배관 통로는 관으로 가득하다.
  for (const [x, y0, y1] of [[5, 10.05, 18.95], [30, 12.05, 17.95]] as const)
    for (const [dx, y, r, c] of [[0.12, 1.84, 0.09, PAINT.rust], [0.1, 1.6, 0.06, PAINT.white], [0.08, 1.42, 0.045, PAINT.red], [0.12, 0.34, 0.1, PAINT.steel], [1.9, 1.86, 0.08, PAINT.blue], [1.92, 1.66, 0.05, PAINT.copper], [1.9, 0.3, 0.075, PAINT.rust]] as const) {
      run([[x + dx, y, y0], [x + dx, y, y1]], r, c);
      for (let q = y0 + 0.9; q < y1; q += 1.9) kit(x + 1, q).ring("metal", PAINT.dark, x + dx, y, q, r + 0.008, 0.014, "z", Math.PI * 2, 14);
    }
  for (const [x, y] of [[5.2, 12.2], [5.2, 16.4], [31.75, 14.4]] as const) {
    const k = kit(x, y);
    k.ring("metal", PAINT.red, x + (x < 10 ? 0.16 : -0.16), 1.6, y, 0.13, 0.016, "x");
    k.tube("metal", PAINT.red, [[x - 0.1, 1.6, y], [x + (x < 10 ? 0.18 : -0.2), 1.6, y]], 0.014, 6, false);
  }
  // 방마다 관 하나씩, 환기구, 벽의 상자.
  for (const [x, y, s] of [[9.8, 2, 0], [2, 8, 3], [10, 28, 2], [22, 12.4, 1], [15, 23.6, 3], [38, 2.8, 1], [26, 10, 3], [28, 28, 2], [38, 22, 1], [20.8, 7, 2]] as [number, number, Side][])
    hang(x, y, s, (k) => {
      k.box("metal", PAINT.dark, 0, 2.02, 0.012, 0.62, 0.36, 0.03, 0.008);
      for (let i = 0; i < 6; i++) k.tilt(0, 2.07 + i * 0.05, 0.034, 0.55, 0, 0, () => k.box("metal", PAINT.steel, 0, 0, 0, 0.54, 0.034, 0.006, 0.002));
    });
  for (const [x, y, s] of [[14, 18.4, 1], [23, 14.4, 3], [2, 6, 3], [15, 17, 3], [26, 22, 3], [32, 13, 1]] as [number, number, Side][])
    hang(x, y, s, (k) => {
      k.box("metal", PAINT.steel, 0, 1.18, 0.07, 0.36, 0.48, 0.13, 0.015);
      k.box("metal", PAINT.dark, 0.13, 1.4, 0.142, 0.03, 0.06, 0.02, 0.004);
      k.tube("metal", PAINT.steel, [[-0.08, 1.66, 0.05], [-0.08, 2.4, 0.05]], 0.016, 6, false);
      k.tube("metal", PAINT.steel, [[0.06, 1.66, 0.05], [0.06, 2.6, 0.05]], 0.016, 6, false);
    });
  for (const [k0, y] of [[kit(6, 5), 2.1], [kit(6, 24), 20.1], [kit(18, 14), 11.1]] as const) k0.tube("metal", PAINT.rust, [[k0 === kits[2] ? 15.06 : 2.05, 2.5, y + 0.02], [k0 === kits[2] ? 21.9 : 10.9, 2.5, y + 0.02]], 0.05, 9, false);

  // 승강기 안과 부르는 단추
  const cab = kit(18.5, 2);
  for (const q of [-1, 1]) {
    cab.box("metal", "#9aa19b", 18.5 + q * 1.47, 0, 2, 0.05, 2.5, 1.96, 0.01);
    cab.tube("metal", PAINT.steel, [[18.5 + q * 1.4, 0.94, 1.1], [18.5 + q * 1.4, 0.94, 2.9]], 0.02, 7, false);
  }
  cab.box("metal", "#9aa19b", 18.5, 0, 1.03, 2.96, 2.5, 0.05, 0.01);
  for (const x of [-1, 0, 1]) cab.box("metal", "#7f8781", 18.5 + x * 0.96, 0.12, 1.07, 0.9, 2.1, 0.03, 0.012);
  cab.box("metal", PAINT.dark, 18.5, 0.012, 2, 2.92, 0.01, 1.96, 0.003);
  hang(20.6, 4, 0, (k) => {
    k.box("metal", PAINT.steel, 0, 0.98, 0.02, 0.17, 0.34, 0.04, 0.01);
    k.cyl("lamp", "#ffb640", 0, 1.2, 0.045, 0.028, 0.02, { axis: "z", seg: 14 });
    k.cyl("metal", PAINT.dark, 0, 1.08, 0.045, 0.028, 0.02, { axis: "z", seg: 14 });
  });
  hang(18.5, 4, 0, (k) => {
    k.box("metal", PAINT.dark, 0, 2.3, 0.04, 0.62, 0.22, 0.07, 0.02);
    k.sign("floor", 0, 2.41, 0.078, 0.2, 0.13, { surface: "screen", color: "#ff7a3a" });
  });
  // 카드 읽는 기계
  for (const [x, y, s] of [[25, 5, 1], [25, 23.8, 1], [20.35, 8, 0]] as [number, number, Side][])
    hang(x, y, s, (k) => {
      k.box("metal", PAINT.dark, 0, 1.08, 0.025, 0.13, 0.24, 0.05, 0.012);
      k.box("lamp", "#ff5340", 0, 1.27, 0.052, 0.07, 0.014, 0.006, 0.002);
      k.sign("keys", 0, 1.15, 0.052, 0.09, 0.09);
    });

  // 바닥에 흩어진 것. 종이, 돌 부스러기, 전선.
  for (let i = 0; i < 130; i++) {
    const [x, y] = [1 + random() * 37, 1 + random() * 26];
    if (wallAt(x, y) || facility.door[cellOf(x, y)] >= 0 || roomAt(x, y)?.id === "lift" || PROPS.some((p) => x > p.x - 0.2 && x < p.x + p.w + 0.2 && y > p.y - 0.2 && y < p.y + p.h + 0.2)) continue;
    const k = kit(x, y);
    if (random() < 0.38) k.sign(random() < 0.5 ? "paper" : "paper2", x, 0.008 + random() * 0.004, y, 0.21, 0.29, { flat: true, roll: random() * 6, color: "#b8b4a6" });
    else for (let j = 0; j < 4; j++) k.tilt(x + (random() - 0.5) * 0.7, 0.012, y + (random() - 0.5) * 0.7, random() * 3, random() * 3, random(), () => {
      const s = 0.015 + random() ** 3 * 0.09;
      k.box("ceiling", "#cfcfc8", 0, -s / 3, 0, s, s * 0.7, s * 0.8, s * 0.15);
    });
  }

  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const mesh = (k: Kit, light: Bake = bake) => {
    const out = new THREE.Group();
    for (const [surface, part] of k.parts) {
      const g = build(part, light);
      geometries.push(g);
      const m = new THREE.Mesh(g, materials.get(surface));
      const solid = surface !== "lamp" && surface !== "screen" && surface !== "glass" && surface !== "red" && surface !== "tube";
      m.castShadow = solid && surface !== "sign" && surface !== "floor";
      m.receiveShadow = solid;
      m.matrixAutoUpdate = false;
      if (surface === "glass") m.renderOrder = 2;
      out.add(m);
    }
    return out;
  };
  const rooms = kits.map((k) => mesh(k));
  rooms.forEach((r) => group.add(r));

  /** 움직이는 것은 그 자리의 빛 하나로 굽는다. */
  const still = (x: number, z: number): Bake => {
    const out = new Float32Array(6);
    const one = new Float32Array(6);
    for (const [nx, ny, nz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) {
      bake(x, 1.1, z, nx, ny, nz, one);
      for (let i = 0; i < 6; i++) out[i] += one[i] / 5;
    }
    return (_x, _y, _z, _nx, ny, _nz, o) => {
      for (let i = 0; i < 6; i++) o[i] = out[i] * (0.8 + ny * 0.25);
    };
  };
  const doors = DOORS.map((d) => {
    const wide = d.cells.length;
    const k = new Kit();
    leaf(k, d.id, wide);
    const [x, y] = [d.cells[0][0] + (d.along === "x" ? wide / 2 : 0.5), d.cells[0][1] + (d.along === "x" ? 0.5 : 0.5)];
    // 양쪽 방의 빛을 섞는다.
    const [a, b] = d.along === "x" ? [still(x, y - 0.75), still(x, y + 0.75)] : [still(x - 0.75, y), still(x + 0.75, y)];
    const [p, q] = [new Float32Array(6), new Float32Array(6)];
    const both: Bake = (vx, vy, vz, nx, ny, nz, o) => {
      a(vx, vy, vz, nx, ny, nz, p);
      b(vx, vy, vz, nx, ny, nz, q);
      const t = nz > 0.3 ? 1 : nz < -0.3 ? 0 : 0.5;
      for (let i = 0; i < 6; i++) o[i] = p[i] * (1 - t) + q[i] * t;
    };
    const root = new THREE.Group();
    if (wide > 1) {
      // 두 짝이 벽 속으로 미끄러진다.
      for (const s of [-1, 1]) {
        const half = new Kit();
        const all = new Kit();
        leaf(all, d.id, wide);
        for (const [surface, part] of all.parts) {
          const to = { position: [] as number[], normal: [] as number[], uv: [] as number[], color: [] as number[], index: [] as number[] };
          const map = new Map<number, number>();
          for (let i = 0; i < part.index.length; i += 3) {
            const three = [0, 1, 2].map((j) => part.index[i + j]);
            if (three.some((v) => part.position[v * 3] * s < 0)) continue;
            for (const v of three) {
              if (!map.has(v)) {
                map.set(v, to.position.length / 3);
                to.position.push(...part.position.slice(v * 3, v * 3 + 3));
                to.normal.push(...part.normal.slice(v * 3, v * 3 + 3));
                to.color.push(...part.color.slice(v * 3, v * 3 + 3));
                to.uv.push(...part.uv.slice(v * 2, v * 2 + 2));
              }
              to.index.push(map.get(v)!);
            }
          }
          half.parts.set(surface, to);
        }
        const g = mesh(half, both);
        root.add(g);
      }
      root.position.set(x, 0, y);
    } else {
      root.add(mesh(k, both));
      if (d.along === "x") root.position.set(d.cells[0][0] + 0.025, 0, y);
      else root.position.set(x, 0, d.cells[0][1] + 0.975);
    }
    group.add(root);
    return {
      root,
      set(open: number) {
        const t = open * open * (3 - 2 * open);
        if (wide > 1) root.children.forEach((c, i) => (c.position.x = (i ? 1 : -1) * t * (wide / 2 - 0.04)));
        else root.rotation.y = (d.along === "x" ? 0 : Math.PI / 2) + t * 1.62 * (d.id === "office2" || d.id === "storage2" ? -1 : 1);
      },
    };
  });
  const loose = new Map<number, THREE.Group>();
  PROPS.forEach((p, i) => {
    if (!p.loose) return;
    const k = new Kit();
    buildProp(k, p, i + 1);
    const g = mesh(k);
    group.add(g);
    loose.set(i, g);
  });
  return { group, rooms, doors, loose, mesh, still, geometries, dispose: () => geometries.forEach((g) => g.dispose()) };
}
export type Shell = ReturnType<typeof buildFacilityMeshes>;
