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
/** 평소에는 눈을 반쯤 뜨고 시큰둥하다. 기쁠 때도 크게 웃지 않는다. */
const base: Face = { open: 0.6, joy: 0, pupil: 1, brow: -0.03, tilt: -0.25, mouth: 0.15, curve: -0.12, gape: 0, wave: 0, blush: 0, tear: 0, sweat: 0, arms: 0, shrink: 0 };
export const FACES: Record<Mood, Face> = {
  calm: base,
  sleepy: { ...base, open: 0.3, brow: -0.05, tilt: 0, mouth: 0.1, curve: 0 },
  spot: { ...base, open: 0.9, brow: 0.05, tilt: -0.1, mouth: 0.1, curve: 0 },
  uneasy: { ...base, open: 0.85, pupil: 0.9, brow: 0.04, tilt: 0.3, curve: -0.35, wave: 0.6, sweat: 0.6 },
  panic: { ...base, open: 1.3, pupil: 0.6, brow: 0.14, tilt: 0.5, mouth: 0.17, curve: -0.4, gape: 0.7, wave: 0.5, sweat: 1, arms: 0.55 },
  relief: { ...base, open: 0.42, brow: 0, tilt: 0.15, curve: 0.15 },
  smile: { ...base, open: 0.62, brow: 0.02, tilt: -0.1, mouth: 0.17, curve: 0.5 },
  cry: { ...base, open: 0.55, brow: 0, tilt: 0.45, mouth: 0.17, curve: -0.8, tear: 0.55 },
  joy: { ...base, open: 0.7, joy: 0.35, brow: 0.08, tilt: -0.05, mouth: 0.2, curve: 0.8, gape: 0.3, arms: 1 },
  deadpan: { ...base, open: 0.42, brow: -0.06, tilt: 0, curve: 0 },
  brace: { ...base, open: 0, brow: -0.06, tilt: -0.5, curve: -0.35, wave: 0.7, sweat: 0.6, shrink: 1 },
  love: { ...base, open: 0.8, brow: 0.08, tilt: 0, mouth: 0.17, curve: 0.6, blush: 0.5, arms: 0.3 },
  wow: { ...base, open: 1.2, brow: 0.12, tilt: 0, mouth: 0.1, curve: 0, gape: 0.5 },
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
  coral: { name: "산호", light: "#E89B7B", body: "#C4583F", deep: "#8B3329", line: "#46191B", blush: "#8F2A2A" },
  mint: { name: "박하", light: "#A6D9C5", body: "#4FA58C", deep: "#2C7364", line: "#113C38", blush: "#C96A6A" },
  plum: { name: "자두", light: "#B8A0DA", body: "#7C5CAF", deep: "#513A80", line: "#29194B", blush: "#C0568F" },
  honey: { name: "꿀", light: "#F2CE84", body: "#D8973A", deep: "#A1621E", line: "#522E0D", blush: "#C4532F" },
  sea: { name: "바다", light: "#9AC4E5", body: "#4683B6", deep: "#2A5888", line: "#132E4C", blush: "#C26A88" },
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

/** 다리 하나. 뿌리에서 가늘게 나와 끝이 말리고, 앞다리에는 빨판이 보인다. */
function leg(c: Ctx, x: number, y: number, bend: number, long: number, wide: number, skin: Skin, back: boolean, curl: number) {
  const [ex, ey] = [x + bend * long, y + long * (0.55 + Math.abs(bend) * 0.05)];
  const path = new Path2D();
  path.moveTo(x, y - wide * 0.4);
  const [ax, ay, bx, by, tx, ty] = [x + bend * long * 0.15, y + long * 0.45, ex - curl * wide * 0.5, ey + wide * 0.15, ex + curl * wide * 0.8, ey - wide * 0.2];
  path.bezierCurveTo(ax, ay, bx, by, tx, ty);
  c.lineCap = "round";
  c.strokeStyle = skin.line;
  c.lineWidth = wide + 0.09;
  c.stroke(path);
  c.strokeStyle = back ? skin.deep : skin.body;
  c.lineWidth = wide;
  c.stroke(path);
  if (!back) {
    c.fillStyle = skin.light;
    for (const t of [0.5, 0.7, 0.88]) {
      const u = 1 - t;
      c.beginPath();
      c.arc(u * u * u * x + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * tx + curl * wide * 0.18, u * u * u * (y - wide * 0.4) + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * ty + wide * 0.12, wide * (0.2 - t * 0.06), 0, TAU);
      c.fill();
    }
  }
}
/** 흔드는 팔. 안쪽에 빨판이 보인다. */
function arm(c: Ctx, side: number, up: number, time: number, skin: Skin, float: number) {
  const wave = Math.sin(time * 9 + side) * 0.14 * up;
  const [x, y] = [side * 0.5, 0.3];
  const lift = Math.max(up, float * 0.8);
  const [mx, my] = [side * (1.0 + 0.12 * lift), 0.42 - lift * 0.42 + wave];
  const [ex, ey] = [side * (1.02 + 0.22 * lift + wave), 0.62 - lift * 1.3 + wave * 0.5];
  const path = new Path2D();
  path.moveTo(x, y);
  path.quadraticCurveTo(mx, my, ex, ey);
  c.lineCap = "round";
  c.strokeStyle = skin.line;
  c.lineWidth = 0.27;
  c.stroke(path);
  c.strokeStyle = skin.body;
  c.lineWidth = 0.19;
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
  c.moveTo(-0.56, 0.3);
  c.bezierCurveTo(-0.66, 0.06, -0.98, -0.18, -0.94, -0.6);
  c.bezierCurveTo(-0.9, -1.0, -0.46, -1.2, 0.02, -1.19);
  c.bezierCurveTo(0.54, -1.18, 0.94, -0.94, 0.93, -0.54);
  c.bezierCurveTo(0.92, -0.18, 0.66, 0.06, 0.56, 0.3);
  c.bezierCurveTo(0.44, 0.52, -0.44, 0.52, -0.56, 0.3);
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

/** 머리가 넓고 몸이 잘록해서 모자는 크게 올려 쓰고, 앞에 걸치는 옷은 좁혀 입는다. */
function dress(c: Ctx, w: Wear, p: Pose, layer: "back" | "front") {
  c.save();
  if (w.hat) {
    c.translate(0, -0.08);
    c.scale(1.2, 1.12);
  } else if (w.kind === "body" && layer === "front") c.scale(0.76, 1);
  wear(c, w.id, p, layer);
  c.restore();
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
  for (const w of p.wear) if (w.back) dress(c, w, p, "back");

  const step = (i: number) => Math.sin(p.phase + i * 2.1) * p.gait;
  const idle = (i: number) => Math.sin(time * 1.7 + i * 1.3) * 0.05;
  const down = 0.32 - p.float * 0.1;
  // 뒤쪽 다리 셋
  [-0.34, 0, 0.34].forEach((x, i) => leg(c, x, 0.3, x * 1.9 + idle(i + 5) + p.float * x, 0.64 - Math.max(0, step(i + 5)) * 0.16, 0.19, skin, true, x < 0 ? -1 : 1));
  arm(c, -1, f.arms, time, skin, p.float);
  arm(c, 1, f.arms, time + 0.4, skin, p.float);
  // 앞쪽 다리 다섯 가운데 바깥 둘은 팔이 대신한다.
  [-0.42, 0.42, 0.02].forEach((x, i) => leg(c, x, down, x * 1.5 + idle(i) + step(i) * 0.3 + p.float * x * 0.8, 0.69 - Math.max(0, step(i)) * 0.2, 0.21, skin, false, x < -0.1 ? -1 : x > 0.1 ? 1 : Math.sin(time) > 0 ? 0.5 : 0.4));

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
  // 살갗의 얼룩과 눈 밑의 그늘
  c.fillStyle = skin.deep;
  c.globalAlpha = 0.42;
  for (const [x, y, r] of [[0.5, -0.8, 0.13], [0.7, -0.56, 0.08], [0.24, -0.98, 0.08], [-0.72, -0.42, 0.09], [-0.12, -0.84, 0.05], [0.72, -0.3, 0.05]] as const) {
    c.beginPath();
    c.ellipse(x, y, r, r * 0.72, 0.5, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 0.3;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(s * 0.34, 0.03, 0.25, 0.13, 0, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  c.restore();
  headPath(c);
  c.strokeStyle = skin.line;
  c.lineWidth = 0.055;
  c.stroke();
  c.strokeStyle = skin.light;
  c.lineWidth = 0.06;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(-0.76, -0.66);
  c.quadraticCurveTo(-0.68, -0.94, -0.42, -1.03);
  c.stroke();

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
    c.lineWidth = 0.1;
    c.lineCap = "round";
    const by = eyeY - 0.27 - f.brow;
    c.beginPath();
    c.moveTo(s * 0.2, by - f.tilt * 0.12 + 0.02);
    c.quadraticCurveTo(s * 0.33, by - 0.03, s * 0.5, by + f.tilt * 0.12);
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
  for (const w of p.wear) dress(c, w, p, "front");
  c.restore();
}
function eye(c: Ctx, x: number, y: number, side: number, p: Pose) {
  const { face: f, skin } = p;
  const open = Math.max(0, f.open * (1 - p.blink));
  const [rx, ry] = [0.2, 0.185];
  c.strokeStyle = skin.line;
  c.lineCap = "round";
  if (open < 0.12 || f.joy > 0.9) {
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
  c.fillStyle = "#F7EBC4";
  c.fill();
  c.save();
  c.clip();
  const [px, py] = [x + p.lookX * 0.075, y - p.lookY * 0.06 + 0.03];
  // 문어의 눈동자는 가로로 길다.
  const [w, h] = [0.125 * f.pupil, 0.058 * f.pupil];
  c.fillStyle = "#1B1522";
  c.beginPath();
  c.roundRect(px - w, py - h, w * 2, h * 2, h * 0.8);
  c.fill();
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(px - w * 0.5, py - h * 0.45, 0.02, 0, TAU);
  c.fill();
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
    c.fillStyle = "#3A0F18";
    c.fill(lip);
    c.save();
    c.clip(lip);
    c.fillStyle = "#A8453F";
    c.beginPath();
    c.ellipse(0, y + dip + f.gape * 0.25, w * 0.62, f.gape * 0.13, 0, 0, TAU);
    c.fill();
    c.restore();
  }
  c.strokeStyle = skin.line;
  c.lineWidth = 0.055;
  c.stroke(lip);
}
