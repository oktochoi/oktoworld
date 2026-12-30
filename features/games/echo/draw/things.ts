import type { ItemKind, GemKind } from "../../../../engines/echo/rules.ts";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** 좌우로 도는 보석. 폭을 줄였다 늘려 납작한 그림을 입체로 보이게 한다. */
export function drawGem(ctx: Ctx, kind: GemKind, x: number, y: number, time: number, age: number, left: number) {
  const born = Math.min(1, age / 14);
  const pop = born < 1 ? 1 + Math.sin(born * Math.PI) * 0.35 : 1;
  const big = kind === "gem" ? 1 : kind === "rare" ? 1.3 : 1.45;
  const fade = left < 90 && left % 16 < 7 ? 0.35 : 1;
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 3 + x) * 2.5);
  if (kind !== "gem") {
    const tone = kind === "rare" ? "255,150,205" : "255,225,140";
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 58);
    halo.addColorStop(0, `rgba(${tone},0.6)`);
    halo.addColorStop(1, `rgba(${tone},0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, TAU);
    ctx.fill();
    // 반짝이며 도는 네 갈래 별빛.
    ctx.strokeStyle = `rgba(${tone},${0.65 + Math.sin(time * 6) * 0.25})`;
    ctx.lineCap = "round";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = time * 0.7 + (i * TAU) / 4;
      ctx.moveTo(Math.cos(a) * 38, Math.sin(a) * 38);
      ctx.lineTo(Math.cos(a) * 48, Math.sin(a) * 48);
    }
    ctx.stroke();
    // 사라질 때까지 남은 시간.
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 32, -Math.PI / 2, -Math.PI / 2 + (TAU * left) / (left + age));
    ctx.stroke();
  }
  ctx.globalAlpha = fade * born;
  const turn = Math.cos(time * 2.2 + x * 0.05);
  const w = (0.45 + 0.55 * Math.abs(turn)) * 12 * big * pop;
  const h = 15 * big * pop;
  const top = kind === "rainbow" ? `hsl(${(time * 160) % 360} 95% 72%)` : kind === "rare" ? "#FFFFFF" : "#FFF6B8";
  const mid = kind === "rainbow" ? `hsl(${(time * 160 + 90) % 360} 95% 66%)` : kind === "rare" ? "#FFE9F6" : "#FFE667";
  const low = kind === "rainbow" ? `hsl(${(time * 160 + 200) % 360} 90% 60%)` : kind === "rare" ? "#FF9AD2" : "#F2AE2E";
  const face = (points: number[], fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx[i ? "lineTo" : "moveTo"](points[i] * w, points[i + 1] * h);
    ctx.closePath();
    ctx.fill();
  };
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(20,16,30,0.75)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (const [i, [px, py]] of [[-0.6, -0.8], [0.6, -0.8], [1, -0.25], [0, 1], [-1, -0.25]].entries()) ctx[i ? "lineTo" : "moveTo"](px * w, py * h);
  ctx.closePath();
  ctx.stroke();
  face([-0.6, -0.8, 0.6, -0.8, 0.35, -0.25, -0.35, -0.25], top);
  face([-0.6, -0.8, -0.35, -0.25, -1, -0.25], mid);
  face([0.6, -0.8, 1, -0.25, 0.35, -0.25], low);
  face([-1, -0.25, -0.35, -0.25, 0, 1], turn > 0 ? mid : low);
  face([-0.35, -0.25, 0.35, -0.25, 0, 1], top);
  face([0.35, -0.25, 1, -0.25, 0, 1], turn > 0 ? low : mid);
  ctx.restore();
}

export const ITEM: Record<ItemKind, { name: string; color: string; path: string }> = {
  slow: { name: "느리게", color: "#7FD4FF", path: "M0 -9A9 9 0 1 1 -0.01 -9M0 -5V0L4 3" },
  shield: { name: "보호막", color: "#8CF0E0", path: "M0 -10L9 -6V1C9 6 4 9 0 11C-4 9 -9 6 -9 1V-6Z" },
  erase: { name: "지우기", color: "#FF9BB0", path: "M-8 -8L8 8M8 -8L-8 8" },
  magnet: { name: "자석", color: "#FFB86B", path: "M-8 -9V1A8 8 0 0 0 8 1V-9M-8 -4H-3M3 -4H8M-3 -9V1A3 3 0 0 0 3 1V-9" },
  ghost: { name: "통과", color: "#C9B6FF", path: "M-8 9V-2A8 8 0 0 1 8 -2V9L4 6L0 9L-4 6ZM-3 -2V0M3 -2V0" },
  double: { name: "점수 두 배", color: "#FFE667", path: "M-9 -5L-1 5M-1 -5L-9 5M3 -3C3 -7 9 -7 9 -3C9 0 3 2 3 5H9" },
};
const paths = new Map<ItemKind, Path2D>();
export function drawIcon(ctx: Ctx, kind: ItemKind, color: string) {
  let path = paths.get(kind);
  if (!path) paths.set(kind, (path = new Path2D(ITEM[kind].path)));
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.stroke(path);
}
export function drawItem(ctx: Ctx, kind: ItemKind, x: number, y: number, time: number, age: number, left: number, font: string) {
  const { color, name } = ITEM[kind];
  const born = Math.min(1, age / 16);
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 2.6) * 3);
  ctx.globalAlpha = born * (left < 110 && left % 18 < 8 ? 0.4 : 1);
  ctx.scale(0.6 + born * 0.4, 0.6 + born * 0.4);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 25 + Math.sin(time * 5) * 2.5, 0, TAU);
  ctx.globalAlpha *= 0.5;
  ctx.stroke();
  ctx.globalAlpha *= 2;
  // 둥근 네모 타일이라 보석, 분신과 윤곽부터 다르다.
  ctx.fillStyle = "#0E1226";
  ctx.beginPath();
  ctx.roundRect(-19, -19, 38, 38, 12);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.stroke();
  drawIcon(ctx, kind, color);
  ctx.font = `700 14px ${font}`;
  ctx.textAlign = "center";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(16,19,38,0.9)";
  ctx.strokeText(name, 0, 38);
  ctx.fillStyle = "#fff";
  ctx.fillText(name, 0, 38);
  ctx.restore();
}

/** 바닥에서 솟는 수정 기둥. 분신은 유령이라 지나가고 나만 막힌다. */
export function drawPillar(ctx: Ctx, x: number, y: number, r: number, warn: number) {
  ctx.save();
  ctx.translate(x, y);
  if (warn > 0) {
    ctx.setLineDash([8, 7]);
    ctx.lineDashOffset = warn * 0.6;
    ctx.strokeStyle = "#9FB0FF";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(159,176,255,0.18)";
    ctx.beginPath();
    ctx.arc(0, 0, r * (1 - Math.min(1, warn / 120)), 0, TAU);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = "rgba(5,7,18,0.45)";
  ctx.beginPath();
  ctx.ellipse(5, 14, r * 1.08, r * 0.82, 0, 0, TAU);
  ctx.fill();
  const ring = (radius: number, dy: number) => {
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.35;
      ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * radius, Math.sin(a) * radius + dy);
    }
    ctx.closePath();
  };
  ctx.lineJoin = "round";
  ring(r, 4);
  ctx.fillStyle = "#38427A";
  ctx.fill();
  ctx.strokeStyle = "#8C9CF2";
  ctx.lineWidth = 3;
  ctx.stroke();
  const top = [] as [number, number][];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.35;
    top.push([Math.cos(a), Math.sin(a)]);
  }
  top.forEach(([cx, cy], i) => {
    const [nx, ny] = top[(i + 1) % 7];
    ctx.fillStyle = `rgba(${150 - cy * 60 - cx * 30},${166 - cy * 60 - cx * 30},255,${0.42 - cy * 0.24})`;
    ctx.beginPath();
    ctx.moveTo(cx * r * 0.94, cy * r * 0.94 + 4);
    ctx.lineTo(nx * r * 0.94, ny * r * 0.94 + 4);
    ctx.lineTo(nx * r * 0.42, ny * r * 0.42 - 9);
    ctx.lineTo(cx * r * 0.42, cy * r * 0.42 - 9);
    ctx.fill();
  });
  ring(r * 0.42, -9);
  ctx.fillStyle = "#DCE2FF";
  ctx.fill();
  ctx.restore();
}

export function drawZone(ctx: Ctx, x: number, y: number, r: number, warn: number, live: number, total: number, time: number) {
  ctx.save();
  ctx.translate(x, y);
  if (warn > 0) {
    const t = 1 - warn / total;
    ctx.fillStyle = "rgba(255,120,60,0.1)";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255,120,60,0.26)";
    ctx.beginPath();
    ctx.arc(0, 0, r * t, 0, TAU);
    ctx.fill();
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -time * 40;
    ctx.strokeStyle = "#FFB06B";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    // 느낌표 세모.
    ctx.fillStyle = "#FFB06B";
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(19, 13);
    ctx.lineTo(-19, 13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#2A1408";
    ctx.fillRect(-2, -9, 4, 12);
    ctx.fillRect(-2, 6, 4, 4);
  } else {
    const end = Math.min(1, live / 14);
    ctx.globalAlpha = end;
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    glow.addColorStop(0, "rgba(255,238,190,0.95)");
    glow.addColorStop(0.45, "rgba(255,140,60,0.75)");
    glow.addColorStop(1, "rgba(255,70,60,0.5)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * TAU;
      const w = r * (1 + (i % 2 ? -0.09 : 0.02) + Math.sin(a * 5 + time * 9) * 0.02);
      ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * w, Math.sin(a) * w);
    }
    ctx.fill();
    ctx.strokeStyle = "#FFD9A8";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}
