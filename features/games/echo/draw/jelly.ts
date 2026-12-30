import { BODY, HIT } from "../../../../engines/echo/rules.ts";
import { PLAYER, mix, rgba, type Rgb } from "./palette.ts";

export type Mood = "calm" | "worry" | "happy" | "dash" | "ouch";
type Ctx = CanvasRenderingContext2D;

/**
 * 말랑한 몸의 움직임. 규칙이 정한 자리는 건드리지 않고 겉모습만 용수철처럼 늦게 따라온다.
 * 분신도 같은 몸을 쓰므로 기록된 움직임이 그대로 표정이 된다.
 */
export class Puppet {
  /** 늘어난 정도. 음수면 납작해진다. */
  stretch = 0;
  private pull = 0;
  angle = 0;
  lookX = 0;
  lookY = 0;
  /** 더듬이가 뒤로 눕는 정도. */
  sway = 0;
  swayY = 0;
  private lastX = 0;
  private lastY = 0;

  update(dt: number, vx: number, vy: number) {
    const speed = Math.sqrt(vx * vx + vy * vy);
    const want = Math.min(0.42, speed / 1250);
    // 갑자기 느려지면 앞으로 쏠리며 납작해진다.
    const before = Math.sqrt(this.lastX * this.lastX + this.lastY * this.lastY);
    const turn = speed > 60 && before > 60 ? 1 - (vx * this.lastX + vy * this.lastY) / (speed * before) : 0;
    this.pull += Math.max(-7, Math.min(7, (speed - before) * 0.012)) - turn * 2.4;
    const h = Math.min(dt, 1 / 30);
    this.pull += ((want - this.stretch) * 260 - this.pull * 17) * h;
    this.stretch = Math.max(-0.34, Math.min(0.62, this.stretch + this.pull * h));
    if (speed > 30) {
      // 몸은 앞뒤가 같아서 반 바퀴 안쪽의 가까운 쪽으로 돈다.
      const to = Math.atan2(vy, vx);
      const off = Math.atan2(Math.sin(2 * (to - this.angle)), Math.cos(2 * (to - this.angle))) / 2;
      this.angle += off * Math.min(1, h * 22);
    }
    const reach = Math.min(1, speed / 220);
    const k = Math.min(1, h * 16);
    this.lookX += ((speed > 20 ? (vx / speed) * reach : 0) - this.lookX) * k;
    this.lookY += ((speed > 20 ? (vy / speed) * reach : 0) - this.lookY) * k;
    this.sway += (-vx / 330 - this.sway) * Math.min(1, h * 9);
    this.swayY += (-vy / 330 - this.swayY) * Math.min(1, h * 9);
    this.lastX = vx;
    this.lastY = vy;
  }
}

/** 둥근 덩어리의 둘레. 가만히 있어도 조금씩 출렁인다. */
function blob(ctx: Ctx, r: number, puppet: Puppet, time: number, wobble: number) {
  const n = 10;
  const sx = 1 + puppet.stretch;
  const sy = 1 / (1 + puppet.stretch * 0.85);
  const cos = Math.cos(puppet.angle);
  const sin = Math.sin(puppet.angle);
  const at = (i: number) => {
    const a = (i / n) * Math.PI * 2;
    const w = 1 + wobble * (Math.sin(3 * a + time * 5) * 0.022 + Math.sin(2 * a - time * 3.1) * 0.026);
    const x = Math.cos(a) * r * w * sx;
    const y = Math.sin(a) * r * w * sy;
    // 돌린 다음 아래쪽만 살짝 눌러 바닥에 앉은 젤리로 만든다.
    const px = x * cos - y * sin;
    const py = x * sin + y * cos;
    return [px, py > 0 ? py * 0.93 : py] as const;
  };
  ctx.beginPath();
  let [ax, ay] = at(n - 1);
  let [bx, by] = at(0);
  ctx.moveTo((ax + bx) / 2, (ay + by) / 2);
  for (let i = 0; i < n; i++) {
    [ax, ay] = [bx, by];
    [bx, by] = at((i + 1) % n);
    ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
  }
  ctx.closePath();
}

function eyes(ctx: Ctx, puppet: Puppet, mood: Mood, blink: number, ghost: boolean, ink: string) {
  const ox = puppet.lookX * 5.5;
  const oy = puppet.lookY * 4.5 - 2.5;
  const wide = mood === "worry" ? 1.16 : 1;
  for (const side of [-1, 1]) {
    const x = ox + side * 8.6;
    ctx.save();
    ctx.translate(x, oy);
    if (mood === "happy") {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 3, 5, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else if (mood === "ouch") {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.lineTo(4, 4);
      ctx.moveTo(4, -4);
      ctx.lineTo(-4, 4);
      ctx.stroke();
    } else if (ghost) {
      // 분신의 눈은 비어 있다. 색을 몰라도 나와 구별된다.
      ctx.fillStyle = "rgba(12,15,32,0.88)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.2, 7 * blink, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.2 * wide, 8.8 * wide * blink, 0, 0, Math.PI * 2);
      ctx.fill();
      if (blink > 0.4) {
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.ellipse(puppet.lookX * 3, puppet.lookY * 3.4 + 0.6, mood === "worry" ? 3 : 4.3, mood === "worry" ? 3.4 : 5.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(puppet.lookX * 3 + 1.5, puppet.lookY * 3.4 - 1.6, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (mood === "dash") {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(side * 7, -10);
        ctx.lineTo(side * -4, -6);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  if (ghost && mood !== "ouch") return;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (mood === "worry") ctx.ellipse(ox, oy + 12.5, 2.6, 3.2, 0, 0, Math.PI * 2);
  else if (mood === "ouch") ctx.arc(ox, oy + 15, 3.6, Math.PI * 1.15, Math.PI * 1.85);
  else ctx.arc(ox, oy + 9.5, mood === "happy" ? 4.6 : 3.2, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
}

const INK = "#1B2410";
const DARK: Rgb = [74, 128, 28];
const WHITE: Rgb = [255, 255, 255];

export interface PlayerLook {
  x: number;
  y: number;
  time: number;
  mood: Mood;
  scale?: number;
  shield?: boolean;
  /** 통과하는 동안 옅어진다. */
  ghost?: number;
}
export function drawPlayer(ctx: Ctx, puppet: Puppet, { x, y, time, mood, scale = 1, shield, ghost = 0 }: PlayerLook) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(5,7,18,0.42)";
  ctx.beginPath();
  ctx.ellipse(0, 21, 21, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1 - ghost * 0.5;
  // 더듬이. 분신에게는 없는 나만의 표시다.
  const tipX = puppet.sway * 13 + Math.sin(time * 3) * 1.5;
  const tipY = -BODY - 15 + Math.min(9, Math.abs(puppet.sway) * 5) + puppet.swayY * 5;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(0, -BODY + 5);
  ctx.quadraticCurveTo(0, -BODY - 8, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = rgba(mix(PLAYER, DARK, 0.45));
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(tipX, tipY, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFE667";
  ctx.beginPath();
  ctx.arc(tipX, tipY, 4.4, 0, Math.PI * 2);
  ctx.fill();

  blob(ctx, BODY, puppet, time, 1);
  const body = ctx.createRadialGradient(-7, -11, 3, 0, 2, BODY * 1.25);
  body.addColorStop(0, "#F6FFD2");
  body.addColorStop(0.42, rgba(PLAYER));
  body.addColorStop(1, "#93D43B");
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3.4;
  ctx.stroke();
  // 젤리 속에 맺힌 빛.
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.beginPath();
  ctx.ellipse(-10 + puppet.sway * 2, -14 + puppet.swayY * 2, 5.4, 3, -0.6, 0, Math.PI * 2);
  ctx.fill();
  const blink = time % 3.7 < 0.12 ? 0.12 : 1;
  eyes(ctx, puppet, mood, blink, false, INK);
  ctx.fillStyle = "rgba(255,120,120,0.35)";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(puppet.lookX * 5 + side * 15.5, puppet.lookY * 4 + 5.5, 3.2, 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (shield) {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(122,226,255,0.95)";
    ctx.lineWidth = 3;
    ctx.fillStyle = "rgba(122,226,255,0.13)";
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI * 2 + time * 0.7;
      ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * 37, Math.sin(a) * 37);
    }
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export interface EchoLook {
  x: number;
  y: number;
  time: number;
  color: Rgb;
  /** 1이면 아직 부딪히지 않는다. */
  soft: number;
  /** 대시 직전의 번쩍임. */
  tell: boolean;
  scale?: number;
  alpha?: number;
  /** 잡은 분신을 강조한다. */
  marked?: boolean;
  /** 많을 때는 그라데이션을 생략한다. */
  plain?: boolean;
}
export function drawEcho(ctx: Ctx, puppet: Puppet, { x, y, time, color, soft, tell, scale = 1, alpha = 1, marked, plain }: EchoLook) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha * (soft ? 0.42 : 1);
  blob(ctx, BODY, puppet, time, 1.5);
  if (plain) ctx.fillStyle = rgba(color, 0.36);
  else {
    const body = ctx.createRadialGradient(0, -6, 2, 0, 0, BODY * 1.15);
    body.addColorStop(0, rgba(mix(color, WHITE, 0.45), 0.62));
    body.addColorStop(0.55, rgba(color, 0.34));
    body.addColorStop(1, rgba(color, 0.2));
    ctx.fillStyle = body;
  }
  ctx.fill();
  if (soft) ctx.setLineDash([6, 6]);
  ctx.strokeStyle = rgba(tell || marked ? mix(color, WHITE, 0.6) : color);
  ctx.lineWidth = tell || marked ? 4.5 : 3;
  ctx.stroke();
  ctx.setLineDash([]);
  if (!soft) {
    // 실제로 부딪히는 넓이. 바깥의 옅은 몸은 닿아도 된다.
    ctx.fillStyle = rgba(color, 0.4);
    ctx.beginPath();
    ctx.arc(0, 0, HIT, 0, Math.PI * 2);
    ctx.fill();
  }
  eyes(ctx, puppet, "calm", 1, true, "#0C0F20");
  if (tell) {
    // 뾰족한 느낌표. 곧 튀어 나간다.
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(-4, -BODY - 22);
    ctx.lineTo(4, -BODY - 22);
    ctx.lineTo(1.6, -BODY - 10);
    ctx.lineTo(-1.6, -BODY - 10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -BODY - 5.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
