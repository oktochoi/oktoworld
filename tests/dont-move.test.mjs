import assert from "node:assert/strict";
import { test } from "node:test";
import { createMotionSensor } from "../engines/vision/motion-sensor.ts";
import { POSE, bodyRegion, headTilt, isPresent, raisedHands } from "../engines/vision/pose.ts";
import {
  COUNTDOWN_MS,
  MAX_SPEED,
  TRANSITIONS,
  createStealthGame,
  initialState,
  sectorPlan,
} from "../features/games/dont-move/controller.ts";
import { readBests, saveBest, titleFor } from "../features/games/dont-move/records.ts";
import {
  CAMERA_MISSIONS,
  KEY_MISSIONS,
  MISSION_TEXT,
  createMissionTracker,
  keyMatches,
  makeMission,
  missionPool,
  poseMatches,
} from "../features/games/dont-move/missions.ts";

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STILL = { effort: 0, level: 0.2, sensor: "ok", held: false };
const MOVING = { effort: 1, level: 5, sensor: "ok", held: false };

function setup({ seed = 1, difficulty = "normal", missions = CAMERA_MISSIONS } = {}) {
  const log = [];
  const game = createStealthGame({
    random: random(seed),
    emit: (event, state) => log.push([event, state.phase]),
  });
  game.go("TUTORIAL");
  game.start({ difficulty, missions });
  return { game, log };
}

const danger = ({ phase, scan }) =>
  phase === "WARNING" || phase === "FREEZE" || (phase === "BLACKOUT" && scan !== "off");

/** 정해진 반응 속도로 움직이는 가상의 참가자. */
function play(game, { reaction = 350, limitMs = 600000, dt = 33, mission = true, until } = {}) {
  let since = 0;
  let was = false;
  let elapsed = 0;
  const seen = new Set();
  while (elapsed < limitMs) {
    const { state } = game;
    seen.add(state.phase);
    if (state.phase === "RESULT" || until?.(state)) break;
    const now = danger(state);
    since = now === was ? since + dt : 0;
    was = now;
    const moving = now ? since < reaction : since >= reaction;
    game.update(dt, {
      ...(moving ? MOVING : STILL),
      held: mission && state.phase === "MISSION" && state.missionProgress >= 0,
    });
    elapsed += dt;
  }
  return { elapsed, seen };
}

const run = (game, ms, input, dt = 20) => {
  for (let t = 0; t < ms; t += dt) game.update(dt, input);
};

test("정해 둔 순서로만 상태가 바뀐다", () => {
  const { game } = setup();
  assert.throws(() => game.go("CAMERA_PERMISSION"));
  game.go("IDLE");
  for (const phase of ["CAMERA_PERMISSION", "CAMERA_SETUP", "CALIBRATION", "TUTORIAL"]) game.go(phase);
  assert.equal(game.state.phase, "TUTORIAL");
  for (const targets of Object.values(TRANSITIONS)) {
    for (const target of targets) assert.ok(target in TRANSITIONS);
  }
});

test("멈춰 있으면 나아가지 않고 들키지도 않는다", () => {
  const { game } = setup();
  play(game, { until: () => false, limitMs: 20000, reaction: 0 });
  assert.ok(game.state.position > 0);
  const statue = setup();
  run(statue.game, 60000, STILL);
  assert.ok(statue.game.state.distance < 0.01);
});

test("멈추기만 해서는 이길 수 없다: 시간이 다 되면 끝난다", () => {
  const { game, log } = setup({ missions: [] });
  run(game, 100000, STILL);
  assert.equal(game.state.phase, "RESULT");
  assert.equal(game.state.outcome, "time");
  assert.ok(log.some(([event]) => event === "gameOver"));
});

test("계속 움직이면 허용 횟수를 넘긴 다음 들켜서 끝난다", () => {
  const { game, log } = setup({ missions: [] });
  run(game, 90000, MOVING);
  assert.equal(game.state.outcome, "caught");
  assert.equal(game.state.detections, 3);
  assert.equal(log.filter(([event]) => event === "strike").length, 2);
});

test("보통 속도로 반응하면 첫 구역을 탈출하고 다음 구역이 이어진다", () => {
  let cleared = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { game } = setup({ seed });
    play(game, { until: ({ sector, phase }) => sector === 2 && phase === "MOVE" });
    if (game.state.sector === 2) cleared++;
  }
  assert.ok(cleared >= 38, `${cleared}/40`);
});

test("끝이 없다: 깊은 구역도 규칙이 있고 갈수록 어려워진다", () => {
  for (const difficulty of ["easy", "normal", "hard", "endless"]) {
    for (let sector = 1; sector < 200; sector++) {
      const [now, next] = [sectorPlan(difficulty, sector), sectorPlan(difficulty, sector + 1)];
      assert.ok(next.warning <= now.warning && next.warning > 300);
      assert.ok(next.move[0] <= now.move[0] && next.length >= now.length);
    }
  }
});

test("끝없는 모드는 문 앞에서 멈추지 않고 이어진다", () => {
  const { game, log } = setup({ difficulty: "endless", missions: [] });
  play(game, { until: ({ sector }) => sector >= 4 });
  assert.ok(game.state.sector >= 4);
  assert.ok(!log.some(([event]) => event === "clear"));
  assert.equal(game.state.timeLeftMs, Infinity);
});

test("경고가 끝난 직후의 움직임은 봐준다", () => {
  const { game } = setup({ missions: [] });
  while (game.state.phase !== "FREEZE") game.update(20, game.state.phase === "WARNING" ? STILL : MOVING);
  run(game, 260, MOVING);
  assert.equal(game.state.suspicion, 0);
  run(game, 60, MOVING);
  run(game, 1000, STILL);
  assert.equal(game.state.detections, 0);
});

test("순간 노이즈 한 번으로는 들키지 않는다", () => {
  const { game } = setup({ missions: [] });
  while (game.state.phase !== "FREEZE") game.update(33, STILL);
  run(game, 400, STILL);
  game.update(33, { ...STILL, level: 20 });
  run(game, 1000, STILL);
  assert.equal(game.state.detections, 0);
});

test("같은 행동이면 화면이 초당 30번이든 120번이든 결과가 비슷하다", () => {
  const distance = (dt) => {
    const { game } = setup({ seed: 7, missions: [] });
    run(game, COUNTDOWN_MS + 2800, MOVING, dt);
    return game.state.distance;
  };
  assert.ok(Math.abs(distance(33) - distance(8)) < 0.35, `${distance(33)} ${distance(8)}`);
  assert.ok(distance(8) <= MAX_SPEED * 2.8);
});

test("카메라를 가리거나 자리를 비우면 멈춤으로 치지 않고 일시정지한다", () => {
  for (const sensor of ["covered", "lost", "unstable"]) {
    const { game } = setup();
    while (game.state.phase !== "FREEZE") game.update(33, STILL);
    game.update(33, { ...STILL, sensor });
    assert.equal(game.state.phase, "PAUSED");
    assert.equal(game.state.pausedBy, sensor);
    const { survivedMs, timeLeftMs } = game.state;
    run(game, 5000, STILL);
    assert.deepEqual([game.state.survivedMs, game.state.timeLeftMs], [survivedMs, timeLeftMs]);
    game.resume();
    assert.equal(game.state.phase, "COUNTDOWN");
  }
});

test("잠깐 믿을 수 없는 값은 판정하지 않는다", () => {
  const { game } = setup();
  while (game.state.phase !== "FREEZE") game.update(33, STILL);
  run(game, 900, { ...MOVING, sensor: "ignore" });
  assert.equal(game.state.suspicion, 0);
});

test("미션을 해내면 점수를 얻고, 시간을 넘기면 들킨 것으로 친다", () => {
  const { game, log } = setup();
  play(game, { until: ({ phase }) => phase === "MISSION" });
  assert.equal(game.state.phase, "MISSION");
  run(game, 3000, { ...STILL, held: true });
  assert.equal(game.state.missions, 1);
  assert.ok(log.some(([event]) => event === "missionDone"));
  play(game, { until: ({ phase }) => phase === "MISSION" });
  const { detections } = game.state;
  run(game, 7200, STILL);
  assert.equal(game.state.missedMissions, 1);
  assert.ok(game.state.detections > detections);
});

test("정전에서는 빛이 켜지기 전에 반드시 먼저 알린다", () => {
  const { game, log } = setup({ missions: [] });
  play(game, { until: ({ sector }) => sector === 2 });
  const events = log.map(([event]) => event);
  assert.ok(events.includes("blackout"));
  events.forEach((event, i) => event === "scan" && assert.equal(events[i - 1], "cue"));
});

test("정지 반응 시간은 움직이다가 멈춘 때만 잰다", () => {
  const { game } = setup({ missions: [] });
  play(game, { reaction: 400, until: ({ freezes }) => freezes >= 2 });
  assert.ok(Math.abs(game.state.reactionMs - 400) < 80, `${game.state.reactionMs}`);
  const statue = setup({ missions: [] });
  run(statue.game, 40000, STILL);
  assert.equal(statue.game.state.reactionMs, null);
});

test("다시 시작하면 지난 기록이 남지 않는다", () => {
  const { game } = setup({ missions: [] });
  run(game, 90000, MOVING);
  assert.equal(game.state.phase, "RESULT");
  game.start({ difficulty: "normal", missions: [] });
  const { score, distance, detections, reactionMs, sector } = game.state;
  assert.deepEqual([score, distance, detections, reactionMs, sector], [0, 0, 0, null, 1]);
});

/** 어깨너비가 화면 폭의 30%인 사람. 사람의 왼쪽은 화면의 오른쪽이다. */
function person(changes = {}) {
  const pose = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
  const put = (index, x, y) => (pose[index] = { x, y, visibility: 0.95 });
  put(POSE.nose, 0.5, 0.35);
  put(POSE.leftEar, 0.56, 0.33);
  put(POSE.rightEar, 0.44, 0.33);
  put(POSE.leftShoulder, 0.65, 0.6);
  put(POSE.rightShoulder, 0.35, 0.6);
  put(POSE.leftWrist, 0.68, 0.95);
  put(POSE.rightWrist, 0.32, 0.95);
  for (const [name, [x, y]] of Object.entries(changes)) put(POSE[name], x, y);
  return pose;
}

const mission = (kind) => makeMission(kind, () => 0.3);
const matched = (pose) => CAMERA_MISSIONS.filter((kind) => poseMatches(mission(kind), pose));

test("자세마다 맞는 미션만 통과한다", () => {
  assert.deepEqual(matched(person()), []);
  assert.deepEqual(matched(person({ leftWrist: [0.72, 0.3] })), ["left-hand"]);
  assert.deepEqual(matched(person({ rightWrist: [0.38, 0.3] })), ["right-hand"]);
  assert.deepEqual(matched(person({ leftWrist: [0.72, 0.3], rightWrist: [0.28, 0.3] })), ["both-hands", "hold"]);
  assert.deepEqual(matched(person({ leftEar: [0.55, 0.37], rightEar: [0.45, 0.29] })), ["tilt-left"]);
  assert.deepEqual(matched(person({ leftEar: [0.55, 0.29], rightEar: [0.45, 0.37] })), ["tilt-right"]);
});

test("원에 손 넣기는 거울처럼 뒤집은 자리로 판정한다", () => {
  const [target] = mission("reach").targets;
  const hand = person({ leftIndex: [1 - target.x, target.y] });
  assert.ok(poseMatches(mission("reach"), hand));
  assert.ok(!poseMatches(mission("reach"), person({ leftIndex: [target.x, target.y] })));
});

test("몸을 통째로 기울인 것은 고개를 기울인 것으로 치지 않는다", () => {
  const lean = person({ leftEar: [0.55, 0.37], rightEar: [0.45, 0.29], leftShoulder: [0.62, 0.7], rightShoulder: [0.38, 0.5] });
  assert.ok(Math.abs(headTilt(lean)) < 14);
});

test("사람이 없거나 화면 밖이면 어떤 미션도 통과하지 않는다", () => {
  const ghost = person().map((point) => ({ ...point, visibility: 0.1 }));
  assert.ok(!isPresent(ghost) && !isPresent(null));
  assert.deepEqual(matched(ghost), []);
  assert.deepEqual(raisedHands(ghost), { left: false, right: false });
});

test("판정 영역은 사람을 감싸고 화면을 벗어나지 않는다", () => {
  const { x, y, width, height } = bodyRegion(person());
  assert.ok(x >= 0 && y >= 0 && x + width <= 1 && y + height <= 1);
  assert.ok(x < 0.32 && x + width > 0.68 && y < 0.3);
});

test("단추로 하는 미션도 정확한 단추만 받는다", () => {
  for (const kind of KEY_MISSIONS.filter((kind) => !["mash", "still", "code"].includes(kind))) {
    assert.equal(["left", "right", "both", null].filter((key) => keyMatches(mission(kind), key)).length, 1);
  }
});

const track = (kind, seed = 3) => {
  const made = makeMission(kind, random(seed));
  return { made, tracker: createMissionTracker(made) };
};
/** 자세를 차례로 보여 주고 마지막 답을 돌려준다. */
const show = (tracker, poses, level = 2) => {
  let reading;
  for (const pose of poses) for (let i = 0; i < 4; i++) reading = tracker.camera(60, pose, level);
  return reading;
};
const UP = person({ leftWrist: [0.72, 0.3], rightWrist: [0.28, 0.3] });

test("새 자세: 쉿, 머리에 손, X자를 서로 헷갈리지 않는다", () => {
  const face = { mouthLeft: [0.52, 0.4], mouthRight: [0.48, 0.4] };
  const hush = person({ ...face, rightWrist: [0.47, 0.5], rightIndex: [0.49, 0.42] });
  assert.deepEqual(matched(hush), ["hush"]);
  const head = person({ ...face, leftWrist: [0.6, 0.24], rightWrist: [0.4, 0.24], leftIndex: [0.54, 0.2], rightIndex: [0.46, 0.2] });
  assert.ok(matched(head).includes("hands-on-head") && !matched(head).includes("hush"));
  const cross = person({ ...face, leftWrist: [0.38, 0.62], rightWrist: [0.62, 0.62] });
  assert.deepEqual(matched(cross), ["cross"]);
  assert.ok(!matched(UP).includes("cross") && !matched(UP).includes("hands-on-head"));
});

test("피하기와 숙이기는 처음 앉은 자리와 비교한다", () => {
  const lean = (x, y = 0.35) => person({ nose: [x, y] });
  // 처음부터 치우쳐 앉았어도 거기서 움직인 만큼만 본다.
  for (const [kind, away, back] of [
    ["dodge-left", lean(0.8), lean(0.62)],
    ["dodge-right", lean(0.42), lean(0.6)],
    ["duck", lean(0.6, 0.52), lean(0.6, 0.4)],
  ]) {
    assert.equal(show(track(kind).tracker, [lean(0.6), back]).held, false, kind);
    assert.equal(show(track(kind).tracker, [lean(0.6), away]).held, true, kind);
  }
});

test("손 흔들기와 날갯짓은 가만히 들고만 있으면 세지 않는다", () => {
  const wave = (x) => person({ leftWrist: [x, 0.3] });
  assert.equal(show(track("wave").tracker, Array(20).fill(wave(0.72))).progress, 0);
  assert.equal(show(track("wave").tracker, [0.62, 0.78, 0.62, 0.78, 0.62].map(wave)).progress, 1);
  assert.equal(show(track("flap").tracker, Array(20).fill(UP)).progress, 0.2);
  assert.equal(show(track("flap").tracker, [UP, person(), UP, person(), UP]).progress, 1);
});

test("암호와 원 쫓기는 지금 원에 손이 있어야 나아간다", () => {
  const at = ({ x, y }) => person({ leftIndex: [1 - x, y] });
  const code = track("code");
  const [first, second, third] = code.made.targets;
  assert.equal(show(code.tracker, [at(second)]).progress, 0, "순서가 틀리면 세지 않는다");
  assert.equal(show(code.tracker, [at(first), at(second), at(third)]).progress, 1);
  const { tracker } = track("chase");
  for (let i = 0; i < 80; i++) {
    assert.equal(tracker.camera(33, at(tracker.target), 2).held, true);
    const { x, y, radius } = tracker.target;
    assert.ok(x > radius * 0.75 && x < 1 - radius * 0.75 && y - radius > 0 && y + radius < 1);
  }
});

test("함정에서는 움직이면 멈춤으로 쳐 주지 않는다", () => {
  assert.equal(track("still").tracker.camera(33, person(), 0.3).held, true);
  assert.equal(track("still").tracker.camera(33, person(), 3).held, false);
  assert.equal(track("still").tracker.keys(33, null, true, 0).held, false);
  assert.equal(track("still").tracker.keys(33, null, false, 0).held, true);
});

test("단추 미션: 누르고만 있으면 두드린 것이 아니고, 암호는 틀리면 처음부터다", () => {
  const press = (tracker, key) => {
    const { progress } = tracker.keys(33, key, false, 0);
    tracker.keys(33, null, false, 0);
    return progress;
  };
  const mash = track("mash");
  for (let i = 0; i < 50; i++) mash.tracker.keys(33, null, true, 1);
  assert.equal(mash.tracker.done, 1);
  mash.tracker.keys(33, null, false, 0);
  for (let i = 0; i < 9; i++) press(mash.tracker, "left");
  assert.equal(mash.tracker.done, 10);
  const { made, tracker } = track("code");
  press(tracker, made.keys[0]);
  press(tracker, ["left", "right", "both"].find((key) => key !== made.keys[1]));
  assert.equal(tracker.done, 0);
  assert.equal(made.keys.map((key) => press(tracker, key)).at(-1), 1);
});

test("미션은 고르게 나오고, 뒤의 구역에서 전부 열리고 잇달아 나온다", () => {
  assert.ok(missionPool(CAMERA_MISSIONS, 1).length < CAMERA_MISSIONS.length);
  assert.equal(missionPool(CAMERA_MISSIONS, 3).length, CAMERA_MISSIONS.length);
  for (const kind of [...CAMERA_MISSIONS, ...KEY_MISSIONS]) assert.ok(MISSION_TEXT[kind]);
  const order = [];
  let chained = 0;
  const game = createStealthGame({
    random: random(5),
    emit: (event, state) => event === "mission" && order.push([state.sector, state.mission.kind]),
  });
  game.go("TUTORIAL");
  game.start({ difficulty: "easy", missions: CAMERA_MISSIONS });
  let previous = null;
  play(game, {
    limitMs: 3e6,
    until: ({ phase, mission, sector }) => {
      if (phase === "MISSION" && previous && mission !== previous) chained++;
      previous = phase === "MISSION" ? mission : null;
      return sector >= 25;
    },
  });
  order.forEach(([, kind], i) => i && assert.notEqual(kind, order[i - 1][1]));
  assert.equal(new Set(order.map(([, kind]) => kind)).size, CAMERA_MISSIONS.length);
  assert.ok(chained > 0);
  const early = missionPool(CAMERA_MISSIONS, 1);
  assert.ok(order.filter(([sector]) => sector === 1).every(([, kind]) => early.includes(kind)));
});

const calm = { ratio: 0, outside: 0, light: 90, contrast: 40, exposure: 1 };
const sense = (reading, present, ms) => {
  const sensor = createMotionSensor();
  let state;
  for (let t = 0; t < ms; t += 33) state = sensor.update(33, reading, present);
  return state;
};

test("센서 상태: 가림, 이탈, 흔들림을 구분하고 잠깐은 봐준다", () => {
  assert.equal(sense(calm, true, 5000), "ok");
  assert.equal(sense({ ...calm, contrast: 1 }, true, 200), "ignore");
  assert.equal(sense({ ...calm, contrast: 1 }, true, 600), "covered");
  assert.equal(sense(calm, false, 1000), "ok");
  assert.equal(sense(calm, false, 1800), "lost");
  assert.equal(sense({ ...calm, exposure: 1.3 }, true, 300), "ignore");
  assert.equal(sense({ ...calm, outside: 0.5 }, true, 2000), "unstable");
});

const memory = (initial) => {
  const data = new Map(initial ? [["okto:dont-move:best", initial]] : []);
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
};
const result = (changes) => ({ ...initialState, phase: "RESULT", ...changes });

test("최고 기록은 더 높을 때만 바뀌고 난이도마다 따로 남는다", () => {
  const store = memory();
  assert.equal(saveBest(result({ score: 500 }), store).isNew, true);
  assert.equal(saveBest(result({ score: 300 }), store).isNew, false);
  assert.equal(saveBest(result({ score: 100, difficulty: "endless" }), store).isNew, true);
  assert.deepEqual([readBests(store).normal.score, readBests(store).endless.score], [500, 100]);
  assert.equal(saveBest(result({ score: 0, difficulty: "hard" }), store).isNew, false);
});

test("저장된 값이 망가졌거나 저장소가 막혀도 멈추지 않는다", () => {
  assert.deepEqual(readBests(memory("{망가짐")), {});
  assert.deepEqual(readBests(memory('{"normal":{"score":"높음"},"x":1}')), {});
  const blocked = { getItem() { throw new Error(); }, setItem() { throw new Error(); } };
  assert.equal(saveBest(result({ score: 10 }), blocked).bests.normal.score, 10);
});

test("칭호는 실제 기록과 맞아야 한다", () => {
  const title = (changes) => titleFor(result(changes)).name;
  assert.equal(title({}), "떨리는 신입 요원");
  assert.equal(title({ cleared: 4, detections: 5 }), "전설의 탈출자");
  assert.equal(title({ cleared: 1, detections: 0 }), "은신의 달인");
  assert.equal(title({ freezes: 4, detections: 0 }), "인간 조각상");
  assert.equal(title({ missions: 3, detections: 2, freezes: 5 }), "감시망 파괴자");
});
