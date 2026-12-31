/**
 * 층마다 풀이를 골라 engines/ink/solutions.json에 적고, 조금 흔들어도 풀리는지 잰다.
 *   node scripts/ink-lab/solve.mjs
 * 흔들기는 자리 ±6cm, 크기 ±4%, 기울기 ±2.5도를 한꺼번에 준다. 결과는 results/levels.json에 남긴다.
 */
import { writeFileSync } from "node:fs";
import { DREAMS, LEVELS } from "../../engines/ink/levels.ts";
import { play } from "../../engines/ink/generate.ts";
import { encode } from "../../engines/ink/replay.ts";
import { Sim } from "../../engines/ink/sim.ts";
import { refine } from "../../engines/ink/stroke.ts";
import { createRandom } from "../../engines/random.ts";
import { TRIES } from "./tries.mjs";
const count = (n) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);
const free = (level, strokes) => {
  const probe = new Sim(level);
  return strokes.filter((s) => !s.tick).every((s) => s.points.every((p, i) => !i || probe.free(s.points[i - 1], p)));
};
const TRIALS = 200;
const [solutions, report] = [{}, {}];
let bad = 0;
for (const level of [...LEVELS, ...DREAMS]) {
  const none = play(level, []);
  const list = TRIES[level.id].map(([name, strokes]) => ({ name, strokes, legal: free(level, strokes), sim: play(level, strokes) })).filter((t) => t.sim.status === "won" && t.legal);
  if (!list.length || none.status === "won") {
    console.log(level.id, "실패", none.status, TRIES[level.id].map(([n, s]) => `${n}:${free(level, s) ? "" : "막힌 곳"}`));
    bad++;
    continue;
  }
  list.forEach((t) => {
    const r = createRandom(11);
    let [won, all] = [0, 0];
    for (let i = 0; i < TRIALS; i++) {
      const [dx, dy, k, a] = [(r() - 0.5) * 0.12, (r() - 0.5) * 0.12, 1 + (r() - 0.5) * 0.08, (r() - 0.5) * 0.087];
      const moved = t.strokes.map((s) => {
        const [cx, cy] = s.points.reduce(([x, y], p) => [x + p[0] / s.points.length, y + p[1] / s.points.length], [0, 0]);
        return { ...s, points: refine(s.points.map(([x, y]) => [cx + ((x - cx) * Math.cos(a) - (y - cy) * Math.sin(a)) * k + dx, cy + ((x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)) * k + dy])).line };
      });
      // 화면에서 그을 수 없는 자리는 세지 않는다.
      if (!free(level, moved)) continue;
      all++;
      if (play(level, moved).status === "won") won++;
    }
    t.rate = all ? won / all : 0;
    t.all = all;
  });
  list.sort((a, b) => count(b.sim.stars) - count(a.sim.stars) || b.rate - a.rate);
  solutions[level.id] = list.map((t) => encode(t.strokes));
  const best = list[0];
  const reach = list.reduce((s, t) => s | t.sim.stars, 0);
  report[level.id] = { without: `${none.cause} ${(none.tick / 60).toFixed(1)}`, solutions: list.map((t) => ({ name: t.name, stars: t.sim.stars, ink: +t.sim.cost.toFixed(2), seconds: +(t.sim.tick / 60).toFixed(1), shaken: `${Math.round(t.rate * 100)}% (${t.all})` })) };
  console.log(level.id, level.name, "| 안 그리면", none.cause, (none.tick / 60).toFixed(1), "|", list.map((t) => `${t.name} 별${t.sim.stars.toString(2)} ${t.sim.cost.toFixed(1)}/${level.par} ${Math.round(t.rate * 100)}%`).join(", "), reach === 7 ? "" : `<<< 별 ${reach.toString(2)}`, solutions[level.id][0].length + "자");
  void best;
}
writeFileSync(new URL("../../engines/ink/solutions.json", import.meta.url), JSON.stringify(solutions, null, 1) + "\n");
writeFileSync(new URL("./results/levels.json", import.meta.url), JSON.stringify(report, null, 1) + "\n");
process.exitCode = bad ? 1 : 0;
