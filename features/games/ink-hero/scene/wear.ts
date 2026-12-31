import type { Pose } from "./octo.ts";

/** 꾸미기. 그림만 바뀌고 부딪히는 크기는 그대로다. 자리는 머리 반지름을 1로 본 값이다. */
export interface Wear {
  id: string;
  name: string;
  /** 머리의 별을 가린다. */
  hat?: boolean;
  back?: boolean;
  kind: "head" | "face" | "body";
}
export const WEARS: readonly Wear[] = [
  { id: "detective", name: "탐정 모자", hat: true, kind: "head" },
  { id: "crown", name: "왕관", hat: true, kind: "head" },
  { id: "wizard", name: "마법사 모자", hat: true, kind: "head" },
  { id: "pirate", name: "해적 모자", hat: true, kind: "head" },
  { id: "bunny", name: "토끼 귀", hat: true, back: true, kind: "head" },
  { id: "space", name: "우주 헬멧", kind: "head" },
  { id: "guard", name: "경비원 모자", hat: true, kind: "head" },
  { id: "shades", name: "선글라스", kind: "face" },
  { id: "wings", name: "작은 날개", back: true, kind: "body" },
  { id: "bee", name: "꿀벌 의상", back: true, kind: "body" },
  { id: "lab", name: "연구원 가운", kind: "body" },
  { id: "cape", name: "도둑 망토", back: true, kind: "body" },
];
type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const LINE = "#2B2F4A";
function shape(c: Ctx, fill: string | CanvasGradient, draw: () => void, line = LINE, width = 0.05) {
  c.beginPath();
  draw();
  c.fillStyle = fill;
  c.fill();
  if (width) {
    c.strokeStyle = line;
    c.lineWidth = width;
    c.lineJoin = "round";
    c.stroke();
  }
}
const fade = (c: Ctx, y0: number, y1: number, a: string, b: string) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
};
export function wear(c: Ctx, id: string, p: Pose, layer: "back" | "front") {
  c.save();
  c.lineCap = "round";
  const flap = Math.sin(p.time * (p.float > 0.4 ? 26 : 5)) * 0.16;
  if (layer === "back") {
    if (id === "bunny")
      for (const s of [-1, 1]) {
        c.save();
        c.translate(s * 0.36, -0.86);
        c.rotate(s * 0.22 + p.sway * 1.2);
        shape(c, "#FFF6EE", () => c.ellipse(0, -0.42, 0.17, 0.5, 0, 0, TAU));
        shape(c, "#FFB9C4", () => c.ellipse(0, -0.38, 0.08, 0.36, 0, 0, TAU), LINE, 0);
        c.restore();
      }
    if (id === "wings")
      for (const s of [-1, 1]) {
        c.save();
        c.translate(s * 0.72, -0.1);
        c.rotate(s * (flap - 0.25));
        shape(c, fade(c, -0.6, 0.4, "#FFFFFF", "#CFE4FF"), () => {
          c.moveTo(0, 0.1);
          c.bezierCurveTo(s * 0.2, -0.75, s * 0.85, -0.7, s * 0.8, -0.3);
          c.bezierCurveTo(s * 0.8, -0.1, s * 0.6, -0.08, s * 0.6, -0.08);
          c.bezierCurveTo(s * 0.62, 0.16, s * 0.4, 0.14, s * 0.4, 0.14);
          c.bezierCurveTo(s * 0.3, 0.34, s * 0.1, 0.3, 0, 0.1);
        }, "#7B94C4");
        c.restore();
      }
    if (id === "bee")
      for (const s of [-1, 1]) {
        c.save();
        c.translate(s * 0.7, -0.2);
        c.rotate(s * (0.5 + flap));
        c.globalAlpha = 0.8;
        shape(c, "#DDF3FF", () => c.ellipse(s * 0.32, -0.2, 0.36, 0.22, s * -0.5, 0, TAU), "#6C8FB5", 0.035);
        c.restore();
      }
    if (id === "cape") {
      const blow = p.lean * 1.4 + Math.sin(p.time * 3) * 0.05 - p.gait * 0.25;
      shape(c, fade(c, -0.2, 0.9, "#3B2F77", "#231A4E"), () => {
        c.moveTo(-0.66, 0.02);
        c.quadraticCurveTo(-1.18 + blow, 0.5, -1.06 + blow, 0.84);
        c.quadraticCurveTo(-0.6 + blow, 0.72, -0.3 + blow, 0.88);
        c.quadraticCurveTo(0.1 + blow, 0.72, 0.4 + blow, 0.88);
        c.quadraticCurveTo(0.8 + blow, 0.72, 1.06 + blow, 0.84);
        c.quadraticCurveTo(1.18 + blow, 0.5, 0.66, 0.02);
      }, "#150E33");
    }
    c.restore();
    return;
  }
  switch (id) {
    case "detective":
      shape(c, fade(c, -1.45, -0.8, "#C79A66", "#8F6236"), () => {
        c.moveTo(-0.62, -0.78);
        c.bezierCurveTo(-0.62, -1.5, 0.62, -1.5, 0.62, -0.78);
      }, "#4C2F16");
      shape(c, "#6E4826", () => c.rect(-0.62, -0.93, 1.24, 0.15), "#4C2F16", 0.035);
      for (const s of [-1, 1])
        shape(c, "#A87A48", () => {
          c.moveTo(s * 0.4, -0.78);
          c.quadraticCurveTo(s * 1.02, -0.86, s * 1.0, -0.6);
          c.quadraticCurveTo(s * 0.7, -0.66, s * 0.2, -0.72);
        }, "#4C2F16");
      break;
    case "crown":
      shape(c, fade(c, -1.45, -0.85, "#FFE07A", "#EFA52B"), () => {
        c.moveTo(-0.46, -0.84);
        c.lineTo(-0.56, -1.36);
        c.lineTo(-0.27, -1.12);
        c.lineTo(0, -1.5);
        c.lineTo(0.27, -1.12);
        c.lineTo(0.56, -1.36);
        c.lineTo(0.46, -0.84);
        c.quadraticCurveTo(0, -0.74, -0.46, -0.84);
      }, "#8F5212");
      for (const [x, color] of [[-0.26, "#5BC8F2"], [0, "#EF5366"], [0.26, "#5BC8F2"]] as const) shape(c, color, () => c.arc(x, -0.95, 0.065, 0, TAU), "#8F5212", 0.03);
      break;
    case "wizard":
      shape(c, fade(c, -1.95, -0.8, "#6F5BE0", "#3A2C96"), () => {
        c.moveTo(-0.56, -0.8);
        c.quadraticCurveTo(-0.2, -1.4, 0.12 + p.sway * 0.8, -1.95);
        c.quadraticCurveTo(0.36, -1.72, 0.3, -1.6);
        c.quadraticCurveTo(0.42, -1.1, 0.56, -0.8);
      });
      shape(c, "#4B3AB3", () => c.ellipse(0, -0.8, 0.92, 0.17, 0, 0, TAU));
      c.fillStyle = "#FFCA45";
      for (const [x, y, r] of [[-0.12, -1.12, 0.07], [0.18, -1.32, 0.05], [0.16, -0.98, 0.045]] as const) {
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
      }
      break;
    case "pirate":
      shape(c, "#2B2F4A", () => {
        c.moveTo(-0.95, -0.72);
        c.quadraticCurveTo(-0.8, -1.12, -0.42, -1.16);
        c.quadraticCurveTo(0, -1.72, 0.42, -1.16);
        c.quadraticCurveTo(0.8, -1.12, 0.95, -0.72);
        c.quadraticCurveTo(0, -1.02, -0.95, -0.72);
      }, "#12142A");
      c.strokeStyle = "#FFCA45";
      c.lineWidth = 0.045;
      c.beginPath();
      c.moveTo(-0.86, -0.78);
      c.quadraticCurveTo(0, -1.07, 0.86, -0.78);
      c.stroke();
      shape(c, "#fff", () => c.ellipse(0, -1.24, 0.13, 0.12, 0, 0, TAU), LINE, 0);
      c.fillStyle = "#2B2F4A";
      for (const s of [-1, 1]) {
        c.beginPath();
        c.arc(s * 0.05, -1.24, 0.033, 0, TAU);
        c.fill();
      }
      break;
    case "guard":
      shape(c, fade(c, -1.42, -0.8, "#46588C", "#28345C"), () => {
        c.moveTo(-0.56, -0.84);
        c.quadraticCurveTo(-0.86, -1.18, -0.6, -1.3);
        c.quadraticCurveTo(0, -1.52, 0.6, -1.3);
        c.quadraticCurveTo(0.86, -1.18, 0.56, -0.84);
      }, "#141B36");
      shape(c, "#1B2340", () => {
        c.moveTo(-0.58, -0.88);
        c.quadraticCurveTo(0, -0.98, 0.58, -0.88);
        c.quadraticCurveTo(0.5, -0.6, 0, -0.62);
        c.quadraticCurveTo(-0.5, -0.6, -0.58, -0.88);
      }, "#141B36");
      shape(c, "#FFCA45", () => c.arc(0, -1.12, 0.1, 0, TAU), "#8F5212", 0.035);
      break;
    case "space":
      c.globalAlpha = 0.26;
      shape(c, "#CDEBFF", () => c.ellipse(0, -0.28, 1.13, 1.06, 0, 0, TAU), LINE, 0);
      c.globalAlpha = 1;
      c.strokeStyle = "#F4F7FF";
      c.lineWidth = 0.1;
      c.beginPath();
      c.ellipse(0, -0.28, 1.13, 1.06, 0, 0, TAU);
      c.stroke();
      c.strokeStyle = "#8392BC";
      c.lineWidth = 0.03;
      c.beginPath();
      c.ellipse(0, -0.28, 1.19, 1.12, 0, 0, TAU);
      c.stroke();
      c.strokeStyle = "#fff";
      c.globalAlpha = 0.85;
      c.lineWidth = 0.09;
      c.beginPath();
      c.arc(0, -0.28, 0.93, Math.PI * 1.12, Math.PI * 1.36);
      c.stroke();
      c.globalAlpha = 1;
      shape(c, "#E9EEFB", () => c.roundRect(-0.62, 0.62, 1.24, 0.16, 0.08), "#8392BC", 0.035);
      break;
    case "shades": {
      const [x, y] = [p.lookX * 0.07, -0.12 - p.lookY * 0.05];
      c.strokeStyle = "#1B1E33";
      c.lineWidth = 0.07;
      c.beginPath();
      c.moveTo(x - 0.86, y - 0.12);
      c.lineTo(x + 0.86, y - 0.12);
      c.stroke();
      for (const s of [-1, 1]) {
        shape(c, fade(c, y - 0.2, y + 0.25, "#1B1E33", "#5A4FB0"), () => c.roundRect(x + s * 0.34 - 0.27, y - 0.2, 0.54, 0.4, [0.08, 0.08, 0.2, 0.2]), "#1B1E33");
        c.strokeStyle = "rgba(255,255,255,.7)";
        c.lineWidth = 0.05;
        c.beginPath();
        c.moveTo(x + s * 0.34 - 0.14, y + 0.03);
        c.lineTo(x + s * 0.34 - 0.03, y - 0.1);
        c.stroke();
      }
      break;
    }
    case "bee":
      for (const s of [-1, 1]) {
        c.strokeStyle = LINE;
        c.lineWidth = 0.05;
        c.beginPath();
        c.moveTo(s * 0.22, -1.0);
        c.quadraticCurveTo(s * 0.28, -1.32, s * 0.5 + p.sway * 0.4, -1.36);
        c.stroke();
        shape(c, "#FFCA45", () => c.arc(s * 0.5 + p.sway * 0.4, -1.38, 0.085, 0, TAU), LINE, 0.04);
      }
      c.strokeStyle = "#2B2F4A";
      c.lineWidth = 0.12;
      c.globalAlpha = 0.85;
      c.beginPath();
      c.moveTo(-0.72, 0.36);
      c.quadraticCurveTo(0, 0.64, 0.72, 0.36);
      c.stroke();
      c.globalAlpha = 1;
      break;
    case "lab":
      for (const s of [-1, 1])
        shape(c, fade(c, 0.3, 0.8, "#FFFFFF", "#DDE5F2"), () => {
          c.moveTo(s * 0.8, 0.26);
          c.quadraticCurveTo(s * 0.4, 0.46, s * 0.1, 0.46);
          c.lineTo(s * 0.18, 0.88);
          c.quadraticCurveTo(s * 0.6, 0.92, s * 0.92, 0.76);
          c.closePath();
        }, "#7F8CAB", 0.04);
      shape(c, "#EF5366", () => c.roundRect(0.44, 0.56, 0.05, 0.16, 0.02), "#7F2233", 0.02);
      break;
    case "cape":
      shape(c, "#4F40A0", () => {
        c.moveTo(-0.8, 0.22);
        c.quadraticCurveTo(0, 0.62, 0.8, 0.22);
        c.quadraticCurveTo(0.72, 0.42, 0.5, 0.48);
        c.quadraticCurveTo(0, 0.68, -0.5, 0.48);
        c.quadraticCurveTo(-0.72, 0.42, -0.8, 0.22);
      }, "#150E33", 0.04);
      shape(c, "#FFCA45", () => c.arc(0, 0.55, 0.08, 0, TAU), "#8F5212", 0.03);
      break;
  }
  c.restore();
}
