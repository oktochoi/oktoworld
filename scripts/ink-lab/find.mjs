/** 곧은 막대를 여러 자리와 각도로 넣어 풀리는 곳을 찾는다. node find.mjs 층 잉크 x0 x1 y0 y1 길이 각0 각1 [개수] */
import { levelOf } from "../../engines/ink/levels.ts";
import { Sim } from "../../engines/ink/sim.ts";
import { createRandom } from "../../engines/random.ts";
import { run } from "./try.mjs";
const [id, ink, ...n] = process.argv.slice(2);
const [x0, x1, y0, y1, l, a0, a1, count = 400] = n.map(Number);
const level = levelOf(id);
const r = createRandom(5);
const probe = new Sim(level);
let ok = 0, all = 0;
for (let i = 0; i < count; i++) {
  const [x, y, a] = [x0 + (x1 - x0) * r(), y0 + (y1 - y0) * r(), ((a0 + (a1 - a0) * r()) * Math.PI) / 180];
  const [c, s] = [(Math.cos(a) * l) / 2, (Math.sin(a) * l) / 2];
  const floor = process.env.FLOOR ? +process.env.FLOOR : 0;
  // FLOOR가 있으면 두 끝에서 바닥까지 다리를 내려 비탈을 만든다.
  const points = floor ? [[x - c, floor], [x - c, y - s], [x + c, y + s], [x + c, floor]].filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.05) : [[x - c, y - s], [x + c, y + s]];
  if (points.some((p, i) => i && !probe.free(points[i - 1], p))) continue;
  all++;
  const sim = run(level, [{ ink, points, tick: 0 }]);
  if (sim.status === "won") { ok++; if (ok <= 12) console.log(points.flat().slice(0, 8).map((v) => v.toFixed(2)).join(","), "별", sim.stars.toString(2), (sim.tick / 60).toFixed(1), sim.cost.toFixed(2)); }
}
console.log(id, ink, `${ok}/${all}`);
