// 신중한 모의 플레이어가 끝없이 싸울 때 스테이지마다 걸리는 시간과 받은 피해를 잰다.
import { World } from "../../engines/nemesis/world.ts";
import { Pilot } from "../../engines/nemesis/pilots.ts";
import { createRandom } from "../../engines/random.ts";
const runs = Number(process.argv[2] ?? 20);
const id = process.argv[3] ?? "careful";
const start = Number(process.argv[4] ?? 1);
const stages = new Map();
const ends = [];
const causes = {};
for (let run = 0; run < runs; run++) {
  const world = new World({ seed: 1000 + run, stage: start });
  const pilot = new Pilot(id, run);
  const pick = createRandom(run + 77);
  for (let s = 1; s < start; s++) world.take(world.offers()[pick.int(3)]);
  world.player.hp = world.stats.maxHp;
  let before = 0;
  let guard = 0;
  while (guard++ < 60 * 1800) {
    world.step(pilot.read(world));
    world.events.length = 0;
    if (world.status === "won") {
      const row = stages.get(world.stage) ?? { n: 0, time: 0, taken: 0, hp: 0, long: 0 };
      row.n++; row.time += world.clock; row.long = Math.max(row.long, world.clock); row.taken += world.tally.taken - before; row.hp += world.player.hp / world.stats.maxHp;
      before = world.tally.taken;
      stages.set(world.stage, row);
      if (world.stage >= 45) break;
      const list = world.offers();
      world.take(list[pick.int(list.length)]);
      world.advance();
    } else if (world.status === "dead") { causes[world.lastCause] = (causes[world.lastCause] ?? 0) + 1; break; }
  }
  ends.push(world.stage);
}
ends.sort((a, b) => a - b);
console.log("도달", ends.join(" "));
console.log("원인", JSON.stringify(causes));
for (const [s, r] of stages) console.log(String(s).padStart(3), "n", r.n, "평균", (r.time / r.n).toFixed(1), "최장", r.long.toFixed(0), "피해", (r.taken / r.n).toFixed(0), "남은 체력", ((r.hp / r.n) * 100).toFixed(0) + "%");
