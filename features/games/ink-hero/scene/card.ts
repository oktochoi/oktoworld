import type { Result } from "../session.ts";
import { star } from "./octo.ts";
import type { View } from "./view.ts";

const FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", sans-serif';
/** 지금 화면의 종이를 잘라 자랑할 그림 한 장으로 만든다. */
export async function card(view: View, r: Result, link: string, kind: "square" | "tall"): Promise<Blob | null> {
  const [w, h] = kind === "tall" ? [1080, 1920] : [1080, 1350];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d");
  if (!c) return null;
  const { frame: f, canvas: from } = view;
  const k = from.width / f.w;
  c.fillStyle = "#FFF8E9";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "rgba(38,53,83,.07)";
  for (let y = 40; y < h; y += 40) for (let x = 40; x < w; x += 40) c.fillRect(x - 1.5, y - 1.5, 3, 3);
  const top = kind === "tall" ? 330 : 190;
  const [bw, bh] = [w - 120, kind === "tall" ? 1060 : 870];
  // 종이의 가운데를 카드의 비율로 자른다.
  const paper = { x: Math.max(0, f.ox), y: Math.max(0, f.oy - 11 * f.s), w: Math.min(f.w, 10 * f.s), h: Math.min(f.h, 11 * f.s) };
  const scale = Math.max(bw / paper.w, bh / paper.h);
  const [sw, sh] = [bw / scale, bh / scale];
  const [sx, sy] = [paper.x + (paper.w - sw) / 2, paper.y + paper.h - sh];
  c.save();
  c.beginPath();
  c.roundRect(60, top, bw, bh, 44);
  c.clip();
  c.imageSmoothingQuality = "high";
  c.drawImage(from, sx * k, sy * k, sw * k, sh * k, 60, top, bw, bh);
  c.restore();
  c.lineWidth = 8;
  c.strokeStyle = "#263553";
  c.beginPath();
  c.roundRect(60, top, bw, bh, 44);
  c.stroke();
  c.textAlign = "left";
  c.fillStyle = "#2946E8";
  c.font = `900 ${kind === "tall" ? 96 : 76}px ${FONT}`;
  c.fillText("INK HERO", 62, top - (kind === "tall" ? 128 : 88));
  c.fillStyle = "#263553";
  c.font = `800 44px ${FONT}`;
  const { task } = r;
  c.fillText(task.mode === "chaos" ? `끝없는 소동, ${Math.floor(r.seconds)}초를 버텼어요` : `${task.no} ${task.level.name}`.trim(), 62, top - 30);
  const y = top + bh + (kind === "tall" ? 130 : 96);
  if (task.mode !== "chaos")
    for (let i = 0; i < 3; i++) {
      const on = [1, 2, 4].filter((b) => r.stars & b).length > i;
      star(c, 112 + i * 104, y, 46, -Math.PI / 2 + (i - 1) * 0.12, 5, 0.54);
      c.fillStyle = on ? "#FFCA45" : "#E9DFC8";
      c.fill();
      c.lineWidth = 6;
      c.stroke();
    }
  c.textAlign = "right";
  c.fillStyle = "#263553";
  c.font = `900 58px ${FONT}`;
  c.fillText(`잉크 ${r.ink.toFixed(1)}`, w - 62, y - 4);
  c.font = `700 36px ${FONT}`;
  c.fillStyle = "#5B6580";
  c.fillText(`${r.strokes}획`, w - 62, y + 46);
  c.textAlign = "left";
  c.font = `700 34px ${FONT}`;
  c.fillText("당신은 선 하나로 옥토를 구할 수 있나요?", 62, h - 104);
  c.font = `600 28px ${FONT}`;
  c.fillText(link.replace(/^https?:\/\//, "").split("?")[0], 62, h - 56);
  return new Promise((done) => canvas.toBlob(done, "image/png"));
}
