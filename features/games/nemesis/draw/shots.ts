import { KIND, type Bullets } from "../../../../engines/nemesis/bullets.ts";
import { C, RGB, plate, rgba, shine, sprite, type Rgb, type Sprite } from "./palette.ts";

/** 앞이 +x인 길쭉한 빛줄기. 플레이어의 탄환은 모두 이 꼴이라 둥근 적탄과 헷갈리지 않는다. */
const dart = (length: number, width: number, color: Rgb) =>
  sprite(length + 28, width + 28, (ctx) => {
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createLinearGradient(-length / 2, 0, length / 2, 0);
    g.addColorStop(0, rgba(color, 0));
    g.addColorStop(0.7, rgba(color, 0.8));
    g.addColorStop(1, rgba(color, 1));
    ctx.shadowColor = rgba(color, 1);
    ctx.shadowBlur = 14;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-length / 2, 0);
    ctx.quadraticCurveTo(length * 0.2, -width / 2, length / 2, 0);
    ctx.quadraticCurveTo(length * 0.2, width / 2, -length / 2, 0);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath();
    ctx.ellipse(length * 0.26, 0, length * 0.18, width * 0.2, 0, 0, 7);
    ctx.fill();
  });
/** 어두운 테두리 안에 흰 심이 든 둥근 탄. 밝은 효과 위에서도 묻히지 않는다. */
const orb = (r: number, color: Rgb, ring = false) =>
  sprite(r * 2 + 24, r * 2 + 24, (ctx) => {
    shine(ctx, 0, 0, r + 11, color, 0.8);
    ctx.fillStyle = "#26040F";
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.6, 0, 7);
    ctx.fill();
    ctx.fillStyle = rgba(color, 1);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 7);
    ctx.fill();
    ctx.fillStyle = ring ? "#26040F" : "#FFF4F6";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, 7);
    ctx.fill();
    if (ring) {
      ctx.fillStyle = "#FFF4F6";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, 7);
      ctx.fill();
    }
  });
const missile = (color: string, light: Rgb) =>
  sprite(44, 30, (ctx) => {
    shine(ctx, -10, 0, 13, light, 1);
    plate(ctx, [13, 0, 6, 4, -8, 4, -12, 8, -11, 0, -12, -8, -8, -4, 6, -4], "#E9EDFA", "#1A1428", 1.6);
    ctx.fillStyle = color;
    ctx.fillRect(-4, -4, 5, 8);
  });

type Look = { image: Sprite; w: number; h: number; turn: boolean };
let looks: Partial<Record<number, Look>> | null = null;
const look = (image: Sprite, turn: boolean): Look => ({ image, w: image.width / 2, h: image.height / 2, turn });
export const prepare = () =>
  (looks ??= {
    [KIND.shot]: look(dart(34, 9, RGB.player), true),
    [KIND.drone]: look(dart(22, 6, RGB.player), true),
    [KIND.special]: look(dart(62, 26, RGB.energy), true),
    [KIND.missile]: look(missile(C.player, RGB.player), true),
    [KIND.blade]: look(dart(44, 20, [255, 110, 120]), true),
    [KIND.returned]: look(dart(32, 11, RGB.heal), true),
    [KIND.foe]: look(orb(8, RGB.foe), false),
    [KIND.orb]: look(orb(9, [255, 94, 158], true), false),
    [KIND.pellet]: look(orb(6.5, [255, 122, 74]), false),
    [KIND.bouncer]: look(orb(9, RGB.gold), false),
    [KIND.heavy]: look(
      sprite(84, 40, (ctx) => {
        shine(ctx, 8, 0, 26, RGB.foe, 1);
        plate(ctx, [22, 0, 6, 10, -34, 0, 6, -10], C.foe, "#26040F", 2.4);
        plate(ctx, [17, 0, 6, 4.5, -12, 0, 6, -4.5], "#FFF4F6");
      }),
      true,
    ),
    [KIND.seeker]: look(missile(C.foe, RGB.foe), true),
  });

/** 탄환을 모두 그린다. ahead초만큼 앞선 자리에 그려 걸음 사이를 잇는다. mine이면 플레이어 것만. */
export function drawShots(ctx: CanvasRenderingContext2D, b: Bullets, ahead: number, mine: boolean, base: DOMMatrix) {
  const all = prepare();
  for (let i = 0; i < b.count; i++) {
    const kind = b.kind[i];
    if (kind < 10 !== mine) continue;
    const l = all[kind];
    if (!l) continue;
    const x = b.x[i] + b.vx[i] * ahead;
    const y = b.y[i] + b.vy[i] * ahead;
    if (!l.turn) {
      ctx.drawImage(l.image, x - l.w / 2, y - l.h / 2, l.w, l.h);
      continue;
    }
    const speed = Math.hypot(b.vx[i], b.vy[i]) || 1;
    const c = b.vx[i] / speed;
    const s = b.vy[i] / speed;
    ctx.setTransform(base.a * c + base.c * s, base.b * c + base.d * s, base.c * c - base.a * s, base.d * c - base.b * s, base.a * x + base.c * y + base.e, base.b * x + base.d * y + base.f);
    const grow = b.burst[i] > 0 ? 1.35 : 1;
    ctx.drawImage(l.image, (-l.w / 2) * grow, (-l.h / 2) * grow, l.w * grow, l.h * grow);
    ctx.setTransform(base);
  }
}
