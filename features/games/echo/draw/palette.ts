export const C = { back: "#101326", floor: "#191E38", grid: "#262D4A", player: "#D9FF72", gem: "#FFE667", text: "#FFFFFF", danger: "#FF5577" };
export type Rgb = readonly [number, number, number];
export const PLAYER: Rgb = [217, 255, 114];
const ECHOES: readonly Rgb[] = [[255, 85, 119], [172, 128, 255], [73, 223, 255], [255, 156, 82]];
export const echoColor = (id: number) => ECHOES[(id - 1) % ECHOES.length];
export const rgba = ([r, g, b]: Rgb, a = 1) => `rgba(${r},${g},${b},${a})`;
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
export const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", sans-serif';
