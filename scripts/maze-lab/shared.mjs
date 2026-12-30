import { cpus } from "node:os";
export { braid, generate, scatter } from "../../engines/maze/generate.ts";
export { GENERATORS } from "../../engines/maze/maze.ts";
export { analyze, validate } from "../../engines/maze/analyze.ts";
export { createSearch, heuristic, mazeGraph, solve } from "../../engines/maze/search.ts";
export { createRandom } from "../../engines/random.ts";

export const machine = () => ({ node: process.version, cpu: cpus()[0].model, date: new Date().toISOString().slice(0, 10) });
export const quantile = (sorted, q) => {
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  return sorted[low] + (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (at - low);
};
/** 평균, 표준편차(n-1), 가운데 값과 5·95% 지점. ci는 평균의 95% 신뢰구간 반폭(정규 근사)이다. */
export function stats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((sum, value) => sum + value, 0) / n;
  const sd = Math.sqrt(sorted.reduce((sum, value) => sum + (value - mean) ** 2, 0) / Math.max(1, n - 1));
  return Object.fromEntries(Object.entries({ n, mean, sd, ci: (1.96 * sd) / Math.sqrt(n), min: sorted[0], p5: quantile(sorted, 0.05), median: quantile(sorted, 0.5), p95: quantile(sorted, 0.95), max: sorted[n - 1] }).map(([key, value]) => [key, Number(value.toPrecision(6))]));
}
