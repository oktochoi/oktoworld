import type { Maze } from "@/engines/maze/maze";

const RAYS = 220;
const cos = Float32Array.from({ length: RAYS }, (_, i) => Math.cos((i / RAYS) * Math.PI * 2));
const sin = Float32Array.from({ length: RAYS }, (_, i) => Math.sin((i / RAYS) * Math.PI * 2));

/** (x, y)에서 나간 빛이 벽에 막힐 때까지 닿는 자리. 칸 단위로 x, y를 번갈아 담는다. */
export function shine({ width, height, open }: Maze, x: number, y: number, radius: number, out: Float32Array<ArrayBuffer> = new Float32Array(RAYS * 2)) {
  for (let i = 0; i < RAYS; i++) {
    const dx = cos[i];
    const dy = sin[i];
    let cx = Math.min(width - 1, Math.max(0, Math.floor(x)));
    let cy = Math.min(height - 1, Math.max(0, Math.floor(y)));
    const stepX = dx > 0 ? 1 : -1;
    const stepY = dy > 0 ? 1 : -1;
    const perX = Math.abs(1 / (dx || 1e-9));
    const perY = Math.abs(1 / (dy || 1e-9));
    let nextX = (dx > 0 ? cx + 1 - x : x - cx) * perX;
    let nextY = (dy > 0 ? cy + 1 - y : y - cy) * perY;
    let d = radius;
    for (;;) {
      const across = nextX < nextY;
      const at = across ? nextX : nextY;
      if (at >= radius) break;
      const bit = across ? (dx > 0 ? 2 : 8) : dy > 0 ? 4 : 1;
      if (!(open[cy * width + cx] & bit)) {
        d = at;
        break;
      }
      if (across) {
        cx += stepX;
        nextX += perX;
      } else {
        cy += stepY;
        nextY += perY;
      }
    }
    out[i * 2] = x + dx * d;
    out[i * 2 + 1] = y + dy * d;
  }
  return out;
}
