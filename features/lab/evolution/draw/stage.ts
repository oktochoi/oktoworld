import type { Creature } from "@/engines/evolution/creature";
import type { Environment, Terrain } from "@/engines/evolution/terrain";
import type { Pose } from "./creature";

/** 화면과 세계를 잇는다. scale은 1m가 몇 화소인지, (x, y)는 화면의 기준점에 오는 세계의 자리다. */
export interface Camera {
  x: number;
  y: number;
  scale: number;
}
export interface Frame {
  width: number;
  height: number;
  ratio: number;
  /** 기준점의 화면 위치(화소). */
  originX: number;
  originY: number;
}

export const toScreen = (camera: Camera, frame: Frame, x: number, y: number): [number, number] => [
  frame.originX + (x - camera.x) * camera.scale,
  frame.originY - (y - camera.y) * camera.scale,
];
export const toWorld = (camera: Camera, frame: Frame, x: number, y: number): [number, number] => [
  camera.x + (x - frame.originX) / camera.scale,
  camera.y - (y - frame.originY) / camera.scale,
];
export function worldSpace(context: CanvasRenderingContext2D, camera: Camera, { ratio, originX, originY }: Frame) {
  const s = camera.scale * ratio;
  context.setTransform(s, 0, 0, -s, (originX - camera.x * camera.scale) * ratio, (originY + camera.y * camera.scale) * ratio);
}
export const screenSpace = (context: CanvasRenderingContext2D, { ratio }: Frame) => context.setTransform(ratio, 0, 0, ratio, 0, 0);

/** -0.0m라고 적지 않는다. */
export const meters = (value: number) => `${(Math.abs(value) < 0.05 ? 0 : value).toFixed(1)}m`;

const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", sans-serif';
const nice = (raw: number) => [0.5, 1, 2, 5, 10, 20, 50, 100].find((step) => step >= raw) ?? 200;

/** 연구실의 모눈 벽. */
export function drawWall(context: CanvasRenderingContext2D, camera: Camera, frame: Frame, environment: Environment) {
  const { width, height } = frame;
  screenSpace(context, frame);
  const moon = environment.gravity < 3;
  context.fillStyle = moon ? "#E9E7F4" : "#F5F5EF";
  context.fillRect(0, 0, width, height);
  // 벽에 걸린 커다란 동그라미. 카메라보다 천천히 움직여 깊이를 준다.
  const drift = camera.x * camera.scale * 0.25;
  for (let i = -1; i < width / 340 + 2; i++) {
    const base = Math.floor(drift / 340) + i;
    const cx = base * 340 - drift + 120;
    const pick = Math.abs((base * 7919) % 5);
    context.fillStyle = ["rgba(41,70,232,0.05)", "rgba(185,247,93,0.2)", "rgba(255,101,91,0.07)", "rgba(90,145,255,0.08)", "rgba(255,182,143,0.13)"][pick];
    context.beginPath();
    context.arc(cx, height * (0.22 + pick * 0.07), 46 + pick * 17, 0, Math.PI * 2);
    context.fill();
  }
  const step = nice(46 / camera.scale);
  context.lineWidth = 1;
  context.strokeStyle = moon ? "#D6D3E6" : "#E3E5DD";
  context.beginPath();
  const [left, top] = toWorld(camera, frame, 0, 0);
  const [right, bottom] = toWorld(camera, frame, width, height);
  for (let x = Math.ceil(left / step) * step; x <= right; x += step) {
    const sx = Math.round(toScreen(camera, frame, x, 0)[0]) + 0.5;
    context.moveTo(sx, 0);
    context.lineTo(sx, height);
  }
  for (let y = Math.ceil(bottom / step) * step; y <= top; y += step) {
    const sy = Math.round(toScreen(camera, frame, 0, y)[1]) + 0.5;
    context.moveTo(0, sy);
    context.lineTo(width, sy);
  }
  context.stroke();
}

export interface GroundLook {
  /** 눈금의 숫자를 적는다. */
  numbers?: boolean;
  /** 여기까지만 칠한다(화면 아래 위치, 화소). 경주의 레인에서 쓴다. */
  until?: number;
}

export function drawGround(context: CanvasRenderingContext2D, camera: Camera, frame: Frame, terrain: Terrain, environment: Environment, { numbers = true, until = frame.height }: GroundLook = {}) {
  screenSpace(context, frame);
  const [left] = toWorld(camera, frame, 0, 0);
  const [right] = toWorld(camera, frame, frame.width, 0);
  const ice = environment.ground === "ice";
  const moon = environment.gravity < 3;
  const path = () => {
    context.beginPath();
    // 높이는 0.25m마다 정해져 있고 그 사이는 직선이다.
    for (let x = Math.floor(left / 0.25) * 0.25; x <= right + 0.25; x += 0.25) context.lineTo(...toScreen(camera, frame, x, terrain.height(x)));
  };
  path();
  context.lineTo(frame.width + 20, until);
  context.lineTo(-20, until);
  context.closePath();
  context.fillStyle = ice ? "#D7ECFB" : moon ? "#C9C5DA" : "#FFFFFF";
  context.fill();
  context.save();
  context.clip();
  // 바닥의 무늬도 세계에 붙어 있어 얼마나 빨리 가는지 느껴진다.
  context.strokeStyle = ice ? "rgba(255,255,255,0.9)" : moon ? "rgba(110,102,140,0.35)" : "rgba(23,25,35,0.09)";
  context.lineWidth = ice ? 3 : 2;
  context.lineCap = "round";
  for (let i = Math.floor(left / 0.7); i < right / 0.7 + 1; i++) {
    const roll = Math.abs(Math.imul(i, 2654435761) >>> 8) / 16777216;
    const x = i * 0.7 + roll * 0.4;
    const [sx, sy] = toScreen(camera, frame, x, terrain.height(x));
    const dy = 16 + roll * 38;
    context.beginPath();
    if (moon) context.ellipse(sx, sy + dy, 7 + roll * 8, 3 + roll * 2, 0, 0, 7);
    else if (ice) {
      context.moveTo(sx, sy + dy);
      context.lineTo(sx + 14 + roll * 12, sy + dy - 9);
    } else {
      context.moveTo(sx, sy + dy);
      context.lineTo(sx + 6 + roll * 9, sy + dy);
    }
    context.stroke();
  }
  context.restore();
  path();
  context.lineWidth = 3.5;
  context.lineJoin = "round";
  context.strokeStyle = ice ? "#5A91FF" : "#171923";
  context.stroke();

  const step = nice(58 / camera.scale);
  context.fillStyle = "#171923";
  context.strokeStyle = "#171923";
  context.lineWidth = 2;
  context.font = `700 12px ${FONT}`;
  context.textAlign = "center";
  for (let i = Math.ceil(left / step); i * step <= right; i++) {
    const x = i * step;
    const [sx, sy] = toScreen(camera, frame, x, terrain.height(x));
    context.beginPath();
    context.moveTo(sx, sy + 2);
    context.lineTo(sx, sy + 9);
    context.stroke();
    if (numbers) context.fillText(i === 0 ? "출발" : `${x}m`, sx, sy + 23);
  }
}

export function drawFlag(context: CanvasRenderingContext2D, camera: Camera, frame: Frame, terrain: Terrain, x: number, text: string, fill: string, time: number, tall = 96) {
  screenSpace(context, frame);
  const [sx, sy] = toScreen(camera, frame, x, terrain.height(x));
  if (sx < -120 || sx > frame.width + 40) return;
  context.strokeStyle = "#171923";
  context.lineWidth = 3;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(sx, sy);
  context.lineTo(sx, sy - tall);
  context.stroke();
  context.font = `700 12.5px ${FONT}`;
  const wide = context.measureText(text).width + 20;
  const wavy = (t: number) => Math.sin(time * 3 - t * 5) * 2.4 * t;
  context.beginPath();
  context.moveTo(sx, sy - tall);
  for (let t = 0; t <= 1.001; t += 0.125) context.lineTo(sx + wide * t, sy - tall + wavy(t));
  for (let t = 1; t >= -0.001; t -= 0.125) context.lineTo(sx + wide * t, sy - tall + 25 + wavy(t));
  context.closePath();
  context.fillStyle = fill;
  context.fill();
  context.lineWidth = 2;
  context.stroke();
  context.fillStyle = "#171923";
  context.textAlign = "left";
  context.fillText(text, sx + 9, sy - tall + 17 + wavy(0.5));
}

/** 발밑의 그림자. 몸이 높이 뜰수록 옅고 넓어진다. */
export function drawShadow(context: CanvasRenderingContext2D, camera: Camera, frame: Frame, terrain: Terrain, creature: Creature, { x, y }: Pose) {
  let left = Infinity;
  let right = -Infinity;
  let low = Infinity;
  for (let i = 0; i < creature.nodes.length; i++) {
    left = Math.min(left, x[i]);
    right = Math.max(right, x[i]);
    low = Math.min(low, y[i] - creature.nodes[i].radius - terrain.height(x[i]));
  }
  const middle = (left + right) / 2;
  const lift = Math.max(0, low);
  screenSpace(context, frame);
  const [sx, sy] = toScreen(camera, frame, middle, terrain.height(middle));
  context.fillStyle = `rgba(23,25,35,${0.16 / (1 + lift * 2)})`;
  context.beginPath();
  context.ellipse(sx, sy + 3, ((right - left) / 2 + 0.12 + lift * 0.2) * camera.scale, 5 + lift * 3, 0, 0, Math.PI * 2);
  context.fill();
}

export function drawTag(context: CanvasRenderingContext2D, frame: Frame, x: number, y: number, text: string, fill = "#171923", ink = "#FFFFFF") {
  screenSpace(context, frame);
  context.font = `700 12.5px ${FONT}`;
  context.textAlign = "center";
  const wide = context.measureText(text).width + 16;
  const cx = Math.min(frame.width - wide / 2 - 6, Math.max(wide / 2 + 6, x));
  context.beginPath();
  context.roundRect(cx - wide / 2, y - 22, wide, 22, 11);
  context.fillStyle = fill;
  context.fill();
  context.beginPath();
  context.moveTo(x - 5, y - 1);
  context.lineTo(x + 5, y - 1);
  context.lineTo(x, y + 5);
  context.fill();
  context.fillStyle = ink;
  context.fillText(text, cx, y - 6.5);
}

export interface Confetti {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  life: number;
  color: string;
}
const COLORS = ["#2946E8", "#B9F75D", "#FF655B", "#5A91FF", "#FFB68F"];
export const burst = (x: number, y: number, count = 46): Confetti[] =>
  Array.from({ length: count }, (_, i) => ({
    x,
    y,
    vx: (Math.random() - 0.5) * 460,
    vy: -180 - Math.random() * 330,
    spin: Math.random() * 7,
    life: 1.5 + Math.random() * 0.6,
    color: COLORS[i % COLORS.length],
  }));
export function drawConfetti(context: CanvasRenderingContext2D, frame: Frame, list: Confetti[], dt: number) {
  screenSpace(context, frame);
  for (const piece of list) {
    piece.life -= dt;
    piece.vy += 620 * dt;
    piece.vx *= 1 - dt * 1.4;
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.spin += dt * 7;
    context.save();
    context.translate(piece.x, piece.y);
    context.rotate(piece.spin);
    context.globalAlpha = Math.max(0, Math.min(1, piece.life * 2));
    context.fillStyle = piece.color;
    context.fillRect(-4, -2.5 * Math.abs(Math.cos(piece.spin * 1.7)), 8, 5 * Math.abs(Math.cos(piece.spin * 1.7)));
    context.restore();
  }
  return list.filter(({ life }) => life > 0);
}
