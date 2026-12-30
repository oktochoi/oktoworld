import { GENERATORS } from "../../../engines/maze/maze.ts";
import { createRandom } from "../../../engines/random.ts";
import type { MazeRecipe } from "./levels.ts";

/** 생성 규칙이 바뀌면 올린다. 같은 날짜와 같은 판이면 누구에게나 같은 미로다. */
export const DAILY_VERSION = 1;
/** 세계 어디서나 같은 때에 바뀌도록 UTC 날짜를 쓴다. */
export const dateKey = (now: Date) => now.toISOString().slice(0, 10);

/** 글자를 32비트 숫자로 바꾼다(FNV-1a). */
export function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
export function dailyRecipe(date: string): MazeRecipe {
  const seed = hash(`okto-maze-daily/${DAILY_VERSION}/${date}`);
  const random = createRandom(seed);
  return { generator: GENERATORS[random.int(GENERATORS.length)], width: 25, height: 25, braid: 0.15 + 0.3 * random(), terrain: random() < 0.5 ? 0.15 : 0, seed };
}
