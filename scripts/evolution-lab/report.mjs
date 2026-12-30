/** results/의 원본을 표로 요약한다. node scripts/evolution-lab/report.mjs [이름 …] */
import { readFileSync } from "node:fs";

const load = (name) => JSON.parse(readFileSync(new URL(`./results/${name}.json`, import.meta.url)));
const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const sd = (v) => Math.sqrt(v.reduce((s, x) => s + (x - mean(v)) ** 2, 0) / (v.length - 1));
const median = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];
const group = (rows) => Object.entries(Object.groupBy(rows, ({ name }) => name));
const f = (v, d = 2) => v.toFixed(d);
const at = (rows, key, g) => rows.map(({ result }) => result[key][g - 1]);

const curve = (name) => {
  console.log(`\n## ${name}: 역대 최고(m)의 평균 ± 표준편차`);
  for (const [key, rows] of group(load(name))) {
    const last = rows[0].result.best.length;
    const best = at(rows, "best", last);
    const line = [1, 5, 10, 20, 30, last].map((g) => f(mean(at(rows, "best", g)), 1)).join(" ");
    const extra = rows[0].result.mean ? ` | 무리 평균 ${f(mean(at(rows, "mean", last)), 1)} | 다양성 ${f(mean(at(rows, "diversity", last)))}` : "";
    console.log(`${key.padEnd(14)} 1·5·10·20·30·${last}세대 ${line} | 끝 ${f(mean(best))} ± ${f(sd(best))} (${f(Math.min(...best), 1)}~${f(Math.max(...best), 1)})${extra}`);
  }
};
const shows = {
  grid() {
    console.log("\n## grid: 최단 경로를 찾을 때까지 걸은 걸음");
    for (const [key, rows] of group(load("grid"))) {
      const done = rows.filter(({ result }) => result).map(({ result }) => result.steps);
      console.log(key.padEnd(10), `${done.length}/${rows.length} 풀었다`, done.length ? `중앙값 ${median(done)} (${Math.min(...done)}~${Math.max(...done)})` : "");
    }
  },
  still: () => shows.weights("still"),
  weights(name = "weights") {
    console.log(`\n## ${name}: 1등의 거리, 에너지, 흔들림`);
    for (const [key, rows] of group(load(name))) {
      const c = rows.map(({ result }) => result.champion);
      console.log(key.padEnd(10), ["distance", "energy", "bounce"].map((k) => `${k} ${f(mean(c.map((x) => x[k])), 1)} ± ${f(sd(c.map((x) => x[k])), 1)}`).join(" | "), `| J/m ${f(mean(c.map((x) => x.energy / Math.max(0.1, x.distance))), 0)}`);
    }
  },
  goals() {
    console.log("\n## goals: 무엇을 상으로 주었나 → 1등의 모습");
    for (const [key, rows] of group(load("goals"))) console.log(key.padEnd(10), Object.keys(rows[0].result).map((k) => `${k} ${f(mean(rows.map(({ result }) => result[k])))} (${f(Math.min(...rows.map(({ result }) => result[k])), 1)}~${f(Math.max(...rows.map(({ result }) => result[k])), 1)})`).join(" | "));
  },
  loopholes() {
    console.log("\n## loopholes");
    for (const [key, rows] of group(load("loopholes")))
      for (const { seed, result: r } of rows) console.log(key.padEnd(11), seed, `기록 ${r.record} 평균 ${r.mean} | h/2 ${r.half.distance} h/4 ${r.quarter.distance} | 공중 ${r.same.air} | 0.1% 흔들면 중앙값 ${median(r.nudged)} (${Math.min(...r.nudged)}~${Math.max(...r.nudged)})`);
  },
  waves() {
    console.log("\n## waves");
    for (const [key, rows] of group(load("waves"))) console.log(key, rows.filter((_, i) => i % 2 === 0).map(({ shift, result }) => `${shift}:${result}`).join(" "));
  },
  timestep() {
    console.log("\n## timestep: 간격별 거리 / 뼈 오차");
    for (const { name, seed, result } of load("timestep")) console.log(name.padEnd(12), seed, result.map((r) => `${r.hz} ${r.broken ? "깨짐" : r.distance}/${(r.strain * 100).toFixed(1)}%`).join(" | "));
  },
};
for (const name of process.argv.slice(2)) (shows[name] ?? (() => curve(name)))();
