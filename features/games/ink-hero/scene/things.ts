import { createRandom } from "../../../../engines/random.ts";
import type { P } from "../../../../engines/ink/geometry.ts";
import type { InkId } from "../../../../engines/ink/materials.ts";
import { THICK } from "../../../../engines/ink/materials.ts";
import { star } from "./octo.ts";
import { puff } from "./paint.ts";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** 여기의 그림은 모두 1m를 1로 보고, y는 아래로 커진다. 부르는 쪽이 자리와 크기를 맞춘다. */
function put(c: Ctx, fill: string | CanvasGradient, line: string, width: number, draw: () => void) {
  c.beginPath();
  draw();
  c.fillStyle = fill;
  c.fill();
  if (width) {
    c.strokeStyle = line;
    c.lineWidth = width;
    c.lineJoin = c.lineCap = "round";
    c.stroke();
  }
}
const down = (c: Ctx, y0: number, y1: number, a: string, b: string) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
};
const eyes = (c: Ctx, x: number, y: number, r: number, gap: number, lookX: number, lookY: number, angry: number) => {
  for (const s of [-1, 1]) {
    put(c, "#fff", "#2B2F4A", r * 0.22, () => c.ellipse(x + s * gap, y, r, r * 1.1, 0, 0, TAU));
    put(c, "#20243C", "", 0, () => c.arc(x + s * gap + lookX * r * 0.4, y + lookY * r * 0.4, r * 0.52, 0, TAU));
    c.strokeStyle = "#2B2F4A";
    c.lineWidth = r * 0.55;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x + s * (gap - r * 1.05), y - r * (1.35 - angry * 0.55));
    c.lineTo(x + s * (gap + r * 1.05), y - r * (1.35 + angry * 0.45));
    c.stroke();
  }
};
/** 심술궂은 바위. 구르는 대로 얼굴도 함께 돈다. */
export function rock(c: Ctx, r: number, seed: number, storm = false) {
  const q = createRandom(seed * 31 + 7);
  const n = 11;
  const knobs = Array.from({ length: n }, (_, i) => [((i + q() * 0.3) / n) * TAU, r * (0.95 + q() * 0.08)]);
  const g = c.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.15);
  const [a, b, d] = storm ? ["#C9BFE0", "#8A7FB4", "#544A80"] : ["#D9D3CC", "#A39A9C", "#6A6076"];
  g.addColorStop(0, a);
  g.addColorStop(0.55, b);
  g.addColorStop(1, d);
  put(c, g, "#3D3650", 0.05, () => {
    knobs.forEach(([t, k], i) => {
      const [t2, k2] = knobs[(i + 1) % n];
      const [x, y, x2, y2] = [Math.cos(t) * k, Math.sin(t) * k, Math.cos(t2) * k2, Math.sin(t2) * k2];
      if (!i) c.moveTo((x + Math.cos(knobs[n - 1][0]) * knobs[n - 1][1]) / 2, (y + Math.sin(knobs[n - 1][0]) * knobs[n - 1][1]) / 2);
      c.quadraticCurveTo(x * 1.03, y * 1.03, (x + x2) / 2, (y + y2) / 2);
    });
    c.closePath();
  });
  c.strokeStyle = "rgba(61,54,80,.45)";
  c.lineWidth = 0.028;
  for (const [x, y, t] of [[0.42, -0.45, 0.4], [-0.6, 0.3, 2], [0.5, 0.5, -0.6]] as const) {
    c.beginPath();
    c.moveTo(x * r, y * r);
    c.lineTo((x + Math.cos(t) * 0.22) * r, (y + Math.sin(t) * 0.2) * r);
    c.lineTo((x + Math.cos(t + 0.8) * 0.3) * r, (y + Math.sin(t + 0.8) * 0.3) * r);
    c.stroke();
  }
  put(c, "rgba(255,255,255,.5)", "", 0, () => c.ellipse(-r * 0.42, -r * 0.55, r * 0.22, r * 0.1, -0.6, 0, TAU));
  put(c, "#8FBF63", "", 0, () => {
    c.ellipse(r * 0.3, -r * 0.84, r * 0.3, r * 0.1, 0.3, 0, TAU);
  });
  eyes(c, 0, -r * 0.05, r * 0.17, r * 0.27, 0.2, 0.3, 1);
  c.strokeStyle = "#2B2F4A";
  c.lineWidth = r * 0.075;
  c.beginPath();
  c.moveTo(-r * 0.22, r * 0.38);
  c.quadraticCurveTo(0, r * 0.24, r * 0.22, r * 0.38);
  c.stroke();
}
export function ball(c: Ctx, r: number) {
  const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
  g.addColorStop(0, "#FFF3C9");
  g.addColorStop(0.5, "#FFCA45");
  g.addColorStop(1, "#E28F22");
  put(c, g, "#8F5212", 0.045, () => c.arc(0, 0, r * 0.97, 0, TAU));
  c.save();
  c.beginPath();
  c.arc(0, 0, r * 0.92, 0, TAU);
  c.clip();
  c.strokeStyle = "#EF5366";
  c.lineWidth = r * 0.3;
  c.beginPath();
  c.moveTo(-r, -r * 0.25);
  c.quadraticCurveTo(0, r * 0.35, r, -r * 0.25);
  c.stroke();
  c.restore();
  put(c, "#fff", "#8F5212", 0.02, () => star(c, 0, r * 0.05, r * 0.28, 0, 5, 0.5));
  put(c, "rgba(255,255,255,.75)", "", 0, () => c.ellipse(-r * 0.42, -r * 0.52, r * 0.2, r * 0.1, -0.6, 0, TAU));
}
export function drop(c: Ctx, r: number, vx: number, vy: number) {
  c.save();
  c.rotate(Math.atan2(vx, -vy));
  put(c, down(c, -r * 2, r, "#CFF0FF", "#3E9FE0"), "#2B6FB0", 0.022, () => {
    c.moveTo(0, -r * 2.3);
    c.bezierCurveTo(r * 0.4, -r * 1.2, r, -r * 0.5, r, 0);
    c.arc(0, 0, r, 0, Math.PI);
    c.bezierCurveTo(-r, -r * 0.5, -r * 0.4, -r * 1.2, 0, -r * 2.3);
  });
  put(c, "rgba(255,255,255,.85)", "", 0, () => c.ellipse(-r * 0.38, 0, r * 0.18, r * 0.36, 0.2, 0, TAU));
  c.restore();
}
export function hail(c: Ctx, r: number) {
  put(c, down(c, -r, r, "#FFFFFF", "#9FD0F2"), "#5684B8", 0.028, () => {
    for (let i = 0; i < 6; i++) c.lineTo(Math.cos((i / 6) * TAU + 0.3) * r * 1.05, Math.sin((i / 6) * TAU + 0.3) * r * 1.05);
    c.closePath();
  });
  c.strokeStyle = "rgba(86,132,184,.55)";
  c.lineWidth = 0.016;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + 0.3;
    c.beginPath();
    c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    c.lineTo(-Math.cos(a) * r, -Math.sin(a) * r);
    c.stroke();
  }
}
export function crate(c: Ctx, w: number, h: number) {
  put(c, down(c, -h / 2, h / 2, "#F0C183", "#C48748"), "#5F3A20", 0.05, () => c.roundRect(-w / 2 + 0.02, -h / 2 + 0.02, w - 0.04, h - 0.04, 0.05));
  c.strokeStyle = "rgba(95,58,32,.45)";
  c.lineWidth = 0.022;
  for (let y = -h / 2 + 0.2; y < h / 2 - 0.1; y += 0.2) {
    c.beginPath();
    c.moveTo(-w / 2 + 0.08, y);
    c.lineTo(w / 2 - 0.08, y);
    c.stroke();
  }
  put(c, "#DDA262", "#5F3A20", 0.03, () => {
    c.rect(-w / 2 + 0.03, -h / 2 + 0.03, w - 0.06, 0.13);
    c.rect(-w / 2 + 0.03, h / 2 - 0.16, w - 0.06, 0.13);
  });
  c.save();
  c.lineWidth = 0.15;
  c.lineCap = "butt";
  c.strokeStyle = "#5F3A20";
  c.beginPath();
  c.moveTo(-w / 2 + 0.1, h / 2 - 0.17);
  c.lineTo(w / 2 - 0.1, -h / 2 + 0.17);
  c.stroke();
  c.lineWidth = 0.095;
  c.strokeStyle = "#E8B376";
  c.stroke();
  c.restore();
  c.fillStyle = "#5F3A20";
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) put(c, "#6E5236", "", 0, () => c.arc(sx * (w / 2 - 0.1), sy * (h / 2 - 0.095), 0.026, 0, TAU));
}
const DOTS = ["#5BC8F2", "#A7DB6A", "#FFCA45", "#FF8C92", "#AE8BF0"];
export function domino(c: Ctx, w: number, h: number, i: number) {
  const color = DOTS[i % DOTS.length];
  put(c, down(c, -h / 2, h / 2, "#FFFFFF", "#E6E2EE"), "#3D3650", 0.035, () => c.roundRect(-w / 2, -h / 2, w, h, 0.05));
  put(c, color, "", 0, () => c.roundRect(-w / 2 + 0.03, -h / 2 + 0.03, w - 0.06, h / 2 - 0.05, 0.03));
  c.strokeStyle = "#3D3650";
  c.lineWidth = 0.02;
  c.beginPath();
  c.moveTo(-w / 2 + 0.03, 0);
  c.lineTo(w / 2 - 0.03, 0);
  c.stroke();
  for (const y of [0.12, 0.27, 0.42]) put(c, color, "", 0, () => c.arc(0, y * h, 0.035, 0, TAU));
}
export function plank(c: Ctx, w: number, h: number, seed: number) {
  put(c, down(c, -h / 2, h / 2, "#F2C78C", "#C08548"), "#5F3A20", 0.045, () => c.roundRect(-w / 2, -h / 2, w, h, Math.min(0.07, h / 3)));
  const r = createRandom(seed + 3);
  c.strokeStyle = "rgba(110,66,34,.42)";
  c.lineWidth = 0.018;
  for (let i = 0; i < w * 2.4; i++) {
    const x = -w / 2 + 0.1 + r() * (w - 0.4);
    const y = (r() - 0.5) * h * 0.6;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 0.1, y - 0.015, x + 0.12 + r() * 0.2, y);
    c.stroke();
  }
  put(c, "rgba(255,255,255,.4)", "", 0, () => c.roundRect(-w / 2 + 0.06, -h / 2 + 0.025, w - 0.12, h * 0.16, 0.02));
  if (w > 1) for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) put(c, "#7A5B3C", "", 0, () => c.arc(x, 0, 0.032, 0, TAU));
}
export function pin(c: Ctx) {
  put(c, down(c, -0.17, 0.17, "#FFE07A", "#E59A28"), "#8F5212", 0.04, () => c.arc(0, 0, 0.16, 0, TAU));
  put(c, "#8F5212", "", 0, () => c.arc(0, 0, 0.05, 0, TAU));
}
export function bell(c: Ctx, swing: number, rung: boolean) {
  c.strokeStyle = "#6E4826";
  c.lineWidth = 0.09;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(-0.52, -0.62);
  c.lineTo(0.52, -0.62);
  c.stroke();
  c.save();
  c.translate(0, -0.56);
  c.rotate(swing);
  put(c, "#E59A28", "#8F5212", 0.035, () => c.arc(0, 0.86, 0.1, 0, TAU));
  put(c, down(c, 0, 0.9, "#FFE98F", "#EFA52B"), "#8F5212", 0.05, () => {
    c.moveTo(-0.1, 0.04);
    c.bezierCurveTo(-0.4, 0.1, -0.24, 0.6, -0.46, 0.78);
    c.quadraticCurveTo(0, 0.9, 0.46, 0.78);
    c.bezierCurveTo(0.24, 0.6, 0.4, 0.1, 0.1, 0.04);
    c.closePath();
  });
  c.strokeStyle = "rgba(143,82,18,.5)";
  c.lineWidth = 0.03;
  c.beginPath();
  c.moveTo(-0.33, 0.62);
  c.quadraticCurveTo(0, 0.72, 0.33, 0.62);
  c.stroke();
  put(c, "rgba(255,255,255,.75)", "", 0, () => c.ellipse(-0.15, 0.34, 0.045, 0.17, 0.12, 0, TAU));
  c.restore();
  if (rung) {
    c.strokeStyle = "#FFCA45";
    c.lineWidth = 0.05;
    for (const s of [-1, 1])
      for (const k of [0.62, 0.8]) {
        c.beginPath();
        c.arc(0, 0, k, s > 0 ? -0.5 : Math.PI - 0.3, s > 0 ? 0.3 : Math.PI + 0.5);
        c.stroke();
      }
  }
}
export function button(c: Ctx, w: number, pressed: boolean) {
  put(c, "#8892B0", "#3D4568", 0.035, () => c.roundRect(-w / 2 - 0.05, -0.02, w + 0.1, 0.12, 0.04));
  const y = pressed ? -0.02 : -0.13;
  put(c, pressed ? down(c, y, 0.05, "#A7DB6A", "#5FA53C") : down(c, y, 0.05, "#FF8A95", "#D93B50"), "#5E1F33", 0.035, () => c.roundRect(-w / 2 + 0.04, y, w - 0.08, 0.05 - y, [0.07, 0.07, 0.01, 0.01]));
}
export function gate(c: Ctx, w: number, h: number) {
  put(c, down(c, -h / 2, h / 2, "#B07BE0", "#6F46AE"), "#38215F", 0.045, () => c.roundRect(-w / 2, -h / 2, w, h, [0.1, 0.1, 0.02, 0.02]));
  c.strokeStyle = "rgba(255,255,255,.35)";
  c.lineWidth = 0.04;
  c.beginPath();
  c.moveTo(-w / 2 + 0.07, -h / 2 + 0.14);
  c.lineTo(-w / 2 + 0.07, h / 2 - 0.1);
  c.stroke();
  for (const y of [-0.34, 0, 0.34]) put(c, "#FFCA45", "#8F5212", 0.02, () => star(c, 0, y * h, 0.08, 0, 5, 0.5));
}
export function cage(c: Ctx, w: number, h: number, front: boolean) {
  c.lineCap = "round";
  if (!front) {
    put(c, "#8892B0", "#3D4568", 0.04, () => c.roundRect(-w / 2 - 0.06, -0.09, w + 0.12, 0.13, 0.04));
    return;
  }
  for (let i = 0; i <= 5; i++) {
    const x = -w / 2 + (w * i) / 5;
    const top = -h - 0.12 * Math.sin((i / 5) * Math.PI);
    for (const [width, color] of [[0.095, "#3D4568"], [0.05, "#AEB8D6"]] as const) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x, -0.06);
      c.lineTo(x, top);
      c.stroke();
    }
  }
  put(c, down(c, -h - 0.42, -h + 0.05, "#AEB8D6", "#6A7599"), "#3D4568", 0.045, () => {
    c.moveTo(-w / 2 - 0.08, -h + 0.04);
    c.quadraticCurveTo(-w / 2, -h - 0.36, 0, -h - 0.4);
    c.quadraticCurveTo(w / 2, -h - 0.36, w / 2 + 0.08, -h + 0.04);
    c.quadraticCurveTo(0, -h - 0.08, -w / 2 - 0.08, -h + 0.04);
  });
  put(c, "rgba(0,0,0,0)", "#3D4568", 0.055, () => c.arc(0, -h - 0.48, 0.09, 0, TAU));
}
export function basket(c: Ctx, front: boolean, ring: number) {
  if (!front) {
    c.strokeStyle = "#8A5A30";
    c.lineWidth = 0.045;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 0.6, -0.12);
      c.quadraticCurveTo(s * 0.5, -ring * 0.72, 0, -ring + 0.1);
      c.stroke();
    }
    put(c, "#8A5A30", "#4C2F16", 0.04, () => c.roundRect(-0.6, 0.05, 1.2, 0.5, 0.06));
    put(c, "rgba(0,0,0,0)", "#8F5212", 0.12, () => c.arc(0, -ring, 0.13, 0, TAU));
    put(c, "rgba(0,0,0,0)", "#FFCA45", 0.065, () => c.arc(0, -ring, 0.13, 0, TAU));
    return;
  }
  put(c, down(c, 0.02, 0.6, "#E8B26B", "#B87A3C"), "#5F3A20", 0.045, () => {
    c.moveTo(-0.68, 0.12);
    c.lineTo(0.68, 0.12);
    c.lineTo(0.6, 0.5);
    c.quadraticCurveTo(0.58, 0.59, 0.48, 0.59);
    c.lineTo(-0.48, 0.59);
    c.quadraticCurveTo(-0.58, 0.59, -0.6, 0.5);
    c.closePath();
  });
  c.strokeStyle = "rgba(95,58,32,.5)";
  c.lineWidth = 0.022;
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 9; i++) {
      const x = -0.56 + i * 0.14 + (r % 2) * 0.07;
      c.beginPath();
      c.moveTo(x, 0.24 + r * 0.12);
      c.quadraticCurveTo(x + 0.06, 0.18 + r * 0.12, x + 0.12, 0.24 + r * 0.12);
      if (x + 0.12 < 0.62) c.stroke();
    }
  put(c, down(c, 0.02, 0.2, "#F5CB8E", "#CF944F"), "#5F3A20", 0.04, () => c.roundRect(-0.72, 0.04, 1.44, 0.15, 0.07));
}
export function thorn(c: Ctx, w: number, flip: boolean, time: number) {
  c.save();
  if (flip) c.scale(1, -1);
  c.lineCap = "round";
  const n = Math.max(3, Math.round(w / 0.3));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / n;
    const tip = -0.34 - (i % 2) * 0.1 + Math.sin(time * 1.4 + i) * 0.012;
    put(c, down(c, tip, 0.1, "#F2728A", "#7B3C86"), "#3F1F4E", 0.035, () => {
      c.moveTo(x - 0.13, 0.08);
      c.quadraticCurveTo(x - 0.05, -0.1, x + (i % 2 ? 0.03 : -0.03), tip);
      c.quadraticCurveTo(x + 0.06, -0.1, x + 0.13, 0.08);
      c.closePath();
    });
  }
  put(c, down(c, 0, 0.2, "#9A5BA8", "#5C3170"), "#3F1F4E", 0.04, () => c.roundRect(-w / 2 - 0.04, 0, w + 0.08, 0.18, 0.09));
  c.restore();
}
/** 둥지와 깃발. 옥토가 갈 곳이다. */
export function nest(c: Ctx, time: number, done: boolean) {
  c.strokeStyle = "#6E4826";
  c.lineWidth = 0.055;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(0.52, 0);
  c.lineTo(0.52, -1.42);
  c.stroke();
  const f = (k: number) => Math.sin(time * 4 + k * 2.4) * 0.045 * k;
  put(c, down(c, -1.4, -0.9, "#4F6BFF", "#2946E8"), "#16258A", 0.035, () => {
    c.moveTo(0.52, -1.4);
    c.quadraticCurveTo(0.2, -1.44 + f(0.6), -0.12, -1.32 + f(1));
    c.quadraticCurveTo(0.02, -1.2 + f(1), -0.1, -1.05 + f(1));
    c.quadraticCurveTo(0.2, -1.02 + f(0.6), 0.52, -0.98);
    c.closePath();
  });
  put(c, "#FFCA45", "", 0, () => star(c, 0.24, -1.2 + f(0.5), 0.11, 0, 5, 0.5));
  const glow = 0.5 + Math.sin(time * 3) * 0.2;
  c.globalAlpha = done ? 0.9 : 0.35 * glow + 0.12;
  put(c, c.createRadialGradient(0, -0.35, 0.05, 0, -0.35, 0.75), "", 0, () => {});
  const g = c.createRadialGradient(0, -0.3, 0.05, 0, -0.3, 0.72);
  g.addColorStop(0, "#FFE98F");
  g.addColorStop(1, "rgba(255,233,143,0)");
  put(c, g, "", 0, () => c.arc(0, -0.3, 0.72, 0, TAU));
  c.globalAlpha = 1;
  put(c, down(c, -0.18, 0.06, "#D9A05C", "#8E5A2C"), "#4C2F16", 0.04, () => {
    c.moveTo(-0.62, -0.14);
    c.quadraticCurveTo(-0.52, 0.06, -0.3, 0.05);
    c.lineTo(0.3, 0.05);
    c.quadraticCurveTo(0.52, 0.06, 0.62, -0.14);
    c.quadraticCurveTo(0, 0.02, -0.62, -0.14);
  });
  c.strokeStyle = "#F0C98C";
  c.lineWidth = 0.022;
  for (const [x, y, a] of [[-0.45, -0.06, 0.3], [-0.2, 0, 0.1], [0.1, -0.01, -0.15], [0.35, -0.04, -0.35], [-0.32, -0.09, 0.5], [0.46, -0.1, -0.5]] as const) {
    c.beginPath();
    c.moveTo(x - 0.11, y - a * 0.09);
    c.lineTo(x + 0.11, y + a * 0.09);
    c.stroke();
  }
}
export function goldStar(c: Ctx, time: number, r = 0.34) {
  const turn = Math.sin(time * 1.8) * 0.14;
  const g = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.1);
  g.addColorStop(0, "rgba(255,224,120,.75)");
  g.addColorStop(1, "rgba(255,224,120,0)");
  put(c, g, "", 0, () => c.arc(0, 0, r * 2.1, 0, TAU));
  put(c, down(c, -r, r, "#FFE98F", "#F5AE2E"), "#A8651B", 0.055, () => star(c, 0, 0, r, turn, 5, 0.56));
  put(c, "rgba(255,255,255,.85)", "", 0, () => c.ellipse(-r * 0.22, -r * 0.24, r * 0.2, r * 0.11, -0.7, 0, TAU));
  for (const s of [-1, 1]) put(c, "#7A4512", "", 0, () => c.ellipse(s * r * 0.2, r * 0.02, r * 0.065, r * 0.12, 0, 0, TAU));
}
/** 진주를 문 조개. */
export function pearl(c: Ctx, time: number) {
  const open = 0.32 + Math.sin(time * 2) * 0.05;
  for (const [rot, a, b] of [[-open, "#FFD0DA", "#F08FA8"], [open * 0.35, "#FFE3E8", "#F4A6B8"]] as const) {
    c.save();
    c.translate(0, 0.14);
    c.rotate(rot * (rot < 0 ? 1 : 1));
    c.scale(1, rot < 0 ? -1 : 0.62);
    put(c, down(c, 0, 0.36, b, a), "#A03E5C", 0.032, () => {
      c.moveTo(-0.32, 0);
      c.quadraticCurveTo(-0.34, 0.34, 0, 0.36);
      c.quadraticCurveTo(0.34, 0.34, 0.32, 0);
      c.closePath();
    });
    c.strokeStyle = "rgba(160,62,92,.4)";
    c.lineWidth = 0.02;
    for (const x of [-0.17, 0, 0.17]) {
      c.beginPath();
      c.moveTo(x * 0.4, 0.02);
      c.lineTo(x, 0.31);
      c.stroke();
    }
    c.restore();
  }
  const g = c.createRadialGradient(-0.05, -0.02, 0.02, 0, 0.02, 0.15);
  g.addColorStop(0, "#fff");
  g.addColorStop(1, "#CDD9F5");
  put(c, g, "#8397C4", 0.02, () => c.arc(0, 0.03, 0.13, 0, TAU));
}
/** 비구름. 떨어뜨릴 것을 잔뜩 물고 있다. */
export function raincloud(c: Ctx, w: number, fall: string, time: number, active: boolean, lookX: number, king = false) {
  const s = Math.max(0.75, w / 2 + 0.25);
  const [a, b] = fall === "rock" ? ["#8E86B0", "#5C5486"] : fall === "hail" ? ["#C3DAF2", "#7FA1CB"] : ["#A9BEE3", "#6D86BC"];
  c.save();
  c.translate(0, active ? Math.sin(time * 14) * 0.02 : Math.sin(time * 1.5) * 0.03);
  c.scale(1, 0.94 + Math.sin(time * 3) * 0.02);
  puff(c, 0, 0, s, a, b, 4);
  if (king) {
    // 폭풍의 왕
    c.save();
    c.translate(0, -s * 0.62);
    c.rotate(Math.sin(time * 1.7) * 0.05);
    put(c, down(c, -0.6, 0.05, "#FFE98F", "#EFA52B"), "#8F5212", 0.05, () => {
      c.moveTo(-0.5, 0.05);
      c.lineTo(-0.62, -0.42);
      c.lineTo(-0.3, -0.18);
      c.lineTo(0, -0.6);
      c.lineTo(0.3, -0.18);
      c.lineTo(0.62, -0.42);
      c.lineTo(0.5, 0.05);
      c.closePath();
    });
    for (const [x, color] of [[-0.28, "#5BC8F2"], [0, "#EF5366"], [0.28, "#5BC8F2"]] as const) put(c, color, "#8F5212", 0.025, () => c.arc(x, -0.06, 0.06, 0, TAU));
    c.restore();
    for (const side of [-1, 1])
      put(c, "#F4F6FF", "#6D86BC", 0.03, () => {
        c.moveTo(side * 0.06, 0.2);
        c.bezierCurveTo(side * 0.3, 0.06, side * 0.5, 0.24, side * 0.72, 0.1);
        c.bezierCurveTo(side * 0.6, 0.4, side * 0.2, 0.38, side * 0.06, 0.2);
      });
  }
  eyes(c, 0, king ? -0.06 : 0, king ? 0.15 : 0.11, king ? 0.32 : 0.24, lookX, 0.7, active || king ? 1 : 0.2);
  put(c, "#3D3F66", "", 0, () => c.ellipse(0, king ? 0.32 : 0.2, active ? 0.13 : 0.07, active ? 0.075 : 0.03, 0, 0, TAU));
  c.restore();
}
export function cannon(c: Ctx, a: number, kick: number) {
  put(c, down(c, 0, 0.6, "#B4774E", "#7A4A2C"), "#40241A", 0.045, () => {
    c.moveTo(-0.5, 0.62);
    c.lineTo(-0.28, 0.05);
    c.lineTo(0.28, 0.05);
    c.lineTo(0.5, 0.62);
    c.closePath();
  });
  c.save();
  c.rotate(-a);
  c.translate(-kick * 0.18, 0);
  put(c, down(c, -0.4, 0.4, "#6B7FD6", "#33408F"), "#1C2250", 0.05, () => {
    c.moveTo(-0.45, -0.32);
    c.quadraticCurveTo(-0.72, 0, -0.45, 0.32);
    c.lineTo(0.62, 0.27);
    c.lineTo(0.62, -0.27);
    c.closePath();
  });
  put(c, "#FFCA45", "#8F5212", 0.04, () => c.roundRect(0.52, -0.36, 0.18, 0.72, 0.07));
  put(c, "rgba(255,255,255,.35)", "", 0, () => c.roundRect(-0.36, -0.22, 0.78, 0.07, 0.03));
  c.restore();
  put(c, "#FFCA45", "#8F5212", 0.035, () => star(c, 0, 0.02, 0.16, 0, 5, 0.5));
}

export const INK_LOOK: Record<InkId, { line: string; body: string; light: string; dot: string }> = {
  normal: { line: "#151C33", body: "#263553", light: "#5D7099", dot: "#263553" },
  rubber: { line: "#8E2F4E", body: "#F0699A", light: "#FFC0D6", dot: "#F0699A" },
  steel: { line: "#3E475F", body: "#9FACC6", light: "#F1F5FC", dot: "#8D9BB8" },
  balloon: { line: "#C2662F", body: "#FFB45C", light: "#FFF0CE", dot: "#FFB45C" },
  ice: { line: "#4C97C8", body: "#A9E4F8", light: "#FFFFFF", dot: "#8AD6F2" },
  glass: { line: "#5E9C94", body: "#C6F0E4", light: "#FFFFFF", dot: "#9FE0D0" },
};
export const trace = (points: readonly P[]) => {
  const path = new Path2D();
  points.forEach(([x, y], i) => (i ? path.lineTo(x, -y) : path.moveTo(x, -y)));
  return path;
};
/** 획 하나. 재질마다 결이 다르다. tint는 꾸미기로 고른 먹 색이다. */
export function ink(c: Ctx, id: InkId, points: readonly P[], path: Path2D, bulge: number, time: number, tint?: string) {
  const look = INK_LOOK[id];
  const body = id === "normal" && tint ? tint : look.body;
  c.lineCap = c.lineJoin = "round";
  const t = THICK * (1 + bulge);
  if (id === "glass" || id === "ice") c.globalAlpha = 0.9;
  c.strokeStyle = look.line;
  c.lineWidth = t + 0.02;
  c.stroke(path);
  c.strokeStyle = body;
  c.lineWidth = t - 0.035;
  c.stroke(path);
  c.save();
  c.translate(-0.014, -0.028);
  c.strokeStyle = look.light;
  c.lineWidth = t * (id === "steel" ? 0.3 : 0.2);
  c.globalAlpha = id === "normal" ? 0.6 : 0.85;
  c.stroke(path);
  c.restore();
  if (id === "rubber") {
    // 고무의 마디
    c.save();
    c.setLineDash([0.035, 0.19]);
    c.lineCap = "butt";
    c.strokeStyle = "rgba(142,47,78,.55)";
    c.lineWidth = t - 0.05;
    c.stroke(path);
    c.restore();
  } else if (id === "steel") {
    c.save();
    c.setLineDash([0.001, 0.32]);
    c.strokeStyle = "#4A5575";
    c.lineWidth = 0.055;
    c.stroke(path);
    c.restore();
  } else if (id === "balloon") {
    for (const p of [points[0], points[points.length - 1]]) put(c, "#E98A3E", "#C2662F", 0.02, () => c.arc(p[0], -p[1], 0.065, 0, TAU));
    c.globalAlpha = 0.5 + Math.sin(time * 3) * 0.15;
    c.save();
    c.setLineDash([0.16, 0.5]);
    c.lineDashOffset = -time * 0.12;
    c.strokeStyle = "#fff";
    c.lineWidth = 0.035;
    c.translate(-0.02, -0.035);
    c.stroke(path);
    c.restore();
  } else if (id === "ice" || id === "glass") {
    c.save();
    c.setLineDash([0.05, 0.34]);
    c.strokeStyle = "#fff";
    c.lineWidth = 0.07;
    c.stroke(path);
    c.restore();
  }
  c.globalAlpha = 1;
}
/** 물. 앞쪽에 겹쳐 그려 빠진 것을 살짝 가린다. */
export function sea(c: Ctx, x: number, y: number, w: number, h: number, s: number, time: number, storm: boolean) {
  const layer = (dy: number, high: number, long: number, speed: number, fill: string | CanvasGradient) => {
    c.beginPath();
    c.moveTo(x, y + h);
    for (let k = 0; k <= w; k += 8) c.lineTo(x + k, y + dy + Math.sin(k / long + time * speed) * high + Math.sin(k / (long * 0.43) - time * speed * 1.6) * high * 0.35);
    c.lineTo(x + w, y + h);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  const g = c.createLinearGradient(0, y, 0, y + h);
  const [a, b] = storm ? ["#4F77A8", "#23365F"] : ["#6CCBF0", "#2F7FC4"];
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  c.globalAlpha = 0.55;
  layer(-s * 0.1, s * 0.07, s * 0.55, 1.1, storm ? "#7393BD" : "#A5E3F8");
  c.globalAlpha = 0.86;
  layer(0, s * 0.06, s * 0.5, -1.5, g);
  c.globalAlpha = 0.8;
  c.strokeStyle = "#fff";
  c.lineWidth = Math.max(1.5, s * 0.035);
  c.lineCap = "round";
  c.setLineDash([s * 0.5, s * 0.35, s * 0.18, s * 0.6]);
  c.lineDashOffset = -time * s * 0.15;
  c.beginPath();
  for (let k = 0; k <= w; k += 8) {
    const py = y + s * 0.02 + Math.sin(k / (s * 0.5) + time * -1.5) * s * 0.06 + Math.sin(k / (s * 0.215) + time * 2.4) * s * 0.021;
    if (k) c.lineTo(x + k, py);
    else c.moveTo(x + k, py);
  }
  c.stroke();
  c.setLineDash([]);
  c.globalAlpha = 1;
}
