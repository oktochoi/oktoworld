import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { circularSpeed } from "../engines/gravity/diagnostics.ts";
import { createStepper } from "../engines/gravity/simulation.ts";
import { STEP, YEAR } from "../engines/gravity/units.ts";
import { makeBody } from "../features/lab/gravity/bodies.ts";
import { CHALLENGES, findChallenge, freshMemory } from "../features/lab/gravity/challenges.ts";
import { addSave, listSaves, readLevels, removeSave, renameSave, saveLevel } from "../features/lab/gravity/library.ts";
import { buildWorld, findPreset } from "../features/lab/gravity/presets.ts";
import {
  MAX_BODIES,
  decodeShared,
  encodeShared,
  parseUniverse,
  readUniverse,
  toUniverse,
} from "../features/lab/gravity/universe-file.ts";

function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/** 화면 없이 한 판을 한다. shots는 던질 천체의 목록이다. */
function play(challenge, level, stage, shots) {
  const world = buildWorld(stage.bodies);
  const memory = freshMemory(stage);
  const mine = shots.map((shot) => {
    memory.launchSpeed = Math.hypot(shot.vx, shot.vy);
    assert.ok(memory.launchSpeed <= stage.maxSpeed + 1e-9, "던질 수 있는 속력을 넘었다");
    if (stage.zone) {
      assert.ok(Math.hypot(shot.x - stage.zone.x, shot.y - stage.zone.y) <= stage.zone.radius, "던질 자리를 벗어났다");
    }
    return world.add(makeBody({ kind: stage.kinds[0], ...stage.fixed, ...shot }));
  });
  const stepper = createStepper();
  for (let i = 0; i < (30 * YEAR) / STEP; i++) {
    stepper.step(world, STEP, (merge) => memory.merges.push(merge));
    const progress = challenge.watch(world, mine, memory, stage, level);
    if (progress.result) return progress;
  }
  return { result: "endless" };
}
const throwAt = (x, y, angle, speed) => ({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
const search = (challenge, level, stage, candidates) =>
  candidates.some((shots) => play(challenge, level, stage, shots).result === "won");

describe("챌린지는 깰 수 있고 질 수 있다", () => {
  it("위성 띄우기", () => {
    const challenge = findChallenge("moon");
    for (const level of [1, 4, 9]) {
      const stage = challenge.stage(level, seeded(level));
      const speed = circularSpeed(40, 40, 0.3);
      assert.equal(play(challenge, level, stage, [{ x: 40, y: 0, vx: 0, vy: speed }]).result, "won");
      assert.equal(play(challenge, level, stage, [{ x: 40, y: 0, vx: 0, vy: 0 }]).result, "lost");
      assert.equal(play(challenge, level, stage, [{ x: 40, y: 0, vx: 0, vy: 55 }]).result, "lost");
    }
  });

  it("행성 가족", () => {
    const challenge = findChallenge("family");
    for (const level of [1, 3, 5]) {
      const stage = challenge.stage(level, seeded(level));
      const shots = Array.from({ length: stage.shots }, (_, i) => {
        const r = 52 * 1.42 ** i;
        const turn = i * 2.4;
        const v = circularSpeed(1000, r);
        return { x: r * Math.cos(turn), y: r * Math.sin(turn), vx: -v * Math.sin(turn), vy: v * Math.cos(turn), mass: 0.2 };
      });
      assert.equal(play(challenge, level, stage, shots).result, "won", `단계 ${level}`);
      shots[0].vx = shots[0].vy = 0;
      assert.equal(play(challenge, level, stage, shots).result, "lost");
    }
  });

  it("쌍성 만들기", () => {
    const challenge = findChallenge("binary");
    for (const level of [1, 6, 12]) {
      const stage = challenge.stage(level, seeded(level));
      const v = circularSpeed(1000, 120, 1000);
      assert.equal(play(challenge, level, stage, [{ x: 0, y: 0, vx: 0, vy: 0 }, { x: 120, y: 0, vx: 0, vy: v }]).result, "won");
      assert.equal(play(challenge, level, stage, [{ x: 0, y: 0, vx: 0, vy: 0 }, { x: 120, y: 0, vx: 0, vy: 0 }]).result, "lost");
    }
  });

  it("중력 새총은 가장 높은 단계도 풀린다", () => {
    const challenge = findChallenge("slingshot");
    for (const level of [1, 4, 8, 20]) {
      const stage = challenge.stage(level, seeded(level));
      const candidates = [];
      for (const y of [-40, -20, 0, 20, 40])
        for (const speed of [30, 36, 45]) for (let a = -0.5; a <= 0.5; a += 0.05) candidates.push([throwAt(-150, y, a, speed)]);
      assert.ok(search(challenge, level, stage, candidates), `단계 ${level}`);
    }
    const stage = challenge.stage(1, seeded(1));
    assert.equal(play(challenge, 1, stage, [throwAt(-150, 0, Math.PI, 30)]).result, "lost");
  });

  it("고리 통과는 뽑힌 문제마다 답이 있다", () => {
    const challenge = findChallenge("gates");
    for (const level of [1, 2, 4, 7]) {
      for (const seed of [11, 222, 3333]) {
        const stage = challenge.stage(level, seeded(seed));
        for (const [i, a] of stage.gates.entries()) {
          for (const b of stage.gates.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.radius, "고리가 겹친다");
          assert.ok(Math.hypot(a.x - stage.zone.x, a.y - stage.zone.y) > stage.zone.radius, "고리가 던지는 자리에 있다");
        }
        const candidates = [];
        for (let a = -0.97; a <= -0.33; a += 0.02) for (let v = 45; v <= 69; v += 1) candidates.push([throwAt(-170, -40, a, v)]);
        assert.ok(search(challenge, level, stage, candidates), `단계 ${level}, 씨앗 ${seed}`);
      }
    }
  });

  it("두 별 사이에서", () => {
    const challenge = findChallenge("survive");
    for (const level of [1, 5, 10]) {
      const stage = challenge.stage(level, seeded(level));
      const total = stage.bodies[0].mass + stage.bodies[1].mass;
      const candidates = [330, 400, 470].map((r) => [{ x: 0, y: r, vx: -circularSpeed(total, r), vy: 0 }]);
      assert.ok(search(challenge, level, stage, candidates), `단계 ${level}`);
      assert.equal(play(challenge, level, stage, [{ x: 0, y: 130, vx: 0, vy: 0 }]).result, "lost");
    }
  });

  it("단계가 끝없이 이어지고 값이 이상해지지 않는다", () => {
    for (const challenge of CHALLENGES) {
      for (const level of [1, 50, 500]) {
        const stage = challenge.stage(level, seeded(3));
        assert.ok(stage.goal && stage.hint && stage.shots > 0);
        assert.ok(!/NaN|undefined|Infinity/.test(stage.goal), stage.goal);
        buildWorld(stage.bodies);
      }
    }
  });
});

describe("우주 파일", () => {
  const solar = () => buildWorld(findPreset("solar").build(seeded(1)));
  const view = { x: 1, y: 2, span: 300 };

  it("저장했다 불러오면 같은 우주가 된다", () => {
    const world = solar();
    const result = parseUniverse(JSON.stringify(toUniverse(world, view, "내 우주")));
    assert.ok(result.ok);
    const again = buildWorld(result.universe.bodies);
    assert.equal(again.count, world.count);
    assert.equal(again.read(3).name, "지구");
    for (let i = 0; i < world.count; i++) {
      assert.ok(Math.abs(again.x[i] - world.x[i]) < 1e-4 && Math.abs(again.vy[i] - world.vy[i]) < 1e-4);
    }
    assert.deepEqual(result.universe.view, view);
  });

  it("주소에 담았다 꺼내도 같다", () => {
    const code = encodeShared(toUniverse(solar(), view, "한글 이름"));
    assert.ok(code.length < 2500, `${code.length}`);
    const result = decodeShared(code);
    assert.ok(result.ok);
    assert.equal(result.universe.name, "한글 이름");
    assert.equal(result.universe.bodies[6].ring, true);
  });

  it("너무 큰 우주는 주소로 만들지 않는다", () => {
    const belt = buildWorld(findPreset("belt").build(seeded(1)));
    assert.equal(encodeShared(toUniverse(belt, view, "띠")), null);
  });

  it("망가진 입력을 모두 거절한다", () => {
    const good = toUniverse(solar(), view, "가");
    const bad = [
      null,
      3,
      "글자",
      [],
      {},
      { version: 1 },
      { ...good, version: 99 },
      { ...good, bodies: Array(MAX_BODIES + 1).fill(good.bodies[0]) },
      { ...good, bodies: [{ ...good.bodies[0], mass: -1 }] },
      { ...good, bodies: [{ ...good.bodies[0], mass: "1" }] },
      { ...good, bodies: [{ ...good.bodies[0], x: null }] },
      { ...good, bodies: [{ ...good.bodies[0], kind: "__proto__" }] },
    ];
    for (const value of bad) assert.equal(readUniverse(value).ok, false, JSON.stringify(value)?.slice(0, 80));
    assert.equal(parseUniverse("{").ok, false);
    assert.equal(parseUniverse("x".repeat(700_000)).ok, false);
    for (const code of ["", "%%%", "abcd", "a".repeat(20_000)]) assert.equal(decodeShared(code).ok, false);
  });

  it("이름의 제어 문자를 지우고 길이를 줄인다", () => {
    const result = readUniverse({ version: 1, name: `\u0007${"가".repeat(80)}`, bodies: [] });
    assert.ok(result.ok);
    assert.equal(result.universe.name, "가".repeat(24));
  });
});

describe("저장 목록", () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  };
  const universe = toUniverse(buildWorld(findPreset("earth-moon").build(seeded(1))), { x: 0, y: 0, span: 100 }, "첫 우주");

  it("저장, 이름 바꾸기, 삭제", () => {
    assert.equal(addSave(universe, "data:image/jpeg;base64,AA"), null);
    const [save] = listSaves();
    renameSave(save.id, "새 이름");
    assert.equal(listSaves()[0].universe.name, "새 이름");
    removeSave(save.id);
    assert.deepEqual(listSaves(), []);
  });
  it("자리가 차거나 저장소가 망가져도 멈추지 않는다", () => {
    for (let i = 0; i < 24; i++) addSave(universe, "javascript:alert(1)");
    assert.equal(addSave(universe, ""), "full");
    assert.equal(listSaves()[0].picture, "");
    store.set("okto-gravity-universes", "망가짐");
    assert.deepEqual(listSaves(), []);
  });
  it("깬 단계는 높은 쪽만 남긴다", () => {
    saveLevel("moon", 3);
    saveLevel("moon", 2);
    assert.deepEqual(readLevels(), { moon: 3 });
  });
});
