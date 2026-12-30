import { level, type Build } from "../../../../engines/nemesis/upgrades.ts";
import { C, RGB, metal, mirror, plate, rgba, shine, type Rgb } from "./palette.ts";

export interface HeroPose {
  /** 겨누는 쪽. */
  aim: number;
  /** 가는 쪽과 빠르기(0~1). 대시는 1보다 크다. */
  heading: number;
  thrust: number;
  /** 0~1. */
  hp: number;
  hurt: number;
  /** 방금 쏜 정도. 포신이 뒤로 밀린다. */
  recoil: number;
  time: number;
  build: Build;
}
const HERO = 1.24;
const HULL = [21, 0, 12, 6, 7, 13, -7, 15, -14, 9, -12, 0, -14, -9, -7, -15, 7, -13, 12, -6];
const WING = [4, 11, 11, 17, 3, 24, -13, 22, -17, 15, -8, 12];
const FIN = [-10, 5, -23, 9, -26, 5, -15, 2];

/** 기체 한 대. 원점이 가운데이고 앞이 +x다. */
export function drawHero(ctx: CanvasRenderingContext2D, x: number, y: number, pose: HeroPose) {
  const { build, time, recoil } = pose;
  const pulse = 0.5 + 0.5 * Math.sin(time * 7);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(HERO, HERO);
  shine(ctx, 0, 0, 58, RGB.player, 0.28);

  // 추진기는 가는 쪽의 반대로 뿜는다. 몸이 다른 곳을 겨눠도 불꽃은 움직임을 따른다.
  if (pose.thrust > 0.05) {
    ctx.save();
    ctx.rotate(pose.heading);
    const length = (15 + 20 * pose.thrust) * (0.85 + 0.15 * Math.sin(time * 60));
    ctx.globalCompositeOperation = "lighter";
    for (const side of [-8, 8]) {
      const g = ctx.createLinearGradient(-10, 0, -12 - length, 0);
      g.addColorStop(0, "rgba(230,252,255,0.95)");
      g.addColorStop(0.3, rgba(RGB.player, 0.75));
      g.addColorStop(1, rgba(RGB.player, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-9, side - 4);
      ctx.quadraticCurveTo(-14 - length * 0.4, side - 4, -12 - length, side);
      ctx.quadraticCurveTo(-14 - length * 0.4, side + 4, -9, side + 4);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.rotate(pose.aim);
  const shell = metal(ctx, 22, "#F2F7FF", "#8FA2CC");
  const dark = metal(ctx, 22, "#3C4A74", "#1A2140");

  const pods = level(build, "homing");
  if (pods) {
    for (const side of [1, -1]) {
      plate(ctx, [-6, 16 * side, -6, 25 * side, -19, 25 * side, -19, 16 * side], dark, rgba(RGB.gold, 0.8));
      for (let k = 0; k < Math.min(3, pods); k++) {
        ctx.fillStyle = C.gold;
        ctx.fillRect(-9 - k * 4, side * 20.5 - 1.5, 2.4, 3);
      }
    }
  }
  plate(ctx, FIN, dark, rgba(RGB.player, 0.5));
  plate(ctx, mirror(FIN), dark, rgba(RGB.player, 0.5));
  const blade = level(build, "blade");
  if (blade) {
    const reach = 8 + blade * 3;
    for (const side of [1, -1]) {
      plate(ctx, [2, 22 * side, 14 + reach, 25 * side, 4, 29 * side, -8, 26 * side], rgba(RGB.energy, 0.85), "#E8DBFF");
      shine(ctx, 8, 25 * side, 16, RGB.energy, 0.5);
    }
  }
  plate(ctx, WING, shell, "#2A355C");
  plate(ctx, mirror(WING), shell, "#2A355C");
  // 날개 위의 빛나는 줄.
  ctx.strokeStyle = C.player;
  ctx.lineWidth = 2;
  for (const side of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(4, 18.5 * side);
    ctx.lineTo(-11, 18.5 * side);
    ctx.stroke();
  }

  // 포신: 멀티샷이 오를수록 하나씩 늘어난다.
  const barrels = 1 + level(build, "multishot");
  const heavy = level(build, "explosion") > 0;
  const tint = heavy ? C.gold : level(build, "frost") ? C.frost : C.player;
  for (let i = 0; i < barrels; i++) {
    const side = (i - (barrels - 1) / 2) * (barrels > 3 ? 6 : 7.5);
    const back = Math.abs(side) * 0.35 + recoil * 5;
    ctx.fillStyle = dark;
    ctx.fillRect(8 - back, side - 2.6, 19, 5.2);
    ctx.fillStyle = tint;
    ctx.fillRect(24 - back, side - 2.6, 3, 5.2);
  }
  plate(ctx, HULL, shell, "#25305A", 1.6);
  plate(ctx, [12, 0, 5, 7, -6, 8, -9, 0, -6, -8, 5, -7], dark);
  // 조종석의 눈.
  ctx.fillStyle = C.player;
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(4, 5);
  ctx.lineTo(1, 0);
  ctx.lineTo(4, -5);
  ctx.fill();
  shine(ctx, 6, 0, 15, RGB.player, 0.7 + 0.2 * pulse);
  if (level(build, "laser")) {
    ctx.fillStyle = C.energy;
    ctx.beginPath();
    ctx.arc(-4, 0, 3.6, 0, 7);
    ctx.fill();
    shine(ctx, -4, 0, 13, RGB.energy, 0.6 + 0.3 * pulse);
  }

  if (pose.hp < 0.35) {
    // 많이 다치면 갈라진 금과 불꽃이 보인다.
    ctx.strokeStyle = "#FF8A3D";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-9, 12);
    ctx.lineTo(-3, 6);
    ctx.lineTo(-6, 2);
    ctx.lineTo(2, -4);
    ctx.moveTo(6, -14);
    ctx.lineTo(1, -10);
    ctx.lineTo(3, -7);
    ctx.stroke();
    shine(ctx, -5, 6, 14, RGB.ember, 0.35 + 0.4 * Math.max(0, Math.sin(time * 23)));
  }
  if (pose.hurt > 0) {
    ctx.globalCompositeOperation = "lighter";
    plate(ctx, HULL, `rgba(255,120,140,${Math.min(0.9, pose.hurt * 2.4)})`);
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();
}
/** 대시한 자리에 남는 윤곽. */
export function drawGhost(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, alpha: number, color: Rgb = RGB.player) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(HERO, HERO);
  ctx.globalCompositeOperation = "lighter";
  for (const part of [HULL, WING, mirror(WING)]) plate(ctx, part, rgba(color, alpha * 0.35), rgba(color, alpha));
  ctx.restore();
}
/** 육각 조각이 이어진 보호막. level은 남은 비율. */
export function drawShield(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, share: number, time: number, color: Rgb) {
  if (share <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.5);
  ctx.strokeStyle = rgba(color, 0.35 + 0.45 * share);
  ctx.fillStyle = rgba(color, 0.05 + 0.06 * share);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineTo(Math.cos(a + 0.26) * r * 0.78, Math.sin(a + 0.26) * r * 0.78);
    ctx.lineTo(Math.cos(a + Math.PI / 3) * r, Math.sin(a + Math.PI / 3) * r);
  }
  ctx.stroke();
  ctx.restore();
}
export function drawWingman(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, time: number) {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 4 + x) * 1.5);
  shine(ctx, 0, 0, 20, RGB.player, 0.35);
  ctx.rotate(angle);
  plate(ctx, [10, 0, 0, 7, -7, 5, -4, 0, -7, -5, 0, -7], metal(ctx, 9, "#EAF2FF", "#7C8FBB"), "#25305A");
  ctx.fillStyle = C.player;
  ctx.fillRect(1, -1.6, 6, 3.2);
  ctx.restore();
}
export function drawSatellite(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, hot: boolean) {
  ctx.save();
  ctx.translate(x, y);
  const color = hot ? RGB.gold : RGB.player;
  shine(ctx, 0, 0, 22, color, 0.6);
  ctx.rotate(angle * 2);
  plate(ctx, [9, 0, 0, 9, -9, 0, 0, -9], "#1C2546", rgba(color, 1), 2);
  plate(ctx, [4, 0, 0, 4, -4, 0, 0, -4], hot ? C.gold : C.player);
  ctx.restore();
}
