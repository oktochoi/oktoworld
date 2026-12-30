import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { analyze, validate } from "../engines/maze/analyze.ts";
import { Explorer, createEyes } from "../engines/maze/explorer.ts";
import { UnionFind, braid, generate, generateSteps, scatter } from "../engines/maze/generate.ts";
import { Heap } from "../engines/maze/heap.ts";
import { DIRECTIONS, GENERATORS, carve, createMaze, neighbor } from "../engines/maze/maze.ts";
import { ALGORITHMS, createSearch, guaranteesOptimal, heuristic, mazeGraph, searchMaze } from "../engines/maze/search.ts";
import { createRandom } from "../engines/random.ts";

const make = (id, w, h, seed, { loops = 0, mud = 0 } = {}) => {
  const random = createRandom(seed);
  const maze = generate(id, w, h, random);
  if (loops) braid(maze, loops, random);
  if (mud) scatter(maze, mud, random);
  return maze;
};
const run = (id, maze, options) => {
  const search = searchMaze(id, maze, { random: createRandom(9), ...options });
  while (search.step());
  return search;
};
/** 길이 벽을 뚫지 않고 이어지는지 확인하고 비용을 다시 센다. */
const walk = (maze, path) => {
  assert.equal(path[0], maze.start);
  assert.equal(path[path.length - 1], maze.goal);
  let cost = 0;
  for (let i = 1; i < path.length; i++) {
    const direction = DIRECTIONS.find((d) => neighbor(maze, path[i - 1], d) === path[i]);
    assert.ok(direction && maze.open[path[i - 1]] & direction, "벽을 뚫었다");
    cost += maze.cost[path[i]];
  }
  return cost;
};
/** 모든 간선을 n번 훑는 Bellman-Ford. 느리지만 힙도 줄도 쓰지 않아 다른 구현을 검사하기 좋다. */
const truth = (maze) => {
  const best = new Float64Array(maze.open.length).fill(Infinity);
  best[maze.start] = 0;
  for (let changed = true; changed; ) {
    changed = false;
    for (let cell = 0; cell < best.length; cell++)
      for (const d of DIRECTIONS) {
        if (!(maze.open[cell] & d)) continue;
        const other = neighbor(maze, cell, d);
        if (best[cell] + maze.cost[other] < best[other]) {
          best[other] = best[cell] + maze.cost[other];
          changed = true;
        }
      }
  }
  return best[maze.goal];
};

describe("미로 만들기", () => {
  for (const id of GENERATORS) {
    test(`${id}: 모든 칸이 이어지고 고리가 없는 완전미로다`, () => {
      for (const [w, h] of [[2, 2], [7, 4], [15, 15], [31, 20]])
        for (let seed = 1; seed <= 12; seed++) {
          const maze = make(id, w, h, seed);
          const { problems, isolated } = validate(maze);
          assert.deepEqual(problems, []);
          assert.equal(isolated, 0);
          // 이어진 그래프의 간선이 정확히 n-1개면 신장 트리다.
          assert.equal(maze.open.reduce((sum, bits) => sum + DIRECTIONS.filter((d) => bits & d).length, 0) / 2, w * h - 1);
        }
    });
    test(`${id}: 같은 씨앗은 같은 미로, 다른 씨앗은 다른 미로`, () => {
      assert.deepEqual(make(id, 20, 20, 5).open, make(id, 20, 20, 5).open);
      assert.notDeepEqual(make(id, 20, 20, 5).open, make(id, 20, 20, 6).open);
    });
  }
  test("만드는 과정을 따라 하면 같은 미로가 나온다", () => {
    for (const id of GENERATORS) {
      const maze = createMaze(9, 9);
      const copy = createMaze(9, 9);
      const steps = [...generateSteps(id, maze, createRandom(3))];
      if (id === "division") copy.open.forEach((_, cell) => DIRECTIONS.forEach((d) => carve(copy, cell, d)));
      for (const { cell, other, kind } of steps) {
        if (kind === "walk") continue;
        carve(copy, cell, DIRECTIONS.find((d) => neighbor(copy, cell, d) === other), kind === "open");
      }
      assert.deepEqual(copy.open, maze.open, id);
    }
  });
  test("윌슨은 3×3의 신장 트리 192개를 고르게 만든다", () => {
    // 2×2는 4개, 3×3은 192개다(키르히호프). 고른 뽑기라면 카이제곱이 자유도 191 언저리에 있어야 한다.
    const count = (id) => {
      const seen = new Map();
      for (let seed = 0; seed < 19200; seed++) {
        const key = make(id, 3, 3, seed * 7 + 1).open.join();
        seen.set(key, (seen.get(key) ?? 0) + 1);
      }
      let chi = (192 - seen.size) * 100;
      for (const n of seen.values()) chi += (n - 100) ** 2 / 100;
      return { kinds: seen.size, chi };
    };
    const wilson = count("wilson");
    assert.equal(wilson.kinds, 192);
    assert.ok(wilson.chi < 270, `카이제곱 ${wilson.chi}`);
    assert.ok(count("backtracker").chi > 1000);
  });
  test("막다른 길을 뚫으면 줄어들고 벽은 여전히 양쪽이 맞는다", () => {
    for (const id of GENERATORS) {
      const before = analyze(make(id, 31, 31, 2));
      const maze = make(id, 31, 31, 2, { loops: 1 });
      const after = analyze(maze);
      assert.ok(after.deadEnds < before.deadEnds * 0.1, `${id} ${before.deadEnds} → ${after.deadEnds}`);
      assert.ok(after.shortest <= before.shortest);
      assert.deepEqual(validate(maze).problems, []);
    }
  });
  test("되돌아오기는 막다른 길이 적고 길며, 프림은 많고 짧다", () => {
    const mean = (id, key) => Array.from({ length: 10 }, (_, s) => analyze(make(id, 31, 31, s))[key]).reduce((a, b) => a + b) / 10;
    assert.ok(mean("backtracker", "deadEnds") * 2 < mean("prim", "deadEnds"));
    assert.ok(mean("backtracker", "shortest") > mean("prim", "shortest"));
  });
  test("잘못된 미로를 알아챈다", () => {
    const maze = make("prim", 8, 8, 1);
    maze.open[9] ^= 2;
    assert.ok(validate(maze).problems.includes("one-sided-wall"));
    const cut = make("prim", 8, 8, 1);
    for (const d of DIRECTIONS) carve(cut, cut.goal, d, false);
    const result = validate(cut);
    assert.ok(result.problems.includes("unreachable") && result.problems.includes("isolated"));
    assert.equal(result.shortest, -1);
    const outside = make("prim", 8, 8, 1);
    outside.open[0] |= 1;
    assert.ok(validate(outside).problems.includes("outside"));
    assert.deepEqual(validate({ ...make("prim", 8, 8, 1), goal: 0 }).problems, ["bad-ends"]);
  });
});

describe("자료구조", () => {
  test("힙은 정렬한 것과 같은 차례로 꺼내고 값을 줄일 수 있다", () => {
    const random = createRandom(4);
    const heap = new Heap(500);
    const keys = new Map();
    for (let i = 0; i < 500; i++) {
      keys.set(i, random.int(80));
      heap.push(i, keys.get(i));
    }
    for (let i = 0; i < 500; i += 3) {
      keys.set(i, keys.get(i) - random.int(50));
      heap.push(i, keys.get(i));
    }
    assert.equal(heap.size, 500);
    const out = [];
    while (heap.size) out.push(keys.get(heap.pop()));
    assert.deepEqual(out, [...keys.values()].sort((a, b) => a - b));
  });
  test("합집합은 이미 이어진 것을 다시 잇지 않는다", () => {
    const u = new UnionFind(5);
    assert.ok(u.union(0, 1) && u.union(1, 2));
    assert.equal(u.union(0, 2), false);
    assert.notEqual(u.find(0), u.find(3));
  });
});

describe("길 찾기", () => {
  const kinds = [{}, { loops: 0.6 }, { loops: 1, mud: 0.4 }];
  test("모든 방법의 길은 벽을 뚫지 않고, 적어 낸 비용이 실제와 같다", () => {
    for (const id of GENERATORS)
      for (const kind of kinds)
        for (let seed = 1; seed <= 4; seed++) {
          const maze = make(id, 15, 12, seed, kind);
          for (const algorithm of ALGORITHMS) {
            const { path, cost } = run(algorithm, maze);
            assert.equal(walk(maze, path), cost, `${id} ${algorithm}`);
          }
        }
  });
  test("보장한다고 말한 방법은 언제나 가장 싼 길을 찾는다", () => {
    let missed = 0;
    for (const id of GENERATORS)
      for (const kind of kinds)
        for (let seed = 1; seed <= 12; seed++) {
          const maze = make(id, 17, 13, seed, kind);
          const best = truth(maze);
          const graph = mazeGraph(maze);
          for (const algorithm of ALGORITHMS)
            for (const heuristicId of algorithm === "astar" ? ["manhattan", "euclidean", "octile", "zero"] : ["manhattan"]) {
              const { cost } = run(algorithm, maze, { heuristicId });
              if (guaranteesOptimal(algorithm, graph)) assert.equal(cost, best, `${id} ${algorithm} ${heuristicId} ${seed}`);
              else {
                assert.ok(cost >= best);
                if (cost > best) missed++;
              }
            }
        }
    assert.ok(missed > 50, "보장하지 않는 방법이 정말로 틀리는 경우도 있어야 한다");
  });
  test("출발점과 도착점을 아무 데나 두어도 양방향 탐색은 BFS와 같다", () => {
    const random = createRandom(8);
    for (let i = 0; i < 300; i++) {
      const maze = make(GENERATORS[i % 5], 4 + random.int(9), 4 + random.int(9), i, { loops: random() });
      maze.start = random.int(maze.open.length);
      maze.goal = random.int(maze.open.length);
      assert.equal(run("bidirectional", maze).cost, run("bfs", maze).cost, `${i}`);
    }
  });
  test("가중 A*는 비용이 가중치 배를 넘지 않는다", () => {
    let worse = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const maze = make("prim", 25, 25, seed, { loops: 1, mud: 0.5 });
      const best = run("dijkstra", maze).cost;
      const { cost } = run("astar", maze, { weight: 3 });
      assert.ok(cost <= best * 3);
      if (cost > best) worse++;
    }
    assert.ok(worse > 0);
    assert.equal(guaranteesOptimal("astar", { uniform: false, symmetric: false }, 1.5), false);
  });
  test("A*는 맨해튼에서 다익스트라보다 많이 보지 않는다", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const maze = make("kruskal", 25, 25, seed, { loops: 0.5, mud: 0.3 });
      assert.ok(run("astar", maze).visited <= run("dijkstra", maze).visited);
    }
  });
  test("갈 수 없으면 빈 길로 끝난다", () => {
    const maze = make("prim", 10, 10, 3);
    for (const d of DIRECTIONS) carve(maze, maze.goal, d, false);
    for (const algorithm of ALGORITHMS) {
      const { path, done, cost } = run(algorithm, maze, { limit: 5000 });
      assert.ok(done);
      assert.deepEqual(path, []);
      assert.equal(cost, Infinity);
    }
  });
  test("출발점이 곧 도착점이면 한 칸짜리 길이다", () => {
    const maze = make("prim", 6, 6, 3);
    maze.goal = maze.start;
    for (const algorithm of ALGORITHMS) assert.deepEqual(run(algorithm, maze).path, [0], algorithm);
  });
  test("어림은 네 방향 거리보다 크지 않다", () => {
    for (const id of ["manhattan", "euclidean", "octile", "zero"]) {
      const h = heuristic(id, 10, 57);
      for (let cell = 0; cell < 100; cell++) assert.ok(h(cell) <= Math.abs((cell % 10) - 7) + Math.abs(Math.floor(cell / 10) - 5) + 1e-9);
    }
  });
  test("자리만으로 정해지지 않는 세계도 상태를 넣으면 풀린다", () => {
    // 0-1-2 복도. 1에서 열쇠를 줍고 되돌아가야 0의 문(3)이 열린다. 노드 = 자리 × 열쇠.
    const graph = {
      size: 8,
      uniform: true,
      symmetric: false,
      isGoal: (n) => n >> 1 === 3,
      neighbors(n, out, costs) {
        const at = n >> 1;
        const key = n & 1;
        const to = [[1], [0, 2], [1], []][at].concat(at === 0 && key ? [3] : []);
        to.forEach((t, i) => {
          out[i] = t * 2 + (key || t === 2 ? 1 : 0);
          costs[i] = 1;
        });
        return to.length;
      },
    };
    const search = createSearch("bfs", graph, 0);
    while (search.step());
    assert.deepEqual(search.path.map((n) => n >> 1), [0, 1, 2, 1, 0, 3]);
  });
});

describe("제한된 시야", () => {
  const explore = (maze, strategy, range, limit = 20000) => {
    const real = createEyes(maze);
    const looked = [];
    const ai = new Explorer({ width: real.width, height: real.height, look: (c, r) => (looked.push(c), real.look(c, r)) }, maze.goal, strategy, range);
    let cell = maze.start;
    let steps = 0;
    ai.observe(cell);
    while (cell !== maze.goal && steps++ < limit) {
      const next = ai.next(cell);
      assert.ok(next >= 0, `${strategy} 멈춤`);
      const d = DIRECTIONS.find((d) => neighbor(maze, cell, d) === next);
      assert.ok(maze.open[cell] & d, `${strategy} 벽을 뚫었다`);
      cell = next;
      ai.observe(cell);
    }
    return { cell, steps, ai, looked };
  };
  test("모든 전략이 완전미로에서 도착한다", () => {
    for (const id of GENERATORS)
      for (const strategy of ["optimist", "nearest", "wall"])
        for (let seed = 1; seed <= 5; seed++) {
          const maze = make(id, 15, 15, seed);
          assert.equal(explore(maze, strategy, 3).cell, maze.goal, `${id} ${strategy}`);
        }
  });
  test("기억하는 두 전략은 고리가 있는 미로에서도 도착한다", () => {
    for (const strategy of ["optimist", "nearest"])
      for (let seed = 1; seed <= 10; seed++) {
        const maze = make("prim", 19, 19, seed, { loops: 1 });
        assert.equal(explore(maze, strategy, 2).cell, maze.goal);
      }
  });
  test("AI는 보지 않은 벽을 알지 못한다", () => {
    // 보이지 않는 곳만 다른 두 미로에서, 첫걸음을 떼기 전의 생각은 똑같아야 한다.
    const a = make("backtracker", 15, 15, 4);
    const b = make("prim", 15, 15, 9);
    const eyes = createEyes(a);
    const seen = new Set(eyes.look(a.start, 3).map(({ cell }) => cell));
    for (const cell of seen) {
      b.open[cell] = a.open[cell];
    }
    const plans = [a, b].map((maze) => {
      const ai = new Explorer(createEyes(maze), maze.goal, "optimist", 3);
      ai.observe(maze.start);
      ai.next(maze.start);
      return ai.plan;
    });
    assert.deepEqual(plans[0], plans[1]);
  });
  test("모퉁이 너머는 보이지 않는다", () => {
    const maze = createMaze(3, 3);
    carve(maze, 0, 2);
    carve(maze, 1, 4);
    assert.deepEqual(createEyes(maze).look(0, 5).map(({ cell }) => cell), [0, 1]);
  });
});
