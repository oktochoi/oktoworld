import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { carve, createMaze } from "../engines/maze/maze.ts";
import { mazeGraph, solve } from "../engines/maze/search.ts";
import { validate } from "../engines/maze/analyze.ts";
import { createEyes } from "../engines/maze/explorer.ts";
import { GATE, gateOpen, plan, worldGraph } from "../engines/maze/world.ts";
import { Arena, BEAT, TICK } from "../features/games/maze/arena.ts";
import { dailyRecipe, dateKey, hash } from "../features/games/maze/daily.ts";
import { PLAYER_SPEED, RIVAL_TOP, build, duelLevel } from "../features/games/maze/levels.ts";
import { Race } from "../features/games/maze/race.ts";
import { readRecords, saveDaily, saveDuel, saveSurvival } from "../features/games/maze/records.ts";
import { Steering } from "../features/games/maze/steering.ts";
import { Survival, survivalStage } from "../features/games/maze/survival.ts";
import { blank, check, paint, parse, serialize, setEdge } from "../features/games/maze/workshop.ts";
import { advance, createWalker, directionTo, place, turnBack } from "../features/games/maze/walker.ts";

/** 길을 따라 방향을 누르는 손. */
function follow(arena, path) {
  const at = new Map(path.map((cell, i) => [cell, path[i + 1]]));
  let last = -1;
  while (arena.phase === "count" || arena.phase === "run") {
    const { player } = arena;
    const from = player.next < 0 ? player.cell : player.next;
    const to = at.get(from);
    if (from !== last && to !== undefined) {
      arena.steering.clear();
      arena.steering.press(directionTo(from, to), arena.time);
    }
    last = from;
    arena.tick();
  }
  return arena;
}
const best = (arena, id = "dijkstra") => solve(id, mazeGraph(arena.maze), arena.maze.start).path;

describe("미로 이동", () => {
  const corridor = createMaze(8, 3);
  for (let i = 0; i < 7; i++) carve(corridor, i, 2);
  carve(corridor, 7, 4);
  carve(corridor, 3, 4);

  it("화면 주사율이 달라도 같은 시간에 같은 곳에 있다", () => {
    const run = (dt) => {
      const w = createWalker(0);
      for (let t = 0; t < 0.8 - 1e-9; t += dt) advance(w, corridor, 6, dt, t, () => 2, () => {});
      return place(w, corridor).x;
    };
    for (const dt of [1 / 30, 1 / 60, 1 / 144, 0.4]) assert.ok(Math.abs(run(dt) - 5.3) < 0.2, String(run(dt)));
    assert.ok(Math.abs(run(0.4) - run(0.1)) < 1e-9);
  });
  it("모래와 늪에서는 비용만큼 느리다", () => {
    const time = (cost) => {
      const m = createMaze(2, 1);
      carve(m, 0, 2);
      m.cost[1] = cost;
      const w = createWalker(0);
      let t = 0;
      while (w.cell !== 1) advance(w, m, 5, TICK, (t += TICK), () => 2, () => {});
      return w.times[1];
    };
    assert.ok(Math.abs(time(4) - time(1) * 4) < 0.05);
  });
  it("갈림길에 닿기 조금 전에 누른 방향을 기억하고, 오래된 것은 잊는다", () => {
    const s = new Steering();
    s.press(2, 0);
    s.press(4, 1);
    s.release(4);
    assert.equal(s.choose(corridor, 3, 2, 1.2), 4);
    s.press(4, 2);
    s.release(4);
    assert.equal(s.choose(corridor, 3, 2, 2.6), 2);
  });
  it("두 방향을 함께 누르면 나중에 누른 쪽을 먼저 보고, 막혔으면 먼저 누른 쪽으로 간다", () => {
    const s = new Steering();
    s.press(2, 0);
    s.press(4, 0);
    assert.equal(s.choose(corridor, 1, 2, 5), 2);
    assert.equal(s.choose(corridor, 3, 2, 5), 4);
  });
  it("스와이프는 외길을 따라 돌고 갈림길에서 멈춘다", () => {
    const s = new Steering();
    s.swipe(4);
    assert.equal(s.choose(corridor, 3, 2, 0), 4);
    assert.equal(s.choose(corridor, 11, 4, 0), 0);
    s.swipe(2);
    assert.equal(s.choose(corridor, 6, 2, 0), 2);
    assert.equal(s.choose(corridor, 7, 2, 0), 4);
  });
  it("칸 사이에서 바로 돌아설 수 있다", () => {
    const w = createWalker(0);
    advance(w, corridor, 6, 0.05, 0, () => 2, () => {});
    const before = place(w, corridor);
    turnBack(w);
    assert.deepEqual(place(w, corridor), before);
    assert.equal(w.facing, 8);
  });
});

describe("미로 대결", () => {
  it("어느 단계에서도 가장 빠른 길로 가면 사람이 이긴다", () => {
    let closest = Infinity;
    for (const difficulty of ["easy", "normal", "hard"]) {
      for (const level of [1, 2, 3, 4, 5, 6, 9, 12, 17, 18, 24, 35, 60, 120]) {
        const arena = new Arena(duelLevel(level, "full", difficulty, level * 77));
        if (arena.world) continue; // 장치가 있는 단계는 아래에서 따로 본다
        follow(arena, best(arena));
        assert.equal(arena.phase, "won", `${difficulty} ${level}`);
        closest = Math.min(closest, arena.report.rivalTime / arena.report.time);
      }
    }
    assert.ok(closest > 1.05, `가장 아슬아슬한 판 ${closest}`);
  });
  it("가만히 있으면 반드시 진다. 상대가 봐주지 않는다", () => {
    for (const vision of ["full", "limited"]) {
      for (let level = 1; level <= 12; level++) {
        const arena = new Arena(duelLevel(level, vision, "normal", level * 13));
        for (let i = 0; i < 400 / TICK && arena.phase !== "lost"; i++) arena.tick();
        assert.equal(arena.phase, "lost", `${vision} ${level}`);
        assert.equal(arena.report.remaining, arena.shortest);
      }
    }
  });
  it("상대의 걸음은 사람이 무엇을 하든 같다", () => {
    const spec = duelLevel(7, "limited", "normal", 5);
    const still = new Arena(spec);
    while (still.phase !== "lost") still.tick();
    const moving = new Arena(spec);
    const away = best(moving);
    follow(moving, away.slice(0, 6));
    assert.deepEqual(moving.finalTrail.trail, still.finalTrail.trail);
  });
  it("미로를 다 보는 상대는 자기 알고리즘이 찾은 길을 걷는다", () => {
    for (let level = 1; level <= 6; level++) {
      const spec = duelLevel(level, "full", "normal", 40 + level);
      const arena = new Arena(spec);
      while (arena.phase !== "lost") arena.tick();
      assert.deepEqual(arena.finalTrail.trail, arena.rival.search.path);
      assert.ok(arena.rival.thinking > 0 && arena.rival.walking > 0);
    }
  });
  it("제한된 시야의 상대는 본 칸만 안다", () => {
    const spec = duelLevel(9, "limited", "normal", 3);
    const arena = new Arena(spec);
    const eyes = createEyes(arena.maze);
    const seen = new Set(eyes.look(arena.maze.start, 4).map(({ cell }) => cell));
    let last = 0;
    while (arena.phase !== "lost") {
      arena.tick();
      const { trail } = arena.rival.walker;
      for (; last < trail.length; last++) for (const { cell } of eyes.look(trail[last], 4)) seen.add(cell);
      const { known } = arena.rival.explorer;
      for (let i = 0; i < known.length; i++) if (known[i]) assert.ok(seen.has(i), String(i));
    }
  });
  it("이긴 뒤 알려 주는 상대의 시각은 끝까지 기다렸을 때와 같다", () => {
    const spec = duelLevel(4, "full", "normal", 9);
    const lost = new Arena(spec);
    while (lost.phase !== "lost") lost.tick();
    const won = follow(new Arena(spec), best(new Arena(spec)));
    assert.ok(Math.abs(won.report.rivalTime - lost.rival.arrived) < 1e-6);
    assert.ok(won.report.time < won.report.rivalTime);
    assert.equal(won.report.efficiency, 1);
  });
  it("같은 씨앗은 같은 판이고 만들어진 미로는 언제나 풀린다", () => {
    for (let level = 1; level <= 40; level++) {
      for (const vision of ["full", "limited"]) {
        const a = duelLevel(level, vision, "normal", level);
        assert.deepEqual(build(a.recipe), build(duelLevel(level, vision, "normal", level).recipe));
        assert.deepEqual(validate(build(a.recipe)).problems, []);
        assert.ok(a.rival.speed <= RIVAL_TOP && RIVAL_TOP < PLAYER_SPEED);
      }
    }
  });
  it("세는 동안에는 아무도 움직이지 않는다", () => {
    const arena = new Arena(duelLevel(1, "full", "normal", 1));
    arena.steering.press(2, 0);
    arena.steering.press(4, 0);
    for (let i = 0; i < (BEAT * 3 - 0.1) / TICK; i++) arena.tick();
    assert.equal(arena.phase, "count");
    assert.equal(arena.player.moved, 0);
    assert.equal(arena.time, 0);
  });
});

describe("미로 서바이벌", () => {
  /** 추격자를 아랑곳하지 않고 가까운 조각부터 모으는 손. */
  const survive = (seed, seconds) => {
    const game = new Survival(seed);
    let last = "";
    for (let i = 0; i < seconds / TICK && game.phase !== "over"; i++) {
      const { player, maze } = game;
      const at = player.next < 0 ? player.cell : player.next;
      const now = `${at}/${game.cores}/${game.stage}`;
      if (now !== last && game.phase === "run") {
        last = now;
        const goals = new Set(game.open ? [maze.goal] : game.items.filter(({ kind }) => kind === "core").map(({ cell }) => cell));
        const { path } = solve("bfs", { ...mazeGraph(maze), isGoal: (cell) => goals.has(cell) }, at);
        game.steering.clear();
        if (path.length > 1) game.steering.press(directionTo(at, path[1]), game.time);
      }
      game.tick();
      for (const { walker } of game.hunters) assert.ok(Number.isInteger(walker.cell) && walker.cell >= 0 && walker.cell < game.maze.open.length);
    }
    return game;
  };
  it("조각을 모두 모아야 문이 열리고 다음 단계로 간다", () => {
    const games = [1, 2, 3, 4, 5].map((seed) => survive(seed, 120));
    const stages = games.map(({ stage }) => stage);
    assert.ok(Math.max(...stages) >= 3, stages.join());
  });
  it("가만히 있으면 언젠가 잡힌다", () => {
    let over = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const game = new Survival(seed);
      for (let i = 0; i < 400 / TICK && game.phase !== "over"; i++) game.tick();
      if (game.phase === "over") over++;
    }
    assert.ok(over >= 4, String(over));
  });
  it("추격자는 어느 단계에서도 사람보다 느리고 시작할 때 멀리 있다", () => {
    for (let stage = 1; stage < 200; stage++) assert.ok(survivalStage(stage).speed < PLAYER_SPEED);
    for (let seed = 1; seed <= 20; seed++) assert.ok(new Survival(seed).threat() > 6);
  });
  it("장애물이 있는 동안 추격자는 그 칸에 들어가지 않는다", () => {
    const game = new Survival(3);
    while (game.phase === "count") game.tick();
    assert.ok(game.drop());
    assert.equal(game.blocks, 0);
    assert.equal(game.drop(), false);
    const [{ cell, until }] = game.barriers;
    while (game.time < until - 0.1) {
      game.tick();
      assert.ok(game.hunters.every(({ walker }) => walker.next !== cell));
    }
  });
});

describe("알고리즘 경주", () => {
  it("모두 끝나고, 최적을 보장한다고 말한 길은 가장 싸다", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const maze = build({ generator: "wilson", width: 21, height: 21, braid: 0.5, terrain: 0.3, seed });
      const race = new Race(maze, ["bfs", "dijkstra", "astar", "greedy"].map((algorithm) => ({ algorithm, weight: 1 })), "manhattan", seed);
      while (!race.done) race.step();
      for (const lane of race.lanes) {
        assert.ok(lane.search.cost >= race.best - 1e-9);
        if (lane.optimal) assert.equal(lane.search.cost, race.best);
        assert.ok(lane.measured > 0);
      }
      assert.equal(race.lanes[0].optimal, false, "비용이 다른 미로에서 BFS는 최적을 보장하지 않는다");
      assert.deepEqual(race.lanes.map(({ place }) => place).sort(), [1, 2, 3, 4]);
    }
  });
  it("가중치를 키운 A*는 최적이라고 말하지 않는다", () => {
    const maze = build({ generator: "prim", width: 15, height: 15, braid: 0.4, terrain: 0, seed: 2 });
    assert.equal(new Race(maze, [{ algorithm: "astar", weight: 3 }]).lanes[0].optimal, false);
    assert.equal(new Race(maze, [{ algorithm: "astar", weight: 1 }]).lanes[0].optimal, true);
  });
});

describe("오늘의 미로와 기록", () => {
  const store = (value) => {
    const box = { value };
    return { box, getItem: () => box.value ?? null, setItem: (_, next) => (box.value = next) };
  };
  it("같은 날짜면 같은 미로이고 날마다 다르며 언제나 풀린다", () => {
    assert.equal(dateKey(new Date("2027-01-01T08:59:59+09:00")), "2026-12-31");
    assert.deepEqual(build(dailyRecipe("2027-01-01")), build(dailyRecipe("2027-01-01")));
    const seeds = new Set();
    for (let day = 0; day < 400; day++) {
      const recipe = dailyRecipe(dateKey(new Date(Date.UTC(2027, 0, 1 + day))));
      seeds.add(recipe.seed);
      if (day < 60) assert.deepEqual(validate(build(recipe)).problems, []);
    }
    assert.equal(seeds.size, 400);
    // 이 값이 바뀌면 이미 푼 사람의 미로가 달라진다. 생성기를 고쳤다면 DAILY_VERSION을 올린다.
    assert.equal(dailyRecipe("2027-01-01").seed, 1612274466);
    assert.equal(hash(Array.from(build(dailyRecipe("2027-01-01")).open).join()), 307029320);
  });
  it("상대가 없는 판은 혼자 도착할 때까지 이어진다", () => {
    const arena = new Arena({ recipe: dailyRecipe("2027-01-01"), vision: "full", range: Infinity, rival: null });
    follow(arena, best(arena, "bfs"));
    assert.equal(arena.phase, "won");
    assert.equal(arena.report.efficiency, 1);
    assert.equal(arena.report.rivalTime, -1);
  });
  it("망가진 기록에서도 읽히고, 이기면 다음 단계가 열린다", () => {
    assert.equal(readRecords(store("{망가짐")).wins, 0);
    assert.deepEqual(readRecords(store('{"level":{"full-easy":"x","nope":3},"daily":{"a":1},"survival":5}')).level, {});
    const s = store();
    saveDuel(3, "full", "normal", true, s);
    saveDuel(1, "full", "normal", true, s);
    assert.equal(readRecords(s).level["full-normal"], 4);
    assert.equal(saveDaily("2027-01-01", 20, 90, s).isNew, true);
    assert.equal(saveDaily("2027-01-01", 25, 80, s).isNew, false);
    assert.deepEqual(readRecords(s).daily["2027-01-01"], { time: 20, moved: 90, tries: 2 });
    assert.equal(saveSurvival({ stage: 2, score: 50, time: 9 }, s).isNew, true);
    assert.equal(saveSurvival({ stage: 2, score: 40, time: 9 }, s).isNew, false);
  });
});

describe("장치가 나오는 단계", () => {
  /** 문이 열리는 때를 모르는 사람처럼, 닫혀 있으면 그 앞에서 기다린다. */
  const walk = (arena) => {
    const bare = { ...arena.world, gear: arena.world.gear.map((kind) => (kind === GATE ? 0 : kind)) };
    const graph = worldGraph(bare);
    const steps = plan(bare, graph, solve("dijkstra", graph, bare.start).path);
    arena.steering.choose = (_m, cell, _f, _t, passable) => {
      const next = steps[0];
      if (next && arena.maze.open[cell] & next && passable(next)) return steps.shift();
      return 0;
    };
    let entered = 0;
    while (arena.phase === "count" || arena.phase === "run") {
      arena.tick();
      const { walker } = arena.rival;
      // 상대도 닫힌 문으로는 들어가지 않는다.
      if (walker.next >= 0 && arena.world.gear[walker.next] === GATE && walker.t < 0.05) {
        entered++;
        assert.ok(gateOpen(Math.round(arena.time / arena.beatTime)), "닫힌 문");
      }
    }
    return entered;
  };
  it("상대도 규칙을 지키고, 가장 빠른 길로 가면 언제나 사람이 이긴다", () => {
    let gates = 0;
    const kinds = new Set();
    for (const level of [7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 33, 51, 81])
      for (const difficulty of ["normal", "hard"])
        for (let seed = 1; seed <= 4; seed++) {
          const arena = new Arena(duelLevel(level, "full", difficulty, seed * 977));
          if (!arena.world) continue;
          arena.world.gear.forEach((kind) => kinds.add(kind));
          gates += walk(arena);
          assert.equal(arena.phase, "won", `${level} ${difficulty} ${seed}`);
          assert.ok(arena.report.rivalTime > 0, `상대도 도착한다 ${level} ${seed}`);
          assert.ok(arena.report.moved >= arena.report.shortest, `최단 ${level} ${seed}`);
          assert.equal(arena.finalTrail.trail.at(-1), arena.maze.goal);
        }
    assert.ok(kinds.size >= 8, [...kinds].join());
    assert.ok(gates > 0);
  });
  it("장치는 7단계부터 전체 시야에서만 나온다", () => {
    assert.deepEqual(duelLevel(5, "full", "normal", 1).recipe.gears, []);
    assert.deepEqual(duelLevel(7, "full", "normal", 1).recipe.gears, ["ice"]);
    assert.deepEqual(duelLevel(9, "limited", "normal", 1).recipe.gears, []);
    assert.equal(new Set(duelLevel(27, "full", "normal", 1).recipe.gears).size, 2);
  });
});

describe("미로 편집", () => {
  it("칸 하나를 바꾸면 앞의 미로는 그대로 남는다", () => {
    const a = blank(7, 7, true);
    const b = setEdge(a, 0, 2, true);
    assert.notEqual(a, b);
    assert.equal(a.open[0], 0);
    assert.equal(b.open[1], 8);
    assert.equal(setEdge(b, 0, 2, true), b);
    assert.equal(setEdge(b, 0, 1, true), b);
    assert.equal(paint(b, b.start, "sand"), b);
  });
  it("풀 수 없는 까닭을 알려 준다", () => {
    assert.equal(check(blank(7, 7, true)).ok, false);
    const open = blank(7, 7, false);
    assert.equal(check(open).shortest, 12);
    assert.match(check(paint(open, 5, "portal")).message, /포털/);
    let walled = open;
    for (const [cell, tool] of [[41, "door"], [47, "door"]]) walled = paint(walled, cell, tool);
    assert.match(check(walled).message, /열쇠/);
    assert.ok(check(paint(walled, 3, "key")).ok);
    let three = open;
    for (const cell of [3, 9, 20]) three = paint(three, cell, "portal");
    assert.equal(three.gear.filter((kind) => kind === 6).length, 2);
  });
  it("저장한 파일은 똑같이 돌아오고, 깨진 파일은 받지 않는다", () => {
    let draft = blank(9, 6, false);
    for (const [cell, tool] of [[10, "ice"], [11, "swamp"], [12, "oneway"], [12, "oneway"], [13, "gate"]]) draft = paint(draft, cell, tool);
    const json = serialize(draft, "시험");
    assert.deepEqual(parse(json), { name: "시험", draft });
    for (const bad of ["", "{}", json.replace('"width":9', '"width":900'), json.replace('"version":1', '"version":2'), json.replace('"start":0', '"start":-1'), json.replace(/"open":"./, '"open":"f'), json.replace(/"cost":"./, '"cost":"0')]) assert.equal(parse(bad), null, bad.slice(0, 60));
  });
});
