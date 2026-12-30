/**
 * 미로 1,000개에서 탐색 방법을 견준다. 화면은 그리지 않는다.
 *   node scripts/maze-lab/thousand.mjs
 * 51×51, 생성법 5 × 미로의 종류 4 × 씨앗 50 = 1,000개. 씨앗이 정해져 있어 시간 말고는 몇 번을 돌려도 같다.
 */
import { writeFileSync } from "node:fs";
import { GENERATORS, analyze, braid, createRandom, generate, heuristic, machine, mazeGraph, scatter, solve, stats, validate } from "./shared.mjs";

const SIZE = 51;
const SEEDS = 50;
const REPEATS = 5;
const KINDS = {
  tree: () => {},
  loops25: (maze, random) => braid(maze, 0.25, random),
  loops75: (maze, random) => braid(maze, 0.75, random),
  terrain: (maze, random) => {
    braid(maze, 0.5, random);
    scatter(maze, 0.4, random);
  },
};
const RUNNERS = [
  ["bfs"], ["dfs"], ["dijkstra"], ["astar"], ["greedy"], ["bidirectional"],
  ["astar", 1.5], ["astar", 2], ["astar", 5],
].map(([id, weight = 1]) => ({ id, weight, name: weight === 1 ? id : `astar_w${weight}` }));
RUNNERS.push({ id: "random", weight: 1, name: "random" });

const out = new URL("./results/", import.meta.url);
const order = createRandom(20261231);
const shuffled = (list) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const k = order.int(i + 1);
    [copy[i], copy[k]] = [copy[k], copy[i]];
  }
  return copy;
};

const mazes = [];
for (const generator of GENERATORS)
  for (const kind of Object.keys(KINDS))
    for (let seed = 1; seed <= SEEDS; seed++) {
      const random = createRandom(seed * 7919 + GENERATORS.indexOf(generator) * 101 + Object.keys(KINDS).indexOf(kind));
      const maze = generate(generator, SIZE, SIZE, random);
      KINDS[kind](maze, random);
      if (validate(maze).problems.length) throw new Error("규칙을 어긴 미로");
      mazes.push({ id: mazes.length + 1, generator, kind, seed, maze, facts: analyze(maze) });
    }

const run = ({ id, weight }, maze, seed) => solve(id, mazeGraph(maze), maze.start, { h: heuristic("manhattan", maze.width, maze.goal), weight, goal: maze.goal, random: createRandom(seed) });
// 엔진이 코드를 데울 때까지 기록하지 않고 돌린다.
for (const { maze } of mazes.slice(0, 200)) for (const runner of RUNNERS) if (runner.id !== "random") run(runner, maze, 1);

const rows = [];
for (const entry of shuffled(mazes)) {
  const { maze, id } = entry;
  const best = run({ id: "dijkstra", weight: 1 }, maze, id).cost;
  for (const runner of shuffled(RUNNERS)) {
    const times = [];
    let found;
    for (let i = 0; i < (runner.id === "random" ? 1 : REPEATS); i++) {
      const graph = mazeGraph(maze);
      const h = heuristic("manhattan", maze.width, maze.goal);
      const random = createRandom(id);
      const began = performance.now();
      found = solve(runner.id, graph, maze.start, { h, weight: runner.weight, goal: maze.goal, random });
      times.push(performance.now() - began);
    }
    times.sort((a, b) => a - b);
    const reached = found.path.length > 0;
    rows.push({ maze: id, generator: entry.generator, kind: entry.kind, algorithm: runner.name, visited: found.visited, steps: found.steps, maxFrontier: found.maxFrontier, moves: reached ? found.path.length - 1 : "", cost: reached ? found.cost : "", ratio: reached ? Number((found.cost / best).toFixed(6)) : "", ms: Number(times[times.length >> 1].toFixed(5)) });
  }
}
rows.sort((a, b) => a.maze - b.maze || a.algorithm.localeCompare(b.algorithm));

const csv = (list) => [Object.keys(list[0]).join(","), ...list.map((row) => Object.values(row).join(","))].join("\n") + "\n";
writeFileSync(new URL("thousand-mazes.csv", out), csv(mazes.map(({ id, generator, kind, seed, facts }) => ({ maze: id, generator, kind, seed, ...facts, straight: facts.straight.toFixed(4), choices: facts.choices.toFixed(4) }))));
writeFileSync(new URL("thousand-runs.csv", out), csv(rows));

const summary = { ...machine(), size: SIZE, mazes: mazes.length, repeats: REPEATS, byKind: {}, byGenerator: {}, all: {} };
const digest = (list) => {
  const reached = list.filter((row) => row.cost !== "");
  return { visited: stats(list.map((row) => row.visited)), maxFrontier: stats(list.map((row) => row.maxFrontier)), ms: stats(list.map((row) => row.ms)), ratio: reached.length ? stats(reached.map((row) => row.ratio)) : null, optimal: reached.filter((row) => row.ratio < 1.0000001).length, reached: reached.length, n: list.length };
};
for (const { name } of RUNNERS) {
  const mine = rows.filter((row) => row.algorithm === name);
  summary.all[name] = digest(mine);
  for (const kind of Object.keys(KINDS)) (summary.byKind[kind] ??= {})[name] = digest(mine.filter((row) => row.kind === kind));
  for (const generator of GENERATORS) (summary.byGenerator[generator] ??= {})[name] = digest(mine.filter((row) => row.generator === generator));
}
// 같은 미로에서 누가 더 적게 봤는가.
const by = new Map(rows.map((row) => [`${row.maze} ${row.algorithm}`, row]));
const duel = (a, b, key) => mazes.reduce((sum, { id }) => { const x = by.get(`${id} ${a}`)[key], y = by.get(`${id} ${b}`)[key]; return [sum[0] + (x < y), sum[1] + (x === y), sum[2] + (x > y)]; }, [0, 0, 0]);
summary.paired = { "astar<bfs visited": duel("astar", "bfs", "visited"), "astar<bfs ms": duel("astar", "bfs", "ms"), "astar<dijkstra ms": duel("astar", "dijkstra", "ms"), "greedy<dfs visited": duel("greedy", "dfs", "visited"), "bidirectional<bfs visited": duel("bidirectional", "bfs", "visited"), "bidirectional<bfs ms": duel("bidirectional", "bfs", "ms") };
writeFileSync(new URL("thousand.json", out), JSON.stringify(summary, null, 1) + "\n");
for (const [kind, list] of Object.entries(summary.byKind)) {
  console.log(`\n${kind}`);
  for (const [name, d] of Object.entries(list)) console.log(name.padEnd(14), "본 칸", d.visited.mean.toFixed(0).padStart(6), "±", d.visited.sd.toFixed(0).padStart(4), "대기", d.maxFrontier.mean.toFixed(0).padStart(4), "ms", d.ms.median.toFixed(3), "비율", d.ratio?.mean.toFixed(3), "최대", d.ratio?.max.toFixed(2), "최적", d.optimal, "/", d.reached);
}
console.log(summary.paired);
