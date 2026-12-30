import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { describe, it } from "node:test";
import { ANOMALIES, BY_ID, CAMERAS, CODEX, EFFECTS, KINDS } from "../engines/night/anomalies.ts";
import { BREACH, LEVELS, LEVEL_IDS, PROCESS, SPAM, STARE } from "../engines/night/levels.ts";
import { drawable, makePlan } from "../engines/night/plan.ts";
import { SCENES } from "../engines/night/scenes.ts";
import { Shift, report } from "../engines/night/shift.ts";
import { challengeUrl, daySeed, parse, readChallenge } from "../features/games/night-shift/records.ts";
import { createRandom } from "../engines/random.ts";

const run = (shift, seconds, each) => {
  const all = [];
  for (let t = 0; t < seconds && !shift.ending; t += 0.05) {
    each?.(shift);
    shift.step(0.05);
    all.push(...shift.events.splice(0));
  }
  return all;
};
/** 정해진 사건만 일어나는 밤. */
const only = (entries, { level = "hard", specials = [] } = {}) => {
  const shift = new Shift({ seed: 1, level });
  shift.plan = { entries: entries.map(([at, id, camera]) => ({ at, id, camera: camera ?? BY_ID.get(id).cameraId })), specials };
  return shift;
};
const solve = (shift) => {
  if (shift.active.some((a) => a.breach !== null)) shift.lockDoor();
  if (shift.cam09 || shift.dolls) shift.cutLines();
  if (shift.page) shift.flagPage("extra");
  const a = shift.active.find((x) => x.breach === null);
  if (a && shift.canReport) {
    shift.look(a.camera);
    shift.report(a.anomaly.category);
  }
};
/** 돌아가며 보고 가끔 놓치는 사람. */
const human = (seed, skill = 0.7) => {
  const r = createRandom(seed);
  let until = 0;
  const known = new Map();
  return (shift) => {
    if (shift.active.some((a) => a.breach !== null && a.breach < BREACH - 3)) shift.lockDoor();
    if ((shift.cam09 && shift.elapsed - shift.cam09.since > 5) || (shift.dolls && shift.elapsed - shift.dolls.since > 6)) shift.cutLines();
    if (shift.elapsed < until || shift.sending) return;
    const here = shift.active.filter((a) => a.camera === shift.viewing && a.breach === null);
    for (const a of here) {
      const key = `${a.uid}:${a.stage}:${Math.floor(shift.elapsed / 12)}`;
      if (!known.has(key)) known.set(key, r() < skill / (a.anomaly.severity === 2 ? 1.5 : 1));
      if (known.get(key) && shift.canReport) {
        shift.report(r() < 0.93 ? a.anomaly.category : "gone");
        until = shift.elapsed + PROCESS + 1;
        return;
      }
    }
    const cams = shift.rules.cameras;
    shift.look(cams[(cams.indexOf(shift.viewing) + 1) % cams.length]);
    until = shift.elapsed + 2.2 + r() * 1.6;
  };
};

describe("NIGHT SHIFT 자료", () => {
  it("이상현상이 60가지를 넘고 이름표가 겹치지 않는다", () => {
    assert.ok(ANOMALIES.length >= 60);
    assert.equal(BY_ID.size, ANOMALIES.length);
    assert.equal(new Set(CODEX).size, CODEX.length);
  });
  it("모든 이상현상에 그림이나 화면 효과가 있다", () => {
    for (const a of ANOMALIES) {
      assert.ok(drawable(a), a.id);
      assert.ok(a.category in KINDS && a.also.every((k) => k in KINDS), a.id);
      if (a.visualEffect !== "patch") assert.ok(EFFECTS.includes(a.visualEffect));
      for (const id of a.incompatibleEvents) assert.ok(BY_ID.has(id), id);
      assert.ok(a.minimumHour < a.maximumHour);
    }
    for (const key of ["someone", "closer"]) assert.ok(SCENES.unknown.patches[key]);
    for (const room of Object.keys(CAMERAS)) if (room !== "unknown") assert.ok(SCENES[room].patches.doll, room);
  });
  it("그림 파일이 실제로 있고 크기가 목록과 같다", () => {
    for (const [room, scene] of Object.entries(SCENES)) {
      assert.equal(statSync(`public/games/night-shift/${room}/base.webp`).size, scene.bytes);
      for (const [key, patch] of Object.entries(scene.patches)) {
        const path = `public/games/night-shift/${room}/${key}.webp`;
        assert.ok(existsSync(path), path);
        assert.equal(statSync(path).size, patch.bytes);
      }
    }
  });
  it("알아볼 수 없을 만큼 작은 변화는 없다", () => {
    for (const a of ANOMALIES) {
      if (a.visualEffect !== "patch") continue;
      const s = a.progressionStages[0];
      const p = SCENES[s.camera ?? a.cameraId].patches[s.frame];
      // 1280×720에서 달라진 화소의 수와 세기.
      assert.ok(p.share * 921600 > 500 && p.contrast > 14, `${a.id} ${Math.round(p.share * 921600)} ${p.contrast}`);
    }
  });
});

describe("NIGHT SHIFT 사건표", () => {
  it("같은 씨앗이면 같은 밤이다", () => {
    for (const level of LEVEL_IDS) assert.deepEqual(makePlan(77, level), makePlan(77, level));
    assert.notDeepEqual(makePlan(77, "normal"), makePlan(78, "normal"));
  });
  it("처음에는 조용하고, 이른 시각에는 쉬운 것만, 시각 조건을 지킨다", () => {
    for (let seed = 0; seed < 120; seed++)
      for (const level of ["easy", "normal", "hard"]) {
        const { night, quiet, cameras } = LEVELS[level];
        const { entries } = makePlan(seed, level);
        assert.ok(entries[0].at >= quiet);
        assert.ok(entries.length > 8);
        for (const [i, e] of entries.entries()) {
          const a = BY_ID.get(e.id);
          const hour = (6 * e.at) / night;
          assert.ok(cameras.includes(e.camera));
          if (e.id !== "office/screens-guard") {
            assert.ok(hour >= a.minimumHour - 0.01 && hour <= a.maximumHour);
            if (i && entries[i - 1].id !== "office/screens-guard") assert.notEqual(entries[i - 1].camera, e.camera);
          }
          if (hour < 0.89) assert.equal(a.severity, 1);
        }
        const ids = entries.map((e) => e.id).filter((id) => !id.startsWith("any/"));
        assert.equal(new Set(ids).size, ids.length);
      }
  });
  it("카메라에 고르게 나뉜다", () => {
    for (const level of ["easy", "normal", "hard"]) {
      const count = {};
      for (let seed = 0; seed < 200; seed++) for (const e of makePlan(seed, level).entries) count[e.camera] = (count[e.camera] ?? 0) + 1;
      const v = Object.values(count);
      assert.ok(Math.max(...v) / Math.min(...v) < 1.8, `${level} ${JSON.stringify(count)}`);
    }
  });
});

describe("NIGHT SHIFT 근무", () => {
  it("모든 이상현상이 나타나고 맞는 신고로 사라진다", () => {
    for (const a of ANOMALIES)
      for (const kind of [a.category, ...a.also]) {
        const camera = a.cameraId === "any" ? "parking" : a.cameraId;
        const shift = only([[1, a.id, camera]]);
        shift.look(camera === "lobby" ? "hallway" : "lobby");
        run(shift, 2);
        assert.equal(shift.active.length, 1, a.id);
        shift.look(camera);
        const seen = shift.view();
        assert.ok(seen.effect || seen.frames.length, a.id);
        assert.ok(shift.report(kind));
        run(shift, PROCESS + 1.2);
        assert.equal(shift.active.length, 0, a.id);
        assert.equal(shift.history[0].outcome, "found");
        assert.deepEqual(shift.view(), { camera, frames: [], effect: null, effectAge: 0, offline: false });
        assert.equal(shift.wrong, 0);
      }
  });
  it("틀린 신고는 기다리게 하고 이어지면 막힌다", () => {
    const shift = only([], { level: "normal" });
    for (let i = 0; i < SPAM.count; i++) {
      assert.ok(shift.report("door"));
      run(shift, PROCESS + 0.1);
      assert.ok(!shift.canReport);
      if (i < SPAM.count - 1) run(shift, LEVELS.normal.penalty);
    }
    assert.equal(shift.wrong, 3);
    assert.ok(shift.suspended > SPAM.hold - 1);
    run(shift, SPAM.hold + 1);
    assert.ok(shift.canReport);
  });
  it("보고 있는 화면에서는 바로 바뀌지 않고, 다른 곳을 보면 바뀐다", () => {
    const shift = only([[1, "hallway/wheelchair"]]);
    shift.look("hallway");
    run(shift, 5);
    assert.equal(shift.active.length, 0);
    shift.look("lobby");
    run(shift, 2.5);
    assert.equal(shift.active.length, 1);
    // 끝까지 노려봐도 영영 미룰 수는 없다.
    const stubborn = only([[1, "hallway/wheelchair"]]);
    stubborn.look("hallway");
    run(stubborn, 14);
    assert.equal(stubborn.active.length, 1);
  });
  it("걸어오는 사람은 경비실까지 오고, 문을 잠가야 막힌다", () => {
    const shift = only([[1, "hallway/walker"]]);
    run(shift, 76);
    const [a] = shift.active;
    assert.equal(a.camera, "entrance");
    assert.ok(a.breach !== null);
    shift.look("entrance");
    assert.deepEqual(shift.view().frames, ["visitor-3"]);
    shift.report("intruder");
    run(shift, PROCESS + 0.2);
    assert.equal(shift.active.length, 1);
    assert.ok(shift.lockDoor());
    assert.equal(shift.active.length, 0);
    assert.equal(shift.ending, null);
    // 그냥 두면 방문자 엔딩.
    const late = only([[1, "entrance/visitor"]]);
    run(late, 120);
    assert.equal(late.ending, "visitor");
  });
  it("한도까지 쌓이면 유예를 주고, 줄이면 경보가 멎는다", () => {
    const ids = ["lobby/plant-gone", "office/photo-gone", "parking/car-gone"];
    const shift = only(ids.map((id, i) => [1 + i, id]));
    shift.look("entrance");
    const seen = run(shift, 10);
    assert.ok(seen.some((e) => e.type === "alarm" && e.on));
    shift.look("parking");
    shift.report("gone");
    assert.ok(run(shift, 4).some((e) => e.type === "alarm" && !e.on));
    const idle = only(ids.map((id, i) => [1 + i, id]));
    idle.look("entrance");
    run(idle, 60);
    assert.equal(idle.ending, "handover");
  });
  it("비상 절차: CAM 09, 인형, 바뀐 지침", () => {
    const at = (id) => ({ specials: [{ at: 1, id }] });
    const nine = only([], at("cam09"));
    run(nine, 2);
    assert.ok(nine.cameras.includes("unknown"));
    nine.look("unknown");
    assert.ok(!nine.canReport);
    run(nine, STARE.notice + 0.5);
    nine.cutLines();
    assert.ok(nine.clues.cam09 && nine.viewing !== "unknown" && !nine.cameras.includes("unknown"));
    const stare = only([], at("cam09"));
    run(stare, 2);
    stare.look("unknown");
    run(stare, STARE.end + 1);
    assert.equal(stare.ending, "worker");
    const dolls = only([], at("dolls"));
    run(dolls, 2);
    for (const c of dolls.rules.cameras) assert.ok(dolls.view(c).frames.includes("doll"));
    dolls.report("extra");
    run(dolls, 4);
    assert.equal(dolls.wrong, 1);
    dolls.cutLines();
    assert.equal(dolls.dolls, null);
    const page = only([], at("page"));
    run(page, 2);
    assert.equal(page.flagPage("other"), false);
    assert.equal(page.flagPage("extra"), true);
    assert.equal(page.wrong, 1);
  });
  it("여섯 시가 되면 정확히 끝나고, 멈춰 있는 동안에는 흐르지 않는다", () => {
    for (const level of ["easy", "normal", "hard"]) {
      const shift = new Shift({ seed: 5, level });
      run(shift, 1200, solve);
      assert.ok(Math.abs(shift.elapsed - LEVELS[level].night) < 0.06);
      assert.ok(["perfect", "truth", "normal"].includes(shift.ending));
    }
  });
  it("엔딩 여섯 가지에 모두 닿을 수 있다", () => {
    const perfect = new Shift({ seed: 9, level: "easy" });
    run(perfect, 1200, solve);
    assert.equal(perfect.ending, "perfect");
    const truth = new Shift({ seed: 9, level: "normal" });
    run(truth, 1200, (s) => {
      if (s.cam09 && s.cam09.watched < STARE.notice + 0.2) s.look("unknown");
      else solve(s);
    });
    assert.equal(truth.ending, "truth");
    const normal = only([[1, "lobby/plant-gone"]], { level: "easy" });
    run(normal, 1200);
    assert.equal(normal.ending, "normal");
  });
  it("같은 자리와 같은 물건을 두 사건이 함께 바꾸지 않는다", () => {
    for (let seed = 0; seed < 40; seed++) {
      const shift = new Shift({ seed, level: seed % 2 ? "hard" : "endless" });
      run(shift, 600, (s) => {
        human(seed)(s);
        const per = {};
        for (const a of s.active) (per[a.camera] ??= []).push(a);
        for (const list of Object.values(per)) {
          assert.ok(list.length <= 3);
          assert.ok(list.filter((a) => a.anomaly.visualEffect !== "patch").length <= 1);
        }
      });
    }
  });
  it("가만히 있으면 지고, 돌아보며 신고하면 대체로 버틴다", () => {
    const survive = (level, make, n = 24) => {
      let ok = 0;
      for (let seed = 0; seed < n; seed++) {
        const shift = new Shift({ seed: seed * 7919 + 3, level });
        run(shift, 1300, make(seed));
        if (["normal", "perfect", "truth"].includes(shift.ending)) ok++;
      }
      return ok / n;
    };
    for (const level of ["easy", "normal", "hard"]) assert.ok(survive(level, () => undefined, 12) <= 0.2, level);
    assert.ok(survive("easy", (s) => human(s, 0.7)) > 0.8);
    assert.ok(survive("normal", (s) => human(s, 0.8)) > 0.6);
    const hard = survive("hard", (s) => human(s, 0.85));
    assert.ok(hard > 0.25 && hard < 1, `hard ${hard}`);
  });
  it("무한 근무는 여섯 시에 끝나지 않는다", () => {
    const shift = new Shift({ seed: 2, level: "endless" });
    run(shift, 1500, solve);
    assert.equal(shift.ending, null);
    assert.ok(shift.cycle >= 3 && shift.history.length > 60);
  });
  it("보고서의 수는 기록에서 나온다", () => {
    const shift = new Shift({ seed: 4, level: "normal" });
    run(shift, 1200, human(4));
    const r = report(shift);
    assert.equal(r.found + r.missed, shift.history.length);
    assert.equal(r.wrong, shift.wrong);
    assert.ok(r.score >= 0);
  });
});

describe("NIGHT SHIFT 기록과 공유", () => {
  it("망가진 기록을 버린다", () => {
    assert.deepEqual(parse("{"), { version: 1, best: {}, codex: [], endings: [] });
    const p = parse(JSON.stringify({ version: 1, best: { easy: { score: -1, grade: "S", seconds: 1 } }, codex: ["lobby/plant-gone", "<script>"], endings: ["truth", "x"], settings: { volume: 9, calm: true } }));
    assert.deepEqual(p.best, {});
    assert.deepEqual(p.codex, ["lobby/plant-gone"]);
    assert.deepEqual(p.endings, ["truth"]);
    assert.deepEqual(p.settings, { calm: true });
  });
  it("도전 주소를 주고받는다", () => {
    const c = { level: "hard", seed: 4123456789, score: 4200 };
    assert.deepEqual(readChallenge(new URL(challengeUrl("https://a.b", c)).search), c);
    assert.equal(readChallenge("?v=0&seed=1&level=easy"), "old");
    assert.equal(readChallenge("?v=1&seed=zzzzzzzz&level=easy"), null);
    assert.notEqual(daySeed("2026-12-31"), daySeed("2027-01-01"));
  });
});
