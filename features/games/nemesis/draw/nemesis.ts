import type { AttackId } from "../../../../engines/nemesis/attacks.ts";
import { C, RGB, metal, plate, rgba, shine } from "./palette.ts";

export interface FoePose {
  form: number;
  r: number;
  angle: number;
  spin: number;
  /** 핵이 차오른 정도(0~1). */
  glow: number;
  hurt: number;
  /** 남은 장갑의 비율. */
  plates: readonly number[];
  phase: number;
  hp: number;
  /** 0이면 부품이 흩어져 있고 1이면 다 모였다. */
  built: number;
  alpha: number;
  time: number;
  copied: readonly AttackId[];
  /** 가는 빠르기(0~1). */
  thrust: number;
  /** 바닥 그림자를 그리지 않는다. */
  afloat?: boolean;
}
const TAU = Math.PI * 2;
const DARK = "#141727";

/** 핵. 공격을 준비하면 밝아지고 커진다. */
function core(ctx: CanvasRenderingContext2D, r: number, p: FoePose) {
  const beat = 1 + 0.06 * Math.sin(p.time * 6) + p.glow * 0.22;
  shine(ctx, 0, 0, r * (2.6 + p.glow * 1.6), RGB.foe, 0.55 + p.glow * 0.45);
  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * beat);
  g.addColorStop(0, p.glow > 0.5 ? "#FFFFFF" : "#FFD5DE");
  g.addColorStop(0.35, "#FF7E98");
  g.addColorStop(0.75, C.foe);
  g.addColorStop(1, "#7A0F2B");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * beat, 0, TAU);
  ctx.fill();
}
/** 플레이어를 따라보는 눈. */
function eye(ctx: CanvasRenderingContext2D, r: number, angle: number) {
  ctx.save();
  ctx.rotate(angle);
  ctx.fillStyle = "#1A0610";
  ctx.beginPath();
  ctx.ellipse(r * 0.3, 0, r * 0.26, r * 0.62, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#FFF1F4";
  ctx.beginPath();
  ctx.ellipse(r * 0.36, 0, r * 0.1, r * 0.34, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}
/** 두께가 있는 고리 조각. */
function arc(ctx: CanvasRenderingContext2D, inner: number, outer: number, from: number, to: number, fill: string | CanvasGradient, edge: string) {
  ctx.beginPath();
  ctx.arc(0, 0, outer, from, to);
  ctx.arc(0, 0, inner, to, from, true);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}
function jet(ctx: CanvasRenderingContext2D, x: number, y: number, length: number, width: number) {
  const g = ctx.createLinearGradient(x, 0, x - length, 0);
  g.addColorStop(0, "rgba(255,220,226,0.9)");
  g.addColorStop(0.3, rgba(RGB.foe, 0.7));
  g.addColorStop(1, rgba(RGB.foe, 0));
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, y - width);
  ctx.quadraticCurveTo(x - length * 0.5, y - width, x - length, y);
  ctx.quadraticCurveTo(x - length * 0.5, y + width, x, y + width);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
}

/** 떠 있는 껍질 세 조각과 침 네 개를 두른 핵. */
function drawCore(ctx: CanvasRenderingContext2D, p: FoePose) {
  const { r } = p;
  const out = (1 - p.built) * 60;
  const shell = metal(ctx, r, "#59628F", "#1E2340");
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(-p.spin * 1.4 + (i / 4) * TAU);
    const at = r * 0.98 + p.glow * 11 + out;
    plate(ctx, [at + 15, 0, at, 5, at - 6, 0, at, -5], shell, C.foe);
    ctx.restore();
  }
  for (let i = 0; i < 3; i++) {
    ctx.save();
    const a = p.spin + (i / 3) * TAU;
    const gap = p.glow * 5 + out;
    ctx.translate(Math.cos(a + 0.8) * gap, Math.sin(a + 0.8) * gap);
    arc(ctx, r * 0.66, r * 0.98, a, a + 1.6, shell, rgba(RGB.foe, 0.8));
    ctx.restore();
  }
  core(ctx, r * 0.52, p);
  eye(ctx, r * 0.5, p.angle);
}
/** 세 갈래 깃을 접었다 펴는 사냥꾼. */
function drawHunter(ctx: CanvasRenderingContext2D, p: FoePose) {
  const { r } = p;
  const s = r / 34;
  ctx.rotate(p.angle);
  ctx.scale(s, s);
  const out = (1 - p.built) * 70;
  const shell = metal(ctx, 40, "#626C9C", "#1B203B");
  const spread = 0.18 + p.glow * 0.34 + Math.sin(p.time * 5) * 0.05;
  jet(ctx, -26, -7, 22 + p.thrust * 26, 5);
  jet(ctx, -26, 7, 22 + p.thrust * 26, 5);
  for (const side of [1, -1]) {
    for (let k = 2; k >= 0; k--) {
      ctx.save();
      ctx.translate(-4 - k * 5 - out * 0.4, side * (13 + out));
      ctx.rotate(side * (0.95 + k * (0.24 + spread)));
      const n = 47 - k * 5;
      plate(ctx, [0, -5, n * 0.6, -7, n, 0, n * 0.55, 4, 0, 5], k ? metal(ctx, 30, "#3A4270", "#171B33") : shell, rgba(RGB.foe, 0.85));
      ctx.strokeStyle = C.foe;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(n - 9, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
  const nose = [44 + out, 0, 20, 9, 6, 17, -22, 13, -30, 0, -22, -13, 6, -17, 20, -9];
  plate(ctx, nose, shell, "#0E1122", 2);
  plate(ctx, [38 + out, 0, 18, 5, 10, 0, 18, -5], DARK, C.foe);
  // 집게 턱은 돌진을 준비할 때 벌어진다.
  for (const side of [1, -1]) plate(ctx, [16, side * 10, 42, side * (9 + p.glow * 9), 50, side * (3 + p.glow * 7), 30, side * 8], "#8D97C4", "#0E1122");
  ctx.translate(-6, 0);
  core(ctx, 10.5, p);
}
/** 여섯 장갑과 도는 포탑 두 개. */
function drawSentinel(ctx: CanvasRenderingContext2D, p: FoePose) {
  const { r } = p;
  const s = r / 44;
  ctx.scale(s, s);
  const out = (1 - p.built) * 80;
  const shell = metal(ctx, 50, "#6A7196", "#1D213A");
  ctx.save();
  ctx.rotate(-p.spin * 0.5);
  const body: number[] = [];
  for (let i = 0; i < 8; i++) body.push(Math.cos((i / 8) * TAU + 0.39) * 32, Math.sin((i / 8) * TAU + 0.39) * 32);
  plate(ctx, body, metal(ctx, 34, "#3B4267", "#14182C"), "#0C0F1D", 2);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(TAU / 4);
    ctx.fillStyle = rgba(RGB.foe, 0.55 + 0.35 * Math.sin(p.time * 4 + i));
    ctx.fillRect(20, -5, 6, 10);
  }
  ctx.restore();
  armor(ctx, p, 37, 50, out, shell);
  // 포탑은 몸과 따로 돌아 플레이어를 겨눈다.
  for (const side of [1, -1]) {
    ctx.save();
    ctx.rotate(p.angle);
    ctx.translate(2, side * (24 + out * 0.6));
    ctx.fillStyle = "#0F1322";
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, TAU);
    ctx.fill();
    plate(ctx, [-9, -7, 8, -6, 8, 6, -9, 7], shell, rgba(RGB.foe, 0.7));
    ctx.fillStyle = "#2A3052";
    ctx.fillRect(6, -5, 24 - p.glow * 5, 3.6);
    ctx.fillRect(6, 1.4, 24 - p.glow * 5, 3.6);
    shine(ctx, 30, 0, 15, RGB.foe, p.glow);
    ctx.restore();
  }
  core(ctx, 13, p);
  // 조리개가 핵을 가리고 있다가 쏠 때 열린다.
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i / 6) * TAU + p.spin * 0.3);
    const open = 6 + p.glow * 8;
    plate(ctx, [open, -8, 18, -6, 18, 7, open + 2, 4], "#2A3052", "#0C0F1D", 1);
    ctx.restore();
  }
}
/** 장갑 조각. 부서진 것은 그리지 않는다. */
function armor(ctx: CanvasRenderingContext2D, p: FoePose, inner: number, outer: number, out: number, shell: CanvasGradient) {
  const n = p.plates.length;
  for (let i = 0; i < n; i++) {
    if (p.plates[i] <= 0) continue;
    const from = p.spin + (i / n) * TAU;
    const middle = from + Math.PI / n;
    ctx.save();
    ctx.translate(Math.cos(middle) * (out + p.glow * 4), Math.sin(middle) * (out + p.glow * 4));
    arc(ctx, inner, outer, from + 0.07, from + TAU / n - 0.07, shell, rgba(RGB.foe, 0.35 + 0.6 * p.plates[i]));
    if (p.plates[i] < 0.55) {
      ctx.strokeStyle = "#FF8A3D";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(middle - 0.12) * inner, Math.sin(middle - 0.12) * inner);
      ctx.lineTo(Math.cos(middle + 0.04) * (inner + outer) * 0.5, Math.sin(middle + 0.04) * (inner + outer) * 0.5);
      ctx.lineTo(Math.cos(middle - 0.05) * outer, Math.sin(middle - 0.05) * outer);
      ctx.stroke();
    }
    ctx.restore();
  }
}
/** 가면과 떠도는 칼날. 몸이 이어져 있지 않다. */
function drawPhantom(ctx: CanvasRenderingContext2D, p: FoePose) {
  const { r } = p;
  const s = r / 34;
  ctx.scale(s, s);
  const out = (1 - p.built) * 70;
  for (let i = 0; i < 6; i++) {
    ctx.save();
    const a = p.spin * 1.3 + (i / 6) * TAU;
    const at = 37 + Math.sin(p.time * 3 + i * 2) * 4 + p.glow * 10 + out;
    ctx.translate(Math.cos(a) * at, Math.sin(a) * at);
    ctx.rotate(a + Math.PI / 2 + 0.35);
    plate(ctx, [17, 0, 2, 5.5, -12, 2, -8, -4], metal(ctx, 14, "#A58BE0", "#2A1D4D"), rgba(RGB.energy, 0.9));
    ctx.restore();
  }
  ctx.rotate(p.angle);
  // 뒤로 흩날리는 망토.
  for (let k = 3; k >= 0; k--) {
    const sway = Math.sin(p.time * 5 + k) * 4;
    plate(ctx, [4, 20 - k * 2, -20 - k * 9, 25 + sway - k * 3, -13 - k * 10, sway * 0.4, -20 - k * 9, -25 + sway + k * 3, 4, -20 + k * 2], `rgba(${70 - k * 10},${44 - k * 6},${122 - k * 16},${0.85 - k * 0.17})`, rgba(RGB.energy, 0.35));
  }
  plate(ctx, [26 + out, 0, 17, 13, 2, 21, -9, 13, -4, 0, -9, -13, 2, -21, 17, -13], metal(ctx, 24, "#D9D0F5", "#4B3C7C"), "#1C1236", 2);
  // 가늘게 뜬 두 눈.
  for (const side of [1, -1]) {
    plate(ctx, [16, side * 3, 9, side * 12, 4, side * 11, 9, side * 4], "#1C0A18");
    plate(ctx, [14, side * 4.5, 9.5, side * 10, 7, side * 9.5, 10, side * 5], p.glow > 0.4 ? "#FFFFFF" : C.foe);
    shine(ctx, 11, side * 7, 13, RGB.foe, 0.7 + p.glow * 0.3);
  }
  ctx.translate(-2, 0);
  core(ctx, 5, p);
}
/** 플레이어 기체를 뒤집어 놓은 모습. 베낀 무기를 팔에 단다. */
function drawTwin(ctx: CanvasRenderingContext2D, p: FoePose) {
  const { r } = p;
  const s = r / 46;
  ctx.scale(s, s);
  const out = (1 - p.built) * 90;
  const shell = metal(ctx, 50, "#5C3148", "#160B18");
  const bone = metal(ctx, 40, "#FFC3CE", "#8D2C48");
  ctx.save();
  ctx.rotate(-p.spin * 0.7);
  ctx.strokeStyle = rgba(RGB.foe, 0.55);
  ctx.lineWidth = 3;
  ctx.setLineDash([22, 13]);
  ctx.beginPath();
  ctx.arc(0, 0, 53 + p.glow * 4 + out, 0, TAU);
  ctx.stroke();
  ctx.restore();
  armor(ctx, p, 46, 55, out, shell);
  ctx.rotate(p.angle);
  jet(ctx, -28, -12, 26 + p.thrust * 30, 7);
  jet(ctx, -28, 12, 26 + p.thrust * 30, 7);
  // 팔 네 개. 앞의 두 팔에는 베낀 무기가 달린다.
  for (const side of [1, -1]) {
    for (const [k, turn] of [0.55, 1.35].entries()) {
      ctx.save();
      ctx.translate(k ? -10 : 4, side * (17 + out * 0.5));
      ctx.rotate(side * (turn - p.glow * 0.25 + Math.sin(p.time * 3 + k) * 0.06));
      plate(ctx, [0, -5, 24, -4, 27, 0, 24, 4, 0, 5], shell, rgba(RGB.foe, 0.6));
      ctx.translate(27, 0);
      ctx.rotate(-side * turn);
      plate(ctx, [-6, -6, 16, -4, 22, 0, 16, 4, -6, 6], bone, "#2A0A18");
      const copy = p.copied[k * 2 + (side > 0 ? 0 : 1)];
      if (copy) shine(ctx, 20, 0, 18, copy === "beam" || copy === "bolt" || copy === "well" ? RGB.energy : RGB.gold, 0.5 + p.glow * 0.5);
      ctx.restore();
    }
  }
  plate(ctx, [40 + out, 0, 22, 12, 12, 26, -14, 29, -30, 17, -24, 0, -30, -17, -14, -29, 12, -26, 22, -12], shell, C.foe, 2);
  // 왕관처럼 솟은 뿔.
  for (const side of [1, -1]) {
    plate(ctx, [10, side * 13, 40, side * 25, 22, side * 25, 2, side * 21], bone, "#2A0A18");
    plate(ctx, [-6, side * 19, 14, side * 38, -4, side * 36, -16, side * 24], bone, "#2A0A18");
  }
  plate(ctx, [32, 0, 14, 9, 4, 0, 14, -9], "#1B0410", C.foe);
  plate(ctx, [28, 0, 16, 4.5, 12, 0, 16, -4.5], "#FFFFFF");
  shine(ctx, 20, 0, 24, RGB.foe, 0.8);
  ctx.translate(-8, 0);
  core(ctx, 12, p);
}
/** 도는 고리 두 겹 안의 세 눈. 고비마다 꽃잎이 더 벌어진다. */
function drawOmega(ctx: CanvasRenderingContext2D, p: FoePose) {
  const { r } = p;
  const s = r / 54;
  ctx.scale(s, s);
  const out = (1 - p.built) * 110;
  const shell = metal(ctx, 64, "#D8DCF5", "#4A5078");
  const dark = metal(ctx, 60, "#363C62", "#0E1122");
  const petals = 8;
  const bloom = 0.25 + p.phase * 0.22 + p.glow * 0.2;
  for (let i = 0; i < petals; i++) {
    ctx.save();
    ctx.rotate(p.spin * 0.6 + (i / petals) * TAU);
    ctx.translate(36 + bloom * 20 + out, 0);
    ctx.rotate(bloom * 0.9);
    plate(ctx, [-12, -9, 8, -11, 33, 0, 8, 7, -12, 6], i % 2 ? dark : shell, i % 2 ? C.foe : "#23284A", 1.8);
    if (i % 2) shine(ctx, 26, 0, 13, RGB.foe, 0.5 + p.glow * 0.5);
    ctx.restore();
  }
  armor(ctx, p, 41, 48, out * 0.7, shell);
  ctx.save();
  ctx.rotate(-p.spin);
  for (let i = 0; i < 3; i++) arc(ctx, 30, 37, (i / 3) * TAU + 0.12, ((i + 1) / 3) * TAU - 0.12, dark, C.gold);
  ctx.restore();
  ctx.fillStyle = "#0A0C18";
  ctx.beginPath();
  ctx.arc(0, 0, 29, 0, TAU);
  ctx.fill();
  core(ctx, 11 + p.phase * 1.5, p);
  for (let i = 0; i < 3; i++) {
    const a = p.spin * 1.6 + (i / 3) * TAU;
    ctx.save();
    ctx.translate(Math.cos(a) * 20, Math.sin(a) * 20);
    ctx.fillStyle = "#FFF6DF";
    ctx.beginPath();
    ctx.arc(0, 0, 5.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#1A0610";
    ctx.beginPath();
    ctx.arc(Math.cos(p.angle) * 2, Math.sin(p.angle) * 2, 2.7, 0, TAU);
    ctx.fill();
    shine(ctx, 0, 0, 15, RGB.gold, 0.55);
    ctx.restore();
  }
}
const DRAW = [drawCore, drawHunter, drawSentinel, drawPhantom, drawTwin, drawOmega];

/** 보이는 몸은 맞는 크기보다 조금 크다. */
export const LOOM = 1.22;
let flash: HTMLCanvasElement | null = null;
/** NEMESIS의 지금 모습. */
export function drawFoe(ctx: CanvasRenderingContext2D, x: number, y: number, pose: FoePose) {
  if (pose.alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(LOOM, LOOM);
  ctx.globalAlpha = pose.alpha;
  if (pose.alpha === 1 && pose.built === 1 && !pose.afloat) {
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(6, 12, pose.r * 1.15, pose.r * 1.05, 0, 0, TAU);
    ctx.fill();
  }
  if (pose.hurt > 0.075 && pose.alpha === 1) {
    // 맞은 순간에만 몸 전체가 희게 번쩍인다. 잇달아 맞아도 제 모습이 보이도록 짧고 옅게 한다. 따로 그린 그림을 희게 물들여 얹는다.
    const size = Math.ceil(pose.r * 5);
    flash ??= document.createElement("canvas");
    if (flash.width !== size * 2) flash.width = flash.height = size * 2;
    const f = flash.getContext("2d")!;
    f.setTransform(1, 0, 0, 1, 0, 0);
    f.globalCompositeOperation = "source-over";
    f.clearRect(0, 0, size * 2, size * 2);
    f.setTransform(2, 0, 0, 2, size, size);
    DRAW[pose.form](f, pose);
    f.setTransform(1, 0, 0, 1, 0, 0);
    f.globalCompositeOperation = "source-atop";
    f.fillStyle = `rgba(255,235,240,${0.34})`;
    f.fillRect(0, 0, size * 2, size * 2);
    ctx.drawImage(flash, -size / 2, -size / 2, size, size);
  } else DRAW[pose.form](ctx, pose);
  ctx.restore();
}
/** 부하 드론. */
export function drawMinion(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, angle: number, time: number, hurt: number) {
  ctx.save();
  ctx.translate(x, y);
  shine(ctx, 0, 0, r * 2.2, RGB.foe, 0.4);
  ctx.save();
  ctx.rotate(time * 5);
  for (let i = 0; i < 3; i++) {
    ctx.rotate(TAU / 3);
    plate(ctx, [r * 0.5, -3, r * 1.25, 0, r * 0.5, 4], "#454D78", C.foe, 1);
  }
  ctx.restore();
  ctx.rotate(angle);
  plate(ctx, [r * 0.95, 0, r * 0.2, r * 0.7, -r * 0.7, r * 0.45, -r * 0.7, -r * 0.45, r * 0.2, -r * 0.7], hurt > 0 ? "#FFE3E9" : metal(ctx, r, "#59628F", "#1B203B"), "#0E1122");
  ctx.fillStyle = C.foe;
  ctx.beginPath();
  ctx.arc(r * 0.15, 0, r * 0.28, 0, TAU);
  ctx.fill();
  ctx.restore();
}
