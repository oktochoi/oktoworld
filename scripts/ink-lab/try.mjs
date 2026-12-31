/** 층마다 획을 넣어 본다. node scripts/ink-lab/try.mjs [층] */
import { DREAMS, LEVELS } from "../../engines/ink/levels.ts";
import { Sim } from "../../engines/ink/sim.ts";
import { TRIES } from "./tries.mjs";
const only = process.argv[2];
export function run(level, strokes, limit = 25 * 60) {
  const sim = new Sim(level, strokes.filter((s) => !s.tick));
  const later = strokes.filter((s) => s.tick);
  while (sim.status === "run" && sim.tick < limit) {
    for (const s of later) if (s.tick === sim.tick) sim.draw(s);
    sim.step();
  }
  return sim;
}
if (process.argv[1].endsWith("try.mjs"))
  for (const level of [...LEVELS, ...DREAMS]) {
    if (only && level.id !== only) continue;
    for (const [name, strokes] of [["(아무것도)", []], ...(TRIES[level.id] ?? [])]) {
      const s = run(level, strokes);
      const o = s.octos[0].thing.body.getPosition();
      console.log(level.id, name.padEnd(12), s.status, s.cause ?? "", `${(s.tick / 60).toFixed(1)}초`, `잉크 ${s.cost.toFixed(2)}/${level.par}/${level.ink}`, `별 ${s.stars.toString(2)}`, `문덕 ${o.x.toFixed(2)},${o.y.toFixed(2)} 움직임 ${s.stats.moved.toFixed(2)}`, JSON.stringify(s.stats).slice(0, 120));
    }
  }
