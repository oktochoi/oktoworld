export const C = {
  back: "#070B14",
  red: "#FF2548",
  blue: "#36D8FF",
  warn: "#FFB020",
  safe: "#7CFFB2",
  me: "#D9FF72",
  special: "#B271FF",
  ink: "#0A101C",
  white: "#F4F8FF",
} as const;
export type Ctx = CanvasRenderingContext2D;
/** #RRGGBB에 투명도를 붙인다. */
export const fade = (color: string, alpha: number) => color + Math.round(Math.max(0, Math.min(1, alpha)) * 255).toString(16).padStart(2, "0");
/** 몸의 좌표(어깨너비 1)를 화면의 점으로. */
export interface View {
  k: number;
  x: number;
  y: number;
  w: number;
  h: number;
}
export function viewFor(w: number, h: number, stand: boolean): View {
  const [wide, top, bottom] = stand ? [4.5, -2.5, 3.75] : [3.7, -2.5, 1.12];
  const k = Math.min(w / wide, h / (bottom - top));
  // 세로로 긴 화면에서는 남는 자리를 위아래로 나눈다.
  const spare = h - k * (bottom - top);
  return { k, x: w / 2, y: spare * 0.55 - top * k, w, h };
}
