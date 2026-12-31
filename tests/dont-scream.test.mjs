import assert from "node:assert/strict";
import test from "node:test";
import { createRandom } from "../engines/random.ts";
import { Bot } from "../engines/scream/bots.ts";
import { SCARES } from "../engines/scream/events.ts";
import { DT, Game, HARDNESS, STILL, titleOf } from "../engines/scream/game.ts";
import { DOOR, WALL, byDistance, hear, spread } from "../engines/scream/hearing.ts";
import { reachable, scatter } from "../engines/scream/items.ts";
import { DEFAULT_PROFILE, GATE, Gauge, HOP, danger, measureLeak, peak, readVoice, rms, roomTrouble, summarize, toDb } from "../engines/scream/level.ts";
import { DOORS, HIDES, ROOMS, SPOTS, W, facility } from "../engines/scream/map.ts";
import { route, settle, walls } from "../engines/scream/nav.ts";
import { LIVES, Vigil, rank, shuffler } from "../engines/scream/vigil.ts";
import { better, parse } from "../features/games/dont-scream/records.ts";

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} ≉ ${b}`);
const RATE = 48000;
const S = HOP / RATE;
const hop = (db) => ({ rms: 10 ** (db / 20), peak: 10 ** (db / 20) * 2, seconds: S });
const feed = (g, db, seconds, out = 0) => {
  for (let t = 0; t < seconds; t += S) g.push(typeof db === "function" ? hop(db(t)) : hop(db), out);
  return g.value;
};
const all = () => false;

// ── 소리의 크기
test("사인파의 RMS는 진폭을 √2로 나눈 값이고 꽉 찬 사인파는 -3.01dBFS다", () => {
  const wave = Float32Array.from({ length: RATE }, (_, i) => Math.sin((2 * Math.PI * 440 * i) / RATE));
  near(rms(wave), Math.SQRT1_2, 1e-6);
  near(toDb(rms(wave)), -3.0103, 1e-3);
  near(peak(wave), 1, 1e-4);
  near(toDb(rms(wave.map((v) => v / 2))), -9.0309, 1e-3);
  assert.equal(toDb(0), -120);
});
test("보정: 주변 소음과 목소리의 요약, 말 사이의 빈틈은 빼고 잰다", () => {
  const room = summarize(Array.from({ length: 300 }, (_, i) => -60 + (i % 5)));
  near(room.median, -58);
  assert.equal(roomTrouble(room), "none");
  assert.equal(roomTrouble(summarize(Array(300).fill(-120))), "silent");
  assert.equal(roomTrouble(summarize(Array(300).fill(-20))), "loud");
  const talk = Array.from({ length: 200 }, (_, i) => (i % 2 ? -30 : -60));
  const got = readVoice(talk, -56, 0.3);
  near(got.voice, -30, 0.01);
  assert.equal(got.trouble, "none");
  assert.equal(readVoice(Array(200).fill(-57), -56, 0.01).trouble, "quiet");
  assert.equal(readVoice(talk, -56, 0.999).trouble, "clipped");
});
test("위험 값은 크기에 따라 늘기만 하고, 말하는 크기는 62다", () => {
  let before = -1;
  for (let db = -100; db <= 0; db++) {
    const v = danger(db, DEFAULT_PROFILE);
    assert.ok(v >= before && v >= 0 && v <= 100);
    before = v;
  }
  near(danger(DEFAULT_PROFILE.voice, DEFAULT_PROFILE), 62, 1e-9);
  assert.equal(danger(DEFAULT_PROFILE.floor + GATE, DEFAULT_PROFILE), 0);
  assert.ok(danger(-40, { ...DEFAULT_PROFILE, sensitivity: 1.5 }) > danger(-40, DEFAULT_PROFILE));
});
test("조용하면 0, 딸깍 한 번은 무시하고, 이어진 소리에만 오른다", () => {
  const g = new Gauge(DEFAULT_PROFILE);
  assert.equal(feed(g, -60, 3), 0);
  // 큰 딸깍 소리 두 조각(약 21ms)
  g.push(hop(-6));
  g.push(hop(-10));
  let most = 0;
  for (let i = 0; i < 40; i++) most = Math.max(most, g.push(hop(-60)));
  assert.equal(most, 0);
  assert.ok(feed(g, -30, 0.35) > 50);
  assert.ok(feed(g, -60, 0.2) > 15, "내려갈 때는 천천히");
  assert.ok(feed(g, -60, 3) < 1);
});
test("문턱에 걸친 소리에 문이 여닫히지 않는다", () => {
  const g = new Gauge(DEFAULT_PROFILE);
  feed(g, -60, 1);
  feed(g, -50, 0.3);
  assert.ok(g.open);
  let flips = 0;
  let last = g.open;
  for (let i = 0; i < 200; i++) {
    g.push(hop(-58 + GATE + (i % 2 ? 0.8 : -0.8)));
    if (g.open !== last) flips++;
    last = g.open;
  }
  assert.equal(flips, 0);
});
test("바닥이 천천히 따라가지만 목소리를 바닥으로 배우지 않는다", () => {
  const g = new Gauge(DEFAULT_PROFILE);
  feed(g, -50, 60);
  assert.ok(g.floor > -52 && g.floor < -45, String(g.floor));
  feed(g, -30, 120);
  assert.ok(g.floor <= DEFAULT_PROFILE.voice - 12 + 1e-9);
});
test("스피커에서 돌아온 소리는 빼고, 그 위로 말하면 들린다", () => {
  const profile = { ...DEFAULT_PROFILE, leak: 0.2 };
  const out = 0.1;
  const back = toDb(Math.hypot(0.2 * out, 10 ** (-60 / 20)));
  assert.equal(feed(new Gauge(profile), back, 1, out), 0);
  assert.ok(feed(new Gauge({ ...profile, leak: 0 }), back, 1, out) > 40, "빼지 않으면 걸린다");
  const talk = toDb(Math.hypot(0.2 * out, 10 ** (-24 / 20)));
  assert.ok(feed(new Gauge(profile), talk, 1, out) > 50);
  near(measureLeak(0.001, Math.hypot(0.001, 0.02), 0.1), 0.2, 1e-9);
});

// ── 지도와 소리의 길
test("모든 자리와 사물함 앞에 걸어갈 수 있고 길은 벽을 지나지 않는다", () => {
  for (const s of [...SPOTS, ...HIDES.map((h) => ({ id: `hide${h.id}`, x: h.x + Math.sin(h.face), y: h.y - Math.cos(h.face) }))]) {
    const path = route(5.8, 6.6, s.x, s.y, () => true, all);
    assert.ok(path, s.id);
    const end = path.at(-1);
    assert.ok(Math.hypot((end % W) + 0.5 - s.x, Math.floor(end / W) + 0.5 - s.y) < 1.7, `${s.id} 손이 닿지 않는다`);
    for (let i = 0; i < path.length; i++) {
      assert.ok(!facility.wall[path[i]] && !facility.blocked[path[i]]);
      if (i) assert.ok(Math.abs((path[i] % W) - (path[i - 1] % W)) <= 1 && Math.abs(Math.floor(path[i] / W) - Math.floor(path[i - 1] / W)) <= 1);
    }
  }
});
test("거리가 두 배면 6dB 줄고, 벽과 닫힌 문이 더 줄인다", () => {
  near(spread(8) - spread(4), 6.0206, 1e-3);
  const e = { x: 12.5, y: 6, intensity: 80 };
  const open = hear(e, 12.5, 14, all);
  near(open.level, byDistance(e, 12.5, 14), 1e-9);
  // 경비실 안의 소리를 복도에서 듣는다.
  const inside = { x: 8, y: 5.5, intensity: 80 };
  const [through, shut] = [hear(inside, 12.8, 12, all), hear(inside, 12.8, 12, () => true)];
  assert.ok(through.level > shut.level + 5 && through.via, "문이 열려 있으면 더 크게 들린다");
  assert.ok(shut.level > 0 && shut.level < byDistance(inside, 12.8, 12));
  assert.ok(WALL > DOOR);
  assert.equal(walls(12.5, 6, 12.5, 14, all), 0);
});

// ── 풀 수 있는 판
test("카드와 부품은 늘 가질 수 있는 방에 있다", () => {
  assert.ok(!reachable(false).has("lab") && !reachable(false).has("generator") && !reachable(true).has("exit") && reachable(true, true).has("exit"));
  for (let seed = 1; seed <= 400; seed++) {
    const loot = scatter(createRandom(seed), 1 + (seed % 4));
    const room = (l) => SPOTS.find((s) => s.id === l.spot).room;
    const card = loot.filter((l) => l.item === "card");
    const parts = loot.filter((l) => l.item === "part");
    assert.equal(card.length, 1);
    assert.equal(parts.length, 3);
    assert.ok(reachable(false).has(room(card[0])));
    assert.equal(new Set(parts.map(room)).size, 3);
    for (const l of loot) assert.ok(reachable(true).has(room(l)));
    assert.equal(new Set(loot.map((l) => l.spot)).size, loot.length);
  }
});
test("괴물이 없으면 가상의 사람이 모든 판을 끝까지 푼다", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const g = new Game({ mode: "escape", seed: seed * 131, hardness: "normal" });
    g.creature.x = -90;
    g.creature.step = () => {};
    g.creature.listen = () => 0;
    const bot = new Bot();
    for (let i = 0; i < 60 * 600 && g.status === "play"; i++) g.step(bot.step(g), 0);
    assert.equal(g.status, "escaped", `씨앗 ${seed * 131}: ${g.goal.text}`);
  }
});

// ── 괴물
const quiet = (seed = 5) => {
  const g = new Game({ mode: "escape", seed, hardness: "normal", scare: 0 });
  [g.player.x, g.player.y] = [13, 12];
  [g.creature.x, g.creature.y] = [13, 22];
  return g;
};
test("소리가 난 자리로 가고, 조용히 옮긴 사람의 지금 자리는 모른다", () => {
  const g = quiet();
  g.step(STILL, 90);
  assert.equal(g.creature.mood, "CHASE");
  const spot = { ...g.creature.heard };
  assert.ok(Math.hypot(spot.x - 13, spot.y - 12) < 4);
  [g.player.x, g.player.y] = [20, 8.6];
  let least = Infinity;
  for (let i = 0; i < 60 * 9; i++) {
    g.step(STILL, 0);
    least = Math.min(least, Math.hypot(g.creature.x - spot.x, g.creature.y - spot.y));
    if (g.creature.mood === "SEARCH") break;
  }
  assert.ok(least < 1.2, "들은 자리까지 간다");
  assert.deepEqual([g.creature.heard.x, g.creature.heard.y], [spot.x, spot.y]);
  assert.equal(g.status, "play");
});
test("작은 소리는 닿지 않고, 먼 비명은 닿는다", () => {
  const g = quiet();
  for (let i = 0; i < 60; i++) g.step(STILL, 14);
  assert.ok(!g.creature.heard);
  for (let i = 0; i < 15; i++) g.step(STILL, 100);
  assert.ok(g.creature.heard);
});
test("괴물은 벽 속에 들어가지 않고 잠긴 문을 열지 않는다", () => {
  for (const seed of [3, 9, 21]) {
    const g = new Game({ mode: "escape", seed, hardness: "nightmare", scare: 3 });
    const random = createRandom(seed);
    [g.player.x, g.player.y] = [3.4, 4.6];
    const moods = new Set();
    for (let i = 0; i < 60 * 180 && g.status === "play"; i++) {
      if (i % 200 === 0) g.sound(...[[13, 6], [18, 14], [23.5, 20], [9, 21.5]][random.int(4)], 60 + random() * 30, "thrown");
      g.step(STILL, 0);
      moods.add(g.creature.mood);
      const cell = Math.floor(g.creature.y) * W + Math.floor(g.creature.x);
      assert.ok(!facility.wall[cell], "벽 속");
    }
    DOORS.forEach((d, i) => d.lock !== "none" && assert.ok(!g.doors[i].want, d.id));
    for (const m of ["CHASE", "LOST_TARGET", "SEARCH"]) assert.ok(moods.has(m), m);
  }
});
test("멈춰 서서 숨을 죽이면 옆을 지나가고, 움직이면 잡힌다", () => {
  const meet = (walk) => {
    const g = quiet();
    [g.player.x, g.player.y] = [12.35, 14];
    [g.creature.x, g.creature.y] = [13.5, 14];
    g.creature.turn("RETURN");
    g.creature.path = [18, 19, 20].map((y) => y * W + 13);
    for (let i = 0; i < 50; i++) g.step({ ...STILL, y: walk ? 1 : 0 }, 0);
    return g.status;
  };
  assert.equal(meet(false), "play");
  assert.equal(meet(true), "grabbed");
});
test("유인기가 울리면 그쪽으로 가고, 방해기를 쓰면 듣지 못한다", () => {
  const g = quiet();
  g.bag.lure = 1;
  g.bag.jammer = 1;
  g.tool = "jammer";
  g.use();
  for (let i = 0; i < 30; i++) g.step(STILL, 60);
  assert.ok(!g.creature.heard);
  g.creature.deaf = 0;
  g.tool = "lure";
  g.step({ ...STILL, yaw: 0 }, 0);
  g.use();
  for (let i = 0; i < 120; i++) g.step({ ...STILL, yaw: 0 }, 0);
  assert.ok(g.creature.heard.y < 12, "던진 쪽을 듣는다");
  assert.equal(g.bag.lure, 0);
});
test("한 번 뿌리치면 멀리서 깨어나고 목숨이 다하면 끝난다", () => {
  const g = quiet();
  for (let life = HARDNESS.normal.lives; life > 0; life--) {
    [g.creature.x, g.creature.y] = [g.player.x + 0.4, g.player.y];
    g.creature.deaf = 0;
    g.step(STILL, 50);
    assert.equal(g.status, "grabbed");
    for (let i = 0; i < 60 * 3 && g.status === "grabbed"; i++) g.step(STILL, 0);
  }
  assert.equal(g.status, "over");
  assert.ok(titleOf(g, true));
});
test("같은 씨앗과 조작이면 같은 판이다", () => {
  const run = () => {
    const g = new Game({ mode: "survive", seed: 44, hardness: "normal", scare: 3 });
    const bot = new Bot();
    for (let i = 0; i < 60 * 60; i++) g.step(bot.step(g), i % 900 < 30 ? 70 : 0);
    return [g.player.x, g.player.y, g.creature.x, g.creature.y, g.tally.distance];
  };
  assert.deepEqual(run(), run());
});
test("공포 사건은 저마다 쉬는 시간이 있고 게임을 끝내지 않는다", () => {
  assert.equal(new Set(SCARES.map((s) => s.id)).size, SCARES.length);
  const g = new Game({ mode: "escape", seed: 8, hardness: "soft", scare: 3 });
  g.bag.light = 1;
  g.player.lit = true;
  g.creature.x = -90;
  g.creature.step = () => {};
  g.creature.listen = () => 0;
  const last = new Map();
  let count = 0;
  for (let i = 0; i < 60 * 600; i++) {
    g.player.battery = 100;
    g.step(STILL, 0);
    for (const e of g.events.splice(0))
      if (e.type === "scare") {
        const rest = SCARES.find((s) => s.id === e.id).rest;
        if (last.has(e.id)) assert.ok(g.time - last.get(e.id) >= rest);
        last.set(e.id, g.time);
        count++;
      }
  }
  assert.ok(count > 12 && last.size >= 6, `${count} ${last.size}`);
  assert.equal(g.status, "play");
});
test("방의 이름과 자리가 어긋나지 않는다", () => {
  for (const s of SPOTS) assert.equal(ROOMS[facility.room[Math.floor(s.y) * W + Math.floor(s.x)]].id, s.room, s.id);
  assert.ok(settle(3, 2.4) >= 0);
  near(DT * 60, 1);
});

test("버티기: 짧게 튄 소리는 봐주고, 이어진 소리는 한 번만 센다", () => {
  const v = new Vigil();
  for (let i = 0; i < 6; i++) assert.equal(v.step(1 / 30, 90), false);
  for (let i = 0; i < 60; i++) v.step(1 / 30, 0);
  assert.equal(v.lives, LIVES);
  let hits = 0;
  for (let i = 0; i < 30; i++) hits += v.step(1 / 30, 90) ? 1 : 0;
  assert.equal(hits, 1);
  assert.equal(v.lives, LIVES - 1);
});
test("버티기: 장면을 넘길수록 선이 내려가고 바닥이 있다", () => {
  const v = new Vigil();
  const first = v.limit;
  v.round = 5;
  const later = v.limit;
  v.round = 500;
  assert.ok(first > later && later > v.limit && v.limit >= 24);
});
test("돌려 하기: 같은 점수는 같은 등수", () => {
  const at = (name, round, time, peak) => ({ name, round, time, peak });
  const got = rank([at("a", 2, 30, 40), at("b", 5, 80, 60), at("c", 2, 30, 40)]);
  assert.equal(got[0].name, "b");
  assert.deepEqual(got.map((p) => p.place), [1, 2, 2]);
});
test("장면은 한 바퀴를 다 돌기 전에 되풀이되지 않고 잇달아 나오지 않는다", () => {
  let s = 7;
  const next = shuffler(8, () => (s = (s * 16807) % 2147483647) / 2147483647);
  const all = Array.from({ length: 80 }, () => next());
  for (let i = 0; i < 80; i += 8) assert.equal(new Set(all.slice(i, i + 8)).size, 8);
  for (let i = 1; i < 80; i++) assert.notEqual(all[i], all[i - 1]);
});
test("깨진 기록과 이상한 값은 버린다", () => {
  assert.equal(parse("{").plays, 0);
  assert.equal(parse(JSON.stringify({ version: 2, plays: 9 })).plays, 0);
  const got = parse(JSON.stringify({ version: 1, plays: 3, best: { mic: { escape: { count: 2, time: 90 }, scream: { count: -4, time: 1 } } }, profile: { floor: -60, voice: -300 }, settings: { volume: 9, scare: 3, hard: "x" } }));
  assert.equal(got.plays, 3);
  assert.deepEqual(got.best.mic, { escape: { count: 2, time: 90 } });
  assert.equal(got.profile, undefined);
  assert.deepEqual(got.settings, { scare: 3 });
});
test("탈출은 같은 깊이면 빠른 쪽, 나머지는 오래 버틴 쪽이 앞선다", () => {
  assert.ok(better("escape", { count: 1, time: 90 }, { count: 1, time: 120 }));
  assert.ok(better("survive", { count: 3, time: 200 }, { count: 3, time: 120 }));
  assert.ok(!better("scream", { count: 2, time: 500 }, { count: 3, time: 10 }));
});
