import * as THREE from "three";
import { createRandom } from "@/engines/random";
import { COLUMN, LOW, PIT, STATUE, WALL, type Plan } from "@/engines/heist/level";
import type { Lamp, Window } from "./bake";
import { ball, Batch, block, cone, gear, glowSprite, jewel, lit, PAL, pill, ring, rod, turned, type Paints, type Shared, type Theme } from "./kit";
import { atlas, FRAMES } from "./paintings";

export const TALL = 2.3;
export const MID = 0.56;
export const FRONT = 0.34;

export interface Hall {
  group: THREE.Group;
  lamps: Lamp[];
  windows: Window[];
  /** 늘 도는 톱니와 시계 바늘. */
  spin: { node: THREE.Object3D; axis: "y" | "z"; speed: number }[];
}
const WARM: [number, number, number] = [1.5, 0.92, 0.42];
const FLOOR = `
  vec2 cell = floor(vWp.xz), f = fract(vWp.xz);
  float alt = mod(cell.x + cell.y, 2.);
  float tone = h2(cell + 3.1);
  vec2 q = vWp.xz * 1.15 + tone * 9.;
  float warp = fbm(q);
  float vein = pow(1. - abs(sin((q.x + q.y * .6 + warp * 3.2) * 2.4)), 9.);
  float thin = pow(1. - abs(sin((q.x * .7 - q.y + warp * 4.4) * 3.7)), 16.);
  vec3 stone = mix(diffuseColor.rgb * uTileA * .56, diffuseColor.rgb * uTileB * .4, alt);
  stone *= .9 + .16 * warp + (tone - .5) * .08;
  stone = mix(stone, uVein, vein * .3 + thin * .22);
  vec2 e = min(f, 1. - f);
  float edge = min(e.x, e.y);
  float seam = smoothstep(.008, .026, edge);
  float rim = smoothstep(.022, .034, edge) * (1. - smoothstep(.034, .062, edge));
  float corner = e.x + e.y;
  float gold = 1. - smoothstep(.13, .142, corner);
  stone = mix(stone * .42, stone, seam) + rim * .035;
  stone = mix(stone, vec3(.62, .38, .12), gold * .85);
  diffuseColor.rgb = stone;
`;

export function buildHall(plan: Plan, theme: Theme, p: Paints, s: Shared, seed: number): Hall {
  const group = new THREE.Group();
  const random = createRandom(seed);
  const { w, h, cells, look } = plan;
  const kind = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : cells[y * w + x]);
  const wallish = (x: number, y: number) => kind(x, y) === WALL;
  const inner = (x: number, y: number) => kind(x, y) >= 0 && !wallish(x, y) && kind(x, y) !== 6;
  /** 카메라에서 볼 때 벽 뒤에 무엇이 있는가. 뒤가 비었으면 높게, 방이 있으면 낮게 세운다. */
  const height = (x: number, y: number) => {
    if (!wallish(x, y)) return 0;
    const behind = inner(x - 1, y) || inner(x, y - 1) || inner(x - 1, y - 1);
    let clear = !behind;
    for (let j = 0; j < 4 && clear; j++) for (let i = 0; i < 4; i++) if (inner(x - i, y - j)) clear = false;
    if (clear) return TALL;
    return x === w - 1 || y === h - 1 || !(inner(x + 1, y) || inner(x, y + 1) || inner(x + 1, y + 1)) ? FRONT : MID;
  };
  const b = new Batch();
  const lamps: Lamp[] = [];
  const windows: Window[] = [];
  const spin: Hall["spin"] = [];

  // ── 바닥 ──
  const spots: number[] = [];
  const quad = (x0: number, y0: number, x1: number, y1: number, z = 0) => spots.push(x0, z, y0, x0, z, y1, x1, z, y1, x0, z, y0, x1, z, y1, x1, z, y0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!wallish(x, y) && kind(x, y) !== PIT && kind(x, y) !== 6) quad(x, y, x + 1, y + 1);
  const floor = new THREE.BufferGeometry();
  floor.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  floor.setAttribute("normal", new THREE.Float32BufferAttribute(spots.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const marble = lit(new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.02 }), s, { body: FLOOR });
  const was = marble.onBeforeCompile;
  marble.onBeforeCompile = (shader, r) => {
    was(shader, r);
    Object.assign(shader.uniforms, { uTileA: { value: new THREE.Color(theme.tileA) }, uTileB: { value: new THREE.Color(theme.tileB) }, uVein: { value: new THREE.Color(theme.vein) } });
    shader.fragmentShader = `uniform vec3 uTileA, uTileB, uVein;\n${shader.fragmentShader}`;
  };
  const ground = new THREE.Mesh(floor, marble);
  ground.receiveShadow = true;
  group.add(ground);

  // 받침대. 미니어처가 놓인 나무 좌대처럼 보이게 한다.
  b.add("gloss", block(w + 0.9, 0.5, h + 0.9, 0.12, 3), "#2B2140", [w / 2, -1.62, h / 2]);
  const skirt = (kind2: "gold" | "matte", tall: number, up: number, out: number, tint: string) => {
    b.add(kind2, block(w + out * 2, tall, 0.2, 0.02), tint, [w / 2, up, h + out - 0.1]);
    b.add(kind2, block(0.2, tall, h + out * 2, 0.02), tint, [w + out - 0.1, up, h / 2]);
  };
  skirt("gold", 0.07, -1.33, 0.31, PAL.brass);
  skirt("matte", 1.2, -0.72, 0.15, "#1E2546");
  skirt("gold", 0.05, -0.13, 0.2, PAL.brass);
  for (let i = 0.9; i < w; i += 1.15) b.add("gloss", block(0.82, 0.62, 0.05, 0.02), "#2A3463", [i, -0.75, h + 0.16]);
  for (let i = 0.9; i < h; i += 1.15) b.add("gloss", block(0.05, 0.62, 0.82, 0.02), "#2A3463", [w + 0.16, -0.75, i]);

  // ── 벽 ──
  const shell: number[] = [];
  const tint: number[] = [];
  const wall = new THREE.Color(theme.wall);
  const cap = new THREE.Color(theme.wall).multiplyScalar(0.62);
  const face = (v: number[][], c: THREE.Color) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      shell.push(...v[i]);
      tint.push(c.r, c.g, c.b);
    }
  };
  const C = 0.05;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const z = height(x, y);
      if (!z) continue;
      const lower = (i: number, j: number) => (wallish(x + i, y + j) ? height(x + i, y + j) : 0) < z - 0.01;
      const [l, r, u, d] = [lower(-1, 0), lower(1, 0), lower(0, -1), lower(0, 1)];
      const [x0, x1, y0, y1] = [x + (l ? C : 0), x + 1 - (r ? C : 0), y + (u ? C : 0), y + 1 - (d ? C : 0)];
      // 윗면의 테두리를 따라 금줄을 두른다.
      if (z !== FRONT) {
        if (d) b.add("trim", block(1, 0.02, 0.035, 0.006, 1), PAL.gold, [x + 0.5, z + 0.002, y + 0.9]);
        if (r) b.add("trim", block(0.035, 0.02, 1, 0.006, 1), PAL.gold, [x + 0.9, z + 0.002, y + 0.5]);
        if (u && z === MID) b.add("trim", block(1, 0.02, 0.035, 0.006, 1), PAL.gold, [x + 0.5, z + 0.002, y + 0.1]);
        if (l && z === MID) b.add("trim", block(0.035, 0.02, 1, 0.006, 1), PAL.gold, [x + 0.1, z + 0.002, y + 0.5]);
      }
      face([[x0, z, y0], [x0, z, y1], [x1, z, y1], [x1, z, y0]], cap);
      const side = (open: boolean, i: number, j: number, a: [number, number], b2: [number, number], ia: [number, number], ib: [number, number]) => {
        if (!open) return;
        const foot = wallish(x + i, y + j) ? height(x + i, y + j) - 0.02 : kind(x + i, y + j) === PIT ? -1.2 : -0.02;
        face([[a[0], foot, a[1]], [b2[0], foot, b2[1]], [b2[0], z - C, b2[1]], [a[0], z - C, a[1]]], wall);
        face([[a[0], z - C, a[1]], [b2[0], z - C, b2[1]], [ib[0], z, ib[1]], [ia[0], z, ia[1]]], cap);
      };
      side(d, 0, 1, [x, y + 1], [x + 1, y + 1], [x0, y1], [x1, y1]);
      side(r, 1, 0, [x + 1, y + 1], [x + 1, y], [x1, y1], [x1, y0]);
      side(u, 0, -1, [x + 1, y], [x, y], [x1, y0], [x0, y0]);
      side(l, -1, 0, [x, y], [x, y + 1], [x0, y0], [x0, y1]);
      // 보이는 두 면(+x, +z)에만 몰딩을 붙인다.
      for (const [open, i, j] of [[d, 0, 1], [r, 1, 0]] as const) {
        if (!open || !inner(x + i, y + j) || kind(x + i, y + j) === PIT) continue;
        const turn: [number, number, number] = [0, i ? Math.PI / 2 : 0, 0];
        const at = (side: number, up: number, out: number): [number, number, number] => (i ? [x + 1 + out, up, y + 0.5 - side] : [x + 0.5 + side, up, y + 1 + out]);
        b.add("wall", block(1.0, 0.15, 0.06, 0.018), theme.panel, at(0, 0.075, 0.02), turn, 1, 0.62);
        b.add("trim", block(1.0, 0.022, 0.05, 0.008, 1), PAL.gold, at(0, 0.165, 0.02), turn);
        if (z === MID) {
          b.add("trim", block(1.0, 0.026, 0.05, 0.008, 1), PAL.gold, at(0, z - 0.09, 0.012), turn);
          b.add("wall", block(0.74, 0.2, 0.03, 0.012), theme.panel, at(0, 0.32, 0.008), turn, 1, 1.12);
        }
        if (z === TALL) {
          b.add("trim", block(1.0, 0.03, 0.06, 0.01, 1), PAL.gold, at(0, z - 0.12, 0.02), turn);
          b.add("wall", block(1.0, 0.09, 0.09, 0.02), theme.panel, at(0, z - 0.2, 0.03), turn, 1, 1.2);
          b.add("trim", block(1.0, 0.022, 0.05, 0.008, 1), PAL.gold, at(0, 0.62, 0.012), turn);
          b.add("wall", block(0.74, 0.32, 0.03, 0.012), theme.panel, at(0, 0.39, 0.008), turn, 1, 1.1);
        }
      }
    }
  const walls = new THREE.BufferGeometry();
  walls.setAttribute("position", new THREE.Float32BufferAttribute(shell, 3));
  walls.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
  walls.computeVertexNormals();
  const shellMesh = new THREE.Mesh(walls, p.wall);
  shellMesh.castShadow = shellMesh.receiveShadow = true;
  group.add(shellMesh);

  // ── 높은 벽의 장식 ──
  const art: { at: [number, number, number]; turn: number; w: number; h: number; n: number }[] = [];
  const dress = (cells2: { x: number; y: number }[], i: 0 | 1) => {
    // 붙어 있는 높은 벽의 줄마다 창, 등불, 그림을 돌아가며 건다.
    cells2.forEach(({ x, y }, k) => {
      const at = (side: number, up: number, out: number): [number, number, number] => (i ? [x + 1 + out, up, y + 0.5 - side] : [x + 0.5 + side, up, y + 1 + out]);
      const turn: [number, number, number] = [0, i ? Math.PI / 2 : 0, 0];
      const slot = k % 4;
      if (slot === 1) {
        windowAt(at, turn, i, x, y);
      } else if (slot === 3) {
        const n = random.int(FRAMES);
        const wide = n % 2 === 0;
        const [aw, ah] = wide ? [0.86, 0.6] : [0.58, 0.78];
        b.add("gold", block(aw + 0.13, ah + 0.13, 0.05, 0.022), PAL.gold, at(0, 1.33, 0.03), turn, 1, 0.92);
        b.add("matte", block(aw + 0.03, ah + 0.03, 0.05, 0.01), "#2A1B26", at(0, 1.33, 0.045), turn);
        art.push({ at: at(0, 1.33, 0.073), turn: turn[1], w: aw, h: ah, n });
        b.add("gold", block(0.24, 0.03, 0.05, 0.012), PAL.brass, at(0, 1.33 + ah / 2 + 0.16, 0.09), turn);
        lamps.push({ x: at(0, 0, 0.35)[0], y: at(0, 0, 0.35)[2], color: WARM, reach: 1.7, power: 0.32 });
      } else sconce(at, turn);
    });
  };
  const sconce = (at: (side: number, up: number, out: number) => [number, number, number], turn: [number, number, number]) => {
    b.add("wall", block(0.3, 1.5, 0.08, 0.02), theme.panel, at(0, 1.38, 0.03), turn, 1, 1.18);
    b.add("gold", turned([[0.001, -0.1], [0.05, -0.08], [0.03, 0], [0.09, 0.05], [0.1, 0.075], [0.001, 0.08]], 14), PAL.gold, at(0, 1.36, 0.15));
    b.add("gold", block(0.09, 0.22, 0.03, 0.012), PAL.brass, at(0, 1.36, 0.07), turn);
    b.add("glow", turned([[0.001, 0], [0.055, 0.02], [0.062, 0.08], [0.035, 0.16], [0.001, 0.2]], 12), "#FFE3A0", at(0, 1.44, 0.15), [0, 0, 0], 1, 1.35);
    const glow = glowSprite("#FFB65A", 1.15, 0.5);
    glow.position.set(...at(0, 1.54, 0.24));
    group.add(glow);
    const [lx, , lz] = at(0, 0, 0.3);
    lamps.push({ x: lx, y: lz, color: WARM, reach: 4.2, power: 0.72 });
  };
  const windowAt = (at: (side: number, up: number, out: number) => [number, number, number], turn: [number, number, number], i: 0 | 1, x: number, y: number) => {
    b.add("glow", block(0.62, 1.22, 0.02, 0.008), "#8FB4FF", at(0, 1.3, 0.012), turn, 1, 0.95);
    b.add("glow", rod(0.31, 0.31, 0.02, 24), "#A9C6FF", at(0, 1.91, 0.012), i ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], 1, 0.95);
    for (const side of [-0.34, 0, 0.34]) b.add("gold", block(side ? 0.06 : 0.025, 1.26, 0.06, 0.012), PAL.gold, at(side, 1.29, 0.03), turn, 1, 0.8);
    for (const up of [0.68, 1.1, 1.5, 1.9]) b.add("gold", block(0.7, up === 0.68 ? 0.07 : 0.022, 0.06, 0.01), PAL.gold, at(0, up, 0.03), turn, 1, 0.8);
    b.add("wall", block(0.84, 0.07, 0.14, 0.02), theme.panel, at(0, 0.64, 0.06), turn, 1, 1.35);
    const [wx, , wz] = at(0, 0, 0);
    windows.push({ x: wx, y: wz, dx: i ? 1 : 0, dy: i ? 0 : 1 });
    // 창에서 바닥으로 비스듬히 내려오는 빛기둥
    const [ox, oz] = i ? [x + 1, y + 0.5] : [x + 0.5, y + 1];
    const v = (side: number, up: number, out: number): number[] => (i ? [ox + out, up, oz + side * 0.62] : [ox - side * 0.62 * -1, up, oz + out]);
    const tilt = i ? 1 : -1;
    const g = new THREE.BufferGeometry();
    const q = [v(-0.5, 2, 0.03), v(0.5, 2, 0.03), v(0.6 + tilt * -0.35 * 2.4 * (i ? -1 : 1) * 0, 0.02, 2.6), v(-0.6, 0.02, 2.6)];
    g.setAttribute("position", new THREE.Float32BufferAttribute([q[0], q[1], q[2], q[0], q[2], q[3]].flat(), 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
    const shaft = new THREE.Mesh(g, shaftMaterial(s));
    shaft.renderOrder = 5;
    group.add(shaft);
  };
  for (const [i, j] of [[0, 1], [1, 0]] as const) {
    const done = new Set<string>();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const ok = (a: number, c: number) => height(a, c) === TALL && inner(a + i, c + j) && kind(a + i, c + j) !== PIT && plan.level.things[look[(c + j) * w + a + i]]?.type !== "door" && look[c * w + a] === "#" && !plan.level.things[plan.level.map[c]?.[a]];
        if (!ok(x, y) || done.has(`${x},${y}`)) continue;
        const run: { x: number; y: number }[] = [];
        for (let [a, c] = [x, y]; ok(a, c); a += j, c += i) {
          run.push({ x: a, y: c });
          done.add(`${a},${c}`);
        }
        dress(run, i);
      }
  }
  if (art.length) group.add(atlas(art, seed));

  // ── 낮은 벽 위의 등 ──
  let since = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      since++;
      if (height(x, y) !== MID || since < 9 || (x * 7 + y * 5) % 3) continue;
      if (plan.level.things[plan.level.map[y][x]]) continue;
      since = 0;
      b.add("gold", turned([[0.13, 0], [0.13, 0.03], [0.05, 0.05], [0.035, 0.12], [0.1, 0.16], [0.1, 0.19], [0.001, 0.19]], 14), PAL.gold, [x + 0.5, MID, y + 0.5]);
      b.add("glow", ball(0.095, 14), "#FFE0A0", [x + 0.5, MID + 0.27, y + 0.5], [0, 0, 0], 1, 1.3);
      b.add("gold", ring(0.1, 0.012, 18), PAL.gold, [x + 0.5, MID + 0.27, y + 0.5]);
      const glow = glowSprite("#FFB65A", 1.2, 0.5);
      glow.position.set(x + 0.5, MID + 0.27, y + 0.5);
      group.add(glow);
      for (const [i, j] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) if (inner(x + i, y + j)) lamps.push({ x: x + 0.5 + i * 0.62, y: y + 0.5 + j * 0.62, color: WARM, reach: 3.4, power: 0.5 });
    }

  // ── 칸마다의 물건 ──
  const carpet = (x: number, y: number) => look[y * w + x] === ",";
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [px, pz] = [x + 0.5, y + 0.5];
      const k = kind(x, y);
      const c = look[y * w + x];
      if (carpet(x, y)) {
        b.add("matte", block(1, 0.05, 1, 0.004, 1), theme.carpet, [px, 0.002, pz], [0, 0, 0], 1, 0.95 + 0.1 * ((x + y) % 2));
        b.add("matte", block(0.34, 0.012, 0.34, 0.004, 1), theme.carpet, [px, 0.026, pz], [0, Math.PI / 4, 0], 1, 1.5);
        b.add("gold", block(0.15, 0.012, 0.15, 0.004, 1), PAL.gold, [px, 0.031, pz], [0, Math.PI / 4, 0], 1, 0.8);
        for (const [i, j] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          if (carpet(x + i, y + j)) continue;
          b.add("gold", i ? block(0.05, 0.02, 1, 0.006, 1) : block(1, 0.02, 0.05, 0.006, 1), PAL.gold, [px + i * 0.44, 0.024, pz + j * 0.44], [0, 0, 0], 1, 0.9);
          b.add("gold", i ? block(0.018, 0.016, 1, 0.006, 1) : block(1, 0.016, 0.018, 0.006, 1), PAL.gold, [px + i * 0.37, 0.024, pz + j * 0.37], [0, 0, 0], 1, 0.7);
        }
      }
      if (k === COLUMN) column(b, px, pz, theme, (x + y) % 2 === 0);
      if (k === STATUE) statue(b, px, pz, (x * 3 + y) % 3);
      if (k === LOW && c === "=") showcase(b, px, pz, random.int(5));
      if (k === LOW && c === "%") plant(b, px, pz, random);
      if (c === "c") drape(b, px, pz, wallish(x, y - 1) ? 0 : wallish(x, y + 1) ? 2 : wallish(x - 1, y) ? 1 : 3);
      if (k === PIT) {
        for (const [i, j] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          if (kind(x + i, y + j) === PIT || wallish(x + i, y + j)) continue;
          b.add("gold", i ? block(0.07, 0.05, 1, 0.015) : block(1, 0.05, 0.07, 0.015), PAL.gold, [px + i * 0.53, 0.012, pz + j * 0.53]);
          b.add("matte", i ? block(0.04, 1.2, 1, 0.01) : block(1, 1.2, 0.04, 0.01), "#2C3563", [px + i * 0.5, -0.62, pz + j * 0.5]);
        }
      }
    }
  // 구멍 속에는 미술관을 움직이는 시계 장치가 돈다.
  const pits: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (kind(x, y) === PIT) pits.push([x, y]);
  if (pits.length) {
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: "#0C1230" }));
    const xs = pits.map((q) => q[0]);
    const ys = pits.map((q) => q[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs) + 1, Math.min(...ys), Math.max(...ys) + 1];
    hole.scale.set(x1 - x0, y1 - y0, 1);
    hole.rotation.x = -Math.PI / 2;
    hole.position.set((x0 + x1) / 2, -1.2, (y0 + y1) / 2);
    group.add(hole);
    pits.forEach(([x, y], n) => {
      if (n % 2 !== 0) return;
      const r = 0.42 + random() * 0.4;
      const g = new Batch().add("gold", gear(r, Math.round(r * 22), 0.05), n % 4 ? PAL.brass : "#9C86E0", [0, 0, 0], [0, 0, 0], 1, 0.9).build(p, { cast: false });
      g.position.set(x + 0.5, -0.42 - (n % 3) * 0.16 - (n % 2) * 0.1, y + 0.5);
      if (x + 0.5 - r < x0 || x + 0.5 + r > x1 || y + 0.5 - r < y0 || y + 0.5 + r > y1) return;
      group.add(g);
      spin.push({ node: g, axis: "y", speed: (n % 4 ? 1 : -1) * (0.35 / r) });
    });
    lamps.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, color: [0.35, 0.9, 1.1], reach: 3.6, power: 0.4 });
  }
  if (plan.level.theme === "clock") clocks(plan, group, p, spin, height);
  // 난간. 구멍이 있는 층의 바깥 앞벽 위에 얹는다.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (height(x, y) !== FRONT) continue;
      const along = wallish(x + 1, y) && height(x + 1, y) === FRONT;
      const down = wallish(x, y + 1) && height(x, y + 1) === FRONT;
      b.add("gloss", turned([[0.05, 0], [0.06, 0.02], [0.03, 0.06], [0.055, 0.14], [0.03, 0.22], [0.05, 0.25], [0.05, 0.27], [0.001, 0.27]], 10), PAL.ivory, [x + 0.5, FRONT, y + 0.5], [0, 0, 0], 1, 0.9);
      if (along) {
        b.add("gloss", turned([[0.05, 0], [0.06, 0.02], [0.03, 0.06], [0.055, 0.14], [0.03, 0.22], [0.05, 0.25], [0.05, 0.27], [0.001, 0.27]], 10), PAL.ivory, [x + 1, FRONT, y + 0.5], [0, 0, 0], 1, 0.9);
        b.add("gold", block(1.06, 0.05, 0.13, 0.02), PAL.gold, [x + 1, FRONT + 0.29, y + 0.5]);
      }
      if (down) {
        b.add("gloss", turned([[0.05, 0], [0.06, 0.02], [0.03, 0.06], [0.055, 0.14], [0.03, 0.22], [0.05, 0.25], [0.05, 0.27], [0.001, 0.27]], 10), PAL.ivory, [x + 0.5, FRONT, y + 1], [0, 0, 0], 1, 0.9);
        b.add("gold", block(0.13, 0.05, 1.06, 0.02), PAL.gold, [x + 0.5, FRONT + 0.29, y + 1]);
      }
    }
  group.add(b.build(p));
  return { group, lamps, windows, spin };
}

const shafts = new WeakMap<Shared, THREE.ShaderMaterial>();
function shaftMaterial(s: Shared) {
  let m = shafts.get(s);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { uTime: s.time },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "varying vec2 vUv; uniform float uTime; void main(){ float e = smoothstep(0., .22, vUv.x) * smoothstep(1., .78, vUv.x); float bars = .8 + .2 * sin(vUv.x * 21. + uTime * .25); float a = e * bars * (1. - vUv.y) * .3; gl_FragColor = vec4(vec3(.62, .78, 1.) * a, a); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    shafts.set(s, m);
  }
  return m;
}

function column(b: Batch, x: number, z: number, theme: Theme, orb: boolean) {
  b.add("wall", block(0.72, 0.1, 0.72, 0.025), PAL.ivory, [x, 0.05, z], [0, 0, 0], 1, 0.85);
  b.add("wall", turned([[0.33, 0], [0.34, 0.05], [0.29, 0.09], [0.27, 0.12]], 22), PAL.ivory, [x, 0.1, z]);
  b.add("trim", ring(0.27, 0.018, 26), PAL.gold, [x, 0.23, z], [Math.PI / 2, 0, 0]);
  b.add("wall", turned([[0.25, 0], [0.262, 0.3], [0.235, 0.86]], 22), PAL.ivory, [x, 0.22, z], [0, 0, 0], 1, 0.93);
  // 홈. 가는 기둥을 둘러 세로 줄을 만든다.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.add("wall", rod(0.026, 0.03, 0.78, 6), PAL.ivory, [x + Math.cos(a) * 0.243, 0.64, z + Math.sin(a) * 0.243], [0, 0, 0], 1, 1.05);
  }
  b.add("trim", ring(0.24, 0.02, 26), PAL.gold, [x, 1.07, z], [Math.PI / 2, 0, 0]);
  b.add("wall", turned([[0.23, 0], [0.3, 0.08], [0.33, 0.13]], 22), PAL.ivory, [x, 1.08, z]);
  b.add("wall", block(0.7, 0.08, 0.7, 0.02), PAL.ivory, [x, 1.25, z], [0, 0, 0], 1, 0.95);
  if (orb) {
    b.add("trim", turned([[0.13, 0], [0.06, 0.04], [0.05, 0.08], [0.1, 0.12], [0.001, 0.13]], 14), PAL.gold, [x, 1.29, z]);
    b.add("trim", ball(0.12), theme.panel, [x, 1.5, z], [0, 0, 0], 1, 1.6);
  }
}
function statue(b: Batch, x: number, z: number, n: number) {
  b.add("gloss", block(0.76, 0.12, 0.76, 0.025), "#3A3566", [x, 0.06, z]);
  b.add("gloss", block(0.6, 0.34, 0.6, 0.03), "#4A4580", [x, 0.28, z]);
  b.add("gold", block(0.66, 0.045, 0.66, 0.015), PAL.gold, [x, 0.47, z]);
  b.add("gold", block(0.26, 0.12, 0.02, 0.008), PAL.gold, [x, 0.27, z + 0.31]);
  const s = PAL.ivory;
  if (n === 0) {
    // 두루마리를 든 사람
    b.add("gloss", turned([[0.21, 0], [0.22, 0.05], [0.15, 0.3], [0.13, 0.5], [0.17, 0.62], [0.12, 0.72], [0.05, 0.76], [0.001, 0.77]], 18), s, [x, 0.49, z]);
    for (let i = 0; i < 7; i++) b.add("gloss", rod(0.012, 0.03, 0.5, 6), s, [x + Math.cos(i * 0.9) * 0.165, 0.74, z + Math.sin(i * 0.9) * 0.165], [Math.sin(i * 0.9) * -0.1, 0, Math.cos(i * 0.9) * 0.1], 1, 0.92);
    b.add("gloss", ball(0.105), s, [x, 1.37, z]);
    b.add("gloss", ball(0.075), s, [x - 0.03, 1.44, z - 0.06]);
    b.add("gloss", pill(0.04, 0.22), s, [x + 0.17, 1.12, z + 0.08], [0.9, 0, -0.5]);
    b.add("gloss", pill(0.04, 0.26), s, [x - 0.17, 1.2, z + 0.05], [-0.4, 0, 0.7]);
    b.add("gold", rod(0.03, 0.03, 0.26, 10), PAL.gold, [x + 0.2, 1.03, z + 0.18], [0, 0, 1.3]);
  } else if (n === 1) {
    // 앉은 고양이
    b.add("gold", turned([[0.17, 0], [0.19, 0.08], [0.14, 0.3], [0.09, 0.42], [0.001, 0.46]], 16), PAL.gold, [x, 0.49, z]);
    b.add("gold", ball(0.125), PAL.gold, [x, 1.0, z + 0.03]);
    for (const side of [-1, 1]) {
      b.add("gold", cone(0.05, 0.12, 8), PAL.gold, [x + side * 0.075, 1.13, z + 0.02], [0, 0, side * -0.25]);
      b.add("gold", pill(0.038, 0.18), PAL.gold, [x + side * 0.07, 0.6, z + 0.15]);
      b.add("glow", ball(0.018, 8), PAL.cyan, [x + side * 0.045, 1.02, z + 0.145]);
    }
    b.add("gold", pill(0.03, 0.3), PAL.gold, [x + 0.17, 0.56, z - 0.02], [1.2, 0.5, 0]);
  } else {
    // 고리 셋이 얽힌 천구의
    b.add("gold", turned([[0.13, 0], [0.05, 0.05], [0.035, 0.16], [0.07, 0.2], [0.001, 0.21]], 14), PAL.gold, [x, 0.49, z]);
    for (const t of [[0, 0, 0], [1.1, 0.4, 0], [Math.PI / 2, 0, 0.4]] as const) b.add("gold", ring(0.27, 0.017, 32), PAL.gold, [x, 0.98, z], t);
    b.add("gloss", ball(0.12), "#5C7DD6", [x, 0.98, z]);
  }
}
function showcase(b: Batch, x: number, z: number, n: number) {
  b.add("matte", block(0.84, 0.44, 0.84, 0.03), PAL.wood, [x, 0.22, z]);
  for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.add("gold", block(0.055, 0.5, 0.055, 0.015), PAL.gold, [x + i * 0.4, 0.25, z + j * 0.4]);
  for (const [i, j] of [[0, 1], [1, 0]]) b.add("matte", i ? block(0.02, 0.28, 0.56, 0.008) : block(0.56, 0.28, 0.02, 0.008), "#6A4344", [x + i * 0.42, 0.22, z + j * 0.42]);
  b.add("gold", block(0.88, 0.035, 0.88, 0.012), PAL.gold, [x, 0.46, z]);
  b.add("matte", block(0.76, 0.05, 0.76, 0.02), PAL.velvet, [x, 0.49, z]);
  b.add("glass", block(0.78, 0.36, 0.78, 0.02), "#ffffff", [x, 0.68, z]);
  for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.add("gold", block(0.022, 0.38, 0.022, 0.006, 1), PAL.gold, [x + i * 0.385, 0.68, z + j * 0.385]);
  for (const [i, j] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) b.add("gold", i ? block(0.022, 0.022, 0.77, 0.006, 1) : block(0.77, 0.022, 0.022, 0.006, 1), PAL.gold, [x + i * 0.385, 0.865, z + j * 0.385]);
  if (n === 0) {
    b.add("gloss", turned([[0.05, 0], [0.13, 0.08], [0.11, 0.18], [0.04, 0.22], [0.06, 0.26]], 18), "#4C7FD0", [x, 0.51, z]);
    b.add("gold", ring(0.12, 0.01), PAL.gold, [x, 0.6, z], [Math.PI / 2, 0, 0]);
  } else if (n === 1) {
    for (const [i, k] of [[-0.18, 0], [0.02, 1], [0.2, 2]]) b.add("gloss", jewel(0.075), ["#E24B7A", "#5BD6B8", "#F0B84C"][k], [x + i, 0.6, z + (k === 1 ? -0.12 : 0.08)], [0, k, 0]);
  } else if (n === 2) {
    b.add("gold", ring(0.14, 0.03, 24), PAL.gold, [x, 0.55, z], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 6; i++) b.add("gold", cone(0.03, 0.12, 6), PAL.gold, [x + Math.cos(i * 1.047) * 0.14, 0.62, z + Math.sin(i * 1.047) * 0.14]);
  } else if (n === 3) {
    b.add("matte", block(0.42, 0.02, 0.3, 0.006), "#E8D8AE", [x, 0.53, z], [0, 0.4, 0]);
    b.add("matte", rod(0.03, 0.03, 0.34, 10), "#D8C08A", [x - 0.12, 0.55, z - 0.02], [Math.PI / 2, 0.4, 0]);
  } else {
    b.add("matte", turned([[0.1, 0], [0.12, 0.03], [0.07, 0.07], [0.1, 0.2], [0.075, 0.26], [0.001, 0.27]], 16), "#C46A4A", [x, 0.51, z]);
    b.add("matte", ring(0.09, 0.012), "#2B2140", [x, 0.67, z], [Math.PI / 2, 0, 0]);
  }
}
function plant(b: Batch, x: number, z: number, random: () => number) {
  b.add("gloss", turned([[0.18, 0], [0.2, 0.03], [0.17, 0.06], [0.26, 0.3], [0.29, 0.33], [0.29, 0.37], [0.24, 0.37], [0.22, 0.32]], 20), "#4B5FA8", [x, 0, z]);
  b.add("gold", ring(0.285, 0.018, 26), PAL.gold, [x, 0.35, z], [Math.PI / 2, 0, 0]);
  b.add("matte", rod(0.23, 0.23, 0.02, 18), "#2A2030", [x, 0.33, z]);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4 + random() * 0.4;
    const lean = 0.25 + (i / 15) * 0.85;
    const long = 0.5 - (i / 15) * 0.12;
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    b.add("matte", ball(0.5, 8), i % 3 ? PAL.leaf : "#58B08F", [x + cx * Math.sin(lean) * long * 0.62, 0.38 + Math.cos(lean) * long * 0.72, z + cz * Math.sin(lean) * long * 0.62], [0, -a, -lean], [0.055, long, 0.15], 0.75 + random() * 0.4);
  }
}
function drape(b: Batch, x: number, z: number, way: number) {
  // 벽을 등진 우묵한 자리에 벨벳을 드리운다. 양옆으로 걷혀 있어 사람이 들어설 틈이 있다.
  const at = (side: number, up: number, out: number): [number, number, number] => {
    const [s, c] = [Math.sin((way * Math.PI) / 2), Math.cos((way * Math.PI) / 2)];
    return [x + side * c + (out - 0.42) * s, up, z - side * s + (out - 0.42) * c];
  };
  const tall = 1.12;
  for (let i = 0; i < 11; i++) b.add("matte", rod(0.055, 0.075, tall, 8), PAL.velvet, at(-0.45 + i * 0.09, tall / 2, 0.02), [0, 0, 0], 1, 0.62 + 0.2 * (i % 2));
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) b.add("matte", rod(0.05, 0.085, tall, 8), PAL.velvet, at(side * 0.42, tall / 2, 0.14 + i * 0.12), [0, 0, 0], 1, 0.85 + 0.25 * (i % 2));
  b.add("gold", rod(0.02, 0.02, 1, 10), PAL.gold, at(0, tall + 0.02, 0.5), [0, (way * Math.PI) / 2, Math.PI / 2]);
  for (const side of [-1, 1]) b.add("gold", ball(0.045, 10), PAL.gold, at(side * 0.48, tall + 0.02, 0.5));
}
function clocks(plan: Plan, group: THREE.Group, p: Paints, spin: Hall["spin"], height: (x: number, y: number) => number) {
  // 뒷벽에 큰 시계를 건다. 톱니가 드러난 문자판이다.
  let best = -1;
  for (let x = 3; x < plan.w - 3; x++) if ([-1, 0, 1].every((i) => height(x + i, 0) === TALL) && (best < 0 || Math.abs(x - plan.w / 2) < Math.abs(best - plan.w / 2))) best = x;
  if (best < 0) return;
  const node = new THREE.Group();
  node.position.set(best + 0.5, 1.55, 1.12);
  const b = new Batch();
  b.add("gold", ring(0.92, 0.07, 48), PAL.gold, [0, 0, 0]);
  b.add("matte", rod(0.9, 0.9, 0.05, 48), "#201A3E", [0, 0, -0.05], [Math.PI / 2, 0, 0]);
  b.add("gold", ring(0.66, 0.018, 40), PAL.brass, [0, 0, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.add("gold", block(i % 3 ? 0.035 : 0.06, 0.16, 0.03, 0.01), PAL.gold, [Math.sin(a) * 0.78, Math.cos(a) * 0.78, 0.01], [0, 0, -a]);
  }
  node.add(b.build(p));
  for (const [r, x, y, sp] of [[0.4, -0.16, -0.12, 0.3], [0.26, 0.38, 0.14, -0.46], [0.2, 0.1, 0.42, 0.6]] as const) {
    const g = new Batch().add("gold", gear(r, Math.round(r * 40), 0.03), PAL.brass, [0, 0, 0], [Math.PI / 2, 0, 0], 1, 0.75).build(p, { cast: false });
    g.position.set(x, y, 0);
    node.add(g);
    spin.push({ node: g, axis: "z", speed: sp });
  }
  for (const [l, wd, sp] of [[0.44, 0.06, -0.08], [0.68, 0.04, -0.9]] as const) {
    const hand = new Batch().add("gloss", block(wd, l, 0.025, 0.01), PAL.ivory, [0, l / 2 - 0.06, 0]).build(p, { cast: false });
    hand.position.z = 0.08;
    node.add(hand);
    spin.push({ node: hand, axis: "z", speed: sp });
  }
  group.add(node);
}
