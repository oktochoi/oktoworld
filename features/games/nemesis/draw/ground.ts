import { ARENAS, glow, type Arena } from "../../../../engines/nemesis/arenas.ts";
import { H, W } from "../../../../engines/nemesis/rules.ts";
import type { Danger, Device } from "../../../../engines/nemesis/world.ts";
import { C, FONT, RGB, plate, rgba, shine, type Rgb } from "./palette.ts";

const TAU = Math.PI * 2;
const hex = (color: string): Rgb => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) as unknown as Rgb;
export const PAD = 120;

/** 움직이지 않는 바닥. 경기장마다 무늬와 빛깔이 다르다. 한 번만 그려 둔다. */
export function paintGround(id: number, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((W + PAD * 2) * scale);
  canvas.height = Math.round((H + PAD * 2) * scale);
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const tint = hex(ARENAS[id].tint);
  let seed = id * 97 + 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.fillStyle = C.back;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.translate(PAD, PAD);
  // 경기장 바깥: 멀어질수록 어두워지는 구조물.
  for (let i = 5; i >= 1; i--) {
    ctx.strokeStyle = rgba(tint, 0.05 + (5 - i) * 0.02);
    ctx.lineWidth = 2;
    ctx.strokeRect(-i * 20, -i * 20, W + i * 40, H + i * 40);
  }
  const face = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 780);
  face.addColorStop(0, "#1C2544");
  face.addColorStop(0.55, C.arena);
  face.addColorStop(1, "#0B0F1E");
  ctx.fillStyle = face;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();

  // 이음매가 있는 바닥판. 몇 장은 조금 밝거나 긁혀 있다.
  const size = 80;
  for (let y = 0; y < H; y += size) {
    for (let x = 0; x < W; x += size) {
      const v = random();
      ctx.fillStyle = v > 0.82 ? "rgba(150,170,230,0.045)" : v < 0.16 ? "rgba(0,0,0,0.16)" : "rgba(0,0,0,0)";
      ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
      if (v > 0.93) {
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        for (let k = 0; k < 5; k++) ctx.fillRect(x + 16, y + 18 + k * 10, 48, 4);
      } else if (v > 0.88) {
        ctx.strokeStyle = "rgba(170,190,240,0.1)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + random() * 60, y + random() * 60);
        ctx.lineTo(x + 20 + random() * 60, y + 20 + random() * 60);
        ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = "rgba(4,6,14,0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += size) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = 0; y <= H; y += size) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  ctx.fillStyle = "rgba(160,178,230,0.2)";
  for (let y = size; y < H; y += size) for (let x = size; x < W; x += size) ctx.fillRect(x - 1.5, y - 1.5, 3, 3);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.strokeStyle = rgba(tint, 0.35);
  ctx.lineWidth = 3;
  if (id === 0) {
    for (const r of [110, 230, 350]) {
      ctx.setLineDash(r === 230 ? [26, 14] : []);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    for (let i = 0; i < 24; i++) {
      ctx.rotate(TAU / 24);
      ctx.fillStyle = rgba(tint, i % 6 === 5 ? 0.6 : 0.25);
      ctx.fillRect(350, -1.5, i % 6 === 5 ? 26 : 12, 3);
    }
  } else if (id === 1) {
    for (let i = 0; i < 6; i++) {
      ctx.rotate(TAU / 6);
      const g = ctx.createLinearGradient(60, 0, 620, 0);
      g.addColorStop(0, rgba(tint, 0.5));
      g.addColorStop(1, rgba(tint, 0));
      ctx.fillStyle = g;
      ctx.fillRect(60, -5, 560, 10);
      ctx.beginPath();
      ctx.arc(0, 0, 190, 0.1, 0.9);
      ctx.stroke();
    }
    shine(ctx, 0, 0, 260, tint, 0.35);
  } else if (id === 2) {
    // 짐이 지나는 길. 비스듬한 경고 줄무늬를 두른다.
    for (const y of [-300, 0, 300]) {
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(-W / 2, y - 32, W, 64);
      ctx.fillStyle = rgba(tint, 0.35);
      for (let x = -W / 2; x < W / 2; x += 34) {
        plate(ctx, [x, y - 32, x + 14, y - 32, x + 6, y - 26, x - 8, y - 26], rgba(tint, 0.4));
        plate(ctx, [x, y + 26, x + 14, y + 26, x + 6, y + 32, x - 8, y + 32], rgba(tint, 0.4));
      }
      for (let x = -600; x < 640; x += 120) plate(ctx, [x, y - 12, x + 20, y, x, y + 12, x + 7, y], rgba(tint, 0.3));
    }
  } else if (id === 3) {
    for (const [x, y] of [[-300, -120], [300, 120]]) {
      ctx.save();
      ctx.translate(x, y);
      for (let k = 0; k < 26; k++) {
        ctx.rotate(0.24);
        ctx.strokeStyle = rgba(tint, 0.3 - k * 0.006);
        ctx.beginPath();
        ctx.arc(k * 3.4, 0, 40 + k * 8, 0, 1.4);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (id === 4) {
    // 갈라진 바닥과 새어 나온 액체.
    for (let k = 0; k < 9; k++) {
      let x = (random() - 0.5) * W;
      let y = (random() - 0.5) * H;
      ctx.strokeStyle = "rgba(2,3,8,0.85)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 7; j++) ctx.lineTo((x += (random() - 0.5) * 120), (y += (random() - 0.4) * 90));
      ctx.stroke();
      ctx.strokeStyle = rgba(tint, 0.3);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = "rgba(180,220,90,0.07)";
      ctx.beginPath();
      ctx.ellipse((random() - 0.5) * W * 0.9, (random() - 0.5) * H * 0.9, 60 + random() * 70, 30 + random() * 40, random() * 3, 0, TAU);
      ctx.fill();
    }
  } else {
    // 모의 실험의 뼈대만 남은 격자.
    ctx.strokeStyle = rgba(tint, 0.1);
    ctx.lineWidth = 1;
    for (let k = -16; k <= 16; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 40, -H / 2);
      ctx.lineTo(k * 40, H / 2);
      ctx.moveTo(-W / 2, k * 40);
      ctx.lineTo(W / 2, k * 40);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(tint, 0.4);
    ctx.lineWidth = 2;
    for (const [r, n] of [[140, 3], [250, 4], [360, 6]] as const) {
      ctx.beginPath();
      for (let k = 0; k <= n; k++) ctx.lineTo(Math.cos((k / n) * TAU - 1.57) * r, Math.sin((k / n) * TAU - 1.57) * r);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = rgba(tint, 0.16);
  ctx.font = `800 26px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(ARENAS[id].en, 26, H - 24);
  // 가장자리로 갈수록 어둡다.
  const edge = ctx.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 820);
  edge.addColorStop(0, "rgba(5,7,15,0)");
  edge.addColorStop(1, "rgba(5,7,15,0.6)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // 벽: 두꺼운 틀 안쪽에 빛나는 줄.
  ctx.strokeStyle = "#2B3358";
  ctx.lineWidth = 16;
  ctx.strokeRect(-8, -8, W + 16, H + 16);
  ctx.strokeStyle = "#0D1120";
  ctx.lineWidth = 3;
  ctx.strokeRect(-15, -15, W + 30, H + 30);
  ctx.shadowColor = rgba(tint, 1);
  ctx.shadowBlur = 18 * scale;
  ctx.strokeStyle = rgba(tint, 0.95);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-1, -1, W + 2, H + 2);
  ctx.shadowBlur = 0;
  for (const [x, y, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) {
    plate(ctx, [x - 18 * sx, y - 18 * sy, x + 60 * sx, y - 18 * sy, x + 46 * sx, y, x, y, x, y + 46 * sy, x - 18 * sx, y + 60 * sy], "#3A4473", rgba(tint, 0.8), 2);
  }
  return canvas;
}

/** 구조물과 구역, 도는 장벽. */
export function drawArena(ctx: CanvasRenderingContext2D, arena: Arena, clock: number, time: number) {
  const tint = hex(ARENAS[arena.id].tint);
  for (const z of arena.zones) {
    const on = glow(z, clock);
    if (z.kind === "pull") {
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.strokeStyle = rgba(RGB.energy, 0.45);
      ctx.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        const r = z.r * (1 - ((time * 0.35 + k / 4) % 1));
        ctx.globalAlpha = Math.min(1, (z.r - r) / 40) * 0.8;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
      shine(ctx, z.x, z.y, 60, RGB.energy, 0.6);
      continue;
    }
    const color = z.kind === "hazard" ? RGB.ember : z.kind === "heal" ? RGB.heal : RGB.player;
    ctx.save();
    ctx.translate(z.x, z.y);
    ctx.strokeStyle = rgba(color, 0.25 + on * 0.6);
    ctx.lineWidth = 2.5;
    ctx.setLineDash(on >= 1 ? [] : [12, 9]);
    ctx.beginPath();
    ctx.arc(0, 0, z.r, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    if (on > 0) {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, z.r);
      const strong = on >= 1 ? 0.42 + 0.08 * Math.sin(time * 9) : on * 0.2;
      g.addColorStop(0, rgba(color, strong * 0.6));
      g.addColorStop(1, rgba(color, strong));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, on >= 1 ? z.r : z.r * on, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 0.3 + on * 0.7;
    ctx.fillStyle = rgba(color, 0.9);
    if (z.kind === "heal") {
      ctx.fillRect(-4, -14, 8, 28);
      ctx.fillRect(-14, -4, 28, 8);
    } else if (z.kind === "safe") plate(ctx, [0, -15, 13, -9, 11, 6, 0, 15, -11, 6, -13, -9], "rgba(0,0,0,0)", rgba(color, 1), 3);
    else for (let k = 0; k < 3; k++) plate(ctx, [Math.cos((k / 3) * TAU - 1.57) * 17, Math.sin((k / 3) * TAU - 1.57) * 17, Math.cos((k / 3) * TAU - 1.9) * 6, Math.sin((k / 3) * TAU - 1.9) * 6, Math.cos((k / 3) * TAU - 1.24) * 6, Math.sin((k / 3) * TAU - 1.24) * 6], rgba(color, 0.9));
    ctx.restore();
  }
  for (const b of arena.blocks) {
    const share = b.hp && b.max ? b.hp / b.max : 1;
    // 위에서 비스듬히 본 상자: 옆면이 아래로 조금 보인다.
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(b.x + 9, b.y + 8, b.w, b.h + 8);
    const face = ctx.createLinearGradient(0, b.y + b.h - RISE, 0, b.y + b.h);
    face.addColorStop(0, b.max ? "#4A3C2C" : "#2C3560");
    face.addColorStop(1, b.max ? "#1D1712" : "#10152B");
    ctx.fillStyle = face;
    ctx.fillRect(b.x, b.y + 4, b.w, b.h - 4);
    ctx.fillStyle = b.max ? rgba(RGB.gold, 0.3 + share * 0.4) : rgba(tint, 0.75);
    for (let x = b.x + 12; x < b.x + b.w - 14; x += 22) ctx.fillRect(x, b.y + b.h - RISE * 0.55, 10, 3);
    const g = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    g.addColorStop(0, b.max ? "#6B5A46" : "#4A5588");
    g.addColorStop(1, b.max ? "#2E2620" : "#232A4B");
    ctx.fillStyle = g;
    ctx.fillRect(b.x, b.y - 4, b.w, b.h - RISE + 4);
    ctx.strokeStyle = b.max ? rgba(RGB.gold, 0.35 + share * 0.5) : rgba(tint, 0.85);
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x + 1, b.y - 3, b.w - 2, b.h - RISE + 2);
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x + 7, b.y + 3, b.w - 14, b.h - RISE - 10);
    if (!b.max) shine(ctx, b.x + b.w / 2, b.y + (b.h - RISE) / 2, 34, tint, 0.22);
    if (share < 0.7) {
      ctx.strokeStyle = "#0A0C16";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x + b.w * 0.2, b.y);
      ctx.lineTo(b.x + b.w * 0.5, b.y + b.h * 0.5);
      ctx.lineTo(b.x + b.w * 0.35, b.y + b.h - RISE);
      if (share < 0.4) {
        ctx.moveTo(b.x + b.w * 0.5, b.y + b.h * 0.5);
        ctx.lineTo(b.x + b.w * 0.95, b.y + b.h * 0.3);
      }
      ctx.stroke();
    }
  }
  const bar = arena.barrier;
  if (bar) {
    const dx = Math.cos(bar.angle) * bar.length;
    const dy = Math.sin(bar.angle) * bar.length;
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (const [w, a] of [[24, 0.18], [11, 0.55], [4, 1]]) {
      ctx.strokeStyle = w === 4 ? `rgba(255,240,225,${a})` : rgba(RGB.ember, a);
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(bar.x - dx, bar.y - dy);
      ctx.lineTo(bar.x + dx, bar.y + dy);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    for (const s of [-1, 1]) {
      ctx.fillStyle = "#3A4473";
      ctx.beginPath();
      ctx.arc(bar.x + dx * s, bar.y + dy * s, 9, 0, TAU);
      ctx.fill();
      shine(ctx, bar.x + dx * s, bar.y + dy * s, 20, RGB.ember, 0.8);
    }
  }
}

/** 엄폐물 앞면의 높이. 바닥에 닿는 네모가 실제로 막히는 자리다. */
const RISE = 15;
/** 바닥에 먼저 보이는 위험과 켜진 위험. */
export function drawDanger(ctx: CanvasRenderingContext2D, d: Danger, time: number) {
  const ready = 1 - Math.max(0, d.warn) / d.warnMax;
  const live = d.warn <= 0;
  ctx.lineCap = "butt";
  if (d.kind === "blast") {
    ctx.fillStyle = rgba(RGB.foe, live ? 0.75 : 0.1 + ready * 0.1);
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, TAU);
    ctx.fill();
    if (live) return;
    ctx.fillStyle = rgba(RGB.foe, 0.24);
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * ready, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(RGB.foe, 0.95);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, TAU);
    ctx.stroke();
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(time * 1.5);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(TAU / 4);
      plate(ctx, [d.r - 4, 0, d.r + 9, -7, d.r + 9, 7], C.foe);
    }
    ctx.restore();
  } else if (d.kind === "beam" || d.kind === "bolt") {
    const line = (width: number, style: string) => {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(d.path[0], d.path[1]);
      for (let k = 2; k < d.path.length; k += 2) ctx.lineTo(d.path[k], d.path[k + 1]);
      ctx.stroke();
    };
    if (!live) {
      line(d.r * 2, rgba(RGB.foe, 0.1 + ready * 0.12));
      ctx.setLineDash([16, 10]);
      ctx.lineDashOffset = -time * 160;
      line(2 + ready * 2, rgba(RGB.foe, 0.6 + ready * 0.4));
      ctx.setLineDash([]);
      return;
    }
    ctx.globalCompositeOperation = "lighter";
    const u = d.live / d.liveMax;
    line(d.r * 4, rgba(RGB.foe, 0.25 * u));
    line(d.r * 2, rgba(RGB.foe, 0.9 * u));
    line(d.r * 0.9, `rgba(255,240,244,${u})`);
    ctx.globalCompositeOperation = "source-over";
  } else if (d.kind === "sweep") {
    ctx.save();
    if (!live) {
      ctx.translate(d.x, d.y);
      // 도는 쪽을 화살표로 알린다.
      for (let k = 0; k < d.arms; k++) {
        ctx.save();
        ctx.rotate(d.angle + (k / d.arms) * TAU);
        ctx.fillStyle = rgba(RGB.foe, 0.1 + 0.1 * ready);
        ctx.fillRect(0, -d.r, 1500, d.r * 2);
        ctx.fillStyle = rgba(RGB.foe, 0.8);
        ctx.fillRect(0, -1.5, 1500, 3);
        const s = Math.sign(d.spin);
        for (let j = 1; j < 5; j++) plate(ctx, [j * 95, s * 14, j * 95 + 11, s * 14, j * 95 + 5.5, s * 27], C.foe);
        ctx.restore();
      }
    } else {
      ctx.globalCompositeOperation = "lighter";
      for (let k = 0; k + 3 < d.path.length; k += 4) {
        for (const [w, style] of [[d.r * 4, rgba(RGB.foe, 0.25)], [d.r * 1.9, rgba(RGB.foe, 0.95)], [d.r * 0.7, "#FFF2F5"]] as const) {
          ctx.strokeStyle = style;
          ctx.lineWidth = w * (0.92 + 0.08 * Math.sin(time * 50));
          ctx.beginPath();
          ctx.moveTo(d.path[k], d.path[k + 1]);
          ctx.lineTo(d.path[k + 2], d.path[k + 3]);
          ctx.stroke();
        }
        shine(ctx, d.path[k + 2], d.path[k + 3], 34, RGB.foe, 0.9);
      }
    }
    ctx.restore();
  } else if (d.kind === "lane") {
    const [x0, y0, x1, y1] = d.path;
    const length = Math.hypot(x1 - x0, y1 - y0);
    ctx.save();
    ctx.translate(x0, y0);
    ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
    ctx.fillStyle = rgba(RGB.foe, 0.13);
    ctx.fillRect(0, -d.r, length, d.r * 2);
    ctx.fillStyle = rgba(RGB.foe, 0.2);
    ctx.fillRect(0, -d.r, length * ready, d.r * 2);
    ctx.strokeStyle = rgba(RGB.foe, 0.9);
    ctx.lineWidth = 2;
    ctx.strokeRect(0, -d.r, length, d.r * 2);
    for (let x = (time * 260) % 70; x < length - 24; x += 70) plate(ctx, [x, -d.r * 0.5, x + 20, 0, x, d.r * 0.5, x + 8, 0], rgba(RGB.foe, 0.75));
    ctx.restore();
  } else if (d.kind === "mark") {
    const r = d.r * (1.8 - ready * 0.8);
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.strokeStyle = C.foe;
    ctx.lineWidth = 2.5;
    ctx.rotate(ready * 0.8);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(TAU / 4);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0.25, 1.32);
      ctx.moveTo(r * 0.45, 0);
      ctx.lineTo(r * 1.3, 0);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = "#FFD0DA";
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("예측", d.x, d.y - r - 14);
  } else if (d.kind === "mine") {
    const armed = live;
    const blink = armed && Math.sin(time * 7 + d.x) > 0.2;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.strokeStyle = rgba(RGB.foe, armed ? 0.35 : 0.15);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(TAU / 6);
      plate(ctx, [9, -4, 18, 0, 9, 4], "#59628F", "#0E1122", 1);
    }
    ctx.fillStyle = "#1B203B";
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, TAU);
    ctx.fill();
    ctx.fillStyle = blink ? "#FFE3E9" : C.foe;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (blink) shine(ctx, d.x, d.y, 26, RGB.foe, 0.9);
  } else {
    // 중력장: 안쪽으로 말려드는 줄.
    ctx.save();
    ctx.translate(d.x, d.y);
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, d.r);
    g.addColorStop(0, live ? "rgba(10,2,20,0.95)" : "rgba(172,119,255,0.2)");
    g.addColorStop(0.18, rgba(RGB.energy, live ? 0.55 : 0.12));
    g.addColorStop(1, rgba(RGB.energy, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, d.r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(RGB.energy, live ? 0.8 : 0.45);
    ctx.lineWidth = 2;
    ctx.rotate(time * (live ? 3 : 0.8));
    for (let i = 0; i < 5; i++) {
      ctx.rotate(TAU / 5);
      ctx.beginPath();
      for (let k = 0; k <= 12; k++) ctx.lineTo(Math.cos(k * 0.17) * (d.r - k * (d.r / 13.5)), Math.sin(k * 0.17) * (d.r - k * (d.r / 13.5)));
      ctx.stroke();
    }
    ctx.strokeStyle = C.foe;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}
/** 플레이어가 놓은 것. */
export function drawDevice(ctx: CanvasRenderingContext2D, d: Device, time: number) {
  const left = d.left / d.max;
  if (d.kind === "hole") {
    ctx.save();
    ctx.translate(d.x, d.y);
    const grow = Math.min(1, (1 - left) * 8) * Math.min(1, left * 6);
    ctx.scale(grow, grow);
    ctx.globalCompositeOperation = "lighter";
    for (let k = 0; k < 3; k++) {
      ctx.save();
      ctx.rotate(-time * (4 + k * 1.7));
      ctx.scale(1, 0.55 + k * 0.2);
      ctx.strokeStyle = rgba(k % 2 ? RGB.player : RGB.energy, 0.7);
      ctx.lineWidth = 10 - k * 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, d.r * (0.52 + k * 0.2), 0, 4.6);
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#04030A";
    ctx.beginPath();
    ctx.arc(0, 0, d.r * 0.42, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#E8DBFF";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  } else if (d.kind === "mine") {
    const on = Math.sin(time * 8 + d.x) > 0;
    plate(ctx, [d.x + 9, d.y, d.x, d.y + 9, d.x - 9, d.y, d.x, d.y - 9], "#20304E", C.player, 2);
    shine(ctx, d.x, d.y, on ? 22 : 12, RGB.player, 0.7);
  } else if (d.kind === "strike") {
    ctx.strokeStyle = rgba(RGB.gold, 0.9);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * (0.3 + 0.7 * left), 0, TAU);
    ctx.stroke();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = rgba(RGB.gold, 0.35 * (1 - left));
    ctx.fillRect(d.x - 5 - 10 * (1 - left), -PAD, 10 + 20 * (1 - left), d.y + PAD);
    ctx.globalCompositeOperation = "source-over";
  }
}
