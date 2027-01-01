import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { nextClick, playArm, playEnd, playGo, playStart, shared, track, viewContent } from "../lib/track.ts";

let sent;
const names = () => sent.map(([name]) => name);
beforeEach(() => {
  sent = [];
  globalThis.window = { gtag: (_, name, params) => sent.push([name, params]) };
  viewContent({ id: "games/echo", name: "ECHO", category: "games", theme: "생존" });
  sent.length = 0;
});

describe("이용 기록", () => {
  it("첫 판은 시작만, 두 번째 판은 다시 하기도 센다", () => {
    playStart({ mode: "classic" });
    playEnd("fail", { score: 10.6, failPoint: "echo" });
    playStart({ mode: "classic" });
    assert.deepEqual(names(), ["game_start", "game_fail", "game_start", "game_retry"]);
    assert.equal(sent[1][1].score, 11);
    assert.equal(sent[1][1].fail_point, "echo");
    assert.equal(sent[1][1].game_mode, "classic");
    assert.equal(sent[3][1].play_no, 2);
  });
  it("끝은 한 번만 세고, 시작하지 않은 판은 세지 않는다", () => {
    playEnd("fail");
    playStart();
    playEnd("complete");
    playEnd("complete");
    assert.deepEqual(names(), ["game_start", "game_complete"]);
  });
  it("준비가 끝나야 시작으로 세고, 이어 하기는 다시 세지 않는다", () => {
    playArm({ input: "camera" });
    assert.deepEqual(names(), []);
    playGo();
    playGo();
    assert.deepEqual(names(), ["game_start"]);
  });
  it("다른 콘텐츠를 열면 판의 수를 새로 센다", () => {
    playStart();
    viewContent({ id: "tests/reaction-time", name: "반응속도", category: "tests" });
    playStart();
    playEnd("complete", { score: 200 });
    assert.deepEqual(names(), ["game_start", "game_view", "game_start", "test_complete"]);
    assert.equal("game_theme" in sent[3][1], false);
  });
  it("글, 공유, 추천을 구분한다", () => {
    shared("copy");
    nextClick("games/maze", "more");
    viewContent({ id: "articles/a", name: "글", category: "articles" });
    nextClick("games/echo", "pair");
    assert.deepEqual(names(), ["game_share", "next_game_click", "article_view", "next_game_click"]);
    assert.equal(sent[3][1].from_id, "articles/a");
    assert.equal("game_id" in sent[3][1], false);
  });
  it("태그가 아직 없으면 쌓아 두되 끝없이 쌓지 않는다", () => {
    globalThis.window = {};
    for (let i = 0; i < 50; i++) track("x");
    assert.equal(window.oktoWaiting.length, 20);
  });
});
