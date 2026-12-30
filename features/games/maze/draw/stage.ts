import type { Maze } from "@/engines/maze/maze";
import { COLORS, EXIT, EXPLORED, rgba, type Look, type Rgb } from "../palette";
import { drawCharacter, type Pose } from "./characters";
import { drawGear } from "./gear";
import { shine } from "./light";

type Context = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** 벽의 두께(칸). */
const THICK = 0.17;

export interface Actor {
  id: string;
  look: Look;
  color: Rgb;
  x: number;
  y: number;
  heading: number;
  speed: number;
  stride: number;
  mood?: Pose["mood"];
  /** 빛이 닿는 거리(칸). 0이면 빛나지 않는다. */
  light: number;
  /** 화면 밖에 있을 때 가장자리에 방향을 알린다. */
  pointer?: boolean;
  /** 제한된 시야에서 보이지 않는 상대는 그리지 않는다. */
  hidden?: boolean;
}
export interface Token {
  x: number;
  y: number;
  /** trace는 추격자를 마지막으로 본 자리다. 지금 거기 있다는 뜻이 아니다. */
  kind: "eye" | "bolt" | "block" | "core" | "wall" | "trace";
  /** 남은 시간의 비율. 벽이 사라지기 전에 깜빡인다. */
  left?: number;
}
export interface Path {
  points: number[];
  color: Rgb;
  /** 여기까지만 그린다. */
  until: number;
  shift: number;
}
export interface Scene {
  maze: Maze;
  /** 제한된 시야에서 본 칸. null이면 모두 보인다. */
  known: Uint8Array | null;
  /** 지금 보고 있는 칸. 제한된 시야에서 기억과 구분한다. */
  seenAt: Float32Array | null;
  tint: Rgb;
  now: number;
  actors: Actor[];
  tokens?: Token[];
  paths?: Path[];
  goal: boolean;
  goalClosed?: boolean;
  minimap: boolean;
  /** 칸마다 놓인 장치. 없으면 보통 미로다. */
  gear?: { kinds: Uint8Array; keys: number; gate: { open: number; left: number } };
  /** 0~1. 붉은 테두리로 위험을 알린다. */
  danger?: number;
}
export interface Camera {
  x: number;
  y: number;
  /** 한 칸의 픽셀. */
  scale: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  full: number;
  size: number;
  color: Rgb;
}

/** 칸마다 정해진 무늬. 그릴 때마다 같아야 하므로 칸 번호에서 뽑는다. */
const pattern = (cell: number) => (Math.imul(cell + 7, 2654435761) >>> 24) & 15;

/** 작은 지도에 찍는 장치. 멀리서도 찾아야 하는 것만 적는다. */
const GEAR_DOT: Record<number, string> = { 2: "#FFBE54", 3: "#6EE2FF", 4: "#FFBE54", 5: "#6EE2FF", 6: "#C48CFF", 7: "#5EE8AA", 12: "#FF526F" };

export class Stage {
  readonly camera: Camera = { x: 0, y: 0, scale: 40 };
  width = 0;
  height = 0;
  private readonly context: Context;
  private readonly canvas: HTMLCanvasElement;
  private particles: Particle[] = [];
  private ghosts = new Map<string, number[]>();
  private shake = 0;
  private map: { maze: Maze; walls: Path2D } | null = null;
  private readonly beam = new Map<string, Float32Array<ArrayBuffer>>();
  /** 움직임 줄이기를 켰으면 흔들림과 입자를 뺀다. */
  calm = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d", { alpha: false })!;
  }

  resize(width: number, height: number, ratio: number) {
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  reset() {
    this.particles = [];
    this.ghosts.clear();
    this.shake = 0;
  }
  bump(power: number) {
    if (!this.calm) this.shake = Math.max(this.shake, power);
  }
  burst(x: number, y: number, color: Rgb, count: number, power = 3) {
    if (this.calm) return;
    for (let i = 0; i < count && this.particles.length < 260; i++) {
      const a = Math.random() * TAU;
      const v = power * (0.3 + Math.random());
      const life = 0.35 + Math.random() * 0.6;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, full: life, size: 0.05 + Math.random() * 0.08, color });
    }
  }

  /** 미로 전체가 들어오는 카메라. */
  fit(maze: Maze, padding = { top: 0, right: 0, bottom: 0, left: 0 }): Camera {
    const w = this.width - padding.left - padding.right;
    const h = this.height - padding.top - padding.bottom;
    const scale = Math.min(w / (maze.width + 0.9), h / (maze.height + 0.9), 84);
    return { scale, x: maze.width / 2 - (padding.left - padding.right) / 2 / scale, y: maze.height / 2 - (padding.top - padding.bottom) / 2 / scale };
  }

  draw(scene: Scene, dt: number) {
    const { context: c, width: w, height: h, camera } = this;
    const { maze, known, now } = scene;
    const s = camera.scale;
    this.shake = Math.max(0, this.shake - dt * 3);
    const jolt = this.shake * this.shake * s * 0.16;
    const ox = w / 2 - camera.x * s + (Math.random() - 0.5) * jolt;
    const oy = h / 2 - camera.y * s + (Math.random() - 0.5) * jolt;
    const x0 = Math.max(0, Math.floor(-ox / s) - 1);
    const y0 = Math.max(0, Math.floor(-oy / s) - 1);
    const x1 = Math.min(maze.width, Math.ceil((w - ox) / s) + 1);
    const y1 = Math.min(maze.height, Math.ceil((h - oy) / s) + 1);

    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.fillStyle = COLORS.background;
    c.fillRect(0, 0, w, h);

    this.floor(scene, ox, oy, s, x0, y0, x1, y1);
    this.explored(scene, ox, oy, s, x0, y0, x1, y1);
    if (scene.gear) {
      const { kinds, keys, gate } = scene.gear;
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const cell = y * maze.width + x;
          if (kinds[cell] && (!known || known[cell])) drawGear(c, kinds[cell], cell, maze, ox + (x + 0.5) * s, oy + (y + 0.5) * s, s, now, keys, gate);
        }
    }
    for (const path of scene.paths ?? []) this.path(path, maze, ox, oy, s);
    this.trails(scene, ox, oy, s, dt);
    if (scene.goal && (!known || known[maze.goal])) this.portal(maze, ox, oy, s, now, scene.goalClosed ?? false);
    this.lights(scene, ox, oy, s);
    for (const token of scene.tokens ?? []) if (!known || known[Math.floor(token.y) * maze.width + Math.floor(token.x)]) this.token(token, ox, oy, s, now);
    for (const actor of scene.actors) {
      if (actor.hidden) continue;
      drawCharacter(c, actor.look, actor.color, { x: ox + actor.x * s, y: oy + actor.y * s, r: s * 0.29, heading: actor.heading, speed: actor.speed, stride: actor.stride, time: now, mood: actor.mood });
    }
    this.walls(scene, ox, oy, s, x0, y0, x1, y1);
    this.sparks(ox, oy, s, dt);
    this.shade(scene);
    for (const actor of scene.actors) if (actor.pointer && !actor.hidden) this.pointer(actor, ox, oy, s);
    if (scene.minimap) this.minimap(scene);
  }

  private floor({ maze, known }: Scene, ox: number, oy: number, s: number, x0: number, y0: number, x1: number, y1: number) {
    const c = this.context;
    if (!known) {
      c.fillStyle = COLORS.floor;
      c.fillRect(ox, oy, maze.width * s, maze.height * s);
    } else {
      c.beginPath();
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (known[y * maze.width + x]) c.rect(ox + x * s - 0.5, oy + y * s - 0.5, s + 1, s + 1);
      c.fillStyle = COLORS.known;
      c.fill();
      // 모르는 곳은 드문드문한 점뿐이다.
      c.beginPath();
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const cell = y * maze.width + x;
          if (!known[cell]) c.rect(ox + (x + 0.5) * s - 1, oy + (y + 0.5) * s - 1, 2, 2);
        }
      c.fillStyle = "#232B42";
      c.fill();
    }
    // 바닥의 회로. 칸마다 짧은 선과 납땜점 하나씩.
    if (s > 15) {
      c.beginPath();
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const cell = y * maze.width + x;
          if (known && !known[cell]) continue;
          const kind = pattern(cell);
          const cx = ox + (x + 0.5) * s;
          const cy = oy + (y + 0.5) * s;
          const d = s * 0.3;
          if (kind < 5) {
            c.moveTo(cx - d, cy);
            c.lineTo(cx, cy);
            c.lineTo(cx + d * 0.6, cy + (kind % 2 ? d : -d) * 0.6);
          } else if (kind < 9) {
            c.moveTo(cx, cy - d);
            c.lineTo(cx, cy + d * 0.5);
          }
          if (kind < 11) c.rect(cx - 1, cy - 1, 2, 2);
        }
      c.strokeStyle = "rgba(96,118,190,0.17)";
      c.lineWidth = Math.max(1, s * 0.03);
      c.stroke();
    }
    // 모래는 점, 늪은 물결. 색만으로 구분하지 않는다.
    for (const [cost, fill, ink] of [
      [2, "rgba(255,186,107,0.17)", "rgba(255,200,130,0.6)"],
      [4, "rgba(64,196,170,0.2)", "rgba(110,226,200,0.65)"],
    ] as const) {
      c.beginPath();
      const marks = new Path2D();
      let any = false;
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const cell = y * maze.width + x;
          if (maze.cost[cell] !== cost || (known && !known[cell])) continue;
          any = true;
          c.rect(ox + x * s, oy + y * s, s, s);
          const px = ox + x * s;
          const py = oy + y * s;
          if (cost === 2) for (const [mx, my] of [[0.28, 0.3], [0.68, 0.26], [0.5, 0.52], [0.3, 0.74], [0.74, 0.7]]) marks.rect(px + mx * s, py + my * s, Math.max(1.5, s * 0.06), Math.max(1.5, s * 0.06));
          else
            for (const my of [0.36, 0.64]) {
              marks.moveTo(px + s * 0.22, py + my * s);
              marks.quadraticCurveTo(px + s * 0.36, py + (my - 0.14) * s, px + s * 0.5, py + my * s);
              marks.quadraticCurveTo(px + s * 0.64, py + (my + 0.14) * s, px + s * 0.78, py + my * s);
            }
        }
      if (!any) continue;
      c.fillStyle = fill;
      c.fill();
      c.lineWidth = Math.max(1, s * 0.05);
      if (cost === 2) {
        c.fillStyle = ink;
        c.fill(marks);
      } else {
        c.strokeStyle = ink;
        c.stroke(marks);
      }
    }
  }

  /** 탐색이 살펴본 칸. 막 본 칸은 상대의 색으로 타오르고, 식으면서 파란 물처럼 한데 이어진다. */
  private explored({ maze, seenAt, now, tint, known }: Scene, ox: number, oy: number, s: number, x0: number, y0: number, x1: number, y1: number) {
    if (!seenAt) return;
    const c = this.context;
    const HEAT = 1.1;
    const STEPS = 8;
    const cold = new Path2D();
    const hot = Array.from({ length: STEPS }, () => new Path2D());
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const cell = y * maze.width + x;
        const age = now - seenAt[cell];
        if (seenAt[cell] < 0 || age < 0 || (known && !known[cell])) continue;
        const grow = Math.min(1, 0.45 + age * 5);
        const size = s * grow + (grow === 1 ? 0.8 : 0);
        const at = [ox + (x + 0.5) * s - size / 2, oy + (y + 0.5) * s - size / 2] as const;
        cold.rect(...at, size, size);
        if (age < HEAT) hot[Math.floor((age / HEAT) * STEPS)].rect(...at, size, size);
      }
    c.fillStyle = rgba(EXPLORED, 0.36);
    c.fill(cold);
    hot.forEach((path, i) => {
      c.fillStyle = rgba(tint, 0.62 * (1 - (i + 0.5) / STEPS) ** 1.6);
      c.fill(path);
    });
  }

  /** 지나간 자리에 네모난 잔상이 남는다. */
  private trails({ actors }: Scene, ox: number, oy: number, s: number, dt: number) {
    const c = this.context;
    for (const { id, x, y, color, hidden } of actors) {
      let ghost = this.ghosts.get(id);
      if (!ghost) this.ghosts.set(id, (ghost = []));
      const n = ghost.length;
      if (!n || Math.hypot(ghost[n - 3] - x, ghost[n - 2] - y) > 0.24) ghost.push(x, y, 1);
      for (let i = 2; i < ghost.length; i += 3) ghost[i] -= dt * 1.5;
      while (ghost.length && ghost[2] <= 0) ghost.splice(0, 3);
      if (hidden) continue;
      for (let i = 0; i < ghost.length; i += 3) {
        const life = ghost[i + 2];
        const size = s * 0.24 * life;
        c.fillStyle = rgba(color, life * 0.42);
        c.fillRect(ox + ghost[i] * s - size / 2, oy + ghost[i + 1] * s - size / 2, size, size);
      }
    }
  }

  private path({ points, color, until, shift }: Path, maze: Maze, ox: number, oy: number, s: number) {
    const c = this.context;
    const n = Math.min(points.length - 1, Math.floor(until));
    const at = (i: number) => [ox + ((points[i] % maze.width) + 0.5 + shift) * s, oy + (Math.floor(points[i] / maze.width) + 0.5 + shift) * s] as const;
    c.beginPath();
    c.moveTo(...at(0));
    // 포털을 탄 자리는 잇지 않는다.
    const jump = (i: number) => Math.abs((points[i] % maze.width) - (points[i - 1] % maze.width)) + Math.abs(Math.floor(points[i] / maze.width) - Math.floor(points[i - 1] / maze.width)) > 1;
    for (let i = 1; i <= n; i++) {
      if (jump(i)) c.moveTo(...at(i));
      else c.lineTo(...at(i));
    }
    if (n < points.length - 1 && !jump(n + 1)) {
      const [ax, ay] = at(n);
      const [bx, by] = at(n + 1);
      const k = until - n;
      c.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k);
    }
    c.lineJoin = c.lineCap = "round";
    c.strokeStyle = rgba(color, 0.22);
    c.lineWidth = Math.max(4, s * 0.3);
    c.stroke();
    c.strokeStyle = rgba(color, 0.95);
    c.lineWidth = Math.max(1.6, s * 0.1);
    c.stroke();
  }

  private portal(maze: Maze, ox: number, oy: number, s: number, now: number, closed: boolean) {
    const c = this.context;
    const x = ox + ((maze.goal % maze.width) + 0.5) * s;
    const y = oy + (Math.floor(maze.goal / maze.width) + 0.5) * s;
    const color: Rgb = closed ? [120, 128, 156] : EXIT;
    const glow = c.createRadialGradient(x, y, 0, x, y, s * 1.3);
    glow.addColorStop(0, rgba(color, closed ? 0.12 : 0.5));
    glow.addColorStop(1, rgba(color, 0));
    c.fillStyle = glow;
    c.fillRect(x - s * 1.3, y - s * 1.3, s * 2.6, s * 2.6);
    c.save();
    c.translate(x, y);
    for (let i = 0; i < 4; i++) {
      const k = closed ? 0.32 + i * 0.16 : 1 - ((now * 0.45 + i / 4) % 1);
      const size = s * 0.42 * k;
      c.save();
      c.rotate(now * (closed ? 0 : 0.7) + i * 0.4);
      c.strokeStyle = rgba(color, closed ? 0.5 : Math.min(1, 1.4 - k) * 0.95);
      c.lineWidth = Math.max(1.2, s * 0.06 * k);
      c.strokeRect(-size, -size, size * 2, size * 2);
      c.restore();
    }
    c.fillStyle = closed ? "#6D748E" : "#FFF7D1";
    const core = s * (0.09 + (closed ? 0 : 0.025 * Math.sin(now * 5)));
    c.fillRect(-core, -core, core * 2, core * 2);
    c.restore();
  }

  /** 벽에 막히는 빛. 모퉁이를 돌지 못하고 복도를 따라 뻗는다. */
  private lights({ actors, maze, known }: Scene, ox: number, oy: number, s: number) {
    const c = this.context;
    c.save();
    if (known) {
      // 아직 보지 못한 칸으로는 빛이 새지 않는다. 빛이 곧 아는 곳의 끝이다.
      c.beginPath();
      for (let cell = 0; cell < known.length; cell++) if (known[cell]) c.rect(ox + (cell % maze.width) * s - 0.5, oy + Math.floor(cell / maze.width) * s - 0.5, s + 1, s + 1);
      c.clip();
    }
    c.globalCompositeOperation = "lighter";
    for (const { id, x, y, light, color, hidden } of actors) {
      if (!light || hidden) continue;
      let beam = this.beam.get(id);
      if (!beam) this.beam.set(id, (beam = new Float32Array(440)));
      shine(maze, x, y, light, beam);
      c.beginPath();
      for (let i = 0; i < beam.length; i += 2) c.lineTo(ox + beam[i] * s, oy + beam[i + 1] * s);
      c.closePath();
      const px = ox + x * s;
      const py = oy + y * s;
      const glow = c.createRadialGradient(px, py, 0, px, py, light * s);
      glow.addColorStop(0, rgba(color, 0.36));
      glow.addColorStop(0.3, rgba(color, 0.15));
      glow.addColorStop(1, rgba(color, 0));
      c.fillStyle = glow;
      c.fill();
    }
    c.restore();
  }

  private walls(scene: Scene, ox: number, oy: number, s: number, x0: number, y0: number, x1: number, y1: number) {
    const { maze, known, actors } = scene;
    const { width: W, height: H, open } = maze;
    const c = this.context;
    const mid = [this.width / 2, this.height / 2];
    // 화면 끝의 벽이 0.3칸쯤 바깥으로 눕는다. 멀리서 보면 납작해진다.
    const tall = 1 + Math.min(0.075, (0.3 * s) / Math.max(mid[0], mid[1]));
    const shown = (a: number, b: number) => !known || (a >= 0 && known[a] === 1) || (b >= 0 && known[b] === 1);
    const half = (THICK / 2) * s;
    const tops = new Path2D();
    const facesX = new Path2D();
    const facesY = new Path2D();
    const up = (v: number, axis: 0 | 1) => mid[axis] + (v - mid[axis]) * tall;
    const add = (ax: number, ay: number, bx: number, by: number) => {
      const tx = up(ax, 0);
      const ty = up(ay, 1);
      const ux = up(bx, 0);
      const uy = up(by, 1);
      if (ax > mid[0]) {
        facesX.moveTo(ax, ay);
        facesX.lineTo(tx, ty);
        facesX.lineTo(tx, uy);
        facesX.lineTo(ax, by);
        facesX.closePath();
      } else if (bx < mid[0]) {
        facesX.moveTo(bx, ay);
        facesX.lineTo(ux, ty);
        facesX.lineTo(ux, uy);
        facesX.lineTo(bx, by);
        facesX.closePath();
      }
      if (ay > mid[1]) {
        facesY.moveTo(ax, ay);
        facesY.lineTo(tx, ty);
        facesY.lineTo(ux, ty);
        facesY.lineTo(bx, ay);
        facesY.closePath();
      } else if (by < mid[1]) {
        facesY.moveTo(ax, by);
        facesY.lineTo(tx, uy);
        facesY.lineTo(ux, uy);
        facesY.lineTo(bx, by);
        facesY.closePath();
      }
      tops.roundRect(tx, ty, ux - tx, uy - ty, Math.min(half * 0.7, 4));
    };
    for (let y = y0; y <= y1; y++) {
      let from = -1;
      for (let x = x0; x <= x1; x++) {
        const above = y > 0 && x < W ? (y - 1) * W + x : -1;
        const below = y < H && x < W ? y * W + x : -1;
        const wall = x < x1 && x < W && (above < 0 || below < 0 || !(open[below] & 1)) && shown(above, below);
        if (wall && from < 0) from = x;
        else if (!wall && from >= 0) {
          add(ox + from * s - half, oy + y * s - half, ox + x * s + half, oy + y * s + half);
          from = -1;
        }
      }
    }
    for (let x = x0; x <= x1; x++) {
      let from = -1;
      for (let y = y0; y <= y1; y++) {
        const left = x > 0 && y < H ? y * W + x - 1 : -1;
        const right = x < W && y < H ? y * W + x : -1;
        const wall = y < y1 && y < H && (left < 0 || right < 0 || !(open[right] & 8)) && shown(left, right);
        if (wall && from < 0) from = y;
        else if (!wall && from >= 0) {
          add(ox + x * s - half, oy + from * s - half, ox + x * s + half, oy + y * s + half);
          from = -1;
        }
      }
    }
    c.fillStyle = COLORS.sideX;
    c.fill(facesX);
    c.fillStyle = COLORS.sideY;
    c.fill(facesY);
    const lamps = [
      ...actors.filter(({ light, hidden }) => light && !hidden).map(({ x, y, color, light }) => ({ x, y, color, reach: light, power: 1 })),
      ...(scene.goal && !scene.goalClosed && (!known || known[maze.goal]) ? [{ x: (maze.goal % W) + 0.5, y: Math.floor(maze.goal / W) + 0.5, color: EXIT, reach: 2.4, power: 0.8 }] : []),
    ].map(({ x, y, color, reach, power }) => {
      const glow = (near: number) => {
        const g = c.createRadialGradient(ox + x * s, oy + y * s, 0, ox + x * s, oy + y * s, reach * s);
        g.addColorStop(0, rgba(color, near * power));
        g.addColorStop(0.45, rgba(color, near * power * 0.32));
        g.addColorStop(1, rgba(color, 0));
        return g;
      };
      return { side: glow(0.62), top: glow(0.3), edge: glow(0.95) };
    });
    // 옆면이 빛을 가장 많이 받는다.
    c.globalCompositeOperation = "lighter";
    for (const { side } of lamps) {
      c.fillStyle = side;
      c.fill(facesX);
      c.fill(facesY);
    }
    c.globalCompositeOperation = "source-over";
    // 테두리를 먼저 두껍게 긋고 윗면으로 덮는다. 맞닿은 벽 사이에 이음매가 남지 않는다.
    c.lineJoin = "round";
    c.lineWidth = Math.max(1.8, Math.min(3.4, s * 0.07));
    c.strokeStyle = COLORS.wallEdge;
    c.stroke(tops);
    c.globalCompositeOperation = "lighter";
    for (const { edge } of lamps) {
      c.strokeStyle = edge;
      c.stroke(tops);
    }
    c.globalCompositeOperation = "source-over";
    c.fillStyle = COLORS.wall;
    c.fill(tops);
    c.globalCompositeOperation = "lighter";
    for (const { top } of lamps) {
      c.fillStyle = top;
      c.fill(tops);
    }
    c.globalCompositeOperation = "source-over";
  }

  private token({ x, y, kind, left = 1 }: Token, ox: number, oy: number, s: number, now: number) {
    if (kind === "trace") {
      const { context: c } = this;
      c.strokeStyle = rgba([255, 130, 150], 0.25 + 0.55 * left);
      c.lineWidth = Math.max(1.5, s * 0.045);
      c.setLineDash([s * 0.11, s * 0.08]);
      c.beginPath();
      c.arc(ox + x * s, oy + y * s, s * 0.27, 0, TAU);
      c.stroke();
      c.setLineDash([]);
      return;
    }
    const c = this.context;
    c.save();
    c.translate(ox + x * s, oy + y * s + (kind === "wall" ? 0 : Math.sin(now * 3 + x) * s * 0.04));
    const r = s * 0.2;
    const COLOR: Record<Exclude<Token["kind"], "trace">, Rgb> = { eye: [120, 214, 255], bolt: [255, 227, 110], block: [255, 148, 77], core: [217, 255, 114], wall: [255, 148, 77] };
    const color = COLOR[kind];
    if (kind === "wall") {
      if (left < 0.3 && now % 0.24 < 0.1) {
        c.restore();
        return;
      }
      c.fillStyle = rgba(color, 0.9);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) c.fillRect((i * 0.28 - 0.12) * s, (j * 0.28 - 0.12) * s, s * 0.24, s * 0.24);
      c.restore();
      return;
    }
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, s * 0.6);
    glow.addColorStop(0, rgba(color, 0.45));
    glow.addColorStop(1, rgba(color, 0));
    c.fillStyle = glow;
    c.fillRect(-s * 0.6, -s * 0.6, s * 1.2, s * 1.2);
    c.fillStyle = c.strokeStyle = rgba(color, 1);
    c.lineWidth = Math.max(1.5, s * 0.055);
    c.lineJoin = "round";
    c.beginPath();
    if (kind === "core") {
      c.rotate(now * 1.6);
      c.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
      c.strokeRect(-r * 1.15, -r * 1.15, r * 2.3, r * 2.3);
    } else if (kind === "eye") {
      c.moveTo(-r * 1.3, 0);
      c.quadraticCurveTo(0, -r * 1.35, r * 1.3, 0);
      c.quadraticCurveTo(0, r * 1.35, -r * 1.3, 0);
      c.stroke();
      c.fillRect(-r * 0.35, -r * 0.35, r * 0.7, r * 0.7);
    } else if (kind === "bolt") {
      c.moveTo(r * 0.3, -r * 1.3);
      c.lineTo(-r * 0.8, r * 0.2);
      c.lineTo(0, r * 0.2);
      c.lineTo(-r * 0.3, r * 1.3);
      c.lineTo(r * 0.8, -r * 0.2);
      c.lineTo(0, -r * 0.2);
      c.closePath();
      c.fill();
    } else {
      c.fillRect(-r * 1.1, -r * 0.9, r, r * 0.8);
      c.fillRect(r * 0.05, -r * 0.9, r, r * 0.8);
      c.fillRect(-r * 0.55, r * 0.05, r * 1.1, r * 0.8);
    }
    c.restore();
  }

  private sparks(ox: number, oy: number, s: number, dt: number) {
    const c = this.context;
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - dt * 2.4;
      p.vy *= 1 - dt * 2.4;
      if (p.life <= 0) continue;
      const size = p.size * s;
      c.fillStyle = rgba(p.color, Math.min(1, (p.life / p.full) * 1.4));
      c.fillRect(ox + p.x * s - size / 2, oy + p.y * s - size / 2, size, size);
    }
    this.particles = this.particles.filter(({ life }) => life > 0);
  }

  private shade({ danger = 0 }: Scene) {
    const { context: c, width: w, height: h } = this;
    const edge = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.hypot(w, h) * 0.56);
    edge.addColorStop(0, danger > 0 ? "rgba(255,40,80,0)" : "rgba(4,6,12,0)");
    edge.addColorStop(1, danger > 0 ? `rgba(255,40,80,${(danger * 0.42).toFixed(3)})` : "rgba(4,6,12,0.55)");
    c.fillStyle = edge;
    c.fillRect(0, 0, w, h);
  }

  private pointer({ x, y, color }: Actor, ox: number, oy: number, s: number) {
    const { context: c, width: w, height: h } = this;
    const px = ox + x * s;
    const py = oy + y * s;
    if (px > 0 && px < w && py > 0 && py < h) return;
    const cx = Math.min(w - 22, Math.max(22, px));
    const cy = Math.min(h - 22, Math.max(22, py));
    c.save();
    c.translate(cx, cy);
    c.rotate(Math.atan2(py - cy, px - cx));
    c.fillStyle = rgba(color, 1);
    c.beginPath();
    c.moveTo(12, 0);
    c.lineTo(-6, 9);
    c.lineTo(-2, 0);
    c.lineTo(-6, -9);
    c.closePath();
    c.fill();
    c.restore();
  }

  /** 오른쪽 위의 작은 지도. 제한된 시야에서는 본 칸만 나오고, 모아야 할 조각은 언제나 표시한다. */
  private minimap({ maze, known, seenAt, actors, goal, tokens, gear }: Scene) {
    const { context: c } = this;
    const size = Math.min(132, Math.max(92, this.width * 0.17));
    const k = size / Math.max(maze.width, maze.height);
    const x = this.width - size - 12;
    const y = 12;
    c.fillStyle = "rgba(8,11,20,0.86)";
    c.beginPath();
    c.roundRect(x - 6, y - 6, size + 12, size + 12, 10);
    c.fill();
    c.strokeStyle = "#2B3654";
    c.lineWidth = 1;
    c.stroke();
    c.save();
    c.translate(x, y);
    c.beginPath();
    for (let cell = 0; cell < maze.open.length; cell++) if (known ? known[cell] : seenAt && seenAt[cell] >= 0) c.rect((cell % maze.width) * k, Math.floor(cell / maze.width) * k, k + 0.3, k + 0.3);
    c.fillStyle = known ? "#2A3559" : rgba(EXPLORED, 0.5);
    c.fill();
    if (!known) {
      if (this.map?.maze !== maze) {
        const walls = new Path2D();
        for (let cell = 0; cell < maze.open.length; cell++) {
          const cx = cell % maze.width;
          const cy = Math.floor(cell / maze.width);
          if (!(maze.open[cell] & 1)) {
            walls.moveTo(cx, cy);
            walls.lineTo(cx + 1, cy);
          }
          if (!(maze.open[cell] & 8)) {
            walls.moveTo(cx, cy);
            walls.lineTo(cx, cy + 1);
          }
        }
        walls.rect(0, 0, maze.width, maze.height);
        this.map = { maze, walls };
      }
      c.save();
      c.scale(k, k);
      c.lineWidth = 0.9 / k;
      c.strokeStyle = "#64719B";
      c.stroke(this.map.walls);
      c.restore();
    }
    const spot = (px: number, py: number, color: string, r = 3) => {
      c.fillStyle = color;
      c.fillRect(px * k - r, py * k - r, r * 2, r * 2);
    };
    gear?.kinds.forEach((kind, cell) => {
      const color = GEAR_DOT[kind];
      if (color) spot((cell % maze.width) + 0.5, Math.floor(cell / maze.width) + 0.5, color, 2);
    });
    for (const token of tokens ?? []) if (token.kind === "core") spot(token.x, token.y, "#D9FF72", 1.5);
    if (goal && (!known || known[maze.goal])) spot((maze.goal % maze.width) + 0.5, Math.floor(maze.goal / maze.width) + 0.5, rgba(EXIT, 1));
    for (const { x: ax, y: ay, color, hidden } of [...actors].reverse()) if (!hidden) spot(ax, ay, rgba(color, 1));
    c.restore();
  }
}
