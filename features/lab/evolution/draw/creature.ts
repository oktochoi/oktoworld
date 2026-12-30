import type { Creature } from "@/engines/evolution/creature";

/** 그릴 때 필요한 만큼만. 물리의 Body도, 편집기의 설계도도 이 모양이면 된다. */
export interface Pose {
  x: ArrayLike<number>;
  y: ArrayLike<number>;
  /** 근육마다 쉬는 길이에서 늘거나 준 비율. 없으면 쉬는 색이다. */
  drive?: ArrayLike<number>;
}

export interface Look {
  hue: number;
  /** 멀리 있는 여럿은 몸통만 그린다. */
  plain?: boolean;
  /** 눈이 바라보는 쪽 -1~1. */
  lookX?: number;
  lookY?: number;
  /** 눈을 감은 정도 0~1. */
  blink?: number;
  happy?: boolean;
}

export const CONTRACT = [255, 101, 91] as const;
export const RELAX = [90, 145, 255] as const;
const REST = [196, 188, 214] as const;
const mix = (a: readonly number[], b: readonly number[], t: number) =>
  `rgb(${a.map((value, i) => Math.round(value + (b[i] - value) * t)).join()})`;
/** 줄면 빨강, 늘면 파랑, 쉬면 회색. */
export const muscleColor = (drive: number) =>
  drive < 0 ? mix(REST, CONTRACT, Math.min(1, -drive / 0.2)) : mix(REST, RELAX, Math.min(1, drive / 0.2));

interface Shape {
  /** 서로 이어진 관절 셋이 만드는 살. */
  flesh: number[][];
  head: number;
  feet: Set<number>;
}
const shapes = new WeakMap<Creature, Shape>();

function shapeOf(creature: Creature): Shape {
  const known = shapes.get(creature);
  if (known) return known;
  const { nodes, bones, muscles } = creature;
  const linked = new Set([...bones, ...muscles].map(({ a, b }) => (a < b ? `${a}-${b}` : `${b}-${a}`)));
  const flesh: number[][] = [];
  for (let a = 0; a < nodes.length; a++)
    for (let b = a + 1; b < nodes.length; b++)
      for (let c = b + 1; c < nodes.length; c++)
        if (linked.has(`${a}-${b}`) && linked.has(`${b}-${c}`) && linked.has(`${a}-${c}`)) flesh.push([a, b, c]);
  const low = Math.min(...nodes.map(({ y, radius }) => y - radius));
  let head = 0;
  nodes.forEach((node, i) => {
    // 높고 앞에 있고 큰 관절이 얼굴이 된다.
    const value = ({ x, y, radius }: typeof node) => y + x * 0.35 + radius * 6;
    if (value(node) > value(nodes[head])) head = i;
  });
  const feet = new Set(nodes.flatMap(({ y, radius }, i) => (y - radius < low + 0.06 && i !== head ? [i] : [])));
  const shape = { flesh, head, feet: feet.size === nodes.length - 1 ? new Set<number>() : feet };
  shapes.set(creature, shape);
  return shape;
}
export const headOf = (creature: Creature) => shapeOf(creature).head;

const TAU = Math.PI * 2;

/**
 * 생명체 한 마리. 좌표는 미터이고 위가 +y다. context에는 이미 확대와 이동이 걸려 있어야 한다.
 * 살 → 근육 → 뼈 → 발 → 얼굴 순서로 겹친다.
 */
export function drawCreature(context: CanvasRenderingContext2D, creature: Creature, { x, y, drive }: Pose, look: Look) {
  const { nodes, bones, muscles } = creature;
  const { flesh, head, feet } = shapeOf(creature);
  const skin = look.plain ? `hsl(${look.hue} 46% 84%)` : `hsl(${look.hue} 88% 74%)`;
  const line = look.plain ? `hsl(${look.hue} 26% 70%)` : `hsl(${look.hue} 48% 24%)`;
  const edge = 0.028;
  context.lineCap = context.lineJoin = "round";

  // 굵은 선과 원을 같은 색으로 겹쳐 한 덩어리의 살처럼 보이게 한다. 테두리는 조금 크게 먼저 칠한다.
  for (const [grow, fill] of [[edge, line], [0, skin]] as const) {
    context.fillStyle = context.strokeStyle = fill;
    for (const [a, b, c] of flesh) {
      context.beginPath();
      context.moveTo(x[a], y[a]);
      context.lineTo(x[b], y[b]);
      context.lineTo(x[c], y[c]);
      context.closePath();
      context.fill();
      if (grow) {
        context.lineWidth = 2 * grow + 0.05;
        context.stroke();
      }
    }
    for (const links of [bones, muscles]) {
      for (const { a, b } of links) {
        context.lineWidth = (nodes[a].radius + nodes[b].radius) * (links === bones ? 0.82 : 0.6) + grow * 2;
        context.beginPath();
        context.moveTo(x[a], y[a]);
        context.lineTo(x[b], y[b]);
        context.stroke();
      }
    }
    for (let i = 0; i < nodes.length; i++) {
      context.beginPath();
      context.arc(x[i], y[i], nodes[i].radius + grow, 0, TAU);
      context.fill();
    }
  }
  if (look.plain) return;

  muscles.forEach(({ a, b }, k) => {
    const dx = x[b] - x[a];
    const dy = y[b] - y[a];
    const length = Math.sqrt(dx * dx + dy * dy) || 1e-6;
    const pull = drive?.[k] ?? 0;
    // 부피가 그대로라면 짧아진 만큼 굵어진다.
    const thick = Math.min(0.1, (nodes[a].radius + nodes[b].radius) * 0.3) / Math.sqrt(Math.max(0.4, 1 + pull * 2.4));
    const nx = (-dy / length) * thick;
    const ny = (dx / length) * thick;
    const at = (t: number, side: number): [number, number] => [x[a] + dx * t + nx * side, y[a] + dy * t + ny * side];
    context.beginPath();
    context.moveTo(...at(0.08, 0));
    context.bezierCurveTo(...at(0.28, 1.5), ...at(0.72, 1.5), ...at(0.92, 0));
    context.bezierCurveTo(...at(0.72, -1.5), ...at(0.28, -1.5), ...at(0.08, 0));
    context.fillStyle = muscleColor(pull);
    context.fill();
    context.lineWidth = 0.014;
    context.strokeStyle = "rgba(23,25,35,0.45)";
    context.stroke();
    context.beginPath();
    context.moveTo(...at(0.3, 0.55));
    context.quadraticCurveTo(...at(0.5, 0.85), ...at(0.7, 0.55));
    context.strokeStyle = "rgba(255,255,255,0.65)";
    context.lineWidth = 0.016;
    context.stroke();
  });

  context.strokeStyle = "rgba(255,253,244,0.92)";
  for (const { a, b } of bones) {
    context.lineWidth = Math.min(0.05, nodes[a].radius * 0.42);
    context.beginPath();
    context.moveTo(x[a], y[a]);
    context.lineTo(x[b], y[b]);
    context.stroke();
  }
  for (let i = 0; i < nodes.length; i++) {
    if (i === head) continue;
    const foot = feet.has(i);
    context.beginPath();
    context.arc(x[i], y[i], nodes[i].radius * (foot ? 0.92 : 0.5), 0, TAU);
    context.fillStyle = foot ? `hsl(${look.hue} 45% 34%)` : "#FFFDF4";
    context.fill();
    if (foot) {
      context.beginPath();
      context.arc(x[i] - nodes[i].radius * 0.25, y[i] + nodes[i].radius * 0.3, nodes[i].radius * 0.26, 0, TAU);
      context.fillStyle = "rgba(255,255,255,0.4)";
      context.fill();
    }
  }
  face(context, x[head], y[head], Math.max(0.12, nodes[head].radius * 1.12), look);
}

function face(context: CanvasRenderingContext2D, x: number, y: number, size: number, { lookX = 0.4, lookY = 0, blink = 0, happy }: Look) {
  const eye = size * 0.5;
  for (const side of [-1, 1]) {
    const ex = x + side * size * 0.5 + size * 0.1;
    const ey = y + size * 0.28;
    context.beginPath();
    context.ellipse(ex, ey, eye, eye * Math.max(0.08, 1 - blink), 0, 0, TAU);
    context.fillStyle = "#FFFFFF";
    context.fill();
    context.lineWidth = size * 0.12;
    context.strokeStyle = "#171923";
    context.stroke();
    if (blink > 0.7) continue;
    context.beginPath();
    context.arc(ex + lookX * eye * 0.42, ey + lookY * eye * 0.42, eye * 0.52, 0, TAU);
    context.fillStyle = "#171923";
    context.fill();
    context.beginPath();
    context.arc(ex + lookX * eye * 0.42 + eye * 0.18, ey + lookY * eye * 0.42 + eye * 0.2, eye * 0.17, 0, TAU);
    context.fillStyle = "#FFFFFF";
    context.fill();
  }
  context.beginPath();
  if (happy) {
    context.arc(x + size * 0.1, y - size * 0.3, size * 0.32, Math.PI, 0);
    context.fillStyle = "#171923";
    context.fill();
  } else {
    context.arc(x + size * 0.1, y - size * 0.22, size * 0.24, Math.PI * 1.15, -Math.PI * 0.15);
    context.lineWidth = size * 0.1;
    context.strokeStyle = "#171923";
    context.stroke();
  }
}

/** 설계도를 제자리에 선 그대로 그린다. 고르는 단추와 저장 목록이 쓴다. */
export function drawPortrait(canvas: HTMLCanvasElement, creature: Creature, padding = 0.12) {
  const context = canvas.getContext("2d");
  if (!context || !creature.nodes.length) return;
  const { nodes } = creature;
  const left = Math.min(...nodes.map((n) => n.x - n.radius));
  const right = Math.max(...nodes.map((n) => n.x + n.radius));
  const low = Math.min(...nodes.map((n) => n.y - n.radius));
  const high = Math.max(...nodes.map((n) => n.y + n.radius));
  const scale = Math.min(canvas.width / (right - left + padding * 2), canvas.height / (high - low + padding * 2));
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.setTransform(scale, 0, 0, -scale, canvas.width / 2 - ((left + right) / 2) * scale, canvas.height / 2 + ((low + high) / 2) * scale);
  drawCreature(context, creature, { x: nodes.map((n) => n.x), y: nodes.map((n) => n.y) }, { hue: creature.hue });
}
