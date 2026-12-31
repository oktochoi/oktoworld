import { wear, type Wear } from "./wear.ts";

/** 표정을 이루는 값. 이어지는 숫자라 어느 표정에서든 부드럽게 넘어간다. */
export interface Face {
  /** 눈을 뜬 정도. 0은 감음, 1은 보통, 1.2는 놀람. */
  open: number;
  /** 웃을 때 아래 눈꺼풀이 올라온 정도. */
  joy: number;
  pupil: number;
  /** 눈썹의 높이와 기울기. 기울기가 크면 걱정, 작으면 화남이다. */
  brow: number;
  tilt: number;
  mouth: number;
  curve: number;
  gape: number;
  wave: number;
  blush: number;
  tear: number;
  sweat: number;
  /** 두 팔을 든 정도. */
  arms: number;
  /** 몸을 움츠린 정도. */
  shrink: number;
}
export type Mood = "calm" | "sleepy" | "spot" | "uneasy" | "panic" | "relief" | "smile" | "cry" | "joy" | "deadpan" | "brace" | "love" | "wow";
const base: Face = { open: 1, joy: 0, pupil: 1, brow: 0, tilt: 0, mouth: 0.16, curve: 0.5, gape: 0, wave: 0, blush: 0.55, tear: 0, sweat: 0, arms: 0, shrink: 0 };
export const FACES: Record<Mood, Face> = {
  calm: base,
  sleepy: { ...base, open: 0.38, brow: -0.02, mouth: 0.09, curve: 0.1, blush: 0.7 },
  spot: { ...base, open: 1.12, pupil: 0.86, brow: 0.12, mouth: 0.08, curve: 0, gape: 0.35 },
  uneasy: { ...base, open: 0.95, pupil: 0.9, brow: 0.08, tilt: 0.45, mouth: 0.17, curve: -0.25, wave: 0.6, sweat: 0.7 },
  panic: { ...base, open: 1.25, pupil: 0.62, brow: 0.2, tilt: 0.7, mouth: 0.2, curve: -0.3, gape: 0.9, wave: 0.5, sweat: 1, arms: 0.55 },
  relief: { ...base, open: 0.5, joy: 0.4, brow: 0.05, tilt: 0.25, mouth: 0.15, curve: 0.6, gape: 0.2, blush: 0.8 },
  smile: { ...base, joy: 0.45, mouth: 0.2, curve: 0.95, gape: 0.25, blush: 0.9 },
  cry: { ...base, open: 0.85, pupil: 1.1, brow: 0.06, tilt: 0.8, mouth: 0.19, curve: -0.85, wave: 0.3, tear: 1, blush: 0.9 },
  joy: { ...base, joy: 1, brow: 0.14, mouth: 0.25, curve: 1, gape: 0.8, blush: 1, arms: 1 },
  deadpan: { ...base, open: 0.55, pupil: 0.8, brow: -0.05, mouth: 0.17, curve: 0, blush: 0.3 },
  brace: { ...base, open: 0, brow: -0.02, tilt: 0.35, mouth: 0.16, curve: -0.35, wave: 0.7, sweat: 0.6, shrink: 1 },
  love: { ...base, open: 1.1, joy: 0.2, pupil: 1.25, brow: 0.12, mouth: 0.22, curve: 1, gape: 0.5, blush: 1.2, arms: 0.6 },
  wow: { ...base, open: 1.22, pupil: 1.15, brow: 0.18, mouth: 0.13, curve: 0.2, gape: 0.7 },
};
export const mix = (a: Face, b: Face, t: number) => {
  const out = { ...a };
  for (const k of Object.keys(a) as (keyof Face)[]) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
};

export interface Skin {
  name: string;
  light: string;
  body: string;
  deep: string;
  line: string;
  blush: string;
}
export const SKINS: Record<string, Skin> = {
  coral: { name: "산호", light: "#FFC3C0", body: "#FF8C92", deep: "#E4687A", line: "#9C3D56", blush: "#F2536F" },
  mint: { name: "박하", light: "#C9F5E4", body: "#7FDCC2", deep: "#4DB59F", line: "#1F6B63", blush: "#F48AA0" },
  plum: { name: "자두", light: "#DCC6FF", body: "#AE8BF0", deep: "#7F5BC9", line: "#4A2F87", blush: "#F27BB5" },
  honey: { name: "꿀", light: "#FFE9AE", body: "#FFC24F", deep: "#E8942F", line: "#8F4F16", blush: "#F47A5A" },
  sea: { name: "바다", light: "#BFE6FF", body: "#69B8F2", deep: "#3B86CC", line: "#1F4C86", blush: "#F58CA8" },
  /** 그림으로만 찾는 숨은 색. */
  paper: { name: "도화지", light: "#FFFFFF", body: "#F6F1E4", deep: "#D8CDB8", line: "#263553", blush: "#FF9EA3" },
};
export interface Pose {
  /** 화면의 자리와 몸의 반지름(px). */
  x: number;
  y: number;
  r: number;
  face: Face;
  /** 보는 쪽. -1~1. */
  lookX: number;
  lookY: number;
  /** 눌린 정도. 양수면 납작해진다. */
  squash: number;
  lean: number;
  /** 걷는 정도와 발의 위상. */
  gait: number;
  phase: number;
  /** 팔다리가 축 늘어지거나 떠오른 정도. 떨어질 때 위로 간다. */
  float: number;
  time: number;
  blink: number;
  skin: Skin;
  wear: readonly Wear[];
  /** 머리 장식의 뒤늦은 흔들림. */
  sway: number;
  wet?: number;
}
type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** 다리 하나. 뿌리에서 통통하게 나와 끝이 말린다. */
function leg(c: Ctx, x: number, y: number, bend: number, long: number, wide: number, skin: Skin, back: boolean, curl: number) {
  const [ex, ey] = [x + bend * long, y + long * (0.55 + Math.abs(bend) * 0.05)];
  const path = new Path2D();
  path.moveTo(x, y - wide * 0.4);
  path.bezierCurveTo(x + bend * long * 0.15, y + long * 0.45, ex - curl * wide * 0.5, ey + wide * 0.15, ex + curl * wide * 0.55, ey - wide * 0.12);
  c.lineCap = "round";
  c.strokeStyle = skin.line;
  c.lineWidth = wide + 0.09;
  c.stroke(path);
  c.strokeStyle = back ? skin.deep : skin.body;
  c.lineWidth = wide;
  c.stroke(path);
  if (!back) {
    c.save();
    c.globalAlpha = 0.45;
    c.translate(-wide * 0.12, -wide * 0.16);
    c.strokeStyle = skin.light;
    c.lineWidth = wide * 0.3;
    c.stroke(path);
    c.restore();
  }
}
/** 흔드는 팔. 안쪽에 빨판이 보인다. */
function arm(c: Ctx, side: number, up: number, time: number, skin: Skin, float: number) {
  const wave = Math.sin(time * 9 + side) * 0.14 * up;
  const [x, y] = [side * 0.68, 0.36];
  const lift = Math.max(up, float * 0.8);
  const [mx, my] = [side * (1.0 + 0.12 * lift), 0.42 - lift * 0.42 + wave];
  const [ex, ey] = [side * (1.02 + 0.22 * lift + wave), 0.62 - lift * 1.3 + wave * 0.5];
  const path = new Path2D();
  path.moveTo(x, y);
  path.quadraticCurveTo(mx, my, ex, ey);
  c.lineCap = "round";
  c.strokeStyle = skin.line;
  c.lineWidth = 0.35;
  c.stroke(path);
  c.strokeStyle = skin.body;
  c.lineWidth = 0.26;
  c.stroke(path);
  if (lift > 0.3) {
    c.fillStyle = skin.light;
    for (const t of [0.45, 0.68, 0.9]) {
      const [a, b] = [(1 - t) * (1 - t), 2 * t * (1 - t)];
      c.beginPath();
      c.arc(a * x + b * mx + t * t * ex + side * 0.05, a * y + b * my + t * t * ey + 0.03, 0.045, 0, TAU);
      c.fill();
    }
  }
}
function headPath(c: Ctx) {
  c.beginPath();
  c.moveTo(-0.78, 0.3);
  c.bezierCurveTo(-1.02, -0.02, -1.0, -1.04, 0, -1.06);
  c.bezierCurveTo(1.0, -1.04, 1.02, -0.02, 0.78, 0.3);
  c.bezierCurveTo(0.6, 0.56, -0.6, 0.56, -0.78, 0.3);
  c.closePath();
}
export function star(c: Ctx, x: number, y: number, r: number, turn = 0, points = 5, inner = 0.5) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = turn - Math.PI / 2 + (i * Math.PI) / points;
    const k = i % 2 ? r * inner : r;
    c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  c.closePath();
}

export function drawOcto(c: Ctx, p: Pose) {
  const { face: f, skin, time } = p;
  const breath = Math.sin(time * 2.2) * 0.012;
  const squash = Math.max(-0.35, Math.min(0.5, p.squash + f.shrink * 0.2 + breath));
  c.save();
  c.translate(p.x, p.y);
  c.rotate(p.lean);
  c.scale(p.r, p.r);
  c.lineJoin = "round";
  // 발바닥이 있는 0.8 아래를 붙박아 두고 눌린다.
  c.translate(0, 0.8);
  c.scale(1 + squash * 0.55, 1 - squash * 0.75);
  c.translate(0, -0.8);
  for (const w of p.wear) if (w.back) wear(c, w.id, p, "back");

  const step = (i: number) => Math.sin(p.phase + i * 2.1) * p.gait;
  const idle = (i: number) => Math.sin(time * 1.7 + i * 1.3) * 0.05;
  const down = 0.32 - p.float * 0.1;
  // 뒤쪽 다리 셋
  [-0.42, 0, 0.42].forEach((x, i) => leg(c, x, 0.3, x * 0.7 + idle(i + 5) + p.float * x, 0.58 - Math.max(0, step(i + 5)) * 0.16, 0.25, skin, true, x < 0 ? -1 : 1));
  arm(c, -1, f.arms, time, skin, p.float);
  arm(c, 1, f.arms, time + 0.4, skin, p.float);
  // 앞쪽 다리 다섯 가운데 바깥 둘은 팔이 대신한다.
  [-0.56, 0.56, 0].forEach((x, i) => leg(c, x, down, x * 1.05 + idle(i) + step(i) * 0.3 + p.float * x * 0.8, 0.62 - Math.max(0, step(i)) * 0.2, 0.29, skin, false, x < -0.1 ? -1 : x > 0.1 ? 1 : Math.sin(time) > 0 ? 0.5 : 0.4));

  // 머리
  headPath(c);
  const g = c.createRadialGradient(-0.32, -0.6, 0.08, 0, -0.2, 1.25);
  g.addColorStop(0, skin.light);
  g.addColorStop(0.42, skin.body);
  g.addColorStop(1, skin.deep);
  c.fillStyle = g;
  c.fill();
  c.save();
  c.clip();
  // 아래에서 되비친 빛과 정수리의 반점
  c.fillStyle = skin.light;
  c.globalAlpha = 0.28;
  c.beginPath();
  c.ellipse(0.12, 0.62, 0.7, 0.22, 0, 0, TAU);
  c.fill();
  c.globalAlpha = 0.3;
  c.fillStyle = skin.deep;
  for (const [x, y, r] of [[0.45, -0.72, 0.1], [0.62, -0.52, 0.065], [0.26, -0.84, 0.06]] as const) {
    c.beginPath();
    c.ellipse(x, y, r, r * 0.8, 0.6, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  c.restore();
  headPath(c);
  c.strokeStyle = skin.line;
  c.lineWidth = 0.055;
  c.stroke();
  c.fillStyle = "#fff";
  c.globalAlpha = 0.75;
  c.beginPath();
  c.ellipse(-0.44, -0.72, 0.17, 0.085, -0.62, 0, TAU);
  c.fill();
  c.beginPath();
  c.arc(-0.66, -0.5, 0.045, 0, TAU);
  c.fill();
  c.globalAlpha = 1;

  // 얼굴은 보는 쪽으로 조금 따라 움직인다.
  c.save();
  c.translate(p.lookX * 0.07, -p.lookY * 0.05);
  const eyeY = -0.12;
  for (const s of [-1, 1]) {
    c.fillStyle = skin.blush;
    c.globalAlpha = 0.42 * f.blush;
    c.beginPath();
    c.ellipse(s * 0.6, 0.12, 0.15, 0.09, 0, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
    eye(c, s * 0.34, eyeY, s, p);
    // 눈썹
    c.strokeStyle = skin.line;
    c.lineWidth = 0.06;
    c.lineCap = "round";
    const by = eyeY - 0.38 - f.brow;
    c.beginPath();
    c.moveTo(s * 0.2, by - f.tilt * 0.12 + 0.02);
    c.quadraticCurveTo(s * 0.33, by - 0.05, s * 0.46, by + f.tilt * 0.12);
    c.stroke();
  }
  mouth(c, f, skin, time);
  if (f.tear > 0.05)
    for (const s of [-1, 1]) {
      const drip = (time * 0.9 + (s > 0 ? 0.4 : 0)) % 1;
      c.fillStyle = "#8FD3FF";
      c.globalAlpha = f.tear * (1 - drip * 0.7);
      c.beginPath();
      c.ellipse(s * 0.47, 0.08 + drip * 0.35, 0.05, 0.075, 0, 0, TAU);
      c.fill();
      c.globalAlpha = f.tear * 0.8;
      c.beginPath();
      c.ellipse(s * 0.36, 0.12, 0.13, 0.035, 0, 0, TAU);
      c.fill();
    }
  c.globalAlpha = 1;
  c.restore();
  if (f.sweat > 0.05) {
    c.globalAlpha = f.sweat * 0.9;
    c.fillStyle = "#9ADBFF";
    c.strokeStyle = "#4C9ED0";
    c.lineWidth = 0.025;
    const y = -0.62 + ((time * 0.7) % 1) * 0.3;
    c.beginPath();
    c.moveTo(0.84, y - 0.13);
    c.quadraticCurveTo(0.95, y + 0.05, 0.84, y + 0.08);
    c.quadraticCurveTo(0.73, y + 0.05, 0.84, y - 0.13);
    c.fill();
    c.stroke();
    c.globalAlpha = 1;
  }
  // 머리의 별은 몸보다 조금 늦게 따라온다.
  const hat = p.wear.some((w) => w.hat);
  if (!hat) {
    c.save();
    c.translate(0.5, -0.86);
    c.rotate(0.35 + p.sway);
    star(c, 0, 0, 0.23, 0, 5, 0.56);
    c.fillStyle = "#FFCA45";
    c.strokeStyle = "#A8651B";
    c.lineWidth = 0.05;
    c.stroke();
    c.fill();
    c.fillStyle = "#FFF0B8";
    c.beginPath();
    c.ellipse(-0.05, -0.05, 0.06, 0.04, -0.6, 0, TAU);
    c.fill();
    c.restore();
  }
  for (const w of p.wear) wear(c, w.id, p, "front");
  c.restore();
}
function eye(c: Ctx, x: number, y: number, side: number, p: Pose) {
  const { face: f, skin } = p;
  const open = Math.max(0, f.open * (1 - p.blink));
  const [rx, ry] = [0.205, 0.255];
  c.strokeStyle = skin.line;
  c.lineCap = "round";
  if (open < 0.12 || f.joy > 0.8) {
    // 웃는 눈은 위로, 감은 눈은 아래로 휜다.
    const up = f.joy > 0.5 ? -1 : 1;
    c.lineWidth = 0.075;
    c.beginPath();
    c.moveTo(x - 0.17, y + 0.05 * -up * 0.4 + 0.02);
    c.quadraticCurveTo(x, y + 0.2 * up, x + 0.17, y + 0.05 * -up * 0.4 + 0.02);
    c.stroke();
    if (f.shrink > 0.5) {
      c.lineWidth = 0.045;
      c.beginPath();
      c.moveTo(x + side * 0.2, y - 0.08);
      c.lineTo(x + side * 0.28, y - 0.12);
      c.stroke();
    }
    return;
  }
  const grow = open > 1 ? 1 + (open - 1) * 0.5 : 1;
  c.save();
  c.beginPath();
  c.ellipse(x, y, rx * grow, ry * grow, 0, 0, TAU);
  c.fillStyle = "#fff";
  c.fill();
  c.save();
  c.clip();
  const [px, py] = [x + p.lookX * 0.075, y - p.lookY * 0.095 + 0.015];
  const r = 0.155 * f.pupil;
  const g = c.createLinearGradient(0, py - r, 0, py + r);
  g.addColorStop(0, "#1C2340");
  g.addColorStop(1, "#4B4FA8");
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(px, py, r, r * 1.14, 0, 0, TAU);
  c.fill();
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(px - r * 0.34, py - r * 0.46, r * 0.36, 0, TAU);
  c.fill();
  c.globalAlpha = 0.75;
  c.beginPath();
  c.arc(px + r * 0.4, py + r * 0.45, r * 0.17, 0, TAU);
  c.fill();
  c.globalAlpha = 1;
  // 눈꺼풀
  c.fillStyle = skin.body;
  if (open < 1) {
    const lid = y - ry + (1 - open) * ry * 1.9;
    c.fillRect(x - 0.3, y - 0.4, 0.6, lid - y + 0.4);
    c.lineWidth = 0.05;
    c.beginPath();
    c.moveTo(x - 0.24, lid);
    c.lineTo(x + 0.24, lid);
    c.stroke();
  }
  if (f.joy > 0.05) {
    c.beginPath();
    c.ellipse(x, y + ry * (2.05 - f.joy * 0.95), rx * 1.5, ry, 0, 0, TAU);
    c.fill();
    c.lineWidth = 0.03;
    c.stroke();
  }
  c.restore();
  c.beginPath();
  c.ellipse(x, y, rx * grow, ry * grow, 0, 0, TAU);
  c.lineWidth = 0.045;
  c.stroke();
  c.restore();
}
function mouth(c: Ctx, f: Face, skin: Skin, time: number) {
  const y = 0.2;
  const w = f.mouth;
  const dip = f.curve * 0.13;
  const shake = f.wave * Math.sin(time * 22) * 0.012;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  if (f.wave > 0.45 && f.gape < 0.3) {
    // 떨리는 입
    c.moveTo(-w, y - dip * 0.3 + shake);
    for (let i = 1; i <= 4; i++) c.quadraticCurveTo(-w + (i - 0.5) * w * 0.5, y + (i % 2 ? -0.055 : 0.055) - dip * 0.2, -w + i * w * 0.5, y + shake - (i === 4 ? dip * 0.3 : 0));
    c.strokeStyle = skin.line;
    c.lineWidth = 0.055;
    c.stroke();
    return;
  }
  const lip = new Path2D();
  lip.moveTo(-w, y - dip * 0.55);
  lip.quadraticCurveTo(0, y + dip - f.gape * 0.06, w, y - dip * 0.55);
  if (f.gape > 0.12) {
    lip.bezierCurveTo(w * 0.95, y + dip + f.gape * 0.3, -w * 0.95, y + dip + f.gape * 0.3, -w, y - dip * 0.55);
    lip.closePath();
    c.fillStyle = "#7C2340";
    c.fill(lip);
    c.save();
    c.clip(lip);
    c.fillStyle = "#FF7F8E";
    c.beginPath();
    c.ellipse(0, y + dip + f.gape * 0.25, w * 0.62, f.gape * 0.13, 0, 0, TAU);
    c.fill();
    c.restore();
  }
  c.strokeStyle = skin.line;
  c.lineWidth = 0.055;
  c.stroke(lip);
}
