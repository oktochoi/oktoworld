// 풀이의 말(routes.ts)을 한 걸음씩의 입력으로 바꿔 solutions.json에 적는다. 지도나 규칙을 고친 뒤 다시 돌린다.
//   node scripts/heist-solutions.mjs
import { writeFileSync } from "node:fs";
import { EXTRA, LEVELS } from "../engines/heist/levels.ts";
import { Pilot } from "../engines/heist/pilot.ts";
import { ROUTES } from "../engines/heist/routes.ts";
import { print, Sim } from "../engines/heist/sim.ts";

const out = {};
for (const level of [...LEVELS, EXTRA]) {
  const sim = new Sim(level);
  const runs = new Pilot(sim).run(ROUTES[level.id]);
  if (sim.status !== 2) throw new Error(`${level.id}층을 끝내지 못했어요`);
  out[level.id] = { ticks: sim.tick, real: sim.ledger.real, print: print(sim.s), runs: runs.flat() };
  console.log(level.id, `${(sim.tick / 60).toFixed(1)}초`, `되감기 ${sim.ledger.rewinds}`, `입력 ${runs.length}토막`);
}
writeFileSync(new URL("../engines/heist/solutions.json", import.meta.url), `{\n${Object.entries(out).map(([k, v]) => `  "${k}": ${JSON.stringify(v)}`).join(",\n")}\n}\n`);
