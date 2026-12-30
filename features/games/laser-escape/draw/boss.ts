import type { Boss } from "@/engines/laser/game";
import type { BossId } from "@/engines/laser/bosses";
import { C, fade, type Ctx, type View } from "./palette";

const TAU = Math.PI * 2;
const HOME = -1.74;
export const picture = (path: string) => {
  const img = new Image();
  img.decoding = "async";
  img.src = `/games/laser-escape/${path}.webp`;
  return img;
};
const ready = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

export class BossArt {
  private readonly art = new Map<BossId, { body: HTMLImageElement; ring: HTMLImageElement }>();
  private spin = 0;
  load(id: BossId) {
    let kept = this.art.get(id);
    if (!kept) this.art.set(id, (kept = { body: picture(`${id}.body`), ring: picture(`${id}.ring`) }));
    return kept;
  }
  /** look은 플레이어 머리의 가로 자리, charge는 곧 쏠 빛이 모인 정도. */
  draw(c: Ctx, glow: Ctx, v: View, b: Boss, time: number, dt: number, look: number, charge: number, calm: boolean) {
    const { body, ring } = this.load(b.spec.id);
    if (!ready(body) || !ready(ring)) return;
    const { k } = v;
    const color = b.raged ? C.red : b.spec.color;
    this.spin += dt * (b.raged ? 1.5 : 0.55) * (1 + charge * 2);
    const come = Math.min(1, b.age / 1.3);
    const pop = come >= 1 ? 1 : 1 - (1 - come) ** 3;
    const shake = calm ? 0 : Math.max(0, 0.45 - b.hurt) * 0.22;
    const x = v.x + (Math.sin(time * 0.8) * 0.1 + look * 0.08 + Math.sin(time * 71) * shake) * k;
    const y = v.y + (HOME + (1 - pop) * -1.6 + Math.sin(time * 1.3) * 0.03 + Math.cos(time * 63) * shake) * k;
    const r = 0.76 * k * (0.6 + 0.4 * pop);
    const death = b.step === "dying" ? Math.min(1, 1 - (b.until - time) / 2.6) : 0;
    c.save();
    c.translate(x, y);
    // 뒤에서 비치는 빛
    c.globalCompositeOperation = "lighter";
    const halo = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.7);
    halo.addColorStop(0, fade(color, 0.3 + charge * 0.25));
    halo.addColorStop(1, fade(color, 0));
    c.fillStyle = halo;
    c.fillRect(-r * 1.7, -r * 1.7, r * 3.4, r * 3.4);
    c.globalCompositeOperation = "source-over";
    if (death > 0.32) {
      // 여섯 조각으로 갈라져 흩어진다.
      const out = (death - 0.32) / 0.68;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.3;
        c.save();
        c.globalAlpha = 1 - out;
        c.translate(Math.cos(a) * r * 1.6 * out, Math.sin(a) * r * 1.6 * out + r * out * out);
        c.rotate((i % 2 ? 1 : -1) * out * 1.6);
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, r * 1.5, a - TAU / 12, a + TAU / 12);
        c.closePath();
        c.clip();
        c.drawImage(ring, -r, -r, r * 2, r * 2);
        c.drawImage(body, -r, -r, r * 2, r * 2);
        c.restore();
      }
      c.restore();
      return;
    }
    c.save();
    c.rotate(this.spin);
    c.drawImage(ring, -r, -r, r * 2, r * 2);
    c.restore();
    c.drawImage(body, -r, -r, r * 2, r * 2);
    // 눈동자. 플레이어를 따라 움직이고 쏘기 전에 커진다.
    c.globalCompositeOperation = "lighter";
    const er = r * (0.16 + 0.14 * charge + (death > 0 ? 0.3 * death : 0));
    const [ex, ey] = [look * r * 0.07, r * 0.04];
    const eye = c.createRadialGradient(ex, ey, 0, ex, ey, er * 2.2);
    eye.addColorStop(0, "#FFFFFF");
    eye.addColorStop(0.28, fade(color, 0.95));
    eye.addColorStop(1, fade(color, 0));
    c.fillStyle = eye;
    c.beginPath();
    c.arc(ex, ey, er * 2.2, 0, TAU);
    c.fill();
    if (b.hurt < 0.22) {
      c.globalAlpha = (1 - b.hurt / 0.22) * (calm ? 0.35 : 0.8);
      c.drawImage(body, -r, -r, r * 2, r * 2);
      c.globalAlpha = 1;
    }
    c.globalCompositeOperation = "source-over";
    if (b.step === "ward") {
      c.strokeStyle = fade(C.special, 0.9);
      c.fillStyle = fade(C.special, 0.14);
      c.lineWidth = 3;
      c.beginPath();
      for (let i = 0; i < 6; i++) c.lineTo(Math.cos((i / 6) * TAU + time * 0.4) * r * 1.22, Math.sin((i / 6) * TAU + time * 0.4) * r * 1.22);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.restore();
    glow.fillStyle = fade(color, 0.7);
    glow.beginPath();
    glow.arc(x + ex, y + ey, er * 1.6, 0, TAU);
    glow.fill();
  }
}
export { ready };
