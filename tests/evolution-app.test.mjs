import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { inspect, isPlayable } from "../engines/evolution/creature.ts";
import { createEvolution, makePlan } from "../engines/evolution/evolution.ts";
import { PRESETS } from "../engines/evolution/presets.ts";
import { CHALLENGES, DUO, challengeSetup, obeys } from "../features/lab/evolution/challenges.ts";
import { EMPTY, addNode, begin, commit, connect, linkBetween, mirror, moveNodes, place, redo, removeNodes, undo } from "../features/lab/evolution/editor-model.ts";
import { ENVIRONMENTS, environmentId } from "../features/lab/evolution/environments.ts";
import { isMilestone, pack, parseExperiment } from "../features/lab/evolution/experiment-file.ts";

const build = (...points) => points.reduce((c, [x, y]) => addNode(c, x, y), EMPTY);

describe("생명체 편집", () => {
  test("실행 취소와 다시 실행은 정확히 앞뒤로 간다", () => {
    let line = begin(EMPTY);
    const one = addNode(EMPTY, 0, 1);
    line = commit(commit(line, one), addNode(one, 1, 1));
    assert.equal(line.now.nodes.length, 2);
    line = undo(undo(undo(line)));
    assert.equal(line.now, EMPTY);
    line = redo(line);
    assert.equal(line.now, one);
    assert.equal(commit(line, EMPTY).future.length, 0);
  });
  test("같은 두 관절은 한 번만 이어지고, 종류를 바꿀 수 있다", () => {
    let c = build([0, 0], [1, 0]);
    c = connect(c, 0, 1, "bone");
    assert.equal(connect(c, 1, 0, "bone"), c);
    c = connect(c, 1, 0, "muscle");
    assert.equal(c.bones.length, 0);
    assert.equal(c.muscles.length, 1);
    assert.equal(connect(c, 1, 1, "bone"), c);
  });
  test("관절을 지우면 연결도 지워지고 번호가 맞춰진다", () => {
    let c = build([0, 0], [1, 0], [2, 0]);
    c = connect(connect(connect(c, 0, 1, "bone"), 1, 2, "muscle"), 0, 2, "muscle");
    c = removeNodes(c, [0]);
    assert.equal(c.bones.length, 0);
    assert.deepEqual(c.muscles.map(({ a, b }) => [a, b]), [[0, 1]]);
  });
  test("한쪽을 복제하면 좌우가 같은 몸이 되고, 다시 복제해도 늘지 않는다", () => {
    let c = build([0, 1], [0.5, 0.5], [0.6, 0]);
    c = connect(connect(connect(c, 0, 1, "bone"), 1, 2, "bone"), 0, 2, "muscle");
    const both = mirror(c);
    assert.equal(both.nodes.length, 5);
    assert.equal(both.bones.length, 4);
    assert.equal(both.muscles.length, 2);
    for (const n of both.nodes) assert.ok(both.nodes.some((m) => m.x === -n.x && m.y === n.y));
    const again = mirror(both);
    assert.equal(again.nodes.length, 5);
    assert.equal(again.bones.length, 4);
    assert.ok(isPlayable(inspect(both)));
  });
  test("함께 옮기면 모양이 그대로고 바닥 아래로 내려가지 않는다", () => {
    const c = build([0, 0.2], [0.5, 1]);
    const moved = moveNodes(c, [0, 1], 0.3, -5, false);
    assert.equal(moved.nodes[0].y, 0);
    assert.ok(Math.abs(moved.nodes[1].y - moved.nodes[0].y - 0.8) < 1e-9);
    assert.deepEqual(place(0.234, -1, true), [0.2, 0]);
  });
  test("프리셋을 복제해도 망가지지 않는다", () => {
    for (const { creature } of PRESETS) {
      const next = mirror(creature);
      if (next) assert.ok(isPlayable(inspect(next)), creature.name);
    }
    assert.ok(linkBetween(DUO, 0, 1));
  });
});

describe("챌린지", () => {
  test("모든 단계에 목표가 있고 뒤로 갈수록 쉬워지지 않는다", () => {
    for (const { id, stage } of CHALLENGES) {
      let last = null;
      for (let level = 1; level <= 200; level++) {
        const now = stage(level);
        assert.ok(now.target > 0 && Number.isFinite(now.target));
        if (last) {
          assert.ok(now.target >= last.target, id);
          assert.ok((now.budget ?? 0) <= (last.budget ?? 0), id);
          assert.ok(now.environment.slope >= last.environment.slope, id);
        }
        last = now;
      }
      assert.ok(stage(200).target > stage(1).target);
    }
  });
  test("규칙에 맞지 않는 몸은 맞는 몸으로 바꿔 시작한다", () => {
    for (const { id } of CHALLENGES) {
      const { stage, creature } = challengeSetup(id, 1, PRESETS[1].creature);
      assert.ok(obeys(creature, stage), id);
    }
  });
  test("1단계는 기본 몸으로 실제로 깰 수 있다", () => {
    for (const { id } of CHALLENGES) {
      const { stage, creature } = challengeSetup(id, 1, PRESETS[0].creature);
      const won = [11, 12, 13].filter((seed) => {
        const e = createEvolution(makePlan(creature, { environment: stage.environment, budget: stage.budget, seed }));
        for (let g = 1; g <= stage.generations; g++) {
          if (e.summary().bestDistance >= stage.target) return true;
          e.advance();
        }
        return false;
      });
      assert.equal(won.length, 3, `${id}: ${won.length}/3`);
    }
  });
});

describe("실험 파일", () => {
  const plan = makePlan(PRESETS[4].creature, { seed: 5, seconds: 3 });
  const grow = (e, n, history = []) => {
    for (let i = 0; i < n; i++) {
      history.push(e.summary());
      e.advance();
    }
    history.push(e.summary());
    return history;
  };
  test("저장했다 열어서 이으면 멈추지 않은 것과 똑같다", () => {
    const e = createEvolution(plan);
    const history = grow(e, 3);
    const read = parseExperiment(JSON.stringify(pack("시험", plan, e.checkpoint(), history)));
    assert.ok(read.ok, read.reason);
    const other = createEvolution(read.experiment.plan, read.experiment.checkpoint);
    for (let i = 0; i < 3; i++) {
      e.advance();
      other.advance();
    }
    assert.deepEqual(other.genes, e.genes);
    assert.equal(other.summary().best, e.summary().best);
  });
  test("이상한 파일은 이유를 말하고 거절한다", () => {
    const e = createEvolution(plan);
    const good = pack("시험", plan, e.checkpoint(), [e.summary()]);
    const spoil = (change) => {
      const copy = structuredClone(good);
      change(copy);
      return parseExperiment(JSON.stringify(copy));
    };
    for (const change of [
      (f) => (f.app = "x"),
      (f) => (f.version = 9),
      (f) => (f.plan.creature.nodes[0].x = "0"),
      (f) => (f.plan.creature.bones[0].b = 99),
      (f) => (f.plan.creature.muscles = []),
      (f) => (f.checkpoint.genes = f.checkpoint.genes.slice(1)),
      (f) => (f.checkpoint.genes[0] = 7),
      (f) => (f.checkpoint.genes[0] = null),
      (f) => (f.plan.environment.ground = "lava"),
      (f) => (f.plan.settings.population = 1e9),
      (f) => (f.history[0].champion = [1]),
    ]) {
      const result = spoil(change);
      assert.equal(result.ok, false, change.toString());
      assert.ok(result.reason);
    }
    assert.equal(parseExperiment("{").ok, false);
    assert.equal(parseExperiment("null").ok, false);
  });
  test("표식 세대는 1, 2, 5의 열 배씩이다", () => {
    assert.deepEqual(Array.from({ length: 1000 }, (_, i) => i + 1).filter(isMilestone), [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]);
  });
  test("환경 열 가지가 저마다 자기 이름으로 돌아온다", () => {
    for (const { id, environment } of ENVIRONMENTS) assert.equal(environmentId(environment), id);
  });
});
