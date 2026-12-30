import { HOLD, ITEMS, LIFE, type ItemId } from "@/engines/laser/items";
import type { Orb } from "@/engines/laser/game";
import { C, fade, type Ctx, type View } from "./palette";

const TAU = Math.PI * 2;
/** 24×24 안에 그린 아이템 그림. 화면의 정보판에서도 같은 모양을 쓴다. */
export const GLYPH: Record<ItemId, string> = {
  shield: "M12 3l7 2.6v5.6c0 4.5-3 7.8-7 9.8-4-2-7-5.3-7-9.8V5.6z",
  slow: "M7 3h10M7 21h10M8 3v3.5l4 5.5 4-5.5V3M8 21v-3.5l4-5.5 4 5.5V21",
  ghost: "M6 20V10a6 6 0 0 1 12 0v10l-3-2.2L12 20l-3-2.2zM9.7 10.5h.1M14.2 10.5h.1",
  double: "M4 9l6 7M10 9l-6 7M14 9.5a2.8 2.8 0 1 1 5 1.8L14 16.5h6",
  freeze: "M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5",
  recover: "M12 20S4 15 4 9.3A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 20 9.3C20 15 12 20 12 20zM12 10v5M9.5 12.5h5",
  reflect: "M12 3v18M3.5 8.5l5.5 3.5-5.5 3.5M20.5 6l-5.5 6 5.5 6M15 12h.1",
  blast: "M12 2.5l2.2 5.6 5.5-2.3-2.3 5.5 4.6 2.7-5.1 1.3 1.3 5.2-5-2.7-3.7 3.9-.7-5.3-5.3.4 3.6-4-3.7-3.9 5.4.2z",
};
const paths = new Map<ItemId, Path2D>();
const pathOf = (id: ItemId) => paths.get(id) ?? paths.set(id, new Path2D(GLYPH[id])).get(id)!;

export function drawOrb(c: Ctx, glow: Ctx, v: View, o: Orb, time: number, touchable: number) {
  const [x, y] = [v.x + o.x * v.k, v.y + (o.y + Math.sin(time * 2.4 + o.x * 3) * 0.02) * v.k];
  const core = o.kind === "core";
  const color = core ? C.blue : ITEMS[o.id as ItemId].color;
  const r = v.k * (core ? 0.24 : 0.22);
  const leaving = Math.min(1, o.left / 0.6);
  c.save();
  c.globalAlpha = leaving;
  c.translate(x, y);
  // 손을 댈 수 있는 넓이
  c.beginPath();
  c.arc(0, 0, touchable * v.k, 0, TAU);
  c.fillStyle = fade(color, 0.09);
  c.fill();
  c.strokeStyle = fade(color, 0.5);
  c.lineWidth = 1.5;
  c.setLineDash([5, 7]);
  c.lineDashOffset = -time * 22;
  c.stroke();
  c.setLineDash([]);
  if (core) {
    c.rotate(time * 0.9);
    c.beginPath();
    for (let i = 0; i < 6; i++) c.lineTo(Math.cos((i / 6) * TAU) * r, Math.sin((i / 6) * TAU) * r);
    c.closePath();
    const g = c.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
    g.addColorStop(0, C.white);
    g.addColorStop(0.45, color);
    g.addColorStop(1, "#0A3C52");
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = C.white;
    c.lineWidth = 3;
    c.stroke();
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      c.moveTo(0, 0);
      c.lineTo(Math.cos((i / 6) * TAU) * r, Math.sin((i / 6) * TAU) * r);
    }
    c.lineWidth = 1.2;
    c.stroke();
    c.rotate(-time * 0.9);
  } else {
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, "#33405C");
    g.addColorStop(1, "#0B1120");
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = color;
    c.lineWidth = 3.5;
    c.stroke();
    c.beginPath();
    c.arc(0, 0, r * 0.84, 3.5, 4.8);
    c.strokeStyle = "rgba(255,255,255,.6)";
    c.lineWidth = 2;
    c.stroke();
    const s = (r * 1.25) / 24;
    c.save();
    c.scale(s, s);
    c.translate(-12, -12);
    c.strokeStyle = color;
    c.lineWidth = 2.3;
    c.lineCap = c.lineJoin = "round";
    c.stroke(pathOf(o.id as ItemId));
    c.restore();
    label(c, ITEMS[o.id as ItemId].name, 0, touchable * v.k + 15, Math.max(13, v.k * 0.1));
  }
  // 손을 댄 만큼 차고, 남은 시간만큼 준다.
  c.lineWidth = 5;
  c.lineCap = "round";
  c.strokeStyle = fade(C.white, 0.9);
  if (o.held > 0) {
    c.beginPath();
    c.arc(0, 0, r + 8, -TAU / 4, -TAU / 4 + TAU * Math.min(1, o.held / HOLD));
    c.stroke();
  } else {
    c.strokeStyle = fade(color, 0.75);
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, r + 8, -TAU / 4, -TAU / 4 + TAU * Math.min(1, o.left / (core ? 5.5 : LIFE)));
    c.stroke();
  }
  c.restore();
  glow.fillStyle = fade(color, 0.5 * leaving);
  glow.beginPath();
  glow.arc(x, y, r * 0.9, 0, TAU);
  glow.fill();
}
export function label(c: Ctx, text: string, x: number, y: number, size: number, color: string = C.white) {
  c.font = `800 ${size}px "Pretendard Variable", "Apple SD Gothic Neo", sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  c.lineWidth = size * 0.3;
  c.strokeStyle = "rgba(7,11,20,.9)";
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
}
