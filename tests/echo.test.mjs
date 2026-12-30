import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sweep } from "../engines/echo/collide.ts";
import { createPilot } from "../engines/echo/pilot.ts";
import { DASHING, Echo, Recording } from "../engines/echo/recording.ts";
import { ARENA, BODY, COMBO, DASH, GRACE, HIT, MODES, MOVE, PILLAR, PROTECT, RATE, SQUEEZE, multiplier, seconds } from "../engines/echo/rules.ts";
import { World, upcoming } from "../engines/echo/world.ts";
import { FixedClock, MOST } from "../features/games/echo/clock.ts";
import { blame, daySeed, parse, title } from "../features/games/echo/records.ts";
import { createRandom } from "../engines/random.ts";

const still = { x: 0, y: 0, dash: false };
/** 보석과 장애물의 영향을 빼고 움직임만 본다. */
const bare = (mode = "pure") => {
  const world = new World({ mode, seed: 1 });
  world.gems = [];
  return world;
};
/** 정해진 자리에 서 있는 분신. */
const parked = (world, x, y, { protect = 0, armed = true } = {}) => {
  const tape = new Recording(world.rules.loop, 1);
  for (let i = 0; i < tape.length; i++) tape.write(i, x, y, 0);
  const echo = new Echo(99, tape, protect);
  echo.armed = armed;
  world.echoes.push(echo);
  return echo;
};
const wander = (seed) => {
  const random = createRandom(seed);
  let input = still;
  return (world) => {
    if (world.tick % 17 === 0) input = { x: random() * 2 - 1, y: random() * 2 - 1, dash: random() < 0.2 };
    return input;
  };
};

describe("ECHO 이동", () => {
  it("대각선도 같은 빠르기로 간다", () => {
    const speed = (input) => {
      const world = bare();
      for (let i = 0; i < 40; i++) world.step({ ...input, dash: false });
      return Math.hypot(world.vx, world.vy);
    };
    assert.ok(Math.abs(speed({ x: 1, y: 0 }) - MOVE.speed) < 0.5);
    assert.ok(Math.abs(speed({ x: 1, y: 1 }) - speed({ x: 1, y: 0 })) < 1e-6);
  });
  it("0.2초 안에 최고 속도의 90%에 닿고 떼면 멈춘다", () => {
    const world = bare();
    for (let i = 0; i < 12; i++) world.step({ x: 1, y: 0, dash: false });
    assert.ok(world.vx > MOVE.speed * 0.9);
    for (let i = 0; i < 30; i++) world.step(still);
    assert.equal(world.vx, 0);
  });
  it("벽 밖으로 나가지 않는다", () => {
    for (const shape of ["wide", "tall"]) {
      const world = new World({ mode: "practice", seed: 3, shape });
      const drive = wander(5);
      for (let i = 0; i < 6000; i++) {
        world.step(drive(world));
        assert.ok(world.x >= BODY - 2.01 && world.x <= ARENA[shape].width - BODY + 2.01);
        assert.ok(world.y >= BODY - 2.01 && world.y <= ARENA[shape].height - BODY + 2.01);
      }
    }
  });
  it("대시는 0.15초 동안 3초마다 한 번이고, 누르고 있어도 되풀이되지 않는다", () => {
    const world = bare("practice");
    const from = world.x;
    for (let i = 0; i < DASH.ticks; i++) world.step({ x: 1, y: 0, dash: true });
    assert.ok(Math.abs(world.x - from - (DASH.speed * DASH.ticks) / RATE) < MOVE.speed / RATE + 13);
    for (let i = 0; i < 400; i++) world.step({ x: -1, y: 0, dash: true });
    assert.equal(world.stats.dashes, 1);
    world.step(still);
    world.step({ x: 0, y: 0, dash: true });
    assert.equal(world.stats.dashes, 2);
    // 방향을 누르지 않으면 마지막에 간 쪽으로.
    assert.ok(world.hx < 0);
  });
});

describe("ECHO 분신", () => {
  it("10초의 움직임을 표본 600개로 한 치도 다르지 않게 되풀이한다", () => {
    const world = new World({ mode: "practice", seed: 11 });
    const drive = wander(2);
    const seen = [];
    for (let i = 0; i < 600; i++) {
      world.step(drive(world));
      seen.push([Math.fround(world.x), Math.fround(world.y), world.dashLeft > 0]);
    }
    assert.equal(world.echoes.length, 1);
    const [echo] = world.echoes;
    assert.equal(echo.tape.length, 600);
    // 태어난 순간에는 첫 표본에 서 있고, 그 뒤로 한 걸음에 표본 하나씩 간다.
    assert.deepEqual([echo.x, echo.y], seen[0].slice(0, 2));
    for (let round = 0; round < 2; round++)
      for (let i = round ? 0 : 1; i < 600; i++) {
        world.step(drive(world));
        assert.deepEqual([echo.x, echo.y], seen[i].slice(0, 2));
        assert.equal(echo.dashing, seen[i][2]);
      }
  });
  it("저마다의 10초를 따로 되풀이한다", () => {
    const world = new World({ mode: "practice", seed: 4 });
    const drive = wander(9);
    const all = [];
    for (let i = 0; i < 3000; i++) {
      // 지우기와 느리게가 끼어들지 않게 한다.
      world.item = null;
      world.step(drive(world));
      all.push(Math.fround(world.x));
      world.echoes.forEach((echo) => assert.equal(echo.x, all[(echo.id - 1) * 600 + (world.tick % 600)] ?? echo.x));
    }
    assert.equal(world.echoes.length, 5);
    assert.deepEqual(world.echoes.map(({ tape }) => tape.from), [1, 601, 1201, 1801, 2401]);
  });
  it("끝과 처음을 잇지 않고, 돌아온 뒤 0.8초는 부딪히지 않는다", () => {
    const tape = new Recording(600, 1);
    for (let i = 0; i < 600; i++) tape.write(i, i, 0, 0);
    const echo = new Echo(1, tape, 0);
    for (let i = 0; i < 599; i++) assert.equal(echo.advance(1, PROTECT), false);
    assert.equal(echo.x, 599);
    assert.equal(echo.advance(1, PROTECT), true);
    assert.equal(echo.x, 0);
    // 한 걸음 전의 자리도 처음으로 옮겨서 쓸고 지나간 길이 생기지 않는다.
    assert.equal(echo.px, 0);
    assert.equal(echo.protect, PROTECT);
  });
  it("새 분신이 내 자리에 나타나도 바로 끝나지 않는다", () => {
    const world = bare();
    for (let i = 0; i < 600 + PROTECT; i++) world.step(still);
    assert.equal(world.death, null);
    // 계속 가만히 있으면 과거의 나에게 잡힌다.
    for (let i = 0; i < GRACE + 5; i++) world.step(still);
    assert.equal(world.death.cause, "echo");
  });
  it("나타날 자리를 1.2초 앞서 알려 준다", () => {
    const world = bare();
    for (let i = 0; i < 600 - 73; i++) world.step(still);
    assert.equal(upcoming(world), null);
    world.step(still);
    assert.deepEqual({ x: upcoming(world).x, y: upcoming(world).y }, { x: world.width / 2, y: world.height / 2 });
  });
  it("느려져도 나는 그대로이고 분신만 천천히 간다", () => {
    const world = bare("practice");
    const tape = new Recording(600, 1);
    for (let i = 0; i < 600; i++) tape.write(i, 100 + i * 0.5, 60, 0);
    const echo = new Echo(9, tape, 0);
    world.echoes.push(echo);
    world.effects.slow = 100;
    for (let i = 0; i < 60; i++) world.step({ x: 1, y: 0, dash: false });
    assert.ok(Math.abs(echo.phase - 27) < 1e-6);
    assert.ok(Math.abs(world.vx - MOVE.speed) < 0.5);
  });
  it("대시 0.35초 전부터 알린다", () => {
    const tape = new Recording(600, 1);
    for (let i = 100; i < 109; i++) tape.flags[i] = DASHING;
    const echo = new Echo(1, tape, 0);
    echo.phase = 78;
    assert.equal(echo.tells(21), false);
    echo.phase = 80;
    assert.equal(echo.tells(21), true);
  });
});

describe("ECHO 충돌", () => {
  it("끝점은 떨어져 있어도 사이에서 스치면 닿은 것이다", () => {
    assert.equal(sweep(-100, 0, 200, 0, 10), 0.45);
    assert.equal(sweep(-100, 11, 200, 0, 10), -1);
    assert.equal(sweep(-100, 0, 80, 0, 10), -1);
    assert.equal(sweep(5, 0, 1, 0, 10), 0);
    assert.equal(sweep(20, 0, 0, 0, 10), -1);
    assert.equal(sweep(20, 0, 5, 0, 10), -1);
  });
  it("아주 잘게 나눠 본 답과 같다", () => {
    const random = createRandom(8);
    for (let k = 0; k < 3000; k++) {
      const [x, y, dx, dy] = [random() * 200 - 100, random() * 200 - 100, random() * 300 - 150, random() * 300 - 150];
      const t = sweep(x, y, dx, dy, 30);
      let found = -1;
      for (let i = 0; i <= 2000 && found < 0; i++) if (Math.hypot(x + (dx * i) / 2000, y + (dy * i) / 2000) <= 30) found = i / 2000;
      if (found < 0) {
        // 잘게 나눈 쪽이 놓칠 수 있는 것은 거의 스치기만 한 경우뿐이다.
        if (t >= 0) assert.ok(Math.hypot(x + dx * t, y + dy * t) > 29.999);
      } else assert.ok(Math.abs(t - found) < 0.0011, `${t} ${found}`);
    }
  });
  it("대시로 스쳐 지나가는 동안에는 부딪히지 않고, 걸어가면 부딪힌다", () => {
    const run = (dash) => {
      const world = bare("classic");
      parked(world, world.x + 90, world.y);
      for (let i = 0; i < 30; i++) world.step({ x: 1, y: 0, dash: dash && i > 1 });
      return world;
    };
    assert.equal(run(true).death, null);
    const { death, x } = run(false);
    assert.equal(death.cause, "echo");
    assert.ok(Math.abs(Math.hypot(death.x - (ARENA.wide.width / 2 + 90), 0) - HIT * 2) < 0.01, `${death.x} ${x}`);
  });
  it("몇 초 전의 나인지 정확히 센다", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const world = new World({ mode: "pure", seed });
      const pilot = createPilot({ delay: 14 });
      const past = [];
      while (!world.death && world.tick < 9000) {
        world.step(pilot(world));
        past.push([world.x, world.y]);
      }
      const { ago, echo } = world.death;
      const then = past[world.tick - 1 - Math.round(ago * RATE)];
      assert.ok(Math.hypot(then[0] - echo.x, then[1] - echo.y) < 0.001);
      assert.equal(blame(world), `${Math.round(ago)}초 전의 당신에게 잡혔어요`);
    }
  });
  it("보호막은 한 번을 막고, 끝난 뒤에도 겹친 분신에게 바로 잡히지 않는다", () => {
    const world = bare("classic");
    world.shield = true;
    const echo = parked(world, world.x, world.y);
    world.step(still);
    assert.equal(world.shield, false);
    while (world.immune > 0) world.step(still);
    for (let i = 0; i < GRACE - 1; i++) world.step(still);
    assert.equal(world.death, null);
    assert.equal(echo.armed, false);
    for (let i = 0; i < 5; i++) world.step(still);
    assert.ok(world.death);
  });
  it("한 번 스친 것은 한 번만 센다", () => {
    const world = bare("classic");
    parked(world, world.x + 200, world.y + HIT * 2 + 8);
    for (let i = 0; i < 90; i++) world.step({ x: 1, y: 0, dash: false });
    assert.equal(world.stats.near, 1);
    assert.equal(world.death, null);
    // 곁에 가만히 서 있으면 점수가 되지 않는다.
    const lazy = bare("classic");
    parked(lazy, lazy.x, lazy.y + HIT * 2 + 8);
    for (let i = 0; i < 300; i++) lazy.step(still);
    assert.equal(lazy.stats.near, 0);
  });
});

describe("ECHO 보석과 아이템", () => {
  it("보석과 아이템은 언제나 닿을 수 있는 자리에 나온다", () => {
    for (const shape of ["wide", "tall"])
      for (let seed = 1; seed <= 25; seed++) {
        const world = new World({ mode: "classic", seed, shape });
        const pilot = createPilot({ delay: 5 });
        for (let i = 0; i < 6000 && !world.death; i++) {
          world.step(pilot(world));
          for (const thing of [...world.gems, ...(world.item ? [world.item] : [])]) {
            if (thing.age > 1 || world.effects.magnet) continue;
            const edge = Math.min(thing.x, thing.y, world.width - thing.x, world.height - thing.y);
            assert.ok(edge >= BODY + (world.inset ? SQUEEZE.depth : 0));
            for (const pillar of world.pillars) assert.ok(Math.hypot(pillar.x - thing.x, pillar.y - thing.y) > PILLAR + 12);
          }
        }
      }
  });
  it("콤보는 네 번마다 배수가 오르고 다섯 배에서 멈춘다", () => {
    assert.deepEqual([0, 3, 4, 8, 12, 16, 99].map(multiplier), [1, 1, 2, 3, 4, 5, 5]);
    const world = bare();
    world.gems = [{ id: 1, kind: "gem", x: world.x, y: world.y, left: Infinity, age: 0 }];
    world.step(still);
    assert.equal(world.score, 100);
    assert.equal(world.combo, 1);
    for (let i = 0; i < COMBO.ticks; i++) {
      world.gems = [];
      world.step(still);
    }
    assert.equal(world.combo, 0);
  });
  it("지우기는 가장 오래된 분신을 없앤다", () => {
    const world = new World({ mode: "practice", seed: 2 });
    const drive = wander(3);
    while (world.echoes.length < 3) world.step(drive(world));
    const [oldest, second] = world.echoes;
    world.item = { kind: "erase", x: world.x, y: world.y, left: 100, age: 0 };
    world.step(still);
    assert.ok(!world.echoes.includes(oldest));
    assert.equal(world.echoes[0], second);
  });
  it("퓨어에는 아이템도 대시도 장애물도 없다", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const world = new World({ mode: "pure", seed });
      const pilot = createPilot({ delay: 4 });
      while (!world.death && world.tick < 7200) {
        world.step({ ...pilot(world), dash: true });
        assert.ok(!world.item && !world.pillars.length && !world.zones.length && !world.inset);
      }
      assert.equal(world.stats.dashes, 0);
    }
  });
  it("위험한 바닥은 2초 동안 해를 끼치지 않는다", () => {
    const world = bare("classic");
    world.zones.push({ x: world.x, y: world.y, r: 80, warn: seconds(2), live: 60 });
    for (let i = 0; i < seconds(2) - 1; i++) world.step(still);
    assert.equal(world.death, null);
    world.step(still);
    assert.equal(world.death.cause, "zone");
  });
});

describe("ECHO 시간", () => {
  it("같은 씨앗과 같은 입력이면 같은 판이다", () => {
    for (const mode of MODES) {
      const run = () => {
        const world = new World({ mode, seed: 77 });
        const pilot = createPilot({ delay: 9 });
        while (!world.death && world.tick < 5000) world.step(pilot(world));
        return [world.tick, world.score, world.x, world.y, world.stats];
      };
      assert.deepEqual(run(), run());
    }
  });
  it("30, 60, 120, 144번 그려도 같은 시간에 같은 자리다", () => {
    const run = (fps) => {
      const world = new World({ mode: "practice", seed: 5 });
      const clock = new FixedClock();
      const drive = wander(6);
      for (let i = 0; i < fps * 20; i++) for (let n = clock.advance(1 / fps); n > 0; n--) if (world.tick < 1190) world.step(drive(world));
      return [world.tick, world.x, world.y, world.score];
    };
    const sixty = run(60);
    for (const fps of [30, 120, 144, 47]) assert.deepEqual(run(fps), sixty, `${fps}fps`);
  });
  it("오래 멈췄다 돌아와도 밀린 시간을 몰아서 계산하지 않는다", () => {
    const clock = new FixedClock();
    assert.equal(clock.advance(5), MOST);
    assert.equal(clock.advance(0), 0);
    assert.equal(clock.advance(1 / 60), 1);
  });
  it("시각이 0.1ms로 반올림되어도 60Hz 화면에서는 한 장면에 꼭 한 걸음이 돈다", () => {
    const clock = new FixedClock();
    let last = 0;
    for (let frame = 1; frame <= 3600; frame++) {
      const now = Math.round((frame / 60) * 10_000) / 10_000;
      assert.equal(clock.advance(now - last), 1, `${frame}번째 장면`);
      assert.ok(clock.alpha >= 0 && clock.alpha < 1);
      last = now;
    }
  });
  it("분신이 200명이어도 한 걸음은 짧다", () => {
    const world = new World({ mode: "practice", seed: 5 });
    const drive = wander(1);
    while (world.echoes.length < 200) world.step(drive(world));
    const began = performance.now();
    for (let i = 0; i < 1200; i++) world.step(drive(world));
    const each = (performance.now() - began) / 1200;
    assert.ok(each < 1, `${each}ms`);
  });
});

describe("ECHO 기록", () => {
  it("깨진 저장 값은 버리고 아는 것만 읽는다", () => {
    for (const text of [null, "", "{", "[]", '{"version":2}', '{"version":1,"best":{"classic":{"score":-1,"time":3}}}']) assert.deepEqual(parse(text).best, {});
    const good = parse('{"version":1,"best":{"classic":{"score":900,"time":31.5},"nope":{"score":1,"time":1}},"settings":{"volume":9,"hand":"left","hints":false}}');
    assert.deepEqual(good.best, { classic: { score: 900, time: 31.5 } });
    assert.deepEqual(good.settings, { hand: "left", hints: false });
  });
  it("날마다 씨앗이 다르고 같은 날에는 같다", () => {
    assert.equal(daySeed("2026-12-31"), daySeed("2026-12-31"));
    assert.notEqual(daySeed("2026-12-31"), daySeed("2027-01-01"));
  });
  it("칭호는 실제로 한 일로만 정한다", () => {
    const world = (tick, stats) => ({ tick, time: tick / 60, stats: { gems: 0, near: 0, items: 0, corner: 0, echoes: 0, ...stats } });
    assert.equal(title(world(6100, {})).name, "시공간 도망자");
    assert.equal(title(world(1800, { near: 7 })).name, "아슬아슬한 생존자");
    assert.equal(title(world(1800, { corner: 900 })).name, "구석의 은둔자");
    assert.equal(title(world(700, {})).name, "과거에 발목 잡힌 사람");
  });
});
