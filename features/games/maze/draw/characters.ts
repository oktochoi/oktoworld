import { rgba, type Look, type Rgb } from "../palette";

export interface Pose {
  x: number;
  y: number;
  /** 몸의 반지름(픽셀). */
  r: number;
  /** 보는 방향(라디안). */
  heading: number;
  /** 0은 멈춤, 1은 가장 빠름. 빠를수록 앞으로 늘어난다. */
  speed: number;
  /** 칸 사이를 가는 정도 0~1. 걸음의 위아래 흔들림에 쓴다. */
  stride: number;
  time: number;
  mood?: "happy" | "sad" | "think";
}

type Context = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const DARK = "#0B0F1C";

const polygon = (c: Context, sides: number, r: number, turn = 0) => {
  c.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = turn + (i / sides) * TAU;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath();
};
const box = (c: Context, x: number, y: number, w: number, h: number, r: number) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
};

/** 어두운 얼굴판 위의 네모난 두 눈. 보는 쪽으로 쏠린다. */
function face(c: Context, r: number, heading: number, color: string, time: number, mood?: Pose["mood"]) {
  const dx = Math.cos(heading) * r * 0.2;
  const dy = Math.sin(heading) * r * 0.16;
  box(c, -r * 0.62 + dx * 0.5, -r * 0.36 + dy * 0.6, r * 1.24, r * 0.68, r * 0.24);
  c.fillStyle = DARK;
  c.fill();
  const blink = time % 3.4 < 0.12 ? 0.15 : 1;
  c.fillStyle = c.strokeStyle = color;
  for (const side of [-1, 1]) {
    const x = side * r * 0.27 + dx;
    const y = -r * 0.02 + dy;
    if (mood === "happy" || mood === "sad") {
      const up = mood === "happy" ? 1 : -1;
      c.lineWidth = r * 0.13;
      c.lineCap = "square";
      c.beginPath();
      c.moveTo(x - r * 0.12, y + up * r * 0.07);
      c.lineTo(x, y - up * r * 0.07);
      c.lineTo(x + r * 0.12, y + up * r * 0.07);
      c.stroke();
    } else if (mood === "think") c.fillRect(x - r * 0.1, y - r * 0.05 + Math.sin(time * 9 + side) * r * 0.05, r * 0.2, r * 0.1);
    else c.fillRect(x - r * 0.09, y - r * 0.15 * blink, r * 0.18, r * 0.3 * blink);
  }
}

const BODIES: Record<Look, (c: Context, p: Pose, color: Rgb) => void> = {
  player(c, { r, heading, time, mood }, color) {
    // 더듬이는 가는 방향의 반대로 눕는다.
    c.strokeStyle = rgba(color, 1);
    c.lineWidth = r * 0.13;
    c.lineCap = "round";
    const lean = -Math.cos(heading) * r * 0.32;
    c.beginPath();
    c.moveTo(0, -r * 0.8);
    c.quadraticCurveTo(lean * 0.3, -r * 1.2, lean, -r * 1.32 + Math.sin(time * 8) * r * 0.05);
    c.stroke();
    c.fillStyle = "#FFFFFF";
    c.fillRect(lean - r * 0.14, -r * 1.46, r * 0.28, r * 0.28);
    box(c, -r * 0.92, -r * 0.88, r * 1.84, r * 1.76, r * 0.52);
    c.fillStyle = rgba(color, 1);
    c.fill();
    box(c, -r * 0.72, r * 0.44, r * 1.44, r * 0.24, r * 0.12);
    c.fillStyle = "rgba(11,15,28,0.22)";
    c.fill();
    face(c, r, heading, rgba(color, 1), time, mood);
  },
  ripple(c, { r, heading, time, mood }, color) {
    c.lineWidth = r * 0.1;
    for (let i = 0; i < 2; i++) {
      const t = (time * 0.9 + i / 2) % 1;
      c.strokeStyle = rgba(color, (1 - t) * 0.7);
      c.beginPath();
      c.arc(0, 0, r * (0.9 + t * 0.7), 0, TAU);
      c.stroke();
    }
    c.beginPath();
    c.arc(0, 0, r * 0.9, 0, TAU);
    c.fillStyle = rgba(color, 1);
    c.fill();
    face(c, r, heading, "#FFFFFF", time, mood);
  },
  snake(c, { r, heading, time, mood }, color) {
    for (let i = 3; i > 0; i--) {
      const back = i * r * 0.52;
      const side = Math.sin(time * 9 - i * 1.1) * r * 0.16;
      c.fillStyle = rgba(color, 0.95 - i * 0.16);
      box(c, -Math.cos(heading) * back - Math.sin(heading) * side - r * 0.5, -Math.sin(heading) * back + Math.cos(heading) * side - r * 0.5, r, r, r * 0.34);
      c.fill();
    }
    box(c, -r * 0.84, -r * 0.76, r * 1.68, r * 1.52, r * 0.6);
    c.fillStyle = rgba(color, 1);
    c.fill();
    face(c, r * 0.95, heading, "#FFFFFF", time, mood);
  },
  hexagon(c, { r, heading, time, mood }, color) {
    polygon(c, 6, r * 1.22, time * 0.6);
    c.strokeStyle = rgba(color, 0.5);
    c.lineWidth = r * 0.09;
    c.stroke();
    polygon(c, 6, r, Math.PI / 6);
    c.fillStyle = rgba(color, 1);
    c.fill();
    face(c, r, heading, "#FFFFFF", time, mood);
  },
  compass(c, { r, heading, time, mood }, color) {
    c.save();
    c.rotate(heading);
    c.fillStyle = rgba(color, 1);
    c.beginPath();
    c.moveTo(r * 1.45, 0);
    c.lineTo(r * 0.55, r * 0.62);
    c.lineTo(r * 0.55, -r * 0.62);
    c.closePath();
    c.fill();
    c.restore();
    c.fillStyle = rgba(color, 1);
    box(c, -r * 0.86, -r * 0.86, r * 1.72, r * 1.72, r * 0.34);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,0.35)";
    c.lineWidth = r * 0.1;
    c.beginPath();
    c.arc(0, 0, r * 1.18, time * 2.4, time * 2.4 + 1.2);
    c.stroke();
    face(c, r, heading, "#FFFFFF", time, mood);
  },
  dart(c, { r, heading, time, mood }, color) {
    c.save();
    c.rotate(heading);
    c.lineJoin = "round";
    c.lineWidth = r * 0.36;
    c.strokeStyle = c.fillStyle = rgba(color, 1);
    c.beginPath();
    c.moveTo(r * 1.05, 0);
    c.lineTo(-r * 0.7, r * 0.82);
    c.lineTo(-r * 0.7, -r * 0.82);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
    face(c, r * 0.8, heading, "#FFFFFF", time, mood);
  },
  twins(c, { r, heading, time, mood }, color) {
    const a = time * 2.6;
    const x = Math.cos(a) * r * 0.5;
    const y = Math.sin(a) * r * 0.3;
    c.strokeStyle = rgba(color, 0.7);
    c.lineWidth = r * 0.3;
    c.beginPath();
    c.moveTo(-x, -y);
    c.lineTo(x, y);
    c.stroke();
    c.fillStyle = rgba(color, 0.6);
    c.beginPath();
    c.arc(-x * 1.5, -y * 1.5, r * 0.52, 0, TAU);
    c.fill();
    c.fillStyle = rgba(color, 1);
    c.beginPath();
    c.arc(x * 0.3, y * 0.3, r * 0.82, 0, TAU);
    c.fill();
    face(c, r * 0.9, heading, "#FFFFFF", time, mood);
  },
  die(c, { r, time }, color) {
    c.rotate(Math.sin(time * 6) * 0.25);
    box(c, -r * 0.86, -r * 0.86, r * 1.72, r * 1.72, r * 0.36);
    c.fillStyle = rgba(color, 1);
    c.fill();
    c.fillStyle = DARK;
    for (const [x, y] of [[-0.4, -0.4], [0.4, -0.4], [0, 0], [-0.4, 0.4], [0.4, 0.4]]) c.fillRect((x - 0.13) * r, (y - 0.13) * r, r * 0.26, r * 0.26);
  },
  scanner(c, { r, heading, time, mood }, color) {
    c.fillStyle = rgba(color, 0.22);
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, r * 1.8, time * 3, time * 3 + 0.9);
    c.closePath();
    c.fill();
    polygon(c, 8, r * 0.98, Math.PI / 8);
    c.fillStyle = rgba(color, 1);
    c.fill();
    face(c, r, heading, "#FFFFFF", time, mood);
  },
  hand(c, { r, heading, time, mood }, color) {
    // 언제나 오른쪽 벽으로 팔을 뻗는다.
    const a = heading + Math.PI / 2;
    c.strokeStyle = rgba(color, 0.9);
    c.lineWidth = r * 0.3;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35);
    c.stroke();
    c.fillStyle = "#FFFFFF";
    c.beginPath();
    c.arc(Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35, r * 0.2, 0, TAU);
    c.fill();
    box(c, -r * 0.84, -r * 0.84, r * 1.68, r * 1.68, r * 0.62);
    c.fillStyle = rgba(color, 1);
    c.fill();
    face(c, r, heading, "#FFFFFF", time, mood);
  },
  hunter(c, { r, heading, time }, color) {
    c.beginPath();
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU + time * 0.8;
      const d = r * (i % 2 ? 0.92 : 1.24 + Math.sin(time * 11 + i) * 0.08);
      c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    c.closePath();
    c.fillStyle = "#1A0A16";
    c.fill();
    c.strokeStyle = rgba(color, 1);
    c.lineWidth = r * 0.14;
    c.stroke();
    const x = Math.cos(heading) * r * 0.2;
    const y = Math.sin(heading) * r * 0.2;
    c.fillStyle = rgba(color, 1);
    c.beginPath();
    c.arc(x, y, r * 0.5, 0, TAU);
    c.fill();
    c.fillStyle = "#FFFFFF";
    c.fillRect(x * 1.9 - r * 0.13, y * 1.9 - r * 0.2, r * 0.26, r * 0.4);
  },
};

export function drawCharacter(c: Context, look: Look, color: Rgb, pose: Pose) {
  const { x, y, r, heading, speed, stride } = pose;
  c.save();
  c.translate(x, y);
  c.fillStyle = "rgba(0,0,0,0.42)";
  c.beginPath();
  c.ellipse(0, r * 0.78, r * 0.95, r * 0.4, 0, 0, TAU);
  c.fill();
  // 움직이는 쪽으로 늘어나고 걸음마다 살짝 떠오른다.
  const stretch = 1 + speed * 0.13;
  const flat = Math.abs(Math.cos(heading)) > 0.5;
  c.translate(0, -Math.abs(Math.sin(stride * Math.PI)) * r * 0.12 * speed);
  c.scale(flat ? stretch : 1 / stretch, flat ? 1 / stretch : stretch);
  BODIES[look](c, pose, color);
  c.restore();
}
