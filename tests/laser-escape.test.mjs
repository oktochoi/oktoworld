import assert from "node:assert/strict";
import test from "node:test";
import { KIND, beamsAt, ceaseAt, fireAt, gapAt, goneAt, isTask, makeAttack, refuge, stageOf } from "../engines/laser/attacks.ts";
import { J, MODEL, N, Tracker, clearance, defaultFit, handOf, headOf, makeBody, plausible, pose } from "../engines/laser/body.ts";
import { BOSSES, ROOMS, roomAt } from "../engines/laser/bosses.ts";
import { Dodger } from "../engines/laser/bots.ts";
import { Calibration } from "../engines/laser/calibrate.ts";
import { Ema, Kalman, MovingAverage, OneEuro } from "../engines/laser/filters.ts";
import { Game, LIVES, titleOf } from "../engines/laser/game.ts";
import { closest, crosses, pointSegment, segmentPolygon, segmentSegment } from "../engines/laser/geometry.ts";
import { HOLD, ITEMS } from "../engines/laser/items.ts";
import { matched, procrustes, similarity } from "../engines/laser/match.ts";
import { fair } from "../engines/laser/solver.ts";
import { createRandom } from "../engines/random.ts";
import { TimeMap } from "../features/games/laser-escape/time-map.ts";
import { parse } from "../features/games/laser-escape/records.ts";

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} ≉ ${b}`);
const KINDS = Object.keys(KIND);
const make = (kind, extra = {}) => makeAttack({ id: 1, kind, side: 1, born: 0, hard: 0.5, fit: defaultFit(), random: createRandom(5), ...extra });

// ── 기하
test("점과 선분: 가운데, 끝, 길이 0", () => {
  near(pointSegment(0, 1, -1, 0, 1, 0), 1);
  near(pointSegment(3, 4, 0, 0, 0, 0), 5);
  near(pointSegment(4, 4, -1, 0, 1, 0), 5);
  near(closest(0.5, 9, 0, 0, 1, 0), 0.5);
  near(closest(-3, 9, 0, 0, 1, 0), 0);
});
test("두 선분의 거리를 촘촘히 찍은 점과 견준다", () => {
  const random = createRandom(11);
  const r = () => random() * 4 - 2;
  for (let i = 0; i < 200; i++) {
    const [ax, ay, bx, by, cx, cy, dx, dy] = Array.from({ length: 8 }, r);
    let brute = Infinity;
    for (let s = 0; s <= 1; s += 0.002) brute = Math.min(brute, pointSegment(ax + (bx - ax) * s, ay + (by - ay) * s, cx, cy, dx, dy));
    const exact = segmentSegment(ax, ay, bx, by, cx, cy, dx, dy);
    assert.ok(exact <= brute + 1e-9 && brute - exact < 0.03, `${exact} ${brute}`);
  }
});
test("엇갈리면 0, 나란하거나 한 점이어도 계산된다", () => {
  assert.equal(crosses(-1, 0, 1, 0, 0, -1, 0, 1), true);
  near(segmentSegment(-1, 0, 1, 0, 0, -1, 0, 1), 0);
  near(segmentSegment(0, 0, 1, 0, 0, 1, 1, 1), 1);
  near(segmentSegment(0, 0, 0, 0, 3, 4, 3, 4), 5);
});
test("다각형 안에 든 선분은 닿은 것이다", () => {
  const box = [-1, -1, 1, -1, 1, 1, -1, 1];
  assert.ok(segmentPolygon(-0.2, 0, 0.2, 0, box) <= 0);
  near(segmentPolygon(3, -1, 3, 1, box), 2);
});

// ── 필터
test("필터는 가만히 있는 값의 떨림을 줄이고 결국 참값에 닿는다", () => {
  for (const filter of [new MovingAverage(5), new Ema(0.4), new OneEuro(), new Kalman()]) {
    const random = createRandom(3);
    let rough = 0;
    let smooth = 0;
    for (let i = 0; i < 300; i++) {
      const x = 1 + (random() - 0.5) * 0.02;
      const y = filter.push(x, i / 30);
      if (i < 100) continue;
      rough += (x - 1) ** 2;
      smooth += (y - 1) ** 2;
    }
    assert.ok(smooth < rough * 0.85, `${filter.constructor.name} ${smooth / rough}`);
  }
});
test("One Euro는 빠를 때 EMA보다 덜 늦는다", () => {
  const [euro, ema] = [new OneEuro(1.6, 1.1), new Ema(0.25)];
  let [a, b] = [0, 0];
  for (let i = 0; i < 40; i++) {
    const x = Math.min(1, i / 8);
    a += Math.abs(euro.push(x, i / 30) - x);
    b += Math.abs(ema.push(x, i / 30) - x);
  }
  assert.ok(a < b * 0.7, `${a} ${b}`);
});

// ── 좌표
const points = (over = {}) => {
  const list = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.99, presence: 0.99 }));
  const put = (i, x, y, v = 0.99) => Object.assign(list[i], { x, y, visibility: v });
  put(0, 0.5, 0.35); put(7, 0.54, 0.34); put(8, 0.46, 0.34);
  put(11, 0.6, 0.6); put(12, 0.4, 0.6); put(13, 0.64, 0.8); put(14, 0.36, 0.8); put(15, 0.6, 0.75); put(16, 0.4, 0.75);
  for (const i of [23, 24, 25, 26, 27, 28]) put(i, 0.5, 0.98, 0.1);
  for (const [i, p] of Object.entries(over)) Object.assign(list[i], p);
  return list;
};
const shift = (list, dx, dy = 0) => list.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
test("거울처럼 뒤집는다: 사진에서 왼쪽으로 가면 화면에서 오른쪽", () => {
  const tracker = new Tracker();
  const fit = { unit: 0.2667, x: 0.6667, y: 0.6 };
  const a = headOf(tracker.push(points(), 4 / 3, fit, 1));
  const other = new Tracker();
  const b = headOf(other.push(shift(points(), -0.1), 4 / 3, fit, 1));
  assert.ok(b[0] > a[0]);
  near(b[0] - a[0], (0.1 * (4 / 3)) / 0.2667, 1e-6);
  // 모델의 왼쪽(11)은 거울 화면에서도 왼쪽에 있다.
  assert.ok(tracker.body.p[J.shoulderL * 2] < tracker.body.p[J.shoulderR * 2]);
});
test("영상 비율이 달라도 같은 몸은 같은 좌표가 된다", () => {
  const at = (aspect) => {
    const list = points().map((p) => ({ ...p, x: 0.5 + ((p.x - 0.5) * (4 / 3)) / aspect }));
    const c = new Calibration(false);
    for (let i = 0; i < 90 && c.step !== "left"; i++) c.push(list, aspect, 1 + i / 30);
    assert.equal(c.step, "left");
    return Array.from(c.fit.rest);
  };
  at(4 / 3).forEach((v, i) => near(v, at(9 / 16 * 1.6)[i], 1e-6));
});
test("가려진 관절은 판정에 쓰지 않고 그리기에서만 옅어진다", () => {
  const tracker = new Tracker();
  const fit = defaultFit();
  tracker.push(points(), 4 / 3, fit, 1);
  const body = tracker.push(points({ 15: { visibility: 0.2 } }), 4 / 3, fit, 1.1);
  assert.equal(handOf(body, "L"), null);
  assert.ok(tracker.faint[J.wristL] > 0.5);
  tracker.push(null, 4 / 3, fit, 1.6);
  assert.equal(tracker.faint[J.wristL], 0);
  assert.equal(clearance(body, { ax: -9, ay: 0, bx: 9, by: 0, r: 1 }, 8) < 0, body.c[J.wristR] > 0.5);
});
test("몸이 접히거나 뒤집힌 자세는 신뢰도가 높아도 믿지 않는다", () => {
  const body = pose(defaultFit(), 0, 0, "rest", makeBody());
  assert.equal(plausible(body), true);
  const bent = makeBody();
  bent.p.set(body.p);
  bent.c.fill(0.97);
  bent.p[J.shoulderL * 2] = bent.p[J.shoulderR * 2] - 0.1;
  assert.equal(plausible(bent), false);
  const under = makeBody();
  under.p.set(body.p);
  under.c.fill(0.97);
  under.p[1] = 0.4;
  assert.equal(plausible(under), false);
});
test("카메라의 시각을 느려진 판의 시각으로 옮긴다", () => {
  const map = new TimeMap();
  for (let i = 0; i <= 10; i++) map.push(1000 + i * 16, 5 + i * 0.008);
  near(map.at(1080), 5.04);
  near(map.at(1088), 5.044);
  assert.equal(map.at(900), null);
  near(map.at(9999), 5.08);
});

// ── 충돌
test("쉬는 몸에서 머리, 몸통, 팔, 손을 따로 가려 맞힌다", () => {
  const fit = defaultFit();
  const body = pose(fit, 0, 0, "rest", makeBody());
  const out = { gap: 0, part: "head", x: 0, y: 0 };
  const beam = (x, r = 0.05) => ({ ax: x, ay: -4, bx: x, by: -0.4, r });
  assert.ok(clearance(body, beam(0), 1, out) < 0);
  assert.equal(out.part, "head");
  assert.ok(clearance(body, beam(0.6), 1) > 0);
  const [hx, hy] = handOf(body, "R");
  const flat = { ax: hx - 0.05, ay: hy, bx: hx + 3, by: hy, r: 0.05 };
  assert.ok(clearance(body, flat, 8, out) < 0);
  assert.equal(out.part, "hands");
  assert.ok(clearance(body, flat, 1) > 0, "머리만 보면 안 맞는다");
});

// ── 공격
test("단계는 정해진 순서로 지나가고 켜지기 전에는 판정하지 않는다", () => {
  for (const kind of KINDS) {
    const a = make(kind);
    const seen = [];
    for (let t = 0; t < goneAt(a) + 0.1; t += 0.005) {
      const s = stageOf(a, t);
      if (seen.at(-1) !== s) seen.push(s);
      assert.equal(s === "ACTIVE", t >= fireAt(a) && t < ceaseAt(a), `${kind} ${t}`);
    }
    assert.deepEqual(seen, ["SPAWN", "WARNING", "TARGET_LOCK", "ACTIVE", "RECOVERY", "DISAPPEAR", "DONE"]);
  }
});
test("모든 공격은 가만히 있으면 맞고, 편한 범위 안에서 피할 수 있다", () => {
  for (const stand of [false, true]) {
    const fit = defaultFit(stand);
    const random = createRandom(21);
    for (const kind of KINDS) {
      if (kind === "low" && !stand) continue;
      for (let i = 0; i < 12; i++) {
        const a = makeAttack({ id: 1, kind, side: i % 2 ? 1 : -1, born: 0, hard: (i % 4) / 4, fit, random });
        assert.ok(fair([a], fit, 0), `${kind} 못 피함`);
        const still = pose(fit, 0, 0, "rest", makeBody());
        let gap = isTask(kind) ? -Infinity : Infinity;
        for (let t = fireAt(a); t <= ceaseAt(a); t += 0.01) gap = isTask(kind) ? Math.max(gap, gapAt(a, still, t)) : Math.min(gap, gapAt(a, still, t));
        assert.ok(gap < 0, `${kind} 가만히 있어도 안전`);
      }
    }
  }
});
test("필요한 만큼만 움직여도 여유가 남는다", () => {
  const fit = defaultFit();
  const random = createRandom(9);
  for (const kind of ["sweep", "over", "barrier", "diagonal", "cross", "rotate", "gate"]) {
    for (let i = 0; i < 20; i++) {
      const a = makeAttack({ id: 1, kind, side: i % 2 ? 1 : -1, born: 0, hard: i / 20, fit, random });
      const down = kind === "over" || kind === "barrier";
      const body = pose(fit, down ? 0 : a.side * a.need, down ? a.need : 0, "rest", makeBody());
      let gap = Infinity;
      for (let t = fireAt(a); t <= ceaseAt(a); t += 0.005) gap = Math.min(gap, gapAt(a, body, t));
      assert.ok(gap > 0.03, `${kind} ${gap}`);
    }
  }
});
test("피할 자리는 잰 범위를 넘지 않는다", () => {
  const fit = { ...defaultFit(), left: 0.36, right: 0.5 };
  const random = createRandom(4);
  for (const kind of KINDS) for (const side of [-1, 1]) for (let i = 0; i < 10; i++) {
    const a = makeAttack({ id: 1, kind, side, born: 0, hard: 0.99, fit, random });
    assert.ok(Math.abs(refuge(a)[0]) <= (side < 0 ? fit.left : fit.right) + 1e-9);
  }
});

// ── 판정
const still = (game, at, lean = 0) => Object.assign(pose(game.fit, lean, 0, "rest", makeBody()), { at });
const only = (game, kind) => {
  game.watches = [];
  game.nextAt = Infinity;
  return game.launch(kind, {});
};
const run = (game, attack, bodyAt, step = 1 / 60, seeEvery = 2) => {
  let k = 0;
  while (game.time < goneAt(attack) + 1.3 && game.status === "play") {
    game.update(step);
    if (k++ % seeEvery === 0) game.sense(bodyAt(game.time - 0.08));
  }
};
test("0.08초 늦게 온 모습도 그때의 빛으로 판정한다", () => {
  for (const seeEvery of [1, 3, 6]) {
    const game = new Game({ mode: "classic", fit: defaultFit(), seed: 3 });
    const a = only(game, "sweep");
    // 빛이 닿기 직전에 피한 사람은 산다.
    run(game, a, (t) => still(game, t, t > fireAt(a) - 0.05 ? a.side : 0), 1 / 60, seeEvery);
    assert.equal(game.lives, LIVES, `${seeEvery}장마다`);
    assert.equal(game.stats.dodged, 1);
  }
});
test("추론이 10fps여도 그 사이를 지나간 빛을 놓치지 않는다", () => {
  const game = new Game({ mode: "classic", fit: defaultFit(), seed: 3 });
  const a = only(game, "over");
  // 칼날이 머리 위를 지나는 동안에만 잠깐 낮추지 않은 사람
  run(game, a, (t) => still(game, t), 1 / 60, 6);
  assert.equal(game.lives, LIVES - 1);
  const [hit] = game.events.filter((e) => e.type === "hit");
  assert.equal(hit.part, "head");
});
test("한 공격은 한 번만 다치게 하고 한 번만 점수를 준다", () => {
  const game = new Game({ mode: "classic", fit: defaultFit(), seed: 8 });
  const a = only(game, "sweep");
  run(game, a, (t) => still(game, t));
  assert.equal(game.lives, LIVES - 1);
  assert.equal(game.stats.score, 0);
  const b = only(game, "sweep");
  run(game, b, (t) => still(game, t, b.side));
  assert.equal(game.events.filter((e) => e.type === "dodge").length, 1);
  assert.ok(game.stats.score >= 100);
});
test("몸을 한 번도 못 봤으면 맞은 것도 피한 것도 아니다", () => {
  const game = new Game({ mode: "classic", fit: defaultFit(), seed: 8 });
  const a = only(game, "sweep");
  while (game.time < goneAt(a) + 1.5) game.update(1 / 60);
  assert.equal(game.lives, LIVES);
  assert.equal(game.stats.dodged, 0);
});
test("보호막은 한 번 막고 사라지고, 투명 인간은 통과한다", () => {
  const game = new Game({ mode: "classic", fit: defaultFit(), seed: 8 });
  game.use("shield", 0, 0);
  run(game, only(game, "sweep"), (t) => still(game, t));
  assert.equal(game.lives, LIVES);
  assert.equal(game.effects.shield, undefined);
  game.effects.ghost = 30;
  run(game, only(game, "sweep"), (t) => still(game, t));
  assert.equal(game.lives, LIVES);
});
test("정지와 느린 시간은 레이저의 시계만 늦춘다", () => {
  const game = new Game({ mode: "classic", fit: defaultFit(), seed: 8 });
  game.effects.slow = ITEMS.slow.seconds;
  for (let i = 0; i < 60; i++) game.update(1 / 60);
  near(game.time, 0.6, 0.02);
  near(game.stats.time, 1, 0.001);
});
test("한 장만 튄 손으로는 아이템을 얻지 못한다", () => {
  const game = new Game({ mode: "classic", fit: defaultFit(), seed: 8 });
  game.nextAt = Infinity;
  const orb = { kind: "item", id: "double", x: 0.9, y: -0.6, left: 9, held: 0, seen: 0 };
  game.orbs.push(orb);
  const reach = (t) => Object.assign(pose(game.fit, 0, 0, [NaN, NaN, 0.88, -0.48], makeBody()), { at: t });
  const see = (on) => {
    game.update(1 / 30);
    game.sense(on ? reach(game.time) : still(game, game.time));
  };
  for (let i = 0; i < 40; i++) see(i % 6 === 0);
  assert.equal(game.stats.items, 0);
  for (let i = 0; i < Math.ceil(HOLD * 30) + 2; i++) see(true);
  assert.equal(game.stats.items, 1);
  assert.ok(game.effects.double > 0);
});

// ── 보스와 판의 흐름
test("보스는 공격을 마치면 핵을 내놓고, 핵을 모두 맞히면 쓰러진다", () => {
  for (const spec of BOSSES) {
    const game = new Game({ mode: "boss", fit: defaultFit(), seed: 5 });
    game.enter(spec.id, 0);
    const dodger = new Dodger(createRandom(1), 0.3, 0);
    let rage = false;
    for (let i = 0; i < 60 * 240 && game.stats.bosses === 0; i++) {
      game.update(1 / 60);
      if (i % 2 === 0) game.sense(dodger.step(game, 1 / 30));
      game.lives = LIVES;
      rage ||= !!game.boss?.raged;
    }
    assert.equal(game.stats.bosses, 1, spec.id);
    assert.ok(rage, `${spec.id} 분노`);
    assert.ok(game.stats.score >= 2000);
  }
});
test("요원 임무는 열 구역 뒤로도 끝없이 이어진다", () => {
  assert.equal(ROOMS.length, 10);
  for (let i = 0; i < 60; i++) {
    const room = roomAt(i);
    assert.ok(room.count >= 5 && room.kinds.every((k) => k in KIND), room.name);
  }
});
test("같은 씨앗과 같은 몸이면 같은 판이다", () => {
  const play = (seed) => {
    const game = new Game({ mode: "party", fit: defaultFit(), seed });
    const dodger = new Dodger(createRandom(2));
    for (let i = 0; i < 60 * 60 && game.status === "play"; i++) {
      game.update(1 / 60);
      if (i % 2) game.sense(dodger.step(game, 1 / 30));
    }
    return JSON.stringify([game.stats, game.lives]);
  };
  assert.equal(play(77), play(77));
  assert.notEqual(play(77), play(78));
});
test("다시 보기는 마지막 몇 초의 몸과 맞은 자리를 담는다", () => {
  const game = new Game({ mode: "classic", fit: defaultFit(), seed: 8 });
  game.lives = 1;
  const a = only(game, "sweep");
  run(game, a, (t) => still(game, t));
  assert.equal(game.status, "over");
  const { bodies, attacks, hit } = game.trace(3);
  assert.ok(bodies.length > 20 && bodies.at(-1).at - bodies[0].at <= 3.01);
  assert.ok(attacks.includes(a));
  assert.equal(hit.attack, a);
  assert.ok(hit.at >= fireAt(a) && hit.at <= ceaseAt(a));
  assert.ok(gapAt(a, still(game, 0), hit.at) < 0);
});
test("연습은 레이저 하나로 끝나고 보스가 나오지 않는다", () => {
  const game = new Game({ mode: "classic", fit: defaultFit(), seed: 7, tutorial: true });
  for (let i = 0; i < 60 * 20; i++) {
    game.update(1 / 60);
    if (i % 2) game.sense(still(game, game.time, 1));
  }
  assert.equal(Object.values(game.stats.faced).reduce((x, y) => x + y, 0), 1);
  assert.equal(game.boss, null);
});

// ── 자세
test("자세 점수는 자리와 크기가 달라도 같고, 다른 자세에서 떨어진다", () => {
  const fit = defaultFit();
  const up = pose(fit, 0, 0, "up", makeBody());
  const moved = makeBody();
  moved.c.set(up.c);
  for (let i = 0; i < N; i++) {
    moved.p[i * 2] = up.p[i * 2] * 1.4 + 0.3;
    moved.p[i * 2 + 1] = up.p[i * 2 + 1] * 1.4 - 0.2;
  }
  near(similarity(moved, up).score, 1, 0.02);
  const others = ["rest", "left", "right", "out"].map((arms) => similarity(pose(fit, 0, 0, arms, makeBody()), up).score);
  assert.ok(Math.max(...others) < 0.62, `${others}`);
});
test("프로크루스테스는 돌리고 키우고 옮긴 도형의 차이를 0으로 만든다", () => {
  const a = [0, 0, 1, 0, 1, 2, -1, 1];
  const [s, c] = [Math.sin(0.7), Math.cos(0.7)];
  const b = [];
  for (let i = 0; i < 8; i += 2) b.push(3 * (a[i] * c - a[i + 1] * s) + 5, 3 * (a[i] * s + a[i + 1] * c) - 2);
  const out = procrustes(a, b);
  near(typeof out === "number" ? out : out.distance ?? out.error ?? out.d, 0, 1e-6);
});

// ── 캘리브레이션
test("작게 움직인 사람에게는 작은 범위를 그대로 준다", () => {
  const c = new Calibration(false);
  let t = 1;
  const feed = (seconds, dx = () => 0, dy = 0) => {
    for (let i = 0; i < seconds * 30; i++) c.push(shift(points(), dx(i / 30), dy), 4 / 3, (t += 1 / 30));
  };
  feed(2.4);
  assert.equal(c.step, "left");
  // 화면 왼쪽은 사진의 오른쪽이다. 어깨너비의 0.45배만 간다.
  const small = (0.45 * 0.2667) / (4 / 3);
  feed(1.4, (s) => small * Math.sin(Math.min(1, s / 1.4) * Math.PI));
  assert.equal(c.step, "right");
  feed(1.4, (s) => -small * Math.sin(Math.min(1, s / 1.4) * Math.PI));
  assert.equal(c.step, "down");
  c.next();
  c.next();
  assert.equal(c.step, "done");
  assert.ok(c.fit.left > 0.34 && c.fit.left < 0.46, `${c.fit.left}`);
  assert.ok(c.fit.right > 0.34 && c.fit.right < 0.46, `${c.fit.right}`);
});
test("너무 멀거나 가깝거나 벗어나면 그 까닭을 알린다", () => {
  const see = (list, stand = false) => {
    const c = new Calibration(stand);
    c.push(list, 4 / 3, 1);
    c.push(list, 4 / 3, 1.03);
    return c.problem;
  };
  const scale = (k) => points().map((p) => ({ ...p, x: 0.5 + (p.x - 0.5) * k, y: 0.5 + (p.y - 0.5) * k }));
  assert.equal(see(null), "away");
  assert.equal(see(scale(0.4)), "far");
  assert.equal(see(scale(2.6)), "near");
  assert.equal(see(shift(points(), 0.3)), "edge");
  assert.equal(see(points(), true), "legs");
  assert.equal(see(points()), null);
  assert.equal(MODEL.length, N);
});

// ── 기록과 칭호
test("칭호는 기록에서만 나온다", () => {
  const base = { time: 0, score: 0, dodged: 0, perfect: 0, near: 0, combo: 0, items: 0, bosses: 0, hits: {}, faced: {}, left: 0, right: 0, reactions: [], poses: [], level: 1 };
  assert.equal(titleOf(base).name, "막 들어온 신입");
  assert.equal(titleOf({ ...base, dodged: 3 }).name, "위기 탈출 전문가");
  assert.equal(titleOf({ ...base, bosses: 3 }).name, "전설의 비밀요원");
  assert.equal(titleOf({ ...base, dodged: 41 }).name, "레이저 지배자");
  assert.equal(titleOf({ ...base, dodged: 12, near: 5 }).name, "아슬아슬한 생존자");
  assert.equal(titleOf({ ...base, dodged: 12, reactions: Array(6).fill(0.3) }).name, "반사신경 장인");
  assert.equal(titleOf({ ...base, dodged: 10, perfect: 6 }).name, "인간 고무줄");
});
test("깨지거나 꾸민 기록은 버린다", () => {
  assert.deepEqual(parse("{"), { version: 1, plays: 0, trained: false, best: {} });
  const out = parse(JSON.stringify({ version: 1, plays: 3.7, trained: true, best: { classic: { score: 10, time: 5, level: 2 }, agent: { score: "9" }, hack: { score: 1, time: 1, level: 1 } }, settings: { look: "x-ray", volume: 9, calm: true }, joints: [1, 2] }));
  assert.deepEqual(out, { version: 1, plays: 3, trained: true, best: { classic: { score: 10, time: 5, level: 2 } }, settings: { calm: true } });
});
test("빛의 식은 같은 시각에 늘 같은 자리를 돌려준다", () => {
  const a = make("rotate");
  const [x, y] = [[], []];
  beamsAt(a, 1.9, x);
  beamsAt(a, 3, y);
  beamsAt(a, 1.9, y);
  assert.deepEqual(x, y);
});

test("맞은 팔만 골라 짚는다", () => {
  const fit = defaultFit();
  const goal = pose(fit, 0, 0, "up", makeBody());
  assert.deepEqual([...matched(goal, goal)].sort(), ["foreL", "foreR", "neck", "upperL", "upperR"]);
  const half = matched(pose(fit, 0, 0, "left", makeBody()), goal);
  assert.ok(half.has("neck") && half.has("foreL") && !half.has("foreR"));
  assert.equal(matched(makeBody(), goal).size, 0);
});
