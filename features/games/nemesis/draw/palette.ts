export type Rgb = readonly [number, number, number];
export const C = { back: "#080B16", arena: "#12182A", player: "#6BE8FF", foe: "#FF365E", energy: "#AC77FF", gold: "#FFD469", heal: "#79FF98", frost: "#A9DCFF" } as const;
export const RGB = { player: [107, 232, 255], foe: [255, 54, 94], energy: [172, 119, 255], gold: [255, 212, 105], heal: [121, 255, 152], frost: [169, 220, 255], white: [255, 255, 255], ember: [255, 138, 61], metal: [120, 132, 178] } as const satisfies Record<string, Rgb>;
export const rgba = (c: Rgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export const FONT = "Pretendard, system-ui, sans-serif";

/** 화면 밖에서 한 번만 그려 두는 그림. */
export function sprite(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void, scale = 2) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.translate(width / 2, height / 2);
  paint(ctx);
  return canvas;
}
export type Sprite = HTMLCanvasElement;
const glows = new Map<string, Sprite>();
/** 가운데가 밝고 바깥으로 사라지는 빛 한 덩이. */
export function glow(color: Rgb) {
  const key = color.join();
  let found = glows.get(key);
  if (!found) {
    found = sprite(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 32);
      g.addColorStop(0, rgba(color, 0.95));
      g.addColorStop(0.25, rgba(color, 0.5));
      g.addColorStop(0.6, rgba(color, 0.12));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(-32, -32, 64, 64);
    });
    glows.set(key, found);
  }
  return found;
}
/** 빛을 더해 얹는다. */
export function shine(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: Rgb, alpha = 1) {
  if (alpha <= 0 || r <= 0) return;
  const before = ctx.globalAlpha;
  const mode = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = before * Math.min(1, alpha);
  ctx.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = before;
  ctx.globalCompositeOperation = mode;
}
/** 점 목록으로 각진 판을 그린다. 위가 밝은 금속 면에 얇은 빛나는 모서리를 두른다. */
export function plate(ctx: CanvasRenderingContext2D, points: readonly number[], fill: string | CanvasGradient, edge?: string, width = 1.4) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}
/** 좌우로 뒤집은 점 목록. 앞은 +x이다. */
export const mirror = (points: readonly number[]) => points.map((v, i) => (i % 2 ? -v : v));
export function metal(ctx: CanvasRenderingContext2D, r: number, light: string, dark: string) {
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  return g;
}
