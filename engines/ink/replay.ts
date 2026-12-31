import { inside, type P } from "./geometry.ts";
import { H, W, type Level } from "./level.ts";
import { INK_IDS, INKS } from "./materials.ts";
import { costOf, GRID, MOST, type Stroke } from "./stroke.ts";

/** 물리 값이나 판을 바꾸면 올린다. 다른 판에서 만든 다시 보기는 받지 않는다. */
export const PHYSICS = 1;
const CODE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const two = (n: number) => CODE[(n >> 6) & 63] + CODE[n & 63];
/** 획을 짧은 글자로 줄인다. 점 하나가 네 글자다. */
export const encode = (strokes: readonly Stroke[]) =>
  strokes.map((s) => CODE[INK_IDS.indexOf(s.ink)] + two(Math.min(4095, s.tick)) + two(s.points.length) + s.points.map(([x, y]) => two(Math.round(x * GRID)) + two(Math.round(y * GRID))).join("")).join("");
/** 남이 만든 글자를 믿지 않고 하나씩 확인하며 읽는다. 조금이라도 이상하면 null이다. */
export function decode(text: string, level: Pick<Level, "inks" | "ink" | "strokes">): Stroke[] | null {
  if (text.length > 6000 || /[^A-Za-z0-9_-]/.test(text)) return null;
  let at = 0;
  const one = () => CODE.indexOf(text[at++] ?? "");
  const pair = () => (one() << 6) | one();
  const out: Stroke[] = [];
  while (at < text.length) {
    if (out.length >= level.strokes) return null;
    const ink = INK_IDS[one()];
    const tick = pair();
    const count = pair();
    if (!ink || !level.inks.includes(ink) || count < 2 || count > MOST || at + count * 4 > text.length) return null;
    const points: P[] = [];
    for (let i = 0; i < count; i++) {
      const p: P = [pair() / GRID, pair() / GRID];
      if (p[0] > W || p[1] > H) return null;
      points.push(p);
    }
    out.push({ ink, tick, points });
  }
  if (!out.length || out.reduce((s, k) => s + costOf(k), 0) > level.ink + 0.05) return null;
  // 땅속에서 시작하는 획은 화면에서는 그릴 수 없다.
  const lands = (level as Level).items?.filter((i) => i.t === "land") ?? [];
  if (out.some((s) => s.points.some((p) => lands.some((l) => inside(p, l.p))))) return null;
  return out;
}
export { INKS };
