/** One Euro의 두 값을 훑는다. node scripts/laser-lab/tune.mjs */
import { readFileSync } from "node:fs";
import { OneEuro } from "../../engines/laser/filters.ts";
const data = JSON.parse(readFileSync(new URL("./results/joints.json", import.meta.url)));
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const unit = mean(data.moved[0].slice(0, 100).map((f) => Math.hypot((f[3][0] - f[4][0]) * 640, (f[3][1] - f[4][1]) * 480)));
const rows = [];
for (const min of [0.8, 1.6, 3]) for (const beta of [0, 1.1, 3, 6, 12, 25]) for (const slow of [1, 4]) {
  const [jit, err] = [[], []];
  for (const noise of [8, 20]) for (const j of [0, 3, 4]) {
    const raw = data.moved[noise].map((f) => (f[j][0] * 640) / unit);
    const rest = mean(raw.slice(20, 120));
    const f = new OneEuro(min, beta, slow);
    const got = raw.map((v, i) => f.push(v - rest, 1 + i / 30));
    const calm = got.slice(30, 118);
    jit.push(mean(calm.slice(1).map((v, i) => Math.abs(v - calm[i]))) * 100);
    err.push(Math.sqrt(mean(got.slice(120).map((v, i) => (v - data.path[120 + i] / unit) ** 2))) * 100);
  }
  rows.push({ min, beta, slow, 떨림: +mean(jit).toFixed(3), 오차: +mean(err).toFixed(2) });
}
console.table(rows);
