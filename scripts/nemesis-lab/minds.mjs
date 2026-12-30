// 다섯 가지 적의 머리를 모의 플레이어 일곱 명과 맞붙인다. 체력과 공격력은 모두 같다.
import { writeFileSync, mkdirSync } from "node:fs";
import { World } from "../../engines/nemesis/world.ts";
import { Pilot, PILOTS } from "../../engines/nemesis/pilots.ts";
const seeds = Number(process.argv[2] ?? 40);
const STAGE = Number(process.argv[3] ?? 9);
const styles = ["random", "rules", "linear", "markov", "adaptive"];
const LIMIT = 60; // 초
const out = { seeds, stage: STAGE, limit: LIMIT, rows: [], learning: {} };
const stat = (v) => {
  const n = v.length, mean = v.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1));
  return { mean, sd, ci: (1.96 * sd) / Math.sqrt(n) };
};
for (const { id } of PILOTS.filter((p) => p.id !== "careful")) {
  for (const style of styles) {
    const rate = [], damage = [], guess = [], win = [], dead = [];
    const used = {};
    for (let seed = 0; seed < seeds; seed++) {
      // 적은 쓰러지지 않고 플레이어의 체력은 넉넉히 채워, 60초 내내 같은 조건에서 견준다.
      const world = new World({ seed: 5000 + seed, stage: STAGE, style, fixed: { hp: 1e9 } });
      const pilot = new Pilot(id, seed);
      let fell = 0;
      let taken = 0;
      while (world.tally.time < LIMIT) {
        world.step(pilot.read(world));
        world.events.length = 0;
        const now = world.tally.taken;
        if (!fell && now >= 100) fell = world.tally.time;
        world.player.hp = world.stats.maxHp;
        taken = now;
        for (const c of world.casts) if (!c.seen) { c.seen = true; }
      }
      const t = world.tally;
      rate.push(t.landed / t.casts); damage.push(taken); win.push(fell ? 1 : 0); if (fell) dead.push(fell);
      const b = world.behavior; guess.push(b.right / b.guesses);
      t.byAttack.forEach((r, i) => (used[i] = (used[i] ?? 0) + r.used));
    }
    out.rows.push({ pilot: id, style, rate: stat(rate), damage: stat(damage), win: win.reduce((a, b) => a + b, 0) / seeds, fell: dead.length ? stat(dead) : null, guess: stat(guess), used });
    const r = out.rows.at(-1);
    console.log(id.padEnd(11), style.padEnd(9), "적중", (r.rate.mean * 100).toFixed(1) + "±" + (r.rate.ci * 100).toFixed(1), "피해", r.damage.mean.toFixed(0) + "±" + r.damage.ci.toFixed(0), "100피해까지", r.fell ? r.fell.mean.toFixed(1) : "-", "예측", (r.guess.mean * 100).toFixed(0));
  }
}
mkdirSync(new URL("results/", import.meta.url), { recursive: true });
writeFileSync(new URL("results/minds.json", import.meta.url), JSON.stringify(out));
