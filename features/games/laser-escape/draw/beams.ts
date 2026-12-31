import { SPAWN, VANISH, RECOVERY, beamsAt, ceaseAt, fireAt, stageOf, zoneAt, zoneRadius, PAD, type Attack } from "@/engines/laser/attacks";
import type { Beam } from "@/engines/laser/body";
import { drawOutline } from "./figure";
import { C, fade, type Ctx, type View } from "./palette";

const TAU = Math.PI * 2;
const X = (v: View, x: number) => v.x + x * v.k;
const Y = (v: View, y: number) => v.y + y * v.k;
export const colorOf = (a: Attack) => (a.fake || a.kind === "echo" ? C.special : C.red);

let hatch: CanvasPattern | null = null;
function stripes(c: Ctx) {
  if (hatch) return hatch;
  const tile = document.createElement("canvas");
  tile.width = tile.height = 24;
  const t = tile.getContext("2d")!;
  t.strokeStyle = C.warn;
  t.lineWidth = 5;
  for (const d of [-24, 0, 24]) {
    t.beginPath();
    t.moveTo(d - 4, 28);
    t.lineTo(d + 28, -4);
    t.stroke();
  }
  return (hatch = c.createPattern(tile, "repeat"));
}
const at: Beam[] = [];
const to: Beam[] = [];

/** 빛이 지나갈 자리. 켜지기 전에 어디가 위험한지 넓이로 보인다. */
function danger(c: Ctx, v: View, a: Attack) {
  const start = fireAt(a);
  const quad = (p: Beam, q: Beam) => {
    c.moveTo(X(v, p.ax), Y(v, p.ay));
    c.lineTo(X(v, p.bx), Y(v, p.by));
    c.lineTo(X(v, q.bx), Y(v, q.by));
    c.lineTo(X(v, q.ax), Y(v, q.ay));
    c.closePath();
  };
  const n = beamsAt(a, start, at);
  c.beginPath();
  switch (a.kind) {
    case "sweep":
    case "diagonal":
    case "barrier":
    case "over":
      beamsAt(a, ceaseAt(a), to);
      quad(at[0], to[0]);
      break;
    case "gate":
      beamsAt(a, ceaseAt(a), to);
      for (const [i, side] of [[0, -1], [1, 1]] as const) quad({ ...to[i], ax: side * 9, bx: side * 9 }, to[i]);
      break;
    case "rotate": {
      beamsAt(a, start + a.active * 0.45, to);
      c.moveTo(X(v, at[0].ax), Y(v, at[0].ay));
      for (let i = 0; i <= 10; i++) {
        beamsAt(a, start + a.active * 0.45 * (i / 10), to);
        c.lineTo(X(v, to[0].bx), Y(v, to[0].by));
      }
      c.closePath();
      break;
    }
    default:
      for (let i = 0; i < n; i++) {
        const b = at[i];
        const d = Math.hypot(b.bx - b.ax, b.by - b.ay) || 1;
        const w = b.r + 0.07;
        const [nx, ny] = [(-(b.by - b.ay) / d) * w, ((b.bx - b.ax) / d) * w];
        quad({ ax: b.ax + nx, ay: b.ay + ny, bx: b.bx + nx, by: b.by + ny, r: 0 }, { ax: b.ax - nx, ay: b.ay - ny, bx: b.bx - nx, by: b.by - ny, r: 0 });
      }
  }
}

export function drawWarning(c: Ctx, v: View, a: Attack, now: number, score: number) {
  const stage = stageOf(a, now);
  if (stage === "DONE" || stage === "DISAPPEAR" || stage === "RECOVERY") return;
  const t = now - a.born;
  const all = a.warn + a.lock;
  const fill = Math.min(1, t / all);
  const rise = Math.min(1, t / SPAWN);
  const locked = stage === "TARGET_LOCK";
  // 번쩍이지 않고 색과 굵기로만 알린다. 넓은 빨강이 1초에 세 번 넘게 번쩍이면 위험하다.
  const blink = 1;
  if (a.kind === "hands") return pads(c, v, a, now, fill, rise, score);
  if (a.kind === "pose") return gatePose(c, v, a, now, rise, score);
  if (a.kind === "zone") return haven(c, v, a, now, fill, rise);
  if (stage === "ACTIVE") return;
  c.save();
  if (a.fake) {
    // 환영은 채우지 않은 가는 점선이다. 진짜 경고와 헷갈리지 않는다.
    danger(c, v, a);
    c.strokeStyle = fade(C.special, 0.55 * rise * (1 - fill * 0.5));
    c.lineWidth = 1.5;
    c.setLineDash([3, 9]);
    c.stroke();
    c.restore();
    return;
  }
  danger(c, v, a);
  c.fillStyle = fade(locked ? C.red : C.warn, (0.09 + 0.12 * fill) * rise * blink);
  c.fill();
  c.save();
  c.clip();
  c.globalAlpha = (0.12 + 0.2 * fill) * rise;
  c.translate((t * 30) % 24, 0);
  c.fillStyle = stripes(c)!;
  c.fillRect(-60, -60, v.w + 120, v.h + 120);
  c.restore();
  danger(c, v, a);
  c.strokeStyle = fade(locked ? C.red : C.warn, 0.95 * rise * blink);
  c.lineWidth = locked ? 3.5 : 2.5;
  c.setLineDash([14, 9]);
  c.lineDashOffset = -t * 50;
  c.stroke();
  c.setLineDash([]);
  arrows(c, v, a, t, fill, rise);
  if (a.kind === "lock") reticle(c, v, a, t, fill, locked, rise);
  if (a.kind === "echo") {
    c.globalAlpha = 0.55 * rise;
    c.strokeStyle = C.special;
    c.lineWidth = 3;
    c.setLineDash([8, 6]);
    c.beginPath();
    c.arc(X(v, a.aim), Y(v, -0.73), 0.33 * v.k, 0, TAU);
    c.stroke();
  }
  c.restore();
}
/** 빛이 움직이는 쪽을 보이는 화살. */
function arrows(c: Ctx, v: View, a: Attack, t: number, fill: number, rise: number) {
  const way: Partial<Record<Attack["kind"], [number, number, number, number]>> = {
    sweep: [-a.side * 1.45, -1.35, a.side, 0],
    over: [-a.side * 1.45, -1.45, a.side, 0],
    barrier: [0, -1.75, 0, 1],
    diagonal: [-a.side * 1.15, -1.55, a.side * 0.8, 0.6],
    rotate: [-a.side * 1.2, -1.2, a.side * 0.9, 0.44],
  };
  const w = way[a.kind];
  if (!w) return;
  const [x, y, dx, dy] = w;
  c.save();
  c.translate(X(v, x), Y(v, y));
  c.rotate(Math.atan2(dy, dx));
  c.lineCap = c.lineJoin = "round";
  c.lineWidth = Math.max(4, v.k * 0.045);
  const s = v.k * 0.13;
  for (let i = 0; i < 3; i++) {
    const g = (t * 2.2 - i * 0.28) % 1;
    c.strokeStyle = fade(C.warn, rise * (0.35 + 0.65 * Math.max(0, Math.sin(g * Math.PI))) * (0.6 + 0.4 * fill));
    c.beginPath();
    c.moveTo(i * s * 1.1 - s, -s);
    c.lineTo(i * s * 1.1, 0);
    c.lineTo(i * s * 1.1 - s, s);
    c.stroke();
  }
  c.restore();
}
function reticle(c: Ctx, v: View, a: Attack, t: number, fill: number, locked: boolean, rise: number) {
  const [x, y] = [X(v, a.aim), Y(v, -0.73)];
  const r = v.k * (locked ? 0.42 : 0.42 + 0.5 * (1 - fill));
  c.save();
  c.translate(x, y);
  c.rotate(locked ? 0 : t * 1.6);
  c.globalAlpha = rise;
  c.strokeStyle = locked ? C.red : C.warn;
  c.lineWidth = locked ? 5 : 3;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.arc(0, 0, r, i * (TAU / 4) + 0.25, i * (TAU / 4) + 1.3);
    c.stroke();
    c.rotate(TAU / 4);
    c.beginPath();
    c.moveTo(r * 0.78, 0);
    c.lineTo(r * 1.22, 0);
    c.stroke();
    c.rotate(-TAU / 4);
  }
  c.restore();
}
function haven(c: Ctx, v: View, a: Attack, now: number, fill: number, rise: number) {
  const [zx, zy] = zoneAt(a);
  // 판정은 머리의 가운데로 하고, 보이는 원은 머리가 다 들어가는 크기로 그린다.
  const r = (zoneRadius(a) + 0.2) * v.k;
  const [x, y] = [X(v, zx), Y(v, zy)];
  const on = now >= fireAt(a);
  const out = Math.max(0, (now - ceaseAt(a)) / (RECOVERY + VANISH));
  if (out >= 1) return;
  c.save();
  c.globalAlpha = 1 - out;
  c.beginPath();
  c.rect(0, 0, v.w, v.h);
  c.arc(x, y, r, 0, TAU, true);
  if (on) {
    c.fillStyle = fade(C.red, 0.4);
    c.fill();
  } else {
    c.fillStyle = fade(C.warn, (0.05 + 0.1 * fill) * rise);
    c.fill();
    c.save();
    c.clip();
    c.globalAlpha = (0.08 + 0.14 * fill) * rise;
    c.fillStyle = stripes(c)!;
    c.fillRect(0, 0, v.w, v.h);
    c.restore();
  }
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = fade(C.safe, 0.14);
  c.fill();
  c.strokeStyle = C.safe;
  c.lineWidth = 5;
  c.stroke();
  c.beginPath();
  c.arc(x, y, r + 11, -TAU / 4, -TAU / 4 + TAU * fill);
  c.strokeStyle = on ? C.red : C.warn;
  c.lineWidth = 6;
  c.stroke();
  c.restore();
}
function pads(c: Ctx, v: View, a: Attack, now: number, fill: number, rise: number, score: number) {
  const out = Math.max(0, (now - ceaseAt(a)) / (RECOVERY + VANISH));
  const done = score >= 0;
  c.save();
  c.globalAlpha = rise * (1 - out);
  for (const [px, py] of a.pads!) {
    const [x, y] = [X(v, px), Y(v, py)];
    const r = PAD * v.k;
    c.fillStyle = fade(done ? C.safe : C.blue, 0.2);
    c.strokeStyle = done ? C.safe : C.blue;
    c.lineWidth = 5;
    c.beginPath();
    for (let i = 0; i < 6; i++) c.lineTo(x + Math.cos((i / 6) * TAU + 0.52) * r, y + Math.sin((i / 6) * TAU + 0.52) * r);
    c.closePath();
    c.fill();
    c.stroke();
    // 손바닥
    c.fillStyle = done ? C.safe : C.white;
    const u = r * 0.17;
    c.beginPath();
    c.roundRect(x - u * 1.7, y - u * 0.5, u * 3.4, u * 2.6, u);
    for (let i = 0; i < 4; i++) c.roundRect(x - u * 1.7 + i * u * 0.87, y - u * (i === 0 || i === 3 ? 2.1 : 2.6), u * 0.7, u * 2.4, u * 0.35);
    c.fill();
    c.beginPath();
    c.arc(x, y, r + 11, -TAU / 4, -TAU / 4 + TAU * fill);
    c.strokeStyle = fill > 0.8 ? C.red : C.warn;
    c.lineWidth = 6;
    c.stroke();
  }
  c.restore();
}
/** 다가오는 벽의 크기와 자리. 닿는 순간 실제 크기가 된다. */
function wallOf(v: View, a: Attack, now: number): { wall: View; alpha: number } | null {
  const out = Math.max(0, (now - ceaseAt(a)) / (RECOVERY + VANISH));
  if (out >= 1) return null;
  const near = 0.42 + 0.58 * Math.min(1, (now - a.born) / (a.warn + a.lock)) ** 1.6;
  return { wall: { ...v, k: v.k * near * (1 + out * 0.5), y: v.y + v.k * -0.55 * (1 - near) }, alpha: Math.min(1, (now - a.born) / SPAWN) * (1 - out) };
}
/** 플레이어 위에 겹치는 표시. 해내야 하는 것은 몸에 가리면 안 된다. layer는 비어 있는 층이다. */
export function drawGoal(layer: Ctx, v: View, a: Attack, now: number, score: number) {
  if (a.kind === "hands") return drawWarning(layer, v, a, now, score);
  if (a.kind === "pose") {
    const at = wallOf(v, a, now);
    if (!at) return;
    layer.globalAlpha = at.alpha;
    drawOutline(layer, at.wall, a.goal!.body, score >= 0 ? C.safe : C.white, null, a.fit.stand);
    layer.globalAlpha = 1;
  }
}
function gatePose(c: Ctx, v: View, a: Attack, now: number, rise: number, score: number) {
  const out = Math.max(0, (now - ceaseAt(a)) / (RECOVERY + VANISH));
  if (out >= 1) return;
  const ok = score >= 0;
  const { wall } = wallOf(v, a, now)!;
  c.save();
  c.globalAlpha = rise * (1 - out) * 0.95;
  const [l, r, t, b] = [X(wall, -2.1), X(wall, 2.1), Y(wall, -2), Y(wall, a.fit.stand ? 3.9 : 1.6)];
  const g = c.createLinearGradient(0, t, 0, b);
  g.addColorStop(0, fade(C.special, 0.42));
  g.addColorStop(1, fade(C.special, 0.16));
  c.fillStyle = g;
  c.beginPath();
  c.roundRect(l, t, r - l, b - t, 18);
  c.fill();
  c.strokeStyle = ok ? C.safe : C.special;
  c.lineWidth = 4;
  c.stroke();
  c.save();
  c.clip();
  c.strokeStyle = fade(C.special, 0.3);
  c.lineWidth = 1;
  c.beginPath();
  for (let x = l; x < r; x += wall.k * 0.35) {
    c.moveTo(x, t);
    c.lineTo(x, b);
  }
  for (let y = t; y < b; y += wall.k * 0.35) {
    c.moveTo(l, y);
    c.lineTo(r, y);
  }
  c.stroke();
  drawOutline(c, wall, a.goal!.body, ok ? C.safe : C.white, "#0B1322", a.fit.stand);
  c.restore();
  c.restore();
}

/** 켜진 빛. 바깥에서 안쪽으로 색을 겹쳐 가운데가 하얗게 탄다. glow에는 번짐에 쓸 굵은 줄을 그린다. */
export function drawBeams(c: Ctx, glow: Ctx, v: View, a: Attack, now: number, calm: boolean) {
  const stage = stageOf(a, now);
  if ((stage !== "ACTIVE" && stage !== "RECOVERY" && stage !== "TARGET_LOCK") || a.fake) return;
  const n = beamsAt(a, Math.min(now, ceaseAt(a)), at);
  const color = colorOf(a);
  const lock = stage === "TARGET_LOCK";
  // 켜지기 직전에는 실처럼 가는 빛이 모인다. 판정은 굵어지는 순간부터다.
  const power = lock ? 0.12 * ((now - a.born - a.warn) / a.lock) : stage === "ACTIVE" ? Math.min(1, 0.7 + (now - fireAt(a)) * 6) : 1 - (now - ceaseAt(a)) / RECOVERY;
  const flick = calm ? 1 : 0.9 + 0.1 * Math.sin(now * 90 + a.id);
  c.save();
  c.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const b = at[i];
    const p: [number, number, number, number] = [X(v, b.ax), Y(v, b.ay), X(v, b.bx), Y(v, b.by)];
    const w = b.r * 2 * v.k;
    const stroke = (g: Ctx, width: number, style: string) => {
      g.strokeStyle = style;
      g.lineWidth = Math.max(1, width);
      g.beginPath();
      g.moveTo(p[0], p[1]);
      g.lineTo(p[2], p[3]);
      g.stroke();
    };
    c.globalCompositeOperation = "lighter";
    if (!lock) {
      stroke(c, w * 3.4 * power * flick, fade(color, 0.14));
      stroke(c, w * 2 * power * flick, fade(color, 0.32));
    }
    c.globalCompositeOperation = "source-over";
    stroke(c, w * 1.15 * Math.max(0.12, power), color);
    stroke(c, w * 0.62 * power, "#FFD3DA");
    stroke(c, w * 0.34 * power, "#FFFFFF");
    if (!lock) {
      // 빛을 따라 흐르는 알갱이
      c.setLineDash([w * 2, w * 5]);
      c.lineDashOffset = -now * v.k * 9;
      stroke(c, w * 0.75 * power, fade("#FFFFFF", 0.55));
      c.setLineDash([]);
      stroke(glow, w * 2.6 * power, color);
    }
    for (const [x, y] of [[p[0], p[1]], [p[2], p[3]]]) if (x > -20 && x < v.w + 20 && y > -20 && y < v.h + 20) node(c, x, y, v.k * 0.1, color, now);
  }
  c.restore();
}
/** 빛이 끝나는 곳에 떠 있는 장치. 여기부터는 안전하다는 표시다. */
function node(c: Ctx, x: number, y: number, r: number, color: string, now: number) {
  c.save();
  c.translate(x, y);
  c.rotate(Math.PI / 4);
  c.fillStyle = "#131C2D";
  c.strokeStyle = "#AFC0DD";
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(-r, -r, r * 2, r * 2, r * 0.35);
  c.fill();
  c.stroke();
  c.rotate(now * 3);
  c.fillStyle = color;
  c.fillRect(-r * 0.4, -r * 0.4, r * 0.8, r * 0.8);
  c.restore();
}
