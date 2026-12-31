import { createRandom } from "../../../../engines/random.ts";
import { H, W, type Item, type Level, type Look, type Theme } from "../../../../engines/ink/level.ts";
import type { P } from "../../../../engines/ink/geometry.ts";
import { star } from "./octo.ts";

/** 세계의 미터를 화면의 점으로. y는 위로 커진다. */
export interface Frame {
  /** 화면의 크기(px). */
  w: number;
  h: number;
  s: number;
  /** 세계의 왼쪽 아래가 놓이는 화면의 자리. */
  ox: number;
  oy: number;
}
export const X = (f: Frame, x: number) => f.ox + x * f.s;
export const Y = (f: Frame, y: number) => f.oy - y * f.s;
export const frameFor = (w: number, h: number, top = 0, bottom = 0, left = 0, right = 0): Frame => {
  const s = Math.max(4, Math.min((w - left - right) / W, (h - top - bottom) / H));
  return { w, h, s, ox: left + (w - left - right - W * s) / 2, oy: top + (h - top - bottom + H * s) / 2 };
};
type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

export interface Palette {
  sky: [string, string, string];
  sun: string;
  far: string;
  mid: string;
  near: string;
  tree: string;
  soil: [string, string];
  soilLine: string;
  grass: string;
  grassLight: string;
  grassDark: string;
  cloud: string;
  shade: string;
  /** 모든 것 위에 얇게 덮는 빛. */
  wash: string;
}
export const PALETTES: Record<Theme, Palette> = {
  meadow: { sky: ["#8FD2FF", "#C4EAFF", "#FFF3D6"], sun: "#FFF3B8", far: "#A9CFEA", mid: "#A5DBC0", near: "#93D08E", tree: "#6DBB7C", soil: ["#D79A62", "#8E5437"], soilLine: "#5E3324", grass: "#8FCF54", grassLight: "#C4EC7C", grassDark: "#5A9B3C", cloud: "#FFFFFF", shade: "#C9DEF2", wash: "rgba(255,236,190,.10)" },
  dusk: { sky: ["#FF9E8A", "#FFCB9A", "#FFF0CF"], sun: "#FFE79A", far: "#D99BB0", mid: "#E7A98C", near: "#D8A35E", tree: "#C07E57", soil: ["#C77E63", "#7A3F45"], soilLine: "#512838", grass: "#E0B04A", grassLight: "#FFDF87", grassDark: "#A8702E", cloud: "#FFF4E8", shade: "#F2BBA8", wash: "rgba(255,170,120,.10)" },
  sky: { sky: ["#6FB4F5", "#A9DEFF", "#EAF8FF"], sun: "#FFFFFF", far: "#C6E4FA", mid: "#D9EEFC", near: "#EAF6FF", tree: "#B9DDF6", soil: ["#C9A6E0", "#7D62AE"], soilLine: "#4B3A78", grass: "#7FD3C0", grassLight: "#C3F4E4", grassDark: "#429A90", cloud: "#FFFFFF", shade: "#BBD9F2", wash: "rgba(210,235,255,.10)" },
  storm: { sky: ["#3E4F7E", "#6B7FAE", "#C9BFD0"], sun: "#E8E2FF", far: "#5D6C99", mid: "#5F7D93", near: "#5B8577", tree: "#3F6A66", soil: ["#8D6B70", "#4A3448"], soilLine: "#2E2135", grass: "#6FA06B", grassLight: "#A6CF8E", grassDark: "#3F6A50", cloud: "#8B93B8", shade: "#5B648F", wash: "rgba(60,70,130,.12)" },
  dream: { sky: ["#1D1B4F", "#46358F", "#C77FC4"], sun: "#FFF4D6", far: "#4B3F97", mid: "#6A4FAE", near: "#8661BD", tree: "#5B3F9E", soil: ["#8F7BE0", "#4B3A9C"], soilLine: "#281F63", grass: "#F0A4D8", grassLight: "#FFD3F0", grassDark: "#B163AE", cloud: "#D9C9FF", shade: "#9A86E0", wash: "rgba(180,120,255,.08)" },
};

function ridge(c: Ctx, f: Frame, seed: number, base: number, high: number, step: number, color: string | CanvasGradient, peaked: boolean) {
  const r = createRandom(seed);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, f.h);
  const n = Math.ceil(f.w / step) + 2;
  let before = base - r() * high;
  c.lineTo(0, before);
  for (let i = 1; i <= n; i++) {
    const y = base - (0.25 + r() * 0.75) * high * (i % 2 ? 1 : 0.35);
    const x = i * step;
    if (peaked) {
      c.lineTo(x - step * 0.12, y + 3);
      c.quadraticCurveTo(x, y - 6, x + step * 0.12, y + 5);
    } else c.bezierCurveTo(x - step * 0.6, before, x - step * 0.4, y, x, y);
    before = y;
  }
  c.lineTo(f.w + step, f.h);
  c.closePath();
  c.fill();
}
export function puff(c: Ctx, x: number, y: number, s: number, light: string, shade: string, seed = 1) {
  const r = createRandom(seed);
  const lumps = Array.from({ length: 6 }, (_, i) => [(i - 2.5) * 0.36 + (r() - 0.5) * 0.12, -Math.sin(((i + 0.5) / 6) * Math.PI) * (0.26 + r() * 0.16), 0.3 + r() * 0.12 + Math.sin(((i + 0.5) / 6) * Math.PI) * 0.12]);
  const draw = (dy: number, k: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    for (const [a, b, q] of lumps) {
      c.moveTo(x + a * s + q * s * k, y + (b + dy) * s);
      c.arc(x + a * s, y + (b + dy) * s, q * s * k, 0, TAU);
    }
    c.roundRect(x - s * 1.12, y - s * 0.12 + dy * s, s * 2.24, s * 0.36, s * 0.18);
    c.fill();
  };
  draw(0.07, 1, shade);
  draw(-0.02, 0.94, light);
}
function tree(c: Ctx, x: number, y: number, s: number, color: string, trunk: string, round: boolean) {
  c.fillStyle = trunk;
  c.fillRect(x - s * 0.06, y - s * 0.4, s * 0.12, s * 0.42);
  c.fillStyle = color;
  c.beginPath();
  if (round) {
    c.arc(x, y - s * 0.72, s * 0.36, 0, TAU);
    c.arc(x - s * 0.24, y - s * 0.52, s * 0.24, 0, TAU);
    c.arc(x + s * 0.24, y - s * 0.54, s * 0.26, 0, TAU);
  } else
    for (const k of [0, 0.26, 0.5]) {
      c.moveTo(x - s * (0.36 - k * 0.3), y - s * (0.28 + k));
      c.quadraticCurveTo(x, y - s * (0.2 + k), x + s * (0.36 - k * 0.3), y - s * (0.28 + k));
      c.lineTo(x, y - s * (0.82 + k * 0.9));
      c.closePath();
    }
  c.fill();
}

/** 하늘. 구름은 움직이므로 따로 그린다. */
export function paintSky(c: Ctx, f: Frame, theme: Theme) {
  const p = PALETTES[theme];
  const g = c.createLinearGradient(0, 0, 0, f.h);
  p.sky.forEach((s, i) => g.addColorStop([0, 0.5, 0.95][i], s));
  c.fillStyle = g;
  c.fillRect(0, 0, f.w, f.h);
  const [sx, sy] = [f.w * 0.82, f.h * 0.16];
  const big = Math.min(f.w, f.h);
  const glow = c.createRadialGradient(sx, sy, big * 0.03, sx, sy, big * 0.5);
  glow.addColorStop(0, p.sun);
  glow.addColorStop(0.12, `${p.sun}99`);
  glow.addColorStop(1, `${p.sun}00`);
  c.fillStyle = glow;
  c.fillRect(0, 0, f.w, f.h);
  if (theme === "dream") {
    const r = createRandom(3);
    c.fillStyle = "#fff";
    for (let i = 0; i < 90; i++) {
      c.globalAlpha = 0.25 + r() * 0.7;
      star(c, r() * f.w, r() * f.h * 0.7, 0.8 + r() * 2.4, 0, 4, 0.35);
      c.fill();
    }
    c.globalAlpha = 1;
    // 달
    c.fillStyle = "#FFF4D6";
    c.beginPath();
    c.arc(sx, sy, big * 0.07, 0, TAU);
    c.fill();
    c.fillStyle = "#EBD9AE";
    for (const [x, y, q] of [[-0.3, -0.2, 0.2], [0.3, 0.25, 0.26], [0.1, -0.5, 0.12]]) {
      c.beginPath();
      c.arc(sx + x * big * 0.07, sy + y * big * 0.07, q * big * 0.07, 0, TAU);
      c.fill();
    }
  } else if (theme !== "storm") {
    c.fillStyle = p.sun;
    c.beginPath();
    c.arc(sx, sy, big * 0.05, 0, TAU);
    c.fill();
    // 붓으로 그은 햇살
    c.strokeStyle = p.sun;
    c.globalAlpha = 0.5;
    c.lineCap = "round";
    c.lineWidth = big * 0.008;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.1;
      const [r0, r1] = [big * 0.068, big * (i % 2 ? 0.086 : 0.098)];
      c.beginPath();
      c.moveTo(sx + Math.cos(a) * r0, sy + Math.sin(a) * r0);
      c.lineTo(sx + Math.cos(a) * r1, sy + Math.sin(a) * r1);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
}
/** 먼 산에서 가까운 언덕까지. */
export function paintHills(c: Ctx, f: Frame, theme: Theme) {
  const p = PALETTES[theme];
  const base = f.oy - f.s * 2.2;
  const fade = (a: string, y0: number, y1: number) => {
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, a);
    g.addColorStop(1, `${p.sky[2]}`);
    return g;
  };
  if (theme === "sky") {
    // 구름 바다
    [[0.62, 1.5, p.far, 11], [0.74, 1.9, p.mid, 12], [0.88, 2.4, p.near, 13]].forEach(([y, s, color, seed], k) => {
      const r = createRandom(seed as number);
      const big = f.s * (s as number);
      for (let x = -big; x < f.w + big; x += big * 1.25) puff(c, x + r() * big * 0.4, f.h * (y as number) + r() * big * 0.2, big, color as string, p.shade, (seed as number) + k + Math.round(x));
      c.fillStyle = color as string;
      c.fillRect(0, f.h * (y as number) + big * 0.02, f.w, f.h);
    });
    return;
  }
  ridge(c, f, 21, base - f.s * 1.6, f.s * 3, f.s * 1.9, fade(p.far, base - f.s * 4.4, base), true);
  // 눈 덮인 봉우리의 붓 자국 대신 앞쪽 산을 하나 더 겹친다.
  c.globalAlpha = 0.75;
  ridge(c, f, 5, base - f.s * 0.9, f.s * 1.9, f.s * 1.35, fade(p.mid, base - f.s * 2.8, base + f.s), true);
  c.globalAlpha = 1;
  ridge(c, f, 9, base - f.s * 0.2, f.s * 1.3, f.s * 2.6, fade(p.near, base - f.s * 1.5, base + f.s * 2.4), false);
  const r = createRandom(17);
  for (let x = -f.s; x < f.w + f.s; x += f.s * (0.5 + r() * 0.9)) tree(c, x, base + f.s * (0.15 + r() * 0.5), f.s * (0.5 + r() * 0.45), p.tree, p.soilLine, r() < 0.55);
  ridge(c, f, 14, base + f.s * 0.75, f.s * 0.6, f.s * 2.1, p.near, false);
  if (theme === "meadow" || theme === "dusk") {
    // 언덕 위의 작은 집
    const [x, y, s] = [f.w * 0.17, base + f.s * 0.45, f.s * 0.62];
    c.fillStyle = "#FFF6E4";
    c.fillRect(x - s * 0.5, y - s * 0.62, s, s * 0.72);
    c.fillStyle = "#EF7A6D";
    c.beginPath();
    c.moveTo(x - s * 0.68, y - s * 0.58);
    c.lineTo(x, y - s * 1.12);
    c.lineTo(x + s * 0.68, y - s * 0.58);
    c.fill();
    c.fillStyle = "#6F86C9";
    c.fillRect(x - s * 0.28, y - s * 0.42, s * 0.2, s * 0.2);
    c.fillStyle = "#B4774E";
    c.fillRect(x + s * 0.06, y - s * 0.4, s * 0.22, s * 0.5);
  }
}

const top = (a: P, b: P) => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return (b[0] - a[0]) / long;
};
const area = (p: readonly P[]) => p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0);

function outline(f: Frame, p: readonly P[], soft: number) {
  const path = new Path2D();
  const n = p.length;
  const at = (i: number) => p[((i % n) + n) % n];
  for (let i = 0; i < n; i++) {
    const [a, b, d] = [at(i - 1), at(i), at(i + 1)];
    const cut = (q: P) => {
      const long = Math.hypot(q[0] - b[0], q[1] - b[1]);
      const k = Math.min(soft, long / 2) / long;
      return [X(f, b[0] + (q[0] - b[0]) * k), Y(f, b[1] + (q[1] - b[1]) * k)] as const;
    };
    const [from, to] = [cut(a), cut(d)];
    if (i) path.lineTo(...from);
    else path.moveTo(...from);
    path.quadraticCurveTo(X(f, b[0]), Y(f, b[1]), ...to);
  }
  path.closePath();
  return path;
}
/** 지형 하나. 두께와 결이 있는 찰흙처럼 칠한다. */
export function paintLand(c: Ctx, f: Frame, item: Extract<Item, { t: "land" }>, theme: Theme, seed: number) {
  const pal = PALETTES[theme];
  const { s } = f;
  // 시계 반대 방향으로 통일해야 윗변을 고를 수 있다.
  const turned = area(item.p) > 0 ? item.p : [...item.p].reverse();
  // 옆으로 긴 화면에서 땅의 끝이 드러나지 않게, 밖으로 이어지는 땅은 더 길게 그린다.
  const p = turned.map(([x, y]): P => [x <= -6.9 ? -20 : x >= 16.9 ? 30 : x, y]);
  const r = createRandom(seed * 77 + 5);
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.max(-20, Math.min(...xs)), Math.min(30, Math.max(...xs)), Math.max(-1.5, Math.min(...ys)), Math.max(...ys)];
  const body = outline(f, p, item.look === "stone" ? 0.05 : 0.1);
  c.save();
  c.lineJoin = c.lineCap = "round";
  // 뒤쪽 그늘
  c.save();
  c.shadowColor = "rgba(38,34,72,.28)";
  c.shadowBlur = s * 0.35;
  c.shadowOffsetY = s * 0.12;
  c.fillStyle = pal.soil[1];
  c.fill(body);
  c.restore();
  const stone = item.look === "stone";
  const wood = item.look === "wood";
  const [a, b, line] = stone ? ["#C9CEDC", "#7C86A6", "#474F70"] : wood ? ["#E3B277", "#A66E3F", "#5F3A20"] : [pal.soil[0], pal.soil[1], pal.soilLine];
  const g = c.createLinearGradient(0, Y(f, y1), 0, Y(f, Math.max(y0, y1 - 5)));
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  c.fillStyle = g;
  c.fill(body);
  c.save();
  c.clip(body);
  const count = Math.min(420, Math.round((x1 - x0) * (y1 - y0) * (stone ? 0 : 5)));
  if (stone) {
    // 쌓은 돌
    c.lineWidth = s * 0.035;
    for (let y = y0, row = 0; y < y1 + 0.4; y += 0.42, row++)
      for (let x = x0 - (row % 2) * 0.35; x < x1; x += 0.72) {
        const w = 0.72 + (r() - 0.5) * 0.08;
        c.fillStyle = r() < 0.5 ? "rgba(255,255,255,.14)" : "rgba(60,70,110,.12)";
        c.strokeStyle = "rgba(60,68,104,.38)";
        c.beginPath();
        c.roundRect(X(f, x) + 1, Y(f, y + 0.42) + 1, w * s - 2, 0.42 * s - 2, s * 0.09);
        c.fill();
        c.stroke();
        c.strokeStyle = "rgba(255,255,255,.4)";
        c.lineWidth = s * 0.022;
        c.beginPath();
        c.moveTo(X(f, x) + s * 0.1, Y(f, y + 0.42) + s * 0.05);
        c.lineTo(X(f, x + w) - s * 0.14, Y(f, y + 0.42) + s * 0.05);
        c.stroke();
        c.lineWidth = s * 0.035;
      }
  } else {
    // 흙의 층과 박힌 자갈, 붓 자국
    c.strokeStyle = "rgba(255,230,190,.16)";
    for (let k = 0; k < 7; k++) {
      const y = y1 - 0.55 - k * 0.62;
      c.lineWidth = s * (0.05 + r() * 0.07);
      c.beginPath();
      for (let x = x0; x <= x1; x += 0.5) c.lineTo(X(f, x), Y(f, y + Math.sin(x * 1.3 + k * 2) * 0.1 + Math.sin(x * 0.5 + k) * 0.12));
      c.stroke();
    }
    for (let i = 0; i < count; i++) {
      const [x, y] = [x0 + r() * (x1 - x0), y0 + r() * (y1 - y0)];
      const q = r();
      if (q < 0.13) {
        const [rw, rh] = [0.08 + r() * 0.13, 0.06 + r() * 0.08];
        c.fillStyle = "rgba(70,36,30,.35)";
        c.beginPath();
        c.ellipse(X(f, x), Y(f, y) + s * 0.025, rw * s, rh * s, r() - 0.5, 0, TAU);
        c.fill();
        c.fillStyle = q < 0.06 ? "#E9C79E" : "#B9896A";
        c.beginPath();
        c.ellipse(X(f, x), Y(f, y), rw * s, rh * s * 0.92, r() - 0.5, 0, TAU);
        c.fill();
        c.fillStyle = "rgba(255,255,255,.4)";
        c.beginPath();
        c.ellipse(X(f, x) - rw * s * 0.25, Y(f, y) - rh * s * 0.35, rw * s * 0.4, rh * s * 0.22, 0, 0, TAU);
        c.fill();
      } else {
        c.strokeStyle = q < 0.55 ? "rgba(80,40,30,.18)" : "rgba(255,226,186,.22)";
        c.lineWidth = s * 0.02;
        c.beginPath();
        c.moveTo(X(f, x), Y(f, y));
        c.lineTo(X(f, x) + s * (0.05 + r() * 0.1), Y(f, y) - s * r() * 0.03);
        c.stroke();
      }
    }
  }
  // 안쪽 가장자리의 그늘이 두께를 만든다.
  c.strokeStyle = "rgba(48,20,40,.22)";
  c.lineWidth = s * 0.3;
  c.stroke(body);
  c.restore();
  c.strokeStyle = line;
  c.lineWidth = Math.max(1.5, s * 0.045);
  c.stroke(body);
  if (stone) {
    // 윗변의 이끼
    c.strokeStyle = pal.grass;
    c.lineWidth = s * 0.07;
    for (let i = 0; i < p.length; i++) {
      const [a1, b1] = [p[(i + 1) % p.length], p[i]];
      if (top(a1, b1) < 0.8) continue;
      c.beginPath();
      c.moveTo(X(f, a1[0]) + s * 0.03, Y(f, a1[1]));
      c.lineTo(X(f, b1[0]) - s * 0.03, Y(f, b1[1]));
      c.stroke();
    }
  } else if (!wood) grass(c, f, p, pal, r);
  c.restore();
}
/** 위를 보는 변에만 풀을 덮는다. 물결 모양 자락과 풀잎, 꽃이 함께 자란다. */
function grass(c: Ctx, f: Frame, p: readonly P[], pal: Palette, r: ReturnType<typeof createRandom>) {
  const { s } = f;
  const runs: P[][] = [];
  const n = p.length;
  const up = p.map((a, i) => top(a, p[(i + 1) % n]) < -0.42);
  const first = up.findIndex((v, i) => v && !up[(i - 1 + n) % n]);
  if (first < 0) return;
  for (let k = 0; k < n; k++) {
    const i = (first + k) % n;
    if (!up[i]) continue;
    if (!up[(i - 1 + n) % n]) runs.push([p[i]]);
    runs[runs.length - 1].push(p[(i + 1) % n]);
  }
  for (const run of runs) {
    const line = run.reverse();
    const along: { x: number; y: number; nx: number; ny: number }[] = [];
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const parts = Math.max(1, Math.round(long / 0.16));
      for (let k = i > 1 ? 1 : 0; k <= parts; k++) along.push({ x: a[0] + ((b[0] - a[0]) * k) / parts, y: a[1] + ((b[1] - a[1]) * k) / parts, nx: (b[1] - a[1]) / long, ny: -(b[0] - a[0]) / long });
    }
    const skirt = (depth: number, wave: number) => {
      c.beginPath();
      along.forEach((q, i) => (i ? c.lineTo(X(f, q.x), Y(f, q.y + 0.03)) : c.moveTo(X(f, q.x), Y(f, q.y + 0.03))));
      for (let i = along.length - 1; i >= 0; i--) {
        const q = along[i];
        const d = depth + (i % 2 ? wave : -wave * 0.3) + Math.sin(i * 1.7) * 0.025;
        const [x, y] = [X(f, q.x + q.nx * d), Y(f, q.y + q.ny * d)];
        if (i === along.length - 1) c.lineTo(x, y);
        else {
          const u = along[i + 1];
          c.quadraticCurveTo(X(f, (q.x + u.x) / 2 + q.nx * (d + 0.05)), Y(f, (q.y + u.y) / 2 + q.ny * (d + 0.05)), x, y);
        }
      }
      c.closePath();
    };
    c.save();
    c.translate(0, s * 0.045);
    skirt(0.26, 0.07);
    c.fillStyle = "rgba(48,22,40,.28)";
    c.fill();
    c.restore();
    skirt(0.25, 0.07);
    c.fillStyle = pal.grass;
    c.fill();
    c.strokeStyle = pal.grassDark;
    c.lineWidth = Math.max(1, s * 0.03);
    c.stroke();
    skirt(0.1, 0.03);
    c.fillStyle = pal.grassLight;
    c.globalAlpha = 0.8;
    c.fill();
    c.globalAlpha = 1;
    for (const q of along) {
      if (q.x < -7 || q.x > 17) continue;
      const k = r();
      const [x, y] = [X(f, q.x), Y(f, q.y + 0.02)];
      if (k < 0.34) {
        c.strokeStyle = k < 0.17 ? pal.grassDark : pal.grass;
        c.lineWidth = s * 0.035;
        for (const lean of [-0.07, 0, 0.08]) {
          c.beginPath();
          c.moveTo(x + lean * s * 0.5, y);
          c.quadraticCurveTo(x + lean * s * 0.5, y - s * 0.08, x + lean * s * 1.5, y - s * (0.1 + r() * 0.09));
          c.stroke();
        }
      } else if (k < 0.4) {
        const color = ["#FFFFFF", "#FFD65C", "#FF9FB2"][r.int(3)];
        c.strokeStyle = pal.grassDark;
        c.lineWidth = s * 0.025;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x, y - s * 0.15);
        c.stroke();
        c.fillStyle = color;
        for (let i = 0; i < 5; i++) {
          c.beginPath();
          c.arc(x + Math.cos((i / 5) * TAU) * s * 0.045, y - s * 0.18 + Math.sin((i / 5) * TAU) * s * 0.045, s * 0.034, 0, TAU);
          c.fill();
        }
        c.fillStyle = "#F0A13A";
        c.beginPath();
        c.arc(x, y - s * 0.18, s * 0.028, 0, TAU);
        c.fill();
      }
    }
  }
}
/** 구름 발판. */
function paintCloudLand(c: Ctx, f: Frame, item: Extract<Item, { t: "land" }>, theme: Theme, seed: number) {
  const r = createRandom(seed);
  const xs = item.p.map((q) => q[0]);
  const ys = item.p.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pal = PALETTES[theme];
  for (const [dy, color] of [[0.1, pal.shade], [0, "#FFFFFF"]] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(X(f, x0), Y(f, y1) + dy * f.s, (x1 - x0) * f.s, (y1 - y0) * f.s, f.s * 0.2);
    const q = createRandom(seed);
    for (let x = x0 + 0.15; x < x1; x += 0.34) {
      const rr = 0.2 + q() * 0.14;
      c.moveTo(X(f, x) + rr * f.s, Y(f, y0));
      c.arc(X(f, x), Y(f, y0) + dy * f.s, rr * f.s, 0, TAU);
    }
    c.fill();
  }
  void r;
}
let grain: HTMLCanvasElement | OffscreenCanvas | null = null;
/** 종이의 결. 움직이지 않는 층에 한 번만 구워 넣는다. */
function paper(c: Ctx, w: number, h: number) {
  if (!grain) {
    grain = document.createElement("canvas");
    grain.width = grain.height = 192;
    const g = grain.getContext("2d") as Ctx;
    const data = g.createImageData(192, 192);
    const r = createRandom(8);
    for (let i = 0; i < data.data.length; i += 4) {
      const v = r() < 0.5 ? 0 : 255;
      data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
      data.data[i + 3] = r() * 13;
    }
    g.putImageData(data, 0, 0);
  }
  c.fillStyle = c.createPattern(grain as HTMLCanvasElement, "repeat")!;
  c.fillRect(0, 0, w, h);
}
/** 언덕과 지형을 한 장에 굽는다. 바탕은 비어 있어 뒤로 구름이 지나간다. */
export function paintScene(c: Ctx, f: Frame, level: Level) {
  paintHills(c, f, level.theme);
  const pal = PALETTES[level.theme];
  c.save();
  c.globalCompositeOperation = "source-atop";
  c.fillStyle = pal.wash;
  c.fillRect(0, 0, f.w, f.h);
  c.restore();
  let i = 1;
  const lands = level.items.filter((l): l is Extract<Item, { t: "land" }> => l.t === "land");
  for (const look of ["stone", "wood", "cloud", "earth"] as Look[])
    for (const l of lands) if (l.look === look) (look === "cloud" ? paintCloudLand : paintLand)(c, f, l, level.theme, i++);
  c.save();
  c.globalCompositeOperation = "source-atop";
  paper(c, f.w, f.h);
  c.restore();
}
