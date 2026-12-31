import { BONES, J, N, PART, RADIUS, SEEN, handOf, headOf, torsoOf, type Body, type Joint } from "@/engines/laser/body";
import { C, fade, type Ctx, type View } from "./palette";

const TAU = Math.PI * 2;
/** 몸을 그리는 세 가지 방법. */
export type Look = "avatar" | "skeleton" | "camera";
export interface Paint {
  /** 노려지는 곳. PART를 더한 값. */
  aimed: number;
  heat: number;
  /** 맞은 뒤 깜빡임 0~1. */
  hurt: number;
  ghost: boolean;
  shield: number;
  time: number;
  tint?: string;
}
const px = (v: View, b: Body, j: number): [number, number] => [v.x + b.p[j * 2] * v.k, v.y + b.p[j * 2 + 1] * v.k];

function limb(c: Ctx, v: View, b: Body, from: Joint, to: Joint, width: number, skin: string, trim: string, taper = 0.82) {
  const [i, j] = [J[from], J[to]];
  const sure = Math.min(b.c[i], b.c[j]);
  if (sure < 0.05) return;
  const [ax, ay] = px(v, b, i);
  const [bx, by] = px(v, b, j);
  const d = Math.hypot(bx - ax, by - ay) || 1;
  const [nx, ny] = [-(by - ay) / d, (bx - ax) / d];
  const [r1, r2] = [width * v.k, width * taper * v.k];
  const a = Math.atan2(by - ay, bx - ax);
  c.globalAlpha = Math.min(1, sure * 1.4);
  c.beginPath();
  c.arc(ax, ay, r1, a + Math.PI / 2, a - Math.PI / 2);
  c.arc(bx, by, r2, a - Math.PI / 2, a + Math.PI / 2);
  c.closePath();
  const g = c.createLinearGradient(ax + nx * r1, ay + ny * r1, ax - nx * r1, ay - ny * r1);
  g.addColorStop(0, "#5D6C86");
  g.addColorStop(0.22, skin);
  g.addColorStop(1, "#0B111D");
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = trim;
  c.lineWidth = Math.max(1.5, v.k * 0.014);
  c.stroke();
  // 팔다리를 감은 띠
  c.beginPath();
  for (const t of [0.3, 0.72]) {
    const r = (r1 + (r2 - r1) * t) * 0.98;
    const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t];
    c.moveTo(x + nx * r, y + ny * r);
    c.lineTo(x - nx * r, y - ny * r);
  }
  c.strokeStyle = fade(C.me, 0.85);
  c.lineWidth = Math.max(2, v.k * 0.022);
  c.stroke();
  c.globalAlpha = 1;
}
function knob(c: Ctx, x: number, y: number, r: number, fill: string, line: string) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = line;
  c.lineWidth = Math.max(1.5, r * 0.18);
  c.stroke();
}

/** 잠입복을 입은 요원. 몸의 굵기는 판정에 쓰는 도형과 같은 값에서 나온다. */
export function drawAvatar(c: Ctx, v: View, b: Body, p: Paint) {
  const { k } = v;
  const suit = p.hurt > 0.5 ? "#7A1B2C" : "#26324A";
  const line = (part: number) => (p.aimed & part ? fade(C.warn, 0.5 + 0.5 * p.heat) : "#8FA3C4");
  c.save();
  c.lineJoin = c.lineCap = "round";
  if (p.ghost) c.globalAlpha = 0.45;
  for (const s of ["L", "R"] as const) {
    limb(c, v, b, `hip${s}`, `knee${s}`, RADIUS.thigh, suit, line(PART.legs));
    limb(c, v, b, `knee${s}`, `ankle${s}`, RADIUS.calf, suit, line(PART.legs), 0.75);
    if (b.c[J[`ankle${s}`]] > 0.1) {
      const [x, y] = px(v, b, J[`ankle${s}`]);
      c.beginPath();
      c.ellipse(x + (s === "L" ? -1 : 1) * 0.05 * k, y + 0.08 * k, 0.19 * k, 0.1 * k, 0, 0, TAU);
      c.fillStyle = "#0E1524";
      c.fill();
      c.strokeStyle = C.me;
      c.lineWidth = k * 0.02;
      c.stroke();
    }
  }
  const chest = b.c[J.shoulderL] > 0.05 && b.c[J.shoulderR] > 0.05;
  if (chest && b.c[J.kneeL] < 0.05 && b.c[J.kneeR] < 0.05) seat(c, v, b);
  if (chest) torso(c, v, b, suit, line(PART.torso));
  head(c, v, b, p, line(PART.head));
  for (const s of ["L", "R"] as const) {
    limb(c, v, b, `shoulder${s}`, `elbow${s}`, RADIUS.upper, suit, line(PART.arms), 0.86);
    limb(c, v, b, `elbow${s}`, `wrist${s}`, RADIUS.fore, suit, line(PART.arms), 0.8);
    const [sx, sy] = px(v, b, J[`shoulder${s}`]);
    if (b.c[J[`shoulder${s}`]] > 0.05) {
      knob(c, sx, sy, 0.17 * k, "#1B263B", line(PART.torso));
      c.beginPath();
      c.arc(sx, sy, 0.105 * k, s === "L" ? 2.2 : -1, s === "L" ? 4.2 : 1);
      c.strokeStyle = C.me;
      c.lineWidth = k * 0.026;
      c.stroke();
    }
    const h = handOf(b, s);
    if (h) {
      const [x, y] = [v.x + h[0] * k, v.y + h[1] * k];
      c.globalAlpha = Math.min(1, b.c[J[`wrist${s}`]] * 1.4) * (p.ghost ? 0.45 : 1);
      knob(c, x, y, RADIUS.hand * k, "#121A2B", p.aimed & PART.hands ? C.warn : C.me);
      knob(c, x, y, RADIUS.hand * 0.42 * k, C.me, C.me);
      c.globalAlpha = p.ghost ? 0.45 : 1;
    }
  }
  c.restore();
  if (p.shield > 0) bubble(c, v, b, p);
}

/** 앉아서 하면 다리가 없으므로 떠 있는 받침을 그린다. 세로로 긴 화면에서만 보인다. */
function seat(c: Ctx, v: View, b: Body) {
  const t = torsoOf(b, new Float64Array(8));
  const [x, y] = [v.x + ((t[4] + t[6]) / 2) * v.k, v.y + ((t[5] + t[7]) / 2) * v.k];
  if (y > v.h + v.k * 0.4) return;
  const glow = c.createRadialGradient(x, y + v.k * 0.28, 0, x, y + v.k * 0.28, v.k * 0.95);
  glow.addColorStop(0, fade(C.me, 0.4));
  glow.addColorStop(1, fade(C.me, 0));
  c.fillStyle = glow;
  c.fillRect(x - v.k, y - v.k * 0.2, v.k * 2, v.k * 1.2);
  for (const [dy, r, fill] of [[0.2, 0.66, "#0B111D"], [0.1, 0.72, "#1C2740"], [0, 0.6, "#31415F"]] as const) {
    c.beginPath();
    c.ellipse(x, y + dy * v.k, r * v.k, r * 0.24 * v.k, 0, 0, TAU);
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = dy === 0.1 ? C.me : "#8FA3C4";
    c.lineWidth = Math.max(1.5, v.k * 0.018);
    c.stroke();
  }
}

function torso(c: Ctx, v: View, b: Body, suit: string, line: string) {
  const { k } = v;
  const t = torsoOf(b, new Float64Array(8));
  const q = Array.from(t, (n, i) => (i % 2 ? v.y : v.x) + n * k);
  const mid = [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2];
  const low = [(q[4] + q[6]) / 2, (q[5] + q[7]) / 2];
  const at = (s: number, d: number): [number, number] => {
    const [x, y] = [mid[0] + (low[0] - mid[0]) * d, mid[1] + (low[1] - mid[1]) * d];
    const wide = (Math.hypot(q[2] - q[0], q[3] - q[1]) / 2) * (1 - 0.34 * Math.min(1, d * 1.5) + 0.12 * Math.max(0, d - 0.65));
    const a = Math.atan2(q[3] - q[1], q[2] - q[0]) * (1 - d);
    return [x + Math.cos(a) * wide * s, y + Math.sin(a) * wide * s];
  };
  c.beginPath();
  c.moveTo(...at(-0.36, -0.1));
  c.lineTo(...at(-1.04, 0));
  c.quadraticCurveTo(...at(-1.12, 0.28), ...at(-0.98, 0.62));
  c.lineTo(...at(-1, 1));
  c.lineTo(...at(1, 1));
  c.lineTo(...at(0.98, 0.62));
  c.quadraticCurveTo(...at(1.12, 0.28), ...at(1.04, 0));
  c.lineTo(...at(0.36, -0.1));
  c.closePath();
  const g = c.createLinearGradient(...at(-1, 0), ...at(1, 0.4));
  g.addColorStop(0, "#5B6B88");
  g.addColorStop(0.18, suit);
  g.addColorStop(0.75, "#141C2C");
  g.addColorStop(1, "#0A0F1A");
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = line;
  c.lineWidth = Math.max(1.5, k * 0.016);
  c.stroke();
  // 가슴의 판과 심장부
  c.beginPath();
  for (const s of [-1, 1]) {
    c.moveTo(...at(s * 0.14, 0.05));
    c.lineTo(...at(s * 0.82, 0.07));
    c.lineTo(...at(s * 0.84, 0.3));
    c.lineTo(...at(s * 0.2, 0.42));
    c.closePath();
  }
  c.fillStyle = "rgba(120,146,190,.2)";
  c.fill();
  c.strokeStyle = "rgba(160,184,222,.5)";
  c.lineWidth = Math.max(1, k * 0.009);
  c.stroke();
  c.beginPath();
  for (const s of [-1, 1]) {
    c.moveTo(...at(s * 0.86, 0.36));
    c.lineTo(...at(s * 0.3, 0.56));
    c.lineTo(...at(s * 0.3, 1));
  }
  c.strokeStyle = C.me;
  c.lineWidth = Math.max(2, k * 0.022);
  c.stroke();
  const [hx, hy] = at(0, 0.24);
  knob(c, hx, hy, 0.085 * k, "#0B111D", C.me);
  knob(c, hx, hy, 0.034 * k, C.white, C.me);
}

function head(c: Ctx, v: View, b: Body, p: Paint, line: string) {
  if (b.c[J.nose] < 0.05) return;
  const { k } = v;
  const [wx, wy] = headOf(b);
  const [x, y] = [v.x + wx * k, v.y + wy * k];
  const [nx] = px(v, b, J.nose);
  const tilt = b.c[J.earL] > 0.2 && b.c[J.earR] > 0.2 ? Math.atan2(b.p[J.earR * 2 + 1] - b.p[J.earL * 2 + 1], b.p[J.earR * 2] - b.p[J.earL * 2]) : 0;
  const turn = Math.max(-1, Math.min(1, ((nx - x) / k) * 5));
  const r = RADIUS.head * k;
  if (b.c[J.shoulderL] > 0.05) {
    // 목에서 어깨로 퍼지는 깃
    const [lx, ly] = px(v, b, J.shoulderL);
    const [rx, ry] = px(v, b, J.shoulderR);
    const [mx, my] = [(lx + rx) / 2, (ly + ry) / 2];
    c.beginPath();
    c.moveTo(x - r * 0.5, y + r * 0.5);
    c.quadraticCurveTo(mx - r * 0.52, my - r * 0.62, lx + (mx - lx) * 0.12, ly + r * 0.02);
    c.lineTo(rx + (mx - rx) * 0.12, ry + r * 0.02);
    c.quadraticCurveTo(mx + r * 0.52, my - r * 0.62, x + r * 0.5, y + r * 0.5);
    c.closePath();
    const neck = c.createLinearGradient(lx, 0, rx, 0);
    neck.addColorStop(0, "#44536F");
    neck.addColorStop(0.45, "#202B41");
    neck.addColorStop(1, "#0C121E");
    c.fillStyle = neck;
    c.fill();
    c.strokeStyle = "#7F92B4";
    c.lineWidth = Math.max(1.5, k * 0.013);
    c.stroke();
    c.beginPath();
    for (const t of [0.3, 0.52]) {
      const [cx, cy] = [x + (mx - x) * t, y + r * 0.72 + (my - y - r * 0.72) * t];
      c.moveTo(cx - r * 0.42, cy);
      c.quadraticCurveTo(cx, cy + r * 0.16, cx + r * 0.42, cy);
    }
    c.strokeStyle = fade(C.me, 0.6);
    c.stroke();
  }
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.beginPath();
  c.moveTo(-r * 0.86, -r * 0.1);
  c.bezierCurveTo(-r * 0.98, -r * 1.28, r * 0.98, -r * 1.28, r * 0.86, -r * 0.1);
  c.lineTo(r * 0.78, r * 0.5);
  c.quadraticCurveTo(r * 0.34, r * 1.08, 0, r * 1.06);
  c.quadraticCurveTo(-r * 0.34, r * 1.08, -r * 0.78, r * 0.5);
  c.closePath();
  const g = c.createLinearGradient(-r, -r, r * 0.8, r);
  g.addColorStop(0, "#7587A6");
  g.addColorStop(0.3, p.hurt > 0.5 ? "#7A1B2C" : "#303E59");
  g.addColorStop(1, "#0C121E");
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = line;
  c.lineWidth = Math.max(1.5, k * 0.017);
  c.stroke();
  // 빛나는 눈가리개. 고개를 돌리면 함께 돈다.
  const s = turn * r * 0.22;
  c.beginPath();
  c.moveTo(-r * 0.7 + s, -r * 0.34);
  c.lineTo(r * 0.7 + s, -r * 0.34);
  c.lineTo(r * 0.62 + s, r * 0.12);
  c.lineTo(r * 0.18 + s, r * 0.2);
  c.lineTo(s, r * 0.06);
  c.lineTo(-r * 0.18 + s, r * 0.2);
  c.lineTo(-r * 0.62 + s, r * 0.12);
  c.closePath();
  const visor = c.createLinearGradient(0, -r * 0.34, 0, r * 0.2);
  const tint = p.hurt > 0.5 ? C.red : (p.tint ?? C.me);
  visor.addColorStop(0, C.white);
  visor.addColorStop(0.35, tint);
  visor.addColorStop(1, fade(tint, 0.65));
  c.fillStyle = visor;
  c.fill();
  c.beginPath();
  c.moveTo(-r * 0.16 + s, r * 0.56);
  c.lineTo(r * 0.16 + s, r * 0.56);
  c.moveTo(-r * 0.24 + s, r * 0.72);
  c.lineTo(r * 0.24 + s, r * 0.72);
  c.moveTo(0, -r * 0.98);
  c.lineTo(0, -r * 0.5);
  c.strokeStyle = fade(tint, 0.8);
  c.lineWidth = Math.max(1.5, r * 0.06);
  c.stroke();
  c.restore();
}
function bubble(c: Ctx, v: View, b: Body, p: Paint) {
  const [hx, hy] = headOf(b);
  const [x, y] = [v.x + hx * v.k, v.y + (hy + 0.55) * v.k];
  const r = 1.15 * v.k;
  c.save();
  c.globalCompositeOperation = "lighter";
  const g = c.createRadialGradient(x, y, r * 0.6, x, y, r);
  g.addColorStop(0, fade(C.blue, 0));
  g.addColorStop(0.85, fade(C.blue, 0.12 * p.shield));
  g.addColorStop(1, fade(C.blue, 0.4 * p.shield));
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
  c.strokeStyle = fade(C.blue, 0.85 * p.shield);
  c.lineWidth = 2.5;
  c.setLineDash([r * 0.5, r * 0.12]);
  c.lineDashOffset = -p.time * 60;
  c.stroke();
  c.restore();
}

/** 관절과 뼈만으로 그린 사이버 뼈대. slim이면 카메라 영상 위에 얇게 얹는다. */
export function drawSkeleton(c: Ctx, v: View, b: Body, p: Paint, slim = false) {
  const { k } = v;
  const color = p.hurt > 0.5 ? C.red : (p.tint ?? C.me);
  c.save();
  c.lineCap = "round";
  for (const [from, to] of BONES) {
    const [i, j] = [J[from], J[to]];
    const sure = Math.min(b.c[i], b.c[j]);
    if (sure < 0.05) continue;
    const [ax, ay] = px(v, b, i);
    const [bx, by] = px(v, b, j);
    c.globalAlpha = Math.min(1, sure * 1.3) * (p.ghost ? 0.4 : 1);
    if (!slim) {
      c.strokeStyle = fade(color, 0.16);
      c.lineWidth = k * 0.2;
      line(c, ax, ay, bx, by);
    }
    c.strokeStyle = color;
    c.lineWidth = k * (slim ? 0.018 : 0.034);
    line(c, ax, ay, bx, by);
  }
  for (let i = 3; i < N; i++) {
    if (b.c[i] < 0.05) continue;
    const [x, y] = px(v, b, i);
    c.globalAlpha = Math.min(1, b.c[i] * 1.3);
    knob(c, x, y, k * (slim ? 0.025 : 0.05), C.back, i > 6 && i < 9 ? C.blue : color);
  }
  if (b.c[J.nose] > 0.05) {
    const [hx, hy] = headOf(b);
    const [x, y] = [v.x + hx * k, v.y + hy * k];
    const r = RADIUS.head * k;
    c.globalAlpha = p.ghost ? 0.4 : 1;
    if (!slim) {
      c.fillStyle = fade(color, 0.1);
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
      const [nx, ny] = px(v, b, J.nose);
      knob(c, nx, ny, k * 0.035, color, color);
      line(c, x - r * 0.4, y - r * 0.1, x - r * 0.18, y - r * 0.1);
      line(c, x + r * 0.18, y - r * 0.1, x + r * 0.4, y - r * 0.1);
    }
    c.strokeStyle = p.aimed & PART.head ? C.warn : color;
    c.lineWidth = k * (slim ? 0.016 : 0.03);
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.arc(x, y, r, i * (TAU / 4) + 0.2 + p.time * 0.5, i * (TAU / 4) + 1.35 + p.time * 0.5);
      c.stroke();
    }
  }
  c.restore();
  if (p.shield > 0) bubble(c, v, b, p);
}
function line(c: Ctx, ax: number, ay: number, bx: number, by: number) {
  c.beginPath();
  c.moveTo(ax, ay);
  c.lineTo(bx, by);
  c.stroke();
}
/** 목표 자세의 빈 윤곽. 같은 몸의 도형을 굵게 겹쳐 그린다. */
export function drawOutline(c: Ctx, v: View, b: Body, color: string, fill: string | null, legs: boolean) {
  const path = (grow: number) => {
    c.lineCap = c.lineJoin = "round";
    for (const [from, to] of BONES) {
      if (!legs && /hip|knee/.test(from + to)) continue;
      const wide = from.startsWith("shoulder") && to.startsWith("shoulder") ? 0.26 : /elbow|wrist/.test(to) ? 0.27 : 0.34;
      c.lineWidth = wide * v.k + grow;
      line(c, ...px(v, b, J[from]), ...px(v, b, J[to]));
    }
    const [hx, hy] = headOf(b);
    c.beginPath();
    c.arc(v.x + hx * v.k, v.y + hy * v.k, RADIUS.head * v.k + grow / 2, 0, TAU);
    c.fill();
    const t = torsoOf(b, new Float64Array(8));
    c.beginPath();
    for (let i = 0; i < 8; i += 2) c.lineTo(v.x + t[i] * v.k, v.y + t[i + 1] * v.k);
    c.closePath();
    c.lineWidth = 0.2 * v.k + grow;
    c.fill();
    c.stroke();
    for (const s of ["L", "R"] as const) {
      const h = handOf(b, s);
      if (!h) continue;
      c.beginPath();
      c.arc(v.x + h[0] * v.k, v.y + h[1] * v.k, 0.17 * v.k + grow / 2, 0, TAU);
      c.fill();
    }
  };
  c.save();
  c.strokeStyle = c.fillStyle = color;
  path(Math.max(5, v.k * 0.045));
  // 속을 비우면 뒤의 플레이어가 비쳐 보인다. 따로 둔 층에서만 쓴다.
  if (fill === null) c.globalCompositeOperation = "destination-out";
  else c.strokeStyle = c.fillStyle = fill;
  path(0);
  c.restore();
}
export { SEEN };
