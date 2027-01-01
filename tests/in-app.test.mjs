import assert from "node:assert/strict";
import test from "node:test";
import { inAppHelp, inAppName } from "../lib/in-app.ts";

const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const DROID = "Mozilla/5.0 (Linux; Android 14; SM-S921N; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36";

test("SNS 앱 안의 브라우저를 알아본다", () => {
  for (const [ua, name] of [
    [`${IOS} Mobile/15E148 Instagram 390.0.0.0 (iPhone16,1)`, "인스타그램"],
    [`${DROID} Instagram 390.0.0.0 Android`, "인스타그램"],
    [`${IOS} Mobile/15E148 [FBAN/FBIOS;FBAV/480.0]`, "페이스북"],
    [`${DROID} trill_340 BytedanceWebview/d8a21c6`, "틱톡"],
    [`${DROID} KAKAOTALK 10.8.0`, "카카오톡"],
    [`${DROID} NAVER(inapp; search; 2000; 12.0)`, "네이버 앱"],
    [DROID, "이 앱"],
  ]) assert.equal(inAppName(ua), name, ua);
});

test("보통 브라우저와 컴퓨터에는 안내하지 않는다", () => {
  for (const ua of [
    `${IOS} Version/18.0 Mobile/15E148 Safari/604.1`,
    `${IOS} CriOS/140.0 Mobile/15E148 Safari/604.1`,
    "Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  ]) assert.equal(inAppHelp("카메라", "denied", ua), null, ua);
});

test("장치가 막혔을 때만, 기기에 맞는 브라우저로 안내한다", () => {
  const ig = `${IOS} Instagram 390.0`;
  assert.match(inAppHelp("카메라", "denied", ig).text, /Safari/);
  assert.match(inAppHelp("마이크", "failed", `${DROID} KAKAOTALK 10.8.0`).text, /Chrome.*다른 브라우저로 열기/);
  for (const kind of ["model", "download", "graphics", "webgl", "load", "no-face", "ended"]) assert.equal(inAppHelp("카메라", kind, ig), null, kind);
});
