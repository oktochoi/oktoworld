/**
 * 글에 쓴 나머지 실험. 이름을 주면 그것만 돌린다.
 *   node scripts/maze-lab/experiments.mjs [scale|ends|heuristics|ties|weights|makers|uniform|terrain|states|queue]
 */
import { writeFileSync } from "node:fs";
import { furnish, worldGraph, worldHeuristic } from "../../engines/maze/world.ts";
import { GENERATORS, analyze, braid, createRandom, generate, heuristic, machine, mazeGraph, scatter, solve, stats } from "./shared.mjs";

const save = (name, data) => writeFileSync(new URL(`./results/${name}.json`, import.meta.url), JSON.stringify({ ...machine(), ...data }, null, 1) + "\n");
const make = (generator, size, seed, ratio = 0, terrain = 0) => {
  const random = createRandom(seed);
  const maze = generate(generator, size, size, random);
  if (ratio) braid(maze, ratio, random);
  if (terrain) scatter(maze, terrain, random);
  return maze;
};
const run = (id, maze, options = {}) => solve(id, mazeGraph(maze), maze.start, { h: heuristic(options.h ?? "manhattan", maze.width, maze.goal), goal: maze.goal, weight: options.weight ?? 1, random: createRandom(1) });
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const median = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];
const round = (value, digits = 4) => Number(value.toFixed(digits));

const experiments = {
  /** 크기 15부터 501까지. 한 변의 칸 수이고, 벽까지 칸으로 그리면 배열은 (2n+1)²이다. */
  scale() {
    const result = [];
    for (const size of [15, 31, 51, 101, 201, 501]) {
      const count = size >= 501 ? 6 : size >= 201 ? 12 : 30;
      const mazes = [];
      const making = [];
      for (let i = 0; i < count; i++) {
        const t = performance.now();
        mazes.push(make(GENERATORS[i % 4], size, i + 1, 0.5));
        making.push(performance.now() - t);
      }
      const row = { size, cells: size * size, drawn: (2 * size + 1) ** 2, mazes: count, make: round(median(making)), algorithms: {} };
      for (const id of ["bfs", "dfs", "dijkstra", "astar", "greedy", "bidirectional"]) {
        for (let i = 0; i < Math.min(100, 4e5 / (size * size)); i++) run(id, mazes[i % count]);
        const ms = [];
        const visited = [];
        for (const maze of mazes) {
          const times = [];
          let found;
          for (let i = 0; i < 5; i++) {
            const t = performance.now();
            found = run(id, maze);
            times.push(performance.now() - t);
          }
          ms.push(median(times));
          visited.push(found.visited);
        }
        row.algorithms[id] = { ms: round(median(ms)), perCell: round((median(ms) * 1e6) / mean(visited), 1), visited: round(mean(visited), 0) };
      }
      result.push(row);
      console.log(size, row.make, Object.entries(row.algorithms).map(([id, { ms, perCell }]) => `${id} ${ms}ms ${perCell}ns`).join(" | "));
    }
    save("scale", { result });
  },
  /** 출발과 도착을 아무 데나 두면 순위가 바뀌는가. */
  ends() {
    const result = {};
    for (const [kind, ratio] of [["tree", 0], ["loops", 0.5]]) {
      const rows = {};
      for (let seed = 1; seed <= 400; seed++) {
        const maze = make(GENERATORS[seed % 5], 51, seed, ratio);
        const random = createRandom(seed + 9000);
        maze.start = random.int(2601);
        do maze.goal = random.int(2601);
        while (maze.goal === maze.start);
        for (const id of ["bfs", "dfs", "astar", "greedy", "bidirectional"]) (rows[id] ??= []).push(run(id, maze).visited);
      }
      result[kind] = Object.fromEntries(Object.entries(rows).map(([id, values]) => [id, stats(values)]));
      console.log(kind, Object.entries(result[kind]).map(([id, { mean: m }]) => `${id} ${m.toFixed(0)}`).join(" | "));
    }
    save("ends", { result });
  },
  /** 어림의 좋고 나쁨이 살펴본 칸을 얼마나 줄이는가. */
  heuristics() {
    const result = {};
    for (const [kind, ratio] of [["tree", 0], ["loops", 0.5], ["open", -1]]) {
      const rows = {};
      for (let seed = 1; seed <= 200; seed++) {
        const maze = make(GENERATORS[seed % 5], 51, seed, Math.max(0, ratio));
        if (ratio < 0) {
          // 벽의 80%를 없앤 들판.
          const random = createRandom(seed);
          for (let cell = 0; cell < 2601; cell++) {
            if (cell % 51 < 50 && random() < 0.8) (maze.open[cell] |= 2), (maze.open[cell + 1] |= 8);
            if (cell < 2550 && random() < 0.8) (maze.open[cell] |= 4), (maze.open[cell + 51] |= 1);
          }
        }
        for (const h of ["zero", "euclidean", "octile", "manhattan"]) (rows[h] ??= []).push(run("astar", maze, { h }).visited);
        // 완벽한 어림: 도착점에서 거꾸로 잰 진짜 거리.
        const back = solve("bfs", { ...mazeGraph(maze), isGoal: () => false }, maze.goal).g;
        (rows.perfect ??= []).push(solve("astar", mazeGraph(maze), maze.start, { h: (cell) => back[cell] }).visited);
        (rows.path ??= []).push(back[maze.start] + 1);
      }
      result[kind] = Object.fromEntries(Object.entries(rows).map(([id, values]) => [id, stats(values)]));
      console.log(kind, Object.entries(result[kind]).map(([id, { mean: m }]) => `${id} ${m.toFixed(0)}`).join(" | "));
    }
    save("heuristics", { result });
  },
  /** f가 같을 때 누구를 먼저 꺼내는가. 벽이 없는 들판이 가장 심하다. */
  ties() {
    const result = [];
    for (const size of [21, 51, 101]) {
      const maze = make("prim", size, 1);
      for (let cell = 0; cell < size * size; cell++) maze.open[cell] = (cell >= size ? 1 : 0) | (cell % size < size - 1 ? 2 : 0) | (cell < size * (size - 1) ? 4 : 0) | (cell % size ? 8 : 0);
      const h = heuristic("manhattan", size, maze.goal);
      const near = solve("astar", mazeGraph(maze), 0, { h }).visited;
      // h를 아주 조금 줄이면 f가 같은 칸 가운데 출발점에 가까운 쪽이 먼저 나온다.
      const far = solve("astar", mazeGraph(maze), 0, { h: (cell) => h(cell) * (1 - 1e-6) }).visited;
      result.push({ size, near, far });
      console.log(size, near, far);
    }
    save("ties", { result });
  },
  /** 가중치를 올리면 얼마나 빨라지고 얼마나 비싸지는가. */
  weights() {
    const result = [];
    const mazes = Array.from({ length: 300 }, (_, i) => make(GENERATORS[i % 5], 51, i + 1, 0.5));
    const best = mazes.map((maze) => run("dijkstra", maze));
    for (const weight of [0, 0.5, 1, 1.25, 1.5, 2, 3, 5, 10]) {
      const found = mazes.map((maze) => run("astar", maze, { weight }));
      const ratios = found.map((item, i) => item.cost / best[i].cost);
      result.push({ weight, visited: round(mean(found.map((item) => item.visited)), 0), ratio: round(mean(ratios)), worst: round(Math.max(...ratios)), optimal: ratios.filter((ratio) => ratio < 1.0000001).length, n: mazes.length });
      console.log(result.at(-1));
      if (Math.max(...ratios) > Math.max(1, weight) + 1e-9) throw new Error("가중치의 한계를 넘었다");
    }
    save("weights", { result });
  },
  /** 생성법마다의 생김새. */
  makers() {
    const result = {};
    for (const generator of GENERATORS) {
      const facts = [];
      const times = [];
      for (let seed = 1; seed <= 300; seed++) {
        const t = performance.now();
        const maze = make(generator, 31, seed);
        times.push(performance.now() - t);
        facts.push(analyze(maze));
      }
      result[generator] = { ms: round(median(times)), ...Object.fromEntries(["deadEnds", "junctions", "straight", "shortest", "decisions"].map((key) => [key, stats(facts.map((fact) => fact[key]))])) };
      const r = result[generator];
      console.log(generator.padEnd(12), "막다른", ((r.deadEnds.mean / 961) * 100).toFixed(1) + "%", "갈림", r.junctions.mean.toFixed(0), "곧음", (r.straight.mean * 100).toFixed(1) + "%", "최단", r.shortest.mean.toFixed(0), "±", r.shortest.sd.toFixed(0), "갈림길", r.decisions.mean.toFixed(1), r.ms + "ms");
    }
    save("makers", { size: 31, mazes: 300, result });
  },
  /** 3×3의 완전미로는 모두 192가지다. 고르게 나오는가. */
  uniform() {
    const result = {};
    const TRIALS = 192_000;
    for (const generator of GENERATORS) {
      const seen = new Map();
      const random = createRandom(777);
      for (let i = 0; i < TRIALS; i++) {
        const key = generate(generator, 3, 3, random).open.join();
        seen.set(key, (seen.get(key) ?? 0) + 1);
      }
      const counts = [...seen.values()];
      const chi = counts.reduce((sum, value) => sum + (value - TRIALS / 192) ** 2 / (TRIALS / 192), 0) + (192 - seen.size) * (TRIALS / 192);
      // 자유도 191의 카이제곱을 정규분포로 바꾸어 읽는 값(윌슨-힐퍼티).
      const z = (Math.cbrt(chi / 191) - (1 - 2 / (9 * 191))) / Math.sqrt(2 / (9 * 191));
      result[generator] = { shapes: seen.size, chi: round(chi, 1), z: round(z, 2), least: Math.min(...counts), most: Math.max(...counts) };
      console.log(generator, result[generator]);
    }
    save("uniform", { trials: TRIALS, trees: 192, result });
  },
  /** 땅이 거칠수록 칸 수만 세는 BFS는 얼마나 손해를 보는가. */
  terrain() {
    const result = [];
    for (const amount of [0, 0.1, 0.2, 0.4, 0.6, 0.8]) {
      const ratios = [];
      const longer = [];
      const greedy = [];
      let rough = 0;
      for (let seed = 1; seed <= 300; seed++) {
        const maze = make(GENERATORS[seed % 5], 31, seed, 0.6, amount);
        rough += maze.cost.filter((cost) => cost > 1).length / 961 / 300;
        const best = run("dijkstra", maze);
        const short = run("bfs", maze);
        ratios.push(short.cost / best.cost);
        longer.push(best.path.length / short.path.length);
        greedy.push(run("greedy", maze).cost / best.cost);
      }
      result.push({ amount, covered: round(rough), bfs: stats(ratios), wrong: ratios.filter((ratio) => ratio > 1.0000001).length, longer: round(mean(longer)), greedy: round(mean(greedy)), n: 300 });
      const r = result.at(-1);
      console.log(amount, r.covered, "BFS", r.bfs.mean, "최대", r.bfs.max, "틀림", r.wrong, "돌아감", r.longer, "greedy", r.greedy);
    }
    save("terrain", { size: 31, result });
  },
  /** 장치가 늘면 노드가 얼마나 늘고, 상태를 빼먹으면 무엇이 틀리는가. */
  states() {
    const result = {};
    for (const kinds of [[], ["key"], ["gate"], ["key", "gate"], ["portal"], ["ice"], ["oneway"]]) {
      const nodes = [], visited = [], cost = [], naive = [];
      let missed = 0, wrong = 0, sum = 0;
      for (let seed = 1; seed <= 200; seed++) {
        const random = createRandom(seed);
        const maze = generate(GENERATORS[seed % 5], 21, 21, random);
        braid(maze, 0.4, random);
        const world = furnish(maze, kinds, random);
        const graph = worldGraph(world);
        const best = solve("dijkstra", graph, world.start);
        nodes.push(graph.size);
        visited.push(best.visited);
        cost.push(best.cost);
        // 장치를 모르는 척 칸만 보고 찾은 길의 길이.
        naive.push(solve("dijkstra", mazeGraph(world), world.start).cost);
        if (naive.at(-1) !== best.cost) missed++;
        const plain = heuristic("manhattan", 21, world.goal);
        const found = solve("astar", graph, world.start, { h: (node) => plain(node % 441) });
        if (found.cost > best.cost) (wrong++, (sum += found.cost / best.cost));
        if (solve("astar", graph, world.start, { h: worldHeuristic(world) }).cost !== best.cost) throw new Error("어림이 틀렸다");
      }
      const name = kinds.join("+") || "none";
      result[name] = { nodes: round(mean(nodes), 0), visited: round(mean(visited), 0), cost: round(mean(cost), 1), naive: round(mean(naive), 1), differs: missed, naiveHeuristicWrong: wrong, naiveHeuristicRatio: wrong ? round(sum / wrong) : 1, n: 200 };
      console.log(name.padEnd(9), JSON.stringify(result[name]));
    }
    save("states", { size: 21, result });
  },
  /** 배열의 shift()로 만든 큐와 머리 번호만 옮기는 큐. */
  queue() {
    const result = [];
    for (const n of [1000, 10_000, 40_000, 100_000, 200_000]) {
      const time = (work) => median(Array.from({ length: 7 }, () => { const t = performance.now(); work(); return performance.now() - t; }));
      const shift = time(() => { const q = Array.from({ length: n }, (_, i) => i); let s = 0; while (q.length) s += q.shift(); return s; });
      const head = time(() => { const q = Array.from({ length: n }, (_, i) => i); let s = 0; for (let i = 0; i < q.length; i++) s += q[i]; return s; });
      result.push({ n, shift: round(shift), head: round(head) });
      console.log(result.at(-1));
    }
    save("queue", { result });
  },
};
const names = process.argv.slice(2);
for (const name of names.length ? names : Object.keys(experiments)) {
  console.log(`\n== ${name}`);
  experiments[name]();
}
