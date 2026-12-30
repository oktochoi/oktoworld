/** results/의 원본에서 글의 그림이 쓰는 값만 뽑아 features/articles/evolution/data.ts를 만든다. */
import { readFileSync, writeFileSync } from "node:fs";

const load = (name) => JSON.parse(readFileSync(new URL(`./results/${name}.json`, import.meta.url)));
const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const sd = (v) => Math.sqrt(v.reduce((s, x) => s + (x - mean(v)) ** 2, 0) / (v.length - 1));
const r = (v, d = 2) => Number(v.toFixed(d));
const groups = (name) => Object.entries(Object.groupBy(load(name), (item) => item.name));
const curves = (name, keys = ["best"]) =>
  Object.fromEntries(groups(name).map(([key, rows]) => [key, Object.fromEntries(keys.map((k) => [k, rows[0].result[k].map((_, g) => r(mean(rows.map(({ result }) => result[k][g]))))]))]));
const ends = (name) =>
  Object.fromEntries(
    groups(name).map(([key, rows]) => {
      const best = rows.map(({ result }) => result.best.at(-1));
      return [key, { mean: r(mean(best)), sd: r(sd(best)), low: r(Math.min(...best)), high: r(Math.max(...best)), all: best.map((v) => r(v, 1)), crowd: r(mean(rows.map(({ result }) => result.mean.at(-1)))), diversity: r(mean(rows.map(({ result }) => result.diversity.at(-1)))) }];
    }),
  );
const waves = Object.fromEntries(groups("waves").map(([key, rows]) => [key, rows.map(({ result }) => r(result, 1))]));

const out = {
  BASICS: curves("basics", ["best", "mean", "diversity"]),
  RIVALS: curves("rivals"),
  MUTATION: ends("mutation"),
  MUTATION_CURVES: curves("mutation", ["best", "diversity"]),
  STRENGTH: ends("strength"),
  KINDS: ends("kinds"),
  PRESSURE: ends("pressure"),
  PRESSURE_CURVES: curves("pressure", ["best", "diversity"]),
  WAVES: waves,
};
writeFileSync(
  new URL("../../features/articles/evolution/data.ts", import.meta.url),
  `/** scripts/evolution-lab/emit.mjs가 만든 파일. 손으로 고치지 않는다. 원본은 scripts/evolution-lab/results에 있다. */\n${Object.entries(out)
    .map(([key, value]) => `export const ${key} = ${JSON.stringify(value)};`)
    .join("\n")}\n`,
);
