import assert from "node:assert/strict";
import test, { describe } from "node:test";
import { braid, generate } from "../engines/maze/generate.ts";
import { EAST, SOUTH, WEST, carve, createMaze, neighbor } from "../engines/maze/maze.ts";
import { solve } from "../engines/maze/search.ts";
import { DOOR_A, GATE, ICE, KEY_A, ONE_WEST, PERIOD, PORTAL_A, furnish, gateOpen, move, plan, worldGraph, worldHeuristic } from "../engines/maze/world.ts";
import { createRandom } from "../engines/random.ts";

/** 가로 한 줄 복도. */
const hall = (n) => {
  const maze = createMaze(n, 1);
  for (let i = 0; i + 1 < n; i++) carve(maze, i, EAST);
  return { ...maze, gear: new Uint8Array(n) };
};
const best = (world, options) => solve("dijkstra", worldGraph(world), world.start, options);

describe("장치가 있는 미로", () => {
  test("얼음에서는 막힐 때까지 미끄러진다", () => {
    const world = hall(8);
    world.gear.set([ICE, ICE, ICE], 2);
    assert.deepEqual(move(world, 1, EAST, 0, 0), { cell: 5, keys: 0, beats: 4, moved: 4 });
    assert.deepEqual(move(world, 5, WEST, 0, 0), { cell: 1, keys: 0, beats: 4, moved: 4 });
  });
  test("문은 열쇠가 있어야 지나간다", () => {
    // 출발점 아래의 막다른 칸에 열쇠가 있다.
    const maze = createMaze(5, 2);
    for (let i = 0; i < 4; i++) carve(maze, i, EAST);
    carve(maze, 0, SOUTH);
    const world = { ...maze, goal: 4, gear: new Uint8Array(10) };
    world.gear[2] = DOOR_A;
    assert.equal(best(world).path.length, 0);
    world.gear[5] = KEY_A;
    const found = best(world);
    assert.equal(found.cost, 6);
    // 같은 칸(출발점)을 두 번 지난다. 노드가 칸이라면 있을 수 없는 길이다.
    assert.equal(found.path.filter((node) => node % 10 === 0).length, 2);
  });
  test("포털이 있으면 맨해튼 어림은 최단을 놓칠 수 있고, 포털을 셈한 어림은 놓치지 않는다", () => {
    let missed = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const random = createRandom(seed);
      const maze = generate("backtracker", 15, 15, random);
      braid(maze, 0.6, random);
      const world = furnish(maze, ["portal"], random);
      const graph = worldGraph(world);
      const cheapest = best(world).cost;
      const [gx, gy] = [14, 14];
      const naive = (node) => gx - ((node % 225) % 15) + gy - Math.floor((node % 225) / 15);
      if (solve("astar", graph, 0, { h: naive }).cost > cheapest) missed++;
      assert.equal(solve("astar", graph, 0, { h: worldHeuristic(world) }).cost, cheapest);
    }
    assert.ok(missed > 0);
  });
  test("일방통행은 거슬러 가지 못한다", () => {
    const world = hall(5);
    world.gear[2] = ONE_WEST;
    assert.equal(best(world).path.length, 0);
    world.start = 4;
    world.goal = 0;
    assert.equal(best(world).cost, 4);
  });
  test("여닫이 문은 닫혀 있으면 기다렸다가 지나간다", () => {
    const world = hall(9);
    world.gear[6] = GATE;
    const found = best(world);
    // 다섯 칸을 걸으면 닫힌 때라 여덟 박자까지 기다린다.
    assert.equal(found.cost, PERIOD + 3);
    assert.ok(gateOpen(0) && !gateOpen(5));
  });
  test("장치를 놓아도 언제나 풀리고, 움직임 목록대로 가면 도착한다", () => {
    const kinds = ["ice", "key", "portal", "oneway", "gate"];
    const seen = new Set();
    for (let seed = 1; seed <= 80; seed++) {
      const random = createRandom(seed);
      const maze = generate(["prim", "kruskal", "wilson", "backtracker"][seed % 4], 17, 17, random);
      braid(maze, 0.4, random);
      const world = furnish(maze, [kinds[seed % 5], kinds[(seed * 3 + 1) % 5]], random);
      world.gear.forEach((kind) => seen.add(kind));
      const graph = worldGraph(world);
      for (const id of ["dijkstra", "astar", "bfs", "dfs", "greedy"]) {
        const found = solve(id, graph, world.start, { h: worldHeuristic(world) });
        assert.ok(found.path.length > 1, `${seed} ${id}`);
        let at = { cell: world.start, keys: 0 };
        let beat = 0;
        for (const direction of plan(world, graph, found.path)) {
          if (!direction) {
            beat++;
            continue;
          }
          const next = move(world, at.cell, direction, at.keys, beat);
          assert.ok(next, `${seed} ${id} 막힌 움직임`);
          beat += next.beats;
          at = next;
        }
        assert.equal(at.cell, world.goal);
        assert.equal(beat, found.cost);
      }
    }
    for (const kind of [ICE, KEY_A, DOOR_A, PORTAL_A, GATE]) assert.ok(seen.has(kind), `장치 ${kind}`);
  });
  test("장치의 효과가 없으면 보통 미로와 답이 같다", () => {
    const maze = generate("wilson", 21, 21, createRandom(4));
    const world = { ...maze, gear: new Uint8Array(441) };
    assert.equal(best(world).cost, solve("bfs", worldGraph(world), 0).cost);
    assert.equal(neighbor(world, 0, EAST), 1);
  });
});
